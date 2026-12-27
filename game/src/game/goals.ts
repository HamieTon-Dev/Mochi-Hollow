// Phase 6 rules: Mochipedia facts, daily gift, goals, awards, tutorial and decorations.
// Pure and engine-free. Every reward goes through the ledger and is paid exactly once.
import { FRACTAL } from '../data/fractal.ts';
import { fractalPedia } from './fractal.ts';
import { tr } from '../core/i18n.ts';
import type { Family } from '../data/families.ts';
import { festGiftReady } from './winter.ts';
import { PRODUCTS } from '../data/products.ts';
import { shopDecor } from '../data/decorShop.ts';
import { owns } from './purchases.ts';
import { festSpot, STATUS_BOX, STATUS_Y } from '../world/layout.ts';
import { concertPoints, type Places, placesOf, reaches } from '../data/places.ts';
import { CONCERT } from '../data/venues.ts';
import { isWide } from './town.ts';
import { AWARDS, AWARD_DECOR, DECOR, PACK_DECOR, DECOR_GAP, DECOR_PER_LAND, DECOR_SMALL, GIFTS, GOALS, MIN_COINS_PER_MINUTE, TUTORIAL, TUTORIAL_REWARD, type Award, type AwardMetric, type Metric, type Prize } from '../data/goals.ts';
import { BIOMES } from '../data/biomes.ts';
import { biomeScale } from '../data/biome_scale.ts';
import { LAND_SPECIES, SPECIAL_SPECIES, SPECIES, STAR_SPECIES } from '../data/species.ts';
import { AREAS, LANDS } from '../data/lands.ts';
import { COCO } from '../data/isle.ts';
import { indicesFor, isLand, isReader, landIndex, readerLives, speciesFor, starIndex, winterIndices } from '../data/roster.ts';
import { RARITIES } from '../data/rarity.ts';
import { workstationDef } from '../data/workstations.ts';
import { newId, biomeLevel, capacity, crewCounts, incomePerHour, incubating, residents, rhythmOf, sale, workRate, type GameState, type Goal, type Result } from './economy.ts';
import { credit, debit } from './ledger.ts';

const OK: Result = { ok: true };
const fail = (why: string): Result => ({ ok: false, why });
export const DAY = 86400;
/** Days run on the saved game clock (UTC), which never moves backwards. */
export const dayOf = (s: GameState) => Math.floor(s.clock.simNow / DAY);
/** Weeks start on Monday (day 0 was a Thursday). */
export const weekOf = (s: GameState) => Math.floor((dayOf(s) + 3) / 7);
export const secondsToNextDay = (s: GameState) => (dayOf(s) + 1) * DAY - s.clock.simNow;
export const secondsToNextWeek = (s: GameState) => ((weekOf(s) + 1) * 7 - 3) * DAY - s.clock.simNow;

export type Reward = { coins: number; crystals: number } & Prize;
const worth = (s: GameState, minutes: number, crystals: number): Reward =>
  ({ coins: Math.max(MIN_COINS_PER_MINUTE * minutes, Math.round(incomePerHour(s) * minutes / 60)), crystals });
function pay(s: GameState, txn: string, r: Reward): boolean {
  if (r.coins > 0 && !credit(s.ledger, 'coins', r.coins, `${txn}:coins`)) return false;
  if (r.crystals > 0) credit(s.ledger, 'crystals', r.crystals, `${txn}:crystals`);
  return true;
}

// ------------------------------------------------------------------ Mochipedia
export type PediaEntry = { art: string; name: string; biome: string; tier: number; hatched: number; owned: number; first: number | null; family?: Family };
/** Every species of a biome, in roster order, with what this player knows about it. */
export function pediaFor(s: GameState, biome: string): PediaEntry[] {
  const seen = new Map<string, { hatched: number; first: number }>();
  for (let t = 0; t < RARITIES.length; t++) for (const i of indicesFor(biome, t)) {
    const p = s.pedia[i]; if (!p) continue;
    const art = speciesFor(biome, t, i).art, e = seen.get(art);
    seen.set(art, { hatched: (e?.hatched ?? 0) + p.count, first: Math.min(e?.first ?? Infinity, p.first) });
  }
  const own = new Map<string, number>();
  for (const m of residents(s, biome)) { const art = speciesFor(biome, m.tier, m.index).art; own.set(art, (own.get(art) ?? 0) + 1); }
  const list: PediaEntry[] = (SPECIES[biome] ?? []).map(x => ({ art: x.id, name: x.name, biome, tier: x.tier,
    hatched: seen.get(x.id)?.hatched ?? 0, owned: own.get(x.id) ?? 0, first: seen.get(x.id)?.first ?? null, ...(x.family ? { family: x.family } : {}) }));
  // ReaderGecko is the last of every town's Glitched Encrypted Mochi (owner, 2026-12-23): the last entry of the chapter, counted like the others.
  // One who lives here counts as found here, whichever of his numbers he hatched under.
  if (readerLives(biome)) {
    const x = SPECIAL_SPECIES[0], e = seen.get(x.id), here = residents(s, biome).filter(m => isReader(m.index));
    list.push({ art: x.id, name: x.name, biome, tier: x.tier, hatched: Math.max(e?.hatched ?? 0, here.length), owned: here.length, first: e?.first ?? (here.length ? Math.min(...here.map(m => m.bornAt)) : null) });
  }
  return list;
}
/** The biome's Winter Mochi, in list order, with what this player knows about them. */
export function winterPedia(s: GameState, biome: string): PediaEntry[] {
  if (biome === FRACTAL.id) return fractalPedia(s, true);
  return RARITIES.flatMap((_, t) => winterIndices(biome, t).map(i => { const x = speciesFor(biome, t, i), p = s.pedia[i];
    return { art: x.art, name: x.name, biome, tier: t, hatched: p?.count ?? 0, owned: residents(s, biome).filter(m => m.index === i).length, first: p?.first ?? null }; }));
}
/** Chapter of the Mochi that hatch only from the eggs of the adventure lands. They can live in any biome. */
export const LAND_BOOK = 'lands';
export function landPedia(s: GameState): PediaEntry[] {
  const mine = BIOMES.flatMap(b => residents(s, b.id)).filter(m => isLand(m.index));
  return LANDS.flatMap(l => LAND_SPECIES[l.id].map((x, k) => { const { index } = landIndex(l.id, k), p = s.pedia[index]; return { art: x.id, name: x.name, biome: LAND_BOOK, tier: x.tier, hatched: p?.count ?? 0, owned: mine.filter(m => m.index === index).length, first: p?.first ?? null }; }))
    .concat(STAR_SPECIES.map((x, k) => { const { index } = starIndex(k), p = s.pedia[index]; return { art: x.id, name: x.name, biome: LAND_BOOK, tier: x.tier, hatched: p?.count ?? 0, owned: mine.filter(m => m.index === index).length, first: p?.first ?? null }; }));
}
/** The biome a star Mochi hatches in: the n-th Mochi in the n-th biome. */
export const starHome = (k: number): string => BIOMES[k % BIOMES.length].id;
/** The Mochi of a chapter of the Mochipedia. */
export const chapterOf = (s: GameState, id: string): PediaEntry[] => id === LAND_BOOK ? landPedia(s) : id === FRACTAL.id ? fractalPedia(s) : pediaFor(s, id);
/** What the ones living with you do: total pay, best earner and favourite jobs. */
export function pediaStats(s: GameState, e: PediaEntry) {
  const crews = crewCounts(s), mine = (e.biome === LAND_BOOK ? BIOMES.flatMap(b => residents(s, b.id)) : residents(s, e.biome)).filter(m => speciesFor(m.biome, m.tier, m.index).art === e.art);
  const pays = mine.map(m => { const r = rhythmOf(m.seed); return workRate(s, m, crews) * 3600 * r.workPerCycle / r.cycle; });
  return { total: pays.reduce((x, y) => x + y, 0), best: Math.max(0, ...pays), loves: [...new Set(mine.map(m => m.specialty))], jobs: Math.floor(mine.reduce((x, m) => x + m.jobs, 0)) };
}

// ------------------------------------------------------------------ progress counters
const earned = (s: GameState) => Object.values(s.biomes).reduce((x, b) => x + b.lifetimeIncome, 0);
const counter = (s: GameState, m: Metric): number =>
  m === 'jobs' ? s.stats.jobs : m === 'hatch' ? s.stats.eggsHatched : m === 'upgrades' ? s.stats.upgrades : m === 'pets' ? s.stats.pets : earned(s);

export const petMochi = (s: GameState) => { s.stats.pets++; };

// ------------------------------------------------------------------ daily gift
export const giftReady = (s: GameState) => dayOf(s) > s.goals.gift.day;
export const giftStep = (s: GameState) => s.goals.gift.count % GIFTS.length;
export const giftReward = (s: GameState): Reward => { const g = GIFTS[giftStep(s)]; return worth(s, g.minutes, g.crystals); };
export function claimGift(s: GameState): Reward | null {
  if (!giftReady(s)) return null;
  const r = giftReward(s), day = dayOf(s);
  if (!pay(s, `gift_${day}`, r)) return null;
  s.goals.gift = { day, count: s.goals.gift.count + 1 };
  return r;
}

// ------------------------------------------------------------------ daily and weekly goals
export type Span = 'daily' | 'weekly';
const nice = (n: number) => { const p = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1); return Math.round(n / p) * p; };
const jobsPerHour = (s: GameState) => Object.values(s.mochi).reduce((x, m) => {
  const st = m.home ? s.biomes[m.biome].stations[m.home.split(':')[1]] : null;
  const r = rhythmOf(m.seed); return st ? x + 3600 * r.workPerCycle / r.cycle / workstationDef(st.type).jobSec : x;
}, 0);
function targetFor(s: GameState, span: Span, m: Metric): number {
  const n = GOALS.size[span][m];
  if (m === 'jobs') return nice(Math.max(GOALS.min[span].jobs, jobsPerHour(s) * n));
  if (m === 'earned') return nice(Math.max(GOALS.min[span].earned, incomePerHour(s) * n));
  return n;
}
/** Hatching is only asked for when there is an egg on the way or a free home. */
const canHatch = (s: GameState) => Object.values(s.biomes).some(b => b.unlocked && (incubating(b) > 0 || residents(s, b.id).length < capacity(b)));
function roll(s: GameState, span: Span, period: number): Goal[] {
  const pool = (['jobs', 'earned', 'hatch', 'upgrades', 'pets'] as Metric[]).filter(m => m !== 'hatch' || canHatch(s));
  const start = period % pool.length;   // rotate, so the mix changes every period without a reroll
  return Array.from({ length: GOALS[span].pick }, (_, i) => pool[(start + i * 2) % pool.length]).filter((m, i, all) => all.indexOf(m) === i)
    .map(metric => ({ metric, target: targetFor(s, span, metric), base: counter(s, metric), claimed: false }));
}
export const goalProgress = (s: GameState, g: Goal) => Math.min(g.target, Math.max(0, counter(s, g.metric) - g.base));
export const goalReady = (s: GameState, g: Goal) => !g.claimed && goalProgress(s, g) >= g.target;
export const goalReward = (s: GameState, span: Span): Reward => worth(s, GOALS[span].minutes, GOALS[span].crystals);
export function claimGoal(s: GameState, span: Span, i: number): Reward | null {
  const set = s.goals[span], g = set.list[i];
  if (!g || !goalReady(s, g)) return null;
  const r = goalReward(s, span);
  if (!pay(s, `${span}_${set.period}_${i}`, r)) return null;
  g.claimed = true;
  return r;
}
/** Start new goals when the day or week changes. Finished but unclaimed ones are paid first, never lost. */
export function refreshGoals(s: GameState): { paid: number } {
  let paid = 0;
  for (const span of ['daily', 'weekly'] as const) {
    const period = span === 'daily' ? dayOf(s) : weekOf(s);
    if (period <= s.goals[span].period) continue;
    s.goals[span].list.forEach((_, i) => { if (claimGoal(s, span, i)) paid++; });
    s.goals[span] = { period, list: roll(s, span, period) };
  }
  return { paid };
}

// ------------------------------------------------------------------ awards
function awardCounts(s: GameState): Record<AwardMetric, number> {
  const books = BIOMES.map(b => pediaFor(s, b.id)), known = books.flat().filter(e => e.hatched);
  // the stories told to the end: the beach and the nine areas
  const told: [string, boolean][] = [['beach', (s.isle?.step ?? 0) >= COCO.length], ...AREAS.map((a): [string, boolean] => [a.id, (s.lands?.[a.id]?.step ?? 0) >= a.steps.length])];
  return {
    ...Object.fromEntries(told.map(([id, yes]) => [`story_${id}`, yes ? 1 : 0])), stories: told.filter(x => x[1]).length,
    jobs: s.stats.jobs, earned: earned(s), hatch: s.stats.eggsHatched, upgrades: s.stats.upgrades, pets: s.stats.pets,
    species: known.length, tier: Math.max(-1, ...known.map(e => e.tier)),
    biomes: Object.values(s.biomes).filter(b => b.unlocked).length,
    complete: books.filter(b => b.length > 0 && b.every(e => e.hatched)).length,
    topLevel: Math.max(...BIOMES.map(b => s.biomes[b.id].unlocked ? biomeLevel(s, b.id).level : 0)),
    cards: Object.keys(s.cards.own).length, gifts: s.goals.gift.count, decor: Object.values(s.goals.decor).reduce((x, d) => x + Object.keys(d.placed).length, 0),
  };
}
export type AwardView = Award & { value: number; done: boolean; claimed: boolean };
/** Ready to claim first, then in progress, then claimed. */
export function awards(s: GameState): AwardView[] {
  const c = awardCounts(s), rank = (x: AwardView) => x.claimed ? 2 : x.done ? 0 : 1;
  return AWARDS.map(x => ({ ...x, value: Math.max(0, Math.min(x.goal, c[x.metric])), done: c[x.metric] >= x.goal, claimed: s.goals.awards.includes(x.id) }))
    .sort((x, y) => rank(x) - rank(y));
}
/** biome: a pack from an award holds cards of the biome the player is in. */
export function claimAward(s: GameState, id: string, biome?: string): Reward | null {
  const x = awards(s).find(y => y.id === id);
  if (!x || !x.done || x.claimed) return null;
  const r: Reward = { coins: 0, crystals: x.crystals, pack: x.pack, egg: x.egg, fruit: x.fruit, card: x.card, star: x.star, decor: x.decor }, home = biome && s.biomes[biome]?.unlocked ? biome : Object.values(s.biomes).find(b => b.unlocked)!.id;
  s.goals.awards.push(id);
  if (x.pack !== undefined) s.cards.packs.push({ id: newId(s, 'pack'), biome: home, kind: x.pack, at: s.clock.simNow });
  if (x.egg !== undefined) s.eggs.push({ id: newId(s, 'egg'), biome: home, source: 'gift', at: s.clock.simNow, ...(x.egg > 0 ? { atLeast: x.egg } : {}) });
  if (x.star !== undefined) s.eggs.push({ id: newId(s, 'egg'), biome: starHome(x.star), source: 'gift', at: s.clock.simNow, prize: starIndex(x.star) });   // decorations need nothing saved: a claimed award is what owns them
  if (x.fruit) s.fruit[x.fruit[0]] += x.fruit[1];
  if (x.card && !s.cards.own[x.card]) { s.cards.own[x.card] = 1; s.cards.fresh.push(x.card); }
  return !r.crystals || credit(s.ledger, 'crystals', r.crystals, `award_${id}`) ? r : null;
}
export const claimable = (s: GameState) => ({
  goals: (giftReady(s) ? 1 : 0) + (festGiftReady(s) ? 1 : 0) + [...s.goals.daily.list, ...s.goals.weekly.list].filter(g => goalReady(s, g)).length,
  awards: awards(s).filter(x => x.done && !x.claimed).length,
});

// ------------------------------------------------------------------ tutorial
export const tutorialStep = (s: GameState) => TUTORIAL[s.goals.tutorial.step] ?? null;
const stepDone: Record<typeof TUTORIAL[number]['id'], (s: GameState) => boolean> = {
  egg: s => s.stats.eggsHatched > 0 || incubating(s.biomes[BIOMES[0].id]) > 0,
  hatch: s => s.stats.eggsHatched > 0,
  move: s => s.goals.tutorial.seen.includes('move'),
  crew: s => s.goals.tutorial.seen.includes('crew'),
  coins: s => s.stats.jobs > 0,
  upgrade: s => s.stats.upgrades > 0,
  second: s => Object.values(s.biomes[BIOMES[0].id].stations).filter(st => !workstationDef(st.type).housing && (st.level > 0 || st.timer)).length > 1,
  biomes: s => s.goals.tutorial.seen.includes('biomes'),
  buy: s => Object.values(s.shop).some(spots => Object.values(spots).some(x => x.sold > 0)),
  raise: s => s.stats.eggsHatched > 1,
  offline: s => s.goals.tutorial.seen.includes('offline'),
};
/** Note that a panel was opened. Only the current step counts, so nothing is skipped by accident. */
export function tutorialSeen(s: GameState, id: string): void {
  const t = s.goals.tutorial;
  if (tutorialStep(s)?.id === id && !t.seen.includes(id)) t.seen.push(id);
}
/** Move past finished steps. True if the step changed. */
export function advanceTutorial(s: GameState): boolean {
  const t = s.goals.tutorial, from = t.step;
  for (let cur = tutorialStep(s); cur && stepDone[cur.id](s); cur = tutorialStep(s)) t.step++;
  if (t.step !== from && t.step >= TUTORIAL.length) credit(s.ledger, 'crystals', TUTORIAL_REWARD.crystals, 'tutorial_done');
  return t.step !== from;
}
export const skipTutorial = (s: GameState) => { s.goals.tutorial.step = TUTORIAL.length; };
/** Mochi and Goals appear with the first hatched egg. They must never wait for a hint to be followed: a new save on a PC, whose player passed the hints by, had no Goals button (owner, 2026-12-21). */
export function featureOpen(s: GameState, f: 'mochi' | 'goals'): boolean {
  const step = s.goals.tutorial.step, at = (id: string) => TUTORIAL.findIndex(x => x.id === id);
  return s.stats.eggsHatched > 0 || step >= at(f === 'mochi' ? 'crew' : 'upgrade');
}

// ------------------------------------------------------------------ decorations
export type DecorSlot = { id: string; land: string; name: string; u: number; v: number };
const slotCache = new Map<string, DecorSlot[]>();
/** Fixed decoration spots: the roomiest points of each land, away from stations, play spots and each other. */
export function decorSlots(biome: string, wide: boolean): DecorSlot[] {
  const key = `${biome}:${wide}`, hit = slotCache.get(key); if (hit) return hit;
  const l = placesOf(biome, wide), out = wide ? largeSlots(l) : smallSlots(l); slotCache.set(key, out); return out;
}
/** A few spots stand a little lower, so that even the tallest decoration leaves the name behind it readable. The others are worked out as if they had not moved. */
const LOWER: Record<string, Record<string, number>> = { petal_creek: { 'land1:1': 0.005 }, honey_orchard: { 'land3:1': 0.005 }, starlight_grotto: { 'land1:1': 0.005 }, tide_lagoon: { 'land2:2': 0.018 } };
/** The small town: two spots in every land. */
function smallSlots(l: Places): DecorSlot[] {
  const d = l.def, biome = d.id, { w: W, h: H } = l.field;
  const busy = [d.hatchery, l.machine.capsule, ...(l.cart ? [l.cart] : []), l.shop, ...d.territories.flatMap(t => [...t.plots, ...t.spots])].map(p => ({ u: p.u, v: p.v }));
  const gap = (u: number, v: number) => Math.min(...busy.map(p => Math.hypot((p.u - u) * W, (p.v - v) * H)));
  const out: DecorSlot[] = [];
  for (const t of d.territories) {
    const [u0, v0, u1, v1] = t.region;
    for (let n = 1; n <= DECOR_SMALL; n++) {
      let best = { u: 0, v: 0, g: -1 };
      for (let i = 0; i <= 20; i++) for (let j = 0; j <= 20; j++) {
        const u = u0 + (u1 - u0) * (0.08 + 0.84 * i / 20), v = Math.max(0.05, v0) + (Math.min(0.96, v1) - Math.max(0.05, v0)) * (0.08 + 0.84 * j / 20);
        const g = gap(u, v); if (g > best.g + 1e-9) best = { u, v, g };
      }
      busy.push({ u: best.u, v: best.v });
      out.push({ id: `${t.id}:${n}`, land: t.id, name: `${t.name} ${n}`, u: best.u, v: best.v + (LOWER[biome]?.[`${t.id}:${n}`] ?? 0) });
    }
  }
  return out;
}
/** The large town: up to DECOR_PER_LAND in every land, with room to walk between them. */
function largeSlots(l: Places): DecorSlot[] {
  const d = l.def, biome = d.id, { w: W, h: H } = l.field;   // u and v are not square
  const busy = [...concertPoints(l), ...l.displays, d.hatchery, ...Object.values(l.machine), ...(l.cart ? [l.cart] : []), l.shop, ...d.territories.flatMap(t => [...t.plots, ...t.spots])].map(p => ({ u: p.u, v: p.v }));
  const gap = (u: number, v: number) => Math.min(...busy.map(p => Math.hypot((p.u - u) * W, (p.v - v) * H)));
  // the tallest decoration may cover no building, machine or cart and none of the names under them
  const solid = [...d.territories.flatMap(t => [...t.plots, ...t.spots]), ...Object.values(l.machine), ...(l.cart ? [l.cart] : []), l.shop, ...l.displays], tree = festSpot(biome, true), hub = d.hatchery, c = l.concert!;
  const fits = (u: number, v: number) => solid.every(p => { const x = Math.abs(p.u - u) * W, y = (v - p.v) * H; return x > 290 || y > 325 || y < -235; }) && !(Math.abs(tree.u - u) * W < 300 && (v - tree.v) * H < 270 && (v - tree.v) * H > -320) && !(Math.abs(hub.u - u) * W < 250 && (v - hub.v) * H < 400 && (v - hub.v) * H > -230) && !(Math.abs(c.u - u) * W < CONCERT.w / 2 + 130 && (v - c.v) * H < CONCERT.h / 2 + 230 && (v - c.v) * H > -CONCERT.h / 2 - 30);
  const out: DecorSlot[] = [];
  for (const t of d.territories) {
    const [u0, v0, u1, v1] = t.region, top = Math.max(0.05, v0), low = Math.min(0.96, v1), grid: { u: number; v: number; g: number }[] = [];
    for (let i = 0; i <= 60; i++) for (let j = 0; j <= 24; j++) { const u = u0 + (u1 - u0) * (0.06 + 0.88 * i / 60), v = top + (low - top) * (0.08 + 0.84 * j / 24); if (fits(u, v)) grid.push({ u, v, g: gap(u, v) }); }
    for (let n = 1; n <= DECOR_PER_LAND; n++) {
      const best = grid.reduce((x, p) => p.g > x.g + 1e-9 ? p : x), at = { u: best.u, v: best.v }; if (n > 2 && best.g < DECOR_GAP) break;
      for (const p of grid) p.g = Math.min(p.g, Math.hypot((p.u - at.u) * W, (p.v - at.v) * H)); busy.push(at);
      out.push({ id: `${t.id}:${n}`, land: t.id, name: `${t.name} ${n}`, ...at });
    }
  }
  return out;
}
export const decorDef = (id: string) => DECOR.find(x => x.id === id) ?? PACK_DECOR.find(x => x.id === id) ?? AWARD_DECOR.find(x => x.id === id);
export const decorCost = (biome: string, id: string) => Math.round((DECOR.find(x => x.id === id)?.cost ?? 0) * biomeScale(biome));
const isPack = (id: string) => PACK_DECOR.some(x => x.id === id) || AWARD_DECOR.some(x => x.id === id);
/** Decorations from claimed awards and from bought packs, usable in every biome. */
export const packDecor = (s: GameState): { id: string; name: string; prop: string; scale: number }[] => [...AWARD_DECOR.filter(x => AWARDS.some(a => a.decor === x.id && s.goals.awards.includes(a.id))), ...PACK_DECOR.filter(x => PRODUCTS.some(p => p.decor.includes(x.id) && owns(s, p.id)))];
const book = (s: GameState, biome: string) => s.goals.decor[biome] ??= { owned: [], placed: {} };
export const decorBook = book;
/** Where the Decoration shop stands in a larger town (game/decorShop.ts): one of the decoration spots of the first land, so no other spot moves. Of those, the one nearest the hatchery
 * - that has no other spot right below it (a tall decoration there would stand in front of the hut's name),
 * - where the hut touches no building, machine, name or the Winter tree,
 * - and where the Decorator has a free corner to stand at.
 * The first two spots are left alone, because most towns have something standing there. Once the hut is built nothing else can stand on its spot. */
type Ground = { x0: number; y0: number; x1: number; y1: number };
/** Around the hut's spot, in map pixels: what the roads keep off (the hut, its name and the Decorator at a corner), and where the Decorator's feet are: `x` to one side, `y` down. */
export const HUT_REACH = { l: 205, t: 130, r: 205, b: 86 } as const, HUT_STAND = { x: 150, y: 16 } as const;
/** On which side of each hut's picture the counter is: 1 right, -1 left. The Decorator stands at that corner when it is free. */
export const HUT_COUNTER: Record<string, 1 | -1> = { sprout_meadow: 1, petal_creek: -1, honey_orchard: -1, tide_lagoon: -1, starlight_grotto: 1 };
/** The ground the hut's place is rated on, for tests: every fixed thing with its name, the Winter tree, and every line of words that can stand above a building. */
export function hutGround(biome: string): Ground[] {
  const l = placesOf(biome, true), { w: W, h: H } = l.field, d = l.def;
  const around = (p: { u: number; v: number }, a: number, t: number, r: number, b: number): Ground => ({ x0: p.u * W - a, y0: p.v * H - t, x1: p.u * W + r, y1: p.v * H + b });
  const words = (p: { u: number; v: number }, y: number) => around(p, -STATUS_BOX.x0 + 6, -(y + STATUS_BOX.y0) + 6, STATUS_BOX.x1 + 6, y + STATUS_BOX.y1 + 6);   // a progress bar with its words
  return [...reaches(l).map(k => around(k.at, k.l, k.t, k.r, k.b)), around(festSpot(biome, true), 190, 330, 190, 45),
    around(d.hatchery, 150, 300, 150, -175),   // "12 ready to hatch!" and the hatchery's name, which stand above it
    words(d.hatchery, STATUS_Y.hatchery), ...d.territories.flatMap(t => t.plots.map(p => words(p, STATUS_Y.station))), ...(l.cart ? [words(l.cart, STATUS_Y.cart)] : [])];
}
/** What the hut takes around its spot: its walls with the two lines of words under them, its roof, and the Decorator at one of its front corners. */
export const hutBoxes = (p: { x: number; y: number }): { walls: Ground; roof: Ground; side: (k: 1 | -1) => Ground } => ({
  walls: { x0: p.x - 150, y0: p.y - 190, x1: p.x + 150, y1: p.y + 80 }, roof: { x0: p.x - 95, y0: p.y - 270, x1: p.x + 95, y1: p.y - 190 },   // the roof's tip is thin and counts for nothing
  side: k => ({ x0: p.x + k * HUT_STAND.x - 46, y0: p.y + HUT_STAND.y - 100, x1: p.x + k * HUT_STAND.x + 46, y1: p.y + HUT_STAND.y + 14 }) });
const siteCache = new Map<string, { at: DecorSlot | undefined; sides: (1 | -1)[] }>();
function hutSite(biome: string): { at: DecorSlot | undefined; sides: (1 | -1)[] } {
  const hit = siteCache.get(biome); if (hit) return hit;
  const l = placesOf(biome, true), first = l.def.territories[0].id, all = decorSlots(biome, true), { w: W, h: H } = l.field, mine = all.filter(x => x.land === first), hub = l.def.hatchery;
  const px = (p: { u: number; v: number }) => ({ x: p.u * W, y: p.v * H }), touch = (a: Ground, b: Ground) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
  const things = hutGround(biome);
  const rate = (s: DecorSlot) => {
    // another decoration spot takes room too: a decoration can be 200 wide and 200 tall
    const others = all.filter(x => x !== s), p = px(s), box = hutBoxes(p), free = (g: Ground) => !things.some(k => touch(k, g)) && !others.some(x => { const q = px(x); return touch({ x0: q.x - 100, y0: q.y - 200, x1: q.x + 100, y1: q.y + 30 }, g); });
    return { s, far: Math.hypot(p.x - hub.u * W, p.y - hub.v * H),
      name: !others.some(x => Math.abs(x.u - s.u) * W < 250 && (x.v - s.v) * H > 0 && (x.v - s.v) * H < 340),
      room: free(box.walls) && free(box.roof), sides: ([1, -1] as const).filter(k => free(box.side(k))) };
  };
  const rated = mine.slice(2).map(rate), near = (list: typeof rated) => list.length ? list.reduce((a, b) => b.far < a.far ? b : a) : undefined;
  const best = near(rated.filter(r => r.name && r.room && r.sides.length)) ?? near(rated.filter(r => r.name && r.room)) ?? near(rated.filter(r => r.name)) ?? (mine.length ? rate(mine[mine.length - 1]) : undefined);
  const out = { at: best?.s, sides: best?.sides ?? [] }; siteCache.set(biome, out); return out;
}
export const shopSite = (biome: string): DecorSlot | undefined => hutSite(biome).at;
/** The corners of the hut where the Decorator can stand without touching anything: 1 is the right one, -1 the left one. */
export const shopSides = (biome: string): (1 | -1)[] => hutSite(biome).sides;
/** The corner he stands at: the counter's if it is free, else the free one. */
export const shopSide = (biome: string): 1 | -1 => { const free = shopSides(biome), own = HUT_COUNTER[biome] ?? 1; return free.includes(own) || !free.length ? own : free[0]; };
export const shopBuilt = (s: GameState, biome: string): boolean => !!s.goals.decor[biome]?.shop;
/** The spots a decoration can stand on now: all of them, less the one the Decoration shop took. */
export const freeSlots = (s: GameState, biome: string): DecorSlot[] => { const all = decorSlots(biome, isWide(s, biome)), hut = shopBuilt(s, biome) ? shopSite(biome)?.id : undefined; return hut ? all.filter(x => x.id !== hut) : all; };
export const decorIn = (s: GameState, biome: string) => s.goals.decor[biome] ?? { owned: [], placed: {} };
/** Decorations bought at the Decoration shop that were not looked at in the Decorate menu yet: they carry "New" there, and the Decorate button shows a red marker (owner, 2026-12-22). */
export const decorNews = (s: GameState, biome: string): string[] => s.goals.decor[biome]?.fresh ?? [];
/** The player looked at the Decorate menu and left it: nothing is new any more. True when that changed something. */
export function seenDecor(s: GameState, biome: string): boolean { const d = s.goals.decor[biome]; if (!d?.fresh) return false; delete d.fresh; return true; }
/** Put a decoration in a spot, buying it first if this biome does not own it. null clears the spot. */
export function placeDecor(s: GameState, biome: string, slot: string, id: string | null): Result {
  const b = s.biomes[biome], at = b?.unlocked ? decorSlots(biome, isWide(s, biome)).find(x => x.id === slot) : undefined;
  if (!at || !b.territories.includes(at.land)) return fail(tr('Unlock this land first'));
  if (id === null) { delete book(s, biome).placed[slot]; return OK; }
  if (shopBuilt(s, biome) && shopSite(biome)?.id === slot) return fail(tr('The Decoration shop stands here'));
  const d = book(s, biome), fromShop = shopDecor(id);
  if (fromShop) {   // sold by the Decorator, in its own biome only; bought once, then free to place
    if (fromShop.biome !== biome) return fail(tr('This decoration belongs to another town'));
    if (!d.owned.includes(id)) return fail(tr('Comes from the Decoration shop'));
    d.placed[slot] = id; return OK;
  }
  if (!decorDef(id)) return fail(tr('Unknown decoration'));
  if (isPack(id)) { if (!packDecor(s).some(x => x.id === id)) return fail(AWARD_DECOR.some(x => x.id === id) ? tr('Comes from an award') : tr('Comes with a shop pack')); d.placed[slot] = id; return OK; }
  if (!d.owned.includes(id)) { if (!debit(s.ledger, 'coins', sale(s, decorCost(biome, id)))) return fail(tr('Not enough coins')); d.owned.push(id); }
  d.placed[slot] = id;
  return OK;
}
