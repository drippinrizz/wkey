# Live buddy

## Try it

Open the signed-in **/buddy** page. Set the Twitch chat channel if you want chat. In **Live session**, choose **Hear my mic**, **Watch my broadcast**, or both. For video, select Twitch or Kick, enter the live channel name and choose the game. Click **Start live session**. Keep the tab open. Use the existing buddy URL as an OBS Browser Source.

The platform supplies the broadcast that viewers receive, including stream audio, overlays and any avatar already in the scene. Kick video can be paired with Twitch chat. The browser mic has its own device label, level meter and mute. It may hear audio that OBS has muted. Optional English transcription runs on the selected microphone in a browser worker. First use downloads a 40 MB model from WKeyClub. Raw microphone audio stays on the device. Wait for **Listening for words**, then speak and pause. **Heard** shows the finalized words. Address the buddy by name or ask it a direct question. An authorized AI line appears in both the creator preview and OBS, with one charge for the line. Demo pokes affect the builder preview. **Say on stream** reaches connected overlays.

Once mic permission is granted, **Microphone input** lets you switch devices. A moving meter shows that the browser hears the selected device. **Speech received** or **Loud sound received** means the event returned over the live signal connection. The creator preview and OBS both animate that event. Browser transcription and AI can stay off for this check.

**Opening broadcast playlist**, **Broadcast frames reaching CAM**, and **first observation received** indicate progressively later stages. The last one means the WKeyClub publisher accepted an observation. The OBS recording below verifies the separate rendering step. An offline channel retries independently. **Stop watching broadcast** releases the reader. You can reconnect video and mic separately.

## Shared memories

In the builder, **Memory → Shared memories** lets the streamer search or forget episodes. During a live session Buddy saves confirmed results, highlights, raids, selected remarks, and direct conversations that received a visible reply. Microphone remarks require **Transcribe speech**. The memory switch controls both collecting and using history. Each buddy keeps up to 160 episodes of each kind.

On a new turn Buddy searches its own history using the current words or gameplay. Replies receive up to three dated excerpts along with the current context and the configured personality. The public chat path can recall broadcast events and chat. The signed-in streamer can also ask about their earlier microphone conversations.

Apply the database migration with `npm run db:migrate`. PostgreSQL keyword search works immediately. For local semantic search, set `DATABASE_URL` in the encoder process and `BUDDY_MEMORY_ENCODER_URL=http://127.0.0.1:8796/embed` in the web process. The following commands start the CPU encoder with pinned MiniLM weights. Subsequent starts can omit `--download`.

```powershell
python -m pip install numpy onnxruntime tokenizers "psycopg[binary]" huggingface_hub
python scripts/buddy_memory_encoder.py --download --model-dir .data/buddy-memory-model
```

The encoder indexes new episodes in the background. Recall falls back to text search if the encoder takes over 160 ms. Saving and searching do not call a paid model. A generated AI reply uses the existing quip credit.

## Run the worker

The worker uses two existing CCT components on the same decoded broadcast. The v10 classifier reports fast combat cues. CCT’s live combat engine reads sampled game frames, broadcast speech and available Twitch chat. Its screen reader can verify a round or match result as soon as the banner appears. A confirmed win triggers a celebration in both the preview and OBS, including when the buddy’s AI commentary is off. The engine also reviews highlights every two minutes. Buddy refers to those as earlier plays.

Point `CCT_ROOT` at the checkout containing `kill_labels/classifier/live.py` and its `models/v10` weights. CAM also uses the pretrained DINOv2-small timm backbone. To run the combat engine on this machine, pass the live checkout and CCT's provider configuration to the worker. The local worker opens the public broadcast, runs CAM on the selected device, and calls Google's vision models and AssemblyAI directly. Local browser mic transcription is independent.

From the WKeyClub **site** directory, PowerShell on the tested NVIDIA configuration:

```powershell
$cct = 'C:\Users\camco\Documents\chatclipthat2\.claude\worktrees\cam-combat'
$live = 'C:\Users\camco\Documents\cct_live_engine'
$cctEnv = 'C:\Users\camco\Documents\chatclipthat2\.env'
py -3.11 -m venv .data\cam-venv
$python = '.\.data\cam-venv\Scripts\python.exe'
& $python -m pip install torch==2.9.1 torchvision==0.24.1 --index-url https://download.pytorch.org/whl/cu126
& $python -m pip install -r scripts/requirements-live-cam.txt
$env:WKEY_CAM_SECRET = python -c "import secrets; print(secrets.token_urlsafe(32))"
$env:WKEY_CAM_URL = 'http://127.0.0.1:8791'
$siteOrigin = 'http://localhost:3000'
& $python scripts/live_cam_worker.py --cct $cct --cct-live-root $live --cct-env $cctEnv --app $siteOrigin --device cuda --port 8791 --streamlink .\.data\cam-venv\Scripts\streamlink.exe
```

Use CCT's existing Google credential file on this machine. If its configuration names a path inside a container, set `GOOGLE_APPLICATION_CREDENTIALS` to the local file in the worker shell. Keep the provider configuration in that shell. The site needs the worker URL and shared secret.

Provision the **same** secret securely in the web environment. The worker holds the CCT weights. On first start, timm needs the pretrained backbone available in the Hugging Face cache or network access to fetch it. An existing cache works with `HF_HUB_OFFLINE=1`. For CPU, use the PyTorch CPU wheel index and `--device cpu`. The CPU benchmark below missed realtime at this model size.

In the web shell, set `NEXT_PUBLIC_SITE_URL` to the address the streamer and OBS will use before building. The copied OBS URL uses that origin. Set the worker URL and shared secret in the same web environment, then apply the migration and start the site.

```powershell
$env:NEXT_PUBLIC_SITE_URL = 'http://localhost:3000'
npm run db:migrate
npm run build
npm run start
```

For hosted web instances, set `WKEY_CAM_URL` to the worker’s reachable HTTPS control address and `--app` to the canonical WKeyClub origin for authenticated callbacks. A long-running worker handles Streamlink, decoding and inference. The web deployment handles short control requests and SSE. Use a single worker endpoint for this release. It admits one active session by default. A multi-replica worker tier would need session affinity. Keep the worker and web hosts time-synchronized. AI commentary also uses the web app’s existing Anthropic key, owner credits and budget configuration.

Deploy CCT’s private provider functions with `modal deploy scripts/cct_combat_models.py`. The `model_json` function uses the project’s prediction role through Modal workload identity and the `cct-live-combat-gemini` secret for Flash. The `transcribe` function uses `cct-live-combat-transcription` for AssemblyAI. Deploy the WKeyClub gateway and L4 reader with `modal deploy scripts/live_cam_modal.py`. One GPU container handles a live session and scales down when its lease ends. The Modal secret named `wkeyclub-live-cam` and the Vercel production environment must contain the same `WKEY_CAM_SECRET`. Set Vercel’s `WKEY_CAM_URL` to the HTTPS gateway URL printed by Modal.

## What runs

- CCT’s `fin5/ingest.py` uses Streamlink to consume Twitch HLS. Its CAM worktree’s `kill_labels/classifier/live.py` resolves platform video and sends decoded RGB and audio to `Embedder`, `Audio` and `Scorer`. The WKeyClub worker connects Streamlink’s Twitch or Kick low-latency reader to those actual CAM components through PyAV. Platform acquisition runs on the worker. The signed-in page sends channel selection and microphone transitions.
- v10 consumes 1280 × 720 video at 10 fps and 16 kHz mono audio. Its full-frame and aim crops are 168 px. Its feed and banner crops are 518 × 238. The five-model ensemble needs five future frames (500 ms). Scores concern kills, knocks and deaths. A detected event briefly raises action to 3. After 1.6 seconds without another event it returns to 0. Holding an angle or firing without a detected event can remain quiet. The buddy makes no victory claim from intensity.
- Each owner session has an independent ID, a rotating broadcast connection ID and a 32-second PostgreSQL lease. The first creator tab owns capture. Its heartbeat runs every seven seconds. OBS instances subscribe to the existing PostgreSQL notification channel. They do not own the reader or request a second live interpretation. Stop, disablement, token rotation and expired leases fence callbacks. A restarted worker can reacquire the feed on a subsequent heartbeat.
- At most 12 pending frames wait for inference. A gap resets the temporal sequence. All frames, audio, model history and optional small commentary images stay in bounded memory. The worker rejects a combat result more than 1.9 seconds behind its local playback clock. Platform distribution delay happens **before** that clock. Independent media PTS travels in `observation.mediaTime`.
- The mic runs in a Web Audio worklet. It sends a speech onset or a sudden level rise after hysteresis and cooldown. The meter stays local. With shared memory enabled, selected lines and displayed exchanges persist as text. Up to 15 seconds of current evidence, three broadcast images and three retrieved memories can reach the WKeyClub brain.
- WKeyClub's optional commentary call writes a line from a selected moment. CCT's vision and broadcast transcription incur their own provider charges while combat mode watches a feed. A commentary moment has a session-scoped claim, a 20-second producer cooldown, a provider timeout, freshness checks and one-time display authorization. A generated line costs one owner credit even if it becomes stale before display. Silence, refusal and provider failure refund the credit. Commentary provider usage is recorded in the site's usage ledger.

## Verification

### Production smoke test, December 1, 2026

The release ran on `https://wkeyclub.com/buddy` with production Supabase, a dedicated test sign-in and a separate portable OBS instance. A recorded spoken phrase went through Chrome’s native microphone capture. The creator preview and OBS both moved. Muting stopped events, reconnecting resumed them and a second capture tab received HTTP 409. OBS also reacted to live Twitch chat. A typed line appeared in OBS and the signal subscriber received it once.

With browser microphone permission denied, the page displayed its recovery instructions. Granting permission and selecting another input restored visible reactions in both the creator preview and OBS with speech recognition unavailable.

The hosted overlay renewed its SSE connection after 225.7 seconds and visibly rendered a replayed CAM event sent through the new connection. Concurrent attempts to interpret one moment on the test account with zero credits yielded one HTTP 402 and one coalesced response, with no displayed line.

After 33 seconds without a heartbeat the old producer received HTTP 409 when sending a mic cue. A replacement producer could then start and stop normally.

The production L4 worker opened both public streams in a single 37-second check. Twitch and Kick each produced an action-0 observation. The Twitch reader dropped eight frames during startup. Kick reported zero drops at its first observation. A separate labeled action-3 replay through the compatible CAM publishing API produced an OBS draw. The production test did not record a live kill. Modal reported zero running containers for this app after the session ended.

### Local timing and failure tests

The [OBS excerpt](studio-proof/live-hls-obs.mp4) shows the hosted buddy during a local HLS replay of recorded Valorant, with real CCT weights, controlled mic input, live Twitch chat and a fixture commentary provider. The longer measurement ran for 245.6 seconds on the same workstation. Separate production-build Next.js processes handled the producer and the OBS subscriber, sharing PostgreSQL. The session delivered mic, chat and CAM motion after the 225-second SSE timeout. A second overlay opened and refreshed during the session. This run did not exercise Vercel or Supabase over the public internet.

Hardware and transport were an AMD Ryzen 5 7600, RTX 3060, Chrome 158, portable OBS 32.2.2 with CEF 127, 640 × 720 source at 60 fps, Streamlink HLS, PostgreSQL LISTEN/NOTIFY and SSE. The fixture used 1-second HLS segments and a two-segment live edge. OBS drew the authored slime. Its frame receipt requires at least one CSS pixel of rig movement. All endpoint clocks in these measurements shared one workstation. [Redacted timing samples](studio-proof/live-session-measurements.json)

| Measurement | Sample | Median | p95 |
| --- | ---: | ---: | ---: |
| Scheduled audio onset to first OBS motion | 39 / 39 | 170 ms | 256 ms |
| Twitch API receipt to first matched OBS motion | 35 draws | 12 ms | 94 ms |
| CAM-scored broadcast frame on the worker playback clock to first matched OBS motion | 28 / 33 event cues | 599 ms | 637 ms |
| Same frame on the fixture broadcaster’s HLS program clock to first matched OBS motion | 28 | 1,671 ms | 1,709 ms |
| First visible shot in the replay to the matched death reaction | 16 / 17 repeated plays | 4,578 ms | 4,661 ms |
| Visible death in the replay to that reaction | 16 / 17 repeated plays | 1,578 ms | 1,661 ms |
| Moment selection to first visible commentary character, local model fixture | 9 / 9 | 84 ms | 120 ms |

The audio fixture contained 31 ordinary 2.4-second phrases represented by a sustained signal, eight loud onsets, seven short taps and silence. All 39 onsets produced a draw during the signal. No tap or silence produced a mic event. A separate run fed a locally synthesized spoken sentence through Chrome’s native mic capture API with browser transcription unavailable. No physical microphone timing or real-room false-trigger rate was established.

The creator-side witness received 71 Twitch messages during the long run. The overlay has its own Twitch connection. Noise filtering, priority holds and crowd coalescing mean a message need not produce a pose. The 35-draw statistic covers matched overlay receipts. Five of 33 emitted CAM combat cues had no separately matched draw.

The shot and death reference positions were visually annotated at about 5.8 and 8.8 seconds in one repeated 14-second clip, with about 0.2 seconds of reference resolution. There were 17 detections around the visible death. There were also 16 death detections near the replay cut, which are excluded from the visually annotated figures. This is one scene repeated, not 17 independent matches. About 1.07 seconds of the replay delay was already in the HLS feed. The model’s 500 ms look-ahead and its focus on events near the end of combat account for further delay. **The one-second gameplay-onset target was missed.**

Separately, real public Twitch (`summit1g`) and Kick (`faka098`) each ran through the signed-in platform selector and real classifier for 28 seconds. Both published an action-0 observation. Neither interval produced a matched combat draw. Their original game-PC clocks were unavailable, so the replay’s broadcast delay must not be attributed to either service.

The four-thread CPU microbenchmark processed 100 frames with the real v10 weights and crops, the supported no-audio path, and no network or OBS load. Median compute was 482 ms per frame, p95 742 ms, and throughput 1.92 fps against the required 10 fps. It detected a death in the recorded clip. The long HLS run used CUDA and broadcast audio. Fleet capacity has not been measured.

The slow-worker check held a genuine CAM death result for an extra 2.1 seconds. At 2,664 ms old it was dropped and the last published level stayed quiet. The local provider failure checks sent concurrent retries. A three-second successful call spent one credit and displayed once. A timeout refunded the credit. A zero balance returned HTTP 402. Mic and Twitch motion continued in all three cases. CAM motion was also recorded during the timeout and empty-balance checks. No paid model request was made, so actual provider cost and latency remain unmeasured.

The checks also covered denied microphone permission and reconnection, unsupported transcription, chat-only and channel-free operation, video disconnect with mic still running, expired and rotated session credentials, and an OBS connection renewal. Focused regression commands:

```powershell
npm test
python -m unittest discover -s scripts -p test_live_cam_worker.py
```
