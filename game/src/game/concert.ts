// When the next concert is. The show itself is only a show: nothing of the economy waits for it, and a concert that was missed is simply the next one.
import { CONCERT_PLAN, type ConcertEvery } from '../data/concert.ts';
import { hourAt, isNight, NIGHT } from './daytime.ts';
import { isWide } from './town.ts';
import type { GameState } from './economy.ts';

export type ConcertState = { /** Game clock (seconds) of the next concert. */ next: number; /** Concerts begun so far: the band wears other outfits each time. */ played: number;
  /** The next concert welcomes a town that just grew: it does not wait for the night. Older saves do not have it. */ soon?: boolean };
/** What the player chose in Settings: no concerts at all, or how often. */
export type ConcertWish = { on: boolean; every: ConcertEvery };
export const USUAL: ConcertWish = { on: true, every: 'two' };
/** The first concert is planned as soon as there is a larger town. */
export function concertOf(s: GameState, wish: ConcertWish = USUAL): ConcertState | null {
  if (!s.concert && Object.keys(s.biomes).some(b => isWide(s, b))) s.concert = { next: s.clock.simNow + CONCERT_PLAN.every[wish.every], played: 0 };
  return s.concert ?? null;
}
/** Is it time, here? Only a larger town has a stage; never when the player switched concerts off; with "at night only" a concert waits for the night. */
export const concertDue = (s: GameState, biome: string, wish: ConcertWish = USUAL, hour: number = hourAt(s.clock.simNow)): boolean => {
  const c = concertOf(s, wish); return !!c && wish.on && isWide(s, biome) && s.clock.simNow >= c.next && (wish.every !== 'night' || !!c.soon || isNight(hour));
};
/** A town just grew (owner, 2026-12-22): its concert is one to two minutes away, whatever the rhythm in Settings; never when concerts are switched off.
 * A concert that was due sooner anyway stays where it is. */
export function welcomeConcert(s: GameState, roll: number = Math.random()): void {
  const [a, b] = CONCERT_PLAN.welcome, at = s.clock.simNow + a + Math.min(1, Math.max(0, roll)) * (b - a), c = s.concert ?? (s.concert = { next: at, played: 0 });
  c.next = Math.min(c.next, at); c.soon = true;
}
/** The band is on its way: the next concert is one gap from now. Returns which concert this is (0 = the first). */
export function beginConcert(s: GameState, wish: ConcertWish = USUAL): number {
  const c = concertOf(s, wish) ?? (s.concert = { next: 0, played: 0 }); c.next = s.clock.simNow + CONCERT_PLAN.every[wish.every]; delete c.soon; return c.played++;
}
/** Seconds until the next concert can begin, for the poster: null when concerts are switched off or there is no larger town yet.
 * With "at night only" a concert that would fall into the day waits for the evening. */
export function concertWait(s: GameState, wish: ConcertWish = USUAL, hourOf: (t: number) => number = hourAt): number | null {
  const c = concertOf(s, wish); if (!c || !wish.on) return null;
  let wait = Math.max(0, c.next - s.clock.simNow);
  if (wish.every === 'night' && !c.soon) { const h = hourOf(s.clock.simNow + wait); if (!isNight(h)) wait += (NIGHT.from - h) * 3600; }
  return wait;
}
/** The player chose another rhythm: the next concert is never further away than the new gap. */
export function retime(s: GameState, wish: ConcertWish): void { const c = s.concert; if (c) c.next = Math.min(c.next, s.clock.simNow + CONCERT_PLAN.every[wish.every]); }
export const concertFine = (c: unknown): boolean => c === undefined || (!!c && typeof c === 'object' && [(c as ConcertState).next, (c as ConcertState).played].every(n => typeof n === 'number' && Number.isFinite(n) && n >= 0) && ['undefined', 'boolean'].includes(typeof (c as ConcertState).soon));
