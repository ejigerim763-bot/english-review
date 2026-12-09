"""Subset Smiley Sans (得意黑, OFL-1.1) to the characters the UI uses.

Usage: python3 tools/build_fonts.py path/to/smiley-sans.woff2
Writes assets/fonts/display.woff2. Because the subset is a modified font,
it is renamed to "HZD Display" (the OFL reserves the names Smiley / 得意黑).
Needs: pip install fonttools brotli
"""
import re, sys
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent


def used_chars():
    text = (ROOT / "index.html").read_text()
    for f in (ROOT / "assets" / "js").glob("*.js"):
        text += f.read_text()
    study = (ROOT / "assets" / "js" / "data" / "study.js").read_text()
    text += study[study.index("examParts"):]
    text += "".join(chr(c) for c in range(0x20, 0x7F))
    text += "，。？！：；、（）《》“”‘’—…·×÷％%/年月日周一二三四五六七八九十天后今明考试"
    return {c for c in text if ord(c) >= 0x20}


def main(src):
    chars = used_chars()
    opts = subset.Options()
    opts.flavor = "woff2"
    opts.layout_features = ["*"]
    opts.name_IDs = ["*"]
    opts.notdef_outline = True
    font = TTFont(src)
    sub = subset.Subsetter(opts)
    sub.populate(unicodes=[ord(c) for c in chars])
    sub.subset(font)
    for rec in font["name"].names:
        if rec.nameID in (1, 3, 4, 6, 16, 17, 18):
            v = "HZDDisplay-Regular" if rec.nameID == 6 else ("Regular" if rec.nameID in (2, 17) else "HZD Display")
            rec.string = v
    out = ROOT / "assets" / "fonts" / "display.woff2"
    font.flavor = "woff2"
    font.save(out)
    print(len(chars), "chars ->", out, out.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main(sys.argv[1])
