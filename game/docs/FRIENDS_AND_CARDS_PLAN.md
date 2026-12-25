# Next big update: friends, family eggs, trading cards, wider biomes

Owner's brief, 2026-12-21. Status of each part is kept here. **The owner wants to give input on everything marked INPUT before it is built.**

## 0. Look-alikes
- Avoid anything that looks like a character of another company. No new yellow puppies; make them light brown like a Labrador.
- Boltcorgi becomes **Neonpup** (owner, 2026-12-21; id stays, all special versions too). The owner wants both drawn versions: Neonpup and, as its own Mochi, Glowpup. Done.
- Done: Sunnypup, Seraphpup and Sunnypix are brown (`tools/brown_pups.py`). The owner looked at the other puppies and wants them kept as they are.

## 1. Angel, Fairy and Elemental eggs
- Three new eggs, one per family. Owner picked: Angel = feather and pearl shell with wings and halo; Fairy = wings, flower crown and sparkles around it; Elemental = crystal with a turning ring of four element orbs. Approved. **Done**, see section 56 of the tracker; chances and price are provisional.
- An egg holds only the Mochi of its family **of its own biome** (new tables). Those Mochi come **only** from these eggs, no longer from normal eggs.
- The Egg Merchant sells them more often than a Legendary egg turns up. They sometimes drop in Mochi Push.
- Mochi that players already own stay theirs.
- Every egg in the game cracks open when it hatches (owner, 2026-12-21). Done.

## 2. Trading cards
- Card packs, 3 cards each, one pack per rarity like the eggs (12), designed and animated. INPUT: packs.
- Pack style chosen by the owner on 2026-12-21: **Mochi face on shiny foil**. All 12 drawn (`work/raw/cards/packs`, rarity order) and approved with four changes, made by `tools/make_card_packs.py`; not in the game yet. Next: card designs for the owner to choose from.
- Opening: the player draws a line across the top, the pack tears open, three cards come out.
- Decided 2026-12-21: full picture cards, holographic from Rare up, Glitched Encrypted glitched holo (Glitched later), a card for every Mochi (4,985), Angel, Fairy and Elemental packs, blue 9-pocket binder. BUILT: cards, binder, tearing packs open (tracker 59).
- NEXT: where packs come from and how often. INPUT: odds.
- New button "Mochi Cards" beside Mochi in the bottom menu. It opens a binder like the Mochipedia with every card there is to collect.
- Packs come from: mini games, adventures, visitors who ask for help, Mochi Push, the claw machine, and rarely the capsule machine.
- A display near the top of every biome shows 6 favourite cards. INPUT: its place.

- Built 2026-12-21: symbols on cards and tabs, Mochi Mart pack lanes (owner's numbers), packs as extra prizes in villages, lands, games and fishing (provisional chances, tracker section 60).
- Still to build: packs as a real Mochi Push prize; claw and capsule packs (not asked yet).

## 3. Wider biomes
- Every biome a little wider, with more room for decorations. INPUT: how wide, and where the card display stands.

- Owner, 2026-12-21: more room for Mochi and more space between buildings and objects ("a little crowded" now). After the widening every biome gets a card display station; the owner chooses the spot. Mochi sometimes stop to look at it, and hearts appear above them when cards are displayed.

- Owner, 2026-12-21: after the widening, a little concert stage. Every 1.5 to 3.4 hours (random) a K-pop style Mochi sings the "New game+" song at the mic, with drums, guitar, piano, lights, lasers and stage smoke. The village Mochi gather, cheer with hearts, then slowly go back; they keep earning while away from their stations. The singer walks off down a road, turns and waves. The band could be new Mochi that visit and leave together. The owner decides every step and chooses how the band looks: show options first, build nothing before.

- Concert, more from the owner (2026-12-21): the sun dims to a night look; fog and lights; the player's Mochi hold glow sticks, hearts bounce above their heads and some sing along; game music is off during the concert. Track list: "Wanna Trade?", "Wanna team up?", "1508 Hours Played", "Lost my GBA". At the end the band waves, the Mochi cheer, and the band walks home slowly down the road, waving goodbye.

- Concert: During the concert the clock spins and still shows the time, and its colour cycles through spinning rainbow colours. The owner will upload the four tracks.

- Music sets (owner, 2026-12-21): the owner uploads more tracks that may play at any time in normal play. The concert track list plays only during the concert: an uploaded track that shares its name with a concert track is not played in normal play. Tracks play one at a time with a 5 second gap between them (my reading: this holds for both sets; check when building).

- Concert singer: The singer is named Snow Baby (owner, 2026-12-21, with a photo kept in the session folder as inputs/snow_baby_singer_photo.webp): a small white fluffy dog with long wispy ear fur, big dark eyes and a pinkish brown nose. Model her as a Mochi who sings with her mouth moving to the lyrics. Use the photo for shape and mood; still show the owner designs to pick from.

- The four concert tracks were uploaded 2026-12-21 and are in the repository as work/music/concert/{wanna_trade,wanna_team_up,hours_played_1508,lost_my_gba}.ogg (cover art and tags removed, Opus 64 kbps, 6.3 MB together, 11 min 50 s; made by `tools/make_music.py <ffmpeg> <folder> concert`). They are kept outside game/public on purpose so no release ships them before the concert exists; move them into public/assets/mochi_hollow/music when building it.

## 4. Friends
- Friend button and Friends tab, friend code to share, add friends. INPUT: the owner approves the look of the page.
- Beside every friend: **Send coins** (20 minutes of income, about once a day), **Trade**, **Visit**.
- Trade: a request, then both choose Mochi or cards from what they own; the other one sees the offer and accepts or declines.
- Visit: clouds, the player's name on top, choose one of their biomes, travel there and look around (decorations, progress, Mochi walking). Nothing can be changed or bought. A button travels back to your own biome.

## 5. Online
- Must work in the released game on Google Play, iOS and Google Play Games on PC, with friends across all three.
- Needs a server that keeps friend codes, friendships, gifts, trades and a visitable copy of each biome. The game has none yet. Trades must be settled by the server so nothing is doubled or lost. Owner decision: which service, in whose account.

## Tutorials (owner, 2026-12-21)
First-time tutorials for every feature, each shown once, when the feature first becomes available. Show the owner the wording and the look before building them all.
- Fresh run: building, how income is earned, where more eggs are bought, the egg hatchery.
- A tour of the buttons: what each one does, the collapsed button groups and what is inside them.
- The map: how to open it, clouds go away by paying, 5 biomes under the maps tab.
- Adventure Mode and what opens it; every adventure; every machine; journeys once they open.
- First time in the Mochipedia. First card pack: where the cards live in the card book, rarity cards and biome cards.

## Order
**Owner, 2026-12-21 (latest):** 1. Blue "!" replays (done, tracker 63). 2. Tutorials. 3. Widen every biome horizontally (room for Mochi, the concert place and the card display). 4. Card display and concert stage at spots the owner chooses, then the concert. 5. Push the update (1.9.4) once the concert is built out. The owner is short on usage: few runs, no testing on every screen size unless something looks risky.

Earlier: 1. Family eggs. 2. Card look, packs, binder. 3. Wider biomes and card display. 4. Friends page, then server, gifts, visits and trades.
