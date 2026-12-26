// Fractal Meadow on paper: prices, hatch times and earnings before anything is built. A model of its own (the town does not exist in the rules yet).
//   node tools/fractal_sim.ts        Starting points come from tools/fractal_anchor.ts (what players earn at Starlight Grotto level 25).
export const N = [275, 250, 225, 210, 200], NAMES = ['Echo', 'Prism', 'Kaleido', 'Infinite', 'Paradox'];
/** Hours in a fully upgraded hatchery; a new one takes twice as long. */
export const SPEED: Record<string, number[]> = { quick: [4, 7, 11, 18, 30], middle: [6, 10, 18, 30, 48], long: [8, 16, 26, 44, 72] };
export const F = {
  unlockHours: 48,                              // of the player's own earnings
  egg: (process.env.EGGS ?? "1e19,3e20,8e21,2e23,5e24").split(",").map(Number), eggStep: 50, eggPow: 1,   // price = egg * (1 + found of this rarity / step)^pow
  opens: [1, 4, 8, 12, 16],                     // hatchery level that opens a rarity
  slots: [2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6], hatchMax: 20, hatchCost: 1e20, hatchGrowth: 1.75, hatchHours: [2, 1.3, 72],   // first, growth, cap
  prod: [1, 3, 9, 27, 81],
  machines: 8, build: 5e19, buildStep: 6, up: 1.7, yield: 6e18, yieldStep: 3, grow: 1.2, buildHours: [2, 1.28, 72], maxLevel: 50,
  workers: [1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 5], repeat: 0.1,
};
export type P = { name: string; every: number; awake: number; income: number; coins: number };
const own_ = (f: number[]) => f[0] > 5;   // after the first few, half of the purse is kept for machines
const at = <T,>(a: T[], i: number) => a[Math.min(a.length - 1, Math.max(0, i))];
export function play(p: P, speed: number[], seed: number, days = 700) {
  let r = seed; const rnd = () => { r = (r + 0x6d2b79f5) >>> 0; let x = r; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  let coins = p.coins - F.unlockHours * p.income, opened = coins >= 0 ? 0 : -coins / p.income; coins = Math.max(0, coins);
  const found = [0, 0, 0, 0, 0], home = [0, 0, 0, 0, 0], lv = Array(F.machines).fill(0), busy = Array(F.machines).fill(0), slots: ({ t: number; end: number } | null)[] = []; let hl = 1, hb = 0, spentEgg = 0, spentUp = 0;
  const out = { opened, over: 0, first: [0, 0, 0, 0, 0], done: [0, 0, 0, 0, 0], inc: {} as Record<number, number>, worst: 0, eggShare: 0 }; let lastBuy = 0;
  const income = (l = lv) => { const crew: number[] = []; for (let t = 4; t >= 0; t--) for (let i = 0; i < home[t] && crew.length < 40; i++) crew.push(F.prod[t]); let sum = 0, k = 0; for (let m = F.machines - 1; m >= 0; m--) if (l[m]) for (let w = 0; w < at(F.workers, l[m] - 1) && k < crew.length; w++) sum += crew[k++] * F.yield * F.yieldStep ** m * F.grow ** (l[m] - 1); return sum; };
  let away = 0;
  for (let k = 0; k < days * 144; k++) { const h = k / 6;   // whole steps: adding sixths up drifts after a year
    const i = income() + p.income; away += 1 / 6; if (away <= 12) coins += i / 6;   // nobody earns longer than 12 hours away
    if (!out.over && i > 2 * p.income) out.over = h / 24; for (const d of [7, 30, 90, 180]) if (!out.inc[d] && h >= d * 24) out.inc[d] = i;
    if (k % 144 >= p.awake * 6 || k % Math.round(p.every * 6)) continue; away = 0;
    slots.forEach((s, j) => { if (!s || s.end > h) return; slots[j] = null; const own = found[s.t]; if (!out.first[s.t]) out.first[s.t] = h / 24; home[s.t]++; if (own < N[s.t] && !(own && rnd() < F.repeat)) { found[s.t]++; if (found[s.t] === N[s.t]) out.done[s.t] = h / 24; } });
    if (found.every((n, t) => n === N[t])) break;
    const n = at(F.slots, hl - 1); while (slots.length < n) slots.push(null);
    for (let j = 0; j < n; j++) if (!slots[j]) {   // the rarest egg that costs under three hours of earnings, else the plainest one missing
      const open = [4, 3, 2, 1, 0].filter(t => hl >= F.opens[t] && found[t] + slots.filter(s => s?.t === t).length < N[t]), price = (t: number) => F.egg[t] * (1 + found[t] / F.eggStep) ** F.eggPow;
      const t = open.find(t => price(t) < 3 * i / Math.max(1, n / 2)) ?? open.sort((a, b) => price(a) - price(b))[0]; if (t === undefined || price(t) > coins * (own_(found) ? .5 : 1)) continue;
      coins -= price(t); spentEgg += price(t); slots[j] = { t, end: h + speed[t] * 2 * Math.max(.5, 1 - .5 * (hl - 1) / (F.hatchMax - 1)) }; lastBuy = h;
    }
    for (let g = 0; g < 30; g++) {
      const c: { cost: number; worth: number; go: () => void }[] = [];
      if (hl < F.hatchMax && hb <= h) { const cost = F.hatchCost * F.hatchGrowth ** (hl - 1); c.push({ cost, worth: cost / (i * 60), go: () => { hb = h + Math.min(F.hatchHours[2], F.hatchHours[0] * F.hatchHours[1] ** hl); hl++; } }); }
      for (let m = 0; m < F.machines; m++) if (busy[m] <= h && lv[m] < F.maxLevel && (m === 0 || lv[m - 1] >= 3)) { const cost = F.build * F.buildStep ** m * F.up ** lv[m], l = [...lv]; l[m]++; const gain = income(l) - income(); c.push({ cost, worth: gain > 0 ? Math.min(cost / gain / 240, cost / i / 20) : cost / i / 5, go: () => { lv[m]++; busy[m] = h + Math.min(F.buildHours[2], F.buildHours[0] * F.buildHours[1] ** lv[m]); } }); }
      const b = c.filter(x => x.cost <= coins * .7 && x.worth < 1).sort((a, b) => a.worth - b.worth)[0]; if (!b) break; coins -= b.cost; spentUp += b.cost; b.go(); lastBuy = h;
    }
    out.worst = Math.max(out.worst, h - lastBuy);
  }
  out.eggShare = spentEgg / (spentEgg + spentUp); return { ...out, found, hl, lv };
}
export const PLAYERS: P[] = [
  { name: 'Active, lower earner', every: 1 / 6, awake: 16, income: 9e18, coins: 5e19 }, { name: 'Active, higher earner', every: 1 / 6, awake: 16, income: 4e19, coins: 2.8e21 },
  { name: 'Casual, every 2 hours', every: 2, awake: 14, income: 6.5e19, coins: 4e21 }, { name: 'Three visits a day', every: 6, awake: 18, income: 2.5e19, coins: 1e21 }];
if (process.argv[1]?.endsWith('fractal_sim.ts')) for (const [k, sp] of Object.entries(SPEED)) {
  console.log(`\n== ${k}: ${sp.join(' / ')} h  (hatchery alone, six eggs at once: ${Math.round(sp.reduce((a, x, t) => a + x * N[t], 0) / 144)} days)`);
  for (const p of PLAYERS) { const R = [1, 2, 3, 4, 5].map(s => play(p, sp, s * 7919)), m = (f: (r: (typeof R)[0]) => number) => R.map(f).sort((a, b) => a - b)[2], d = (x: number) => x ? x.toFixed(x < 10 ? 1 : 0) : '-';
    console.log(p.name.padEnd(24), 'wait to unlock', d(m(r => r.opened)), 'h | first egg of each, day', N.map((_, t) => d(m(r => r.first[t]))).join(' '), '| rarity finished, day', N.map((_, t) => d(m(r => r.done[t]))).join(' '), '| income d7 d30 d90', [7, 30, 90].map(q => m(r => r.inc[q] ?? 0).toExponential(1)).join(' '), '| doubles day', d(m(r => r.over)), '| idle', d(m(r => r.worst)), 'h | eggs', Math.round(100 * m(r => r.eggShare)) + '%', 'hatchery', R[2].hl, 'machines', R[2].lv.join(',')); }
}
