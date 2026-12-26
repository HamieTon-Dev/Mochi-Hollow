// When does a player reach Starlight Grotto level 25 (the hidden egg of Fractal Meadow), and what do they own then?  node tools/fractal_anchor.ts <profile> <seed> <days>
import { act, PROFILES } from './simcore.ts';
import { advance, biomeLevel, incomePerHour, newGame, residents } from '../src/game/economy.ts';
const [id, seed, days] = [process.argv[2], Number(process.argv[3]), Number(process.argv[4])], p = PROFILES.find(x => x.id === id)!, s = newGame(0, seed), B = 'starlight_grotto', t0 = Date.now();
const seen: Record<number, object> = {}, step = Math.min(p.everySec, 600);
for (let t = 0; t <= days * 86400 && Date.now() - t0 < 520000; t += step) {
  advance(s, t); if ((t % 86400) < p.awakeH * 3600 && t % p.everySec < step) act(s, p);
  const b = s.biomes[B]; if (!b.unlocked) continue; const l = biomeLevel(s, B).level;
  for (const k of [1, 10, 15, 20, 25, 30]) if (l >= k && !seen[k]) { seen[k] = {}; console.log(JSON.stringify({ id, seed, lv: k, day: +(t / 86400).toFixed(1), all: incomePerHour(s), here: incomePerHour(s, B), coins: s.ledger.wallet.coins, pop: residents(s, B).length, hatch: b.hatchery.level, found: new Set(residents(s, B).map(m => m.index)).size })); }
  if (seen[30]) break;
}
console.log(JSON.stringify({ id, seed, end: +(s.clock.simNow / 86400).toFixed(1), lv: s.biomes[B].unlocked ? biomeLevel(s, B).level : 0, all: incomePerHour(s) }));
