# Living buddy contract · v1

Add **one Browser source** at 60 fps using the builder’s existing `/s/<token>` URL. For a jelly that can relocate around the game HUD, match the source to the OBS base canvas (for example 1920 × 1080) and choose **Transform → Fit to Screen**. A 640 × 720 source gives the character that rectangle to move in. The bag and paperclip use that portrait size by default.

### Signals in

| Producer | Delivery | What drives the reaction |
| --- | --- | --- |
| Twitch | The API joins the configured channel read-only over IRC. It forwards human messages and notices over the token’s SSE connection. | Ordinary chat draws a glance. Laughter, greetings, mentions, hype and other keywords use the existing reflexes. Raids get a wave. Subs, resubs, gifts and cheers get affection. |
| CAM | From the builder, copy the private CAM connection to the machine running inference. POST a completed observation to its URL with `Authorization: Bearer <key>`. | Future CPU inference and ChatClipThat’s existing `cct_simple.observe.describe` can use the same adapter. `action` 0 means calm, 1 glances at gameplay, 2 studies it, 3 turns and recoils. |

A Twitch message as delivered by `GET /api/s/<token>/signals`, followed by an illustrative CAM request. A Twitch notice substitutes `"event":"raid"` for `line`.

```json
{"source":"twitch","id":"irc-message-id","receivedAt":1800000000000,"line":{"user":"viewer","text":"KEKW","at":1800000000000}}
```

```json
{"id":"stream17:strip42","observation":{"kind":"screen","start":252,"end":258,"action":3,"game":"Rocket League","text":"The ball crosses the line in overtime."}}
```

The CPU model can send just `{"id":"frame42","action":3}`. Map its trained labels to the four action levels in the inference callback. For full screen observations, `start` and `end` are seconds on the capture clock. The API timestamps receipt in milliseconds and returns 202. Reuse the ID on retry. Call `publish(level_or_row, id, connection)` in [cam_buddy.py](../scripts/cam_buddy.py), or set `WKEY_CAM_CONNECTION` to the copied JSON and pipe one JSON object per line to the script. Capture and inference stay on the Mac mini.

The API uses PostgreSQL LISTEN/NOTIFY on a session connection. Both inputs share one SSE feed. Reconnecting resumes live activity. The app remembers the last 512 IDs and gives decisive CAM cues precedence over notices, active gameplay, ordinary reflexes and glances. Equal-priority bursts leave the current performance time to finish. Only existing brain requests enter the paid quip path.

**HUD placement** accepts up to 12 occupied rectangles in `observation.hud` or a compact update such as `{"id":"hud:7","hud":[{"x":0.04,"y":0.83,"w":0.12,"h":0.10,"confidence":0.9,"label":"health"}]}`. Coordinates are fractions of the whole game frame from its upper-left corner. Confidence and label are optional. Send the current set, including an empty array when the HUD clears. A high-confidence obstruction can send the jelly to a clear corner immediately. Moderate evidence needs two readings and a three-second cooldown prevents corner switching during flicker. A clear frame lets it stay put. Layout can change while a reaction or line is in progress.

ChatClipThat’s existing screen classifier reports action and scene text. A model that localizes HUD elements can provide these rectangles directly. For a CPU-only alternative, install `opencv-python` and `numpy` and run `python scripts/cam_hud.py --camera 0 --publish` with the same private connection and a game-only video feed. It samples persistent edges against moving scenery at 4 Hz and publishes the complete HUD reading once a second. It can miss translucent or animated HUDs. To inspect recorded video locally, run `python scripts/cam_hud.py --video game.mp4`. [Replay check](studio-proof/hud-cpu-check.json)

### Animation state out

| Field | Meaning |
| --- | --- |
| `mood` | One body clip. `idle`, `happy`, `hype`, `laugh`, `love`, `surprised`, `think`, `sad`, `grumpy`, `wave`, `dance`, `sleep`. |
| `talking`, `blink`, `gaze` | Boolean mouth activity follows the bubble’s typing interval. Optional eyelid closure runs from 0 to 1, with automatic blinking when omitted. Gaze aims at `viewer`, `chat` or `gameplay`. All three layer over the body clip. |
| `energy` | 0–1 chat activity changes quiet motion speed and amplitude. Awake buddies occasionally look into the game during quiet stretches. Four quiet minutes lead to looping sleep. |
| `gameplaySide` | The owner chooses `left` or `right` according to the source’s placement in OBS. When watching gameplay, the eyes lead and the whole rig turns 180° through the chosen side, holding its back toward the viewer. Chat draws a shorter glance the other way. |
| `pointer`, `homeCorner` | Optional viewport-relative `{u,v}`. The jelly ducks and spreads away from a nearby cursor, holds while it stays close, and springs back when it leaves. Its home is `bottom-left`, `bottom-right`, `top-left` or `top-right`. The other buddies track the cursor with their eyes when facing the viewer. |
| `color`, `accent`, `accessory` | Two independent hex material colors and one fitted accessory ID or `none`. The eye whites, pupils, highlights and mouth use fixed materials. |
| `cue` | Optional `{id, source, receivedAt}` telemetry. The canvas emits `buddy:frame` after rendering at least one CSS pixel of iris-landmark displacement from the frame before the cue. Compare on synchronized clocks. |
| `puppeteerHand` | Optional boolean in the saved look. Shows the human hand inside the paper bag and widens the framing to include the wrist. Defaults off. It can be worn with every accessory. |

### Models and accessories

Add a self-contained GLB and a version-1 manifest under [public/buddies](../apps/web/public/buddies). Register its label and manifest filename in `catalog.json`. Existing body IDs resolve through aliases. The manifest names each clip and its loop flag, two materials, the aim/mouth/lid/iris nodes, accessory node/anchor pairs, orthographic height and vertical center. Controls use glTF Y-up, +Z toward the viewer, local X for horizontal pupil travel and local Y for mouth opening and eyelid scale. Keep live face controls at unit rest scale.

The catalog supplies the poster, accent colors and optional `stageArea: "source"`. The gel skin redistributes mass under a nearby cursor. Its shader uses front and rear surfaces to refract the studio lighting. OBS composites the transparent result over gameplay. The `studio` block sets framing and face travel. Optional `springs` entries set secondary bone motion.

`speechAnchors.crown` and `speechAnchors.base` name animated rig sockets. Every draw projects these points through the model’s camera and liquid deformation. The bubble tail follows the upper socket or flips to the lower one near the top of the source. A bag’s optional `puppeteer` block names its skinned hand mesh and alternate framing. Set `puppeteer: true` on its catalog entry to enable the builder and motion-studio toggle.

Paper puppets can declare `face.hinges` with upper and lower jaw angles, eyelid travel and an optional gaze orbit in radians. These controls sit beneath the authored expression controls so the jaw can speak through an existing gesture, and a blink can complete a half-closed eyelid. `speechOpen` runs from 0 to 1 as the bubble types. A vowel opens the jaw, and a lip closure such as P or B brings it back toward its resting pose. The studio uses an optional `take` number to replay a performance on demand.

Fit new gear in Blender and parent it to a named socket on the rig. Add the socket and child mesh to the model manifest and the selectable ID to `accessories.json`. The player selects gear without reloading. Run `blender -b -P art/buddies/studio_rigs.py` to rebuild all three packed sources, GLBs and manifests. [Blender sources](../art/buddies)

### Desktop mouse in a hosted source

Download the [OBS Lua script](../apps/web/public/buddies/wkey-pointer.lua) from the buddy builder. Add it under **Tools → Scripts**, select the buddy’s browser source and the game display, and enable desktop gaze. The script maps the selected display onto the OBS canvas, inverts the source transform, and delivers `wkeyclub:pointer` directly to that source. It works with a single hosted browser source. Disabling it or losing its heartbeat releases the gaze within 1.5 seconds. For games that lock the OS pointer at the center, the buddy sees that fixed position.

For accurate aiming, let the selected game display fill the OBS canvas and place the buddy once in the program scene or a direct group. Windows OBS passed translation, rotation, scaling, normal crop and out-of-source checks. A separately cropped game display needs alignment. The macOS backend awaits a hardware test. Desktop gaze currently supports Windows and macOS. [Windows verification](studio-proof/cursor-check.json)
