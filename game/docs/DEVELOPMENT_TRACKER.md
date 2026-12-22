# Mochi Hollow™ Development Tracker
HamieTon.dev · last updated 2026-12-18 · **Phases 0-5 done (all 180 Mochi) · Phase 6 built, reward and price numbers awaiting owner approval · Phase 7 (Android): project and asset staging done, no APK built or phone tested yet.** Sections 8-10 are the newest; older rows describe the state when written.

Phase 0 approved 2026-12-18 with recommendations D1–D9.

## 1. Completed so far
| Area | State | Files |
|---|---|---|
| Phaser 4.3 + TypeScript 7 + Vite 8 project, relative asset paths (Capacitor-ready) | Working, builds | `package.json`, `vite.config.ts` |
| HamieTon.dev studio card that melts onto the menu scene, reduced-motion fade, tap to skip | Working, browser-tested | `src/scenes/SplashScene.ts` |
| Title screen: living painted meadow (section 14), Play/Settings/Credits | Working, browser-tested | `src/scenes/TitleScene.ts`, `src/ui/meadow.ts` |
| Settings (sound, reduce motion) in localStorage | Working | `src/core/settings.ts` |
| Pixel Mochi actor: crisp filtering, facing, procedural idle/waddle/cheer | Working | `src/core/pixelMochi.ts` |
| Hollow preview: Sprout Meadow, 3 wandering Mochi | Preview only | `src/scenes/HollowScene.ts` |
| **Phase 1** rarity definitions (all spec fields: ID, name, color, weight, production, construction, incubation, unlock, fx, egg art) | Done | `src/data/rarity.ts` |
| **Phase 1** workstation definitions (type, biomes, unlock, build cost/time, max level, workers, job time, income, upgrade formulas, specialty, footprint, entrance/worker/interaction/delivery anchors, visual milestones) | Done (5 Sprout Meadow types) | `src/data/workstations.ts` |
| **Phase 1** biome definitions: unlock rule, population, territories (land expansion) with build plots and play/rest/sleep spots | Done (Sprout Meadow full; 4 later biomes as shells) | `src/data/biomes.ts` |
| **Phase 1** economy tunables (eggs, drops, hatchery, Mochi traits, teamwork, biome score, rhythm, offline cap, Crystal skip) | Done | `src/data/economy.ts` |
| **Phase 1** stable egg index → biome slot (9 fixed slots, never reshuffles) + placeholder roster | Done | `src/data/roster.ts` |
| **Phase 1** currency ledger: no negatives/NaN, idempotent one-time grants, lifetime/spent totals | Done | `src/game/ledger.ts` |
| **Phase 1** game clock: never runs backwards (rewind-proof), trusted-time hook | Done | `src/game/clock.ts` |
| **Phase 1** rules engine: Mochi identity (uid, species, index, traits, specialty), auto-employment + pinning, teamwork, autonomous rhythm, egg inventory + drops, commit-at-start incubation, hatch-once claim, population cap, territories, station/hatchery timers, permanent biome level, biome unlocks, offline catch-up + report, Crystal skip hook | Done (not yet in UI) | `src/game/economy.ts` |
| **Phase 1** versioned save: checksum, temp→main write, rotating backup, recovery, migration v1→v2, validation | Done, browser-verified | `src/game/save.ts`, `src/game/service.ts` |
| **Phase 1** simulator: 5 player types × 15 luck seeds, 15 min → 1 month checkpoints, rarity mix, waits, deadlock/inflation flags, markdown report | Done | `tools/sim.ts` → `docs/sim_report.md` |
| **Phase 1** automated tests (30) | Pass | `tests/core.test.ts` (`npm test`) |
| **Phase 2** modular world builder: GPU-repeated ground tile, soft painted patches, winding paths, two-row tree border, groves and flowers from the existing pack (0 generations); three sizes | Done | `src/world/mapgen.ts` |
| **Phase 2** off-screen culling (props and Mochi), low-detail mode when zoomed far out | Done | `src/world/mapgen.ts`, `WorldScene` |
| **Phase 2** camera: drag, momentum, pinch zoom, mouse-wheel zoom at cursor, bounds, focus on station/hatchery, follow a Mochi, overview | Done (pinch untested on a real phone) | `src/scenes/WorldScene.ts` |
| **Phase 2** walk grid + A* with path smoothing; locked land and props are blocked | Done | `src/world/nav.ts` |
| **Phase 2** autonomous Mochi: follow their own rhythm (work / play / hot spring / nap), staggered decisions, seat assignment at stations and spots, engine-drawn poses + effects; rewards never depend on animation | Done (stand-in poses) | `src/world/agent.ts` |
| **Phase 2** stations on build plots: empty plot, construction site with progress, built station with add-ons at Lv 2/3/5/10/15/20/30/40/50 | Done (stand-in art) | `src/world/views.ts` |
| **Phase 2** hatchery: pixel incubator, eggs per slot, ready wobble, progress | Done | `src/world/views.ts` |
| **Phase 2** HUD (coins, Crystals, biome level bar, coins/min, homes, eggs) + bottom sheets: station, hatchery (incubate/buy/hatch/upgrade, odds), land unlock, Mochi card (traits, activity, pin/auto); Crystal skip with explicit confirm | Done | `src/scenes/HudScene.ts` |
| **Phase 2 art** (PixelLab, 36 generations): Berry Patch, Flower Bed, Seed Mill in Basic + Improved looks, construction site; work / nap / bath clips for Sproutbun, Bubblefin, Honeybop (front view, 8 frames, feet-aligned) | Done | `public/assets/mochi_hollow/world/sprout_meadow/stations/`, `pets/*/south/{work,nap,bath}_4x2_128px.png`, `docs/mochi_actions_preview.png` |
| **Phase 4** balance lab: scenario runner on the real rules (`tools/balance.ts`, shared bot core `tools/simcore.ts`), 22 scenarios, pacing targets, report `docs/balance_report.md` | Done | `tools/` |
| **Phase 4** proposal E (eggs +20%/Mochi, upgrades +90%/level): 6/7 targets in the lab; live check with 15 seeds: next biome 12.2 / 16.1 / 20.0 d, no flags | Approved, applied | `docs/BALANCE_PROPOSAL.md` |
| **Phase 4** pity rule: Rare+ by 8 eggs, Legendary+ by 30, quick hatch (15 min) counts double; save v4; Hatchery shows true next-egg odds | Approved 2026-12-18 | `src/data/economy.ts` (`PITY`), `src/game/economy.ts` |
| **Phase 5** four biomes playable (Petal Creek, Honey Orchard, Tide Lagoon, Starlight Grotto): own layout, scenery, 3 lands, 6 stations + cottage each (24 new stations, 3 crew styles); pack art only, 0 generations | Done | `src/data/biomes.ts`, `src/data/workstations.ts` |
| **Phase 5** prices and pay x1,000 per biome; opens at previous biome level 20. Active median day 7 / 22 / 40 / 59; longest wait 21 h | Approved 2026-12-18 | `src/data/biome_scale.ts`, `docs/biome_pacing.md`, `tools/biomes.ts` |
| **Phase 5** travel: Biomes screen, unlock message, last biome remembered, ground textures of other biomes freed; map size picker moved to Dev | Done | `src/scenes/HudScene.ts`, `src/game/service.ts` |
| **Phase 5** save v5: later biomes' placeholder plots replaced; Sprout Meadow untouched | Done, tested | `src/game/save.ts` |
| **Phase 5** roster proposal: 180 of 192 concepts, 3 per biome and rarity | Approved 2026-12-18 | `docs/roster_proposal.png`, `docs/roster_proposal.json` |
| **Phase 5** Sprout Meadow's 36 Mochi: 35 new (front + 8-frame idle), Sproutbun kept; all hatchable, 3 per rarity; names are Claude's and editable | Done, 294 generations | `src/data/species_sprout_meadow.json`, `tools/install_species.py`, `docs/sprout_meadow_mochi.gif` |
| **Phase 5** save v6: stand-in Mochi take the species of their egg index; rarity, traits and jobs unchanged | Done, tested | `src/game/save.ts` |
| **UI rule** one number format: plain to 999, K/M/B/T to 999T (rounded down, never "1000K"), then scientific 1.00e15 | Done, tested | `src/ui/format.ts` |
| **UI rule** text never overlaps: every label fits a box (wrap between words, then shrink, then ellipsis); buttons, pills, sheets, modals, toasts, Title panels, land signs. DEV audit warns `[ui-overlap]` on any text crossing text, buttons, panel or screen edges after each sheet build | Done; all screens 0 hits at 375×740 with 999T / 4.56e27 values | `src/ui/fit.ts` |
| **Phase 3** homes (Cozy Cottage): 5 build plots across the 4 land areas; +4 Mochi capacity when built, +2 per level (D9); coin sink | Done (pack props as stand-in art) | `src/data/workstations.ts`, `src/data/biomes.ts` |
| **Phase 3** new stations: Honey Hive (biome Lv 5, East Glade), Orange Orchard (Lv 10, West Woods) | Done (pack props) | `src/data/workstations.ts` |
| **Phase 3** builders: Mochi without a job seat help construction; up to 3, speed from trait × rarity construction power (max 2.5×), fixed and saved when work starts; they walk to the site in their work time | Done | `src/game/economy.ts` (`buildPlan`), `WorldScene.seatFor` |
| **Phase 3** Mochi roster (bottom bar "Mochi"): everyone sorted by rarity with job, builder status, coins/h; opens the Mochi card | Done | `src/scenes/HudScene.ts` |
| **Phase 3** save v3 + migration v2→v3 (adds new plots in owned land; existing ids/levels untouched) | Done, tested | `src/game/save.ts` |
| **Phase 2** hatch reveal (reward granted before the animation), welcome-back offline summary, map-size picker, dev panel (coins, Crystals, time skip, test Mochi, walk grid, reset) | Done | `src/scenes/HudScene.ts` |
| Legacy 2,222 egg indices exported by tier (IDs preserved) | Done | `src/data/egg_index.json` |
| Asset library: Expansion + Batch2 merged (1,848 records), Phase A pilot, startup art and fonts | Staged in dev | `public/assets/` |

## 2. Asset audit (reuse before generating)
| Asset group | Count | Reuse plan |
|---|---:|---|
| Painted habitat backdrops | 10 (6 + 4) | Biome key art, Compact-map center, biome select screen |
| Painted terrain swatches (seamless 128 px) | 24 (4 × 6 biomes) | Modular ground chunks for large maps (needs soft blending; hard edges today) |
| Painted placeable props | 72 (36 + 36) | Decor, play/rest/sleep spots (toy ball, rope hoop, hot spring, pet beds), level-1 workstation stand-ins |
| Phase A pixel props | 20 | Incubator, small decor |
| Pixel Mochi (PixelLab pilot) | 3 species, 4 directions; Sproutbun idle/walk sheets | Hero Mochi; style anchor for the roster |
| Illustrated Mochi (24 species × 3 forms) | 72 masters + 72 juvenile direction sets + Batch2 directions/walks | Growth stages dropped → candidate species/cosmetic variants, Mochipedia portraits, key art |
| Prior concepts (64 px) | 192 | Roster candidates (owner picks ≥10 per tier) |
| Egg art (12 tier families) | 12 | Matches legacy tiers 1:1 (Sprout = COMMON … Mythic = GLITCHED_ENCRYPTED) |
| Egg-only hatch sequences, 96 frames | 12 | Hatch animation for every tier; reveal real Mochi on top |
| Effects (sparkle, heart, sleep, bubble, leaf, nectar, petal, glow, ring, shadow) | 10 | Work/play/rest/sleep visual feedback |
| UI: Phase A icons/panels/buttons + 16 status icons + Kenney UI (CC0) | 64 + 434 | HUD, panels, Mochipedia |
| Audio: 16 hatch/shell + 15 new SFX + 100 Kenney (CC0) | 131 | UI, jobs, hatch |
| Fonts: Fraunces, Nunito, DM Mono (SIL OFL) | 3 | UI typography (resolves earlier placeholder-font fix) |

**Gaps that need new art:** biome workstations with visual stages, construction-stage art, Mochi job/carry/sleep/bath poses for featured Mochi, the full roster (front + idle), soft terrain transitions/paths for large maps, population/residence buildings.

## 3. Conflicts and decisions (owner)
| # | Topic | Conflict | Proposal |
|---|---|---|---|
| D1 | Art direction | Spec says "soft illustrated". On 2026-12-18 the owner chose "a little of both" → painted world + pixel Mochi. PixelLab only makes pixel art. | Keep the hybrid; PixelLab art at 128/256 px in the "pixel-soft" style |
| D2 | Worker assignment | Spec has manual assignment (screen, tutorial step). Owner said work is automatic and Mochi decide for themselves. | Auto-assign by default, plus optional "pin to station". Mochi still choose when to work, play, rest or sleep. |
| D3 | Egg acquisition | Not defined | Buy eggs at a biome hatchery with coins (price rises with population); weighted rarity rolled and committed at start; hatchery level improves odds. Plus occasional free egg drops from jobs and milestones. |
| D4 | 2,222 legacy indices vs per-biome rosters | Indices are global; spec wants every biome to have all 12 tiers | Split each tier's indices evenly across launch biomes (deterministic); each index is a fixed variant of one roster species of that biome and tier |
| D5 | Roster | Old prompt: 2,222 eggs ≠ 2,222 species. Owner picks pending. | ≥10 base species per tier from the owner's picks (≈120+), themed per biome; variants by palette/markings/accessory. Front + idle each (plan b). |
| D6 | Build sites | Predefined vs free placement | Predefined workstation plots (clean navigation, footprints, art alignment); free placement only for cosmetic decor later. Show both in Phase 2. |
| D7 | World size | Compact 1440×2560 / Expanded 2160×3840 / Massive 4320×7680 | Playable demos built from modular painted chunks (0 generations) in Phase 2. Simulator predicts 150–300 Mochi per biome late. |
| D8 | Biome roster | 10 candidates incl. Nest Nook | Nest Nook = hatchery art reference, not a biome. Launch with 1 complete biome, then 4–5. Owner picks the order. |
| D9 | Population cap | New | Cap per biome raised by residence buildings and territory unlocks; eggs can't start when the biome is full. |
| D10 | Large numbers | JS doubles lose precision above ~9e15 | Wrap currency in a ledger type now; adopt a big-number library (break_eternity.js, MIT) when the simulator crosses ~1e15. *(Technical, documented, no approval needed.)* |
| D11 | Rarity display colors and labels | Legacy keys fixed, labels/colors not set | Keep legacy keys; propose colors in config |

## 4. Roadmap (from the master spec)
| Phase | Scope | PixelLab estimate |
|---|---|---:|
| 1 Core architecture | Rarity/biome/workstation definitions (all spec fields), currency ledger, stable IDs, versioned save with backup and migration, simulation clock, unit tests | 0 |
| 2 First playable biome | Sprout Meadow: world-size demos, pinch/pan/wheel camera, navigation, autonomous Mochi states, 3+ workstations with visual stages, hatchery + reveal, HUD, panels, offline rewards screen, dev panel | 150–250 (3 workstations × 2 stages, construction set, featured job/sleep poses) |
| 3 Complete idle loop | Construction queues and workers, population capacity, multiple incubators, save/reload hardening | 0–50 |
| 4 Economy simulation | Extra profiles (offline, hatch-first, build-first, unlucky), 15 min → 1 month reports, exploit/deadlock checks, dev balance panel | 0 |
| 5 Expanded biomes | Chosen world format, modular expansion, roster production, biome 2+ workstations | ~1,100 roster (plan b) + ~100 per biome |
| 6 Retention | Mochipedia, achievements, dailies, tutorial polish | ~0–50 |
| 7 Android | Capacitor, staging only shipped assets, device perf (25/50/100/200 Mochi) | 0 |
| 8 Monetization | Crystal ledger, timer skips, billing | 0 |

PixelLab balance: **4,597** (2026-12-18, after Sprout Meadow's roster; about 8 per Mochi, so the other 142 to draw need about 1,170; Bubblefin and Honeybop already exist). Reserve rule from the original prompt: keep ≥2,000, so ≈2,597 is usable. Phases 2 and 5 together fit if the roster stays at plan (b).

## 5. Economy parameters (draft defaults, simulator 2026-12-18)
Production 2.0^tier (top tier 2,048×) · egg price 25 × 1.1^(residents + incubating) · incubation 60 s × 2.2^tier (−2%/hatchery level, floor 50%) · luck +3%/hatchery level, high tiers gated by hatchery level · free egg drop 0.4%/job (max 3/day) · station upgrade cost ×1.6/level, income ×1.2/level · teamwork +4%/co-worker (max +20%) · specialty +25–35% · population 20 + land (25/45/80) · biome score 40 × (n−1)^2 · next biome at level 20 · offline cap 12 h.

| Player type | Level 10 | Level 20 / next biome (Phase 3) | Before homes (Phase 1) |
|---|---:|---:|---:|
| Active | 4.6 h | 5.0 d | 10.5 d |
| Casual | 30.3 h | 4.8 d | 9.1 d |
| Offline-focused | 3.0 d | 10.2 d | 11.5 d |
| Hatch-first | 7.8 h | 4.6 d | 10.5 d |
| Build-first | 7.3 h | 4.9 d | 16.6 d |

**Phase 3 update:** homes removed the hard population wall (no deadlocks; unlucky seeds now reach level 20 inside 8 days), but the pace roughly doubled and month-1 income is ~230M/h with ~35B unspent. Homes count 5 score/level (stations 60). **Findings for Phase 4 (earlier):** the opening is very fast (level 15 within a day), then a 4-day wait once the biome is full. By month 1 the wallet holds ~13B with nothing worth buying (coin sink missing). Phase 3 residences and more workstation types should fix both; unlucky seeds miss level 20 inside a month.

## 6. Known bugs / technical debt
- New Mochi have front + idle art only: walking, working, soaking and turning are engine motion (a mirror image, no back view).
- The 24 Phase 5 stations use painted pack props; levels change size and decorations only.
- Balance: opening too fast (~90 Mochi on day 1), coins pile up late, next biome now ~5 days for active players. Phase 4 presents values for owner approval.
- Homes, Honey Hive and Orange Orchard use painted pack props (art pass can follow, est. ~10 generations).
- Stations above Improved (Lv 10+) reuse the Improved art plus add-ons; Mushroom Grove and Wishing Well still use pack props. Non-featured species use engine poses.
- Nap clips loop only their eyes-closed frames (Honeybop has 4).
- Real-time smoothness, pinch zoom and audio not yet verified on a phone or a foreground window (the test browser here is a background tab).
- Massive map with 200 Mochi costs ~4–5 ms/frame on desktop; phones may be 4–6× slower: re-measure on Android.
- Locked-land fog redraws on scene restart when land is unlocked (brief reload).
- Splash/melt timing not yet verified in a foreground browser or on a device.

## 7. Testing results
- Phase 2 performance (desktop, logic+render per frame, budget 16.7 ms):

| Map | 0 Mochi | 50 Mochi | 200 Mochi | 200 Mochi, fully zoomed out |
|---|---:|---:|---:|---:|
| Compact (312 props) | 0.5 ms | 0.8 ms | 1.7 ms | 3.2 ms |
| Expanded (570 props) | 0.8 ms | 0.5 ms | 0.5 ms | 3.6 ms |
| Massive (1,741 props) | 0.9 ms | 1.6 ms | 4.3 ms | 4.7 ms |

- Phase 2 browser test: starter egg incubated → hatched with reveal → auto-assigned to Berry Patch → income 5 coins/min; panels open from world taps; no console errors. Map comparison: `docs/map_size_compare.jpg`.
- `npm test`: **46/46 pass** (Phase 5 adds biome layout, unlock, price scaling and v4→v5 tests; Phase 4 adds number-format, pity and v3→v4 migration tests).
- Earlier: 34/34 (Phase 3 adds homes capacity, builder speed-up, no-builder base time, migration v2→v3).
- Earlier list (30): currency, invalid inputs, large numbers and formatting, rarity multipliers, index mapping, odds, incubation commit, save/reload no-re-roll, hatch exactly once, simultaneous incubation, population cap, production math, desynchronised rhythms, pinning, construction/upgrade completion, territories, Crystal skip confirmation, permanent biome level, biome unlock, offline cap, clock rewind, save round-trip, corrupt-main → backup, interrupted write → temp, migration, negative-balance rejection.
- `tsc --noEmit` pass · `vite build` pass · browser: new save created, reload loads from main, backup rotated, no console errors.

## 8. Phase 5 continuation — 2026-12-18 (Codex)

**Status: Phase 5 in progress.** No changes to approved economy, egg index mapping, rarity tiers, species order, map size, progression or save schema. No PixelLab generations spent.

- Fixed current-version saves: validated main, temp and backup saves now resolve stand-in species IDs/names when the corresponding roster is installed, preserving all other state. Previous migrations remain unchanged. Added regression tests for all three recovery sources and an unreleased biome.
- Connected the cloud transition to biome travel: validates the destination, covers before swapping, waits for World-ready, reveals, then releases the input lock and displays feedback. A 30-second timeout and shutdown cleanup prevent the transition from remaining stuck; stale travel promises cannot switch biomes after a scene shutdown.
- Softened the title logo wash on every edge and prevented repeated Play taps from queuing multiple scene starts.
- Disabled the test-only reward ad in production builds; the development build keeps the test ad. Actual reward values, provider integration and monetization still need owner approval.
- Reviewed the existing 69 idle clips (original front plus frames 1–7): recorded blink/calm frame, left-facing flag where applicable, and skipped conspicuous odd frames in the four roster specs. These are visual QA choices, not newly generated art. The two pilot entries remain unchanged. No unreviewed or incomplete biome has been enabled.
- Added `tools/roster_progress.py` for local PNG validation, resume inventory and numbered review contact sheets. It makes no API calls. `species_gif.py` now uses the bundled Nunito font and works on Linux as well as Windows.
- Fresh checkout verification: 61/61 unit tests pass, typecheck passes, Vite production build passes. Three existing font URL build warnings are retained; the files exist under public/assets/startup/fonts and load at runtime. A 375×740 headless Chromium test visited all five maps (and returned to Sprout Meadow), rejected locked and concurrent trips, tested reduced motion, interrupted a trip by shutting down the HUD/World, returned to play, and reloaded the destination. No page/console errors; biome and empty roster panels returned zero `devAudit` hits. Actual Android touch/performance is still untested.

### Roster resume inventory

| Biome | Fronts | Visual-reviewed idles | New idles needed |
|---|---:|---:|---:|
| Petal Creek | 36 | 1 | 35 |
| Honey Orchard | 35 | 6 | 29 |
| Tide Lagoon | 35 | 33 | 2 |
| Starlight Grotto | 36 | 29 | 7 |
| Total | 142 | 69 | 73 |

(The other two slots reuse Honeybop and Bubblefin, so they require no new drawings or idle jobs.)

From `game/`, run `python tools/roster_progress.py --sheets <review-directory>` (Pillow required). It lists missing jobs in the approved order and distinguishes existing jobs needing downloads from unsubmitted jobs. **Generate Tide Lagoon's two missing clips first:** T02-05 and T05-02; this permits the earliest complete biome installation with only 4 of the approved 146 remaining estimated generation credits. Then Starlight Grotto (7), Honey Orchard (29) and Petal Creek (35), or follow the owner's preferred order. Use the existing original front as both the first and last frame, the approved 8-frame subtle idle prompt, max 20 concurrent generation jobs, and log every actual spend. Do not redo the existing 69 or change the species order. Review new frames, then run `install_species.py --check` and install only once it passes for that biome. Enable the matching import and entry in `src/data/species.ts`, test the real roster, and produce the owner GIF.

PixelLab MCP is not available in this continuation's cloud workspace. Resume generation in the owner's connected local Codex/Claude environment; do not add tokens to Git. No release, Phase 6–8 development or actual purchases started.

Additional portrait smoke test: using the real hatchery button callbacks with dev-only funding/time acceleration, incubated and claimed one egg in every biome, completed each hatch reveal and opened each populated roster. All hatchery and roster audits returned zero hits, and a reload retained five residents and the last visited biome. No page errors or console errors/warnings. Four uninstalled biomes correctly hatch pilot stand-ins until their actual rosters pass installation. The 30-second load watchdog was not deliberately forced, and hardware touch gestures remain untested.

### Phase 5 generation handoff — resumable queue

- Visually inspected all 73 remaining original fronts and wrote per-species idle motion instructions in `tools/idle_actions.json`. No new art or credits consumed.
- `python tools/roster_progress.py --queue ../work/phase5_idle_queue.json` exports source hashes, exact frame/file paths and actions, ordered Tide Lagoon → Starlight Grotto → Honey Orchard → Petal Creek. It checks both job journals, routes existing jobs to recovery, and blocks all new submissions on conflicting job IDs or unlogged partial frames. Six no-network Python regression tests pass (`python -m unittest discover -s tools -p 'test_roster_progress.py'`).
- Current audit: 142 fronts, 69 complete/reviewed idles, 73 new requests, no recoveries or blocked assets. 146 estimated credits if all new jobs succeed on the first attempt. The authenticated PixelLab MCP is on the owner's local Codex installation and is unavailable in the cloud session.
- Local handoff instructions: `docs/PIXELLAB_RESUME.md`. This does not change art, species order, economy, or install incomplete rosters.

## 9. Phase 5 completion and Phase 6 (2026-12-18, Claude Code)
- **Phase 5 done.** Honey Orchard and Starlight Grotto installed; all 180 Mochi have a front and an idle. All idles reviewed; Campfur's white eye frames recoloured locally (no generation). Browser: every biome visited, 36 different Mochi each, no missing art, 0 overlaps.
- **Phase 6** (`src/data/goals.ts`, `src/game/goals.ts`, `src/ui/goalPanels.ts`): Mochipedia with a page per Mochi, 32 awards, 7-step daily gift, 3 daily + 3 weekly goals, 8-step tutorial that opens the menu bar bit by bit, 10 decorations on fixed spots, settings panel, tapping a Mochi cuddles it.
- **Provisional, not approved:** all amounts and prices in `src/data/goals.ts`.
- Rules chosen: a day changes at midnight UTC on the saved game clock; a missed gift day never resets the cycle; finished goals nobody collected are paid when the new ones arrive; decorations are cosmetic only.
- **Save v8** (`MIGRATIONS[7]`): progress untouched, past upgrades counted from levels, tutorial finished for anyone who has hatched an egg.
- Pacing with the rewards, 20 simulated players per type over 24 days, median day biome 2 opens: active 8.3 (8.1 without), casual 14.2 (14.0 without). Roughly neutral. `docs/biome_pacing.md` was not regenerated.

## 10. Phase 7, Android (2026-12-18, Claude Code)
- Release builds contain only the files the game loads: 136 MB became about 20 MB (`src/data/shipped.ts`, `tools/stage.ts`). Only one pack manifest is loaded instead of seven.
- Capacitor 9 project in `android/`: portrait, Sproutbun icon and splash from existing art, Back button, save on pause, welcome-back report on return, screen-edge spacing, battery saver.
- Measurements and the phone checklist: `docs/ANDROID.md`. 200 Mochi: 2.2 ms of work per frame on the desktop PC.
- **Not done:** building an APK (needs the Android SDK) and testing on a phone.
- Tests: 80/80.

## 11. Owner requests, 2026-12-18
- **Locked land is hidden by dark clouds** (was a white wash); no white or pale clouds there. They drift slowly, stand still with reduced motion, and part when the land is bought, with the camera on the new land. `src/world/landClouds.ts`; painting shared with biome travel in `src/core/cloudArt.ts`.
- **New players start with 1 Crystal** (`START.crystals`), and finishing the very first egg always costs 1 Crystal, whatever its rarity (`skipCost`). The player still confirms. Saves that already exist are not changed.
- Tests: 81/81.
- **Walking:** every prop, station, fence and egg row is solid; Mochi path around them on a 20 px grid (`src/world/nav.ts`). If a place cannot be reached they stop as near as possible. Stepping stones stay walkable.
- **Tapping build spots and Mochi:** tap areas were shifted up and left by half their size; fixed.
- **Coin symbol** on every coin price and rate: one glyph in our own icon font (`tools/make_icon_font.py`, `withCoin` in `src/ui/format.ts`). A test rejects bare prices.
- **Repeat Mochi:** 10% while that rarity still has an unowned Mochi in the biome (`REPEAT_CHANCE`). Rarity odds unchanged, so repeats are unavoidable once all three of a rarity are owned.
- **Map and Biomes are one button, "Map":** travel, a line about each place, Mochi found, what unlocks the next, and zoom out.
- **Slower later biomes** (`BIOME_TIME`, exact numbers provisional). Base times without builders, hatchery level 1 for eggs:

| Biome | 2nd station: build | 3rd station: build | Last station: build | First station Lv 10 | Hatchery Lv 10 | Common egg | Legendary egg | Rarest egg |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Sprout Meadow | 75 s | 5 min | 11.1 h | 27 min | 34 min | 60 s | 23 min | 4.1 d |
| Petal Creek | 8 min | 1.7 h | 2.8 d | 2.7 h | 3.4 h | 3 min | 47 min | 4.6 d |
| Honey Orchard | 25 min | 5.6 h | 5.0 d | 8.9 h | 11.5 h | 5 min | 86 min | 5.4 d |
| Tide Lagoon | 63 min | 13.9 h | 7.0 d | 22.2 h | 28.6 h | 9 min | 2.5 h | 6.8 d |
| Starlight Grotto | 2.5 h | 33.3 h | 10.0 d | 2.2 d | 2.9 d | 15 min | 4.0 h | 8.8 d |

  Pacing effect: `docs/biome_pacing.md`. Crystal price per minute skipped is unchanged (1 per 5 min), so very long builds cost hundreds to skip: review with Phase 8.
- **Tutorial:** after the first hatch, a tip explains pinch to zoom and drag to move; OK moves on. Save v9 keeps existing players on their own step.
- Tests: 89/89.

## 12. Owner requests, 2026-12-18 (second round)
- **Sprout Meadow has 240 Mochi**, 20 per rarity: 36 original, 60 new drawings, 144 special versions recoloured and animated by our own tools (`tools/mochi_fx.py`, `tools/make_sprout_extra.py`). 270 PixelLab generations used, 3,185 left. Other biomes still have 36 each (384 in total).
- **Lucky Mochi Machine** (`src/data/machine.ts`, `src/game/machine.ts`, `src/ui/machineWindow.ts`): built once the player has 20 Mochi, one free spin a day, more for Crystals, every spin puts a prize egg in the bag. Cost, build time, 10 Crystals a spin and all odds are **provisional**. Save v10.
- **Choose an egg:** a free slot opens the bag when it holds a prize egg; pick a surprise egg, a prize egg, or buy one. Prize eggs do not touch pity.
- Pacing with the free daily spin (16 days, 12 seeds): Petal Creek opens on day 6.5 active / 10.2 casual, against 7.1 / 13.2 without the machine.
- The line under the top bar has a solid backing, so map labels never show through it.
- **Day and night** (`src/game/daytime.ts`, `src/world/sky.ts`): follows the saved game clock in the player's time zone. Sunrise about 5-9, day, sunset about 17-20, moonlit night 21-5. Lamps light the incubator, built stations, hot springs, the machine, lanterns and glowing props. Reduced motion keeps the lights still. The HUD is not tinted. Hours are the same all year.
- **Night sleep:** a nap that starts between 20:00 and 6:00 lasts 1.3x as long. Only what is shown changes: income uses the plain rhythm, and a test checks it.
- In development, `devHour(23)` in the console previews an hour and `devHour(null)` returns to the real time.
- Tests: 101/101.

## 13. Music and clock, 2026-12-18
- **Music** (`src/data/music.ts` rules, `src/core/music.ts` player, `tools/make_music.py` converter): six owner-supplied songs, cover art and tags removed, equal loudness, Opus 64 kbps, 9.8 MB in total (was 31 MB). Originals are not in the repository.
  - Day (6:00-20:00), anywhere, menu and splash: `mochi_morning`, `link_cable`. Night: `mochi_night_1`, `mochi_night_2`. `link_cable` was put in the day group from its tempo and cover art, not by ear: owner to confirm.
  - `sprout_meadow` plays only there: first on arrival, then in turn with the songs for the time of day.
  - `new_game_plus` plays only in Starlight Grotto, never on the splash or main menu (owner, 2026-12-19). `biome: 'starlight_grotto'` in `MUSIC`.
  - Songs are streamed, not unpacked into memory. 2.5 s crossfades; pauses in the background; own Music switch in both settings screens. Browsers hold sound back until the first tap.
- **Clock** at the top centre: local time in the player's 12 or 24 hour style; face yellow by day, blue at night.
- Night sparkles (fireflies) removed at the owner's request. All five biomes checked at night.
- Tests: 104/104.

## 14. Test release, store page and new menu, 2026-12-19
- **Test releases:** pushing a tag `v*-test.*` makes GitHub build, check and publish the APK and an unsigned Google Play bundle (`docs/ANDROID.md`). Latest: `v0.1.0-test.6` (2026-12-19): visible upgrade bars, clear egg space, new Mochi panel. Test 5: Winter Mochi Fest, side buttons, cheaper eggs, sideways screen, shop code.
- **Store page:** icon, feature graphic and listing text in `store/`; privacy policy in its own public repository.
- **New splash and main menu** (owner request: match the feature graphic). The start-screen illustration is cut into 22 layers (`tools/store_art/`, source `art/mochi_hollow_intro.png`, no longer shipped; about 340 KB instead of 2.3 MB) and rebuilt as a moving scene: the studio card melts away, the name drops in, the eggs shake, the Mochi leap out, the buttons rise. About 4 s, a tap skips it; it does not replay when returning from the game. Reduced motion shows the finished scene, still. Mochi and eggs react to taps.
- The title now shows only painted Mochi; the pixel ones start in the game.
- Checked at 360x640, 375x812, 768x1024 and 1280x720. Not yet on a real phone.
- Tests: 104/104.

## 15. Food cart update, 2026-12-19 (Sprout Meadow; the other biomes are in section 16)
- **Ingredients** (`GATHER`, `src/data/kitchen.ts`): berry, petal, wheat, honey, sugar, gathered by Mochi at the Berry Patch, Flower Bed, Wheat Field, Honey Hive and Sugar Patch, also while away. 1 per 15 s of work for a Common at level 1; station level and rarity add speed.
- **New stations:** Wheat Field, Sugar Patch, Bubble Laundry, Toy Workshop, Kite Stand, each with its own work motion. Wheat and sugar have two looks, the other three one.
- **Food cart** (`src/game/kitchen.ts`, `src/ui/cookWindow.ts`): opens at biome level 3. Choose a cook, drag (or tap) ingredients into the pot, stir in circles, take the dish out in the gold. Timing adds up to 50%; nothing can fail. The dish is owed from the moment ingredients are taken, so closing the game never loses it. 14 recipes, Berry Jam 500 to Rainbow Birthday Cake 500K.
- **Journeys** (`src/game/journey.ts`): hatchery button, 1-10 Mochi, 8 h, 2% shorter per hatchery level (floor 40%). Coins, Crystals, fruit. **Treasure chest:** 6% + 0.8% per Mochi; twice the journey's coins again, three ingredients and two fruits. All rolled at departure. **Owner's rules:** a journey can start whenever none is out, with any rested Mochi, no daily limit; each traveller rests 8 h from getting home, with the countdown on its tile. Ads are never required: an optional one ends the journey or the rest (all resting Mochi of the biome). **Test ads in development only**, hidden in release builds.
- **Hatching fruit:** common, golden, glitched. Once per egg, less waiting, extra rarity draws that can only improve the egg. A prize egg keeps its Mochi.
- **Bag:** one backpack button holds ingredients, food and fruit.
- **Floating rewards:** "+12" with the item or coin over a working Mochi; at patches coins and items take turns. Soft coin and gather sounds, never both at once, at least about 2 s apart each.
- **Sound sliders:** music, sounds, gathering and coin sounds (0 = off), in both settings screens. Old on/off settings carry over.
- The hatchery sheet shows one line per warming egg; any sheet taller than the screen now shrinks to fit.
- Save v11. All numbers not named by the owner are **provisional**.
- Pacing (12 days, 2 seeds, 3 dishes a visit, no ads): level 20 active 2.0-2.7 d against 2.0-3.0 d without the update, casual 6.1-7.8 d against 5.2-5.8 d, offline 8.3-8.5 d against 8.2-9.3 d. Two seeds is a rough check only, so the differences are within the noise.
- Browser-checked at 375x740, 450x800 and 768x1024 with no text overlaps; a full dish cooked with normal and with reduced motion. Not yet on a phone.
- PixelLab: 69 generations, 3,116 left. Cart animation (no new PixelLab spend): the painted smoke was removed from the cart pictures; moving smoke and random oven glows run on the map and in the cooking window. Pot (glow, flames, lid), spoon and batter (follow the finger), oven (glow, embers, gold) and the happy Mochi (hops, hearts, stars) are drawn by code; `make_kitchen_art.py` cuts `pot`, `lid` and `cart_bare` from the cart. All of it is off or still with reduced motion. Tests: 117/117. Package assets 32.7 MB.

## 16. Cooking in every biome, 2026-12-19 (owner: "finish all so that I'll have a full testing app")
- Petal Creek, Honey Orchard, Tide Lagoon and Starlight Grotto each have five ingredients, 14 recipes, two crop patches, three new money stations and their own cart and window scenery. Each biome's first recipe sells for more than the last one of the biome before (test).
- New plots `p_crop1`, `p_crop2`, `p_extra1..3`; old saves get them on load (`addPlots`).
- All crop patches have a third, grand look from level 20 and sway in the wind. Patches whose PixelLab loop changed colour or shape use a 1-2 px sway of the still picture instead.
- Scenery is cleared from behind map names.
- Only the current biome's station pictures stay loaded.
- Pacing with cooking (45 days, 3 seeds, small sample): Petal / Honey / Tide open on day 2.5 / 13.0 / 29.0 active and 5.0 / 18.4 / 41.8 casual; without cooking 4.8 / 12.5 / 31.0 and 5.8 / 16.7 / 35.5.

## 17. Mochi Egg Merchant, 2026-12-19 (owner's idea)
- A cart in every biome, open from the start, nothing to build. Eggs are bought there; the hatchery only hatches. Rules `src/game/eggShop.ts`, numbers `src/data/eggShop.ts`, panel `src/ui/eggShopPanel.ts`.
- Ten eggs. Buying one puts it in the bag and starts that spot's countdown. Unsold eggs are swapped every 4 hours. What is on sale follows from the save, so reopening the game cannot reroll it.
- **Numbers approved by the owner, 2026-12-19:**

| Egg | Holds | Chance per spot | Price | New egg after |
|---|---|---|---|---|
| Mochi egg | anyone, same odds as before | the rest | 1x (the approved egg price) | 5 min |
| Rare egg | Rare or better | 4% | 1.5x | 30 min |
| Legendary egg | Legendary or better, from hatchery level 3 | 0.4% | 2.5x | 2 h |

- The approved price formula and biome steps are unchanged. Bought eggs waiting in the bag count towards the next price, so stocking up is not cheaper. Rare and Legendary eggs neither use nor reset the guarantees.
- Simulated 14 days, 3 seeds, mix after one week, with against without the special eggs: Rare or better 43% against 41% (active), 42% against 33% (casual). Petal Creek opens about day 2.6 against 3.2 (active) and 4.3 against 6.6 (casual). Small sample.
- Save v12 (new `shop`). Tests: 128/128.

## 18. Home screen icon, 2026-12-19
- The painted waving Mochi of the Play Store icon, as two Android layers plus the older square and round pictures. `py tools/store_art/phone_icon.py DIR` rebuilds it. The opening splash of the phone uses the same Mochi. Not yet seen on a phone; no Android build tools on this computer, GitHub builds the app.

## 19. Loose ends, 2026-12-19
- Food cart and egg merchant in Sprout Meadow stand 27 px higher, so their second label line keeps clear of the plots below. (After test build 4.)
- Store screenshots 1 and 4 retaken with the egg merchant and the biome food cart; listing text mentions cooking, journeys and the merchant.
- `tools/sway_patches.py`: how the crop patch loops were colour-corrected or swayed (paths at the top point to a scratch folder).
- Removed four solved entries from section 6.
- Waiting for the owner: slot machine, ad and goal numbers; phone test; merge to `main`. (Music: the owner made and owns all of it, confirmed 2026-12-19.)

## 20. Clouds, screen shapes, sizes and the shop, 2026-12-19 (owner's requests)
- Clouds over locked land end above the carts that stand just below it (`cloudRect` in `WorldScene.ts`), so roofs, sign and smoke are visible. Only bare ground shows in the freed strip.
- Screen setting (Upright / Turns with the phone / Sideways): `src/core/turn.ts` and `ScreenTurnPlugin.java`. Phones start upright, tablets follow the screen. Shown only in the app and in development.
- Phone held sideways: shorter design frame (`frameHeight` in `main.ts`), bars left, panels right at full height (`frame()` in `HudScene.ts`), cart window side by side. Tablets and computers keep the normal layout.
- Button size and text size, 80 to 140%, in both settings screens. Where a narrow screen has no room to widen, buttons grow taller; text grows until its box is full. Map labels are not affected (they zoom with the map).
- Overlap audit, 20 panels each: 0 hits at 140% on 390x844, 844x390, 360x640 and 1024x768, and at 80% on 390x844.
- Shop: `src/data/products.ts` (**all PROVISIONAL**), rules `src/game/purchases.ts`, store side `src/core/purchases.ts` (`PurchaseProvider`; Google Play now, another store adds one class), `PlayStorePlugin.java` (Play Billing 9.2.1), development stand-in `src/core/testStore.ts`, screen `src/ui/shopPanel.ts`.
- Order for each purchase: hand out, save, read the save back, then confirm (one-time) or use up (packs) at the store. A crash in between repeats safely; tokens are kept for good in `store.done`.
- Bought Crystals are counted apart (`ledger.bought`), spent first, and refused by the Lucky Machine.
- Not done: checking receipts on a server (slot: `genuine` in `Shopkeeper`), taking items back after a refund. Nothing has been bought through Google yet: it needs products in Play Console and a build installed from a test track.
- Save v13 (`store`, `ledger.bought`). Tests: 136/136. Build: 1105 assets, 35.0 MB.

## 21. Cheap normal eggs and finished rarities, 2026-12-19 (owner's request)
- Normal egg: `25 x (1 + n/10)^2` x biome step (`priceStep`, `pricePow`), n = Mochi living there + eggs warming + bought eggs in the bag. Was `25 x 1.2^n`. In Sprout Meadow: 10 Mochi 100 (was 155), 37 Mochi 552 (was 21.2K), 100 Mochi 3.03K (was 2.07B).
- Finished rarity: every species of it lives here, is warming, or waits in a prize egg (`finishedTiers`). It leaves normal, Rare and Legendary eggs, fruit draws, guarantees and the Lucky Machine. Its chance passes to the next rarer open one (`without`), so the rarest stay as rare as before.
- Each finished lowest rarity multiplies the normal price by 12 (`pricePerTier`), because the cheapest egg then starts one rarity higher. Tried 1 to 25: below 12 the rarest tiers filled up within a week.
- Rare egg 10x and Legendary egg 40x the normal price (were 1.5x and 2.5x). They only turn up while they beat a normal egg. Chances and countdowns unchanged. **All four price numbers (curve, 12x, 10x, 40x) wait for the owner's confirmation.**
- Nothing left to hatch at this hatchery level: no sale, no dropped eggs, no egg lost; the panels say to upgrade, or that the biome is complete.
- Notice after the hatch that completes a rarity (`showComplete` in `HudScene.ts`), with all its Mochi; another text when the biome is complete. Nothing new is saved. Rarities finished before this change show as finished in the panels, without the notice.
- Room: Sprout Meadow holds up to 480 Mochi and has 240 species, the other biomes 480 and 36. No change needed (guarded by a test).
- Pace: Petal Creek opens at a median of 1.2 days (active) and 3.4 days (casual), 15 seeds, `docs/sim_report.md`. Before the change three single runs gave 2.1 to 3.0 and 5.1 to 7.9 days. After a simulated month nearly every Sprout Meadow species is home, about 330 Mochi with repeats.
- The old scenarios in `tools/balance.ts` used growth per Mochi and no longer mean what they say.
- No save change. Tests: 142/142.

## 22. Side buttons and the Winter Mochi Fest, 2026-12-19 (owner's requests)
- Side buttons (`src/ui/sideButtons.ts`): one column above the backpack with food cart, egg merchant, hatchery, Lucky Machine and, in season, the fest. Each has a short label ("Ready", "7h", "Spin ready"), green when something waits. Hidden until the place is unlocked and while a panel is open. Icons: `tools/make_side_icons.py`.
- Fest dates (`src/data/winter.ts`): November 30 to January 31 every year from 2026, by the game clock in the player's time zone. The map restarts by itself when the fest begins or ends. DEV panel: Winter on / off / real date.
- Owner's decisions: start November 30 (there is no November 31); 25% off everything bought with coins (`sale` in `economy.ts`); 180 newly drawn Winter Mochi, 3 per rarity per biome; PixelLab reserve may go below 2,000 for this.
- Winter Mochi: `src/data/species_winter.json`, saved numbers 200000 + biome slot x 1000 + place (`roster.ts`). **Order and ids are permanent.** They hatch only from Winter eggs, never from normal eggs, do not count for finished rarities, egg prices, guarantees or the normal Mochipedia (own tab there). Hatched ones stay and work for good. An egg left in the bag sleeps until the next fest; one already warming still hatches.
- Winter egg: 1.5x a normal egg, one per biome every 5 minutes (owner's choice, 2026-12-19). Visit gift: one Winter egg, Legendary or better, once every winter (Goals and the fest window).
- Half-price Crystals: an app cannot change a store price, so there are four sale products, `winter_crystals_100/550/1200/2600` ($0.49, $2.49, $4.99, $9.99). **The owner must create them in Play Console.** They replace the normal packs in the shop during the fest, and the 50% card shows only if the store really offers them.
- World (`src/world/winter.ts`): snow is painted onto the normal pictures when a map opens, so no extra art ships and summer art is untouched. Frosted ground lies under the paths. Garlands with blinking lights on cottages, carts, hatchery and machine; still with "Less motion". Tree, presents and snowman stand in the emptiest place of the first land (`festSpot`). Falling snow: `SnowScene.ts`, below the buttons, takes no taps.
- Pace with the discount for 31 days from the start, 3 seeds each: second biome after 1.0 to 1.4 days (active, 1.3 to 2.0 without) and 3.1 to 3.6 (casual, 3.4 to 4.2 without). Winter eggs are not simulated.
- Overlap audit, 24 panels: 0 hits on 390x844, 844x390, 360x640, 1024x768 and 768x1024, and at the largest and mixed size settings. Not tried on a phone.
- `tools/get_winter_fronts.py` downloads missing fronts from the first sheets; icelock, santapaws, pixelflake and giftglitch were changed afterwards, so never run it over the files in `work/raw/roster/winter/front/`.
- Save v14 (`winter`). Tests: 149/149. Build: 1479 assets, 38.6 MB. PixelLab: 836 generations, 1,948 left.

## 23. Clear bars, eggs and Mochi panel (2026-12-19)
- **Progress bars** of building and upgrading have their own layer above the whole map (`BuildStatus` in `src/world/views.ts`, `STATUS_DEPTH`). Never draw a bar inside a building: it ends up behind the picture.
- **Warming eggs** stand in two short rows from the fourth slot on (`eggSpots`). Scenery and Mochi stay out of `EGG_ZONE` / `EGG_NO_WALK`. The Lucky Machine moved down to v 0.51, the toy ball to u 0.37, Sprout Meadow's pool to v 0.61.
- `src/world/layout.ts` holds these positions without the engine. `tests/layout.test.ts` measures every real drawing in all biomes and levels: nothing on the eggs, no two bars on each other. Run it after adding art, plots, spots or decorations.
- **Mochi panel:** shows what the Mochi is doing (`src/data/tasks.ts`, one line per workplace, tested) and its moving picture. The Pin button is gone (owner). A Mochi pinned earlier gets "Let it choose its own job". Station panels no longer say that Mochi also play, bathe and nap.

## 24. iPhone and iPad (2026-12-19)
- `ios/` is the Xcode project (Capacitor 9, Swift packages, iOS 16+, id `dev.hamieton.mochihollow`, shared scheme `App`). `npm run ios:sync` builds the game and fills it.
- `AppleStorePlugin.swift` (StoreKit 2) answers the same messages as the Android one; product ids are the same as in `docs/ANDROID.md`. `ScreenTurnPlugin.swift` is the "Screen" setting.
- Sounds: iOS gets `.m4a` copies from `ios/audio` (`tools/ios_audio.ts`, runs after every sync and stops if a copy is missing). Add one there for every new `.ogg`.
- Music volume on iOS runs through Web Audio, because iPhones ignore an audio element's own volume.
- `.github/workflows/ios-check.yml` builds without signing and starts the app in a simulator. It publishes nothing.
- Not tested yet: a real iPhone, and a purchase with an Apple sandbox account.

## 25. Crystal shop, building list, movable buttons (2026-12-19, part of test build 6)
- **Mochi Crystal Shop** (`src/ui/shopPanel.ts`): tabs Crystals, Coin packs, Egg packs. Real-money packs are the owner's six tiers (150 to 18,000 Crystals, $0.99 to $49.99), with half-price `winter_crystals_*` twins. A pack shows "Soon" until the store sells its product, then opens by itself. **The owner must create the products** (`docs/ANDROID.md`). The old ids (100/550/1200/2600) are hidden but still delivered.
- **Coin packs and egg packs** cost Crystals (`src/data/packs.ts`, `src/game/packs.ts`) and always ask first. Egg packs hold 3 eggs of exactly the rarity shown, need the hatchery level of that rarity, and close when it is complete. The holiday pack holds 3 Winter eggs, Rare or better, with its chances shown, only during the fest. Owner approved all Crystal prices and amounts on 2026-12-19; eggs are always for the biome the player is in. Not simulated.
- **Content rating:** random eggs can now be bought with Crystals that cost money. The owner must say so in the store questionnaires.
- **Side buttons:** Shop (pictures change every 2 s), Build (soft glow every 5 to 15 s while something can be upgraded) and Bag joined the group; all slightly smaller.
- **Building list:** `src/game/builds.ts`, `src/ui/buildPanel.ts`.
- **Moving buttons:** `src/ui/dock.ts` decides where a group may lie (no overlap, on screen, not in the middle third); `src/ui/arrange.ts` is the screen. A saved place that does not fit, for example after turning the phone, falls back to the usual one until it fits again.
- **Colors:** `TINTS` in `src/ui/theme.ts` for plain buttons only; green buttons never change. `CSS.short` is the one red for "not enough"; use `setEnabled(false, true)` for a price the player cannot pay.
- Checked in the real game on 390x844, 320x568, 844x390, 820x1180 and at 140% sizes: 456 button layouts and every shop and building page, 0 overlaps. Tests: 176/176. Not tried on a phone.

## 26. Egg shop by rarity, sold out, living lights (2026-12-19, part of test build 6)
- **Egg shop** (`src/game/eggShop.ts`, `src/data/eggShop.ts`): each egg shows a rarity and holds that one or better. Most spots hold the lowest rarity still missing, at the normal price. A finished rarity never appears; a rarity the hatchery cannot hatch yet does not either. Rare and Legendary numbers are the approved ones. **Chance, price and countdown of the other nine better eggs are PROVISIONAL** (price x2 per rarity).
- **Sold out:** when every normal Mochi of a biome is found, a swinging sign hangs in the cart. If the player is there at that moment, the merchant walks off the map (`walkHome`). Winter Mochi do not count.
- **Lights** (`src/world/life.ts`, `sky.ts`): every lantern on the map, at stations and at the pool swells and fades slowly, dimmer by day. Mushroom Grove is warmer and softer. Numbers: `LIGHTS`. At night each lantern, also those painted into the grand crop patches, swells brighter then softer every 8 to 12 s.
- **Christmas tree:** stronger bulbs, and a star with halo and rays, day and night.
- **Bees and bubbles** are drawn in code and only run while on screen. "Less motion" switches them off.
- **Water and steam** for the hot spring and the cat fountain: `tools/make_water.py` makes them from our own pictures, `src/world/water.ts` shows them (also at the Tide Pool station, which uses the cat). Owner approved the preview on 2026-12-19. No PixelLab used. The pool's lantern swells brighter, then softer, every 8 to 12 s (`pulse`).
- **Calling buttons** (`CALL` in `src/ui/sideButtons.ts`, owner's numbers): Shop glows brightly every 20 to 45 s and wiggles every 45 to 90 s; Hatchery, while an egg is ready, glows 3 s out of every 5 and wiggles every 8 to 15 s; the building list glows softly and wiggles every 8 to 15 s while something can be upgraded. The halo ends halfway to the next button. "Less motion" stops the wiggles.

## 27. Shop reopens for new Mochi (2026-12-20)
- "Sold out" and finished rarities are worked out from the Mochi lists each time and never saved, so an update that adds Mochi brings the merchant and the right eggs back. Three tests play this out for every rarity in every biome: keep them.

## 28. 1,000 more Mochi (2026-12-20, test build 7)
- **200 more in every biome** (owner's order and split): 60 new drawings plus 140 animated special versions each. Sprout Meadow now has 440, the other biomes 236 each, 1,384 in all (plus 180 Winter Mochi). Five drawings per rarity per biome.
- Files: `src/data/species_<biome>_more.json`, made by `tools/make_more_mochi.py <biome>` from `work/raw/roster/more`. **The order and concept numbers are save data: never change a shipped entry.** Sprout Meadow's start at number 33 per rarity, the others at 16. A later batch needs its own file and higher numbers.
- The owner disliked Pomegranowl; Blossomowl took its place. Do not bring it back. Caramelynx, Honeydrake and Scarfpanda are drawn and animated but unused.
- **Homes:** each cottage level adds 4 places instead of 2 (owner approved), upgrade prices unchanged. A biome holds about 770 at most. A test asks for 1.5x the number of kinds.
- **Egg price:** still rises with the Mochi at home, but stops rising at 239 (`priceMaxCount`), the most it could count before this update. Without this, eggs would have cost about three times as much at the end.
- **Mochipedia:** a rarity with more than 20 Mochi gets several pages.
- PixelLab: 1,376 generations (76 sheets of 4, 77 clips of 4 Mochi), 9,604 left. Build: 3,495 assets, 74.8 MB.
- Animating four Mochi in one 256 px picture costs a quarter of the calls and the same per Mochi (2 generations). Ask for "all colors stay constant", or glowing parts switch off between frames.

## 29. Hatchery rows and the game guide (2026-12-20, part of test build 8)
- **Hatchery window** (layout set by the owner): one spaced row per slot. Left: slot number, time left and the fruit it ate. Middle: the actual egg on its spot, or the bare spot. Right: Finish and Feed / Fed. A ready egg wiggles next to Hatch!. An empty row has one button: choose an egg, warm an egg, or visit the Egg Merchant. Code: `slotLine` in `HudScene.ts`.
- **Game guide:** a Word file with every feature, biome, building, recipe, price, song and Mochi. The owner wants it current, with the game version in the header. With every update or build:
  1. Retake the pictures of windows that changed: `node tools/game_guide/pictures.mjs <url of a development build> <debug port of a headless browser> hatchery,merchant` (names optional).
  2. Add new features to `tools/game_guide/chapters.py` with `added='<version>'`. The guide prints it under the picture. Add titles of new songs there too.
  3. `py tools/game_guide/make.py <version>` writes `game-guide/Mochi Hollow Game Guide.docx` beside the repository. Numbers, Mochi and prices come from the game data by themselves. It needs LibreOffice for the page numbers (set `SOFFICE` if it is not found).
  4. Look through the pages, then give the owner the file.
- **Open, for the owner:** building upgrade times grow so fast that the Master (level 40) and Legendary (level 50) looks take years. The guide says so; nothing was changed.

## 30. Google Play Games on PC (2026-12-20, part of test build 8)
- **Keyboard** (`src/core/keys.ts`): arrows / WASD move the map, + / - zoom, 1 to 5 press the menu buttons, Esc closes, Enter or Space presses Play. Dragging and wheel zoom already worked. Settings lists the keys when the device has a mouse.
- **Android shell:** the manifest no longer asks for a touchscreen; on Google Play Games for Windows (`HPE_EXPERIENCE`) the window is always sideways and the Screen setting is hidden. The app has no native libraries, so it runs on x86 PCs as it is.
- Checked in Edge at 1920x1080, 2560x1080, 1440x900, 1500x1000 and 1024x576: no overlaps. **Not tried in Google Play Games itself.**
- Owner, in Play Console: make sure the PC form factor is on for the app, then try the test build in Google Play Games. Progress is saved per device: there is no sync between phone and PC yet.

## 31. Cloud saves (2026-12-20, part of test build 8)
- One save for phone and PC in the player's Google Play Games account (saved games, `play-services-games-v2`). No server, no cost. **Off until the owner fills in the project number**: steps in `docs/ANDROID.md`.
- Rules (`src/game/cloudSync.ts`, tests in `tests/cloud.test.ts`): every upload has an id and knows the uploads before it. The other device's progress loads by itself when nothing was played here since the last sync. Played on both: the player chooses in a window, and nothing changes before that. Saves are never merged. `playMark` decides what counts as playing: add new kinds of player actions there.
- Purchases are the exception: their tokens travel with the cloud save (`mh_paid_v1`), and are handed out again, once each, whichever save is kept.
- A cloud save from a newer game version is never written over. The replaced save stays on the device as `mh_save_before_cloud`.
- The save format did not change (still version 14).
- Try it in a browser: development build with `?cloud` (`src/core/testDrive.ts`). **Not tried with a real Google account.** iPhone and other stores would need their own `CloudDrive`.

## 32. Version 1.9.0: maker's card and version line (2026-12-20)
- The first card now reads "A game made by:" and "Melissa Hamilton" (owner's wording), the name in the logo's style (Fraunces, warm brown, cream outline, soft shadow), on pastel sky blue with soft bubbles and sparkles. The old dark studio card with the HamieTon.dev mark is gone. It still melts into the meadow and a tap skips it.
- Pastel blue (`SPLASH_BLUE` in `src/ui/theme.ts`) is also the colour before the game draws: `index.html`, `src/main.ts`, `capacitor.config.json` and the Android launch screen (`styles.xml`), so no dark screen shows any more.
- The words are centred and scale with the screen: checked at 390x844, 320x568, 820x1180 and 1280x720.
- The title screen footer and Credits still say HamieTon.dev (not part of this change).
- **Version 1.9.0** (owner's choice; the test builds were 0.1.0-test.N). One place: `version` in `package.json`; vite puts it in the game (`src/core/version.ts`, `VERSION_LABEL`). Android gets it from the tag: push `v1.9.0` (the release workflow now also runs on tags like `v1.9.0`, versionCode is still the GitHub run number). iPhone: `MARKETING_VERSION` in `ios/App/App.xcodeproj/project.pbxproj`. Change all three together for the next version.
- **Version line:** `v1.9.0` always shows at the bottom centre during play (`versionText` in `HudScene`), in a strip of its own (`VERSION_STRIP`, added to the bottom screen edge, so buttons, sheets and toasts never lie on it). Checked with `devAudit` at 390x844, 320x568, 844x390, 820x1180 and 1280x720, with and without Settings open: no overlaps. The title screen shows it in its footer.
- iPhone launch picture (`Splash.imageset`) is now the same pastel blue instead of dark.

## 33. Shop tabs show the money symbols (2026-12-20)
- The Crystal Shop tabs "Crystals" and "Coin packs" carry the same round badges as the top bar (blue ◆, gold ¢), so Crystals are not mistaken for something else (owner's request). Sheet buttons take `icon: 'coin' | 'crystal'` (`HudScene.buttons`). Checked at 390x844, 320x568 and 1280x720: no overlaps.
- Measured for the next update (vending machines, fruit trees, Egg Merchant odds): with the current odds a Glitched Encrypted egg reaches the shelf about once in 834 days, Encrypted once in 334, and rarities above the hatchery level never appear (Celestial needs hatchery level 12, Glitched Encrypted 22). Proposal waiting for the owner.

## 34. Melissa Hamilton credits, Bruleekit (2026-12-20)
- Everything players see says Melissa Hamilton instead of HamieTon.dev: title footer, Credits ("A game made by Melissa Hamilton") and the game guide. The app id `dev.hamieton.mochihollow` stays: Google Play and the App Store never allow changing it.
- **Custapuff is gone** (owner: "awful, don't make one like this again"). Its place is taken by **Bruleekit**, a crème brûlée kitten, under the same id `custapuff`, so saves keep it. Ampy Bruleekit and Prismatic Bruleekit were repainted from it by `mochi_fx` (same colours and seeds as before). 18 PixelLab generations; three spare drawings (Tartbun, Puddinham, Blossomfawn) are animated and kept in `work/raw/roster/more`.
- Lesson for new Mochi: always a clear animal or character with a face in the middle and a readable shape, never a shapeless food blob.
- The owner's three machine photos are in `inputs/machines` (toy vending kiosk, claw and capsule prize machine, neon cotton candy machine). Use them for shape, lights and mood only: no brand names, logos or characters from them.

## 35. An egg for every rarity, machine animations (2026-12-20)
- Owner asked for eggs that match each rarity. Nine new pixel eggs (Uncommon clover, Epic blossom, Glitched, Forged ember, Voltaic lightning, Celestial moon, Abyssal deep sea, Encrypted circuit, Glitched Encrypted galaxy, owner's pick) in `public/assets/mochi_hollow/eggs/128px/<tier>/egg_<tier>.png`, bottoms lined up at y 114 like the first three. Sources and other choices in `work/raw/eggs`.
- `PIXEL_EGGS` + `EGG_BY_TIER` in `src/core/pixelMochi.ts`; `eggKeyForTier` now picks one egg per rarity, so hatchery, Egg Merchant, bag, shop packs and goals all follow. `tools/stage.ts` ships the nine files. No save change.
- Egg Merchant note now reads "Sometimes the vendor will sell eggs of higher rarity." (owner wording).
- Checked in a test build: all 12 eggs load and show in the hatchery and merchant, 0 text overlaps. Types OK, 190 tests pass, build and release check OK.
- Machine map animations (capsule, Mochi Vending, bunny claw idle and talk) in `work/raw/machines/anim`; bunny claw redone with race lights and a steady lit prize door. Not in the game yet: owner approves each machine step first. The machine sketches will get the real eggs next.
- PixelLab: 32 + 8 (machine animations) + 30 (eggs), logged in `pixellab_jobs.jsonl`.

- Machine drawings and every animation frame now carry the game's real eggs (pasted by hand with a script, 0 generations): 7 on the capsule cabinet, 6 stickers on Mochi Vending, the whole prize pit of the bunny claw.
- Bunny claw: joystick ball restored (the egg paste had clipped it); its 9 bulbs now blink one by one on their own random schedule instead of together. In the game the bulbs should be driven by code for true randomness.
- Mini game design, first mock (`work/raw/machines/mock/minigames_v1.png`, drawn by script from the sketches, 0 generations): capsule (turn the handle, capsule rolls out, tap to open), Mochi Vending (tap a slot, info card, pay with coins or Crystals, FREE tag, sold-out sign with timer), bunny claw (move, drop, always grabs one egg). Waiting for the owner's changes; no prices, odds or item lists set.

## 36. Bunny Claw mini game (test builds only, not on the map yet)
- `src/data/claw.ts`, `src/game/claw.ts`, `src/ui/clawWindow.ts`, `tests/claw.test.ts`; save version 15 adds `claw` (migration 14, not shipped yet). Opened only by `HudScene.openClaw()`; its art and sounds are NOT in `tools/stage.ts` until the machine goes on the map.
- Owner decisions: three grabs a play, same claw size; pit holds Mochi fruit packs, 1-2 coin bags, the rest eggs of Rare and better up to Glitched Encrypted; prizes stacked deep like a real machine, shifting when the claw lands, with weight; the claw moves left/right and forward/back; real machine sounds.
- The pit is 6 x 3 stacks, 1-3 high (`ClawEgg` has x, z, col, row, lvl). Only the top prize of a stack can be grabbed. `aimAt(eggs, x, z)` decides the prize from where the claw is dropped; a miss slips to the nearest pack or bag, else the lowest egg near by. The prize is paid and saved before the claw moves; the pile's bounces, the swing and the shadow are for show only.
- Steering: drag on the glass, lean the joystick (both axes), arrow keys; Space, pink button or Drop!. The shadow on the pile shows depth. 12 s to aim.
- PROVISIONAL, need the owner's approval: 10 Crystals for an extra play, 30-minute coin bags, 2-4 fruit a pack (1 in 5 gold), egg odds and grab widths in `CLAW`. Simulation, 20,000 plays: perfect aim wins about 1.04 Forged-or-rarer eggs a play, blind drops 0.006 and about 2.6 packs or bags.
- Sounds: 12 PixelLab clips for the three machines in `work/raw/machines/sfx` (prompts built from online descriptions of real machines); the six claw ones play in the mini game. Nobody has listened to them in game yet: the owner should judge them.
- Checks: types OK, 196 tests, build OK, release check OK; test build: 0 text overlaps at 390x844, 320x568, 844x390 and 1280x720.
- PixelLab: 63 (close-up art) + 15 (sounds), logged.
- 2026-12-20, owner: the Bunny Claw numbers are approved, with coin bags worth 45 minutes of income (was 30). `CLAW` is no longer provisional.
- Backlog (HANDOFF section 2, item 8): a physics coin pusher machine, after the three machines.

## 37. Mochi Vending mini game (test builds only, not on the map yet)
- `src/data/vending.ts`, `src/game/vending.ts`, `src/ui/vendingWindow.ts`, `tests/vending.test.ts`; save version 16 adds `vend` (migration 15, not shipped yet). Opened only by `HudScene.openVending()`; its art and sounds are NOT in `tools/stage.ts` until the machine goes on the map.
- Owner, 2026-12-20: instead of the old sign, big raised letters MOCHI MART on a dark board, lit from the front (from the owner's photo of a shop sign: mood only, own lettering). Drawn by script (`work/raw/machines/mart_letters.py`, also the map drawing `v3_mochi_mart.png` and `anim/mart_1..8.png`); the letters switch on one by one, blink twice and stay lit.
- Twelve packs on four shelves; one of the first six is free each day, one free pack a day over all biomes; each biome has its own shelf. Owner: every lane holds several of its pack (2-5, shown lined up); one leaves per purchase and the sold-out timer starts only when the last is gone, then the lane is full again. Coins or earned Crystals (bought ones do not count, as in the other machines). The price, the goods and the empty slot are saved before the machine moves.
- Sounds: key beep, coin drop, coil and thud, played in the game. Nobody has judged them by ear yet.
- PROVISIONAL, need the owner's approval: every pack, price and restock time in `src/data/vending.ts`.
- Checks: types OK, 201 tests, build OK, release check OK; test build: 0 text overlaps at 390x844, 320x568, 844x390 and 1280x720.
- PixelLab: 9 (close-up cabinet), logged.

## 38. Mochi Capsules mini game (test builds only, not on the map yet)
- `src/data/capsules.ts`, `src/game/capsules.ts`, `src/ui/capsuleWindow.ts`, `tests/capsules.test.ts`; save version 17 adds `caps` (migration 16, not shipped yet). Opened only by `HudScene.openCapsules()`; art and sounds are NOT in `tools/stage.ts` until the machine goes on the map.
- One free turn every 24 hours, then earned Crystals. Drag the handle clockwise all the way round, or tap it. 21 balls tumble with simple ball physics (for show), the lowest one rolls out, tap it to pop it open. The prize is given and saved when the handle turns.
- Parts cut from the approved drawing by script (`work/raw/machines/capsule_parts.py`, 0 generations). Sounds: crank, drop, pop.
- Owner, 2026-12-20: coins stay 30-120 minutes of income but come less often (30% -> 15%); vending "Egg nest" is now "Egg bundle"; the MOCHI MART sign is 10% smaller.
- PROVISIONAL, need the owner's approval: 8 Crystals a turn, the chances, 2-6 fruit (1 in 5: 1-2 Golden), egg rarities.
- The owner wants to watch tests in the app's browser pane.

## 39. The three machines on the map; the slot machine is gone (2026-12-20)
- **Owner's numbers:** capsules: 5 free turns every 3 hours, then 10 Crystals a turn; a Forged or rarer egg every 13-20 turns at the latest, the count starts again when one is won. Vending: no coin pouch or sack (a second row of Egg bundle and of Golden candy instead); Crystal jar 10 Crystals for 8 h of income, 2 in stock, 24 h; Epic gift box 3 eggs Forged or better for 10 h of income; Glitched candy 12 h of income. Read as my understanding: "8h/10h/12h coin income" are coin prices, and all five free turns come back together, 3 hours after the first was used. Crystal prices of the Epic box (30) and Glitched candy (40) stayed.
- Simulated: a Forged+ egg every 14.8 turns on average, never later than 20.
- `src/data/machines.ts` (places, names, tips), `src/game/machines.ts` (open at 20 Mochi as before, nothing to build; what is free), `MachineView` in `src/world/views.ts`, `HudScene.openMachine(kind)`. The capsule machine stands where the slot machine was; the other two were placed by a search so that no player decoration moved.
- **Night (owner):** the machines are always lit. `*_lit.png` (made by `tools/make_machine_lights.py`) lies above the night shade; the MOCHI MART letters have the strongest glow, on their dark board. The vending machine gets no snow, it would hide the letters.
- **Side buttons:** one each, with "5 free", "Free gift", "Free play" or the time left; own glow colour and own shake (bounce, rattle, swing). Up to ten buttons; `SHRINK` in `dock.ts` is 0.52 so they fit sideways with large buttons.
- **How-to card** the first time a machine is opened (until it was used once).
- **Save version 18:** migration 17 removes `machine` and pays back 2,500 coins if it was built and 10 earned Crystals per unused bought spin. `machine.ts`, `machineWindow.ts`, their art and tests are deleted (in Git history).
- **Names on the ground (owner: nothing may cover them, on every map):** a pixel audit of all five maps at building levels 0, 5 and 50 with every decoration spot filled found tulips, crates, two gazebos and one hot spring over names; moved (`EXTRAS`, `spotDrop`, `LOWER` in `goals.ts`: four decoration spots stand 15-55 px lower). Now 0 hits. `tests/layout.test.ts` keeps it that way. Mochi walking past can still cover a name for a moment; the owner was asked.
- Sections 36-38 say "test builds only" and "provisional": no longer true.

## 40. Coin pusher "Mochi Push": playable preview (2026-12-20, approved, see 41)
- Owner approved the lavender look, then asked for: sign MOCHI (gold coin) PUSH with the coin lit too; a real pusher like the real machines, as realistic as possible; realistic but cozy, quiet sounds with little arcade tunes now and then.
- Everything is in `work/raw/machines/pusher/`: `join.py` (cabinet and sign), `sounds.py`, `sim.mjs` (physics, no pictures), `page.html`, `build.py` (makes the one-file preview). Nothing is in the game yet.
- Layout as in real machines: one pusher block slides on a fixed bed under a fixed back wall; coins drop from a chute through pegs into the gap behind and shove the rest over the front edge. No side gaps, so no coin is lost.
- `try.mjs`: about 100 coins fall per 100 dropped, after a slower first 100 (55-85); prizes come out as often as they are put in (one per 12 coins), so the prize rate is set by how often one is added.
- To confirm with the owner: refresh rule, prize mix and values, Crystal price. Then build into the game (rules save every fall before it is shown; the pile is saved).

## 41. Mochi Push is in the game; the claw takes what its shadow lies on (2026-12-20)
- Owner approved ("Build it, 30 Crystals"): 100 coins for 2 minutes of income, 10 coin plays, one back every 2 hours, then 30 earned Crystals. A fallen coin pays its share of the play. A prize every 12 coins (`src/data/pusher.ts`).
- `src/game/pusherSim.ts` (physics, also the source of truth for the pile), `src/game/pusher.ts` (paying; each fall is paid and saved before the tray shows it), `src/ui/pusherWindow.ts`, `src/data/pusherPile.ts` (first pile). **Save version 19** (`push`).
- Own choice, to tell the owner: a basket holds the ingredient the player has least of.
- Owner notes done: coins no longer stick at the wall (no peg closer to it than a coin); the tray is empty in play and fills with what was won; the pressed button leaves nothing behind (whole dome cut out, well painted under it). The map drawing stays as approved.
- **Two fingers:** one aims, another drops; each finger is tracked by its own id, up to 4 pointers. Tested with two touch events sent into the game, not yet on a real phone.
- On every map at a spot found by search against `tests/layout.test.ts`; always lit, own side button (shows coins left or plays). Window checked at 390x844, 320x568, 844x390 and 1280x720: 0 overlaps. The song steps back while a music box tune plays (`music.hush`).
- Simulator (`PUSH=0` plays without it; 3 seeds, casual and offline): same first two days, later biomes about 5-15% sooner.
- **Bunny Claw (owner: "seems to sometimes grab a random object"):** the narrow spots and the slip to the nearest pack or bag are gone. It takes the closest top prize, by the same rule that places the shadow (`under` in `claw.ts`). Careful play gives what it gave before; a random drop now gives fewer packs and more eggs (0.17 Forged or rarer a play, careful play 1.04). A frame of zero length can no longer make the claw vanish.
- **Ad for 100 coins (owner, 2026-12-20):** `beginPushAd`/`grantPushAd`, `game.watchPushAd`. Shares the 3 ads and the 25-minute wait with the shop ad (`useAd`), takes no coin play, pays once. Like the shop ad it shows in development builds only until a real ad provider is connected (`core/ads.ts`).
- **Changes after the owner played it (2026-12-20):**
  - Coins "bugged out": coins slipping over an edge were shoved about 20 px in one frame (now at most 4.5, `M.maxStep`), and neighbours swapped drawing order about 4 times a second (now `drawOrder`: depth plus height, about 5 a minute).
  - Coins stack now: a fast coin used to sink into the one below and get squeezed out sideways; it now lands on it (`lands`), and tips only when its middle hangs over the edge. About a quarter of the coins rest on others.
  - Taller, twice: window rows of the cabinet repeat (`build.py`), `M.tall` 244. Shelves are more than twice as long, about 330 bodies. Still about 100 coins fall per 100. The map picture is unchanged.
  - Quick fingers: 5 coins within 3 seconds bring a free stack of 15 (no cost, no extra prize), then 8 seconds rest (`quickDrop`, `dropStack`). It waits while more than 520 bodies are in the machine.
  - Place: open lower lands on every map, hidden under the clouds until that land is bought (`landOpen`); the side button always opens it. The starting land has no free room (searched).
  - Not simulated: the free stacks. With quick tapping a play of 100 coins can bring in roughly 15 more every 9-10 seconds.
  - Holes and prizes (owner): a coin over a hole that fits falls in (12 of 12 at every offset tried), and in 900 coins none lay over a hole it would fit. Nothing rests on a prize, coins slide off it. 75 prizes in, 77 out. Tipping point 0.75 of the radius.
  - Sign: the coin turns now and then, in the window and on the map (second row of `machines/pusher.png`), made from the approved coin by `spin.py` (0 generations); glow like MOCHI MART (`HALO`, `glow` in the window). The map sign is about 20% wider with taller letters (owner).
  - One play is 250 coins (owner, 2026-12-20: prizes were too hard to win). Applies to coins, Crystals and ads. Price stays 2 minutes of income and a fallen coin stays 0.02 minutes, so a play's coins pay back about 5 minutes. Measured: 18-25 prizes a play, was 7-10.

## 42. Adventures (built 2026-12-20)

- Owner (2026-12-20): every biome has 4-5 roads. Characters arrive on them, walk in and ask for help with an adventure.
- Sample drawn for approval, 43 generations: five roads (north, south, two west, east) on the real Sprout Meadow map, a traveller Mochi with a "!", and a river village with three tasks. Pieces and the script that composes them: `work/raw/adventures/` (`sample.mjs`, needs a dev build and a headless browser). Not in the game.
- **Built.** Owner approved the sample and set: a visitor every 3-14 minutes, stays 3 minutes, about 200 different visitors with names, thousands of village names, joystick movable in Settings.
- `src/data/adventures.ts` (all numbers, 9 tasks, village names), `src/data/visitors.json` (200; order is saved, append only), `src/game/advMap.ts` (village from a seed, everything reachable), `src/game/adventures.ts` (visits, trip, paid once), `src/world/roads.ts` and `visitors.ts` (map), `src/scenes/AdventureScene.ts` and `AdventureHud.ts`, `src/ui/stick.ts` and `stickSpot.ts`. **Save version 20** (`adv`).
- World and Hud sleep during a trip; the simulation goes on. Village and tasks come from the trip's seed: changing `makeVillage` changes villages that are open at that moment.
- **Provisional, owner has not decided:** awards (10 minutes of income, 1 fruit, 1 egg by the capsule odds), 5 tasks a village, 3 Mochi needed.
- Visitors are the existing Mochi with a traveller's bindle; 10 generations spent.
- Tested: 1,500 villages all reachable; every biome played by a robot; real touches for joystick, hammer, stirring, Pause, moving the joystick; closed and continued; 390x844, 844x390, 320x568, 768x1024 and largest text: 0 overlaps. A robot that never searches needs 58-67 s; how long people take has not been measured (aim: 5-8 minutes).
- Snow no longer lies on the MOCHI PUSH letters.
- **Adventure map ("Adventure Mode", Paradise Island, Mystical Forest):** backlog, HANDOFF item 9b. Unlock: `adv.done >= 1`.
- **One Mochi goes on an adventure (owner, 2026-12-20).** Duplicates coming along and staying in villages were built and taken out again the same day; do not bring them back. **Save version 22** removes their fields.

## 43. Duplicate Mochis (built 2026-12-20)

- Owner: a button "Duplicate Mochis" at the top of the Mochi screen, left of the X; a list of all Mochi owned more than once; select two, both highlighted; "Combine into an egg"; the egg has a rarity the player has not completed.
- `src/game/combine.ts` (rules), `openTwins` and `twinEgg` in `HudScene.ts`, `src/ui/mochiCell.ts`. The egg is an ordinary "this rarity or better" egg, source `combine`.
- **My choices, owner may change:** the egg takes the first uncompleted rarity from the plainer of the two upwards that the hatchery can hatch (else the best one below); any two duplicates of the biome; one of every kind always stays; free, no limit; a Mochi on a journey, cooking or on an adventure cannot be used.
- `tools/simcore.ts` bots combine too (`TWINS=0` without).

## 44. Fewer side buttons, and Goals that call (built 2026-12-20)

- Owner: all machines fold into one Machines button, hatchery and Egg Merchant into one Eggs button. A tap opens a bar beside it with the members and their timers; closed, it cycles slowly through them like the Shop button and glows and shakes when something is ready. With everything unlocked the edge now holds 8 buttons at most, was 12.
- `src/game/sideGroups.ts` (what is shown in turn, where the bar lies; tested), `src/ui/sideButtons.ts` (`GROUPS`, `unfold`). Each member is shown 2.8 s. A new machine joins by itself through `MACHINE_KINDS`.
- The closed Eggs button shows an egg for sale from Legendary up (`EGG_CALL`); rarer-than-normal eggs below that only show in the bar.
- Owner: the Goals button glows and shakes while a reward waits; inside the Goals menu, the Goals and Awards buttons do the same, each only for its own rewards. `src/ui/callButton.ts`. The daily gift and the free Winter egg count as rewards, as the red dot always did.
- "Reduce motion" keeps the glow and leaves out the shake.
- Tested with real taps at 390x844, 844x390, 320x568, largest text, and the buttons on the left, right, top and bottom: 0 overlaps.
- `tests/pusher.test.ts` failed now and then because an old coin at the lowest peg may or may not count as falling after a restart. No coin was lost in 51 closings; the test now checks the coins themselves.

## 45. The Mochipedia is a book; small screen changes (built 2026-12-20)

- Owner: the window must not bounce and vanish on every page; pages turn like a book. **First version, waiting for the owner's changes.**
- `src/game/book.ts` (page order, how the paper bends; tested), `src/ui/pediaBook.ts` (`PediaBook`), opened by `HudScene.openBook` as a window of its own. Cover, bookmarks and buttons stay; only the paper moves. Upright one page, sideways or on a wide screen two.
- A turn takes a picture of the page into a dynamic texture and draws it as 30 bending strips; the textures are removed when the page lies still. A jump over several pages lets three sheets fly. Pictures of the pages before and after are loaded ahead. "Reduce motion" changes pages without the animation.
- Sound `kitchen/page.wav`, own work from `tools/make_page_sound.py`. Owner: quieter, and no thud at the end.
- Owner: no Hatchery button in the bottom menu (it is under the Eggs side button). A Mochi team back from a journey now shows there as "Welcome!".
- Owner: the version number stands small beside the clock (some phones draw their home button at the bottom). This replaces the strip described in section 32.
- Owner: the Celestial egg stands beside "Egg packs" in the shop.
- Asked for next: village tasks "egg gathering" and "food cart", HANDOFF item 9a.

## 46. Android update 1.9.1 (2026-12-20)
- Owner: "before building any more adventure lets push an update to android". Version 1.9.1 holds everything since 1.9.0: four machines, Adventures, Duplicate Mochis, button groups, the Mochipedia book, new egg pictures.
- **Bug found while playing the release build:** the pictures and sounds of Mochi Push were not packed (`tools/stage.ts` did not know the `pusher` folder), so the machine opened broken. Development builds never showed it. Fixed, and `tests/stage.test.ts` now fails if any file of a mini game, kitchen, water or adventure folder is left out.
- Played in the release build with a save from 1.9.0 (save version 13, 130 Mochi): it moves to version 22 with all Mochi and Crystals; all four machines, the shop, the book, and walking in an adventure work; no missing files, no development tools, no ads, the shop says "Soon".
- Not tested on a real phone.

## 47. Journeys open at 40 Mochi (2026-12-21)
- Owner: no Mochi can be sent on a journey before the player has 40 Mochi; a team that is already out with fewer may finish and bring its gifts home. `JOURNEY.needMochi` in `src/data/kitchen.ts`, rule in `sendJourney` and `journeysOpen` (`src/game/journey.ts`). Counted over all biomes, like the machines. Visitor adventures are separate and unchanged.
- Before 40 the hatchery shows "Journeys open at 40 Mochi. You have N." instead of the button; the journey window, a Mochi's card and the fruit page of the bag say so too.
- No save change. Tests: `tests/kitchen.test.ts`. Simulated players (active and casual, 3 seeds, 7 days) reach about the same number of Mochi with and without the rule.
- After 1.9.1, so not in the file signed for Google Play on 2026-12-20.

## 48. Paradise Island: the Beach, and the Adventure Mode map (built 2026-12-21)
- Owner approved the sample and asked for the Beach. Built: the Beach, Captain Coco's three chapters, fishing (8 kinds), one daily favor, friendship, the purple "Adventure Mode" button in the Map menu, and the large cloud map (Paradise Island open, Mystical Forest next).
- `src/data/isle.ts` (story, places, fish, numbers), `src/game/isle.ts` (rules), `src/game/beach.ts` (where one can walk), `src/scenes/{AdvMapScene,IsleScene,IsleHud,WalkHud}.ts`, `src/ui/fishing.ts`. `WalkHud` is now the shared base of village adventures and the island.
- **Save version 23** (`isle`), migration from 22. Progress is for good; the Mochi's place is kept too.
- Art in `world/isle/` comes from the approved sample through `tools/make_isle_art.py`; fish, mended pier and hearts were drawn by script. **No generations spent.**
- **Provisional:** Island Hearts per place (10/25/45/70), coins, fruit, friendship points.
- **Not built:** the Seashell Egg and its Mochi (needs new drawings and the owner's approval), and the other four places.

## 49. Mochi Push fills the screen; button and coin slot changed places (built 2026-12-21)
- Owner: it should fill the screen like a premium game; joystick and drop button were too close together. The machine now takes all the room that one card with the buttons leaves; on wide screens the card stands beside it. Drop is on the right, above and below.
- `src/ui/pusherWindow.ts` (`place`, `resize`), `tools/swap_pusher_controls.py` changes `pusher/cabinet.png` and all frames of `machines/pusher.png` from the originals in `work/raw/machines/pusher/before_swap`. No generations. Rules, prices and odds unchanged.

## 50. Goals button missing on PC (fixed 2026-12-21)
- Owner: no Goals button in Google Play Games on PC. **Cause found by reproducing it:** Goals waited for the tutorial step "upgrade". A new save whose player passed the hints by (the crew hint only counts while it shows) never got there. It shows on every PC window size with an old save, so it was not the layout.
- Mochi and Goals now both appear with the first hatched egg, also in saves that are stuck. The zoom hint mentions the mouse wheel. Guard in `tests/goals.test.ts`.
- **Not tried in Google Play Games itself.**

## 51. Snow at the map edge, Mochi Push coin symbol (2026-12-21)
- Snow followed the finger past the edge of the map. It now follows only the part of the drag that the map really moves (`SnowScene.ts`). Measured on all four edges: steady.
- Mochi Push shows its own gold coin: "(coin) left: 64", "250 (coin) : 1.60e19 (money)".

## 52. Rest of Paradise Island and five new lands (built 2026-12-21; owner asked for it without further input)
- Paradise Island: Palm Village, Lagoon, Jungle, Volcano Hot Spring. New lands: Mystical Forest (named by the owner), Snowglobe Valley, Sugarplum Fair, Cloudsong Heights, Coral Deep (names and designs are Claude's).
- `src/data/lands.ts` (places, people, story, eggs, numbers), `src/game/lands.ts` (rules), `src/scenes/{LandScene,LandHud}.ts`, `src/ui/landGames.ts` (nine mini games, 10 levels each). Pictures: `tools/make_land_art.py`.
- Palm Village covers the owner's two village wishes: eggs that hatch in 3-7 seconds and stay there, and the food cart with up to 5 guests.
- 24 Mochi hatch only from the six land eggs. Four goals per land lay one egg each: story, all game levels, best friends with everyone, 20 daily wishes.
- **Save version 24** (`lands`, `friends`, `landEggs`), migration from 23.
- **Provisional:** all Hearts, coins, friendship points and egg goals.
- Tested: every place played from start to end by script (390x844), all screens of all places on four more sizes, no text touching. Not tried on a phone.

## 53. Angel, Fairy and Elemental Mochi (2026-12-21)
- Owner: about 20 of each family in every rarity of every biome, all animated, no extra limbs. **3,600 Mochi:** 4 per group are drawn and animated (720), 16 are special versions the phone paints from them (`src/core/mochiPaint.ts`); so the app grew by about 12 MB only.
- `src/data/families.ts`, `src/data/species_families.json` (made by `tools/make_families.py`; **order is save data**). Every sheet of drawings and movements was looked at for extra limbs.
- Cottages above level 10 give one more home per level than the level before (`housing.more`), so there is room for the new ones. Provisional.
- PixelLab for sections 52 and 53: 3,568 generations; 5,577 left.

## 54. Pace check (2026-12-21) - decided, see section 55
- `docs/sim_report.md` is new (the old one was from Dec 19). A very active player opens Petal Creek after about **9 hours**; the approved pace was about 30 hours. Casual players: 2.6 days instead of 3.4.
- Found by simulating every economy commit: the jump came with "1,000 more Mochi, bigger cottages" (Dec 20, 4 homes per cottage level instead of 2; 26.5 h to 10-12 h), already in 1.9.1. The lands and families of today do not change the time to Petal Creek (same result with and without them), but double the number of Mochi after a week.
- Nothing was changed: prices and pace are the owner's decision.

## 55. Slower pace, duplicates page, holding Drop (2026-12-21)
- **Owner:** Petal Creek after about 18 hours, not 30; later biomes may be slower. Simulation: prices, building times and cottage prices hardly move the pace; hatching times do. `INCUBATION_PACE` in `src/data/rarity.ts` stretches Uncommon to Glitched Encrypted (up to 3.4x in the middle, 1.3x at the top); Common stays 60 s. Eggs already warming keep their time.
- Result, median: 17.5 h for somebody who plays without sleeping (24 seeds; was 9.2 h). With a night's sleep it opens the next morning (24 h). A very active player reaches Honey Orchard on day 3 (was 1.4) and Tide Lagoon on day 7 to 8 (was 3); 2 to 4 seeds. The first 10 levels take 3.3 h (was 3.0). Finishing an egg with Crystals costs more because the wait is longer.
- **Duplicate Mochis:** the new egg shows on a card over the page (tap or 2.2 s), then the player goes on. "Combine more" is gone; only the X leaves, back to the Mochi screen. Turning pages no longer bounces the window.
- **Mochi Push:** holding Drop drops a coin every 0.25 s (`holdSec`); the first repeat waits 0.4 s (`holdFirst`) so a slow tap drops one. Held coins do not count as quick fingers: only taps win a free stack, as before.
- Shipped in 1.9.3.

## 56. Family eggs, neon pups, eggs that crack open (2026-12-21)
- **Family eggs:** Angel, Fairy and Elemental Mochi hatch only from their own three eggs, each egg only from its family and biome (owner). Normal eggs never hold them. `src/data/families.ts` (egg numbers 12-14 after the 12 rarities), `src/game/economy.ts` (`familyOdds`, `machineEgg`, `eggInside`), pictures `tools/make_family_eggs.py`. They show everywhere an egg shows: hatchery in the world, its menu, bag, hatching window, Egg Merchant and its button, Mochi Push, claw, capsules, vending, feeding.
- **Provisional numbers:** each family 2% per merchant spot (a Legendary egg: 0.4%), price 5x a normal egg, back after 30 min; 8% of the eggs from machines are family eggs. The guarantees (Rare+ by 8, Legendary+ by 30) do not count them. When all of a family are home, its egg brings repeats.
- **Save version 25:** eggs in the bag may name a family; saved Boltcorgi names become Neonpup.
- **Neonpup** (glowing heart) took the place of Boltcorgi, id unchanged; **Glowpup** (glowing outline) is a new Glitched Mochi of Sprout Meadow (name is Claude's). `tools/make_neon_pups.py`. 4,985 Mochipedia entries.
- **Every egg cracks open** (`src/ui/hatchShow.ts`): three cracks, light, the top flies off, the Mochi peeks out and leaps. About 3.7 s; a tap skips; "reduce motion" shows the Mochi at once. Cracks and shell halves are cut from the egg's own picture, so new eggs need no extra art. Sound: `tools/make_crack_sound.py`.
- Pace after the change, median: Petal Creek 17.3 h nonstop (8 seeds); active player Honey Orchard day 3, Tide Lagoon day 7 (4 seeds).
- 266 tests pass. Seen in the test browser at 390x844; not tried on a phone. Not released.

## 57. Mochi Push fills portrait screens (2026-12-21)
- Owner: the machine fills the width on every upright screen; tablets stay as they were. Shorter screens (up to 0.7 wide to high) get a slim card: one line of text, one row of buttons, the machine's feet behind it (`layCard`, `place` in `src/ui/pusherWindow.ts`). Checked at 390x844, 412x915, 360x640, 412x732, 600x980 and 430x700: 96 to 99% of the width; 768x1024 and 844x390 unchanged. No text touching.
- Card packs: owner's changes to Glitched (two normal eyes, glitch), Forged (both eyes smile), Encrypted (chip eyes, happy mouth) and Glitched Encrypted (glitch) are in `tools/make_card_packs.py`. All 12 approved. Not in the game yet.

## 58. An egg of a rarity keeps its promise (2026-12-21)
- **Bug, also in 1.9.3:** an egg marked with a rarity ("Abyssal or better") rolled like a normal egg when the hatchery level could not hatch that rarity yet (Abyssal: level 15), so it mostly became Common. It hit eggs from the claw, capsules, Mochi Push, the vending machine's Epic gift box (which costs Crystals), combining and visitors.
- Fixed in `incubate` (`src/game/economy.ts`): then the egg is exactly its own rarity, as Winter eggs already did. If all Mochi of that rarity and above are home, it brings one again. Eggs already warming or hatched are not changed.
- Pace after the fix, median: Petal Creek 18.2 h nonstop (8 seeds), active player Honey Orchard 3.1 days, Tide Lagoon 7.3 days (4 seeds). 267 tests pass.

## 59. Mochi Cards: binder, packs and tearing them open (2026-12-21)
- **Owner's choices:** card design C (full picture); holographic from Rare up, with different animations; Glitched Encrypted is a glitched holo now, Glitched later (one switch, `ui/cardHolo.ts`); one card for every Mochi; Angel, Fairy and Elemental packs like the eggs; a pastel blue 9-pocket binder after real ones, with a lit sign like Mochi Push.
- **Cards** (`data/cards.ts`): 4,985, made from the species list. A card id is `biome.species`; new Mochi bring new cards by themselves.
- **Packs** (`game/cards.ts`): kinds 0-14, like the eggs. 3 cards of the pack's biome. Rarity packs hold no family cards; one card is of the pack's rarity or better, the others at most two rarities lower. Family packs hold only their family, any rarity by egg weights. PROVISIONAL numbers.
- **Save version 26:** `cards: { own, fresh, packs, opened }`. The cards are saved when the strip comes off, before the first one shows.
- **Binder** (`ui/cardBook.ts`, on top of `ui/pediaBook.ts`): packs first, then every biome, 9 pockets a sheet, one large card per page on a tap. Button "Mochi Cards" beside Mochi, with a dot while packs wait.
- **Opening** (`ui/packWindow.ts`): swipe along the line from either side, or "Open it for me"; cards slide out and are turned over; "Open another". How well it is torn never changes the cards. Reduced motion has a still version.
- **Mochi Push:** the text bubble with its name is gone (owner).
- **Checked:** 390x844, 360x640, 768x1024, 844x390, turning the screen in the middle, reduced motion, no text overlaps; all tests; release build. Not tried on a real phone.
- **Not done:** players cannot get packs yet. Only the development panel gives them ("One pack of each"). Sources and odds (mini games, adventures, visitors, Mochi Push, claw, capsules) come next.
- **Test button in Mochi Push** (owner, development builds only): "DEV: 3 card packs" drops three packs of a random kind (0-14, all equally likely) on the pile. They ride, fall and go into the binder like other prizes. No normal play brings packs (`PUSHER.odds` has none). The release check now fails if "DEV: " is in a player build.

## 60. Card symbols, Mochi Mart packs, packs as extra prizes, egg homes (2026-12-21)
- **Card symbols** (owner): rarity symbol bottom left, biome symbol bottom right on every card. Legendary, Glitched, Celestial, Encrypted and Glitched Encrypted have a shiny, moving symbol; the others a coloured block with a sign. Biome symbols also sit on the tabs of Mochi Cards and of the Mochipedia; rarity symbols in the contents lists. Art: `tools/make_card_symbols.py` → `world/cards/symbols.png`; code `ui/symbols.ts`.
- **Mochi Mart card packs** (owner's numbers): the Pantry bag lane (`star_bag`) and the second Golden candy lane (`gold_candy_2`) now sell card packs (`card_pack`, `card_pack_2`). One free pack every 12 hours; in each lane 2 packs for coins (6 hours of income each), then 75 Crystals a pack; 8 packs a lane; a new filling every 30 minutes. MY READINGS, to confirm: a filling holds one kind of pack, drawn by the capsule egg chances with 8% family packs; the second lane is always Rare or better; the free pack is one for both lanes together and does not use up a coin pack; Crystals may be paid at any time; lanes refill on every half hour of the game clock. The daily free treat is now drawn from the 5 other lanes.
- **Packs as extra prizes** (`PACK_WINS` in `data/cards.ts`, PROVISIONAL, owner has not set them): nothing was replaced, a pack only comes on top. Visitor village finished 50%; story chapter of a land or the island always; daily wish 35%; new game level 25%; game played again 12% and a fish 6%, those two together at most 2 a day. Pack kind by `PACK_WINS.odds`, 8% family. Simulation (`tests/cards.test.ts`): a busy day about 8 packs (4 villages, 1 wishes, 1.3 games, 2 free Mart), a calm day about 2.6; Legendary or better every 2-7 days.
- **Mochi Push:** "+coins" label at the top right counts up with the wallet and fades (owner); holding Drop drops a coin every 0.12 s (owner; was 0.25). Machine prize odds unchanged; packs in normal play are still to come.
- **Eggs of the adventure lands go home** (owner): Paradise Island → Sprout Meadow, Sugarplum Fair → Petal Creek, Mystical Forest → Honey Orchard, Cloudsong Heights → Tide Lagoon, Snowglobe Valley and Coral Deep → Starlight Grotto (`LandDef.home`). They wait in the bag until that biome is open; the egg window says so. Migration 25 → 26 (not shipped yet) moves land eggs still in the bag. Note for the owner: the lands open in the order Island, Forest, Snowglobe, Sugarplum, Cloudsong, Coral Deep, so this list does not follow that order.
- **Fixed, was in 1.9.2 and 1.9.3:** "Go home" from an adventure land showed an empty blue screen unless the home biome was Tide Lagoon: the land threw away the ground pictures of the sleeping biome map (`dropOtherGround` now keeps the home ground).
- **Checked:** all tests, release build, release check; 390x844, 360x640, 768x1024, 844x390 with no text overlaps. Not tried on a real phone.
- **Asked for next by the owner (2026-12-21):** packs as a real Mochi Push prize (seen every play, won now and then); fish shadow like a real fish that fights when hooked; finished quests get a blue "!" and can be replayed for prizes and maybe eggs; at least 3 more quest and mini game characters per adventure area; after all that wider biomes, then the card display station (owner chooses the spot; Mochi stop to look and show hearts).

## 61. Packs on the Mochi Push pile, the biome symbol on the gem, a fish that fights (2026-12-21)
- **Mochi Push packs** (owner: seen every play, won only now and then): a pack lands after every `PUSHER.packEvery` = 375 dropped coins, the first after 30. PROVISIONAL, the owner picks. Played 24 times each: every 250 coins → on the pile all the time, won in 23 of 24 plays; 375 → on the pile 99% of the time, won in 15 of 24; 500 → 84%, 12 of 24; 750 → 56%, 8 of 24. Nearly every pack that lands is won one or two plays later, so "how often one lands" is "how often one is won". The other prizes and their odds are untouched (own random stream; test compares both).
- **Card symbols** (owner): white border around both symbols on cards (`symbols_card.png`, cells of 20); the biome symbol moved from the bottom right onto the round gem in the top left corner of the frame (`GEM` in `ui/cardArt.ts`). Rarity stays bottom left. Tabs and lists keep the plain symbols.
- **Fishing** (owner): the shadow is a fish seen from above (tapered body, two side fins, forked tail that beats). Hooked, it faces the pier and shakes its head while the player pulls; given line, it turns away and runs to one side and the other, with small splashes. Only for show: the pull bar decides the catch as before. Reduced motion: it only turns.
- **Checked:** all tests, release build, release check; Mochi Push on 390x844, 360x640, 768x1024, 844x390, no text overlaps. Not tried on a real phone.

## 62. Three more people in Palm Village, each with a quest and a game (2026-12-21)
- **Owner:** "need at least 3 more NPCs per adventure area that offer quests and minigames"; three test characters drawn for Palm Village (18 PixelLab generations, logged), owner: "Love the NPCs put them in". The other nine areas still need theirs (27 characters, about 162 generations: ask first).
- **How it is built** (`Area.sides` in `data/lands.ts`, rules in `game/lands.ts` under "the others who live there", saved in `LandState.sides` by the id of the person, optional field, no migration): each has a short story of their own (talk, gather or tend, play their game once, talk) and a game with ten levels that is started by talking to them. An "!" stands over them while their story wants a word or a game; the arrow leads to them only once their story was begun. One line on the card for each story in hand.
- **Postmaster Pelly** (pelican): gather five letters, then "Pelly's mail table": carry each letter to the box with the same sign (heart, dot, star, triangle, square, so nobody needs the colours). **Auntie Papaya** (sloth): water six seedlings, which bloom there for good, then "Auntie Papaya's garden": the can swings on its own, tap to pour over a thirsty pot. **Drummer Kiwi** (gecko): gather five coconuts, then "Kiwi's drum circle": tap the left or right drum while a note is in its ring. Nothing can be lost in any of them.
- **What they give, PROVISIONAL, the owner has not set it** (`LAND.side…`): the story 3 Hearts, coins of 5 minutes of income, 10 friendship, and a card pack at the chance of a daily wish; every new level of their game 1 Heart and coins of 2 minutes like the game of the place; every game won with them 5 friendship, so they are best friends (keepsake, 2 Mochi fruits, their game gets easier) after eight games. Each can give 13 Hearts in all, the three together 39.
- **Left alone on purpose:** the goals of the land eggs (stories, game levels, best friends, wishes) count only the people and the game of the place as before, and the daily wishes are still asked by Chef Mango and Nana Pearl.
- **Nothing moved for players who are already there:** the three stand where no flower, lantern, egg, plant or neighbor of the village had its place (tested: every spot of the story is the same with and without them, and nothing of the story lies behind one of them or under their name). That left few free places in this crowded village: Pelly and Papaya stand at the upper edge, Kiwi on the right. Their own things never lie behind a house or under the trees of the lower edge.
- **The card stays short:** at most 7 lines; little stories that do not fit are counted in the last line ("3 little errands for friends"), so the card does not hide the place on a phone. With nothing else to do, the arrow leads to a new person who has not been talked to yet.
- The letter is a small picture made by hand (`work/raw/lands/it_letter.png`), no generation.
- **Concert, noted for after the wider biomes** (owner, 2026-12-21; `docs/FRIENDS_AND_CARDS_PLAN.md`): stage, band and the singer Snow Baby, night look, fog, lights, glow sticks, rainbow clock, track list. The four concert songs are converted (no cover art, Opus, 17.4 MB → 6.3 MB) and wait in `work/music/concert/`, outside the game's files, so no release ships them before the concert exists. `tools/make_music.py … concert` makes them again.

## 63. Helping again: the blue "!" (2026-12-21)
- **Owner:** "Once adventure quests are complete the ! becomes blue and you can replay the missions to earn prizes and possible eggs again"; "make sure blue ! is only available when island is done"; "the replays are for all islands".
- **When:** once every story of a land is told (all its places; on Paradise Island the Beach, too), a blue "!" stands over each of its people. The three others in Palm Village also need their own little story told. An orange "!" (story, wish of the day) always comes first.
- **What:** talking to them: a word of theirs and what they ask for this time, "I will help!". An errand is what was gathered, tended and played in a chapter that ended with them (their chapters come round and round); for the others their own little story. Things to gather lie somewhere new every time, in the open; what was tended stands where it always stood and wants care again. One errand at a time in a place. One line on the card; the arrow leads the way; the blue "!" comes back when it is time to tell them. Captain Coco: planks, then driftwood and three fish, then the crates, round and round (the pier stays mended).
- **Prizes, PROVISIONAL, the owner has not set them** (`LAND.again…`): coins of 4 minutes of income, 2 friendship, a card pack at the chance of a game played again (12 in 100, two such packs a day at most), and an egg of the land at 8 in 100, one such egg a day at most. No Hearts, because Hearts open the lands. In the egg: one of the land's four Mochi, 70 / 20 / 8 / 2 in 100 from Legendary to Voltaic; the rarer three only once their own egg was earned the usual way. The egg goes home like every egg of a land.
- **Built:** rules in `game/lands.ts` ("helping again") and `game/isle.ts`; saved in `LandState.again / agains` and `IsleState.again / agains / reEggs` (optional fields, no migration, checked when a save is read). Blue mark `world/adventure/bang_blue.png`: the orange one recoloured by hand, no generation. Tests: `tests/again.test.ts` (all six lands, every person, every errand twice round, places reachable and never on what stands for good, eggs over 120 days, the Beach).
- **Not done, by the owner's word (short on usage):** no check on several screen sizes; one look at 390x844 only. The little map marks do not show blue errands (they would never go out).
- **Order from here (owner, 2026-12-21):** tutorials for every feature, then every biome wider (horizontally), then card display and concert at places and in designs the owner chooses, then push the update.

## 64. First-time cards for every feature (2026-12-21)
- **Owner:** "need tutorials for first time players on all features of the game when those features are available", with a tour of the buttons and the collapsed groups; later "whatever you think is best".
- **What:** a small card with one to four short pages, shown once, the first time a feature is met. By themselves at home: welcome, buttons (after the first hatched egg), machines, Adventure Mode, journeys, each as it opens. Before the window it explains: Hatchery, Egg Merchant, buildings, hammer, new land, Map, Mochi, duplicates, goals, bag, food cart, shop, decorations, Mochipedia, Mochi Cards, first pack, visitor, Adventure map, walking, a new place, fishing, the blue "!". The four machines keep the first-use window they already had. The nine short hints of the first minutes stay.
- **Wording is the owner's to change:** all of it is in `data/tips.ts`; numbers come from the game's data. "No more tips" ends them, Settings has "Show all tips again".
- **Older saves:** somebody who has played for a while is told only what is new to them (`beginTips` in `game/tips.ts`). Saved in `goals.tutorial.seen` as `tip_…`, no migration.
- **Checked:** `tests/tips.test.ts`; one walk through the game at 390x844. Not opened in that walk: station, builds, land, twins, first pack, visitor, new place, fishing and blue "!" cards (same code path). No other screen sizes, by the owner's word.

## 65. Large towns: room everywhere, card displays, longer visits (2026-12-21)
- **Owner ("D"):** everything spread out, a concert area of its own in every biome, two card displays per biome from level 25 that show cards chosen from the book.
- **Built:** `data/venues.ts` (sizes, how a layout is spread, concert areas, displays), `data/places.ts` (where everything stands, small or large; always ask there). Large map 5400x3840, small 2160x3840. Roads and paths follow each size (`world/roads.ts`, `mapgen.ts`).
- **Visitors** stay four minutes and are at the meeting place within 40 seconds, however long the road; the Egg Merchant's walk home follows the same rule.
- **Decorations:** two places per land in a small town, 10 to 18 in a large one (owner: "up to 18", fewer is fine so there is lots of room).
- **Card book:** "New cards" leafs through every new card by itself; a tap stops it.
- **PROVISIONAL:** three cards per display; building a display is free.

## 66. Expanding a town (2026-12-21)
- **Owner:** every biome starts small; from biome level 25 it can be expanded for 1.5 days of coin earnings or 1,000 Crystals. A sign top left on the map, a button in the strip under the coins line ("no button on right if there is a button at the top"). The button glows, shakes slightly after 19 to 29 seconds, bounces after 19 to 29 more, and so on. Its window shows the town now, an arrow, the larger town with the concert stage, and both prices.
- **Built:** `game/town.ts` (rules; saved as `BiomeState.wide`, no migration needed), `ui/townWindow.ts` (button and window), `world/townSign.ts`. Coin price = what all Mochi earn now in 36 hours. Crystals ask once more before they are spent. The number of homes does not change.
- **Pictures** in `world/town/` are photographs of the real maps; take them again when a layout changes. The stage drawing (`drawStage`) is a stand-in until the owner has chosen the design.
- **Fixed on the way:** a book left open while the biome changes would draw freed pictures and stop the screen; windows now close behind the clouds (`restartWorld`).
- **Checked:** `tests/town.test.ts`, layout, roads and decorations for both sizes; the whole upgrade played at 390x844. No other screen sizes, by the owner's word.
- **Next:** concert areas and stage design (owner chooses), then the concert, then 1.9.4 with guide and news PDF.

## 67. Any-time music (2026-12-21)
- **Owner:** ten files that "can play on any biome any time of day except concert"; shuffled, another random song every time a level loads.
- **Built:** eight new songs (Opus 48 kbps, cover art removed, 11.5 MB together). "Mochi (5)" was the same file as "Mochi (4)"; "Mochi (6)" was `mochi_night_1`, already in the game at night, now any time. `nextTrack` in `data/music.ts`: no song twice until all that fit were heard. A biome's own song still plays only there, but no longer always first.
- **Concert:** it must silence `core/music.ts` while it runs.

## 68. Storybook card display, upgrade cutscene, painted concert stages (2026-12-21)
- **Owner:** card display "C story book make sure the map display looks the same and the lanterns glow at night time", "display 8 of their favorite cards"; stages picked from the sheet: Sprout Meadow Flower Bandstand, Petal Creek Lily Pad Stage, Honey Orchard Honey Hive Stage, Tide Lagoon Seashell Stage, Starlight Grotto Crescent Moon Stage, "FOG, Bigger speakers, laser show, lights show ... very very premium"; expanding a town: clouds cover it, "Upgrading Sprout meadow", hammer and saw sounds, then the larger town is revealed; during the concert all Mochi gather around the stage, dance, hearts above their heads (not built yet).
- **Card display:** the storybook picture (9 frames: ribbon sways, candles flicker) is used on the map and in its window (`ui/displayStand.ts`: `BOOK`, `bookSprite`, `slotAt`, `miniCard`). Eight frames (`DISPLAY.slots` 8); a display saved with three frames is filled up to eight by `shelfOf` (no migration; `showsFine` accepts 1 to 8). At night the candles and two halos lie above the night shade (`DisplayView.shine`, `lamps`), like the machines. Pictures in `world/cards/display_book*.png`.
- **Upgrade cutscene:** `CloudScene.cover(title, lead)`; `expandTown` covers with "Upgrading", plays hammer, saw, hammer (`world/town/hammer.ogg`, `saw.ogg`, loaded with the pop-up's pictures) and holds the clouds 4.6 s (`BUILD_MS`) before the reveal.
- **Stages:** five painted pictures (`world/stage/<biome>.png`, raw in `work/raw/concert_stage`), with line-array speaker towers, a truss with moving lights and fog machines painted in, lights off. `world/stage.ts` `StageView` stands at the back of the concert area (feet 80 px above its lower edge, scale `WORLD_SCALE`), Mochi walk around it. The Expand pop-up shows the biome's stage and names it; the five large-town photos were retaken. The drawn stand-in is gone.
- **Still to build:** the concert itself. Fog, lasers and moving coloured lights are to be animated on top of the stage in the game; lights sit on the truss of each picture, fog machines at the front corners of each deck.
- **PixelLab:** 137 generations (8 animation, 125 stages, 4 sounds), logged.
- **Checked:** all tests and the release build; played at 390x844: display by day and night, window, choosing a card, the upgrade with its sounds (hammer 0.8 s, saw 2.3 s, hammer 3.8 s after the clouds start), pop-up, all five stages on their maps. Audits 0 hits, no errors.

## 69. The concert (2026-12-21)
- **Owner:** band and instruments on stage, band walks in and takes the stage, guitar cable into the amplifier, mic check, every instrument tested a few times, game music dims before these sounds, then the track list; simulated night; rainbow clock that still tells the time; pauses between songs with other keyboard and DJ sounds and no mic tap; "Think KPOP meets Mochi Hollow"; all Mochi on the map gather, dance, hearts above their heads (income unchanged); a Mochi that hatches mid-concert walks to the stage; tap a Mochi for hearts; 15+ taps during the last applause = encore "New game +" (the owner still chooses between `new_game_plus` and `new_game_remix` by listening: Dev tools has a button for each); lights are soft beams of warm amber light that reach past the edge of the map, volumetric lights, lasers and fog; concerts only in expanded towns; the button at the top is unnecessary: kept, switched off (`CONCERT_PLAN.stageButton`).
- **Band (owner: "love them all"):** Snow Baby sings, fox guitar, red panda drums, cat keys, black cat DJ. Four outfits each, another one at every concert (`outfitOf`); Snow Baby has 11: four idol outfits and a dress for each of the seven highest rarities (Encrypted purple behind black, Forged hot pink, Abyssal bow fixed, all on the owner's word; the Glitched dress flickers like a Glitched Mochi). Pictures: `world/concert/band_<role>_<outfit>.png`, nine 128 px pictures (0 standing, 1-8 playing), packed by `tools/concert_art.py` from `work/raw/concert_band/frames/`. Snow Baby (owner, after watching a test: "she twitches a lot", mouth and eyes "only on vocals", "she can still make her arm go up and down with the beat", then "you can even add double that amount of animations for her"): her drawn pictures tie arm, eyes and mouth together, so `tools/concert_singer_faces.py` lays a face with open eyes and the mouth closed, half open or wide open over every body picture (lined up by the cheeks) and writes 135 pictures per outfit as lossless WebP: five moves (arm with the microphone down and up, dance, stage walk, twirl, jump) x three mouths x nine bodies (`SINGER`). During a song she walks the stage (`ROAM`: eight beats a line; left, right, the front edge, back to her spot; owner: "She could walk the stage and dance and look so free like a real K pop star") and glides home when it ends. The mouth follows `sing`, rests when nobody sings, and opens per syllable (the lyrics are Japanese: a third-of-a-second window, one mouth step per 50 ms). The drummer moves two pictures on with every drum hit (`hits`) and dips on the kick. The keys and the guitar (owner: both "tweaking out") got a round of eight calmer pictures each (`ROUND`, pictures 9-16 of their strips): the keys go round every two beats, the guitar is strummed once a beat and rests ("he can strum less frequent and follow rythm of song"). The crowd (`place`) stands in bows around the stage: it waits further back, in front only, while the band arrives and lines up, and pushes close around the front and the sides when the first song starts (owner: "push the crowd closer once the song starts and they can be around the stage"); the words "Concert Stage" stay free.
- **Concerts in Settings (owner, 2026-12-21):** "Player can disable concerts happening in the setting menu can toggle off or if its on can set : every 2 hours, 4 hours, or only every 2 hours at night time." Settings has `Concerts: on/off` and, when on, Every 2 hours / Every 4 hours / Every 2 hours, at night only (`concerts`, `concertEvery` in `core/settings.ts`; `CONCERT_EVERY`, `CONCERT_PLAN.every`). These fixed gaps replace the random 1.5 to 3.4 hours. `game/concert.ts`: `concertDue(s, biome, wish, hour)` is false when off and, for night only, outside 20 to 6 o'clock (a due concert waits for the night); `retime` brings the next concert nearer when a shorter gap is chosen. Usual setting (mine, provisional): on, every 2 hours.
- **Concert poster (owner, 2026-12-21):** a tap on the stage opens it (`{ kind: 'poster' }` in `ui/goalPanels.ts`; the Mochi in front of the stage are tapped first): the band name "Mochi Hollow J-pop Kraze" on top (`BAND_NAME`), a picture and the name of every member in the outfits of the coming concert (`MEMBERS`; Snow Baby is the owner's name, Ember, Chestnut, Custard and DJ Midnight are provisional), the time until the next concert counting down (`concertWait`; "Concerts are switched off." when off; with night only it counts to the evening), and a button "Concert settings" that opens Settings.
- **Crowd in front only, no walking under speakers (owner's drawing, 2026-12-21):** "Blue is are of crowd, red is not. Box around speaker is area mochi dont walk because they walk under the speaker and it looks aweful" and "add no walking zone all together for speakers on all biomes". The crowd stands in rows in front of the stage that widen towards the back (`CROWD` in `world/concertShow.ts`); nothing beside the stage. The whole ground of the stage picture plus `STAGE.keep` is blocked in the walking grid for every biome at all times (`nav.blockRect` in `WorldScene`, from the picture's own size), replacing the earlier ellipses that left the bottom strip under the speakers open.
- **Voice and drums from the real tracks (owner said "Yes, download them", 2026-12-21):** `tools/concert_stems.py <ffmpeg> <packages folder>` takes the five songs apart with Demucs 4 (htdemucs; torch and demucs installed in the session scratchpad, model from dl.fbaipublicfiles.com; none of it in the repository or the game) into `work/music/concert_stems/<song>_{vocals,drums,bass,other}.ogg` (ignored by Git, 27 MB). `tools/concert_song_data.py` then writes `songs.json` with `from: 'stems'` for all five. Against the old estimate: 4 to 49 seconds a song where the mouth moved with nobody singing, and 18 to 48 seconds of singing it missed; a quarter to nearly half fewer drum hits (other instruments had counted as drums). Not checked by ear: `dev/voices.html` (test game only, page `voices.html`) plays voice only, drums only and the whole song for the owner.
- **Fox guitarist's eyes (owner, 2026-12-21):** "why is foxes eye always closed. fine to wink sometimes but this doesnt look so good for him to look like this all the time". Outfits 0 and 2 were drawn with shut or winking eyes on the picture he rests on and in the calm round. `tools/concert_fox_eyes.py` (run after `concert_art.py`; a second run changes nothing) puts his own open eye from outfit 1 over every shut eye in pictures 0 and 9 to 16 of all four outfits. No PixelLab spend. Then the owner: "let the fox wink sometimes but not every time strum or every motion that way its not a static wink": the tool also appends a winking copy of pictures 0 and 9 to 16 (pictures 17 to 25, strip now 26 pictures), and `winking(t, song)` with `WINK` in `data/concert.ts` lets him wink for about half a second in roughly every second 7-second stretch of a song, at a moment that differs each time and per song.
- **Crowd right up to the stage, in front of it (owner's second drawing, 2026-12-21):** "let the mochis go up to the stage like the lines I drew. Let the mochis draw over the stage and not behind it. Only during concerts." `CROWD` now starts 34 px below the stage's foot between the two speakers and widens by 0.8 per step back; the patch kept free for the words "Concert Stage" is gone during concerts (the owner's lines enclose the words; outside concerts nothing covers them, as before). `StageView.front(true)` lowers the stage's depth while a show runs. That alone did not help: during a show a lit copy of the stage (`lit`, depth `LIT - 4`) lies above the night and so above every Mochi. `ConcertShow.order()` lifts whoever stands within `CROWD.over` of the stage's foot above that copy (owner: "in your image Mochi are under the stage. I need the Mochi to be drawn over it and not under it please"); first row at 24 px, `STAGE.keep.front` 0. The band gets the same on its way in and out ("make sure band is drawn over the concert stage and not under it when they leave").
- **Card display fills the screen (owner, 2026-12-21):** "trading card display can fill screen as much as possible to show the cards when you click on it", "Its full like the MOCHI PUSH game" (with a picture). `ui/displayWindow.ts` `fillDisplay(…, w, h)`: the window covers the screen; upright the storybook's pages span the whole width (cards about 1.6 times as large as before) with the stand below; sideways the pages fill the height at the left and the words and buttons stand beside them; what of the picture reaches beyond the window is cut off (`setCrop`). Turning the phone opens it anew in the other shape (`displayOpen` in `HudScene.fitModal`). Also "widen the not allowed zone of speakers so that nothing from Mochis clip on it": `STAGE.keep` = side 84, front 12, back 24 around the picture, always.
- **Snow Baby mixes her moves freely (owner, 2026-12-21):** "Let her freely use all of her animations to be more life like", "just want a mix of her different animations so she can do a variaty of poses and dances and animations on stage in same clothes". The fixed 64-beat `ROAM` is replaced by `roamPlan(seed, beats, sung)` in `data/concert.ts`: its own order for every song of every concert, eight `SPOTS`, walks of 2 or 4 beats, arm/dance in rounds of two beats, one-beat twirls and jumps in pairs (so every move still ends in the pose the next begins with), twirls and jumps mostly where the voice rests (from the separated voice track). A jump now lifts her off the floor, steps and dance beats bob a little, she leans into a walk. Same outfit through a concert, as before. No new drawings.
- **DJ cat (owner, 2026-12-21):** "dj in back need mnore fluid animation and not always winking too so flush all of his stuff out to be more fluid". 8 generations: a calm round of 8 pictures per outfit (`dj_<outfit>_r1..8`, played like the keys' round every two beats). `tools/concert_dj_eyes.py` then gives every picture of the round and the resting picture the same open eyes (one outfit was drawn winking from the start: its open eye is mirrored). Order of tools after new band art: `concert_art.py`, `concert_fox_eyes.py`, `concert_dj_eyes.py`. PixelLab total for the concert: 375 generations. No microphone stand on stage: she holds her own.
- **Order of the evening:** `data/concert.ts` `concertScript()`: announce (music to 30 %, night falls, everybody is called) → arrive (by the road nearest the stage, into a row in front of it) → greet (the owner: they wave at everyone for 2 s; the crowd cheers) → setup (they jump up on the stage one after the other, music silent, instruments pop up) → check (guitar cable, mic tap, piano, guitar, drums, DJ scratch, DJ beat, each once: the owner watched a test and said once is enough; 0.25 s of quiet between two instruments, `CONCERT_PLAN.checkGap`, counted from the last audible moment of each clip, `SFX_SEC`; then cheer and drumstick count-in; about 34 s) → four songs in the owner's order, between them cheer + one of `keys_a/b/c` + one of `dj_a/b/c` (shuffled, never repeated, no mic tap) + count-in → last applause (11 s: the encore window) → wave → leave (slowly, waving) → sky, music and Mochi return. Seconds marked PROVISIONAL there.
- **When:** `game/concert.ts`: optional save field `concert: { next, played }` (no migration; `concertFine` in `validate`), first planned when a town is expanded, every 1.5 to 3.4 h of the game clock; `concertDue` is false in a town that is not wide. `WorldScene.startConcert()` returns false without a stage. A concert that is due begins 20 s after the town is on screen. Leaving the town ends it at once (`ConcertShow.destroy`).
- **The show:** `world/concertShow.ts`. `RIG` holds, per stage picture, the row of lamps, the floor and the tops of the speaker towers (measured from the pictures). Beams: three additive pictures each (soft body, flickering rays of dust, core) 6,400 px long, plus a pool of light on the ground; fog clouds that light up where a beam passes (`fogLit`); lasers with halo, a glowing sheet between the lines and glitter; everything is driven by `world/concert/songs.json` (made by `tools/concert_song_data.py` from the mixes, 20 signs a second: `bass`, `sing` = when somebody sings and how wide, `hits` = kick and snare, plus tempo; each song says in `from` whether that was heard in separated tracks, `stems`, or estimated from the mix, `estimate`: all five are estimates until the owner approves the download of a separation model or gives voice-only exports; the tool then reads `work/music/concert_stems/<song>_vocals.wav` and `_drums.wav`). Songs are played by `Music.song()` (as loud as the music setting; when sound cannot play, the show runs on the frame clock); `Music.show(level)` dims and silences the game's own music and starts a fresh song afterwards.
- **Crowd:** `MochiAgent.call(p)` (nothing of the economy looks at where a Mochi stands); rows of 7, 9, 11... below the words "Concert Stage"; dancing to the beat, glow sticks, hearts and notes; `ConcertShow.join` for Mochi that appear later.
- **Sounds:** made with PixelLab (owner-owned), not downloaded: 15 clips in `world/concert/sfx_*.ogg`. The soundcheck order follows how real crews do it (drums, then instruments, vocals).
- **Dev tools (test game only):** "Test concert on each stage" (goes there, expands that town in the test save if needed, adds test Mochi when fewer than 12 live there), "Start a concert", "Next part", and three buttons to listen to the encore candidates.
- **Release:** `tools/stage.ts` ships `world/concert/` and the four songs (`SONGS`, not in the usual shuffle); size limit 110 → 120 MB (`tests/stage.test.ts`).
- **PixelLab:** 367 generations (seven log lines in `pixellab_jobs.jsonl`; 22 for Snow Baby's dance, then 82: her walk, twirl and jump in 11 outfits, and a calm round for the keys and the guitar in 4 outfits each). PixelLab runs 20 jobs at once at most: send batches of 16 or fewer.
- **Tests:** `tests/concert.test.ts` (7). Played at 390x844 on Sprout Meadow from the news to the band leaving, with the encore; a song photographed on all five stages (`design/concert_five_stages_test.png`).
- **Encore: New Game+ (`new_game_plus`), chosen by the owner after listening (2026-12-21).**
- **Open for the owner:** watching a whole concert on each stage and deciding changes; all seconds in `CONCERT_PLAN`; the stage piano stands beside a cat that plays a keytar.

## 70. Release 1.9.4 (2026-12-21)
- Owner: "good now push the latest update", "sign and push now", then "skip the game guide for now. we can update it later. need to push the update to github and sign and release now".
- Version 1.9.4 in `package.json`; notes in `docs/TEST_RELEASE.md`; tag `v1.9.4` makes GitHub build the tester APK and the unsigned Google Play bundle. The owner signs the bundle with `tools/sign-for-google-play.cmd`.
- In it, all unreleased work of sections 56 to 69: cards and packs, Mart packs, tutorials, blue "!" replays, Palm Village's three characters, egg homes, larger towns, card displays (full screen), concert stages, the concert with its setting and poster, any-time music, and the fixes for the egg promise and "Go home".
- **Owed:** the game guide and the "what's new" PDF were not remade for 1.9.4. Sixteen pictures for it are already in `docs/guide_pictures` (cards_book, cards_page, card_pack, card_display, card_stand, town_expand, town_cloud, town_large, concert_stage, concert, concert_lights, concert_poster, concert_settings, tip, replay, replay_gift); the texts still have to be added to `tools/game_guide/chapters.py` with `added='1.9.4'`, and `news()` in `make.py` is still written for 1.9.2.
- Checked before the tag: types, all tests, release build and release check passed on the same code (commit 521282d8); only the version number and notes changed after that. Not checked: a phone.
- **1.9.5, the same day:** Google Play refused the 1.9.4 bundle; the owner: "It says the version needs to be higher. go next version number, push, and sign again". Nothing in the game changed: version 1.9.5 in `package.json`, tag `v1.9.5`. The number Google Play compares is the build number of the GitHub run (`testCode` in `android/app/build.gradle`): 1.9.3 was 25, 1.9.4 was 26. Renaming a bundle file does not change the number inside it.
- **Guide remade for 1.9.5 (2026-12-21, owner: "update the game guide"):** seven new chapters with `added='1.9.4'` in `tools/game_guide/chapters.py` (Mochi Cards, Larger towns, Card displays, Concerts, Concert poster and settings, First-time tips, Helping again), their numbers from `data.ts` (`town`, `display`, `cards`, `concert`, `tips`, land `home`), any-time songs in the music tables, and `chapters.NEWS` with a general `news()` for the "what's new" PDF. Made: 144 pages, and `Mochi Hollow What's New 1.9.5.pdf` (8 pages). The owed note above is settled. The installed LibreOffice would not start; `SOFFICE` pointed at another copy. Checked by reading the text of the pages, not by looking at them. The new pictures came from test runs at half the size of the older guide pictures; retake them with `pictures.mjs` when there is time.

## 71. Family eggs missing from releases (2026-12-21)
- Owner's report: the Angel egg shows a black square with a green line in the egg chooser.
- Cause: `tools/stage.ts` did not copy `eggs/family/*_8x4_128px.png` into release builds, so 1.9.4 and 1.9.5 ship without the Angel, Fairy and Elemental egg pictures (development builds had them).
- Fix: `stage.ts` now ships the three sheets; new test in `tests/stage.test.ts`. Types, tests, build and release check pass.
- Released as 1.9.6 (tag `v1.9.6`) on the owner's word.

## 72. Bag: one scrolling list (2026-12-22)
- Owner: everything without a place to live belongs in the bag, eggs first; no tabs ("too many tab menus"), one scrolling list with a heading per kind; the bag symbol top left, the title "Bag" top middle.
- The bag (`ui/kitchenPanels.ts`) is one list: Eggs, Card packs, Ingredients, Food, Hatching fruit. A heading shows the amount, or "none".
- Eggs: every unhatched egg of every biome in piles; eggs of another biome say where they belong. Tapping goes to the hatchery. Piles come from `ui/eggPiles.ts`, shared with the egg chooser of the hatchery.
- Card packs: unopened packs in piles; tapping opens the Mochi Cards book at the packs.
- Scrolling (`HudScene.renderSheet`, `sheetScrolling`): only for the bag. The window keeps its size and the list moves row by row (finger drag or mouse wheel), with a bar at the right edge. No clipping is used, so nothing is ever cut in half. Rows left out call `drop` to remove text made ahead of time.
- Not in a release yet. The game guide is not remade for this yet.

## 73. Far awards and the Star Egg card (2026-12-22)
- Owner: goals must reach about ten times further, to the end of the game and past it. Crystals must not grow with them: they get fewer, stop, and the awards then pay card packs, eggs and Mochi fruit. Awards can give things found nowhere else: cards, Mochi and decorations.
- `data/goals.ts`: 35 new awards (67 in all) on the old ladders plus a new one for cards collected; new prize fields `pack`, `egg`, `fruit`, `card`. All steps and prizes are PROVISIONAL.
- "Hatch 2,000 eggs" gives the card The Star Egg (`PRIZE_CARDS` in `data/cards.ts`): Glitched Encrypted, a star in place of the biome symbol, and the Glitched Encrypted egg that wiggles, cracks and rests in a loop but never hatches (`prizeEgg` in `ui/cardArt.ts`, drawn in code: no PixelLab). It has its own last chapter "Star" in the card book. Owner, same day: prize cards count to the collection, so the total is 4,986 and every card added raises it.
- Not built: Mochi and decorations found only in awards. They need new drawings (PixelLab): ask the owner with a list and the cost first.
- Decoration spots (asked by the owner): small town 8 per biome; large town 50 / 51 / 48 / 48 / 54 (Sprout Meadow, Petal Creek, Honey Orchard, Tide Lagoon, Starlight Grotto), so 42 / 43 / 40 / 40 / 46 new ones.
- Eggs (owner, same day): every one of the 35 new awards gives an egg. The 15 furthest give a Glitched Encrypted egg; the 20 before them climb from Legendary (Legendary, Forged, Voltaic, Abyssal along a ladder). Which 15 count as furthest is my choice: the top step of all ten ladders and the second-highest of the five longest.

## 74. Star eggs, star Mochi and award decorations (2026-12-22, not released)
- Owner: Mochi, cards and decorations that come only from awards; "the reward Mochis will come in special star eggs that only come from rewards and special events"; "Yes, finish the set".
- **Five star Mochi** (`src/data/species_stars.json`, `STAR_SPECIES`, numbers from 390000 in `roster.ts`: order is save data, append only): Trophybun, Medalotter, Champcub, Crownwhale, Cometfox. Celestial (provisional). The n-th hatches in the n-th biome (`starHome`). They count as land Mochi (`isLand`) and stand in the Adventure chapter of the Mochipedia under "Star Mochi".
- **Star egg**: an egg with `prize: starIndex(k)`; picture `world/lands/egg_star.png`. Given by `claimAward` for `Prize.star`, together with the Mochi's own card (`starCard`, six Star cards now, 4,991 cards in all). Awards: species_1800, jobs_1000000, upgrades_3000, earned_1e30, cards_2500 (provisional).
- **Five award decorations** (`AWARD_DECOR`, pictures `world/awards/`, pixel drawings at 256 px standing on line 232 like the painted props): Champion Trophy (level_40), Golden Bunny (pets_250), Star Lamp (gifts_70), Star Fountain (decor_30), Winner's Podium (hatch_1000), all provisional. Nothing new is saved: a claimed award owns its decoration, free in every biome (`packDecor`).
- Art: `tools/make_award_art.py` from `work/raw/awards`. `tools/stage.ts` ships `world/awards`. PixelLab: 40 generations (3 sheets of 4, 2 movement clips); a lavender owl with a medal is drawn and unused.
- Not done: no special event gives star eggs yet; the guide is not remade; the Star card page heading says Glitched Encrypted for every Star card.
- **Sixth star Mochi, Starhoot** (the lavender owl; owner, 2026-12-22: "comes from completing the entire adventure mode"): award `adventure_all`, new metric `stories` (finished stories of the nine areas plus the beach, 10 in all). Name provisional. 4,992 cards.
- **Ten area star Mochi** (owner, 2026-12-22: "approve all 10"): `AREA_STARS` in `data/goals.ts`, places 6 to 15 of `STAR_SPECIES`: Sandyseal (Beach), Leimonkey (Palm Village), Pearlturtle (Lagoon), Junglebeak (Jungle), Spabara (Volcano Hot Spring), Mosscoon (Mystical Forest), Scarfguin (Snowglobe Valley), Flossheep (Sugarplum Fair), Nimbusdrake (Cloudsong Heights), Crownopus (Coral Deep). Names, Celestial rarity and home biomes (`starHome`, n-th Mochi in the n-th biome, round and round) are provisional. Each comes in a star egg from the award `story_<area>` (metric `story_<area>`: the area's story is told to the end), so players who finished an area before this update get it too. 5,002 cards. Spares drawn and unused: pearlhorse, skyswallow.
- PixelLab for all award prizes: 92 generations.
- **Star eggs are a surprise** (owner, 2026-12-22): the bag shows one pile "Star egg" ("Special egg from a reward or special event") without the Mochi, an award only says "a Star egg", and the Mochi's Star card comes when it hatches (`claim` in `economy.ts`), not with the award. The ids still tie each award to its Mochi.
- **Gift window for goals and awards** (owner, 2026-12-22): claiming a goal, the daily gift or an award opens "Gifts for you!" over the Goals window, which stays open; one row per gift, "Lovely!" closes it (`goalGift` in `HudScene.ts`, `Kit.gift`). Packs, cards and Crystals show a round sign instead of a picture.

## 75. Glitched holo for Glitched cards (2026-12-22, not released)
- Glitched cards (tier 5) now have the same glitched light as Glitched Encrypted, and their Mochi slips apart too: `KIND[5] = 'glitch'` and `glitchy()` in `ui/cardHolo.ts`. The plain `mosaic` light is kept but unused. The two rarities shine alike now; only frame, symbol and colour differ. Not yet seen in the game by anyone.

## 76. Friends, step 1: friend codes (2026-12-22, not released, server not online)
- Owner: friends tab and friend code first, then coin gifts ("their own personal coin bag that can be based on their income"), trading, viewing friends' biomes; cloud saves so the progress follows the Google account (steps for the owner in `docs/ANDROID.md`, still waiting for the Play Games project number).
- **Server choice is mine, provisional** (the owner did not pick): a Cloudflare Worker with a D1 database, `server/` (worker.ts, schema.sql, wrangler.toml, README.md with the owner's deploy steps). Not deployed; `worker.ts` has never run against a real D1.
- **Rules** `src/game/friendsCore.ts` (shared by worker, tests and `tools/friends_dev_server.ts`): a player is a random id plus a secret key (only its hash is kept) and an 8-letter code (no I, O, 0, 1). Adding by code makes both friends at once. 50 friends at most. The server keeps no names; nicknames for friends stay in the player's save.
- **Game:** `s.social` (optional, no migration needed), `src/core/friendsApi.ts`, Menu > Friends (`friends` sheet in `HudScene.ts`): my code, Copy, Add a friend, list with last seen, Name them, Remove, 4 per page. Hidden unless the build has `VITE_FRIENDS_URL`. Typing a code and a nickname uses the system's plain input box (`window.prompt`), and Remove a plain yes/no box: provisional, the owner has not seen the page.
- **Owner's decisions while watching (2026-12-22):** the Friends button lives at the top left, left of the clock (not in the Menu). Beside it a slot shows a letter while a friend request, a coin bag gift or a trade request waits: trade requests and delivered gifts glow and hop often; a coin bag only now and then, like the Shop (`ui/friendMail.ts`, levels `often` and `calm`). Each friend shows a lit green dot and "Online", or an empty ring and "Last active within N hours".
- **So adding is now a request** (mine, to give the letter something true to show; the owner spoke of "friend request"): `add` asks, the other answers `accept` or `decline`; two who ask each other are friends at once; a request can be taken back; 20 may wait per player (`REQUEST_MAX`). A friend request counts as `often` (my choice).
- **Online** means the friend's game asked the server within 7 minutes; an open game asks every 3 minutes (`CHECK_MS`, `ONLINE_MS`), but only for a player who has opened Friends once and so has a code. The reply carries the server's clock, so a wrong device clock does not matter. Each ask is one small request: at 3 minutes that is 20 an hour per playing friend-user, to weigh against the server's free allowance before release.
- The page is one scrolling list (same scrolling as the bag); a tap on a friend opens their card (nickname, remove with a second "Yes, remove"). Typing uses `ui/askText.ts`, a small HTML window in the game's colours, because only a real text field opens a phone's keyboard.
- Seen in the test copy with `tools/friends_dev_server.ts`: code given, request sent and accepted, letter shown, list with dots. Not tried: on a phone, with the real server.
- **Owner, 2026-12-22: Friends stays out of every testing release until the owner says "add in friends feature".** It is only for the owner's own test game on this PC. That is how it is built: no `VITE_FRIENDS_URL` in a build means no Friends button, no letter, no contact with any server; the GitHub release build sets no such variable and must not until the owner says so.
- Still to do: the owner's approval of the look; putting the server online; request limits; privacy policy and Data safety form; then gifts, trades, visits.

## 77. Friends, step 2: coin bags (2026-12-22, not released) and FRIENDS PARKED
- **Owner, 2026-12-22: stop work on the friends features; not needed for at least two weeks.** Everything below is saved and switched off in releases (section 76). Pick up again only when the owner asks. Next would have been: trading, visiting a friend's biome, the server online.
- Owner's idea: "their own personal coin bag that can be based on their income". Built so: a friend sends only "a bag"; the coins are worked out on the receiver's device from the receiver's own income (`game/friendGifts.ts`), paid once through the ledger (`friendbag:<code>:<time sent>`). The server never handles coins.
- **Provisional numbers, the owner has not approved them:** one bag = 10 minutes of the receiver's income (floor 40 coins), like a daily goal; one bag to each friend every 20 hours; a bag waits 7 days; at most 10 opened in any 24 hours (so at most 100 minutes of income a day from friends).
- Server: paths `bag` (one friend, or everyone who can get one) and `open`; table `bags`. Page: "Open <name>'s coin bag" rows at the top with the coin symbol, "Send a coin bag to every friend", and on a friend's card "Send a coin bag" / "Coin bag sent · next in N h". Opening shows the gift window. The letter beside the Friends button glows calmly while a bag waits.
- Seen in the test copy with the local test server: bags listed, opened (+40 coins on a new save, gift window shown), sent to all. Not tried: on a phone, with the real server, the day limit on screen.

## 78. Three more people in eight adventure areas (2026-12-22, not released)
- Owner, 2026-12-21: "need at least 3 more NPCs per adventure area that offer quests and minigames". Palm Village had its three (section 62). Now the Lagoon, Jungle, Volcano Hot Spring, Mystical Forest, Snowglobe Valley, Sugarplum Fair, Cloudsong Heights and Coral Deep have three each: 24 people, `sides` of each area in `game/src/data/lands.ts`, written short with `SIDE(...)`.
- Who: Lagoon Lily, Dabble, Mellow; Jungle Lulu, Mama Tapi, Zippy; Volcano Miso, Pon, Lotta; Forest Mr. Dawdle, Tock, Hazel; Snowglobe Yuzu, Juniper, Biscuit; Sugarplum Bubblepig, Churro, Sprinkle; Cloudsong Zephyr, Drizzle, Tambo; Coral Deep Nari, Clink, Octavo. **Owner, 2026-12-22: "GumDrop can be named BubblePig"**: id `bubblepig`, shown as "Bubblepig" (never released under the old name, so no save holds it).
- Each has a little story of four steps (a word, gathering or tending, one round of their game, a word) and then their game for good, with the twelve games that already existed. Nothing new in the save: `LandState.sides` by the person's id, as for Palm Village.
- Art: 27 drawings with `create_image_pro_flash` 128 px, style image Chef Mango, 6 generations each = 162 (logged in `pixellab_jobs.jsonl`; the log still says "gumdrop" for that job). `tools/make_land_art.py` moves a drawing that floats down to the row of the feet (Hazel, Drizzle).
- **Provisional, the owner has not approved:** every one of them pays the `LAND.side...` numbers of Palm Village. 24 people more means about 312 more Island Hearts to earn, so the lands open sooner than before.
- Seen in the test copy (2026-12-22): all 24 stand where nothing else stands, their talk windows and all 24 game windows open with the right name, the overlap audit found nothing, no errors. Not tried: on a phone; playing every story to its end by hand.

## 79. The Beach gets its three people too (2026-12-22, not released)
- Chip the seagull ("Chip's snack shack", serving), Pinch the crab ("Pinch's tide pool", bubble pop) and Koa the koala ("Koa's beach towels", pairs). With them all ten places have three people beside the story.
- The Beach is a scene of its own (`IsleScene`, `IsleHud`, `game/isle.ts`), so they are written as the `sides` of `BEACH_AREA` in `data/lands.ts`: an area that is in no list and on no map, only there so that the rules of the other places (`game/lands.ts`: `sideStep`, `sidePick`, `sideWon`, helping again...) work for them unchanged. Saved under `lands.beach.sides`; `landsOk` checks it. No new save version: an older game simply has no `lands.beach`.
- What they ask for lies at fixed places (`LandStep.at`), because the Beach is not laid out by the rules of the areas. A test holds: all of it can be walked to with the pier broken or whole, at least 80 from anything of Captain Coco's story, and neither the three nor their names nor their things stand behind the crown of a palm (the first places did: Pinch's name was covered, seen in the test copy and moved).
- `IsleScene`: the three are drawn like the people of the areas, with their own "!" (blue when they would ask again), nobody walks through them (`beachNav`), their things are picked up by walking to them, also while Captain Coco's driftwood wants holding. `IsleHud`: the talk window takes a person, their game opens from it, the card lists their errands after Captain Coco's (never more than seven lines). The gift window of the areas moved up to `WalkHud.landGift` so that both screens show the same one.
- **Provisional, the owner has not approved:** the same `LAND.side...` numbers as everybody else (39 more Hearts on the Beach).
- Seen in the test copy: all three with their talk, the errand on the card, all 15 things on the sand, the three games; overlap audit empty, no errors. Not tried: on a phone; played by hand to the end.

## 80. Star cards say where they came from (2026-12-22, not released)
- Owner, 2026-12-22: on a Star card "Found in" reads "Unknown" until the player has the card; then "From ____ reward", naming the award it came from (`cardAward` in `data/cards.ts`, shown by `ui/cardBook.ts`). Before, a star Mochi's card wrongly said "rarity packs".

## 81. New Mochi drawn and Decoration shop art (2026-12-22): raw only, nothing in the game

- **400 new Mochi drawn by five helpers**, 80 per biome (60 for the rarity eggs, 5 per rarity; 20 Winter), each with a still and 7 movement frames: `work/raw/roster/more2/<biome>/` (`list.json` has name, rarity, Winter flag and the frames to skip). 1,888 generations, logged per biome in `pixellab_jobs.jsonl`.
- Checked: every list has 5 per rarity and the right Winter spread, every still and all 7 frames exist at 128 px, no name clashes with the roster. Four names were used in two biomes; the second one was renamed (Petal Creek Smeltsnail to Ingotsnail and Yuzucapy to Mikancapy; Starlight Grotto Staticrow to Noisecrow and Cryptopus to Lockopus; the old name is kept as `was`).
- Owner's review file: `game-guide/New Mochi Review 2026-12-22.pdf` (beside the repo, 16 pages by biome, red frames on the ones to look at: near-twins across biomes, Vampsquid, Coilkrait, Voltweasel, Prismicorn, Dumbopus name, Rootwraith and Codepine without limbs, Moonhowl). Built by a script in the session scratch folder, not kept in the repo.
- **Not done:** joining them into the roster (append only), the painted variants, home capacity numbers for the owner. Wait for the owner's review first.
- **Decoration shop** (owner's design: a hut per biome, buildable at biome level 25 for 1x hourly income on the expanded map from the Expand screen; a Decorator Mochi walks in and stands there like the Egg Merchant; 5 slots of biome-only decorations; a bought slot shows a paper sign "Out of stock - come back in ..." and refills 12 hours later). Art so far, raw only: the chosen pastel chameleon `work/raw/decor_stand/decorator.png`, eight hut options `work/raw/decor_stand/huts/` (owner still to pick), 48 Sprout Meadow decorations at 80 px `work/raw/decor_stand/decor/sprout_meadow/` (45 needed, names in `list.json`, waiting for approval). The other four biomes' decorations are not drawn. Prices and rotation rules need the owner's approval. No game code yet.
- **Animated decorations (owner's list, 2026-12-22, waiting for approval):** `work/raw/decor_stand/decor/sprout_meadow/anim/<file>/0..n.png`, frame 0 is the still; `anim/list.json` gives kind (`glow`, `move`, `clock`) and how it plays (`pp` there and back, `loop` round and round). Glow: 1, 9, 17, 36, 46, 48 (must also glow at night when built: keep them out of the night tint or add a light on top). Move: 3, 4, 5, 8, 13, 20, 26, 28, 41, 47 (the owner wants the bird and the flags to move only now and then). Clock 31: `anim/s2_14/face.png` has no hands; the game draws hour and minute hands from the device clock (centre 40,41 on the 80 px picture, face squashed to 76% height; hand sizes in the session's preview script: hour 10 px, minute 17 px).
- **Owner approved the Sprout Meadow animations (2026-12-22)** after two changes: the Leaf Birdbath now has the bird fly in, bathe and fly back to where it began (17 frames, plays once now and then); the Picket Gate has 24 frames with each of the three butterflies on its own circle, made in code (`anim/s2_03/gate.png`, `butterfly_1..3.png`, `circles.json`), so the game can move the butterflies itself.
- **Decorations for the other four biomes are drawn (48 each, 45 needed), waiting for approval:** `work/raw/decor_stand/decor/<biome>/s<sheet>_<nn>.png` with `list.json` (number, name, my leave-out pick). Sheets for the owner sit beside the repo as `decoration_shop_<biome>.png`. Not animated yet: the owner picks which ones glow or move, as for Sprout Meadow.
- **Animations for the other four biomes, made from the owner's list, waiting for approval (2026-12-22):** Petal Creek 18, Honey Orchard 7, Tide Lagoon 18, Starlight Grotto 39. Frames in `work/raw/decor_stand/decor/<biome>/anim/<file>/`; `anim/list.json` says for each one its kind (`glow` = lights at night, `move`, `both`), how to play it (`pp` there and back, `loop`, `all`, `once`, `seq`, `arch`), which frames to use and which folder (`code/` = finished in code). Made in code so the game can move the parts itself: Petal Creek 47 dragonfly (`path.json`: hovers, darts, returns), Honey Orchard 22 bees on three rings (`bees.json`), Grotto 17 stars lighting one by one, 19 fireflies on circles and figure eights (`paths.json`), 43 runes glowing at random, sparkles on 11, 21, 22. Other rules from the owner to build later: every `glow`/`both` one lights at night; Tide Lagoon 21 campfire gets a large warm glow; Grotto 9 Moon Pond shows its moon only at night (day = frame 4) with soft moonlight round it; Grotto 30 owl plays its glow-and-blink once every 29 seconds; Tide Lagoon 40 Whale Topiary is drawn big; three wind chimes (Petal 15 with its new post, Tide 28, Grotto 38) play a soft chime every 1 to 3 minutes (`work/raw/decor_stand/sounds/`). Honey Orchard 41 Honey Birdbath is removed by the owner; leave-outs now Honey 9, 13, 41 and Grotto 2, 7, 28 (mine, provisional). Moving previews beside the repo: `decoration_animations_<biome>.gif`. 93 generations, logged. My readings of unclear numbers, told to the owner: Petal "27" = 28 (the barrel with the duck), Tide "123" = 12, Honey "bees circling" = 22 only.
- **Owner's changes to the four-biome animations (2026-12-22), everything else approved ("everything else is great"):** (1) water must always flow one way, never forward then back: ten water animations redrawn as closed 16-frame loops (Sprout Meadow 28; Petal Creek 28, 36, 43; Tide Lagoon 12, 35; Starlight Grotto 13, 15, 39, 44), played `loop`; rule for the build: never play water there-and-back. (2) Tide Lagoon 46 Glass Float Lantern: the ropes flashed like a strobe, so its glow is now made in code, soft and steady (`anim/s3_13/code/`, day = frame 0, night = frames 1-3). (3) The owner likes `chime_petal.wav`; the shell and crystal chimes are now that same sound two semitones lower and higher (old ones in `sounds/first_try/`). 20 generations, logged.
- **New Mochi names (owner, 2026-12-22):** Dumbopus is left out entirely (`left_out` in Tide Lagoon's `list.json`; Tide Lagoon Rare now has 4 new instead of 5, no replacement drawn). No Mochi name may contain "pus" or "puss". Renamed, provisional until the owner agrees (old names in `was`/`was2`, art files renamed too): Tide Lagoon Helmetpus -> Diverocto, Cryptopus -> Cipherocto, Iridopus -> Prismocto; Starlight Grotto Lockopus -> Vaultocto.
- **Owner's notes of 2026-12-22 (second set), raw art only, nothing in the game yet.**
  - Decorations: Starlight Grotto 35 Moon Swing no longer moves at all. Its three drawn frames jumped about; it is now the still with a soft moon glow that breathes once every 45 seconds (frames in `anim/s3_02/slow/`, 0 = day; `cycle_seconds: 45` in `anim/list.json`). Build rule: night only, cross-fade between frames, never faster.
  - New Mochi (`work/raw/roster/more2/`): held for a Halloween event: Pumpkapy, Beetbat, Jitterjam, Vampsquid; held for an Easter event: Glitchroot (`hold` in the lists: keep them out of the normal eggs). Lagizard lost its left tail, Goldgecko wears a crown, Jumperpaca has no arms and keeps its sweater (old art in each biome's `first_try/`). Hologecko has 16 idle frames (`idle_frames: 16`): snow drifts down in a closed loop and it blinks once per loop. Glowpetal's lamp glows at night (`night/glowpetal_0..7.png`). Yuzucapy moved from Sprout Meadow to Petal Creek and Polarcub from Sprout Meadow to Starlight Grotto (`moved_from`); counts are now Sprout Meadow 78, Petal Creek 81, Honey Orchard 80, Tide Lagoon 80 (one left out), Starlight Grotto 81.
  - The reading gecko (owner: Glitched Encrypted, found in every biome, sits down when idle, pulls out a book and reads, eyes blink and move; the owner approves every step): four designs and 16 books in `work/raw/roster/reading_gecko/`. Waiting for the pick of gecko, book, eyes and name. Odds are not set and need the owner's approval.
  - PixelLab: 34 generations (2,241 to 2,207).
- **ReaderGecko (owner's picks, 2026-12-22): gecko C, book 15, the book faces him, name ReaderGecko.** Raw art and rules in `work/raw/roster/reading_gecko/` (`reader_gecko.json` holds every timing). Nothing in the game yet; the owner approves the animations first.
  - Frames (128 px): `stand.png`, `idle/1..7`, `sit_down/0..16` (stand up = backwards), `sit.png`, `read/look_<g+2>_<dy>.png` (ten eye positions made in code: the glint slides from line start to line end, lower for the second half of a page), `blink/1..3`, `page_turn/1..8`.
  - Reading follows how people's eyes really move: short stops of 200 to 300 ms, hops forward along the line, now and then one hop back (about 12%), then a sweep back that lands a little short before settling on the next line. A blink every 8 to 14 seconds at a line end is my choice. Page turn every 20 to 45 seconds (owner).
  - Behaviour to build (owner): he does not work like other Mochi. He helps build only when no other Mochi is free for it; otherwise he sits and reads near, not on top of, a water decoration or a wind chime. This needs the decoration shop in the game first. Odds inside Glitched Encrypted are not set.
  - PixelLab: 25 generations (2,207 to 2,182).
- **Welcome concert (owner, 2026-12-22: "Concert happens within 1-2 minutes of you expanding").** Before, the first concert came one full gap (2 hours) after a town grew. Now `welcomeConcert` (`game/concert.ts`, called from `HudScene.expandTown`) brings the next concert to 60 to 75 seconds after paying (`CONCERT_PLAN.welcome`), so the band is walking in and playing by about two minutes. It holds for every town that grows, does not wait for the night with "at night only" (`ConcertState.soon`, an optional field: older saves need no migration), and never plays when concerts are switched off. Test in `tests/concert.test.ts`. Not watched in the running game yet.
- **Town expansion price (owner, 2026-12-22: "12 hours").** The coin price fell from 36 hours of earnings (1.5 days) to 12 hours: `TOWN.hours` in `game/town.ts` (was `TOWN.days`), the line in the Expand window, and the test. 1,000 Crystals and biome level 25 are unchanged.
- **Signed iPhone build (owner, 2026-12-22: "Set it up").** `.github/workflows/ios-release.yml`: a tag `ios-v<version>` builds on a GitHub Mac, Apple signs it in the cloud (App Store Connect API key, no certificate stored anywhere), and it is uploaded to App Store Connect for TestFlight. It never submits for review. Owner's steps and the four secrets: `docs/IOS_RELEASE.md`. **Written, never run:** it needs the secrets, and the owner said no signed iPhone release before the Mochi strolling is in. The app is archived unsigned and signed at export; if a permission (push, iCloud) is ever added, the archive step must sign too.

## 82. Mochi strolls: their own desires (2026-12-22, not released)
- **Owner, 2026-12-22:** "periods of time where they all have a random interval of 25% of the time where they just want to explore the town and look at the decorations and display hearts when they look at decorations, they wonder and look at the eggs and just wonder everywhere on the map 25% of the time (this doesnt have to affect the income of the town)"; then, watching the first try: "The mochi are kind of just pacing back and forth in a line. They just be natural and walk to a spot they like, chill and wonder somewhere else, they dont always have to be moving." and "They need natural movement and desires". **No signed iPhone release before this is in** (owner).
- **When** (`game/daytime.ts`, `STROLL`, `strollAt`, `strolling`): every Mochi has one stroll in each 12-minute cycle, 1.8 to 4.2 minutes long (25% on average), at its own random moment, so they never all go at once. A sleeping Mochi stays asleep (mine), so it is a quarter of waking time. Seen only: `seenActivityAt` and the economy are untouched, income is the same.
- **What it wants** (`Desire`, `DESIRES`, `tastes`, `pickDesire`, `liking`): five desires, average weights decoration 3, own spot 2.5, eggs 1.5, friend 1.5, a corner of town 1.5. Every Mochi has its own multiple of each (0.3 to 1.7), fixed for life by its seed, and a calmness 0 to 1 (slower walk, up to half as long again staying). The eggs, the friend and the own spot are never chosen twice in a row. All of this is mine, provisional.
- **Where** (`WorldScene.sight`, `friendOf`): a decoration it likes (mostly one of its two favourites, never the one it has just left, never one where three strollers already stand: then a corner of town instead), beside the hatchery, beside the Mochi it likes best (only while that one stands still on open ground), its own quiet spot (always the same place on the map), or a point 380 to 1,000 px away, so over a few walks it sees the whole map. Beside is a step away, never on top.
- **How** (`world/agent.ts`, `stroll`, `way`, `chill`, `STAY`): an easy pace (about 44 to 60 px a second); a longer walk bends a little to one side instead of a ruler line, and it sometimes stops at the bend to look about. Then it stays: decoration 12 to 26 s with a heart every few seconds, eggs 10 to 22 s with a heart or a hop now and then, friend 12 to 28 s (both turn to each other; it leaves if the friend walks off), own spot 24 to 48 s settled down, a corner of town 6 to 14 s looking around. Mostly it stands still.
- **Fault found while watching and fixed:** a full refresh of the world re-planned every standing Mochi, which started a second stroll beside the first for the same Mochi; the two took turns cancelling each other's walk, so it paced on the spot and chose a new place every second. Each stroll now has its own number, and a re-plan leaves a stroll alone.
- Between its little walks an idle Mochi (no seat) now stands 5 to 14 s instead of 2.5 to 6 s.
- The Mochi panel says what it is up to: "Off to see a decoration", "Admiring a decoration", "Watching the eggs", "Visiting a friend", "Relaxing at its favourite spot", "Exploring the town", "Looking around", or "Out for a stroll" while it makes up its mind.
- Adventures: the reminder window says "<name> from <village> still needs your help." (owner).
- **Checked:** tests for the share (25% within 1%, each Mochi 20 to 30%, never asleep), tastes and words; in my test copy with all 26 Mochi sent strolling for a minute: no cancelled walk, 1 to 3 places each, about two thirds standing at any moment, hearts at decorations. Not seen: a full town of 330, a phone.

## 83. Release 1.9.7 prepared; the owner's store guides (2026-12-22)
- Owner, 2026-12-22: "Get to work on everything so I can push the app to apple store connect today", and before: "need step by step pdf with everything required to make in app purchases work on apple store... THis is my first time setting up googleap mob and in app purfches on apply stgore connect... I need the guide for Google ad mob today".
- **Guides.** `docs/store_guides/apple_purchases.html` (agreement, bank and tax; the 14 products with exact ids, names, prices and texts; sandbox buyer; TestFlight test; sending products and version to review together; forms; faults) and `docs/store_guides/admob.html` (account, app, reward ad unit, the four ids, app-ads.txt on `hamieton-dev.github.io`, privacy messages, ad content rating, the children question, store forms, test ads, getting paid). `guide.css` is their print style, `make.sh <folder>` prints both to PDF with Edge headless. The PDFs and `Shop screenshot for App Review.png` lie in `store-guides` beside the repository. Facts were checked against Apple Developer Help and Google's AdMob Help on 2026-12-22; the sources are listed in each guide. **Not checked: any of it on a real account.** The review screenshot shows the development build (test prices, the development-only "Watch an ad" rows).
- **1.9.7.** `package.json` and `package-lock.json` say 1.9.7. Notes in `docs/TEST_RELEASE.md`. What is in it since 1.9.6: sections 72 to 75 and 78 to 82 (bag list, far awards, Star eggs and Star Mochi, award decorations, gift window, glitched holo, 27 more people in the adventure lands, Star cards "Found in", welcome concert, town price 12 hours, strolling). **Not in it:** Friends (hidden while no `VITE_FRIENDS_URL` is set; server not online), real ads, saving to the Apple account, the 400 new Mochi and the Decoration shop (raw art only).
- **Found by the owner before any push: the Star Egg card broke the card display.** The card said its picture was a Mochi called `egg`, and there is none. Putting it into a frame stopped `openDisplay` with an error (and the map's `refreshViews` after it), so the display could not be opened again, and a town with that card on show would not have loaded after a restart. Now that card has no `art` at all, so the compiler names every place that takes a card's picture for a Mochi; they ask `cardPets()` (`data/cards.ts`). The little card on the map draws the egg. `core/pixelMochi.ts` passes over a name that is no Mochi's (a warning while developing) in place of stopping. Test in `tests/displays.test.ts`. Also: in the card chooser the label "On display" lay on the card's name; it now stands above the name plate (`plateTop`, `ui/cardArt.ts`). Seen working in the owner's own test game (their save was whole) and after a fresh load with the card already on show.
- **Owner's wording, 2026-12-22.** The first page of the Star cards chapter says: "Not obtained in packs. Each one is the prize of a late game award or special event, and the star on it stands for the highest rarity in the game." (The owner typed "stand"; "stands" is kept unless they say otherwise.)
- **Game guide.** `tools/game_guide/chapters.py`: strolling in "The living map", the welcome concert and the 12 hours in "Larger towns" (the sentence still asked for `T["days"]`, which no longer exists, so the guide could not be made), the three more friends of every place (`sides` in `data.ts`), the Beach friends, Star cards "Found in", and the what's-new list. Pictures were not retaken.
- **Not pushed, not tagged.** Pushing the branch and the tags `v1.9.7` and `ios-v1.9.7` waits for the owner's word; the iPhone workflow has never run and needs the four secrets (`docs/IOS_RELEASE.md`).

## 84. Saving to iCloud on iPhone and iPad (2026-12-22, for 1.9.8, never compiled or run on a device)
- Owner, 2026-12-22: "will they be able to save their progress and keep it on the apple cloud or something? is that wired into the game now? if not they need that".
- **Before:** on iPhone the save lay only in the web view's storage; `deviceDrive()` answered `null` there. Deleting the game lost everything but the one-time packs.
- **Now:** `ios/App/App/AppleCloudPlugin.swift` (name `AppleCloud`: `status`, `read`, `write`, event `changed`) keeps the packed save in iCloud key-value storage. `src/game/appleDrive.ts` makes a `CloudDrive` of it; `src/core/cloud.ts` hands it out on iOS. Everything else is the `CloudSync` Android already had. How and why: `docs/IOS_RELEASE.md`, "Saving to iCloud".
- **Changes to the shared rules (`game/cloudSync.ts`), Android too:** an untouched game (no egg hatched, nothing bought) is never written over an empty cloud, and it takes the cloud's save without a question even after a clash. Only for iCloud: a save that holds nothing new is not written again. `CloudDrive` may say whose cloud it is (`kind`) and that the cloud brought something (`watch`); `CloudSync.name` is "iCloud" or "Google Play" for the words on screen.
- **Words:** Settings on iPhone say "iCloud save: on, saved ... ago. Your game follows your Apple Account to a new iPhone or iPad, as long as iCloud is switched on for this device.", "off. Switch on iCloud for this device in the Settings app to keep your game safe.", or waiting; the button is "Save to iCloud now". The window "Which save?" and the toasts name iCloud. `?cloud=apple` shows them in the development build.
- **Project:** `App.entitlements` (key-value storage), both listed in `project.pbxproj` with `CODE_SIGN_ENTITLEMENTS`; the plugin is registered in `GameViewController.swift`. `ios-release.yml` writes the permission into the unsigned app, signs once into a file, checks the signed app for the permission, then uploads.
- **Owner's part:** iCloud ticked for the App ID (the owner was registering the App ID on 2026-12-22 and was told so). Privacy policy: one paragraph, drafted in `docs/IOS_RELEASE.md`.
- **Checked:** 10 new tests (`tests/appleDrive.test.ts`): new phone, a start before iCloud answers, offline play on a new phone, 60 turns between two devices without a question, both ways a clash can end, a kept game against a device that played on, a later format, a build without iCloud, another Apple Account. 370 tests pass, types, release build.
- **Not checked, and it cannot be here:** the Swift code has never been compiled; nothing ran on an iPhone; whether Apple's signing keeps the permission from the ad hoc signature is the method's assumption and shows in the first run of the workflow (it stops before uploading if not). iCloud cannot tell the game whether the device is signed in.
- **Limits to tell the owner:** iPhone and Android clouds are separate (no move between them). 1 MB at most (about ten times a 600-Mochi save).

## 85. App Store guide, second edition: a link for every page (2026-12-22)
- **Asked by the owner.** Pages were hard to find, and some were looked for on developer.apple.com although they are in App Store Connect ("Open Business").
- **What changed in `docs/store_guides/apple_purchases.html`.** Every page the guide names has its link: a panel at each step (Link, By clicking, Apple's help), a section "Where everything is" (the three websites: developer account, App Store Connect, GitHub) and one table of all pages with their links (page 3 of the PDF). 44 different links. `guide.css` shows links blue and underlined, in the AdMob guide too.
- **How the links were checked.** The 34 public ones were opened and their titles read. The 10 behind a sign-in (App Store Connect, the developer account, GitHub's Secrets page) cannot be opened from here: App Store Connect's server keeps `/business` and `/access/...` as the page to return to after signing in while an unknown first word falls back to `/apps`; `/access/users/sandbox` is named in Apple's forum; the others are in common use. The click path stands beside every link for that reason. The three pages of the app itself (products, TestFlight, version) carry the app's number in their address: they link to the list of apps until the owner sends such an address.
- **Corrected against Apple's help pages as they read on this day.** Purchases go to review with "Add for Review" into one submission together with the version (no longer through a section on the version page; that way is kept as one small sentence); the key button is "Generate API Key"; tax forms through "Add Tax Info"; test buyers under Users and Access › Sandbox ("Create Test Accounts" the first time); a rejection is answered under App Review; a new app's first version already exists ("1.0 Prepare for Submission").
- **Apple's length limits.** 30 characters for a product's display name, 45 for its description. Five descriptions were longer and are shortened: the Winter ones read "Winter Mochi Fest: N Crystals, 50% off.", the Starter Pack "300 Crystals and a Blossom Basket. One time." Store texts only: ids, prices and amounts are unchanged.
- **New.** Part A explains the EU "trader" question (Digital Services Act) with both choices and what follows from each; the owner asked which to declare. A box in Part E lists what the first release's version page asks for besides purchases. Part 0 says what "User Access: Full Access" means.
- **Tools.** `docs/store_guides/check_guide.py` checks the length limits and that the PDF carries every link. PDF remade with `bash make.sh "../../../../store-guides"`: 16 pages.
- **Open.** Direct links for the three app pages once the owner sends an address; the same links for the AdMob guide when the ads are wired; iPhone and iPad screenshots in Apple's sizes for the first release are not made yet.

## 86. iPhone build: the four keys are checked in the first seconds (2026-12-22, never run)
- **Why.** The owner was entering the four secrets on GitHub and did not know what belongs in which box, nor how to open the `.p8` file on Windows. A value in the wrong box would have shown up only after 15 to 20 minutes of building, as an error from Apple that does not say which one.
- **What.** `.github/workflows/ios-release.yml`, first step: each of the four must be there and be of the right kind (Team ID and Key ID: 10 capital letters and digits; Issuer ID: 36 characters with four dashes; the key: from its BEGIN line to its END line; Team ID and Key ID must differ). A wrong one is named with where to find the right one; only its length is printed. A space or line break that came along when pasting is forgiven: the later steps use the cleaned values `TEAM`, `KEY_ID`, `ISSUER`, and line ends of the Windows kind are taken out of the key file. The three ids are handed to that step only, no longer to every step of the job.
- **Tried here** with made-up values (the step's script run in Git Bash): correct values with a stray space and line break pass; the key text in the Team ID box, a short Issuer ID, the same code twice, a key without its END line and a missing one are each named. Not tried on GitHub: the build has still never run.
- **Guide.** `docs/store_guides/apple_purchases.html`, "The four keys for GitHub": the table says where each value is found, with links; a paragraph for when the key file does not open. `docs/IOS_RELEASE.md` has the same and the one-line command that puts the key file's text on the clipboard without showing it. PDF remade, still 16 pages.
- **For the first upload.** The 1.9.7 game is commit `666a7619`; its build recipe is older (no key check, no iCloud step). The local branch `ios-1.9.7` is that commit plus the recipe with the key check, for the tag `ios-v1.9.7` when the owner gives the word. Nothing is pushed or tagged.

## 87. App Store header: looping video and stills, filmed from the game (2026-12-22, approved by the owner: "that is perfect")
- **Asked by the owner.** A product page header in Apple's sizes (3840 x 1646 and 5244 x 2950), "iconic and real from the game", animated if possible, with day and night and the game's features.
- **Made.** In the folder `store-header` beside the repository: the video `Mochi Hollow - header video 3840x1646.mp4` (27 s, 30 frames a second, H.264, 75 MB, no sound, loops without a seam), the still `Mochi Hollow - header picture 3840x1646.png`, the universal picture `Mochi Hollow - universal picture 5244x2950.png`, and a second choice for the still (the concert). PNGs have no transparency.
- **Storyboard.** Title meadow with the name (3 s), the town by day drifting towards the Hatchery (4 s), an egg hatching into a Medalotter (4.5 s; the first second of waiting at double speed), the card book with eight packs (2 s), afternoon into sunset and night across the machines (4.5 s), the concert at night with a push towards the stage (7 s), and the title coming back (2 s).
- **Apple's safe area.** Key art inside 1646 x 661 at (1097, 493) for the header and 1402 x 962 at (1921, 660) for the universal picture: the name and the friends, the hatching window, the card book and the band with its crowd all sit inside; the rest is surroundings.
- **How.** `game/tools/store_header/` (README there). The game's DEV build runs in a hidden Edge at the real pixel size; a replaced clock steps it frame by frame; the browser's H.264 encoder and an .mp4 writer of our own make the file (no ffmpeg here). Windows of the game are shown by zooming the camera of the buttons-and-windows layer; that camera leaves the buttons out. The town looks at the clock only a few times a second, so the film sets the hour itself on every frame.
- **Checked.** Read back with OpenCV: 3840 x 1646, 810 frames, 27.00 s, no dark frame, largest change between two frames 9.5 of 255 (a dissolve), last frame against the first 1.3 (a normal step is 0.6). Played in the app's browser pane.
- **Nothing of the game changed.** The film used a copy of the owner's save in a browser profile of its own; the hatched egg and the concert happened only there.
- **Open.** Sound (Apple plays headers muted unless the player unmutes; the owner owns the music, so a track could be added); the 3:2 search-results asset is not made; Apple asks to preview the assets on all devices in App Store Connect.

## 88. Store page texts, screenshots scouted, and the owner's new order (2026-12-22)
- **Texts given to the owner** for the App Store product page: promotional text (156 of 170 characters) and the description (2,863; the owner asked for up to 3,400). Both and their sources: `docs/store_page/`. Every claim was checked against the game's data; no prices, no other stores.
- **Screenshots: scouted, not made.** The game was opened at iPhone size (440 x 956 points at 3 = 1320 x 2868) in the hidden browser: title, town, Hatchery, hatch reveal, Mochi Cards, Mochi Push, Mochipedia, Goals, Mochi Capsules all fit. Notes and tools: `tools/store_header/README.md`. Parked on purpose: the Friends button and the Decoration shop will change these screens.
- **Found on the way.** The public privacy policy speaks of Android and Google only and says "no ads"; the developer's home page has no contact for Apple's support address box. Listed in `docs/store_page/README.md`.
- **Owner's new order (2026-12-22):** no TestFlight build until all backlog work is finished; friends first, then the Decoration seller, then the rest. The list is at the top of `HANDOFF.md` section 2. The filming browser and its helper were stopped; the header (section 87) is approved.

## 89. Friends: trading Mochi and cards (2026-12-22, built; off in every release like the rest of Friends)
- **What a player sees.** On a friend's card: "Trade Mochi and cards". "You are offering" holds up to 3 tiles; the "+" tile opens "Choose what to offer", one scrolling list of every spare Mochi and card, town by town; "Send offer". The friend's letter hops; their page says "<name> wants to trade"; they see what is offered, choose what to offer back, "Send offer". The first player sees "<name> made an offer back" and taps "Accept trade" or "No thanks". Both get a "Trade done!" window listing what arrived, with "Lovely!". Before that either one can end it ("No thanks", "Take back my offer"): "The trade with <name> ended. Your Mochi and cards are back."
- **Wording is the owner's (2026-12-22):** nothing is "given" in a trade. You are offering, the other player offers back, and the trade is accepted. The last button is "Accept trade".
- **Rules: provisional, mine, not yet decided by the owner.** Only spares (one of every kind always stays, Mochi and cards). 1 to 3 things from each side. Never a Star Mochi or Star card. A Mochi that is away, cooking or leading an adventure cannot go. One trade per friend at a time, at most 5 waiting, at most 5 finished in 24 hours, and a trade nobody moves for 7 days ends. To receive a Mochi its town must be open on the receiver's side with a free home there. **There is no rarity rule: a Common can be traded for a Glitched Encrypted, which lets a generous friend lift a new player's income a lot. The owner has to decide this.**
- **How nothing is doubled or lost.** The server keeps only the two lists and the trade's state (`friendsCore.ts`: trade, answer, agree, refuse, got; table `trades`), and takes each step only if the trade is still in the state that step expects (`moveTrade`), so two steps sent at the same moment can never both happen. Each game sets its own things aside in its save (`social.trades`) right before the call goes out (`holdTrade`); they come back only when the server says the trade ended or does not know it (`releaseTrade`), never on a guess after a lost connection; on "agreed" they are dropped and the friend's things arrive in one step, once (`settleTrade`), and the save is written before the server hears "got". Where server and save do not agree (an older save put back, an answer that never arrived) the game ends the trade. The quiet look every 3 minutes never changes the save: it only lights the letter, and everything arrives when the Friends page is opened. All of it: `game/src/game/friendTrades.ts`.
- **What this design cannot do.** The server holds no inventories, so it cannot check that a player owns what they offer, and a save put back after a finished trade has the traded things again. That is the same trust as the rest of this game, whose save lives on the device.
- **Server.** The database statements moved to `server/store.ts` and ran for the first time: `tests/friendsServer.test.ts` runs every case twice, in memory and with the real statements on a real SQLite (`node:sqlite`). Still never run on Cloudflare itself.
- **Checked.** 384 tests (13 new), typecheck, release build and release check. In the browser pane, two test players on the local stand-in server (`tools/friends_dev_server.ts`): two trades from start to end with Mochi and cards both ways, one refused; the overlap audit is 0 on every trade view; no console errors. Pictures: `friends-preview/` beside the repository (not in git).
- **Open.** The owner's decisions (the numbers, the rarity rule), a first-time tip for trades (with the other tutorial wording), the server put online by the owner with the privacy words, and visiting a friend's town.

## 90. The friends server can be put online by clicking; the owner's guide (2026-12-22)
- **Why.** The owner puts the server online themself and does not use a command window. The old way needed Node.js, `wrangler` and a database id typed into a file.
- **The server sets itself up.** `server/store.ts` has the list of tables (`TABLES`) and `ready()`, which makes whatever is missing the first time the server is used; `schema.sql` stays as the readable copy and a test keeps the two the same. Opened in a browser, the server's address says "Mochi Hollow friends server: ready." or what is missing (no database connected; tables could not be made). A database error now answers "busy" (503) instead of an error page.
- **One file to paste.** `bash server/build.sh` packs the server into `server/dist/worker.js` (with rolldown, which the project already has; not in git) and tries exactly that file against an empty SQLite: the page, two players, a friendship, a trade, a coin bag.
- **The guide.** `docs/store_guides/friends_server.html`: account, database, Worker, binding `DB`, paste, check, send the address. Every page has its link and its way by clicking; the two dashboard links are the ones Cloudflare's own help uses (`dash.cloudflare.com/?to=/:account/...`). Also in it: what it costs (free plan: 100,000 calls a day, about 5,000 hours of play; 5 dollars a month above that), what the server keeps (for the privacy page), and what has not been tried. `make.sh` prints it and puts `friends-server.txt` beside it. The PDF has 30 links, all checked by `check_guide.py`.
- **Not tried.** Nothing of this has run at Cloudflare: I cannot sign in to the owner's account and must not deploy. The button names are from Cloudflare's help pages as read on 2026-12-22. The first real run is the owner's step "check it".
- **After the owner sends the address:** on "test the friends server" run the two test players against it; on "add in friends feature" also give release builds `VITE_FRIENDS_URL`, and write the privacy words first.

## 91. Shop: no discounted Crystals, and a bigger Supporter Pack (2026-12-22, the owner's decisions)
- **Crystals are never discounted.** The owner: "Not a fan of the winter crystals" and "we wont discount crystals". The six half-price `winter_crystals_*` packs are no longer sold, on any platform: they stay in `src/data/products.ts` as hidden products only so that one bought by a tester before still arrives. Gone with them: `WINTER.crystalsOff`, the "50% off" card in the Winter Mochi Fest window, the "Half price, was ..." line in the shop, `season` and `was` on a product. The 25% Winter discount on everything bought with coins stays.
- **The stores now get 8 products**, not 14: six Crystal packs, Starter Pack, Supporter Pack (`tests/shop.test.ts` keeps the list). Purchases guide: third edition, and `docs/ANDROID.md` lists the same eight.
- **Supporter Pack** (still $4.99, once): 800 Crystals and an egg pack on top of the two domes. The eggs are each "Abyssal or better" (`atLeast` 9) and go to the town the player is in when the purchase arrives. **Provisional, mine: 3 eggs**, the size of an egg pack of the Crystal Shop (`EGG_PACK.eggs`); the owner gave the rarity and the Crystals, not the number. For scale: 3 Abyssal eggs cost 6,500 Crystals in the Crystal Shop.
- **Where paid eggs go** (`packEggTown` in `src/game/purchases.ts`): the town asked for; a purchase replayed from the cloud names none and takes the newest open town; a town whose Mochi are all home is passed over while another still has some to find, because such an egg could not be warmed there. A locked town is never used.
- **Shop window.** A one-time pack with eggs gets a third line ("+ 3 eggs for Petal Creek: Abyssal or better") and a taller card, so nothing shrinks; the line goes once the pack is "Yours". The thank-you message names the town of the eggs.
- **App Store texts.** Supporter Pack description for App Store Connect (45 characters at most): "800 Crystals, Abyssal or better eggs, 2 domes". It leaves the number of eggs out on purpose.
- **The picture for App Review was retaken** (`docs/store_guides/shop.jpg`, and 1290 x 2796 for the owner): the old one showed the half-price packs. Taken with the store picture tools at 430 x 932 points and 3 pixels a point. For that the DEV shop hides its test-only ad row when `globalThis.mhNoAds` is set (the released game has no such row).
- **Restoring on an empty save** hands a one-time pack out again, as before: decorations, its Crystals and now the eggs. A save that already owns the pack gets nothing twice (test in `tests/purchases.test.ts`).

## 92. iPhone app icon: marked as sRGB and checked in the build (2026-12-22, the owner's request)
- **The owner asked** for the official icon in the iPhone project as one 1024 x 1024 PNG, opaque, no alpha, square corners, sRGB, a correct `AppIcon.appiconset`, and proof that it is in the compiled app; the Android icon must not change.
- **What was there** (since section 24): the right picture, 1024 x 1024, no alpha channel, square corners, one entry in `Contents.json` (`universal`, `ios`, `1024x1024`), and the project asks for `AppIcon`. Missing: the file said nothing about its color space, and nothing checked any of it.
- **Done.** `tools/ios_icon.py` marks the picture as sRGB (the PNG's sRGB chunk with gamma and primaries; the pixels are the same, compared one by one) and can put another picture in its place. `tools/check_ios_icon.ts` checks the picture (size, no alpha, corners not cut, sRGB), the catalog and the project, and, given a built app, that `CFBundleIconName` is `AppIcon` for iPhone and iPad and that `Assets.car` holds `AppIcon`. `tests/iosIcon.test.ts` runs the first part with `npm test` and tries the check on wrong pictures. Both iPhone workflows run it on the built app, the release one again on the signed app before the upload. Notes in `docs/IOS_RELEASE.md` ("The app icon").
- **Not touched:** everything under `android/` (the Android icons are made by `tools/store_art/phone_icon.py`).
- **Not proven yet:** the look inside a compiled app needs a Mac, so it runs for the first time with the next iPhone build on GitHub. Only a missing name or a missing `AppIcon` fails the build there; the count of sizes is a warning, because the exact list `assetutil` prints was written from memory.
