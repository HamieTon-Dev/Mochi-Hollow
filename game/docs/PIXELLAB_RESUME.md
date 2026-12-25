# Mochi Hollow — remaining Phase 5 PixelLab jobs

> **Completed 2026-12-18.** All 142 Mochi are installed. Kept for history; nothing here is left to do or to generate.

Use this file in the **local Codex session that can actually call the authenticated PixelLab MCP tools**. No new character fronts are necessary. The cloud development session reviewed the original art for every remaining clip and prepared per-character actions; it did not submit any generation or consume credits.

## Before spending

1. Preserve current local changes. Fetch the latest `codex/phase5-stability` changes from GitHub and work from that branch (or a continuation branch containing them).
2. Confirm the PixelLab MCP tools are authenticated, and that the account has enough remaining generation credits. The approved remaining workload was **73 idle jobs at 2 generations each (146 estimated credits)**. Recalculate from actual files and jobs before beginning. No additional paid calls, redraws, variations, or retries of ambiguous jobs are authorized.
3. From the repository root, with Python/Pillow installed:

   ```powershell
   python game/tools/roster_progress.py --queue work/phase5_idle_queue.json
   ```

   Use `py -3.13 -I -X utf8` in place of `python` if that is your project's configured interpreter. The tool is read-only with respect to game art and account activity. It inspects both the aggregate job index and per-Mochi job journals, lists recovery jobs before new submissions, checks PNGs and the exact source SHA-256, and blocks new jobs if it finds a conflict or incomplete unlogged clip. Do not commit the temporary queue.
4. If the report contains `blocked`, stop and reconcile the underlying records; rerun the audit. If there are `recover_existing` jobs, download their missing/invalid frames before requesting additional generations. Never repeat a paid request just because its response is late or files are missing.

## Process the generated queue

For each entry under `generate_new`, preserve its exact concept/biome/species id. Verify the front's SHA-256, use a **fresh** `get_upload_url` and upload the existing front PNG (not the old reference drawing). Use this upload ID for both `first_frame_url` and `last_frame_url` in `animate_image`, with the entry's `frame_count: 8` and its art-specific `action` verbatim. Keep at most 20 generation jobs running concurrently; begin with Tide Lagoon's two, check their quality, then proceed. No extra paid jobs for redrawing or alternative animation takes.

Immediately record each successfully returned **job ID** in the specified per-asset `job_journal`, as `CONCEPT JOB_UUID` on a single line. Keep the existing aggregate `work/raw/roster/jobs_idles.json` consistent (combine records serially, without concurrent writes) and log actual usage in the existing `game/public/assets/mochi_hollow/manifests/pixellab_jobs.jsonl` ledger. If a request returns an uncertain result, reconcile its job ID on PixelLab before retrying. Do not create a duplicate job. Download frames 0–8 into the entry's `output_files` (the installed 4×2 atlas uses the exact original front plus frames 1–7). Check transparency, dimensions, readability, consistency, and clipping.

## Finish in this biome order

| Biome | Previously reviewed | Missing at continuation | Estimated credits |
|---|---:|---:|---:|
| Tide Lagoon | 33 | 2 | 4 |
| Starlight Grotto | 29 | 7 | 14 |
| Honey Orchard | 6 | 29 | 58 |
| Petal Creek | 1 | 35 | 70 |

For each biome, regenerate the audit and review contact sheets:

```powershell
python game/tools/roster_progress.py --sheets work/phase5_review --queue work/phase5_idle_queue.json
```

Review all new frames visually. Set blink (or calm frame for sleepers), skip up to two conspicuous bad frames, and set left-facing only where clearly appropriate in `game/tools/roster/<biome>.json`. Keep reviewed entries, original fonts and art, and approved species order. No pilot redraws.

After all entries for a biome are complete and reviewed, from `game/`:

```powershell
python tools/install_species.py --check tools/roster/tide_lagoon.json ../work/raw/roster/tide_lagoon
python tools/install_species.py tools/roster/tide_lagoon.json ../work/raw/roster/tide_lagoon
```

Replace `tide_lagoon` with the completed biome. Only after the installer passes and reports installation success, enable that biome in `src/data/species.ts`. Run `npm test`, `npm run typecheck`, and `npm run build`; manually hatch and verify the newly installed species and existing-save conversion in the browser. Produce a review GIF with `python tools/species_gif.py <biome> <output.gif>`. Commit each complete milestone to the current development branch; do not merge into main until approved.

Pause on any balance, authentication, rate-limit, unexpected server error, or quality problem needing an additional paid attempt. No later development phases or economy changes are part of this generation queue.

## Food cart art log (owner approved about 800 generations for all five biomes)
- Sprout Meadow: 69. Other biomes: 50 icons, 24 stations, 4 cart edits, sugar and wheat grand looks, 30 patch loops: about 323.
- Egg merchant cart: one edit of the food cart, 9 (outside the food cart plan; told to the owner).
- Balance afterwards: see `get_balance`; 2,793 were left just before the merchant cart. Keep at least 2,000.
