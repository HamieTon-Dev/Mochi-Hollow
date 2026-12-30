// Hatchery journeys and hatching fruit. Rewards are fixed when the Mochi leave, so reloading never changes them.
import { tr } from '../core/i18n.ts';
import { FRUIT, FRUIT_IDS, INGREDIENTS, JOURNEY, type FruitId } from '../data/kitchen.ts';
import { biomeScale } from '../data/biome_scale.ts';
import { PITY } from '../data/economy.ts';
import { familyOf, isWinter, speciesFor } from '../data/roster.ts';
import { assignHomes, crewCounts, drawTier, familyOdds, openOdds, incomePerHour, isAway, pickIndex, pickWinter, rand, residents, winterOdds, workRate, type Chest, type GameState, type Mochi, type Result } from './economy.ts';
import { credit } from './ledger.ts';

const OK: Result = { ok: true }, fail = (why: string): Result => ({ ok: false, why });
export const journeySec = (hatcheryLevel: number) => Math.round(JOURNEY.sec * Math.max(JOURNEY.minFactor, 1 - JOURNEY.perLevel * (hatcheryLevel - 1)));
/** Journeys wait until the player has enough Mochi. */
export const journeysOpen = (s: GameState): boolean => Object.keys(s.mochi).length >= JOURNEY.needMochi;
export type JourneyStage = 'home' | 'away' | 'back';
export const journeyStage = (s: GameState, biome: string): JourneyStage => { const j = s.journeys[biome]?.trip; return !j ? 'home' : s.clock.simNow >= j.endsAt ? 'back' : 'away'; };

/** Seconds until this Mochi may travel again; 0 = rested. */
export const restLeft = (s: GameState, m: Mochi) => Math.max(0, (s.journeys[m.biome]?.rest?.[m.uid] ?? 0) - s.clock.simNow);
/** Who goes: rested Mochi only, those without a job first, then the ones that earn least. */
export function travellers(s: GameState, biome: string, n: number): Mochi[] {
  const crews = crewCounts(s);
  return residents(s, biome).filter(m => !isAway(s, m.uid) && !restLeft(s, m)).map(m => ({ m, r: m.home ? workRate(s, m, crews) : -1 }))
    .sort((a, b) => Number(a.m.pinned) - Number(b.m.pinned) || a.r - b.r || a.m.uid.localeCompare(b.m.uid)).slice(0, Math.min(n, JOURNEY.maxMochi)).map(x => x.m);
}
export const journeyCoins = (s: GameState, biome: string, n: number) =>
  Math.round(n * Math.max(JOURNEY.minCoins * biomeScale(biome), incomePerHour(s, biome) * JOURNEY.minutesPerMochi / 60));
export const journeyCrystals = (n: number) => 1 + Math.floor(n / JOURNEY.mochiPerCrystal);

export const chestChance = (n: number) => JOURNEY.chest.base + JOURNEY.chest.perMochi * n;
function rollChest(s: GameState, biome: string, n: number, coins: number): Chest | undefined {
  const c = JOURNEY.chest;
  if (rand(s) >= chestChance(n)) return undefined;
  const pool = INGREDIENTS.filter(i => i.biome === biome).map(i => i.id), items: Record<string, number> = {};
  for (let i = 0; i < c.kinds && pool.length; i++) items[pool.splice(Math.floor(rand(s) * pool.length), 1)[0]] = c.perMochiItems * n;
  return { coins: coins * c.coins, fruit: { common: c.fruit - c.gold, gold: c.gold, glitched: 0 }, items };
}

export function sendJourney(s: GameState, biome: string, uids: string[]): Result {
  const b = s.biomes[biome], team = [...new Set(uids)].map(u => s.mochi[u]);
  if (!b?.unlocked) return fail(tr('Town locked'));
  if (journeyStage(s, biome) !== 'home') return fail(tr('A team is already out'));
  if (!journeysOpen(s)) return fail(tr`Journeys open at ${JOURNEY.needMochi} Mochi`);
  if (!team.length || team.length > JOURNEY.maxMochi || team.some(m => !m || m.biome !== biome || isAway(s, m.uid))) return fail(tr('Choose 1 to 10 Mochi'));
  if (team.some(m => restLeft(s, m) > 0)) return fail(tr('Some of them are still resting'));
  const n = team.length, fruit: Record<FruitId, number> = { common: 0, gold: 0, glitched: 0 };
  let found = 0;
  for (let i = 0; i < n; i++) if (rand(s) < JOURNEY.fruitChance) found++;
  for (let i = 0; i < Math.max(1, found); i++) {
    let roll = rand(s), k = 0;
    while (k < FRUIT_IDS.length - 1 && roll >= FRUIT[FRUIT_IDS[k]].chance) roll -= FRUIT[FRUIT_IDS[k++]].chance;
    fruit[FRUIT_IDS[k]]++;
  }
  const coins = journeyCoins(s, biome, n), chest = rollChest(s, biome, n, coins);
  const now = s.clock.simNow, book = s.journeys[biome] ??= { trip: null };
  book.trip = { uids: team.map(m => m.uid), pins: Object.fromEntries(team.filter(m => m.pinned && m.home).map(m => [m.uid, m.home!])),
    startedAt: now, endsAt: now + journeySec(b.hatchery.level), coins, crystals: journeyCrystals(n), fruit, ...(chest && { chest }) };
  assignHomes(s, biome);
  return OK;
}
export type JourneyGift = { coins: number; crystals: number; fruit: Record<FruitId, number>; uids: string[]; chest?: Chest };
/** The team walks in and hands over what it found, once. */
export function welcomeJourney(s: GameState, biome: string): JourneyGift | null {
  if (journeyStage(s, biome) !== 'back') return null;
  const book = s.journeys[biome], t = book.trip!;
  book.trip = null;
  const rest: Record<string, number> = {};   // the rest starts when they get home, not when they are greeted
  for (const [uid, at] of Object.entries(book.rest ?? {})) if (at > s.clock.simNow) rest[uid] = at;
  for (const uid of t.uids) rest[uid] = t.endsAt + JOURNEY.restSec;
  book.rest = rest;
  credit(s.ledger, 'coins', t.coins); credit(s.ledger, 'crystals', t.crystals);
  for (const k of FRUIT_IDS) s.fruit[k] += t.fruit[k];
  if (t.chest) {
    credit(s.ledger, 'coins', t.chest.coins);
    for (const k of FRUIT_IDS) s.fruit[k] += t.chest.fruit[k];
    for (const [id, k] of Object.entries(t.chest.items)) s.kitchen.pantry[id] = (s.kitchen.pantry[id] ?? 0) + k;
  }
  for (const [uid, home] of Object.entries(t.pins)) if (s.mochi[uid]) { s.mochi[uid].pinned = true; s.mochi[uid].home = home; }
  assignHomes(s, biome);
  return { coins: t.coins, crystals: t.crystals, fruit: t.fruit, uids: t.uids, chest: t.chest };
}
export const resting = (s: GameState, biome: string) => residents(s, biome).filter(m => !isAway(s, m.uid) && restLeft(s, m) > 0);
/** Optional shortcuts for an ad: 'home' ends the journey now, 'rest' gets every resting Mochi of the biome ready. Checked again when the ad ends. */
export type ShortcutKind = 'home' | 'rest';
export type Shortcut = { kind: ShortcutKind; biome: string; startedAt: number };
export function beginShortcut(s: GameState, biome: string, kind: ShortcutKind): Shortcut | null {
  if (kind === 'home') return journeyStage(s, biome) === 'away' ? { kind, biome, startedAt: s.journeys[biome].trip!.startedAt } : null;
  return resting(s, biome).length ? { kind, biome, startedAt: 0 } : null;
}
export function grantShortcut(s: GameState, o: Shortcut): Result {
  const now = beginShortcut(s, o.biome, o.kind), book = s.journeys[o.biome];
  if (!now || now.startedAt !== o.startedAt) return fail(o.kind === 'home' ? tr('The team is already back') : tr('Everyone is rested'));
  if (o.kind === 'home') book.trip!.endsAt = s.clock.simNow; else book.rest = {};
  return OK;
}

// ------------------------------------------------------------------ hatching fruit
const fruitOdds = (base: number[], k: FruitId) => { const w = base.map((p, t) => p * Math.pow(FRUIT[k].luck, t)), sum = w.reduce((a, x) => a + x, 0); return w.map(x => x / (sum || 1)); };
/** Chance that an ordinary egg ends up Rare or better, without and with this fruit. Says nothing about the egg in the slot. */
export function rareChance(base: number[], k: FruitId | null): number {
  const below = (o: number[]) => o.slice(0, PITY.rareTier).reduce((a, x) => a + x, 0);
  return 1 - below(base) * (k ? Math.pow(below(fruitOdds(base, k)), FRUIT[k].tries) : 1);
}
/** The chances fruit draws from: those of the kind of egg in the slot. */
export const feedOdds = (s: GameState, biome: string, inc: { index: number }): number[] => { const f = familyOf(inc.index); return isWinter(inc.index) ? winterOdds(s, biome) : f ? familyOdds(s, biome, f) : openOdds(s, biome); };
/** Once per egg: less waiting, and extra rarity draws that can only improve it. A prize egg keeps its Mochi and only warms faster. */
export function feedEgg(s: GameState, biome: string, slot: number, k: FruitId): Result {
  const b = s.biomes[biome], inc = b?.hatchery.slots[slot], now = s.clock.simNow;
  if (!inc || inc.readyAt <= now) return fail(tr('No egg is warming there'));
  if (inc.fed) return fail(tr('This egg has already eaten'));
  if (!(s.fruit[k] > 0)) return fail(tr('You have none of that fruit'));
  s.fruit[k]--; inc.fed = k;
  inc.readyAt = now + Math.max(1, Math.round((inc.readyAt - now) * (1 - FRUIT[k].cut)));
  if (inc.prize) return OK;
  const winter = isWinter(inc.index), odds = fruitOdds(feedOdds(s, biome, inc), k), family = familyOf(inc.index), own = winter || !!family;   // own: its own kind of egg; the guarantees count only normal ones
  let best = inc.tier;
  for (let i = 0; i < FRUIT[k].tries; i++) best = Math.max(best, drawTier(odds, rand(s)));
  if (best > inc.tier) {
    inc.tier = best; inc.index = winter ? pickWinter(s, biome, best) : pickIndex(s, biome, best, family); inc.speciesId = speciesFor(biome, best, inc.index).id;
    if (!own && best >= PITY.rareTier) b.hatchery.pity.rare = 0;
    if (!own && best >= PITY.highTier) b.hatchery.pity.high = 0;
  }
  return OK;
}
