// Day and night follow the real clock: the saved game clock shown in the player's own time zone.
// Looks and naps only. Income runs on the plain rhythm (workSeconds), so night never changes earnings.
import { activityAt, rhythmOf, type Activity } from './economy.ts';

/** Night sleep is this much longer (owner's number). Night for Mochi: from `from` to `to` o'clock. */
export const NIGHT = { sleep: 1.3, from: 20, to: 6 } as const;

/** Dev-only: pretend it is this hour (null = real time). */
let devHour: number | null = null;
export const setDevHour = (h: number | null) => { if (import.meta.env?.DEV) devHour = h; };

const zoneSeconds = (t: number) => -new Date(t * 1000).getTimezoneOffset() * 60;
/** Local hour 0..24 at game time t (seconds). */
export function hourAt(t: number, zone = zoneSeconds(t)): number {
  return devHour ?? ((((t + zone) % 86400) + 86400) % 86400) / 3600;
}
export const isNight = (hour: number): boolean => hour >= NIGHT.from || hour < NIGHT.to;

export type Sky = { /** Light the world is multiplied by, 0..1 each. */ light: [number, number, number]; /** Lamps 0..1. */ lamps: number; /** Moonlight 0..1. */ moon: number; /** Low sun 0..1. */ sun: number };
type Key = [hour: number, r: number, g: number, b: number, lamps: number, moon: number, sun: number];
const KEYS: Key[] = [
  [0, 0.36, 0.43, 0.74, 1, 1, 0],
  [4.75, 0.36, 0.43, 0.74, 1, 1, 0],
  [5.75, 0.72, 0.6, 0.86, 0.65, 0.3, 0.4],     // first light
  [6.5, 1, 0.82, 0.88, 0.2, 0, 1],                // sunrise
  [7.75, 1, 0.95, 0.93, 0, 0, 0.35],
  [9, 1, 1, 1, 0, 0, 0],
  [16.5, 1, 1, 1, 0, 0, 0],
  [18, 1, 0.87, 0.72, 0.05, 0, 0.55],
  [19, 1, 0.68, 0.56, 0.35, 0, 1],               // sunset
  [20, 0.64, 0.5, 0.74, 0.8, 0.35, 0.3],         // dusk
  [21, 0.36, 0.43, 0.74, 1, 1, 0],
  [24, 0.36, 0.43, 0.74, 1, 1, 0],
];
export function skyAt(hour: number): Sky {
  const h = Math.min(24, Math.max(0, hour)), i = Math.max(1, KEYS.findIndex(k => k[0] >= h));
  const a = KEYS[i - 1], b = KEYS[i], f = (h - a[0]) / (b[0] - a[0]), s = f * f * (3 - 2 * f);
  const v = (n: number) => a[n] + (b[n] - a[n]) * s;
  return { light: [v(1), v(2), v(3)], lamps: v(4), moon: v(5), sun: v(6) };
}

/** What a Mochi is seen doing. A nap that starts at night lasts 1.3x as long and runs into whatever follows. */
export function seenActivityAt(seed: number, t: number, zone?: number): { act: Activity; start: number; end: number } {
  const now = activityAt(seed, t), rh = rhythmOf(seed);
  let at = 0;
  for (const x of rh.segments) { if (x.act === 'sleep') break; at += x.len; }
  const len = rh.segments.find(x => x.act === 'sleep')!.len;
  const since = (((t + rh.offset - at) % rh.cycle) + rh.cycle) % rh.cycle, start = t - since;
  const end = start + len * (isNight(hourAt(start, zone)) ? NIGHT.sleep : 1);
  if (t < end) return { act: 'sleep', start, end };
  return { act: now.act, start: Math.max(now.start, end), end: now.end };
}

/** Owner, 2026-12-22: about a quarter of the time every Mochi just wants to explore the town: look at the decorations (with hearts), look at the eggs,
 * wander anywhere on the map. Each Mochi has its own stretches, of random length, at random moments. Only what is SEEN changes: the economy pays by the
 * rhythm exactly as before. A Mochi that is asleep stays asleep. `cycle` seconds hold one stroll each; a stroll lasts share +- spread of it. */
export const STROLL = { share: 0.25, spread: 0.1, cycle: 720 } as const;
const mix = (a: number, b: number): number => { let h = (a ^ Math.imul(b + 0x9e3779b9, 0x85ebca6b)) >>> 0; h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
export function strollAt(seed: number, t: number): { on: boolean; start: number; end: number } {
  const off = mix(seed, 7) * STROLL.cycle, k = Math.floor((t + off) / STROLL.cycle), base = k * STROLL.cycle - off;
  const len = STROLL.cycle * (STROLL.share - STROLL.spread + mix(seed, k * 2 + 11) * STROLL.spread * 2), start = base + mix(seed, k * 2 + 12) * (STROLL.cycle - len);
  return { on: t >= start && t < start + len, start, end: start + len };
}
/** What a Mochi is seen doing, strolls included. */
export const strolling = (seed: number, t: number, zone?: number): boolean => strollAt(seed, t).on && seenActivityAt(seed, t, zone).act !== 'sleep';

/** What a strolling Mochi can feel like (owner, 2026-12-22: "They need natural movement and desires"). */
export type Desire = 'decor' | 'eggs' | 'friend' | 'spot' | 'roam';
/** How much the average Mochi likes each. Every Mochi has its own multiple of these, fixed for life:
 *  one keeps going back to the eggs, another is mostly found at its own quiet spot. */
export const DESIRES: Record<Desire, number> = { decor: 3, eggs: 1.5, friend: 1.5, spot: 2.5, roam: 1.5 };
/** This Mochi's own tastes, and how calm it is (0 lively .. 1 very calm: it walks slower and stays longer). */
export function tastes(seed: number): { like: Record<Desire, number>; calm: number } {
  const like = {} as Record<Desire, number>; let n = 20;
  for (const k of Object.keys(DESIRES) as Desire[]) like[k] = DESIRES[k] * (0.3 + mix(seed, n++) * 1.4);
  return { like, calm: mix(seed, 31) };
}
/** What it feels like next, among what is there to choose, by its tastes. The eggs, its friend and its own spot are never chosen twice in a row; another decoration or another corner of town may follow the last one. */
export function pickDesire(like: Record<Desire, number>, roll: number, can: readonly Desire[], last?: Desire): Desire {
  const open = can.filter(k => k !== last || k === 'decor' || k === 'roam'), pool = open.length ? open : [...can];
  let r = roll * pool.reduce((a, k) => a + like[k], 0);
  for (const k of pool) { r -= like[k]; if (r < 0) return k; }
  return pool[pool.length - 1] ?? 'roam';
}
/** How much this Mochi likes one named thing (a decoration, another Mochi), 0 to 1: its own, and always the same. */
export const liking = (seed: number, what: string): number => mix(seed, [...what].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7));
