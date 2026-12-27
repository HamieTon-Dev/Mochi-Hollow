// Mochi Hollow idle economy: pure, deterministic, engine-free.
// The game, offline catch-up, tests and the simulator all run these exact rules.
// Rewards never depend on animations. All times are seconds.
import { tr } from '../core/i18n.ts';
import type { CardState } from './cards.ts';
import { newStore, type StoreState } from './purchases.ts';
import { RARITIES, TIER_COUNT } from '../data/rarity.ts';
import { BIOMES, biomeDef, type Plot } from '../data/biomes.ts';
import { biomeBuildSec, biomeHatchSec, biomeScale } from '../data/biome_scale.ts';
import { workstationDef, type JobAction, type WorkstationDef } from '../data/workstations.ts';
import { ACTIVITY, ADS, BIOME_LEVEL, BUILD, CRYSTAL, EGGS, HATCHERY, MOCHI_ATTRS, OFFLINE, PITY, READER_GECKO_BUILD, READER_GECKO_SHARE, REPEAT_CHANCE, START } from '../data/economy.ts';
import { familyOf, indicesFor, isReader, isStar, isWinter, READER_GECKO, readerIndex, readerLives, speciesFor, winterIndices } from '../data/roster.ts';
import { starCard } from '../data/goals.ts';
import { FAMILIES, FAMILY_EGG_WIN, eggOfFamily, familyOfEgg, type Family } from '../data/families.ts';
import { WINTER, winterAt } from '../data/winter.ts';
import { fractalPerHour, nextDue } from './fractalWork.ts';
import { credit, debit, newLedger, type LedgerState } from './ledger.ts';
import { GATHER, type FruitId } from '../data/kitchen.ts';
import { newClock, observe, type ClockState } from './clock.ts';

export const SAVE_VERSION = 30;
export type Activity = 'work' | 'play' | 'rest' | 'sleep';

/** builders: Mochi uids helping (visual + recorded speed-up); optional for older saves. */
export type Timer = { startedAt: number; endsAt: number; builders?: string[]; speed?: number };
export type Attrs = { productivity: number; construction: number; speed: number; luck: number };
export type Mochi = {
  uid: string; index: number; speciesId: string; name: string; biome: string; tier: number; seed: number;
  attrs: Attrs; specialty: JobAction; home: string | null; pinned: boolean; bornAt: number; jobs: number;
};
export type Incubation = { id: string; tier: number; index: number; speciesId: string; seed: number; startedAt: number; readyAt: number;
  /** Fruit eaten (one per egg). prize: its Mochi was known before warming, so fruit never changes it. */ fed?: FruitId; prize?: true };
export type StationState = { id: string; plot: string; type: string; level: number; timer: Timer | null };
export type Pity = { rare: number; high: number };
export type HatcheryState = { id: string; level: number; timer: Timer | null; slots: (Incubation | null)[];
  /** Eggs since the last Rare+ / Legendary+ (pity progress). */
  pity: Pity };
export type BiomeState = {
  id: string; unlocked: boolean; unlockedAt: number | null;
  /** Permanent progression (high-water mark): never decreases. */
  bestScore: number;
  lifetimeIncome: number; territories: string[]; /** Grown into a large town (game/town.ts). */ wide?: boolean;
  stations: Record<string, StationState>; hatchery: HatcheryState;
};
/** prize: an egg whose Mochi is already known (from the old slot machine). Every other egg is a surprise decided when it is warmed. */
export type EggItem = { id: string; biome: string; source: 'starter' | 'drop' | 'gift' | 'machine' | 'shop' | 'winter' | 'pack' | 'combine' | 'land'; /** The land of Adventure Mode it comes from (data/lands.ts); such an egg always has a prize. */ land?: string; /** Holds a Winter Mochi; warms only during the fest. */ winter?: true; at: number; /** Lowest rarity tier inside (better eggs from the merchant). */ atLeast?: number; /** An Angel, Fairy or Elemental egg: holds only Mochi of that family. */ family?: Family; prize?: { tier: number; index: number } };
/** Ingredients in fractions, foods as the sale price of each dish. cooking: paid for, not served yet. carts: biome -> when its food cart is built. */
export type KitchenState = { pantry: Record<string, number>; foods: Record<string, number[]>; carts: Record<string, number>; cooking: { recipe: string; cook: string } | null;
  cooked: Record<string, number>; earned: number; lastCook: string | null };
export const newKitchen = (): KitchenState => ({ pantry: {}, foods: {}, carts: {}, cooking: null, cooked: {}, earned: 0, lastCook: null });
/** pins: jobs the player had chosen, given back on return. The gift is fixed at departure. day/resets: ad resets used. */
export type Trip = { uids: string[]; pins: Record<string, string>; startedAt: number; endsAt: number; coins: number; crystals: number; fruit: Record<FruitId, number>; /** Found a treasure chest: what was in it, on top of the rest. */ chest?: Chest };
export type Chest = { coins: number; fruit: Record<FruitId, number>; items: Record<string, number> };
/** rest: when each Mochi that travelled may go again. */
export type JourneyBook = { trip: Trip | null; rest?: Record<string, number> };
export const newFruit = (): Record<FruitId, number> => ({ common: 0, gold: 0, glitched: 0 });
/** One prize in the Bunny Claw pit: an egg of a rarity, a coin bag, or a pack of Mochi fruit (n pieces). x runs 0..1 across the pit, z 0..1 from the front glass to the back wall.
 * The pit is a pile: prizes lie in stacks (col across, row deep), lvl 0 at the bottom, and only the top one of a stack can be grabbed. */
export type ClawEgg = { id: number; kind: 'egg' | 'coins' | 'fruit' | 'gold'; tier: number; n: number; x: number; z: number; col: number; row: number; lvl: number };
/** A prize already won: coins holds the amount paid, fruit the pieces. */
export type ClawWin = { kind: ClawEgg['kind']; tier: number; n: number };
export type ClawPlay = { biome: string; eggs: ClawEgg[]; left: number; won: ClawWin[] };
export type ClawState = { day: number; used: number; bought: number; plays: number; play: ClawPlay | null };
/** Mochi Vending. lanes: `biome:item` -> n sold since the lane was last full, and when a sold-out lane is full again (0 = not sold out). day/used: the free pack of the day. */
export type VendState = { day: number; used: number; buys: number; /** c: packs of a card lane paid with coins since it was filled. */ lanes: Record<string, { n: number; at: number; c?: number }>; /** When the next free card pack is ready (missing: now). */ packAt?: number };
/** Mochi Capsules. used: free turns taken, all back at freeAt. dry: turns since the last Forged or rarer egg; due: the turn that brings one for sure (0 = not drawn yet). */
export type CapsState = { used: number; freeAt: number; turns: number; dry: number; due: number };
/** Mochi Push. full: when all coin plays are back; coins: bought and not dropped yet; dropped: ever, for the next prize; pile: what lies in the machine (kind, x, z, height, egg rarity), null = never opened. */
export type PushState = { full: number; coins: number; dropped: number; plays: number; pile: number[][] | null; /** Free stacks won and not dropped yet, and the game time from which quick coins count again. */ stacks?: number; stackAt?: number };
export const newPush = (): PushState => ({ full: 0, coins: 0, dropped: 0, plays: 0, pile: null });
export const newCaps = (): CapsState => ({ used: 0, freeAt: 0, turns: 0, dry: 0, due: 0 });
export const newVend = (): VendState => ({ day: -1, used: 0, buys: 0, lanes: {} });
export const newClaw = (): ClawState => ({ day: -1, used: 0, bought: 0, plays: 0, play: null });
export type OfflineReport = { id: string; away: number; credited: number; coins: number; jobs: number; eggsReady: number; finished: string[] };
/** used: ads rewarded this round. readyAt: game time the next round opens (null = round open). watched: all-time count. */
export type AdState = { used: number; readyAt: number | null; watched: number };
export const newAds = (): AdState => ({ used: 0, readyAt: null, watched: 0 });
/** One daily or weekly goal: progress is the counter now minus `base`. */
export type Goal = { metric: 'jobs' | 'earned' | 'hatch' | 'upgrades' | 'pets'; target: number; base: number; claimed: boolean };
/** Phase 6 state; the rules live in goals.ts. `day` and `period` are the last one handled (-1 = none yet). */
export type GoalState = {
  gift: { day: number; count: number };
  daily: { period: number; list: Goal[] }; weekly: { period: number; list: Goal[] };
  awards: string[];
  tutorial: { step: number; seen: string[] };
  /** shop: the Decoration shop of this biome, once built (game/decorShop.ts). Older saves do not have it. */
  decor: Record<string, { owned: string[]; placed: Record<string, string>; shop?: import('./decorShop.ts').DecorShopState; /** Bought at the Decoration shop and not yet looked at in the Decorate menu: they carry "New" there. */ fresh?: string[] }>;
};
export const newGoals = (): GoalState => ({ gift: { day: -1, count: 0 }, daily: { period: -1, list: [] }, weekly: { period: -1, list: [] },
  awards: [], tutorial: { step: 0, seen: [] }, decor: {} });
export type GameState = {
  version: number; createdAt: number; clock: ClockState; ledger: LedgerState; store: StoreState; rng: number; nextId: number;
  biomes: Record<string, BiomeState>; mochi: Record<string, Mochi>; eggs: EggItem[];
  pedia: Record<string, { first: number; count: number }>;
  drops: { day: number; count: number };
  stats: { jobs: number; eggsHatched: number; upgrades: number; pets: number };
  pendingOffline: OfflineReport | null;
  /** Friends (core/friendsApi.ts): who this save is to the friends server, its friend code, and the nicknames the player gave their friends (kept only here). Made when the Friends page is first opened. */
  social?: { id: string; key: string; code?: string; names: Record<string, string>;
    /** Trades that wait (game/friendTrades.ts), by the trade's id: the friend's code, whether I asked, and what I set aside for it. Those Mochi and card copies are out of the town and the card book until the trade ends. */
    trades?: Record<string, { with: string; mine: boolean; at: number; mochi: Mochi[]; cards: string[] }> };
  ads: AdState;
  goals: GoalState;
  claw: ClawState;
  vend: VendState;
  caps: CapsState;
  push: PushState;
  adv: AdvState;
  isle: IsleState;
  /** Places of Adventure Mode after the Beach (game/lands.ts), friendship points of their people, and eggs laid per land. */
  lands: Record<string, LandState>; friends: Record<string, number>; landEggs: Record<string, number>;
  kitchen: KitchenState;
  journeys: Record<string, JourneyBook>;
  fruit: Record<FruitId, number>;
  /** Egg merchant, per biome and spot: eggs sold there so far, and when the next one is out. */
  shop: Record<string, Record<number, { sold: number; readyAt: number }>>;
  winter: WinterState;
  /** Trading cards and unopened packs (game/cards.ts). */
  cards: CardState;
  /** The next concert (game/concert.ts). Missing until there is a larger town. */
  concert?: { next: number; played: number; soon?: boolean };
  /** The hidden town (game/fractal.ts): what was asked for it, and when it was opened. */
  fractal: FractalState;
};
/** An egg in the meadow's hatchery. Who is inside is settled when it is laid in. */
export type FractalEgg = { id: string; startedAt: number; readyAt: number };
export type FractalState = { price: number | null; openedAt: number | null; /** The meadow's hatchery. */ level: number; timer: { startedAt: number; endsAt: number } | null; slots: (FractalEgg | null)[]; /** Fractal Mochi that live there, by id: when the first came, and how many. */ mochi: Record<string, { first: number; count: number }>; /** Its machines (data/fractal.ts), once building one has begun. */ machines: Record<string, { level: number; timer: { startedAt: number; endsAt: number } | null }> };
export const newFractal = (): FractalState => ({ price: null, openedAt: null, level: 1, timer: null, slots: [null, null], mochi: {}, machines: {} });
export const newCards = (): CardState => ({ own: {}, fresh: [], packs: [], opened: 0 });
export type WinterState = { /** Year of the last fest whose gift was taken. */ gift: number; /** Per biome: when the next Winter egg is out. */ shop: Record<string, number> };
export const newWinter = (): WinterState => ({ gift: 0, shop: {} });
/** Adventures (game/adventures.ts). npc and village are places in the lists of data/adventures.ts; seed draws the village and its tasks. */
export type AdvVisit = { npc: number; village: number; seed: number; /** Which road, taken modulo the roads there are. */ road: number; until: number };
export type AdvTrip = { biome: string; npc: number; village: number; seed: number; /** uid of the Mochi that leads. */ lead: string; at: number; pos: [number, number] | null;
  /** Per task: things found, one bit each, and whether the final job is done. */ got: number[]; made: boolean[] };
export type AdvState = { /** Per biome: when the next visitor comes, and who is there. */ next: Record<string, number>; here: Record<string, AdvVisit>; visits: number; done: number; trip: AdvTrip | null; };
export const newAdv = (): AdvState => ({ next: {}, here: {}, visits: 0, done: 0, trip: null });
/** Paradise Island (game/isle.ts). Nothing here is ever taken away. */
export type IsleState = { hearts: number; /** Friendship with Captain Coco. */ points: number; /** Step of the story, and what was found in it (bits, or a number for fish). */ step: number; got: number;
  /** Fish caught per kind, casts so far, and what is on the line. */ fish: Record<string, number>; casts: number; line: string | null; ask: { day: number; kind: 'shells' | 'fish'; got: number; done: boolean } | null;
  /** The Mochi that goes, and where it was left. */ lead: string | null; pos: [number, number] | null;
  /** Captain Coco's errand that is done again now, and how many were. */ again?: { k: number; step: number; got: number } | null; agains?: number;
  /** Eggs from errands done again, in every land: chances drawn so far, and how many eggs came today. */ reEggs?: { rolls: number; day: number; today: number } };
export const newIsle = (): IsleState => ({ hearts: 0, points: 0, step: 0, got: 0, fish: {}, casts: 0, line: null, ask: null, lead: null, pos: null });
/** One place: step of its story and what was found in it (bits, or a number), best game level and games won, the wish of the day and wishes granted, neighbors hatched, eggs picked up (bits), and where the Mochi was left. */
export type LandState = { step: number; got: number; best: number; plays: number; wish: { day: number; i: number; got: number; done: boolean } | null; wishes: number; pop: number; eggs: number; pos: [number, number] | null; /** The others who live there (Area.sides), by the id of the person: step of their story, what was gathered, best level of their game, games played. */ sides?: Record<string, SideState>; /** The errand that is done again now, and how many were done again for each person. */ again?: Again | null; agains?: Record<string, number> };
export type SideState = { step: number; got: number; best: number; plays: number };
/** An errand that is done again: whose (id of the person), which of theirs (counts up for ever), how far. */
export type Again = { who: string; k: number; step: number; got: number };
export const newLand = (): LandState => ({ step: 0, got: 0, best: 0, plays: 0, wish: null, wishes: 0, pop: 0, eggs: 0, pos: null });
export type Result = { ok: true } | { ok: false; why: string };
const fail = (why: string): Result => ({ ok: false, why });
const OK: Result = { ok: true };

// ------------------------------------------------------------------ random
const mulberry = (a: number) => {
  let t = (a + 0x6d2b79f5) >>> 0;
  const out = () => { t = (t + 0x6d2b79f5) >>> 0; let x = t; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  return out;
};
/** Draw from the saved RNG stream (so results never re-roll on reload). */
export function rand(s: GameState): number { const r = mulberry(s.rng)(); s.rng = (s.rng + 0x9e3779b9) >>> 0; return r; }
export const newId = (s: GameState, prefix: string) => `${prefix}_${(s.nextId++).toString(36).padStart(6, '0')}`;
const id = newId;
const byLevel = (arr: readonly number[], level: number) => arr[Math.min(arr.length, Math.max(1, level)) - 1];
const lerp = (r: readonly number[], t: number) => r[0] + (r[1] - r[0]) * t;

// ------------------------------------------------------------------ definitions helpers
export const plotsOf = (b: BiomeState): Plot[] =>
  biomeDef(b.id).territories.filter(t => b.territories.includes(t.id)).flatMap(t => t.plots);
export const residents = (s: GameState, biome: string) => Object.values(s.mochi).filter(m => m.biome === biome);
/** Out on a journey: no job, no building, not on the map. */
export const isAway = (s: GameState, uid: string) => Object.values(s.journeys).some(j => j.trip?.uids.includes(uid));
export const incubating = (b: BiomeState) => b.hatchery.slots.filter(Boolean).length;
export const housingOf = (type: string, level: number) => {
  const h = workstationDef(type).housing;
  const k = Math.max(0, level - (h?.more ?? 0)); return h && level > 0 ? h.base + h.perLevel * (level - 1) + k * (k + 1) / 2 : 0;
};
export const capacity = (b: BiomeState) =>
  biomeDef(b.id).population + biomeDef(b.id).territories.filter(t => b.territories.includes(t.id)).reduce((a, t) => a + t.population, 0)
  + Object.values(b.stations).reduce((a, st) => a + housingOf(st.type, st.level), 0);

// ------------------------------------------------------------------ Winter Mochi Fest
/** The fest year while it runs, else null. */
export const fest = (s: GameState): number | null => winterAt(s.clock.simNow);
/** What something costs in coins today: less during the fest. Every coin price shown or paid goes through here once. */
export const sale = (s: GameState, coins: number): number => fest(s) === null ? coins : Math.ceil(coins * (1 - WINTER.coinsOff));
/** Mochi that make normal eggs dearer. Winter Mochi never do. */
const counted = (s: GameState, biome: string) => residents(s, biome).filter(m => !isWinter(m.index)).length + s.biomes[biome].hatchery.slots.filter(x => x && !isWinter(x.index)).length;

// ------------------------------------------------------------------ eggs & hatchery
export const eggSlots = (level: number) => byLevel(HATCHERY.slotsByLevel, level);
/** The lowest rarity a normal egg can still hold here. */
export const lowestTier = (s: GameState, biome: string): number => { const done = finishedTiers(s, biome); let t = 0; while (t < TIER_COUNT - 1 && done.has(t)) t++; return t; };
export const eggPrice = (s: GameState, biome: string) =>
  sale(s, Math.round(biomeScale(biome) * EGGS.cost * Math.pow(EGGS.pricePerTier, lowestTier(s, biome)) * Math.pow(1 + Math.min(EGGS.priceMaxCount, counted(s, biome) + s.eggs.filter(x => x.biome === biome && x.source === 'shop').length) / EGGS.priceStep, EGGS.pricePow)));
export const incubationTime = (tier: number, hatcheryLevel: number, biome: string) => biomeHatchSec(biome,
  Math.round(RARITIES[tier].incubationSec * Math.max(HATCHERY.minTimeFactor, 1 - HATCHERY.speedPerLevel * (hatcheryLevel - 1))), tier, TIER_COUNT);

export function eggOdds(hatcheryLevel: number): number[] {
  const luck = 1 + EGGS.luckPerLevel * (hatcheryLevel - 1);
  const w = RARITIES.map((r, t) => hatcheryLevel >= r.unlockHatcheryLevel ? r.weight * Math.pow(luck, t) : 0);
  const sum = w.reduce((a, b) => a + b, 0);
  return w.map(x => x / sum);
}
export const hatcheryUpgradeCost = (level: number, biome: string) => Math.round(biomeScale(biome) * HATCHERY.upgrade.costBase * Math.pow(HATCHERY.upgrade.costGrowth, level - 1));
export const hatcheryUpgradeSec = (level: number, biome: string) => biomeBuildSec(biome, Math.round(HATCHERY.upgrade.secBase * Math.pow(HATCHERY.upgrade.secGrowth, level - 1)));

// ------------------------------------------------------------------ stations
export const stationWorkers = (d: WorkstationDef, level: number) => level <= 0 ? 0 : byLevel(d.workersByLevel, level);
export const jobIncome = (d: WorkstationDef, level: number) => d.baseIncome * Math.pow(d.incomeGrowth, level - 1);
export const stationUpgradeCost = (d: WorkstationDef, level: number) =>
  level === 0 ? d.build.cost : Math.round(d.upgrade.costBase * Math.pow(d.upgrade.costGrowth, level));
export const stationUpgradeSec = (d: WorkstationDef, level: number) =>
  biomeBuildSec(d.biomes[0], level === 0 ? d.build.sec : Math.round(d.upgrade.secBase * Math.pow(d.upgrade.secGrowth, level)));
export const visualStage = (d: WorkstationDef, level: number) => [...d.stages].reverse().find(st => level >= st.minLevel) ?? d.stages[0];
/** What finishing a timer costs now. The player's very first egg always costs the minimum, so the starting Crystal covers it. */
export const skipCost = (s: GameState, timer: Timer, egg = false) =>
  egg && s.stats.eggsHatched === 0 ? CRYSTAL.minCost : crystalSkipCost(timer.endsAt - s.clock.simNow);
export const crystalSkipCost = (secondsLeft: number) => Math.max(CRYSTAL.minCost, Math.ceil(Math.max(0, secondsLeft) / CRYSTAL.secondsPerCrystal));

// ------------------------------------------------------------------ biome progression
export function liveScore(s: GameState, biome: string): number {
  const b = s.biomes[biome], k = BIOME_LEVEL.score;
  let score = residents(s, biome).reduce((a, m) => a + k.mochiBase * Math.pow(k.mochiGrowth, m.tier), 0);
  for (const st of Object.values(b.stations)) score += st.level * (workstationDef(st.type).housing ? k.perHomeLevel : k.perStationLevel);
  score += b.hatchery.level * k.perHatcheryLevel + (b.territories.length - 1) * k.perTerritory;
  const species = new Set(residents(s, biome).map(m => m.speciesId + ':' + m.index));
  score += species.size * k.perSpeciesDiscovered;
  return score + k.incomeLog10 * Math.log10(1 + b.lifetimeIncome / biomeScale(biome));
}
export const scoreForLevel = (n: number) => n <= 1 ? 0 : BIOME_LEVEL.base * Math.pow(n - 1, BIOME_LEVEL.pow);
/** Level from the permanent high-water score: reassigning Mochi never drops it. */
export function biomeLevel(s: GameState, biome: string) {
  const score = s.biomes[biome].bestScore;
  let level = 1;
  while (level < BIOME_LEVEL.maxLevel && score >= scoreForLevel(level + 1)) level++;
  return { level, score, prev: scoreForLevel(level), next: scoreForLevel(level + 1) };
}
export function refreshProgress(s: GameState): string[] {
  for (const b of Object.values(s.biomes)) if (b.unlocked) b.bestScore = Math.max(b.bestScore, liveScore(s, b.id));
  const opened: string[] = [];
  for (const d of BIOMES) {
    const b = s.biomes[d.id];
    if (b.unlocked || !d.unlock) continue;
    if (s.biomes[d.unlock.biome]?.unlocked && biomeLevel(s, d.unlock.biome).level >= d.unlock.level) {
      b.unlocked = true; b.unlockedAt = s.clock.simNow; opened.push(d.id);
    }
  }
  return opened;
}

// ------------------------------------------------------------------ Mochi rhythm
export type Segment = { act: Activity; len: number };
export type Rhythm = { segments: Segment[]; cycle: number; offset: number; workPerCycle: number };
const rhythmCache = new Map<number, Rhythm>();
/** Personal repeating day: shuffled segments, jittered lengths, random phase. */
export function rhythmOf(seed: number): Rhythm {
  const hit = rhythmCache.get(seed);
  if (hit) return hit;
  const r = mulberry(seed ^ 0x51ed270b);
  const segs: Segment[] = [];
  for (const [act, cfg] of Object.entries(ACTIVITY) as [Activity, { count: number; sec: readonly number[] }][])
    for (let i = 0; i < cfg.count; i++) segs.push({ act, len: Math.round(lerp(cfg.sec, r())) });
  for (let i = segs.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [segs[i], segs[j]] = [segs[j], segs[i]]; }
  const cycle = segs.reduce((a, x) => a + x.len, 0);
  const out = { segments: segs, cycle, offset: Math.floor(r() * cycle), workPerCycle: segs.filter(x => x.act === 'work').reduce((a, x) => a + x.len, 0) };
  rhythmCache.set(seed, out);
  return out;
}
export function activityAt(seed: number, t: number): { act: Activity; start: number; end: number } {
  const rh = rhythmOf(seed);
  const local = (((t + rh.offset) % rh.cycle) + rh.cycle) % rh.cycle;
  let acc = 0;
  for (const x of rh.segments) {
    if (local < acc + x.len) { const start = t - (local - acc); return { act: x.act, start, end: start + x.len }; }
    acc += x.len;
  }
  return { act: 'play', start: t, end: t + 1 };
}
/** Exact seconds of "work" in [t0, t1). */
export function workSeconds(seed: number, t0: number, t1: number): number {
  if (t1 <= t0) return 0;
  const rh = rhythmOf(seed);
  const before = (t: number) => {
    const sh = t + rh.offset, cycles = Math.floor(sh / rh.cycle);
    let rem = sh - cycles * rh.cycle, acc = cycles * rh.workPerCycle;
    for (const x of rh.segments) { const d = Math.min(rem, x.len); if (x.act === 'work') acc += d; rem -= d; if (rem <= 0) break; }
    return acc;
  };
  return before(t1) - before(t0);
}

// ------------------------------------------------------------------ attributes & employment
export function attrsFromSeed(seed: number): { attrs: Attrs; specialty: JobAction } {
  const r = mulberry(seed ^ 0x2545f491);
  const a = MOCHI_ATTRS;
  return {
    attrs: { productivity: lerp(a.productivity, r()), construction: lerp(a.construction, r()), speed: lerp(a.speed, r()), luck: lerp(a.luck, r()) },
    specialty: a.specialties[Math.floor(r() * a.specialties.length)],
  };
}

/** Auto-employment (D2): pinned Mochi keep their seat; everyone else best-tier-to-best-pay. ReaderGecko never takes a seat: he reads, and earns no coins (owner, 2026-12-22). */
export function assignHomes(s: GameState, biome: string): void {
  const b = s.biomes[biome];
  const seats = new Map<string, number>();
  const open = Object.values(b.stations).filter(st => st.level > 0);
  for (const st of open) seats.set(st.id, stationWorkers(workstationDef(st.type), st.level));
  const out = new Set(s.journeys[biome]?.trip?.uids);
  for (const u of out) if (s.mochi[u]) { s.mochi[u].home = null; s.mochi[u].pinned = false; }
  for (const m of residents(s, biome)) if (isReader(m.index)) { m.home = null; m.pinned = false; }
  const crew = residents(s, biome).filter(m => !out.has(m.uid) && !isReader(m.index));
  for (const m of crew) {
    if (m.pinned && m.home && (seats.get(m.home) ?? 0) > 0) seats.set(m.home, seats.get(m.home)! - 1);
    else { m.pinned = m.pinned && !!m.home && seats.has(m.home); if (!m.pinned) m.home = null; }
  }
  const ranked = open.sort((x, y) => {
    const dx = workstationDef(x.type), dy = workstationDef(y.type);
    return jobIncome(dy, y.level) / dy.jobSec - jobIncome(dx, x.level) / dx.jobSec;
  });
  const free = crew.filter(m => !m.pinned).sort((a, c) => c.tier - a.tier || a.uid.localeCompare(c.uid));
  for (const m of free) {
    const st = ranked.find(x => (seats.get(x.id) ?? 0) > 0);
    m.home = st ? st.id : null;
    if (st) seats.set(st.id, seats.get(st.id)! - 1);
  }
}

/** Optional manual override: pin a Mochi to a station (or unpin with null). */
export function pinMochi(s: GameState, uid: string, stationId: string | null): Result {
  const m = s.mochi[uid];
  if (!m) return fail(tr('Unknown Mochi'));
  if (isAway(s, uid)) return fail(tr('Away on a journey'));
  if (stationId === null) { m.pinned = false; assignHomes(s, m.biome); return OK; }
  const st = s.biomes[m.biome].stations[stationId.split(':')[1]];
  if (!st || st.level <= 0) return fail(tr('Station not built'));
  const taken = residents(s, m.biome).filter(x => x.pinned && x.home === st.id && x.uid !== uid).length;
  if (taken >= stationWorkers(workstationDef(st.type), st.level)) return fail(tr('Station full'));
  m.home = st.id; m.pinned = true; assignHomes(s, m.biome);
  return OK;
}

/** Workers per station id, for teamwork bonuses. Pass it in when rating many Mochi. */
export function crewCounts(s: GameState): Map<string, number> {
  const c = new Map<string, number>();
  for (const m of Object.values(s.mochi)) if (m.home) c.set(m.home, (c.get(m.home) ?? 0) + 1);
  return c;
}

/** Coins per second while this Mochi is in a work segment. */
export function workRate(s: GameState, m: Mochi, crews: Map<string, number> = crewCounts(s)): number {
  if (!m.home) return 0;
  const st = s.biomes[m.biome].stations[m.home.split(':')[1]];
  if (!st || st.level <= 0) return 0;
  const d = workstationDef(st.type);
  const coworkers = (crews.get(m.home) ?? 1) - 1;
  const team = 1 + Math.min(MOCHI_ATTRS.teamworkCap, coworkers * MOCHI_ATTRS.teamworkPerCoworker);
  const spec = m.specialty === d.action ? 1 + d.specialtyBonus : 1;
  return jobIncome(d, st.level) * RARITIES[m.tier].production * m.attrs.productivity * spec * team / d.jobSec;
}
/** Ingredients per second of work for this Mochi, or null where nothing grows. Higher levels and rarities gather more. */
export function gatherRate(s: GameState, m: Mochi): { item: string; perSec: number } | null {
  const st = m.home ? s.biomes[m.biome].stations[m.home.split(':')[1]] : undefined, item = st && workstationDef(st.type).yields;
  if (!st || !item || st.level <= 0) return null;
  return { item, perSec: (1 + GATHER.perLevel * (st.level - 1)) * (1 + GATHER.perTier * m.tier) / GATHER.sec };
}
/** All towns together with Fractal Meadow, or just one town. */
export const incomePerHour = (s: GameState, biome?: string) => {
  const crews = crewCounts(s);
  return (biome ? residents(s, biome) : Object.values(s.mochi)).reduce((a, m) => { const rh = rhythmOf(m.seed); return a + workRate(s, m, crews) * 3600 * rh.workPerCycle / rh.cycle; }, biome ? 0 : fractalPerHour(s.fractal));
};

// ------------------------------------------------------------------ new game
export function freshBiome(def: typeof BIOMES[number]): BiomeState {
  const stations: Record<string, StationState> = {};
  for (const p of def.territories[0].plots)
    stations[p.id] = { id: `${def.id}:${p.id}`, plot: p.id, type: p.station, level: workstationDef(p.station).build.cost === 0 ? 1 : 0, timer: null };
  return { id: def.id, unlocked: false, unlockedAt: null, bestScore: 0, lifetimeIncome: 0, territories: [def.territories[0].id],
    stations, hatchery: { id: `${def.id}:hatchery`, level: 1, timer: null, slots: [null], pity: { rare: 0, high: 0 } } };
}

export function newGame(now: number, seed = (Math.random() * 2 ** 32) >>> 0): GameState {
  const biomes: Record<string, BiomeState> = {};
  for (const d of BIOMES) biomes[d.id] = freshBiome(d);
  const first = BIOMES[0].id;
  biomes[first].unlocked = true; biomes[first].unlockedAt = now;
  const s: GameState = { version: SAVE_VERSION, createdAt: now, clock: newClock(now), ledger: newLedger(START.coins, START.crystals), store: newStore(), rng: seed >>> 0,
    nextId: 1, biomes, mochi: {}, eggs: [], pedia: {}, drops: { day: 0, count: 0 }, stats: { jobs: 0, eggsHatched: 0, upgrades: 0, pets: 0 }, pendingOffline: null, ads: newAds(), goals: newGoals(), claw: newClaw(), vend: newVend(), caps: newCaps(), push: newPush(), cards: newCards(), adv: newAdv(), isle: newIsle(), lands: {}, friends: {}, landEggs: {}, kitchen: newKitchen(), journeys: {}, fruit: newFruit(), shop: {}, winter: newWinter(), fractal: newFractal() };
  for (let i = 0; i < START.eggs; i++) s.eggs.push({ id: id(s, 'egg'), biome: first, source: 'starter', at: now });
  refreshProgress(s);
  return s;
}

// ------------------------------------------------------------------ time
export type AdvanceReport = { coins: number; jobs: number; finished: string[]; unlocked: string[]; drops: number };

/** Move to time t: income integrates exactly, timers finish in order. `incomeUntil` caps earning (offline cap).
 *  A timer that is due finishes even when the clock does not move: the game clock waits while the device clock is behind it (clock.ts),
 *  and a build finished with Crystals must not stay at "0s left" for that long (the owner met this on 2026-12-23). */
export function advance(s: GameState, t: number, incomeUntil = Infinity): AdvanceReport {
  const rep: AdvanceReport = { coins: 0, jobs: 0, finished: [], unlocked: [], drops: 0 };
  let guard = 0;
  while (guard++ < 10000) {
    let next = Math.max(t, s.clock.simNow), done: (() => void) | null = null;
    for (const b of Object.values(s.biomes)) {
      const h = b.hatchery;
      if (h.timer && h.timer.endsAt <= next) {
        next = Math.max(s.clock.simNow, h.timer.endsAt);
        done = () => { h.level++; h.timer = null; while (h.slots.length < eggSlots(h.level)) h.slots.push(null); rep.finished.push(h.id); };
      }
      for (const st of Object.values(b.stations)) if (st.timer && st.timer.endsAt <= next) {
        next = Math.max(s.clock.simNow, st.timer.endsAt);
        done = () => { st.level++; st.timer = null; assignHomes(s, b.id); rep.finished.push(st.id); };
      }
    }
    const far = nextDue(s.fractal); if (far && far.at <= next) { next = Math.max(s.clock.simNow, far.at); done = () => { far.done(); rep.finished.push(far.id); }; }
    if (!done && s.clock.simNow >= t) break;   // nothing is due, and the clock is where it should be
    const t0 = s.clock.simNow, t1 = Math.min(next, Math.max(t0, incomeUntil));
    const crews = crewCounts(s);
    for (const m of Object.values(s.mochi)) {
      const rate = workRate(s, m, crews); if (rate <= 0) continue;
      const sec = workSeconds(m.seed, t0, t1); if (sec <= 0) continue;
      const d = workstationDef(s.biomes[m.biome].stations[m.home!.split(':')[1]].type);
      const before = Math.floor(m.jobs); m.jobs += sec / d.jobSec;
      const jobs = Math.floor(m.jobs) - before;
      const coins = sec * rate;
      credit(s.ledger, 'coins', coins);
      s.biomes[m.biome].lifetimeIncome += coins; rep.coins += coins; rep.jobs += jobs; s.stats.jobs += jobs;
      const got = gatherRate(s, m); if (got) s.kitchen.pantry[got.item] = (s.kitchen.pantry[got.item] ?? 0) + got.perSec * sec;
      for (let j = 0; j < jobs; j++) rep.drops += rollDrop(s, m, t0 + (t1 - t0) * (j + 1) / (jobs + 1)) ? 1 : 0;
    }
    const light = t1 > t0 ? fractalPerHour(s.fractal) / 3600 * (t1 - t0) : 0; if (light > 0) { credit(s.ledger, 'coins', light); rep.coins += light; }
    s.clock.simNow = next;
    if (done) done();
    rep.unlocked.push(...refreshProgress(s));
  }
  return rep;
}

function rollDrop(s: GameState, m: Mochi, at: number): boolean {
  const day = Math.floor(at / 86400);
  if (s.drops.day !== day) s.drops = { day, count: 0 };
  if (s.drops.count >= EGGS.dropCapPerDay) return false;
  if (rand(s) >= EGGS.dropChancePerJob * (1 + m.attrs.luck)) return false;
  if (!eggsLeft(s, m.biome)) return false;   // nothing new to find here
  s.drops.count++;
  s.eggs.push({ id: id(s, 'egg'), biome: m.biome, source: 'drop', at });
  return true;
}

/** Bring the world up to wall time; long absences earn at most OFFLINE.capHours of income. */
export function syncToWall(s: GameState, wall: number, offline = false): AdvanceReport & { away: number } {
  const { target } = observe(s.clock, wall);
  const away = Math.max(0, target - s.clock.simNow);
  const rep = advance(s, target, s.clock.simNow + OFFLINE.capHours * 3600);
  if (offline && away > 60) {
    const eggsReady = Object.values(s.biomes).reduce((a, b) => a + b.hatchery.slots.filter(x => x && x.readyAt <= target).length, s.fractal.slots.filter(x => x && x.readyAt <= target).length);
    s.pendingOffline = { id: id(s, 'off'), away, credited: rep.coins, coins: rep.coins, jobs: rep.jobs, eggsReady, finished: rep.finished };
  }
  return { ...rep, away };
}

// ------------------------------------------------------------------ actions
// ------------------------------------------------------------------ pity
const tierOpen = (b: BiomeState, tier: number) => b.hatchery.level >= RARITIES[tier].unlockHatcheryLevel;
/** Eggs until each guarantee, counting the next egg as 1 (null = off or tier not unlocked yet). */
export function pityLeft(b: BiomeState): { rare: number | null; high: number | null } {
  const left = (at: number, n: number, tier: number) => at > 0 && tierOpen(b, tier) ? Math.max(1, at - n) : null;
  return { rare: left(PITY.rareAt, b.hatchery.pity.rare, PITY.rareTier), high: left(PITY.highAt, b.hatchery.pity.high, PITY.highTier) };
}
// ------------------------------------------------------------------ finished rarities (owner, 2026-12-19)
const kindsCache = new Map<string, string[]>();
/** Every Mochi (species id) of one rarity in a biome that normal eggs hold, or with `family` those of that family's egg. */
export function kindsOf(biome: string, tier: number, family: Family | null = null): string[] {
  const key = `${biome}:${tier}:${family}`, hit = kindsCache.get(key); if (hit) return hit;
  const list = [...new Set(indicesFor(biome, tier).filter(i => familyOf(i) === family).map(i => speciesFor(biome, tier, i).id))]; kindsCache.set(key, list); return list;
}
/** Rarities with nothing new left here: every one lives with the player, is warming, or waits in a prize egg. Eggs no longer hold them. */
export function finishedTiers(s: GameState, biome: string, family: Family | null = null): Set<number> {
  const own = ownedSpecies(s, biome); return new Set(RARITIES.map((_, t) => t).filter(t => kindsOf(biome, t, family).every(k => own.has(k))));
}
/** All of this rarity from the normal eggs (or of one family) live in the biome: time to celebrate. */
export function tierComplete(s: GameState, biome: string, tier: number, family: Family | null = null): boolean {
  const here = new Set(residents(s, biome).map(m => m.speciesId)); return kindsOf(biome, tier, family).every(k => here.has(k));
}
/** A finished rarity hands its chance to the next rarer one that is still open, so the rarest stay as rare as they were. With nothing rarer open it goes down. */
export const without = (odds: readonly number[], done: Set<number>): number[] => {
  const left = odds.map((x, t) => done.has(t) ? 0 : x), open = (t: number) => left[t] > 0;
  odds.forEach((x, t) => {
    if (!done.has(t) || x <= 0) return;
    let to = t + 1; while (to < odds.length && !open(to)) to++;
    if (to === odds.length) { to = t - 1; while (to >= 0 && !open(to)) to--; }
    if (to >= 0) left[to] += x;
  });
  return left;
};
/** What a surprise egg can still hold here. All zero: nothing new for this hatchery level. */
export const openOdds = (s: GameState, biome: string): number[] => without(eggOdds(s.biomes[biome].hatchery.level), finishedTiers(s, biome));
export const eggsLeft = (s: GameState, biome: string): boolean => openOdds(s, biome).some(x => x > 0);
// ------------------------------------------------------------------ Angel, Fairy and Elemental eggs (owner, 2026-12-21)
/** Chances of a family egg: those of a normal egg at this hatchery level, without the rarities of the family that are complete. All zero: nothing new in it. */
export const familyOdds = (s: GameState, biome: string, family: Family): number[] => without(eggOdds(s.biomes[biome].hatchery.level), finishedTiers(s, biome, family));
/** Families that still have a Mochi to find that this hatchery can hatch. */
export const familiesOpen = (s: GameState, biome: string): Family[] => FAMILIES.filter(f => familyOdds(s, biome, f).some(x => x > 0));
export const familiesDone = (s: GameState, biome: string): boolean => FAMILIES.every(f => finishedTiers(s, biome, f).size === RARITIES.length);
/** An egg won at a machine: now and then it is a family egg instead of the rarity drawn. */
export function machineEgg(s: GameState, biome: string, tier: number): number {
  if (rand(s) >= FAMILY_EGG_WIN) return tier;
  const open = familiesOpen(s, biome); return open.length ? eggOfFamily(open[Math.floor(rand(s) * open.length)]) : tier;
}
/** What an egg with this number (families.ts) carries in the bag. */
export const eggInside = (egg: number): Pick<EggItem, 'atLeast' | 'family'> => { const family = familyOfEgg(egg); return family ? { family } : egg > 0 ? { atLeast: egg } : {}; };
export const noEggsWhy = (s: GameState, biome: string): string => RARITIES.every((_, t) => finishedTiers(s, biome).has(t)) ? familiesDone(s, biome) ? tr('You have every Mochi of this town!') : tr('Normal eggs hold nothing new here. Angel, Fairy and Elemental eggs still do!') : tr('You have every Mochi this hatchery can hatch. Upgrade it for rarer ones!');
/** Keep only rarities from `min` up, if any are left. */
const atLeast = (odds: number[], min: number): number[] => {
  const sum = odds.slice(min).reduce((a, x) => a + x, 0);
  return sum > 0 ? odds.map((x, t) => t < min ? 0 : x / sum) : odds;
};
/** One rarity out of these odds. */
export const drawTier = (odds: number[], roll: number): number => {
  let t = 0, last = 0;
  for (; t < odds.length; t++) { if (odds[t] <= 0) continue; last = t; if (roll < odds[t]) return t; roll -= odds[t]; }
  return last;
};
/** Chances of an egg that promises `min` or better. It keeps its promise: when this hatchery hatches nothing that good by itself, or all of it is home, it is exactly the egg's own rarity.
 * The Shop shows these numbers before the Supporter Pack is bought (Apple's rule 3.1.1), and incubate() rolls with them. */
export function betterOdds(s: GameState, biome: string, min: number): number[] {
  const odds = openOdds(s, biome);
  return odds.slice(min).some(x => x > 0) ? atLeast(odds, min) : RARITIES.map((_, t) => t === min ? 1 : 0);
}
/** Real odds of the next egg, guarantees included and finished rarities left out. */
export function nextEggOdds(b: BiomeState, done: Set<number> = new Set()): number[] {
  const left = pityLeft(b);
  return atLeast(without(eggOdds(b.hatchery.level), done), left.high === 1 ? PITY.highTier : left.rare === 1 ? PITY.rareTier : 0);
}
export const isQuickHatch = (s: GameState, inc: Incubation) => PITY.quickBonus > 0 && s.clock.simNow - inc.readyAt <= PITY.quickSec;

/** Every Mochi the player has here: living in the biome, warming in a slot, or waiting in a prize egg. */
export const ownedSpecies = (s: GameState, biome: string): Set<string> => new Set([...residents(s, biome), ...s.biomes[biome].hatchery.slots.filter(x => x !== null)].map(x => x.speciesId)
  .concat(s.eggs.flatMap(e => e.biome === biome && e.prize ? [speciesFor(biome, e.prize.tier, e.prize.index).id] : [])));
/** One of a Mochi's egg numbers, unseen ones first. */
export function eggNumberFor(s: GameState, biome: string, tier: number, species: string): number {
  const all = indicesFor(biome, tier).filter(i => speciesFor(biome, tier, i).id === species), unseen = all.filter(i => !s.pedia[i]), pick = unseen.length ? unseen : all;
  return pick[Math.floor(rand(s) * pick.length)];
}
/** Does this Glitched Encrypted egg hold ReaderGecko (`gecko`: his kind in this town)? His share of them, in every town alike; where one already lives or is warming, only as a repeat.
 *  He is one of the town's Glitched Encrypted Mochi, and never the one a player waits for longest: with one of the others left to find (or none), the egg holds him for sure. */
function readerInside(s: GameState, biome: string, gecko: string): boolean {
  const own = ownedSpecies(s, biome), here = own.has(gecko), others = kindsOf(biome, READER_GECKO.tier).filter(k => k !== gecko);
  if (!here && others.filter(k => !own.has(k)).length <= 1) return true;
  return rand(s) < READER_GECKO_SHARE * (here ? REPEAT_CHANCE : 1);
}
/** Which Mochi of this rarity the egg holds. Picks the Mochi first, then its egg number, so all are equally likely. ReaderGecko is asked first: he has a share of his own and is not drawn with the others. */
export function pickIndex(s: GameState, biome: string, tier: number, family: Family | null = null): number {
  const gecko = tier === READER_GECKO.tier && family === null && readerLives(biome) ? speciesFor(biome, tier, readerIndex(biome)).id : null;
  if (gecko && readerInside(s, biome, gecko)) return readerIndex(biome);
  const kinds = kindsOf(biome, tier, family).filter(k => k !== gecko), owned = ownedSpecies(s, biome);
  const fresh = kinds.filter(k => !owned.has(k)), repeat = kinds.filter(k => owned.has(k));
  const from = !fresh.length ? repeat : !repeat.length ? fresh : rand(s) < REPEAT_CHANCE ? repeat : fresh;
  return eggNumberFor(s, biome, tier, from[Math.floor(rand(s) * from.length)]);
}

/** Eggs in the bag that can be warmed in this biome now. Winter eggs sleep outside the fest. */
export const bagFor = (s: GameState, biome: string): EggItem[] => s.eggs.filter(e => e.biome === biome && (!e.winter || fest(s) !== null));

// Winter Mochi: same rarities and chances as normal eggs, but their own Mochi.
export const winterKinds = (biome: string, tier: number): string[] => winterIndices(biome, tier).map(i => speciesFor(biome, tier, i).id);
/** Chances of a Winter egg. A rarity whose three Winter Mochi are home makes way; once all are home, repeats are welcome. */
export function winterOdds(s: GameState, biome: string, min = 0): number[] {
  const base = eggOdds(s.biomes[biome].hatchery.level), own = ownedSpecies(s, biome);
  const done = new Set(RARITIES.map((_, t) => t).filter(t => winterKinds(biome, t).every(k => own.has(k)))), open = without(base, done), all = open.some(x => x > 0) ? open : base;
  if (!min) return all;
  // a better egg may hold more than this hatchery can normally hatch: then it is exactly its own rarity
  return all.slice(min).some(x => x > 0) ? atLeast(all, min) : RARITIES.map((_, t) => t === min ? 1 : 0);
}
export function pickWinter(s: GameState, biome: string, tier: number): number {
  const all = winterIndices(biome, tier), own = ownedSpecies(s, biome), fresh = all.filter(i => !own.has(speciesFor(biome, tier, i).id)), from = fresh.length ? fresh : all;
  return from[Math.floor(rand(s) * from.length)];
}

/** Start incubating an egg from the bag. `choice` is its id; without it the first one is used. Eggs are sold by the merchant (eggShop.ts).
 * Commits the outcome. A prize egg keeps its Mochi; it and better eggs leave the Rare/Legendary guarantees alone. */
export function incubate(s: GameState, biome: string, slot: number, choice?: string): Result {
  const b = s.biomes[biome];
  if (!b?.unlocked) return fail(tr('Town locked'));
  if (slot < 0 || slot >= eggSlots(b.hatchery.level) || b.hatchery.slots[slot]) return fail(tr('Slot unavailable'));
  if (residents(s, biome).length + incubating(b) >= capacity(b)) return fail(tr('Town is full'));
  const egg = choice ? s.eggs.find(e => e.id === choice && e.biome === biome) : bagFor(s, biome)[0];
  if (!egg) return fail(choice ? tr('That egg is gone') : tr('No egg in your bag'));
  if (egg.winter && fest(s) === null) return fail(tr('This egg sleeps until the next Winter Mochi Fest'));
  const done = egg.prize ? new Set<number>() : finishedTiers(s, biome);
  if (!egg.prize && !egg.winter && !egg.family && !eggsLeft(s, biome)) return fail(noEggsWhy(s, biome));
  s.eggs.splice(s.eggs.indexOf(egg), 1);
  let tier = 0, index = 0;
  if (egg.prize) ({ tier, index } = egg.prize);
  else if (egg.winter) { tier = drawTier(winterOdds(s, biome, egg.atLeast), rand(s)); index = pickWinter(s, biome, tier); }
  else if (egg.family) {   // once a whole family is home, repeats are welcome
    const open = familyOdds(s, biome, egg.family); tier = drawTier(open.some(x => x > 0) ? open : eggOdds(b.hatchery.level), rand(s)); index = pickIndex(s, biome, tier, egg.family);
  }
  else if (egg.atLeast) {
    tier = drawTier(betterOdds(s, biome, egg.atLeast), rand(s));
    index = pickIndex(s, biome, tier);
  }
  else {
    const pity = b.hatchery.pity;
    tier = drawTier(nextEggOdds(b, done), rand(s));
    pity.rare = tier >= PITY.rareTier ? 0 : pity.rare + 1;
    pity.high = tier >= PITY.highTier ? 0 : pity.high + 1;
    index = pickIndex(s, biome, tier);
  }
  const now = s.clock.simNow;
  b.hatchery.slots[slot] = { id: id(s, 'inc'), tier, index, speciesId: speciesFor(biome, tier, index).id,
    seed: (rand(s) * 2 ** 32) >>> 0, startedAt: now, readyAt: now + incubationTime(tier, b.hatchery.level, biome), ...(egg.prize ? { prize: true as const } : {}) };
  return OK;
}

/** Hatch a ready egg exactly once; returns the new Mochi. */
export function claim(s: GameState, biome: string, slot: number): Mochi | null {
  const b = s.biomes[biome], inc = b?.hatchery.slots[slot];
  if (!inc || s.clock.simNow < inc.readyAt) return null;
  if (isQuickHatch(s, inc)) { b.hatchery.pity.rare += PITY.quickBonus; b.hatchery.pity.high += PITY.quickBonus; }
  b.hatchery.slots[slot] = null;
  const sp = speciesFor(biome, inc.tier, inc.index);
  const { attrs, specialty } = attrsFromSeed(inc.seed);
  const m: Mochi = { uid: inc.id.replace('inc_', 'm_'), index: inc.index, speciesId: sp.id, name: sp.name, biome, tier: inc.tier,
    seed: inc.seed, attrs, specialty, home: null, pinned: false, bornAt: s.clock.simNow, jobs: 0 };
  s.mochi[m.uid] = m;
  const p = s.pedia[inc.index]; s.pedia[inc.index] = { first: p?.first ?? s.clock.simNow, count: (p?.count ?? 0) + 1 };
  s.stats.eggsHatched++;
  if (isStar(inc.index)) { const c = starCard(sp.art); if (!s.cards.own[c]) { s.cards.own[c] = 1; s.cards.fresh.push(c); } }   // a star Mochi brings its own card: who is inside a star egg stays a surprise until it hatches (owner, 2026-12-22)
  assignHomes(s, biome);
  refreshProgress(s);
  return m;
}

// ------------------------------------------------------------------ builders (Phase 3)
/** How much a Mochi speeds construction: trait x rarity construction power. ReaderGecko builds far better than anyone (owner, 2026-12-23). */
export const builderPower = (m: Mochi) => isReader(m.index) ? READER_GECKO_BUILD.power : m.attrs.construction * RARITIES[m.tier].construction;

/** Mochi with no job seat who are not already building something in this biome, best first. ReaderGecko puts his book down only when no other Mochi is free (owner, 2026-12-22): then he builds, far faster than they would. */
export function freeBuilders(s: GameState, biome: string): Mochi[] {
  const b = s.biomes[biome], busy = new Set<string>();
  for (const t of [b.hatchery.timer, ...Object.values(b.stations).map(st => st.timer)]) for (const u of t?.builders ?? []) busy.add(u);
  const free = residents(s, biome).filter(m => !m.home && !busy.has(m.uid) && !isAway(s, m.uid)).sort((x, y) => builderPower(y) - builderPower(x) || x.uid.localeCompare(y.uid));
  const others = free.filter(m => !isReader(m.index)); return others.length ? others : free;
}

/** Who would build and how long it would take if construction started now. */
export function buildPlan(s: GameState, biome: string, baseSec: number) {
  const crew = freeBuilders(s, biome).slice(0, BUILD.maxBuilders);
  const top = crew.some(m => isReader(m.index)) ? READER_GECKO_BUILD.maxSpeed : BUILD.maxSpeed;
  const speed = Math.min(top, 1 + BUILD.perPower * crew.reduce((a, m) => a + builderPower(m), 0));
  return { crew, speed, sec: Math.max(1, Math.round(baseSec / speed)) };
}

function startTimer(s: GameState, biome: string, baseSec: number): Timer {
  const p = buildPlan(s, biome, baseSec);
  return { startedAt: s.clock.simNow, endsAt: s.clock.simNow + p.sec, builders: p.crew.map(m => m.uid), speed: p.speed };
}

export function upgradeStation(s: GameState, biome: string, plot: string): Result {
  const b = s.biomes[biome], st = b?.stations[plot];
  if (!st || !b.unlocked) return fail(tr('No such plot'));
  const d = workstationDef(st.type);
  if (st.timer) return fail(tr('Already in progress'));
  if (st.level >= d.maxLevel) return fail(tr('Max level'));
  if (biomeLevel(s, biome).level < d.unlock.biomeLevel) return fail(tr`Needs town level ${d.unlock.biomeLevel}`);
  if (!debit(s.ledger, 'coins', sale(s, stationUpgradeCost(d, st.level)))) return fail(tr('Not enough coins'));
  s.stats.upgrades++;
  const sec = stationUpgradeSec(d, st.level);
  if (sec <= 0) { st.level++; assignHomes(s, biome); refreshProgress(s); }
  else st.timer = startTimer(s, biome, sec);
  return OK;
}

export function upgradeHatchery(s: GameState, biome: string): Result {
  const h = s.biomes[biome]?.hatchery;
  if (!h || !s.biomes[biome].unlocked) return fail(tr('No hatchery'));
  if (h.timer) return fail(tr('Already upgrading'));
  if (h.level >= HATCHERY.maxLevel) return fail(tr('Max level'));
  if (!debit(s.ledger, 'coins', sale(s, hatcheryUpgradeCost(h.level, biome)))) return fail(tr('Not enough coins'));
  s.stats.upgrades++;
  h.timer = startTimer(s, biome, hatcheryUpgradeSec(h.level, biome));
  return OK;
}

export function unlockTerritory(s: GameState, biome: string, territory: string): Result {
  const b = s.biomes[biome], t = biomeDef(biome).territories.find(x => x.id === territory);
  if (!b?.unlocked || !t) return fail(tr('Unknown land'));
  if (b.territories.includes(t.id)) return fail(tr('Already unlocked'));
  if (biomeLevel(s, biome).level < t.biomeLevel) return fail(tr`Needs town level ${t.biomeLevel}`);
  if (!debit(s.ledger, 'coins', sale(s, t.cost))) return fail(tr('Not enough coins'));
  b.territories.push(t.id);
  for (const p of t.plots) b.stations[p.id] ??= { id: `${biome}:${p.id}`, plot: p.id, type: p.station, level: 0, timer: null };
  refreshProgress(s);
  return OK;
}

// ------------------------------------------------------------------ reward ads
/** Ads left now, and seconds until the next round when there are none. */
export function adStatus(s: GameState): { left: number; wait: number } {
  const a = s.ads;
  if (a.readyAt !== null) {
    const wait = a.readyAt - s.clock.simNow;
    return wait > 0 ? { left: 0, wait } : { left: ADS.perRound, wait: 0 };
  }
  return { left: Math.max(1, ADS.perRound - a.used), wait: 0 };   // an open round always has an ad left
}
/** What one ad pays right now: a few minutes of total income, with a floor for new players. */
export const adReward = (s: GameState) =>
  ({ coins: Math.max(ADS.minCoins, Math.round(incomePerHour(s) * ADS.incomeMinutes / 60)), crystals: ADS.crystals });

export type AdOffer = { txn: string; coins: number; crystals: number };
export const adTxn = (s: GameState) => `ad_${s.createdAt}_${s.ads.watched + 1}`;
/** Fix the reward when the ad starts, so the player gets the amount shown. Changes nothing; null if no ad is left. */
export const beginAd = (s: GameState): AdOffer | null => adStatus(s).left > 0 ? { txn: adTxn(s), ...adReward(s) } : null;

/** Pay a finished ad exactly once and use it up. Availability is checked again here. */
export function grantAd(s: GameState, offer: AdOffer): Result {
  const r = useAd(s, offer.txn);
  if (!r.ok) return r;
  if (!credit(s.ledger, 'coins', offer.coins, `${offer.txn}:coins`)) return fail(tr('Already rewarded'));
  credit(s.ledger, 'crystals', offer.crystals, `${offer.txn}:crystals`);
  return OK;
}
/** Counts one finished ad, whatever it pays for. Every reward shares the same ads: 3, then the wait. Once only: the next ad has another number. */
export function useAd(s: GameState, txn: string): Result {
  if (txn !== adTxn(s)) return fail(tr('Already rewarded'));
  if (adStatus(s).left <= 0) return fail(tr('No ads left right now'));
  const a = s.ads;
  if (a.readyAt !== null) { a.used = 0; a.readyAt = null; }   // the wait is over: new round
  a.used++; a.watched++;
  if (a.used >= ADS.perRound) a.readyAt = s.clock.simNow + ADS.waitSec;
  return OK;
}

/** Spend Crystals to finish a timer. Only called from an explicit, confirmed player action. */
export function skipWithCrystals(s: GameState, timer: Timer | null, expectedCost: number, egg = false): Result {
  if (!timer) return fail(tr('Nothing to skip'));
  const cost = skipCost(s, timer, egg);
  if (cost !== expectedCost) return fail(tr('Price changed, please confirm again'));
  if (!debit(s.ledger, 'crystals', cost)) return fail(tr('Not enough Crystals'));
  timer.endsAt = s.clock.simNow;
  return OK;
}
