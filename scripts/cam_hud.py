"""Find screen-locked HUD edges on a CPU. Feed a replay file or a local game/OBS camera.

python scripts/cam_hud.py --video game.mp4                 # JSONL, one reading per video second
python scripts/cam_hud.py --camera 0 --publish              # WKEY_CAM_CONNECTION from the builder
"""
import argparse
import json
import os
import sys
import time
import uuid
from urllib.error import HTTPError, URLError

import cv2
import numpy as np

from cam_buddy import publish


class HudDetector:
    """Accumulate stationary edges only while nearby gameplay pixels change."""

    def __init__(self):
        self.previous = None
        self.previous_edges = None
        self.persistence = None

    def update(self, frame):
        h, w = frame.shape[:2]
        ratio = min(1, 384 / max(h, w))
        image = cv2.resize(frame, (max(1,round(w*ratio)), max(1,round(h*ratio))), interpolation=cv2.INTER_AREA)
        gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        h, w = gray.shape
        edges = cv2.Canny(gray, 38, 92)
        nearby = cv2.dilate(edges, np.ones((3, 3), np.uint8))
        if self.previous is None or self.previous.shape != gray.shape:
            self.previous, self.previous_edges = gray, edges
            self.persistence = np.zeros_like(gray, dtype=np.float32)
            return []

        change = cv2.absdiff(gray, self.previous)
        moving = (change > 13).astype(np.float32)
        neighborhood = max(15, round(min(h,w)*.30))
        local_motion = cv2.blur(moving, (neighborhood, neighborhood))
        # Static corridors, paused menus and letterbox edges cannot acquire confidence
        # just by being visible. Previously learned HUD edges can survive a pause.
        blue, green, red = cv2.split(image)
        peak = cv2.max(cv2.max(blue,green),red)
        floor = cv2.min(cv2.min(blue,green),red)
        markings = (gray>145) | ((peak-floor>47) & (peak>110))
        near_marking = cv2.dilate(markings.astype(np.uint8),np.ones((3,3),np.uint8)) != 0
        supported = (edges != 0) & (self.previous_edges != 0) & (change < 22) & near_marking
        learning = (local_motion > .075) & (moving.mean() > .038)
        self.persistence[learning] *= .63
        self.persistence[learning & supported] += .37
        self.persistence[nearby == 0] *= .48
        self.previous, self.previous_edges = gray, edges

        stable = (self.persistence >= .66) & (nearby != 0)
        # Restrict evidence to the four areas a small buddy can cover. Central action,
        # crosshairs and centered subtitles still belong to the game observation pipeline.
        stable[round(.31*h):round(.69*h),:] = False
        stable[:,round(.41*w):round(.59*w)] = False
        groups = cv2.dilate(stable.astype(np.uint8), np.ones((3, max(3,round(w*.022))),np.uint8))
        contours, _ = cv2.findContours(groups, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        boxes = []
        for contour in contours:
            x,y,bw,bh = cv2.boundingRect(contour)
            pixels = stable[y:y+bh,x:x+bw]
            count = int(pixels.sum())
            if count < 7 or bw < max(4,.019*w) or bh < max(3,.010*h):
                continue
            if bw*bh > .10*w*h or count/(bw*bh) < .10:
                continue
            # Exclude long single scene seams. Glyph clusters, icons and bars have
            # stable gradients in both axes, including the ends of narrow meters.
            sample = gray[y:y+bh,x:x+bw]
            if np.ptp(sample) < 38:
                continue
            gx = np.abs(cv2.Sobel(sample,cv2.CV_16S,1,0))
            gy = np.abs(cv2.Sobel(sample,cv2.CV_16S,0,1))
            if min((gx[pixels]>44).sum(), (gy[pixels]>44).sum()) < max(2,.10*count):
                continue
            confidence = float(self.persistence[y:y+bh,x:x+bw][pixels].mean())
            # Integer grid corners keep edges within [0,1] after rounding.
            left,top = round(1000*x/w), round(1000*y/h)
            right,bottom = round(1000*(x+bw)/w), round(1000*(y+bh)/h)
            region = dict(x=left/1000, y=top/1000, w=(right-left)/1000, h=(bottom-top)/1000,
                          confidence=round(confidence,2))
            boxes.append((count*confidence,region))
        boxes.sort(key=lambda entry:entry[0], reverse=True)
        return [region for _,region in boxes[:12]]


class HudOutput:
    def __init__(self, connection):
        self.connection = connection
        self.session = uuid.uuid4().hex
        self.sequence = 0
        self.last_attempt = -float('inf')

    def send(self, regions, final=False):
        self.sequence += 1
        event_id = f'hud:{self.session}:{self.sequence}'
        row = {'hud':regions}
        if not self.connection:
            print(json.dumps(row,separators=(',',':')),flush=True)
            return
        # Heartbeats retry the latest complete state, including empty frames. At shutdown
        # retry the explicit clear with the same id, including the lost-response case.
        for attempt in range(3 if final else 1):
            time.sleep(max(0,1.0-(time.monotonic()-self.last_attempt)))
            self.last_attempt = time.monotonic()
            try:
                publish(row,event_id,self.connection)
                return
            except (HTTPError,URLError,TimeoutError,OSError,ValueError) as exc:
                print(f'HUD update failed ({type(exc).__name__})',file=sys.stderr)
                if final and attempt == 2:
                    raise SystemExit('Could not confirm the final empty HUD reading.')


def main():
    parser = argparse.ArgumentParser(description=__doc__,formatter_class=argparse.RawDescriptionHelpFormatter)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument('--video',metavar='FILE')
    source.add_argument('--camera',metavar='INDEX',type=int)
    parser.add_argument('--fps',choices=[3,4,5],default=4,type=int)
    parser.add_argument('--publish',action='store_true',help='Send to WKEY_CAM_CONNECTION instead of printing JSONL.')
    opts = parser.parse_args()
    connection = json.loads(os.environ['WKEY_CAM_CONNECTION']) if opts.publish else None
    cap = cv2.VideoCapture(opts.camera if opts.camera is not None else opts.video)
    if not cap.isOpened():
        raise SystemExit('Could not open the game video source.')
    cv2.setNumThreads(1)
    detector, output = HudDetector(), HudOutput(connection)
    source_fps = cap.get(cv2.CAP_PROP_FPS)
    if opts.video and not source_fps > 0:
        cap.release()
        raise SystemExit('The video needs a valid frame rate.')
    if opts.camera is not None:
        cap.set(cv2.CAP_PROP_BUFFERSIZE,1)
    start, frame_index, next_sample, next_reading = time.monotonic(), 0, 0., 0.
    try:
        while True:
            if opts.video:
                # Sequential grabs avoid unnecessary frame conversions and repeated keyframe seeks.
                if not cap.grab(): break
                stamp = frame_index/source_fps
                frame_index += 1
                if stamp+1e-6 < next_sample: continue
                ok, frame = cap.retrieve()
                if opts.publish:
                    time.sleep(max(0,start+stamp-time.monotonic()))
            else:
                time.sleep(max(0,start+next_sample-time.monotonic()))
                ok, frame = cap.read()
                stamp = time.monotonic()-start
            if not ok: break
            regions = detector.update(frame)
            next_sample = (int(stamp*opts.fps+1e-6)+1)/opts.fps
            if stamp+1e-6 >= next_reading:
                output.send(regions)
                next_reading = int(stamp+1e-6)+1
    except KeyboardInterrupt:
        pass
    finally:
        cap.release()
        output.send([],final=True)


if __name__ == '__main__':
    main()
