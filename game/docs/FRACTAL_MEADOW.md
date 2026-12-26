# Fractal Meadow (design stage, 2026-12-26; nothing is in the game)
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
Hidden egg A/B/C (not picked), the eight machines (shown, no comment), the planet's layout.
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
