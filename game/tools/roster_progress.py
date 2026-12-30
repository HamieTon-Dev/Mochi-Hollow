"""Audit Phase 5 raw roster assets without calling PixelLab or changing any art.

Run from anywhere: python tools/roster_progress.py [--sheets OUT]
Download existing jobs before submitting new ones; the output distinguishes these.
Use --queue OUT.json to export pending requests without submitting them.
Pillow is required. Review sheets show the original front followed by frames 1–7.
"""
import argparse
import hashlib
import json
import uuid
from pathlib import Path

from PIL import Image, ImageDraw

GAME = Path(__file__).resolve().parent.parent
RAW = GAME.parent / "work/raw/roster"
PILOTS = {"sproutbun", "honeybop", "bubblefin"}
BIOMES = ("tide_lagoon", "starlight_grotto", "honey_orchard", "petal_creek")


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


def resolve_job(base, concept, index_value):
    """Look at both job journals. Never treat ambiguous records as unsubmitted."""
    found = set()
    if index_value is not None:
        found.add(str(uuid.UUID(index_value)))
    journal = base / "jobs_idle" / f"{concept}.txt"
    if journal.exists():
        rows = [line.split() for line in journal.read_text(encoding="utf-8").splitlines() if line.strip()]
        if not rows or any(len(row) != 2 or row[0] != concept for row in rows):
            raise ValueError("invalid per-asset job journal")
        for _, job_id in rows:
            found.add(str(uuid.UUID(job_id)))
    if len(found) > 1:
        raise ValueError("conflicting idle job ids; resolve before retry")
    return next(iter(found), None)


def make_request(biome, concept, sid, name, front, motion):
    sleeping = "eyes stay closed" in motion.lower()
    eye = "eyes stay closed" if sleeping else "both eyes blink once"
    rigid = {"tide_lagoon/T05-02", "honey_orchard/T02-15", "petal_creek/T05-06",
             "petal_creek/T06-06", "petal_creek/T11-13"}
    body = ("The rigid object holds its shape throughout" if f"{biome}/{concept}" in rigid
            else "The body squashes down a tiny bit and rises again once")
    action = (
        f"Subtle calm idle of the exact original {name} sprite. {body}, {eye}. {motion} "
        "Mouth stays closed; no new limbs, no new details, no color flashes. "
        "Same character identity, pixel-art style, scale, palette, transparent background, "
        "same pose and origin, feet planted (or floating in the same place if the original floats). "
        "Return smoothly to exactly the starting image."
    )
    root = GAME.parent
    return {
        "biome": biome, "concept": concept, "species_id": sid, "name": name,
        "front_file": front.relative_to(root).as_posix(),
        "front_sha256": hashlib.sha256(front.read_bytes()).hexdigest(),
        "tool": "animate_image", "frame_count": 8, "action": action,
        "estimated_generations": 2,
        "output_files": [f"work/raw/roster/{biome}/idle/{concept}_{n}.png" for n in range(9)],
        "job_journal": f"work/raw/roster/{biome}/jobs_idle/{concept}.txt",
    }


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sheets", type=Path, help="write contact sheets for visual review")
    parser.add_argument("--queue", type=Path, help="export a fresh, read-only PixelLab job queue as JSON")
    args = parser.parse_args(argv)
    jobs = json.loads((RAW / "jobs_idles.json").read_text(encoding="utf-8"))
    actions = json.loads((GAME / "tools/idle_actions.json").read_text(encoding="utf-8"))
    if not isinstance(jobs, dict):
        raise ValueError("jobs_idles.json must be a job-id map")
    total = dict(fronts=0, complete=0, reviewed=0, recover=0, generate=0, broken=0)
    planned, recovery, blocked = [], [], []
    for biome in BIOMES:
        spec = json.loads((GAME / f"tools/roster/{biome}.json").read_text(encoding="utf-8"))
        base = RAW / biome
        counts = dict.fromkeys(total, 0)
        complete, generate, recover, broken = [], [], [], []
        for concept, sid, name, *options in spec["species"]:
            if sid in PILOTS:
                continue
            key = f"{biome}/{concept}"
            opts = options[0] if options else {}
            front = base / f"front/{concept}.png"
            files = [front, *[base / f"idle/{concept}_{n}.png" for n in range(1, 8)]]
            issues = [(p, inspect_image(p)) for p in files]
            front_ok = issues[0][1] is None
            counts["fronts"] += int(front_ok)
            try:
                if key in jobs and not isinstance(jobs[key], str):
                    raise ValueError("job index contains a non-string id")
                job = resolve_job(base, concept, jobs.get(key))
            except (ValueError, TypeError, AttributeError, OSError) as err:
                broken.append(f"{concept}: invalid or ambiguous job record: {err}")
                continue
            if not front_ok:
                broken.append(f"{concept}: front {issues[0][1]}")
            elif all(issue is None for _, issue in issues):
                counts["complete"] += 1
                counts["reviewed"] += int(type(opts.get("blink")) is int and 1 <= opts["blink"] <= 7)
                complete.append((concept, name, files, opts))
            elif any((GAME / f"public/assets/mochi_hollow/pets/{biome}/{sid}" / f).exists() for f in ("front_128px.png", "idle_4x2_128px.png")):
                broken.append(f"{concept}: runtime art already exists; restore the completed Phase 5 overlay, do not regenerate")
            elif job:
                recover.append(concept)
                valid = [n for n in range(9) if inspect_image(base / f"idle/{concept}_{n}.png") is None]
                recovery.append({"biome": biome, "concept": concept, "species_id": sid,
                                 "job_id": job, "missing_or_invalid_indices": [n for n in range(9) if n not in valid]})
            elif all(issue == "missing" for _, issue in issues[1:]) and not any(
                (base / f"idle/{concept}_{n}.png").exists() for n in (0, 8)
            ):
                motion = actions.get(key)
                if not motion:
                    broken.append(f"{concept}: no reviewed motion prompt; inspect original before spending")
                    continue
                generate.append(concept)
                planned.append(make_request(biome, concept, sid, name, front, motion))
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
            blocked.append({"biome": biome, "reason": item})
        if args.sheets:
            write_sheets(biome, complete, args.sheets)
        for key, value in counts.items():
            total[key] += value
    print("TOTAL:", ", ".join(f"{k}={v}" for k, v in total.items()))
    print(f"New jobs only: {total['generate']} × 2 = {total['generate'] * 2} generations (estimate; no API calls made).")
    if args.queue:
        # Clear separation of recovery and new jobs. Never represent a partial,
        # invalid or conflicting record as an eligible new paid request.
        output = {
            "schema": 1, "scope": "Mochi Hollow Phase 5",
            "instructions": [
                "Regenerate this queue immediately before submitting paid jobs.",
                "Recover existing job IDs first. A failed or uncertain request must be checked before retrying.",
                "Verify the front file hash, upload that PNG, and use the same fresh upload ID for first_frame_url and last_frame_url.",
                "Persist the returned job ID immediately in the per-asset journal: CONCEPT JOB_UUID, one line.",
                "Fetch frames 0 through 8 and verify each PNG. Record actual spend in the project PixelLab ledger.",
                "Do not run any new jobs if blocked is nonempty; investigate conflicts first. No front redraws or retries without approval.",
            ],
            "blocked": blocked,
            "recover_existing": recovery,
            "generate_new": planned if not blocked else [],
            "estimated_generations": len(planned) * 2 if not blocked else 0,
            "max_concurrent_jobs": 20,
            "totals": total,
        }
        args.queue.parent.mkdir(parents=True, exist_ok=True)
        args.queue.write_text(json.dumps(output, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print("Queue written:", args.queue)
    if blocked:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
