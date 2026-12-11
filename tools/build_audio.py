"""Pre-generate the site's English audio with Phonon 31M (Apache-2.0), voice "Juniper".

Usage:
  python3 tools/build_audio.py texts.json MODEL_DIR VOICE_FILE [WHISPER_DIR]

texts.json comes from the running site (see README): paragraph sentences,
key sentences, bold words and phrases.
MODEL_DIR holds the files of gradium/phonon-31m-en (model.q8.gguf, config.json,
tokenizer files). VOICE_FILE is voices/NIWIOv5vTi5eRMj8.safetensors from
gradium/phonon-voices (Juniper, US English, female; Apache-2.0).
WHISPER_DIR (optional) is a faster-whisper model such as Systran/faster-whisper-small.en:
every clip is transcribed, and clips with missing or wrong words are generated again
with other seeds, keeping the take that is closest to the text.

Writes assets/audio/<hash>.mp3 and assets/js/data/audio.js.
Needs: pip install ptts numpy soundfile (faster-whisper for the check); ffmpeg with libmp3lame.
"""
import difflib, json, re, subprocess, sys, tempfile
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "audio"
VOICE = "Juniper"
SEEDS = [4242424242424242, 7, 2024, 31337, 99991]
KEEP = {"console", "…"}  # 动词 console（重音在后）单独生成；省略号是一段静音
KEEP |= {"go on to", "rely on", "done wonders for"}  # 这三个短语沿用读得更准的 Kokoro 版本
# 只改送进模型的文字，让读音更准（网站上显示的还是原文）
RESPELL = {'"UR"': '"U R"', "ta-ta": "tah-tah", "slang and jargon.": "slang and jargon!",
           'me as "wild,"': 'me as "Wild,"', "thiourea": "thio-urea", "supertasters": "super tasters"}
# 单个的词：网站先播放有道词典的真人发音，内置音频只是备用，沿用读音更稳的 Kokoro 版本，不覆盖
SINGLE = re.compile(r"[A-Za-z][A-Za-z'’-]*")


def norm(t):
    return " ".join(t.split()).lower()


def fnv(t):
    """FNV-1a over UTF-16 code units; core.js computes the same key."""
    h = 0x811C9DC5
    for ch in t:
        b = ch.encode("utf-16-le")
        for i in range(0, len(b), 2):
            h ^= int.from_bytes(b[i:i + 2], "little")
            h = (h * 0x01000193) & 0xFFFFFFFF
    return f"{h:08x}"


def speakable(t):
    return t.replace("’", "'").replace("“", '"').replace("”", '"')


def tidy(a, sr, kind):
    """Normalize, trim the model's own silence and pad to fixed lengths.

    Short leading silence = sound starts as soon as playback starts; the tail after a
    sentence is the pause before the next one when a paragraph is read aloud.
    """
    a = np.asarray(a, dtype=np.float32)
    a = a / (float(np.max(np.abs(a))) or 1.0) * 0.89
    hop = int(sr * 0.005)
    env = np.convolve(np.abs(a), np.ones(hop * 2) / (hop * 2), mode="same")
    on = np.flatnonzero(env > 0.006)  # 阈值放低、前后多留一点，轻的 ch / s / f / h 开头不会被切掉
    if len(on):
        a = a[max(0, on[0] - int(sr * 0.03)): on[-1] + int(sr * 0.06)]
    tail = int(sr * (0.3 if kind == "s" else 0.06))
    return np.concatenate([np.zeros(int(sr * 0.015), np.float32), a, np.zeros(tail, np.float32)])


def encode(a, sr, path):
    with tempfile.NamedTemporaryFile(suffix=".wav") as w:
        sf.write(w.name, a, sr)
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", w.name, "-ac", "1",
                        "-c:a", "libmp3lame", "-b:a", "48k", str(path)], check=True)


def words(t):
    return re.sub(r"[^a-z0-9' ]", " ", t.lower().replace("-", " ").replace("’", "'")).split()


def score(ref, hyp):
    """Share of the text heard correctly (1 = every word)."""
    return difflib.SequenceMatcher(None, words(ref), words(hyp)).ratio()


def main(texts_path, model_dir, voice_file, whisper_dir=None):
    d = json.loads(Path(texts_path).read_text())
    items = [(t, "s") for t in d["paraSents"] + d["keySents"]] + [(t, "w") for t in d["words"] + d["phrases"]]
    seen, jobs = set(), []
    for t, kind in items:
        k = fnv(norm(t))
        if k in seen:
            continue
        seen.add(k)
        jobs.append((k, t, kind))

    import ptts
    tts = ptts.TTS(str(model_dir), lang="en", quant="q8")
    tts.add_voice(VOICE, str(voice_file))
    sr = tts.sample_rate
    asr = None
    if whisper_dir:
        from faster_whisper import WhisperModel
        asr = WhisperModel(str(whisper_dir), device="cpu", compute_type="int8")

    def heard(a):
        y = np.interp(np.arange(0, len(a), sr / 16000), np.arange(len(a)), a).astype(np.float32)
        segs, _ = asr.transcribe(y, language="en", beam_size=5)
        return " ".join(s.text for s in segs)

    OUT.mkdir(parents=True, exist_ok=True)
    report = []
    for n, (k, t, kind) in enumerate(jobs, 1):
        if (norm(t) in KEEP or (kind == "w" and SINGLE.fullmatch(t.strip()))) and (OUT / f"{k}.mp3").exists():
            continue
        say = speakable(t)
        for a_, b_ in RESPELL.items():
            say = say.replace(a_, b_)
        if kind == "w" and not say.rstrip().endswith((".", "!", "?")):
            say += "."
        best = None
        for seed in SEEDS if asr else SEEDS[:1]:
            a = np.asarray(tts.synth(say, voice=VOICE, seed=seed), dtype=np.float32)
            s = score(t.replace('"UR"', "you are").replace('"U"', "you"), heard(a)) if asr else 1.0
            if best is None or s > best[0]:
                best = (s, a, seed)
            if s >= (0.97 if kind == "s" else 0.99):
                break
        s, a, seed = best
        if s < 0.9:
            report.append((round(s, 3), k, t))
        encode(tidy(a, sr, kind), sr, OUT / f"{k}.mp3")
        if n % 25 == 0:
            print(f"{n}/{len(jobs)}", flush=True)
    keys = sorted(seen)
    (ROOT / "assets" / "js" / "data" / "audio.js").write_text(
        "/* 预生成的朗读：句子和短语为 Phonon 31M 的 Juniper 女声，单词为 Kokoro。键为 core.js 中 audioKey() 的结果 */\n"
        f"window.AUDIO = {json.dumps(' '.join(keys))};\n")
    print("done", len(keys), "clips")
    if report:
        print("check these by ear (score < 0.9):")
        for r in sorted(report):
            print(" ", r)


if __name__ == "__main__":
    main(*sys.argv[1:5])
