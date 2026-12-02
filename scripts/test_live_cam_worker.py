"""Offline lifecycle checks: python -m unittest discover -s scripts -p test_live_cam_worker.py"""
import threading
import unittest
from unittest.mock import Mock, patch
from uuid import uuid4

from live_cam_worker import LivePipe, Stream, Worker, clock


class BroadcastLifecycle(unittest.TestCase):
    def setUp(self):
        self.cam = Mock()
        self.cam.open.return_value = (Mock(), Mock())
        self.worker = Worker(self.cam, b"local test", "http://localhost", 1, [])
        self.addCleanup(self.worker.close)
        self.cmd = dict(op="watch", sessionId=str(uuid4()), epoch=str(uuid4()), game="Valorant",
                        platform="kick", channel="channel", exp=clock()+32000)
        # Reader threads stop on the same event used to release the real HLS subprocess.
        self.reader = patch.object(Stream, "watch", lambda stream: stream.shutdown.wait(5))
        self.reader.start()
        self.addCleanup(self.reader.stop)

    def test_heartbeat_shares_one_reader_and_stop_fences_inflight_renewal(self):
        self.worker.accept(self.cmd)
        self.worker.accept(self.cmd)
        self.cam.open.assert_called_once_with("Valorant")
        stream = self.worker.streams[self.cmd["sessionId"]]
        self.worker.accept({**self.cmd, "op":"stop"})
        stream.thread.join(1)
        self.assertFalse(stream.thread.is_alive())
        self.assertEqual(self.worker.accept(self.cmd)["status"], "Broadcast disconnected")
        self.cam.open.assert_called_once()

    def test_context_is_scoped_to_share_and_window(self):
        self.worker.accept(self.cmd)
        now = clock()
        self.worker.streams[self.cmd["sessionId"]].pictures.extend([(now-20000,"old"),(now-9000,"early"),(now,"latest")])
        read = {**self.cmd,"op":"context","end":now}
        self.assertEqual([x["jpeg"] for x in self.worker.accept(read)["images"]],["early","latest"])
        self.assertEqual(self.worker.accept({**read,"epoch":str(uuid4())})["images"],[])

    def test_billing_counts_only_contiguous_frames_and_settles_a_grant_once(self):
        cmd = {**self.cmd, "meterGrant": str(uuid4())}
        self.assertIsNone(self.worker.accept(cmd)["meter"])
        stream = self.worker.streams[cmd["sessionId"]]
        start = clock() - 11000
        with patch.object(stream, "flush_meter") as flush:
            for offset in (0, 100, 200, 10100, 10200):
                stream.meter_frame(start + offset)
            receipt = self.worker.accept(cmd)["meter"]
            self.assertEqual(receipt["elapsedMs"], 300)
            self.assertEqual(receipt["grant"], cmd["meterGrant"])
            self.assertEqual(self.worker.accept(cmd)["meter"], receipt)
            renewed = {**cmd, "meterGrant": str(uuid4())}
            self.assertIsNone(self.worker.accept(renewed)["meter"])
            self.assertNotEqual(stream.meter_reader, receipt["reader"])
            flush.assert_called_once()
            stream.meter_frame(clock()-100)
            stream.meter_frame(clock())
            final = self.worker.accept({**renewed, "op":"stop"})["meter"]
            self.assertEqual(final["grant"], renewed["meterGrant"])
            self.assertGreaterEqual(final["elapsedMs"], 100)
            self.assertLess(final["elapsedMs"], 300)

    def test_expired_combat_never_calls_observation_endpoint(self):
        stream = Stream(self.worker,self.cmd)
        with patch("live_cam_worker.publish") as publisher:
            stream.publish(clock()-2400,3,"knock",43.2)
        publisher.assert_not_called()
        self.assertEqual(stream.dropped,1)

    def test_decoder_receives_a_non_seekable_pipe(self):
        handle=Mock()
        raw=LivePipe(handle)
        self.assertFalse(raw.seekable())
        self.assertFalse(hasattr(raw,"seek"))
        raw.read(1024)
        handle.read.assert_called_once_with(1024)
