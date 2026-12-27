// Development only (?egg): a town that is ready for the hidden egg of Starlight Grotto. Every time the page is loaded it begins anew, so the unlock can be tried again and again.
// Only use it on an address of its own (http://egg.localhost:5188/?egg): the save of that address is replaced.
import { BIOMES } from '../data/biomes.ts';
import { FRACTAL, FRACTAL_MACHINES } from '../data/fractal.ts';
import { TUTORIAL } from '../data/goals.ts';
import { speciesFor } from '../data/roster.ts';
import { claim, newGame, scoreForLevel } from '../game/economy.ts';
import { fractalKinds, fractalPrice, settleFractal } from '../game/fractal.ts';
import { credit } from '../game/ledger.ts';
import { game } from '../game/service.ts';
import { stopTips } from '../game/tips.ts';

/** ?hatch: the meadow is open, its hatchery is good enough for all five eggs, two eggs are ready, a few Mochi of every rarity live there and the first machines work. The date decides about the holiday eggs. */
export function readyForMeadow(): void {
  readyForEgg(); const s = game.state, f = s.fractal, now = s.clock.simNow; f.price = 1; f.openedAt = now; f.level = 16; f.slots = [0, 4].map(t => ({ id: fractalKinds(t)[0].id, startedAt: now - 60, readyAt: now }));
  for (let t = 0; t < 5; t++) for (const x of fractalKinds(t).slice(1, 4)) f.mochi[x.id] = { first: now, count: 1 };
  for (const x of fractalKinds(0, true).slice(0, 2)) f.mochi[x.id] = { first: now, count: 1 }; [6, 4, 3].forEach((level, no) => { f.machines[FRACTAL_MACHINES[no].id] = { level, timer: null }; }); settleFractal(s); credit(s.ledger, 'coins', 1e27, 'dev_hatch'); game.commit();
}
export function readyForEgg(): void {
  const now = game.state.clock.simNow, s = game.state = newGame(now, 25);
  for (const b of BIOMES) {
    const x = s.biomes[b.id]; x.unlocked = true; x.unlockedAt = now; x.bestScore = scoreForLevel(FRACTAL.egg.level); for (const st of Object.values(x.stations)) st.level = 10;
    for (let i = 0; i < 12; i++) { x.hatchery.slots[0] = { id: `inc_egg_${b.id}_${i}`, tier: i % 6, index: i, speciesId: speciesFor(b.id, i % 6, i).id, seed: 7919 * (i + 1), startedAt: now, readyAt: now }; claim(s, b.id, 0); }
  }
  s.goals.tutorial.step = TUTORIAL.length; stopTips(s); credit(s.ledger, 'coins', fractalPrice(s) * 3, 'dev_egg'); s.fractal.price = null;
  game.visit(FRACTAL.egg.biome); game.commit();
}
