"""Audit Phase 5 raw roster assets without calling PixelLab or changing any art.

Run from anywhere: python tools/roster_progress.py [--sheets OUT]
Download existing jobs before submitting new ones; the output distinguishes these.
Pillow is required. Review sheets show the original front followed by frames 1–7.
"""
import argparse
import json
from pathlib import Path

from PIL import Image, ImageDraw

GAME = Path(__file__).resolve().parent.parent
RAW = GAME.parent / "work/raw/roster"
PILOTS = {"sproutbun", "honeybop", "bubblefin"}
BIOMES = ("petal_creek", "honey_orchard", "tide_lagoon", "starlight_grotto")


def inspect_image(path):
    if not path.is_file():
        return "missing"
    try:
        with Image.open(path) as im:
            im.load()
            if im.size != (128, 128):
                return f"unexpected size {im.size}"
            lo, hi = im.convert("RGBA").getchannel("A").getextrema()
            if hi == 0 or lo == 255:
                return "blank or no transparency"
    except (OSError, ValueError) as exc:
        return f"unreadable: {exc}"
    return None


def write_sheets(biome, entries, out):
    out.mkdir(parents=True, exist_ok=True)
    for start in range(0, len(entries), 8):
        rows = entries[start:start + 8]
        sheet = Image.new("RGB", (8 * 128 + 140, len(rows) * 144 + 22), "#ddd8cc")
        draw = ImageDraw.Draw(sheet)
        for i, header in enumerate(["Front", *map(str, range(1, 8))]):
            draw.text((140 + 128 * i + 4, 4), header, fill="#40344b")
        for row, (concept, name, files, opts) in enumerate(rows):
            y = 22 + row * 144
            draw.text((5, y + 34), concept + "\n" + name, fill="#40344b")
            if opts.get("blink"):
                draw.text((5, y + 70), f"Blink {opts['blink']}\nSkip {opts.get('skip', [])}", fill="#40344b")
            for i, path in enumerate(files):
                with Image.open(path) as im:
                    rgba = im.convert("RGBA")
                    sheet.paste(rgba, (140 + i * 128, y), rgba)
            draw.line((0, y + 140, sheet.width, y + 140), fill="#bcb4a7")
        sheet.save(out / f"{biome}_{start // 8 + 1:02}.png")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sheets", type=Path, help="write contact sheets for visual review")
    args = parser.parse_args()
    jobs = json.loads((RAW / "jobs_idles.json").read_text(encoding="utf-8"))
    total = dict(fronts=0, complete=0, reviewed=0, recover=0, generate=0, broken=0)
    for biome in BIOMES:
        spec = json.loads((GAME / f"tools/roster/{biome}.json").read_text(encoding="utf-8"))
        base = RAW / biome
        counts = dict.fromkeys(total, 0)
        complete, generate, recover, broken = [], [], [], []
        for concept, sid, name, *options in spec["species"]:
            if sid in PILOTS:
                continue
            opts = options[0] if options else {}
            files = [base / f"front/{concept}.png", *[base / f"idle/{concept}_{n}.png" for n in range(1, 8)]]
            issues = [(p, inspect_image(p)) for p in files]
            front_ok = issues[0][1] is None
            counts["fronts"] += int(front_ok)
            if not front_ok:
                broken.append(f"{concept}: front {issues[0][1]}")
            elif all(issue is None for _, issue in issues):
                counts["complete"] += 1
                counts["reviewed"] += int(type(opts.get("blink")) is int and 1 <= opts["blink"] <= 7)
                complete.append((concept, name, files, opts))
            elif f"{biome}/{concept}" in jobs:
                recover.append(concept)
            elif all(issue == "missing" for _, issue in issues[1:]):
                generate.append(concept)
            else:
                broken.append(f"{concept}: partial/invalid idle without logged job; investigate before spending")
        counts.update(recover=len(recover), generate=len(generate), broken=len(broken))
        print(f"{biome}: {', '.join(f'{k}={v}' for k, v in counts.items())}")
        if recover:
            print("  Recover existing jobs:", " ".join(recover))
        if generate:
            print("  Submit new jobs:", " ".join(generate))
        for item in broken:
            print("  Investigate:", item)
        if args.sheets:
            write_sheets(biome, complete, args.sheets)
        for key, value in counts.items():
            total[key] += value
    print("TOTAL:", ", ".join(f"{k}={v}" for k, v in total.items()))
    print(f"New jobs only: {total['generate']} × 2 = {total['generate'] * 2} generations (estimate; no API calls made).")


if __name__ == "__main__":
    main()
