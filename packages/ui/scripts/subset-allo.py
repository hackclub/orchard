import re
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

TOKENS = Path(__file__).resolve().parent.parent / "src" / "tokens"
FONTS = TOKENS / "fonts" / "Allo"
SOURCE = FONTS / "Allo-Variable.woff2"
WEIGHTS = (400, 900)
CORE = [
    *range(0x20, 0x7F),
    0xA0,
    0xB0,
    0xB1,
    0xB7,
    0xD7,
    0x2013,
    0x2014,
    *range(0x2018, 0x201A),
    *range(0x201C, 0x201E),
    0x2022,
    0x2026,
    *range(0x2190, 0x2194),
    0x21B5,
    0x2212,
    0x2318,
    0x2325,
]


def ranges(points):
    out = []
    for point in sorted(points):
        if out and point == out[-1][1] + 1:
            out[-1][1] = point
        else:
            out.append([point, point])
    return ", ".join(f"U+{a:X}" if a == b else f"U+{a:X}-{b:X}" for a, b in out)


def cut(job):
    name, points = job
    font = TTFont(SOURCE)
    options = Options()
    options.layout_features = ["*"]
    options.name_IDs = ["*"]
    subsetter = Subsetter(options)
    subsetter.populate(unicodes=points)
    subsetter.subset(font)
    instantiateVariableFont(font, {"wght": WEIGHTS}, inplace=True)
    font.flavor = "woff2"
    target = FONTS / name
    font.save(target)
    return name, len(points), target.stat().st_size


def main():
    known = set(TTFont(SOURCE).getBestCmap())
    core = sorted(known.intersection(CORE))
    jobs = [
        ("Allo-Core.woff2", core),
        ("Allo-Extended.woff2", sorted(known.difference(core))),
    ]
    with ProcessPoolExecutor() as pool:
        for name, count, size in pool.map(cut, jobs):
            print(f"{name}: {count} characters, {size // 1024} KB")
    css = re.sub(r"\s+", " ", (TOKENS / "fonts.css").read_text())
    missing = [name for name, points in jobs if f"unicode-range: {ranges(points)};" not in css]
    for name, points in jobs:
        if name in missing:
            print(f"fonts.css needs for {name}:\n  unicode-range: {ranges(points)};")
    sys.exit(bool(missing))


if __name__ == "__main__":
    main()
