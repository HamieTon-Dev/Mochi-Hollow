// When the next concert is. The show itself is only a show: nothing of the economy waits for it, and a concert that was missed is simply the next one.
import { CONCERT_PLAN } from '../data/concert.ts';
import { isWide } from './town.ts';
import type { GameState } from './economy.ts';

export type ConcertState = { /** Game clock (seconds) of the next concert. */ next: number; /** Concerts begun so far: the band wears other outfits each time. */ played: number };
const gap = (rnd: () => number) => CONCERT_PLAN.every.min + rnd() * (CONCERT_PLAN.every.max - CONCERT_PLAN.every.min);
/** The first concert is planned as soon as there is a larger town. */
export function concertOf(s: GameState, rnd: () => number = Math.random): ConcertState | null {
  if (!s.concert && Object.keys(s.biomes).some(b => isWide(s, b))) s.concert = { next: s.clock.simNow + gap(rnd), played: 0 };
  return s.concert ?? null;
}
/** Is it time, here? Only a larger town has a stage. */
export const concertDue = (s: GameState, biome: string, rnd: () => number = Math.random): boolean => { const c = concertOf(s, rnd); return !!c && isWide(s, biome) && s.clock.simNow >= c.next; };
/** The band is on its way: the next concert is 1.5 to 3.4 hours from now. Returns which concert this is (0 = the first). */
export function beginConcert(s: GameState, rnd: () => number = Math.random): number {
  const c = concertOf(s, rnd) ?? (s.concert = { next: 0, played: 0 }); c.next = s.clock.simNow + gap(rnd); return c.played++;
}
export const concertFine = (c: unknown): boolean => c === undefined || (!!c && typeof c === 'object' && [(c as ConcertState).next, (c as ConcertState).played].every(n => typeof n === 'number' && Number.isFinite(n) && n >= 0));
