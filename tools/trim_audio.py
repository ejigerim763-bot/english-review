"""Trim the leading and trailing silence of the existing clips in assets/audio.

Usage:
  python3 tools/trim_audio.py texts.json

Uses the same tidy() as build_audio.py (short start, fixed pause after sentences),
so clips start playing sound right away. Re-encodes each clip once at 48 kbps.
Needs: pip install numpy soundfile; ffmpeg with libmp3lame.
"""
import json, subprocess, sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_audio import OUT, encode, fnv, norm, tidy  # noqa: E402

SR = 24000


def decode(path):
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(path), "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32)


def main(texts_path):
    d = json.loads(Path(texts_path).read_text())
    kinds = {}
    for t in d["paraSents"] + d["keySents"]:
        kinds.setdefault(fnv(norm(t)), "s")
    for t in d["words"] + d["phrases"]:
        kinds.setdefault(fnv(norm(t)), "w")
    for n, (k, kind) in enumerate(sorted(kinds.items()), 1):
        p = OUT / f"{k}.mp3"
        if not p.exists():
            continue
        a = decode(p)
        if float(np.max(np.abs(a))) < 0.01:  # 整段静音（省略号）：只统一长度
            encode(np.zeros(int(SR * 0.35), np.float32), SR, p)
            continue
        encode(tidy(a, SR, kind), SR, p)
        if n % 100 == 0:
            print(f"{n}/{len(kinds)}", flush=True)
    print("done", len(kinds))


if __name__ == "__main__":
    main(sys.argv[1])
