// Shared simulator core: bots play the REAL rules (src/game/economy.ts).
import {
  advance, biomeLevel, capacity, claim, eggPrice, eggSlots, hatcheryUpgradeCost, incomePerHour, incubate, newGame,
  plotsOf, residents, sale, stationUpgradeCost, unlockTerritory, upgradeHatchery, upgradeStation, type GameState,
} from '../src/game/economy.ts';
import { awards, claimAward, claimGift, claimGoal, refreshGoals } from '../src/game/goals.ts';
import { BIOMES, biomeDef } from '../src/data/biomes.ts';
import { machinesOpen } from '../src/game/machines.ts';
import { capsuleFree, turnCapsule } from '../src/game/capsules.ts';
import { freeItem, vendBuy, vendFreeLeft } from '../src/game/vending.ts';
import { buyPush, drawPrize, payPush, pushPlays } from '../src/game/pusher.ts';
import { PUSHER } from '../src/data/pusher.ts';
import { clawFree, clawGrab, endClaw, startClaw } from '../src/game/claw.ts';
import { buildCart, cartStage, cooksFor, finishCook, recipeOpen, sellFood, startCook, stock } from '../src/game/kitchen.ts';
import { buyEgg, offers } from '../src/game/eggShop.ts';
import { combine, combineWhy, duplicates } from '../src/game/combine.ts';
import { feedEgg, journeyStage, sendJourney, travellers, welcomeJourney } from '../src/game/journey.ts';
import { FRUIT_IDS, isFood, recipeDef, recipesOf, type Recipe } from '../src/data/kitchen.ts';
import { RARITIES } from '../src/data/rarity.ts';
import { workstationDef, WORKSTATIONS } from '../src/data/workstations.ts';
import { BIOME_LEVEL, EGGS, HATCHERY, PITY } from '../src/data/economy.ts';

export type Profile = { id: string; name: string; everySec: number; awakeH: number; eggBias: number; buildBias: number };
export const PROFILES: Profile[] = [
  { id: 'active', name: 'Active (every 10 min, 16 h/day)', everySec: 600, awakeH: 16, eggBias: 1, buildBias: 1 },
  { id: 'casual', name: 'Casual (every 2 h, 14 h/day)', everySec: 7200, awakeH: 14, eggBias: 1, buildBias: 1 },
  { id: 'offline', name: 'Offline-focused (3 visits/day)', everySec: 6 * 3600, awakeH: 18, eggBias: 1, buildBias: 1 },
  { id: 'hatcher', name: 'Hatch-first (every 30 min)', everySec: 1800, awakeH: 16, eggBias: 0.25, buildBias: 1.5 },
  { id: 'builder', name: 'Build-first (every 30 min)', everySec: 1800, awakeH: 16, eggBias: 3, buildBias: 0.6 },
];
export const MAIN = BIOMES[0].id;
export const CHECKPOINTS: [string, number][] = [['15 min', 900], ['1 hour', 3600], ['1 day', 86400], ['1 week', 7 * 86400], ['1 month', 30 * 86400]];
export const LEVEL_MARKS = [5, 10, 15, 20];

export const fmtT = (sec?: number) => sec === undefined || !Number.isFinite(sec) ? '—' : sec < 3600 ? `${Math.round(sec / 60)} min` : sec < 172800 ? `${(sec / 3600).toFixed(1)} h` : `${(sec / 86400).toFixed(1)} d`;
export { num as fmtN } from '../src/ui/format.ts';
export const pct = (xs: number[], p: number) => { const a = [...xs].sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(p * a.length))]; };

/** REWARDS=0 plays without the Phase 6 gift, goals and awards, to compare pacing. Crystals are never spent. */
const REWARDS = process.env.REWARDS !== '0';
function collect(s: GameState): void {
  refreshGoals(s); claimGift(s);
  for (const span of ['daily', 'weekly'] as const) s.goals[span].list.forEach((_, i) => claimGoal(s, span, i));
  for (const x of awards(s)) if (x.done && !x.claimed) claimAward(s, x.id);
}
/** MACHINE=0 plays without the machines. Only what is free is used, and Mochi Push with coins (without its physics: every dropped coin counts as one fallen, a prize for every 12); the claw aims at random; Crystals are never spent. */
const USE_MACHINE = process.env.MACHINE !== '0', USE_PUSH = process.env.PUSH !== '0';
/** KITCHEN=0 plays without cooking, journeys and fruit. DISHES: how many dishes a visit, cooked with middling skill. No ad resets. */
const USE_KITCHEN = process.env.KITCHEN !== '0', DISHES = Number(process.env.DISHES ?? 3), SKILL = 0.6;
function kitchen(s: GameState): void {
  for (const b of Object.values(s.biomes)) {
    if (!b.unlocked) continue;
    welcomeJourney(s, b.id);
    if (journeyStage(s, b.id) === 'home') { const idle = residents(s, b.id).filter(m => !m.home).length, team = travellers(s, b.id, Math.min(10, Math.max(1, idle))); if (team.length && residents(s, b.id).length > 3) sendJourney(s, b.id, team.map(m => m.uid)); }
    b.hatchery.slots.forEach((x, i) => { const k = FRUIT_IDS.find(f => s.fruit[f] > 0); if (x && k) feedEgg(s, b.id, i, k); });
    if (cartStage(s, b.id) === 'open') buildCart(s, b.id);
    if (cartStage(s, b.id) !== 'ready') continue;
    let left = DISHES; const cook = cooksFor(s, b.id)[0]?.uid;
    const make = (r: Recipe): boolean => {
      if (!cook || left <= 0 || !recipeOpen(s, r)) return false;
      for (const [id, n] of Object.entries(r.needs)) { if (isFood(id)) { while (stock(s, id) < n) if (!make(recipeDef(id))) return false; } else if (stock(s, id) < n) return false; }
      if (!startCook(s, r.id, cook).ok) return false;
      finishCook(s, SKILL); left--; return true;
    };
    for (const r of [...recipesOf(b.id)].reverse()) while (left > 0 && make(r)) sellFood(s, r.id);
  }
}
export function act(s: GameState, p: Profile): void {
  if (USE_KITCHEN) kitchen(s);
  if (USE_MACHINE) {
    const at = Object.values(s.biomes).filter(b => b.unlocked).pop()!.id;   // the newest biome pays best
    if (machinesOpen(s)) {
      while (capsuleFree(s) > 0 && turnCapsule(s, at, 'free').ok);
      while (vendFreeLeft(s) > 0 && vendBuy(s, at, freeItem(s, at), 'free').ok);
      while (clawFree(s) > 0 && startClaw(s, at)) { for (let i = 0; i < 3; i++) clawGrab(s, ((s.clock.simNow / 60 + i * 37) % 97) / 97, ((s.clock.simNow / 60 + i * 53) % 89) / 89); endClaw(s); }
      if (USE_PUSH) while (pushPlays(s) > 0 && buyPush(s, 'coins').ok) for (; s.push.coins > 0; s.push.coins--) { payPush(s, at, 'coin', 0); if (++s.push.dropped % PUSHER.prizeEvery === 0) { const p = drawPrize(s, at); payPush(s, at, p.kind, p.tier); } }
    }
  }
  if (REWARDS) collect(s);
  for (const b of Object.values(s.biomes)) if (b.unlocked) b.hatchery.slots.forEach((_, i) => claim(s, b.id, i));
  for (let guard = 0; guard < 300; guard++) {
    const opts: { cost: number; score: number; run: () => boolean }[] = [];
    for (const b of Object.values(s.biomes)) {
      if (!b.unlocked) continue;
      // a player combines spare Mochi (TWINS=0 plays without it)
      if (process.env.TWINS !== '0') for (;;) { const two: string[] = []; for (const m of duplicates(s, b.id)) if (two.length < 2 && !combineWhy(s, b.id, [...two, m.uid])) two.push(m.uid); if (!combine(s, b.id, two).ok) break; }
      const room = residents(s, b.id).length + b.hatchery.slots.filter(Boolean).length < capacity(b);
      for (let i = 0; i < eggSlots(b.hatchery.level); i++) if (!b.hatchery.slots[i] && room) {
        if (s.eggs.some(e => e.biome === b.id)) { opts.push({ cost: 0, score: 0, run: () => incubate(s, b.id, i, [...s.eggs].filter(e => e.biome === b.id).sort((x, y) => (y.atLeast ?? 0) - (x.atLeast ?? 0))[0].id).ok }); continue; }
        // a player takes the best egg on sale they can pay for
        const shop = offers(s, b.id).filter(o => !o.wait), best = shop.filter(o => o.price <= s.ledger.wallet.coins).sort((x, y) => y.price - x.price)[0] ?? shop[0], c = eggPrice(s, b.id);
        if (best) opts.push({ cost: best.price, score: c * p.eggBias, run: () => buyEgg(s, b.id, best.spot).ok });
      }
      if (!b.hatchery.timer) { const c = sale(s, hatcheryUpgradeCost(b.hatchery.level, b.id)); opts.push({ cost: c, score: c * p.buildBias, run: () => upgradeHatchery(s, b.id).ok }); }
      for (const pl of plotsOf(b)) {
        const st = b.stations[pl.id], d = workstationDef(st.type);
        if (!st.timer && st.level < d.maxLevel && biomeLevel(s, b.id).level >= d.unlock.biomeLevel) {
          const c = sale(s, stationUpgradeCost(d, st.level)); opts.push({ cost: c, score: c * p.buildBias, run: () => upgradeStation(s, b.id, pl.id).ok });
        }
      }
      for (const t of biomeDef(b.id).territories) if (!b.territories.includes(t.id) && biomeLevel(s, b.id).level >= t.biomeLevel)
        opts.push({ cost: t.cost, score: t.cost * p.buildBias * 0.8, run: () => unlockTerritory(s, b.id, t.id).ok });
    }
    opts.sort((a, b) => a.score - b.score);
    // save up for the preferred purchase instead of draining coins on trivia
    if (!opts.length || !opts[0].run()) break;
  }
}

export type Snap = { coins: number; spent: number; earned: number; ihr: number; pop: number; hatch: number; level: number; tiers: number[] };
export type Run = { biomes: Record<string, { at: number; pop: number; level: number; ihr: number }>; marks: Record<string, number>; snaps: Record<string, Snap>; maxIdle: number };

export function runOnce(p: Profile, seed: number, days = 30): Run {
  const s = newGame(0, seed);
  const r: Run = { biomes: {}, marks: {}, snaps: {}, maxIdle: 0 };
  let lastSpent = 0, lastSpendAt = 0, cp = 0;
  const step = Math.min(p.everySec, 300);
  for (let t = 0; t <= days * 86400; t += step) {
    advance(s, t);
    const awake = (t % 86400) < p.awakeH * 3600;
    if (awake && t % p.everySec < step) act(s, p);
    if (s.ledger.spent.coins > lastSpent) {
      if (awake) r.maxIdle = Math.max(r.maxIdle, t - lastSpendAt);
      lastSpent = s.ledger.spent.coins; lastSpendAt = t;
    }
    const lv = biomeLevel(s, MAIN).level;
    for (const m of LEVEL_MARKS) if (lv >= m && r.marks[`L${m}`] === undefined) r.marks[`L${m}`] = t;
    if (s.biomes[BIOMES[1].id].unlocked && r.marks.next === undefined) r.marks.next = t;
    while (cp < CHECKPOINTS.length && t >= CHECKPOINTS[cp][1]) {
      const tiers = Array(RARITIES.length).fill(0);
      for (const m of Object.values(s.mochi)) tiers[m.tier]++;
      r.snaps[CHECKPOINTS[cp][0]] = { coins: s.ledger.wallet.coins, spent: s.ledger.spent.coins, earned: s.ledger.lifetime.coins, ihr: incomePerHour(s),
        pop: Object.keys(s.mochi).length, hatch: s.biomes[MAIN].hatchery.level, level: lv, tiers };
      cp++;
    }
  }
  for (const b of Object.values(s.biomes)) if (b.unlocked) r.biomes[b.id] = { at: b.unlockedAt ?? 0, pop: residents(s, b.id).length, level: biomeLevel(s, b.id).level, ihr: incomePerHour(s, b.id) };
  return r;
}

// ------------------------------------------------------------------ scenario knobs
/** Balance knobs the owner approves. Applied by mutating the live config before a run. */
export type Knobs = {
  prodBase: number;          // rarity income multiplier per tier (top tier = prodBase^11)
  upgradeGrowth: number;     // station upgrade cost growth per level
  hatchGrowth: number;       // hatchery upgrade cost growth per level
  homeGrowth: number;        // home upgrade cost growth per level
  eggGrowth: number;         // egg price growth per Mochi in the biome
  luck: number;              // hatchery luck per level
  levelBase: number;         // biome score needed: base * (level-1)^pow
  levelPow: number;
  incomeGrowth: number;      // station income growth per level
  pityRare: number; pityHigh: number; quickBonus: number;   // pity thresholds (0 = off) and quick-hatch progress
};
const ORIGINAL: Knobs = {
  prodBase: RARITIES[1].production / RARITIES[0].production,
  upgradeGrowth: workstationDef('berry_patch').upgrade.costGrowth,
  hatchGrowth: HATCHERY.upgrade.costGrowth,
  homeGrowth: workstationDef('cozy_cottage').upgrade.costGrowth,
  eggGrowth: EGGS.pricePow, luck: EGGS.luckPerLevel,
  levelBase: BIOME_LEVEL.base, levelPow: BIOME_LEVEL.pow,
  incomeGrowth: workstationDef('berry_patch').incomeGrowth,
  pityRare: PITY.rareAt, pityHigh: PITY.highAt, quickBonus: PITY.quickBonus,
};
export const CURRENT: Readonly<Knobs> = { ...ORIGINAL };

/** Showpiece stations (steeper growth) in every biome. */
const STAR = new Set(WORKSTATIONS.filter(w => w.unlock.biomeLevel >= 17).map(w => w.id));
type Mut<T> = { -readonly [K in keyof T]: Mut<T[K]> };
export function applyKnobs(k: Knobs): void {
  RARITIES.forEach((r, i) => { (r as Mut<typeof r>).production = Math.pow(k.prodBase, i); });
  for (const w of WORKSTATIONS) {
    const m = w as Mut<typeof w>;
    if (w.housing) m.upgrade.costGrowth = k.homeGrowth;
    else {
      m.upgrade.costGrowth = STAR.has(w.id) ? k.upgradeGrowth + 0.05 : k.upgradeGrowth;
      m.incomeGrowth = STAR.has(w.id) ? k.incomeGrowth + 0.02 : k.incomeGrowth;
    }
  }
  const num = (o: object) => o as unknown as Record<string, number>;
  num(HATCHERY.upgrade).costGrowth = k.hatchGrowth;
  num(EGGS).pricePow = k.eggGrowth;   // the 1.1 to 1.22 in old balance.ts scenarios meant growth per Mochi, a formula that is gone
  num(EGGS).luckPerLevel = k.luck;
  num(PITY).rareAt = k.pityRare; num(PITY).highAt = k.pityHigh; num(PITY).quickBonus = k.quickBonus;
  num(BIOME_LEVEL).base = k.levelBase; num(BIOME_LEVEL).pow = k.levelPow;
}
