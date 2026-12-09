"""Write assets/js/data/pron.js: American IPA for every bold word.

Source order: hand fixes below > CMU Pronouncing Dictionary > eSpeak NG.
All of it is written in one dictionary style (/əˈbʌndəns/), with the stress
mark placed before the syllable, as in Chinese learners' dictionaries.

window.PRON = { head: ["/IPA/", flag] }  flag 1 = play the bundled clip
instead of online dictionary audio (stress depends on part of speech).

Usage: python3 tools/build_pron.py words.json
words.json: [{"head", "p", "single"}] exported from the site.
Needs: pip install cmudict phonemizer espeakng-loader
"""
import json, re, sys
from pathlib import Path

import cmudict

ROOT = Path(__file__).resolve().parent.parent

FIX = {
    "console": "/kənˈsoʊl/",        # 动词
    "conserve": "/kənˈsɜːrv/",
    "bibliotherapist": "/ˌbɪblioʊˈθerəpɪst/",
    "cyberbullying": "/ˈsaɪbərˌbʊliɪŋ/",
    "pre-existing": "/ˌpriːɪɡˈzɪstɪŋ/",
    "free-range": "/ˌfriːˈreɪndʒ/",
    "far-reaching": "/ˌfɑːrˈriːtʃɪŋ/",
    "crowdfunding": "/ˈkraʊdˌfʌndɪŋ/",
    "earbud": "/ˈɪrbʌd/",
    "expat": "/ˈekspæt/",
    "routinized": "/ruːˈtiːnaɪzd/",
    "Omega-3": "/oʊˌmeɪɡə ˈθriː/",
}
LOCAL = {"console"}
SKIP = re.compile(r"^[A-Z0-9-]+$|^DJ$")  # 缩写不注音

V = {"AA": "ɑː", "AE": "æ", "AH": "ʌ", "AO": "ɔː", "AW": "aʊ", "AY": "aɪ", "EH": "e", "ER": "ɜːr", "EY": "eɪ",
     "IH": "ɪ", "IY": "iː", "OW": "oʊ", "OY": "ɔɪ", "UH": "ʊ", "UW": "uː"}
C = {"B": "b", "CH": "tʃ", "D": "d", "DH": "ð", "F": "f", "G": "ɡ", "HH": "h", "JH": "dʒ", "K": "k", "L": "l", "M": "m",
     "N": "n", "NG": "ŋ", "P": "p", "R": "r", "S": "s", "SH": "ʃ", "T": "t", "TH": "θ", "V": "v", "W": "w", "Y": "j", "Z": "z", "ZH": "ʒ"}
ONSET2 = {("p", "l"), ("p", "r"), ("b", "l"), ("b", "r"), ("t", "r"), ("t", "w"), ("d", "r"), ("d", "w"), ("k", "l"), ("k", "r"), ("k", "w"),
          ("ɡ", "l"), ("ɡ", "r"), ("f", "l"), ("f", "r"), ("θ", "r"), ("ʃ", "r"), ("s", "p"), ("s", "t"), ("s", "k"), ("s", "m"), ("s", "n"),
          ("s", "l"), ("s", "w"), ("p", "j"), ("b", "j"), ("k", "j"), ("m", "j"), ("f", "j"), ("v", "j"), ("h", "j")}


def onset_take(cons):
    """How many of the consonants before a vowel start its syllable."""
    if not cons:
        return 0
    take = 1
    if len(cons) >= 2 and (cons[-2], cons[-1]) in ONSET2:
        take = 2
        if len(cons) >= 3 and cons[-3] == "s" and cons[-2] in "ptk":
            take = 3
    return take


def from_arpabet(phones):
    """phones: ['AH0','B','AH1',...] -> 'əˈbʌndəns'"""
    segs = []  # (kind, text, stress)
    for i, p in enumerate(phones):
        m = re.fullmatch(r"([A-Z]+)(\d)?", p)
        base, st = m.group(1), m.group(2)
        if base in V:
            t = V[base]
            if st == "0":
                t = {"AH": "ə", "ER": "ər", "IY": "i", "UW": "u", "IH": "ɪ"}.get(base, t.replace("ː", ""))
            segs.append(("v", t, st))
        else:
            segs.append(("c", C[base], None))
    out, cons, first = [], [], True
    for kind, t, st in segs:
        if kind == "c":
            cons.append(t)
            continue
        mark = "ˈ" if st == "1" else "ˌ" if st == "2" else ""
        # ər 后面紧跟重读元音时，r 属于后一个音节：pəˈruːz，不是 pərˈuːz
        if mark and not cons and out and out[-1] in ("ər", "ɜːr"):
            out[-1] = out[-1][:-1]
            cons = ["r"]
        if mark:
            k = onset_take(cons) if not first else len(cons)
            out += cons[:len(cons) - k] + [mark] + cons[len(cons) - k:]
        else:
            out += cons
        out.append(t)
        cons, first = [], False
    out += cons
    s = "".join(out)
    if sum(1 for kind, _, _ in segs if kind == "v") == 1:
        s = s.replace("ˈ", "").replace("ˌ", "")  # 单音节词不标重音
    if s.count("ˈ") == 0 and s.startswith("ˌ"):
        s = "ˈ" + s[1:]
    return s


def espeak_ipa(words):
    import espeakng_loader
    from phonemizer.backend.espeak.wrapper import EspeakWrapper
    from phonemizer import phonemize
    EspeakWrapper.set_library(espeakng_loader.get_library_path())
    EspeakWrapper.set_data_path(espeakng_loader.get_data_path())
    raw = phonemize(words, language="en-us", backend="espeak", with_stress=True, strip=True)
    out = {}
    for w, ipa in zip(words, raw):
        s = ipa.replace(" ", "").replace("ɾ", "t").replace("ᵻ", "ɪ").replace("ɐ", "ə").replace("ɹ", "r").replace("ɚ", "ər").replace("ɝ", "ɜːr").replace("ɛ", "e")
        s = re.sub(r"ɜː(?!r)", "ɜːr", s)
        # 把重音号从元音前挪到音节开头
        res, cons, buf = "", [], ""
        toks = re.findall(r"tʃ|dʒ|[ˈˌ]|[aeiouæɑɒɔəɛɜɪʊʌ][ːʊɪə]?|.", s)
        pending = ""
        for t in toks:
            if t in "ˈˌ":
                pending = t
                continue
            if re.match(r"[aeiouæɑɒɔəɛɜɪʊʌ]", t):
                if pending:
                    k = onset_take(cons) if res else len(cons)
                    res += "".join(cons[:len(cons) - k]) + pending + "".join(cons[len(cons) - k:])
                else:
                    res += "".join(cons)
                res += t
                cons, pending = [], ""
            else:
                cons.append(t)
        res += "".join(cons)
        out[w] = res
    return out


def main(words_path):
    words = json.loads(Path(words_path).read_text())
    cmu = cmudict.dict()
    out, miss = {}, []
    for w in words:
        head = w["head"]
        if not w["single"] or SKIP.match(head):
            continue
        if head in FIX:
            ipa = FIX[head]
        else:
            ph = cmu.get(head.lower())
            if not ph:
                miss.append(head)
                continue
            ipa = "/" + from_arpabet(ph[0]) + "/"
        out[head] = [ipa, 1] if head in LOCAL else [ipa]
    if miss:
        for head, ipa in espeak_ipa(miss).items():
            out[head] = ["/" + ipa + "/"]
    (ROOT / "assets/js/data/pron.js").write_text(
        "/* 加粗词美式音标：CMU 发音词典，缺的用 eSpeak NG，个别人工校对。由 tools/build_pron.py 生成 */\n"
        "window.PRON = " + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n")
    print(len(out), "entries;", len(miss), "from eSpeak:", ", ".join(f"{m} {out[m][0]}" for m in miss))


if __name__ == "__main__":
    main(sys.argv[1])
