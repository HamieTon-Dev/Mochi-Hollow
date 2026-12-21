// Rules of the adventures, without the engine: who visits when, the open adventure, and what it pays.
// All chance comes from the visit's own number, never from the stream that decides eggs.
import { ADV, VILLAGES, VISITORS } from '../data/adventures.ts';
import { CAPSULES } from '../data/capsules.ts';
import { makeVillage, mix, rng, type AdvMap } from './advMap.ts';
import { assignHomes, capacity, finishedTiers, incomePerHour, incubating, newId, refreshProgress, residents, without, attrsFromSeed, type AdvState, type AdvTrip, type AdvVisit, type GameState, type Mochi, type Result } from './economy.ts';
import { credit } from './ledger.ts';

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
/** How many duplicates walk along: 5 to 10. */
export const teamSize = (seed: number) => ADV.team[0] + mix(seed ^ 77) % (ADV.team[1] - ADV.team[0] + 1);
/** One Mochi of every kind that lives here, best first. */
export function leaders(s: GameState, biome: string): Mochi[] {
  const seen = new Set<string>();
  return residents(s, biome).sort((a, b) => b.tier - a.tier || a.uid.localeCompare(b.uid)).filter(m => !seen.has(m.speciesId) && seen.add(m.speciesId));
}

export function startTrip(s: GameState, biome: string, uid: string): Result {
  const v = visitHere(s, biome), m = s.mochi[uid];
  if (s.adv.trip) return no('Finish your open adventure first');
  if (!v) return no('The visitor has left');
  if (!m || m.biome !== biome) return no('That Mochi does not live here');
  delete s.adv.here[biome]; s.adv.next[biome] = s.clock.simNow + gap(s, biome);
  s.adv.trip = { biome, npc: v.npc, village: v.village, seed: v.seed, lead: uid, team: teamSize(v.seed), at: s.clock.simNow, pos: null, got: Array(ADV.tasks).fill(0), made: Array(ADV.tasks).fill(false) };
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

export type AdvPrize = { coins: number; fruit: number; egg: number; /** The duplicate that stays, if any. */ stays: string | null };
export const stayChance = (tier: number) => ADV.stay1 * ADV.stayFall ** tier;
/** Pays a finished adventure, once, and closes it. */
export function finishTrip(s: GameState): AdvPrize | null {
  const t = s.adv.trip; if (!t || !allDone(t, makeVillage(t.seed))) return null;
  const r = rng(t.seed ^ 0xadd), b = s.biomes[t.biome], m = s.mochi[t.lead];
  const coins = Math.max(ADV.minCoins, Math.round(incomePerHour(s) * ADV.coinMinutes / 60)); credit(s.ledger, 'coins', coins);
  s.fruit.common += ADV.fruit;
  const open = without(CAPSULES.eggOdds, finishedTiers(s, t.biome)), odds = open.some(p => p > 0) ? open : CAPSULES.eggOdds;
  let roll = r() * odds.reduce((a, p) => a + p, 0), egg = 0; while (egg < odds.length - 1 && roll >= odds[egg]) roll -= odds[egg++];
  s.eggs.push({ id: newId(s, 'egg'), biome: t.biome, source: 'gift', at: s.clock.simNow, ...(egg > 0 ? { atLeast: egg } : {}) });
  let stays: string | null = null;
  if (m && b?.unlocked && r() < stayChance(m.tier) && residents(s, t.biome).length + incubating(b) < capacity(b)) {
    const seed = mix(t.seed ^ 0x57a7), { attrs, specialty } = attrsFromSeed(seed), uid = newId(s, 'm');
    s.mochi[uid] = { uid, index: m.index, speciesId: m.speciesId, name: m.name, biome: m.biome, tier: m.tier, seed, attrs, specialty, home: null, pinned: false, bornAt: s.clock.simNow, jobs: 0 };
    const p = s.pedia[m.index]; s.pedia[m.index] = { first: p?.first ?? s.clock.simNow, count: (p?.count ?? 0) + 1 };
    assignHomes(s, t.biome); refreshProgress(s); stays = m.name;
  }
  s.adv.trip = null; s.adv.done++;
  return { coins, fruit: ADV.fruit, egg, stays };
}
export type { AdvState };
