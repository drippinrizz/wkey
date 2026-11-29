# OBS verification

This ten-minute Twitch capture used the earlier rig and renderer. The revised liquid and paper performances have their own [browser recordings](./README.md).

On November 28, 2026 at 8:48 p.m. Arizona time, one transparent WKeyClub browser source rendered the gelatinous slime for 605.48 seconds while the API listened to real Twitch chat from `summit1g`. The isolated scene used a 640 × 720 canvas and a 60 fps source in OBS 32.2.2 on Windows, with CEF 127, WebGL 2 and an NVIDIA RTX 3060. The recorded source used the local development server and the accessory fit from the start of the run. The recording and release asset hashes are in the [measurements](./measurements.json).

| Observation | Result |
| --- | --- |
| Twitch inputs in the recording window | 259 |
| Rendered cue IDs matched to Twitch inputs | 147 |
| Receipt to first visible motion across matched cues | 9 ms median, 88.6 ms p95, 149 ms maximum |
| OBS compositor and browser animation callbacks | Both measured 60 fps median |
| Frame skips during the sampled interval | 3 compositor frames, 0 encoder frames |
| Longest interval between Twitch inputs | 14.41 seconds. Two recorded frames one second apart near the end differed on 70,829 pixels in the model region. |

At 3:52.588, a real **KEKW** message matched a laugh pose and a glance toward chat. The first qualifying draw came 136 ms after API receipt. The short excerpt identifies that moment. The full recording is a 640 × 720, 60 fps viewing encode of the OBS capture. The redacted samples preserve receipt and frame measurements for each matched cue. [Live Twitch excerpt](./live-twitch.mp4) · [Full ten-minute recording](./full-live-twitch.mp4) · [Timing samples](./timing-samples.json)

In a separate OBS recording, the release-build API received four **synthetic CAM observations** through the CPU adapter with Twitch disabled. The first qualifying draws arrived in 8, 13, 20 and 10 ms, giving a median of 11.5 ms. The fine-tuned CAM model was still training. Its live video inference latency and simultaneous operation with Twitch remain unmeasured. [Watch the synthetic CAM excerpt](./synthetic-cam.mp4).

Both timings start when WKeyClub's API receives an input and end at the first WebGL draw whose tracked rig landmark has moved at least one CSS pixel. The API and browser shared the same machine clock. The figures cover the API-to-overlay path and exclude camera inference, upstream Twitch transit, OBS output encoding and viewer delivery.
