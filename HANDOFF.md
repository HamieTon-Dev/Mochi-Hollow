# Mochi Hollow™ development handoff

HamieTon.dev · updated 2026-12-19 after the food cart update.
Cozy single-player idle game: hatch eggs, the Mochi work by themselves, earn coins, upgrade, open new biomes.
Work happens on the branch `codex/phase5-stability`. Do not merge to `main` without the owner.

**Start here:** run the checks in section 6, then read sections 2 and 4. `game/docs/DEVELOPMENT_TRACKER.md` is the long-form log.

## 1. Status

| Phase | State |
|---|---|
| 0-4 | Done |
| 5 Expanded Biomes | Done: five biomes, all 180 Mochi drawn, animated and hatchable; cloud travel |
| 6 Mochipedia, awards, daily gift, goals, tutorial, decorations | Built and browser-tested. **Reward amounts and decoration prices are provisional** |
| 7 Android | Project, asset staging, phone behaviour and desktop measurements done. **No APK built and no phone test yet** (`game/docs/ANDROID.md`) |
| 8 Monetization | Not started. Needs the owner |

Saves are version 11. The food cart update (ingredients, cooking, journeys, hatching fruit, bag, sound sliders; tracker section 15) is built for Sprout Meadow. Before it: 240 Mochi in Sprout Meadow, the Lucky Mochi Machine, choosing eggs from the bag, and day and night (tracker section 12).

## 2. Next tasks

1. Owner: approve or change the slot machine price and odds (`game/src/data/machine.ts`), the Phase 6 numbers (`game/src/data/goals.ts`) and the ad reward (`ADS` in `game/src/data/economy.ts`).
2. Install the Android SDK, build a debug APK, test on a phone (checklist in `game/docs/ANDROID.md`).
3. Late game: incomes pass 1e15 around day 60. Decide whether ordinary numbers are enough or a big-number library is needed.
4. (Done 2026-12-19: new splash and main menu, see tracker section 14.)

5. Music: the Starlight Grotto song is missing; ask the owner for the file (tracker section 13).

6. Food cart: the owner looks at Sprout Meadow's version first. After a yes, draw crops, recipes, kitchen and stations for the other four biomes (owner approved about 800 generations for all five, 69 used). A biome's first recipe must be worth more than the last one of the biome before.
7. Then one bigger test build, `v0.1.0-test.4`, with a painted phone icon matching the new menu. Ask before publishing.

No other PixelLab drawing is outstanding. Do not redraw finished art or spend generations without the owner's approval.

## 3. Known gaps

- Never run on a phone: pinch zoom, frame rate, audio, Back, screen edges.
- Days for gifts and goals change at midnight UTC on the saved game clock.
- The test ad works only in development builds; release builds have no ad provider.
- New Mochi have a front view and an idle only; other motion is engine-driven, by design.

## 4. Approved decisions (do not change without the owner)

**Engine and art**
- Phaser 4 + TypeScript. Keep it Capacitor-ready. Steam is later work.
- Painted world, pixel-art Mochi, eggs and incubator. Never show a painted and a pixel version of the same species.
- Every species: front + idle. Only featured Mochi get more drawn animation.
- No growth stages, merging, sacrificing or evolution.
- Expanded map (2160×3840) with pinch zoom.

**Gameplay and economy**
- 12 rarity tiers in every biome, 2× income per tier. The first 180 species are 3 per tier per biome (`game/docs/roster_proposal.json`, order is fixed); Sprout Meadow has 20 per tier.
- Day and night follow the real clock. Mochi nap 1.3× longer at night; this never changes income.
- Balance proposal E: egg price +20% per Mochi, upgrades +90% per level (`game/docs/BALANCE_PROPOSAL.md`).
- Pity: Rare or better by egg 8, Legendary or better by egg 30; a quick hatch counts double.
- Prices and pay ×1,000 per biome. The next biome opens at level 20 of the one before.
- Rarity is fixed when incubation starts. Rewards are never decided by an animation.
- Mochi pick their own work, play, rest and sleep, out of step with each other.
- Offline earnings are capped at 12 hours.
- Travel: clouds rise, cover the screen, then float away to show the new map.
- Ads: 3, then a 25-minute countdown on the game clock.

**Not approved yet:** each ad pays 5 minutes of income (at least 50 coins) plus 1 Crystal. These are placeholders in `ADS`, `src/data/economy.ts`.

**UI:** text must never touch or overlap any UI element, on any screen. Numbers: plain to 999, K/M/B/T to 999T, then scientific. Use the helpers in `src/ui/fit.ts` and `src/ui/format.ts`.

**Standing rules**
- No real-money purchases, publishing, deploying or paid services without the owner's clear yes. Never spend Crystals automatically.
- Ask before large PixelLab spending and before finalizing prices, odds or unlock levels (simulate first).
- Never change existing ids, egg indices or species order, and never edit a shipped migration.
- No Frog Kitchen assets, layouts or look-alikes. No names or designs from other franchises.
- Never put secrets or tokens in the repository or chat.

## 5. PixelLab allowance

- Balance on 2026-12-18: 3,185; on 2026-12-19 **3,116 generations**. Approved and open: the food cart plan above.
- Any further spending needs the owner's approval. Keep at least **2,000** in reserve.
- Log every spend in `game/public/assets/mochi_hollow/manifests/pixellab_jobs.jsonl`.
- The owner signs in to PixelLab; no token is stored in this project.

## 6. Build and test

From `game/` (Node 24+):

```
npm install
npm run typecheck
npm test
npm run build
npm run dev
```

Expected: type check clean, 116/116 tests, build reports "staged 972 assets, 32.7 MB". Optional: `py -3.13 -m unittest discover -s tools -p "test_roster_progress.py"` (6 tests).
If the type check crashes without naming a file, the folder path is too long for Windows: clone to a shorter path.
In development, `hud.devAudit(name)` must return 0 hits for every screen at 375×740.

## 7. Architecture

```
HANDOFF.md, AGENTS.md    start here
game/                    the game
  src/main.ts            Phaser setup: Boot → Splash → Title → World + Hud, Clouds on top
  src/data/              settings only: rarity, biomes, stations, prices, species, egg index
  src/game/              rules with no Phaser drawing
    economy.ts           all game rules and the GameState type
    ledger.ts            every coin and Crystal change goes through here, with unique ids
    clock.ts             game clock that cannot run backwards
    save.ts              save, backup, validation, migrations
    service.ts           the one owner of live state; scenes listen to its events
  src/scenes/            screens (WorldScene = map, HudScene = all panels)
  src/world/             map builder, walking, Mochi behaviour, station views
  src/core/              pixel art loader/actor, settings, ads, asset registry
  src/ui/                theme, text fitting and overlap check, number format
  tests/                 node:test suites
  tools/                 simulators (.ts) and art tools (.py); roster/ = species specs
  docs/                  tracker, balance and pacing reports, previews
  public/assets/         shipped and development art, sound, fonts
work/raw/roster/<biome>/ new art: ref/ (approved concept), front/, idle/
assets/, scripts/, deliverables/   first art pilot and its scripts (history)
inputs/                  original asset packs (source material, never shipped)
```

Flow: `WorldScene` and `HudScene` call `economy.ts` functions on `game.state`, then `game.commit()`, which saves and emits `'changed'`. Only the current biome's art is kept in memory.

Third-party packs and licences: `game/licenses/THIRD_PARTY_SOURCES.md`.

Added since: `src/data/goals.ts` (Phase 6 numbers), `src/game/goals.ts` (its rules), `src/ui/goalPanels.ts` (its panels), `src/data/shipped.ts` + `tools/stage.ts` (what a release contains), `src/core/native.ts` and `src/core/device.ts` (phone behaviour).
