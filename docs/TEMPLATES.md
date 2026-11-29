# Template authoring guide

Templates are declarative JSON documents validated by `@wkey/templates` (`packages/templates/src/schema.ts` is the contract)
and drawn by `@wkey/renderer`. The same document powers the studio editor, hosted OBS browser sources and server exports,
so what an admin publishes is exactly what creators see and download.

This guide is for admins publishing templates through the dashboard and for developers extending the built-in catalog.
What a new template or style should *be* (concept, medium, motion, prompt briefs for generated plates) is decided by
docs/ART-DIRECTION.md; this file covers how to author it.

- Built-in catalog source: `packages/templates/src/catalog/` (`kit.ts`, `deco.ts`, `styles/<style>.ts`, `products.ts`)
- Pretty JSON of every built-in template (copy these as starting points): `packages/templates/catalog-json/<id>.json`
- Previews: `apps/web/public/previews/` (regenerate with `npx tsx scripts/render-previews.ts`)
- Sample imagery: `apps/web/public/template-assets/samples/` (regenerate with `npx tsx scripts/generate-samples.ts`)

---

## 1. Document structure

```jsonc
{
  "schemaVersion": 1,                 // schema contract version (do not change)
  "id": "screens-tactical-sitrep",    // stable slug: [a-z0-9-], never reused
  "version": 1,                       // content revision, bump on every published change
  "kind": "stream-screen",            // thumbnail | stream-screen | closing-card | overlay | webcam-frame | panel | social-banner | ...
  "style": "tactical",                // one of the 10 StyleKeys
  "name": "Sitrep",                  // short proper name; the UI shows kind and style next to it
  "description": "Six screens on one HUD layout: Starting Soon with a live countdown, …",
  "tags": ["starting soon", "brb"],
  "fields": [ … ],                    // the knobs creators edit (section 3)
  "artboards": [ … ],                 // one per size / aspect ratio (section 2)
  "fonts": ["Bebas Neue", "JetBrains Mono"],          // every family used (registry only)
  "assets": ["samples/scene-arena.webp"],             // static files under /template-assets the template uses
  "license": { "tier": "premium", "type": "standard", "commercialUse": true, "attributionRequired": false },
  "exportFormats": ["png", "jpg", "webm", "browser-source"],
  "maxExportScale": 2,
  "brandAware": true
}
```

Naming convention for ids: `<kind-prefix>-<style-short>-<name>` (`thumb-`, `screens-`, `overlay-`, `webcam-`, `closing-`, `banner-`, `panels-`).

Copy (name, description, tags, field labels and help) follows docs/DESIGN.md and is checked by the catalog test: the `name` is
a short proper name ("Sitrep", "Field Kit") with no kind, style or price in it; the description says what is on the
artboards in plain words; no em dashes or hype words. Products built from templates are named "<style> <what it is>" in
sentence case ("Tactical stream screens", "Retro arcade brand kit"). Text drawn inside the design (layer `text`, field
defaults) is product content and is not bound by these rules.

## 2. Artboards and layers

```jsonc
{
  "id": "landscape", "label": "Landscape 16:9", "width": 1920, "height": 1080, "aspect": "16:9",
  "platforms": ["youtube", "twitch-clips"],
  "background": { "ref": "bg" },          // any Fill; omit for none
  "transparent": false,                   // true = exports keep alpha (overlays, webcam frames, transparent outros)
  "durationMs": 7000,                     // animated timeline length (closing cards 5000–8000)
  "guides": [ { "label": "End-screen video", "x": 96, "y": 400, "width": 800, "height": 450, "kind": "note" } ],
  "layers": [ … ]                         // bottom → top
}
```

Required sizes per kind (enforced by `packages/templates/test/catalog.test.ts` for the built-in catalog):

| Kind | Artboards |
|---|---|
| `thumbnail` | `main` 1280×720, `obscured` guide over the YouTube timestamp (bottom-right) |
| `stream-screen` | `main` 1920×1080, one template covers all six screens (section 5) |
| `closing-card` | `landscape` 1920×1080, `vertical` 1080×1920, `square` 1080×1080, `durationMs` 5000–8000 |
| `overlay`, `webcam-frame` | `main` 1920×1080, `transparent: true`, a `webcam` guide (and `chat` guide if there is a chat area) |
| `social-banner` | `twitch` 1200×480, `youtube` 2560×1440 (safe-area guide 1546×423 centred at 507,508), `x` 1500×500 |
| `panel` | `main` 320×100 with a `label` select (section 5) |
| `pitch-deck` | 6–8 slides at 1920×1080, or 2–3 US Letter pages (1275×1650) for proposals |
| `rate-card` | `social` 1080×1350 + `letter` 1275×1650 |
| `media-kit`, `resume` | one `letter` page, 1275×1650 |
| `content-calendar` | `month` 1920×1080 + `week` 1080×1920 |
| `report` | 3–4 slides at 1920×1080 |
| `widget` | one transparent artboard sized for its OBS browser source (≤ 1920×200), at least one live widget layer |

**Business documents** (`DOCUMENT_KINDS`) open in the studio's document mode (page strip + "Export PDF (all pages)").
Artboards are authored at 150 dpi, so a 1275×1650 artboard is an 8.5×11 in PDF page. They are built with
`catalog/business/kit.ts` (DocTheme). Numbers are never invented: audience stats use `stat<N>Value` fields and prices use
keys containing `price`, both defaulting to obvious placeholders (`00K`, `$0,000`, `—`) with a `statsSource` line; number
fields (chart bars, audience shares) default to 0. The catalog test rejects defaults or literal copy that read as figures.

**Guides** are editor-only overlays, never rendered into exports: `safe-area`, `obscured` (platform UI covers it),
`webcam` (where the camera goes in OBS), `chat`, `note`. Remember overlays sit **above** the camera in OBS — never fill
the webcam area; draw frames around it (see `overlay-jp-street` for an offset shadow that stays outside the camera).

### Layer types

Every layer has `id`, `x`, `y`, `width`, `height` and optional `rotation`, `opacity`, `blend`, `visible`, `visibleWhen`,
`locked`, `editable`, `animation`, `shadow`.

| Type | Key props |
|---|---|
| `text` | `text` (supports `{{key}}`), `fontFamily`, `fontWeight`, `fontSize`, `lineHeight`, `letterSpacing` (em), `fill`, `stroke` (outside by default), `align`, `verticalAlign`, `transform`, `autoFit` (shrinks to fit, never grows, never splits a word), `maxLines`, `skewX`, `background` (plate: `fill`, `paddingX/Y`, `radius`) |
| `image` | `src` (literal or `{ref}`), `fit`, `focusX/Y`, `zoom`, `mask` (`rounded`, `circle`, `hexagon`, `slant`), `radius`, `stroke`, `filters` (`brightness`, `contrast`, `saturate`, `grayscale`, `blur`), `placeholder` |
| `shape` | `shape` (`rect`, `ellipse`, `polygon`, `line`), `fill`, `stroke` (`dash` allowed), `radius`, `chamfer`, `points` (0–1 normalized) |
| `vector` | `path` (SVG path data), `viewBox`, `fill`, `stroke`, `fillRule` |
| `pattern` | `pattern` (`grid`, `dots`, `scanlines`, `diagonal`, `noise`, `checker`, `halftone`, `perspective-grid`), `color`, `spacing`, `size`, `seed`; `shadow` adds glow |
| `widget` | `widget` (`countdown`, `clock`, `session-timer`, `rotator`, `ticker`, `goal-bar`, `label`), text styling, `config` |
| `effect` | `effect` (name from the curated registry, currently `paper-crumple`), `config` (per effect; values may be `{ref}`). Rich browser-only visuals, see section 6 |

Fills are a color (`#rgb`, `#rrggbb`, `#rrggbbaa`, `rgba()`), a `{ref}`, or a gradient:
`{ "type": "linear", "angle": 90, "stops": [{ "offset": 0, "color": "#000" }, …] }` / `{ "type": "radial", "cx", "cy", "r", "stops" }`.
Neon glow = `shadow` with `blur` and no offset; a hard drop shadow = `blur: 0` with an `x`/`y` offset.

Unknown properties are silently dropped by the schema — the catalog test fails if that happens, and the admin JSON editor
should show the parsed result so typos (`font` instead of `fontFamily`) are caught.

## 3. Fields, refs and `{{}}`

Fields are what the creator edits. Any dynamic property can reference one with `{ "ref": "fieldKey" }`; text and widget
string config can interpolate with `{{fieldKey}}` (lists join with ` · `).

```jsonc
{ "key": "headline", "label": "Headline", "type": "text", "default": "STARTING SOON", "maxLength": 40, "group": "content" }
{ "key": "primary", "label": "Primary color", "type": "color", "default": "#C6FF3D", "bind": "brand.colors.primary", "group": "style" }
```

Types: `text`, `longtext`, `color`, `image`, `font`, `number`, `toggle`, `select`, `datetime`, `list`. Groups (`content`,
`brand`, `style`, `media`, `widget`) only organize the editor sidebar.

**Resolution order** for every field: what the creator typed → the chosen select option's preset → Brand Vault (if brand
sync is on and the field has `bind`) → `default`.

### Standard field keys used by the catalog

Keep these names so the studio, widgets and Brand Vault behave consistently across templates.

| Key | Type | Bind | Notes |
|---|---|---|---|
| `primary`, `accent` | color | `brand.colors.primary` / `.accent` | every template binds `primary` |
| `bg`, `ink` | color | `brand.colors.background` / `.text` **only in dark-neutral styles** (tactical, competitive-fps, cyberpunk, dark-editorial) | light / strongly coloured styles keep their own surface so the look survives any brand |
| `displayFont` | font | `brand.fonts.display` where the style allows (tactical, competitive-fps, clean-professional, minimalist) | pixel, Japanese, serif and neon styles keep their face; still user-editable |
| `handle`, `name`, `tagline` | text | `brand.handle` / `.name` / `.tagline` | |
| `logo`, `avatar` | image | `brand.logo` / `.avatar` | |
| `socials` | list | `brand.socials.list` | feeds rotator widgets |
| `schedule` | text | `brand.schedule` | |
| `latestFollow`, `latestSub` | text | – | event labels; updated live by hosted sources |

Contrast rule of thumb: put text on `primary` plates in `bg` (dark styles) or a fixed light color, and never set body text
in `primary` on light surfaces.

## 4. Editability and locking

- `locked: true` — part of the design. Not selectable, never altered by project overrides (enforced server-side in `applyEdits`).
- Unlocked layers default to every grant; narrow with `editable: ["content", "style", "transform", "visibility", "delete"]`.
- Catalog convention: shapes, vectors and patterns are always locked; text the creator would change and every image
  layer are unlocked and carry a stable `id` + `name` (ids are how saved projects keep their edits across template
  versions — never rename an editable layer's id). Purely decorative text (micro labels, ghost numerals) is locked.
- Keep layers under 60 per artboard.

## 5. Selects and `optionPresets`

A select can set other fields per option. Stream screens use it to make one template cover six screens:

```jsonc
{
  "key": "screen", "type": "select", "default": "starting",
  "options": [ { "value": "starting", "label": "Starting Soon" }, { "value": "brb", … }, "intermission", "just-chatting", "ending", "offline" ],
  "optionPresets": {
    "starting": { "headline": "STARTING SOON", "subline": "…", "showCountdown": true,  "showSchedule": false },
    "offline":  { "headline": "OFFLINE",       "subline": "…", "showCountdown": false, "showSchedule": true }
  }
}
```

The six values are exactly `STREAM_SCREEN_TYPES` in `styles.ts`. Presets may set any field (style-specific extras such as a
Japanese line, a status code or a stamp). Values the creator typed win over presets, so the studio should clear
preset-controlled fields when the creator switches screens.

Twitch panels use the same mechanism with a `label` select (`ABOUT`, `SCHEDULE`, `RULES`, `DONATE`, `SETUP`, `DISCORD`,
`SPONSORS`) whose presets set `title`.

### `visibleWhen`

- `"showCountdown"` — visible when the toggle (or any value) is truthy; `"!showCountdown"` for falsy.
- `"label=DONATE"` / `"screen!=offline"` — compare a field's value with a literal. Used for per-panel icons.

## 6. Widgets

| Widget | `config` |
|---|---|
| `countdown` | `target` (ISO datetime or `{ref}`), `minutes` (fallback: counts down from when the scene loads), `format` (`mm:ss`, `hh:mm:ss`, `auto`), `endText` |
| `clock` | `format` (`12h` / `24h` / `date` → "SAT 28 NOV" / `weekday`), `timezone` |
| `session-timer` | `startedAt`, `format`, `prefix` |
| `rotator` | `items` (`{ "ref": "socials" }`), `intervalMs`, `transition` |
| `ticker` | `items`, `speed` (px/s), `separator` |
| `goal-bar` | `label`, `current`, `target`, `showNumbers` (+ `accent`, `track` colors) |
| `label` | `text` — swapped at runtime by `data["<layerId>.text"]` (follower / sub labels) |
| `prompt` | `items` (authored fallback questions), `intervalSec` (or `intervalMs`), `transition`, `topic` (`icebreakers`, `would-you-rather`, `gaming`, `this-or-that`, `hot-takes`, `custom`), `customTopic` |

Catalog convention for stream screens: the countdown uses `target: {ref: countdownTarget}`, `minutes: {ref: countdownMinutes}`
and `visibleWhen: "showCountdown"`; socials rotate from `{ref: socials}`.

`prompt` rotates chat questions. On a hosted source the page calls `GET /api/s/<token>/questions`, which generates a fresh
AI batch server-side on the layer's topic (at most once per rotation, cost-attributed to the owner in `ai_usage`) and serves
it to every prompt layer via `data.promptItems`. With no `ANTHROPIC_API_KEY`, over budget, or in the editor/exports, the
authored `items` render instead, so the design always works.

### Effect layers

`effect` layers are rich, curated visuals (WebGL / three.js / procedural canvas) for styles the plain layer types cannot
reach — stop-motion paper, particles, shader looks. A document only **names** a registered effect and passes `config`;
it can never carry code (hosted pages run on wkeyclub.com inside creators' OBS). Each registry entry has two halves:

- a **browser runtime module** in `apps/web/src/lib/effects/` (loaded on demand; three.js stays out of the main bundle),
  which renders into an offscreen canvas that the shared renderer composites into the layer box. Live in the editor
  preview, hosted OBS sources and anywhere else `LiveCanvas` draws.
- a **static 2D fallback** in `packages/renderer/src/effects.ts`, drawn by server exports, preview generation and
  browsers without WebGL. Every effect must look intentional as a still.

Layer transform, `opacity`, `blend`, `visibleWhen` and ordering work like any other layer. Effects are decoration:
lock them in catalog templates.

| Effect | `config` |
|---|---|
| `paper-crumple` | `intensity` 0..1 (displacement strength), `fps` 4..24 (stop-motion step rate, default 10), `tint` (paper color), `seed` (int). A looping crumpled-paper animation stepped at a low frame rate so it reads like stop motion; the fallback is a creased-paper facet texture in the same tint. |

Adding an effect: extend `EffectName` in `packages/templates/src/schema.ts`, add the runtime module + registry entry in
`apps/web/src/lib/effects/registry.ts`, add the fallback drawer in `packages/renderer/src/effects.ts`, and cover both in
tests. Eyeball it on `/dev/effects`.

## 7. Animation presets

`animation: { "preset", "duration", "delay", "loop", "easing", "intensity" }`

- Entrances (play once, settle): `fade-in`, `slide-up`, `slide-down`, `slide-left`, `slide-right`, `scale-in` — closing
  cards stagger these (~140 ms apart) across a 5–8 s timeline.
- Loops (set `loop: true`, keep them subtle on stream screens): `pulse`, `float`, `blink`, `spin`, `marquee`, `shimmer`, `glitch`.
- Static exports and previews render the settled frame (`time` undefined); WebM / hosted sources render the timeline.
- Easings: `linear`, `ease-in`, `ease-out`, `ease-in-out`, `spring`.

## 8. Versioning

- `id` never changes. Bump `version` for every published content change; the server snapshots each version in
  `template_versions` and projects stay pinned to the version they were created with (the editor offers upgrades).
- Safe changes: colors, positions, new decorative layers, new optional fields with defaults.
- Breaking for saved projects (avoid; if unavoidable, ship as a new template id): removing or renaming a field key,
  changing a field's type, changing the id of an editable layer, removing an artboard.
- `schemaVersion` only changes with a schema migration (lead-owned).

## 9. Publishing from the admin dashboard

1. Start from a file in `packages/templates/catalog-json/` (or export an existing template from the dashboard).
2. Paste it into the template JSON editor, change `id`, `name`, `version: 1`, and edit.
3. The editor validates with `parseTemplate` and shows a live browser preview with the renderer — check every artboard
   and every select option (screens, panel labels), with brand sync on and off.
4. Save as draft, review, then publish. Attach the template to a product (or create one) so it appears in the store; free
   templates need `license.tier: "free"` and a $0 product.
5. Regenerate static previews if the template should have storefront images (`npx tsx scripts/render-previews.ts <id>`),
   or upload preview media on the product.

For built-in templates: edit `styles/<style>.ts`, run `npm test` (validates the whole catalog and renders every artboard ×
option), then `npx tsx scripts/render-previews.ts` and commit previews + `catalog-json`.

## 10. Licensing rules for assets and fonts

- **Fonts**: only families in `packages/templates/src/fonts.ts` (all SIL OFL 1.1, vendored with licenses in
  `apps/web/public/fonts/licenses`). Never reference system or web fonts — server exports would not match.
- **Images**: original work only. The catalog's defaults are procedurally generated (`scripts/generate-samples.ts`).
  No stock photos without a redistribution license, no game screenshots, key art, characters or UI.
- **Marks**: no third-party logos (Twitch, YouTube, Kick, Discord, X…). Platform *names* as text are fine; use the generic
  glyphs in `kit.ts` `ICONS` (chat bubbles, play, bell…) instead of brand icons.
- **Language**: verify non-English copy with its meaning documented in the style file (see `japanese-streetwear.ts`).
- **Static asset paths**: images must live under `/template-assets/…` (or be user uploads `asset://…`). The server renderer
  never fetches arbitrary URLs.
- **License field**: `standard` covers personal and monetized creator use; `extended` is required for client work or
  reselling designs made with the template.

## 11. Built-in catalog at a glance

62 templates across 10 styles (`npx tsx scripts/render-previews.ts` lists them). Free tier (the acquisition funnel):
`thumb-tactical-breach`, `thumb-jp-drop`, `screens-retro-insertcoin`, `screens-minimal-air`, `overlay-fps-killcam`,
`webcam-cozy-polaroid`, `closing-clean-outro`, `closing-editorial-colophon`, `banner-vapor-horizon`, `panels-minimal-line`.

Products are generated in `catalog/products.ts`: per style a pack per template group, a $0 product per free template and a
Complete Kit bundle whose compare-at price is the sum of its parts.
