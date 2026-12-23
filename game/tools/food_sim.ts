// What cooking is worth as a town grows (node tools/food_sim.ts [profile] [days] [seed]; FOOD=old plays with the listed prices only; DISHES=n dishes a visit).
// A bot plays the real rules (tools/simcore.ts) and cooks at every visit. At every new level of Sprout Meadow it notes the income a minute and what comes into the pantry a minute.
// Printed: how fast the town grows, the share of all coins that came from cooking, and for every dish its listed price next to minutes of the town's income.
import { advance, biomeLevel, gatherRate, incomePerHour, newGame, residents, rhythmOf } from '../src/game/economy.ts';
import { RECIPES, recipesOf } from '../src/data/kitchen.ts';
import { BIOMES } from '../src/data/biomes.ts';
import { PROFILES, act, MAIN } from './simcore.ts';

const OLD = process.env.FOOD === 'old'; if (OLD) for (const r of RECIPES) r.minutes = 0;
const p = PROFILES.find(x => x.id === (process.argv[2] ?? 'active'))!, days = Number(process.argv[3] ?? 20), seed = Number(process.argv[4] ?? 1000);
const s = newGame(0, seed), at: Record<number, { t: number; perMin: number; pop: number; gather: Record<string, number> }> = {};
const short = (n: number) => n >= 1e15 ? n.toExponential(2) : n >= 1e12 ? (n / 1e12).toFixed(2) + 'T' : n >= 1e9 ? (n / 1e9).toFixed(2) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'K' : n.toFixed(0);
const step = Math.min(p.everySec, 300); let next: number | undefined;
for (let t = 0; t <= days * 86400; t += step) {
  advance(s, t);
  if ((t % 86400) < p.awakeH * 3600 && t % p.everySec < step) act(s, p);
  if (next === undefined && s.biomes[BIOMES[1].id].unlocked) next = t;
  const lv = biomeLevel(s, MAIN).level;
  if (!at[lv]) {
    const gather: Record<string, number> = {};
    for (const m of residents(s, MAIN)) { const g = gatherRate(s, m); if (!g) continue; const rh = rhythmOf(m.seed); gather[g.item] = (gather[g.item] ?? 0) + g.perSec * 60 * rh.workPerCycle / rh.cycle; }
    at[lv] = { t, perMin: incomePerHour(s, MAIN) / 60, pop: residents(s, MAIN).length, gather };
  }
}
const levels = Object.keys(at).map(Number), near = (lv: number) => at[levels.filter(l => l >= lv)[0] ?? levels[levels.length - 1]], hours = (lv: number) => at[lv] ? (at[lv].t / 3600).toFixed(1) + ' h' : 'not reached';
console.log(`${p.name}, ${days} days, ${OLD ? 'LISTED PRICES ONLY (as before 2026-12-23)' : 'dishes follow income'}, ${process.env.DISHES ?? 3} dishes a visit`);
console.log(`Sprout Meadow level 10 after ${hours(10)}, 20 after ${hours(20)}, 30 after ${hours(30)}, 40 after ${hours(40)}, 50 after ${hours(50)}; ${BIOMES[1].name} opens after ${next === undefined ? 'more than ' + days + ' days' : (next / 3600).toFixed(1) + ' h'}`);
console.log(`coins from cooking: ${short(s.kitchen.earned)} of ${short(s.ledger.lifetime.coins)} earned in all (${(100 * s.kitchen.earned / s.ledger.lifetime.coins).toFixed(1)}%)`);
if (process.env.TABLE !== '0') {
  console.log('\nlevel  after      Mochi  income a minute   comes in a minute');
  for (const lv of levels.filter(l => l % 5 === 0 || l < 5)) { const x = at[lv]; console.log(`${String(lv).padStart(5)}  ${(x.t / 3600).toFixed(1).padStart(6)} h  ${String(x.pop).padStart(5)}  ${short(x.perMin).padStart(12)}      ${Object.entries(x.gather).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', ')}`); }
  console.log('\ndish                      opens   listed   minutes   worth when it opens   at level 20   at level 30   at level 50');
  for (const r of recipesOf(MAIN)) {
    const w = (lv: number) => short(Math.max(r.price, r.minutes * near(lv).perMin)).padStart(9);
    console.log(`${r.name.padEnd(26)}${String(r.level).padStart(4)}  ${short(r.price).padStart(7)}   ${String(r.minutes).padStart(6)}   ${w(r.level)}            ${w(20)}     ${w(30)}     ${w(50)}`);
  }
}
