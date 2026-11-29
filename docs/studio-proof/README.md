# WKeyClub living buddies

**[Watch all 36 animations](./all-animations.mp4)** · [Open the frame-by-frame viewer](./animations.html) · [See the speech, gaze and secondary motion reel](./runtime-motions.mp4)

Open `animations.html` from a local checkout to play the three characters side by side, choose any of the twelve moods, or click a diamond on a character’s timeline. Arrow keys step one frame. Shift with an arrow jumps to the next or previous key on the selected character. The shorter clips hold their final frame so you can compare the three original tempos.

The 33.625-second authored reel renders every frame at 24 fps through the overlay’s camera and materials. Its 236 markers are the unique keyed frame numbers per character and action in the packed Blender sources. The review uses a full-frame bake. The shipping GLBs sample every other frame. The 17.5-second runtime reel shows those shipping GLBs blinking, looking at chat, turning their backs, talking through a wave and settling into sleep. Both reels use scripted playback. [Source and export timings](./animation-frames.json)

![The translucent slime, kraft-paper puppet and steel paperclip rendered in WebGL](./family.jpg)

These are captures of the browser assets used by the overlay. The slime deforms and settles, the paper hands lag behind the shoulders, and the steel tip flexes when the clip moves. The bodies can turn either direction to watch gameplay. The nine-second browser capture holds the full rear view for 4.5 seconds. [Watch the full turn](./full-rear-turn.mp4) · [Rear still](./full-rear-turn-hold.jpg)

| What to inspect | Repository evidence |
| --- | --- |
| Editable rigs and export pipeline | [Blender sources and materials](../../art/buddies) |
| Browser assets and model selection | [GLBs, manifests, posters and catalog](../../apps/web/public/buddies) |
| Twelve authored moods on each of the three rigs | [Looping animation sheet](./all-animations.webp) · [36 stills](./moods.jpg) · [Browser measurements](./browser.json) |
| Speech, blink, gaze, recolors and five fitted accessories per rig | [Face and color sheet](./controls.jpg) · [Accessory sheet](./accessories.jpg) · [Pixel checks](./control-checks.json) |
| Stream inputs and renderer controls | [Overlay contract](../BUDDY-PERFORMANCE.md) |
| Three swaps on one hosted URL, talking through a gameplay turn and continued movement in sleep | [Hosted browser check](./hosted-check.json) |
| Following the desktop mouse outside the OBS source on Windows | [Paperclip gaze comparison](./cursor-gaze.jpg) · [Native cursor measurements](./cursor-check.json) |

## OBS recordings

The slime listened to real `summit1g` chat for ten minutes in a single transparent OBS browser source. At 3:52.588 it glanced toward chat and laughed at a **KEKW**. The CAM clip comes from a separate session with four synthetic observations and Twitch disabled. A live run with both inputs awaits the fine-tuned CPU model. [Real Twitch highlight](./live-twitch.mp4) · [Full Twitch recording](./full-live-twitch.mp4) · [Synthetic CAM recording](./synthetic-cam.mp4) · [Setup and measurements](./OBS-RUN.md)

## Design progression

The photographic material study guided the shapes and surfaces. The subsequent images show actual geometry and lighting rendered by the browser. [Generated visual study](./design-study.jpg) · [Slime and paper browser pass](./browser-gel-and-paper-r2.jpg) · [First three-character browser pass](./browser-three-v1.jpg) · [Early partial turn](./watch-the-screen.mp4)
