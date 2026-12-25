#!/usr/bin/env python3
"""Optional Python backend for SideType.

Serves the typing test and saves best scores, using only the Python
standard library (no pip installs needed):

    python3 server.py            # http://127.0.0.1:8000
    python3 server.py --port 9000

Endpoints:
    GET  /                        -> index.html
    GET  /api/health              -> {"ok": true}
    GET  /api/best?side=left&mode=time&len=30
                                  -> {"best": {...} | null}
    POST /api/scores              -> save a finished test, returns saved entry
                                     + the best score for that side/mode/length

Scores are stored in scores.json next to this file (created on first save).
Opening index.html directly (file://) still works fully -- it just cannot
reach this backend, so best scores simply aren't saved/shown in that case.
"""

import argparse
import json
import threading
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

BASE_DIR = Path(__file__).resolve().parent
INDEX_FILE = BASE_DIR / "index.html"
SCORES_FILE = BASE_DIR / "scores.json"
LOCK = threading.Lock()

SIDES = {"full", "left", "right"}
MODES = {"time", "words"}


def load_scores():
    try:
        data = json.loads(SCORES_FILE.read_text(encoding="utf-8"))
        return data if isinstance(data, list) else []
    except (OSError, ValueError):
        return []


def save_scores(scores):
    SCORES_FILE.write_text(json.dumps(scores, indent=2), encoding="utf-8")


def best_for(scores, side, mode, length):
    matching = [
        s for s in scores
        if s.get("side") == side and s.get("mode") == mode and s.get("len") == length
    ]
    return max(matching, key=lambda s: s.get("wpm", 0), default=None)


def validate_score(payload):
    """Return a clean score dict, or raise ValueError with a reason."""
    if not isinstance(payload, dict):
        raise ValueError("JSON object expected")

    side = payload.get("side")
    mode = payload.get("mode")
    if side not in SIDES:
        raise ValueError(f"side must be one of {sorted(SIDES)}")
    if mode not in MODES:
        raise ValueError(f"mode must be one of {sorted(MODES)}")

    def number(value, field, lo, hi):
        if isinstance(value, bool) or not isinstance(value, (int, float)):
            raise ValueError(f"{field} must be a number")
        if not (lo <= value <= hi):
            raise ValueError(f"{field} must be between {lo} and {hi}")
        return value

    def integer(value, field, lo, hi):
        value = number(value, field, lo, hi)
        return int(value)

    return {
        "side": side,
        "mode": mode,
        "len": integer(payload.get("len"), "len", 1, 10_000),
        "wpm": number(payload.get("wpm"), "wpm", 0, 10_000),
        "accuracy": number(payload.get("accuracy"), "accuracy", 0, 100),
        "raw": number(payload.get("raw"), "raw", 0, 10_000),
        "correctChars": integer(payload.get("correctChars"), "correctChars", 0, 1_000_000),
        "seconds": number(payload.get("seconds"), "seconds", 0, 86_400),
        "savedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    }


class Handler(BaseHTTPRequestHandler):
    server_version = "SideType/1.0"

    def log_message(self, fmt, *args):  # keep the console quiet
        pass

    def send_json(self, status, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        parsed = urlparse(self.path)
        static_files = {
            "/": ("index.html", "text/html; charset=utf-8"),
            "/index.html": ("index.html", "text/html; charset=utf-8"),
            "/style.css": ("style.css", "text/css; charset=utf-8"),
            "/script.js": ("script.js", "text/javascript; charset=utf-8"),
        }
        if parsed.path in static_files:
            filename, content_type = static_files[parsed.path]
            try:
                body = (BASE_DIR / filename).read_bytes()
            except OSError:
                self.send_json(404, {"error": f"{filename} not found next to server.py"})
                return
            self.send_response(200)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        elif parsed.path == "/api/health":
            self.send_json(200, {"ok": True})
        elif parsed.path == "/api/best":
            params = parse_qs(parsed.query)
            side = params.get("side", [""])[0]
            mode = params.get("mode", [""])[0]
            try:
                length = int(params.get("len", [""])[0])
            except ValueError:
                self.send_json(400, {"error": "len must be an integer"})
                return
            if side not in SIDES or mode not in MODES:
                self.send_json(400, {"error": "invalid side/mode"})
                return
            with LOCK:
                best = best_for(load_scores(), side, mode, length)
            self.send_json(200, {"best": best})
        else:
            self.send_json(404, {"error": "not found"})

    def do_POST(self):
        parsed = urlparse(self.path)
        if parsed.path != "/api/scores":
            self.send_json(404, {"error": "not found"})
            return
        try:
            length = int(self.headers.get("Content-Length") or 0)
            if not (0 < length <= 10_000):
                raise ValueError("bad Content-Length")
            payload = json.loads(self.rfile.read(length).decode("utf-8"))
            entry = validate_score(payload)
        except (ValueError, UnicodeDecodeError) as exc:
            self.send_json(400, {"error": str(exc)})
            return
        with LOCK:
            scores = load_scores()
            scores.append(entry)
            save_scores(scores)
            best = best_for(scores, entry["side"], entry["mode"], entry["len"])
        self.send_json(201, {"saved": True, "entry": entry, "best": best})


def main():
    parser = argparse.ArgumentParser(description="Serve SideType and save best scores.")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8000)
    args = parser.parse_args()
    server = ThreadingHTTPServer((args.host, args.port), Handler)
    print(f"SideType running at http://{args.host}:{args.port}  (Ctrl+C to stop)")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")


if __name__ == "__main__":
    main()
