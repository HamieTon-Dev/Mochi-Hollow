// The approved numbers of Fractal Meadow, played with the rules of the real game (tools/fractal_sim.ts is the model they were approved with).
//   node tools/fractal_real.ts [player 0-3] [seed]      The same players buy in the same way; the towns' income is added by hand.
import { newGame, advance } from '../src/game/economy.ts';
import { credit } from '../src/game/ledger.ts';
import { FRACTAL_MACHINES, FRACTAL_RARITIES } from '../src/data/fractal.ts';
import { buyFractalEgg, fractalEggPrice, fractalFound, fractalKinds, fractalLeft, fractalUpgradeCost, hatchFractal, machineCost, machineOpen, settleFractal, upgradeFractal, upgradeMachine, fractalFine } from '../src/game/fractal.ts';
import { fractalPerHour, gainOf } from '../src/game/fractalWork.ts';
import { F, N, NAMES, PLAYERS } from './fractal_sim.ts';
const p = PLAYERS[Number(process.argv[2] ?? 0)], s = newGame(Date.UTC(2026, 1, 1) / 1000, Number(process.argv[3] ?? 1) * 7919), f = s.fractal, T0 = s.clock.simNow, coins = () => s.ledger.wallet.coins;
const wait = Math.max(0, F.unlockHours - p.coins / p.income); credit(s.ledger, 'coins', Math.max(0, p.coins - F.unlockHours * p.income)); f.openedAt = T0; settleFractal(s);
const first = [0, 0, 0, 0, 0], done = [0, 0, 0, 0, 0], inc: string[] = []; let away = 0, eggs = 0, ups = 0, day = 0;
for (let k = 0; k < 400 * 144; k++) {
  const h = k / 6; away += 1 / 6; if (away <= 12) credit(s.ledger, 'coins', p.income / 6); advance(s, T0 + (k + 1) * 600, away <= 12 ? Infinity : T0 + k * 600); day = h / 24; const total = fractalPerHour(f) + p.income;
  if ([7, 30, 90].some(d => k === d * 144)) inc.push(total.toExponential(1));
  if (k % 144 >= p.awake * 6 || k % Math.round(p.every * 6)) continue; away = 0; settleFractal(s);
  f.slots.forEach((_, i) => { if (hatchFractal(s, i)) return; });
  FRACTAL_RARITIES.forEach((_, t) => { const n = fractalFound(s, t); if (n && !first[t]) first[t] = day; if (n === N[t] && !done[t]) done[t] = day; }); if (done.every(x => x)) break;
  while (f.slots.includes(null)) {
    const open = [4, 3, 2, 1, 0].filter(t => f.level >= FRACTAL_RARITIES[t].opens && fractalLeft(s, t)), price = (t: number) => fractalEggPrice(s, t), t = open.find(t => price(t) < 3 * total / Math.max(1, f.slots.length / 2)) ?? open.sort((a, b) => price(a) - price(b))[0];
    if (t === undefined || price(t) > coins() * (fractalFound(s, 0) > 5 ? 0.5 : 1)) break; const c = price(t); if (!buyFractalEgg(s, t).ok) break; eggs += c;
  }
  for (let g = 0; g < 30; g++) {
    const c: { cost: number; worth: number; go: () => boolean }[] = [];
    if (!f.timer && f.level < 20) { const cost = fractalUpgradeCost(s); c.push({ cost, worth: cost / (total * 60), go: () => upgradeFractal(s).ok }); }
    FRACTAL_MACHINES.forEach((m, no) => { if (f.machines[m.id]?.timer || !machineOpen(s, no) || f.machines[m.id]?.level >= 50) return; const cost = machineCost(s, no), gain = gainOf(f, no); c.push({ cost, worth: gain > 0 ? Math.min(cost / gain / 240, cost / total / 20) : cost / total / 5, go: () => upgradeMachine(s, no).ok }); });
    const b = c.filter(x => x.cost <= coins() * 0.7 && x.worth < 1).sort((a, b) => a.worth - b.worth)[0]; if (!b || !b.go()) break; ups += b.cost;
  }
}
const d = (x: number) => x ? x.toFixed(x < 10 ? 1 : 0) : '-';
console.log(`${p.name} | wait to unlock ${d(wait)} h | first of each, day ${first.map(d).join(' ')} | all found, day ${done.map((x, t) => `${NAMES[t]} ${d(x)}`).join(' ')} | income d7 d30 d90 ${inc.join(' ')} | eggs ${Math.round(100 * eggs / (eggs + ups))}% | hatchery ${f.level}, machines ${FRACTAL_MACHINES.map(m => f.machines[m.id]?.level ?? 0).join(',')} | save fine ${fractalFine(f)}, ${fractalKinds(0).length}`);
