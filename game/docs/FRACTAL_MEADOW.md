# Fractal Meadow (parts 1 and 2 are built, 2026-12-26; not released)
Pictures: `fractal-meadow/` in the session folder, made by `work/fractal/*.py` (no PixelLab).
## Decided by the owner
- Appears only when Starlight Grotto is level 25: a faint glowing fractured egg floats near the hatchery and blocks nothing. No hint, badge or goal ever mentions it.
- Tapping it asks to unlock Fractal Meadow. Only then does the town join the list, with a notice.
- 5 rarities of fractal eggs, at least 200 Mochi each, with their own textures, glowing eyes and animations. Holiday fractal eggs too.
- **No "or better" eggs here: the rarity in the slot is exactly the pool it hatches from.**
- Own shape, not the tall rectangle; space, an undiscovered planet. No expansion, no concert. Most normal mechanics; sci-fi machines; very expensive eggs and upgrades.
- Movements are calm and stay with the Mochi. Copies in all directions, dissolving into triangles and a Mochi inside its own belly are out.
- PixelLab only for what the engine cannot draw. Balance 2,067, reserve 2,000: 67 to spend at most.
## Picked by the owner (2026-12-26, second message)
- **Eggs: C**, an egg inside an egg. **Holiday set: approved as shown.** **Mochi: B, lines of light.** **Movement: 1, Dream float** (the other three are not used).
- **Meadow: C, the tiny planet, but larger**, so that everything the town needs has room.
## Waiting for the owner
Hidden egg A/B/C (not picked; planned with B). Planet layout draft 2 approved by the owner 2026-12-26.
## Proposals, not approved
Names Echo, Prism, Kaleido, Infinite, Paradox. Coin scale one more step of 1,000 after Starlight Grotto; prices, times and odds need a simulation first.
## Building notes
- 541 drawn town Mochi are available as bodies: 1,000 fractal Mochi means most bodies appear twice, in different rarities and textures. Ship recipes, paint on the phone (as `paint` in data/species.ts does): the install has no room for 1,000 sheets.
- Needs a new save migration, and the 26 languages.
## How many Mochi (owner, 2026-12-26)
- About as many as the other towns, so more per rarity because there are only five; first rarity about 275 (the owner's rough example).
- Counted in the game: Sprout Meadow 1,161, the other four towns 956 each (about 80 per rarity), plus 36 Winter Mochi each.
- **Proposal:** 275, 250, 225, 210, 200 = 1,160, plus 40 holiday Mochi (8 for each holiday egg).
## Layout draft 1 (`work/fractal/planet.py`, sheets 8 and 9)
Planet 4,000 map pixels across (a small town is 2,160 x 3,840, a large one 5,400 x 3,840). Middle: Hatchery, Egg Merchant, Food Cart, Mochi Arcade, Decoration Hut. Between the two round roads: eight machines. Outer ring: six homes, two rest pools, two sleep nests, two play stars. No concert, no card displays, no expansion.
## Layout draft 2 (owner, 2026-12-26: "not a fan of the roads", "very easy and peaceful on the eyes")
- No roads. Barely visible wandering trails of stardust. Machines and homes stand loosely, not in exact rings.
- Quiet ground without streaks or patterns, plain soft light under buildings, 40 plants instead of 90, 11 trees instead of 14, one pale colour family. The Mochi and the eggs are the brightest things.
## Numbers, proposal 1 (2026-12-26; NOT approved)
Tools: `node tools/fractal_anchor.ts active 1000 400` (the real rules: when level 25 of Starlight Grotto comes) and `node tools/fractal_sim.ts` (a separate model of the new town).
- Starting point: simulated players reach level 25 on day 27 to 42, with 9e18 to 7e19 coins an hour in all towns together. They never use Crystals or ads. `docs/biome_pacing.md` is from before the faster hatching of 2026-12-21 and no longer fits.
- Unlock: 48 hours of the player's own earnings.
- Eggs, first to last of the rarity (price = first x (1 + found / 50)): Echo 1e19 to 6.5e19, Prism 3e20 to 1.8e21, Kaleido 8e21 to 4.4e22, Infinite 2e23 to 1.0e24, Paradox 5e24 to 2.5e25. Open at hatchery level 1, 4, 8, 12, 16 of 20.
- Hatchery 1e20 x 1.75 per level, 2 to 6 eggs at once. Machines: the first 5e19, each next one 6 times dearer (the eighth 1.4e25) and 3 times better; levels cost x 1.7 and earn x 1.2. Rarities work 1, 3, 9, 27, 81 times as well.
- Hours an egg in a full hatchery (twice as long at first): quick 4/7/11/18/30, middle 6/10/18/30/48, long 8/16/26/44/72.
- Whole collection of 1,160: quick 5 months, middle 7, long 10 to 11. First Paradox egg hatched after 7 to 9 weeks in all three. For comparison: Starlight Grotto's hatchery alone needs about 9 months, long 8, middle 5.5, quick 3.5.
- Not modelled: homes and room, food cart, arcade, journeys, holiday eggs, Crystals, ads, town levels.
- **Owner, 2026-12-26: QUICK.** Hatch hours in a full hatchery 4 / 7 / 11 / 18 / 30, the whole collection in about 5 months. The prices above were shown with it; the go-ahead to build with them is asked for.
- **Go-ahead to build, owner 2026-12-26 ("Start building")**, with the shown prices and the doorway egg (B), step by step: 1 hidden egg, unlock window, empty planet; 2 eggs, hatchery, first Mochi; 3 machines, homes, prices; 4 all Mochi and the holiday set; 5 languages, checks, numbers again.
- **Songs (owner):** Floating Through Space, Mochi in space, Fractal Mochi memories, Fractal Quiet mochi memories. Built so that only these four play there and they play nowhere else.
- **Mochipedia (owner, 2026-12-26): "there will need to be a fractal tab, this area of Mochipedia shows all the fractal rarity of Mochi".** Comes with part 2 (`CHAPTERS` in `ui/pediaBook.ts`): the five rarities and the holiday ones. The tab may only show once the meadow is open.
## Part 1 as built
`data/fractal.ts` (places, price rule), `game/fractal.ts` (rules), `world/echoEgg.ts`, `scenes/FractalScene.ts`, `scenes/FractalHud.ts`, `state.fractal` (save version 28), pictures from `work/fractal/bake.py`. The price is set at the first touch. After opening, the egg stays as the way in.

## Part 2 as built
See `DEVELOPMENT_TRACKER.md`, 112. Open for part 3: may Crystals shorten hatching and upgrading here?

## Parts 3 to 5 as built
See `DEVELOPMENT_TRACKER.md`, 113, with the choices that were mine.
