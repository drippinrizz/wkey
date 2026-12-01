"""Offline integration with the native CCT checkout specified by CCT_LIVE_ROOT."""
import io
import os
import queue
import sys
import tempfile
import threading
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

import cct_combat


@unittest.skipUnless(os.environ.get("CCT_LIVE_ROOT"), "requires CCT's live checkout")
class CombatBroadcast(unittest.TestCase):
    def test_empty_screen_read_checks_frames_for_a_confirmed_result(self):
        with patch.object(sys, "path", [os.environ["CCT_LIVE_ROOT"], *sys.path]):
            from cct_simple import observe, runs
        frames = [(t, Path(f"{t}.jpg")) for t in (0, 2, 4)]
        verifier = Mock()
        with (patch.object(observe, "describe", return_value=[]),
              patch.object(runs, "verify") as check):
            for result, scope, shown, expected in (
                ("win", "match", "YOU ARE THE CHAMPION", True),
                ("loss", "round", "DEFEAT", True),
                ("none", "unclear", "", False),
                ("win", "unclear", "Scoreboard", False),
                ("win", "match", "", False),
            ):
                with self.subTest(result=result, scope=scope, shown=shown):
                    check.return_value = {"result":result, "scope":scope, "shown":shown}
                    line, checked = cct_combat.analyze_strip(Mock(), verifier, frames, Path("screen.json"))
                    check.assert_called_with(verifier, frames, (0, 4.01))
                    if expected:
                        self.assertEqual(line["text"], shown)
                        self.assertEqual(checked, check.return_value)
                    else:
                        self.assertEqual((line, checked), (None, None))

    def test_local_mode_uses_cct_clients_and_upload_without_modal(self):
        with patch.object(sys, "path", [os.environ["CCT_LIVE_ROOT"], *sys.path]):
            from cct_simple import live_run, llm, speech
        with (tempfile.TemporaryDirectory() as temp, patch.dict(os.environ, {}, clear=True),
              patch.object(llm, "Gemma") as gemma, patch.object(llm, "GeminiFlash") as flash,
              patch.object(live_run, "upload", return_value="test-audio") as upload,
              patch.object(speech, "transcribe", return_value={"words":[{"text":"won"}]}) as asr,
              patch.object(cct_combat, "CctModel", side_effect=AssertionError("unexpected Modal call"))):
            root = Path(temp)
            env = root / ".env"
            env.write_text("GOOGLE_APPLICATION_CREDENTIALS=test.json\nGOOGLE_API_KEY=fixture\n"
                           "ASSEMBLYAI_KEY=fixture\nUNRELATED_TEST_SETTING=unused\n", encoding="utf8")
            reader, verifier, transcribe = cct_combat.providers(root, env)
            self.assertIs(reader, gemma.return_value)
            self.assertIs(verifier, flash.return_value)
            self.assertEqual(Path(os.environ["GOOGLE_APPLICATION_CREDENTIALS"]), root/"test.json")
            self.assertNotIn("UNRELATED_TEST_SETTING", os.environ)
            wav = root / "broadcast.wav"
            self.assertEqual(transcribe(wav), [{"text":"won"}])
            upload.assert_called_once_with(wav)
            asr.assert_called_once_with("test-audio", wav.with_suffix(".json"), deadline_s=65)

    def test_confirmed_result_reaches_buddy_once_and_combat_window_reads_same_feed(self):
        from PIL import Image
        import modal
        with patch.object(sys, "path", [os.environ["CCT_LIVE_ROOT"], *sys.path]):
            from cct_simple import live

        image = io.BytesIO()
        Image.new("RGB", (480, 270), (39, 110, 27)).save(image, "JPEG")
        jpeg = image.getvalue()
        inputs, receipts, statuses = queue.Queue(), queue.Queue(), queue.Queue()
        screen_clock = [0]
        scoreboard = [False]
        found = threading.Event()

        def model_answer(prompt, schema, **options):
            fields = schema["properties"]
            if "strips" in fields:
                self.assertTrue(options["images"])
                return {"strips": [{"strip":1, "screen":"Scoreboard" if scoreboard[0] else "ROUND WON",
                                    "event":"", "action":0, "game":"Valorant"}]}
            if "result" in fields:
                self.assertTrue(options["images"])
                return {"result":"none" if scoreboard[0] else "win", "scope":"round", "at":screen_clock[0],
                        "shown":"" if scoreboard[0] else "ROUND WON", "winner":"", "broadcast":False}
            self.assertIn("moments", fields)
            found.set()
            return {"moments":[]}

        def publish(observation, event_id, connection, *, capture, timeout):
            receipts.put((observation, capture))
            return {"published":True}

        def feed(start):
            screen_clock[0] = start + 2
            for t in (start, start+2, start+4):
                inputs.put((1_000_000+t*1000, jpeg, bytes(64000)))
            return receipts.get(timeout=5)

        model = Mock()
        model.json.side_effect = model_answer
        asr = Mock()
        asr.remote.return_value = []
        with (tempfile.TemporaryDirectory() as temp,
              patch.object(cct_combat, "CctModel", return_value=model),
              patch.object(cct_combat, "publish", side_effect=publish),
              patch.object(cct_combat, "now_ms", side_effect=lambda:1_000_000+screen_clock[0]*1000),
              patch.object(modal.Function, "from_name", return_value=asr),
              patch.object(live, "real_models", wraps=live.real_models) as native_models):
            worker = threading.Thread(target=cct_combat.run,
                                      args=(inputs, statuses, temp, "session", "epoch", "kick", "local", {}))
            worker.start()
            try:
                first, capture = feed(0)
                self.assertEqual(first["outcome"], {"result":"win", "scope":"round"})
                self.assertEqual((capture["sessionId"], capture["gameEpoch"], capture["capturedAt"]),
                                 ("session", "epoch", 1_002_000))
                repeated, _ = feed(6)
                self.assertNotIn("outcome", repeated)
                scoreboard[0] = True
                quiet, _ = feed(12)
                self.assertNotIn("outcome", quiet)
                feed(120)
                self.assertTrue(found.wait(5), "CCT's native combat window should call find")
                native_models.assert_called_once_with(model, model, "combat", workers=2)
                asr.remote.assert_called_once()
                self.assertEqual(asr.remote.call_args.args[0][:4], b"RIFF")
            finally:
                inputs.put(None)
                worker.join(5)
                self.assertFalse(worker.is_alive())
