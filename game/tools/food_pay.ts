// What cooking pays next to a town's income, measured on a real save (node tools/food_pay.ts <save file>).
// The save file stays on the owner's computer: it is read, never copied or committed.
// For every town it prints the income per minute, how many of each ingredient come in per minute, and for every dish:
// what it sells for today, how many could be cooked per hour from what the town gathers, and what the owner-approved rule would pay.
import fs from 'node:fs';
import { unpackSave } from '../src/game/save.ts';
import { biomeLevel, gatherRate, incomePerHour, residents, rhythmOf } from '../src/game/economy.ts';
import { CART, recipesOf, isFood, recipeDef, type Recipe } from '../src/data/kitchen.ts';
import { cookBonus, cooksFor, dishPrice } from '../src/game/kitchen.ts';

const file = process.argv[2]; if (!file) throw new Error('give the save file');
const s = unpackSave(fs.readFileSync(file, 'utf8')); if (!s || s === 'newer') throw new Error('this save cannot be read');
const short = (n: number) => n >= 1e15 ? n.toExponential(2) : n >= 1e12 ? (n / 1e12).toFixed(2) + 'T' : n >= 1e9 ? (n / 1e9).toFixed(2) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'K' : n.toFixed(0);
/** Raw ingredients one dish takes, with the dishes inside it opened up. */
const raw = (r: Recipe, into: Record<string, number> = {}, times = 1): Record<string, number> => {
  for (const [id, n] of Object.entries(r.needs)) { if (isFood(id)) raw(recipeDef(id), into, times * n); else into[id] = (into[id] ?? 0) + n * times; }
  return into;
};
for (const biome of Object.keys(s.biomes)) {
  if (!s.biomes[biome].unlocked) continue;
  const here = residents(s, biome), perMin = incomePerHour(s, biome) / 60, gather: Record<string, number> = {};
  for (const m of here) { const g = gatherRate(s, m); if (!g) continue; const rh = rhythmOf(m.seed); gather[g.item] = (gather[g.item] ?? 0) + g.perSec * 60 * rh.workPerCycle / rh.cycle; }
  const cook = cooksFor(s, biome)[0], level = biomeLevel(s, biome).level;
  console.log(`\n== ${biome}: level ${level}, ${here.length} Mochi, income ${short(perMin)} a minute; best cook adds ${cook ? Math.round(cookBonus(cook) * 100) : 0}%`);
  console.log('   comes in per minute: ' + Object.entries(gather).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', '));
  console.log('   dish                      opens  units  sells now (perfect)  = income of   a dish every   cooking nonstop adds');
  for (const r of recipesOf(biome)) {
    const need = raw(r), units = Object.values(need).reduce((a, b) => a + b, 0);
    const minutes = Math.max(...Object.entries(need).map(([id, n]) => gather[id] ? n / gather[id] : Infinity));
    const now = dishPrice(s, r, cook, 1);
    console.log(`   ${r.name.padEnd(26)}${String(r.level).padStart(4)}  ${String(units).padStart(5)}  ${short(now).padStart(10)}           ${(perMin ? now / perMin * 60 : 0).toFixed(1).padStart(8)} s   ${Number.isFinite(minutes) ? minutes.toFixed(1).padStart(6) + ' min' : '     never'}   ${Number.isFinite(minutes) && perMin ? '+' + (now / minutes / perMin * 100).toFixed(2) + '%' : ''}${level < r.level ? '  (not open yet)' : ''}`);
  }
}
console.log(`\nA perfect dish pays ${Math.round(CART.skillBonus * 100)}% more than a plain one; the cook adds ${CART.perTier * 100}% per rarity step and ${CART.lovesBaking * 100}% if it loves baking.`);
