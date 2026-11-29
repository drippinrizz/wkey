-- WKeyClub desktop gaze. Load in OBS > Tools > Scripts, then select the buddy and game display.
local obs = obslua
local ffi = require("ffi")
local selected_source, selected_display = "", "primary"
local enabled, last_payload = true, nil
local heartbeat_at, refresh_at = 0, 0
local monitors = {}
local read_cursor, list_displays

local function display(id, x, y, width, height, primary)
    return {id = id, x = x, y = y, width = width, height = height, primary = primary}
end

if ffi.os == "Windows" then
    ffi.cdef[[
        typedef struct { int32_t x, y; } wk_point;
        typedef struct { int32_t left, top, right, bottom; } wk_rect;
        typedef struct { uint32_t size; wk_rect monitor, work; uint32_t flags; uint16_t device[32]; } wk_monitor;
        typedef int (__stdcall *wk_enumerator)(void*, void*, wk_rect*, intptr_t);
        int __stdcall GetCursorPos(wk_point*);
        int __stdcall EnumDisplayMonitors(void*, wk_rect*, wk_enumerator, intptr_t);
        int __stdcall GetMonitorInfoW(void*, wk_monitor*);
    ]]
    local win = ffi.load("user32")
    local point = ffi.new("wk_point[1]")
    read_cursor = function()
        if win.GetCursorPos(point) ~= 0 then return tonumber(point[0].x), tonumber(point[0].y) end
    end
    list_displays = function()
        local result = {}
        local callback = ffi.cast("wk_enumerator", function(handle)
            local info = ffi.new("wk_monitor[1]")
            info[0].size = ffi.sizeof(info[0])
            if win.GetMonitorInfoW(handle, info) ~= 0 then
                local chars = {}
                for i = 0, 31 do
                    local c = tonumber(info[0].device[i])
                    if c == 0 then break end
                    chars[#chars+1] = string.char(c < 128 and c or 63)
                end
                local r = info[0].monitor
                result[#result+1] = display(table.concat(chars), r.left, r.top,
                    r.right-r.left, r.bottom-r.top, bit.band(info[0].flags, 1) ~= 0)
            end
            return 1
        end)
        win.EnumDisplayMonitors(nil, nil, callback, 0)
        callback:free()
        return result
    end
elseif ffi.os == "OSX" then
    ffi.cdef[[
        typedef struct { double x, y; } wk_point;
        typedef struct { double width, height; } wk_size;
        typedef struct { wk_point origin; wk_size size; } wk_rect;
        uint32_t CGMainDisplayID(void);
        int32_t CGGetActiveDisplayList(uint32_t, uint32_t*, uint32_t*);
        wk_rect CGDisplayBounds(uint32_t);
        void* CGEventCreate(void*);
        wk_point CGEventGetLocation(void*);
        void CFRelease(const void*);
    ]]
    local cg = ffi.load("/System/Library/Frameworks/CoreGraphics.framework/CoreGraphics")
    local cf = ffi.load("/System/Library/Frameworks/CoreFoundation.framework/CoreFoundation")
    read_cursor = function()
        local event = cg.CGEventCreate(nil)
        if event == nil then return end
        local location = cg.CGEventGetLocation(event)
        cf.CFRelease(event)
        return location.x, location.y
    end
    list_displays = function()
        local count = ffi.new("uint32_t[1]")
        if cg.CGGetActiveDisplayList(0,nil,count) ~= 0 or count[0] == 0 then return {} end
        local ids = ffi.new("uint32_t[?]",count[0])
        if cg.CGGetActiveDisplayList(count[0],ids,count) ~= 0 then return {} end
        local result = {}
        for i = 0, tonumber(count[0])-1 do
            local id = tonumber(ids[i])
            local r = cg.CGDisplayBounds(id)
            result[#result+1] = display(tostring(id),r.origin.x,r.origin.y,r.size.width,r.size.height,id == cg.CGMainDisplayID())
        end
        return result
    end
end

-- Invert the scene item's draw matrix to recover coordinates in original source pixels.
-- OBS draws from the cropped texture origin. Undo that offset after the inverse.
local function source_pixel(item, x, y)
    local m = obs.matrix4()
    obs.obs_sceneitem_get_draw_transform(item,m)
    local ax, ay, bx, by = m.x.x, m.x.y, m.y.x, m.y.y
    local det = ax*by-ay*bx
    if math.abs(det) < 0.000001 then return end
    x, y = x-m.t.x, y-m.t.y
    local crop = obs.obs_sceneitem_crop()
    obs.obs_sceneitem_get_crop(item,crop)
    return (by*x-bx*y)/det+crop.left, (ax*y-ay*x)/det+crop.top
end

local function cursor_uv(scene_source, source, screen)
    local scene = obs.obs_scene_from_source(scene_source)
    if not scene then return end
    local item = obs.obs_scene_find_source_recursive(scene,obs.obs_source_get_name(source))
    if not item or not obs.obs_sceneitem_visible(item) then return end
    local x,y = read_cursor()
    if not x then return end
    x = (x-screen.x)/screen.width*obs.obs_source_get_width(scene_source)
    y = (y-screen.y)/screen.height*obs.obs_source_get_height(scene_source)
    local group = obs.obs_sceneitem_get_group(scene,item)
    if group then
        if not obs.obs_sceneitem_visible(group) then return end
        x,y = source_pixel(group,x,y)
        if not x then return end
    end
    x,y = source_pixel(item,x,y)
    local width,height = obs.obs_source_get_width(source),obs.obs_source_get_height(source)
    if x and width > 0 and height > 0 then return x/width,y/height end
end

local function send(source, payload)
    local args = obs.calldata_create()
    obs.calldata_set_string(args,"eventName","wkeyclub:pointer")
    obs.calldata_set_string(args,"jsonString",payload)
    obs.proc_handler_call(obs.obs_source_get_proc_handler(source),"javascript_event",args)
    obs.calldata_destroy(args)
end

local function release_focus()
    if last_payload and selected_source ~= "" then
        local s=obs.obs_get_source_by_uuid(selected_source)
        if s then
            send(s,'{"active":false}')
            obs.obs_source_release(s)
        end
    end
    last_payload=nil
end

local function sample()
    local now = obs.os_gettime_ns()/1000000
    if now >= refresh_at then
        monitors = list_displays()
        refresh_at=now+3000
    end
    local screen
    for _,d in ipairs(monitors) do
        if selected_display == d.id or (selected_display == "primary" and d.primary) then screen=d; break end
    end
    local source = obs.obs_get_source_by_uuid(selected_source)
    local scene = obs.obs_frontend_get_current_scene()
    local u,v
    if source and scene and screen and screen.width>0 and screen.height>0 then
        u,v=cursor_uv(scene,source,screen)
    end
    if source and u then
        -- Bound far-offscreen samples. Only viewport-relative coordinates leave this script.
        local body = obs.obs_data_create()
        obs.obs_data_set_double(body,"u",math.max(-16,math.min(16,u)))
        obs.obs_data_set_double(body,"v",math.max(-16,math.min(16,v)))
        local json = obs.obs_data_get_json(body)
        if json~=last_payload or now>=heartbeat_at then
            send(source,json)
            last_payload,heartbeat_at=json,now+500
        end
        obs.obs_data_release(body)
    elseif last_payload then
        if source then send(source,'{"active":false}') end
        last_payload=nil
    end
    if scene then obs.obs_source_release(scene) end
    if source then obs.obs_source_release(source) end
end

function script_description()
    if not read_cursor then return "Desktop gaze supports OBS on Windows and macOS." end
    return "Select the WKeyClub browser source and the display containing the game. The display is mapped to the OBS canvas. OBS delivers cursor direction locally to the selected source."
end

function script_defaults(settings)
    obs.obs_data_set_default_bool(settings,"enabled",true)
    obs.obs_data_set_default_string(settings,"display","primary")
end

function script_properties()
    local props = obs.obs_properties_create()
    obs.obs_properties_add_bool(props,"enabled","Enable desktop gaze")
    local source_list=obs.obs_properties_add_list(props,"source","Buddy browser source",obs.OBS_COMBO_TYPE_LIST,obs.OBS_COMBO_FORMAT_STRING)
    obs.obs_property_list_add_string(source_list,"Select a browser source","")
    local sources=obs.obs_enum_sources()
    if sources then
        for _,s in ipairs(sources) do
            if obs.obs_source_get_unversioned_id(s)=="browser_source" then
                obs.obs_property_list_add_string(source_list,obs.obs_source_get_name(s),obs.obs_source_get_uuid(s))
            end
        end
        obs.source_list_release(sources)
    end
    local screens=obs.obs_properties_add_list(props,"display","Game display",obs.OBS_COMBO_TYPE_LIST,obs.OBS_COMBO_FORMAT_STRING)
    obs.obs_property_list_add_string(screens,"Primary display","primary")
    for _,d in ipairs(list_displays and list_displays() or {}) do
        local label=string.format("%s  (%dx%d at %d,%d)",d.id,d.width,d.height,d.x,d.y)
        obs.obs_property_list_add_string(screens,label,d.id)
    end
    return props
end

function script_update(settings)
    obs.timer_remove(sample)
    release_focus()
    enabled=obs.obs_data_get_bool(settings,"enabled")
    selected_source=obs.obs_data_get_string(settings,"source")
    selected_display=obs.obs_data_get_string(settings,"display")
    refresh_at=0
    if enabled and read_cursor and selected_source~="" then obs.timer_add(sample,67) end
end

function script_unload()
    obs.timer_remove(sample)
    release_focus()
end
