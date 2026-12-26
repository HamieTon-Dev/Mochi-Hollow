// Development only (?egg): a town that is ready for the hidden egg of Starlight Grotto. Every time the page is loaded it begins anew, so the unlock can be tried again and again.
// Only use it on an address of its own (http://egg.localhost:5188/?egg): the save of that address is replaced.
import { BIOMES } from '../data/biomes.ts';
import { FRACTAL } from '../data/fractal.ts';
import { TUTORIAL } from '../data/goals.ts';
import { speciesFor } from '../data/roster.ts';
import { claim, newGame, scoreForLevel } from '../game/economy.ts';
import { fractalPrice } from '../game/fractal.ts';
import { credit } from '../game/ledger.ts';
import { game } from '../game/service.ts';
import { stopTips } from '../game/tips.ts';

export function readyForEgg(): void {
  const now = game.state.clock.simNow, s = game.state = newGame(now, 25);
  for (const b of BIOMES) {
    const x = s.biomes[b.id]; x.unlocked = true; x.unlockedAt = now; x.bestScore = scoreForLevel(FRACTAL.egg.level); for (const st of Object.values(x.stations)) st.level = 10;
    for (let i = 0; i < 12; i++) { x.hatchery.slots[0] = { id: `inc_egg_${b.id}_${i}`, tier: i % 6, index: i, speciesId: speciesFor(b.id, i % 6, i).id, seed: 7919 * (i + 1), startedAt: now, readyAt: now }; claim(s, b.id, 0); }
  }
  s.goals.tutorial.step = TUTORIAL.length; stopTips(s); credit(s.ledger, 'coins', fractalPrice(s) * 3, 'dev_egg'); s.fractal.price = null;
  game.visit(FRACTAL.egg.biome); game.commit();
}
