# Living buddy contract · v1

Add **one Browser source** in OBS using the builder’s existing `/s/<token>` URL. Set it to **640 × 720 at 60 fps**. The page composites a transparent model, the existing typewriter bubble, particles and the name tag. The owner’s saved channel, look and voice budget continue to apply.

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

### Animation state out

| Field | Meaning |
| --- | --- |
| `mood` | One body clip. `idle`, `happy`, `hype`, `laugh`, `love`, `surprised`, `think`, `sad`, `grumpy`, `wave`, `dance`, `sleep`. |
| `talking`, `blink`, `gaze` | Boolean mouth activity follows the bubble’s typing interval. Optional eyelid closure runs from 0 to 1, with automatic blinking when omitted. Gaze aims at `viewer`, `chat` or `gameplay`. All three layer over the body clip. |
| `energy` | 0–1 chat activity changes quiet motion speed and amplitude. Breathing and gaze vary over time. Four quiet minutes lead to a looping sleep performance. |
| `color`, `accent`, `accessory` | Two independent hex material colors and one fitted accessory ID or `none`. The eye whites, pupils, highlights and mouth use fixed materials. |
| `cue` | Optional `{id, source, receivedAt}` telemetry. The canvas emits `buddy:frame` after rendering at least one CSS pixel of iris-landmark displacement from the frame before the cue. Compare on synchronized clocks. |

### Models and accessories

Add a self-contained GLB and a version-1 manifest under [public/buddies](../apps/web/public/buddies). Register its label and manifest filename in `catalog.json`. Existing body IDs resolve through aliases. The manifest names each clip and its loop flag, two materials, the aim/mouth/lid/iris nodes, accessory node/anchor pairs, orthographic height and vertical center. Controls use glTF Y-up, +Z toward the viewer, local X for horizontal pupil travel and local Y for mouth opening and eyelid scale. Keep live face controls at unit rest scale.

For new gear, fit the mesh in Blender, parent it to its named socket on the tracking head, and put the exported anchor and child node names in the model manifest. Add the selectable ID to `accessories.json`. The player toggles visibility without reloading the rig. [Blender sources and authoring script](../art/buddies) contain the editable armatures, weighted mesh parts and actions. Rebuild with Blender 4.3 using `blender -b -P art/buddies/author.py`.
