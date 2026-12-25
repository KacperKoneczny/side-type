# SideType — left / right / full typing test

A Monkeytype-style typing speed test (HTML + CSS + JavaScript) where you
choose which keys to practise with:

- **Full keyboard** — words can use every key
- **Left side only** — every word uses only left-hand keys (QWERT, ASDFG, ZXCVB)
- **Right side only** — every word uses only right-hand keys (YUIOP, HJKL;, NM,.)

Modes: **Timed** (15/30/60/120s) or **Word count** (10/25/50/100 words), using
common English words. Shows live WPM and accuracy, raw WPM, an on-screen
keyboard highlighting the allowed side (and the next key you need), and a
results screen (WPM, accuracy, raw WPM, correct characters, time).
`Tab` restarts; the on-screen keys are clickable too.

## File structure

```
typing-speed-test/
├── index.html   page markup + links to the two files below
├── style.css    all styling
├── script.js    typing test logic, word lists, keyboard, results
├── server.py    optional Python backend (serves the 3 files + saves bests)
└── README.md    this file
```

Scores from the backend are saved to `scores.json` (created on first save).

## Run it (no backend needed)

Open `index.html` in a browser — that's it. Everything works offline.

## Optional Python backend (saves best scores)

`server.py` uses only the Python standard library — no installs:

```bash
cd typing-speed-test
python3 server.py            # http://127.0.0.1:8000
python3 server.py --port 9000
```

When served this way, each finished test is POSTed to the backend and the
best score for that exact side + mode + length is saved in `scores.json`
and shown above the test ("Best: …"). Opening the file directly still
works; scores just aren't saved in that case.

API: `GET /api/best?side=left&mode=time&len=30`,
`POST /api/scores` with `{side, mode, len, wpm, accuracy, raw, correctChars, seconds}`.
