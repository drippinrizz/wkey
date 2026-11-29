# WKeyClub living buddies

**[Watch all 36 animations](./all-animations.mp4)** · [Open the frame-by-frame viewer](./animations.html) · [See the jelly on charcoal and ivory](./jelly-material.jpg)

Open `animations.html` from a local checkout to play the three characters side by side, choose any of the twelve moods, or click a diamond on a character’s timeline. Arrow keys step one frame. Shift with an arrow jumps to the next or previous key on the selected character. The shorter clips hold their final frame so you can compare the three original tempos.

The 34.5-second reel renders the shipping GLBs through the overlay’s camera and materials. All 238 keyed frame positions from Blender are present in the 24 fps exports. [Source and export timings](./animation-frames.json)

Visit `/buddy/motion` on a running checkout to play with the cursor, change performance or type a line for the puppet. The gel rests in a corner and ducks when the pointer approaches. The bag brings one wrist up beside its face to wave, folds both arms for grumpy and rests a hand at its chin to think. [Paper puppet acting](./paper-acting.mp4) · [Twelve paper poses](./paper-performances.jpg)

Select **Paper bag → Puppeteer’s hand → Say it** to see the wrist emerge through the open bag. Changing the toggle preserves speech and the current gesture. The third shot in the comparison makes the paper transparent for inspection. [Speaking with the hand on and off](./puppeteer-hand.webp) · [Full-size cutaway](./puppeteer-hand.jpg)

The bag’s repaired fold was checked in 432 browser views across 24 rotation angles, three elevations, three jaw/pose combinations and both hand settings. The original view at 240° exposed a slit across the roof and a triangle of background through the side. Both are closed on the exported mesh. [Before and after](./paper-seams-before-after.jpg) · [Eight-second turntable](./paper-seam-orbit.mp4) · [Per-view checks](./paper-seam-check.json)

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
| Saved puppeteer switch, in-flight speech and a HUD-only change through the signed HTTP endpoint and live SSE feed | [Hosted placement check with scripted HUD input](./hosted-placement.json) |
| Following the desktop mouse outside the OBS source on Windows | [Paperclip gaze comparison](./cursor-gaze.jpg) · [Native cursor measurements](./cursor-check.json) |

## OBS recordings

The current jelly ran as a single transparent OBS 32.2.2 browser source on Windows with an RTX 3060. At both 640 × 720 and 1920 × 1080 it held 60.00 fps during separate 17-second checks with zero late OBS frames. A native Windows cursor check measured the jelly at 115 px tall before the approach and 87.5 px while ducking. In the separate 18-second scripted clip, the cursor approaches, an occupied HUD sends the jelly upstairs, and its speech tail follows the skin through the move. [Watch the scripted sequence](./jelly-corner.mp4) · [Native OBS capture](./jelly-native-obs.jpg) · [Frame and timing measurements](./jelly-corner-check.json)

The CPU HUD adapter sampled a recorded 15-second OpenArena clip at 4 Hz. It located the lower-left status display in 12 of 15 one-second bins. Median detector work was 6.01 ms per sample on a Ryzen 5 7600. [Annotated replay](./hud-replay.jpg) · [CPU measurements](./hud-cpu-check.json)

An earlier gel prototype ran in one transparent 640 × 720 browser source on OBS 32.2.2 and an RTX 3060. The browser measured 60.00 fps over 12.016 seconds of idle, reaches and release. OBS drew 722 frames with zero late frames. [Historical motion and edge measurements](./gel-flow-check.json) · [Earlier slime and bag playback](./flow-and-acting.webp)

The earlier slime rig listened to real `summit1g` chat for ten minutes in the same single-source setup. At 3:52.588 it glanced toward chat and laughed at a **KEKW**. The CAM clip comes from a separate session with four synthetic observations and Twitch disabled. A live run with both inputs awaits the fine-tuned CPU model. [Real Twitch highlight](./live-twitch.mp4) · [Full Twitch recording](./full-live-twitch.mp4) · [Synthetic CAM recording](./synthetic-cam.mp4) · [Original setup and measurements](./OBS-RUN.md)

## Design progression

The earlier 17.5-second scripted runtime reel shows the buddies blinking, turning toward chat and talking during a wave. A separate prototype captured the old gel reaching toward the cursor and releasing at the wall. [Historical runtime reel](./runtime-motions.mp4) · [Historical gel-flow recording](./gel-flow.mp4)

The photographic material study guided the shapes and surfaces. The subsequent images show actual geometry and lighting rendered by the browser. [Generated visual study](./design-study.jpg) · [Slime and paper browser pass](./browser-gel-and-paper-r2.jpg) · [First three-character browser pass](./browser-three-v1.jpg) · [Early partial turn](./watch-the-screen.mp4)
