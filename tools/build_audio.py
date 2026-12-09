"""Pre-generate the site's English audio with Kokoro-82M (Apache-2.0).

Usage:
  python3 tools/build_audio.py texts.json MODEL_DIR
texts.json comes from the running site (see README): paragraph sentences,
key sentences, bold words and phrases. MODEL_DIR holds model.onnx and
voices.npz from onnx-community/Kokoro-82M-v1.0-ONNX.
Writes assets/audio/<hash>.mp3 and assets/js/data/audio.js.
Needs: pip install kokoro-onnx soundfile; ffmpeg with libmp3lame.
"""
import json, subprocess, sys, tempfile
from pathlib import Path

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "audio"
VOICE = "af_heart"


def norm(t):
    return " ".join(t.split()).lower()


def fnv(t):
    """FNV-1a over UTF-16 code units; core.js computes the same key."""
    h = 0x811C9DC5
    for ch in t:
        for unit in (ch.encode("utf-16-le")[i:i + 2] for i in range(0, len(ch.encode("utf-16-le")), 2)):
            h ^= int.from_bytes(unit, "little")
            h = (h * 0x01000193) & 0xFFFFFFFF
    return f"{h:08x}"


def speakable(t):
    t = t.replace("’", "'").replace("“", '"').replace("”", '"')
    return t


def main(texts_path, model_dir):
    d = json.loads(Path(texts_path).read_text())
    items = []  # (text, kind)
    for t in d["paraSents"] + d["keySents"]:
        items.append((t, "s"))
    for t in d["words"] + d["phrases"]:
        items.append((t, "w"))
    seen, jobs = set(), []
    for t, kind in items:
        k = fnv(norm(t))
        if k in seen:
            continue
        seen.add(k)
        jobs.append((k, t, kind))
    OUT.mkdir(parents=True, exist_ok=True)
    kk = Kokoro(f"{model_dir}/model.onnx", f"{model_dir}/voices.npz")
    for n, (k, t, kind) in enumerate(jobs, 1):
        dst = OUT / f"{k}.mp3"
        if dst.exists():
            continue
        say = speakable(t)
        if kind == "w" and not say.rstrip().endswith((".", "!", "?")):
            say += "."
        a, sr = kk.create(say, voice=VOICE, speed=1.0, lang="en-us")
        a = np.asarray(a, dtype=np.float32)
        peak = float(np.max(np.abs(a))) or 1.0
        a = a / peak * 0.89
        tail = int(sr * (0.28 if kind == "s" else 0.12))
        a = np.concatenate([np.zeros(int(sr * 0.04), np.float32), a, np.zeros(tail, np.float32)])
        with tempfile.NamedTemporaryFile(suffix=".wav") as w:
            sf.write(w.name, a, sr)
            subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", w.name, "-ac", "1",
                            "-c:a", "libmp3lame", "-b:a", "40k", str(dst)], check=True)
        if n % 25 == 0:
            print(f"{n}/{len(jobs)}", flush=True)
    keys = sorted(seen)
    (ROOT / "assets" / "js" / "data" / "audio.js").write_text(
        "/* 预生成的课文朗读（Kokoro-82M，af_heart）。键为 core.js 中 audioKey() 的结果 */\n"
        f"window.AUDIO = {json.dumps(' '.join(keys))};\n")
    print("done", len(keys), "clips")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
