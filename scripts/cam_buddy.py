"""Send completed CPU classifier observations to one WKeyClub buddy.

Import publish() in the model's result callback, or pipe newline-delimited JSON rows
to this script. WKEY_CAM_CONNECTION is the JSON copied from the buddy builder.
The observation clock is seconds since capture started. Stream raw frames locally.
"""
import json
import os
import sys
import uuid
from numbers import Integral
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


def publish(observation, event_id, connection, *, capture=None, timeout=3):
    payload = {"id": event_id}
    if capture:
        payload.update({field: capture[field] for field in ("sessionId", "gameEpoch", "capturedAt")})
    if isinstance(observation, Integral) and not isinstance(observation, bool):
        payload["action"] = int(observation)
    elif isinstance(observation, dict) and "kind" not in observation:
        payload.update({k: observation[k] for k in ("action", "hud") if k in observation})
    else:
        payload["observation"] = observation
    body = json.dumps(payload).encode()
    request = Request(connection["url"], data=body, headers={
        "Authorization": "Bearer " + connection["key"],
        "Content-Type": "application/json",
    })
    with urlopen(request, timeout=timeout) as response:
        return json.load(response)


if __name__ == "__main__":
    connection = json.loads(os.environ["WKEY_CAM_CONNECTION"])
    session = uuid.uuid4().hex
    for index, line in enumerate(sys.stdin):
        if not line.strip():
            continue
        try:
            row = json.loads(line)
            event_id = f"{session}:{index}"
            if isinstance(row, dict):
                event_id = row.get("id", event_id)
                reading = row.get("observation", row)
            elif type(row) is int:
                reading = row
            else:
                raise ValueError("Expected an action level or a screen observation")
            result = publish(reading, event_id, connection)
            print(json.dumps(result), flush=True)
        except (HTTPError, URLError, ValueError, KeyError, TypeError, TimeoutError) as error:
            print(f"CAM observation {index} failed: {error}", file=sys.stderr, flush=True)
