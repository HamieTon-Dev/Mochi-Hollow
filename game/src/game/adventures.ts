// Rules of the adventures, without the engine: who visits when, the open adventure, and what it pays.
// All chance comes from the visit's own number, never from the stream that decides eggs.
import { tr } from '../core/i18n.ts';
import { ADV, VILLAGES, VISITORS } from '../data/adventures.ts';
import { CAPSULES } from '../data/capsules.ts';
import { makeVillage, mix, rng, type AdvMap } from './advMap.ts';
import { finishedTiers, incomePerHour, newId, residents, without, type AdvState, type AdvTrip, type AdvVisit, type GameState, type Mochi, type Result } from './economy.ts';
import { credit } from './ledger.ts';
import { PACK_WINS, packKind } from '../data/cards.ts';
import { givePack } from './cards.ts';

const no = (why: string): Result => ({ ok: false, why });
export const advOpen = (s: GameState) => Object.keys(s.mochi).length >= ADV.needMochi;
const code = (biome: string) => [...biome].reduce((a, c) => Math.imul(a, 31) + c.charCodeAt(0) | 0, 7);
const between = (r: number, [a, b]: readonly [number, number]) => a + r * (b - a);
/** Seconds until the next visitor, 3 to 14 minutes. */
const gap = (s: GameState, biome: string) => Math.round(between(rng(mix(s.createdAt) ^ code(biome) ^ mix(s.adv.visits * 31 + 5))(), ADV.gap));

/** Call often for the biome on screen. True when a visitor came or left. A visitor only comes while the player is there to see it. */
export function tickVisits(s: GameState, biome: string): boolean {
  const a = s.adv, now = s.clock.simNow, here = a.here[biome];
  if (here && now >= here.until) { delete a.here[biome]; a.next[biome] = here.until + gap(s, biome); return true; }
  if (here || !advOpen(s)) return false;
  // a long wait can only come from a clock that was set back
  if (a.next[biome] === undefined || a.next[biome] - now > ADV.gap[1]) { a.next[biome] = now + gap(s, biome); return false; }
  if (now < a.next[biome]) return false;
  const n = a.visits++, seed = mix(mix(s.createdAt) ^ mix(n + 1)), r = rng(seed);
  // steps of 73 meet all 200 visitors before anyone comes twice
  a.here[biome] = { npc: (mix(s.createdAt) + n * 73) % VISITORS.length, village: Math.floor(r() * VILLAGES.length), seed, road: Math.floor(r() * 60), until: now + ADV.stay };
  return true;
}
export const visitHere = (s: GameState, biome: string): AdvVisit | null => { const v = s.adv.here[biome]; return v && v.until > s.clock.simNow ? v : null; };
/** One Mochi of every kind that lives here, best first. */
export function leaders(s: GameState, biome: string): Mochi[] {
  const seen = new Set<string>();
  return residents(s, biome).sort((a, b) => b.tier - a.tier || a.uid.localeCompare(b.uid)).filter(m => !seen.has(m.speciesId) && seen.add(m.speciesId));
}

export function startTrip(s: GameState, biome: string, uid: string): Result {
  const v = visitHere(s, biome), m = s.mochi[uid];
  if (s.adv.trip) return no(tr('Finish your open adventure first'));
  if (!v) return no(tr('The visitor has left'));
  if (!m || m.biome !== biome) return no(tr('That Mochi does not live here'));
  delete s.adv.here[biome]; s.adv.next[biome] = s.clock.simNow + gap(s, biome);
  s.adv.trip = { biome, npc: v.npc, village: v.village, seed: v.seed, lead: uid, at: s.clock.simNow, pos: null, got: Array(ADV.tasks).fill(0), made: Array(ADV.tasks).fill(false) };
  return { ok: true };
}
export const leaveTrip = (s: GameState): void => { s.adv.trip = null; };

export const bits = (n: number): number => { let k = 0; for (; n; n &= n - 1) k++; return k; };
export const gathered = (t: AdvTrip, map: AdvMap, i: number) => bits(t.got[i]) >= map.tasks[i].items.length;
export const taskDone = (t: AdvTrip, map: AdvMap, i: number) => gathered(t, map, i) && (!map.tasks[i].goal || t.made[i]);
export const allDone = (t: AdvTrip, map: AdvMap) => map.tasks.every((_, i) => taskDone(t, map, i));
/** Notes one thing found. False if it was noted before. */
export function gather(s: GameState, map: AdvMap, task: number, item: number): boolean {
  const t = s.adv.trip; if (!t || !map.tasks[task]?.items[item] || t.got[task] & (1 << item)) return false;
  t.got[task] |= 1 << item; return true;
}
export function makeJob(s: GameState, map: AdvMap, task: number): boolean {
  const t = s.adv.trip; if (!t || t.made[task] || !map.tasks[task]?.goal || !gathered(t, map, task)) return false;
  t.made[task] = true; return true;
}

export type AdvPrize = { coins: number; fruit: number; egg: number; /** The kind of a card pack, when the village gave one. */ pack?: number };
/** Pays a finished adventure, once, and closes it. */
export function finishTrip(s: GameState): AdvPrize | null {
  const t = s.adv.trip; if (!t || !allDone(t, makeVillage(t.seed))) return null;
  const r = rng(t.seed ^ 0xadd);
  const coins = Math.max(ADV.minCoins, Math.round(incomePerHour(s) * ADV.coinMinutes / 60)); credit(s.ledger, 'coins', coins);
  s.fruit.common += ADV.fruit;
  const open = without(CAPSULES.eggOdds, finishedTiers(s, t.biome)), odds = open.some(p => p > 0) ? open : CAPSULES.eggOdds;
  let roll = r() * odds.reduce((a, p) => a + p, 0), egg = 0; while (egg < odds.length - 1 && roll >= odds[egg]) roll -= odds[egg++];
  s.eggs.push({ id: newId(s, 'egg'), biome: t.biome, source: 'gift', at: s.clock.simNow, ...(egg > 0 ? { atLeast: egg } : {}) });
  const pack = r() < PACK_WINS.visitor ? packKind(r) : undefined; if (pack !== undefined) givePack(s, t.biome, pack);
  s.adv.trip = null; s.adv.done++;
  return { coins, fruit: ADV.fruit, egg, ...(pack !== undefined ? { pack } : {}) };
}
export type { AdvState };
