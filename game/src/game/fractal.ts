// Fractal Meadow, the hidden town: when its egg shows, what it costs, and opening it.
import { tr } from '../core/i18n.ts';
import { FRACTAL } from '../data/fractal.ts';
import { debit } from './ledger.ts';
import { biomeLevel, incomePerHour, sale, type GameState, type Result } from './economy.ts';

export const fractalOpen = (s: GameState): boolean => s.fractal.openedAt !== null;
/** The egg floats in Starlight Grotto. Once the meadow is open it stays there as the way in. */
export const echoShows = (s: GameState, biome: string): boolean =>
  biome === FRACTAL.egg.biome && !!s.biomes[biome]?.unlocked && (fractalOpen(s) || biomeLevel(s, biome).level >= FRACTAL.egg.level);
/** Two figures are enough for a price: 4.3e20, not 4.2873e20. */
const round = (n: number): number => { const k = Math.pow(10, Math.floor(Math.log10(n)) - 1); return Math.round(n / k) * k; };
/** The first touch sets the price; it does not run away while the player saves for it. */
export function askPrice(s: GameState): number { return s.fractal.price ??= round(Math.max(FRACTAL.least, incomePerHour(s) * FRACTAL.hours)); }
export const fractalPrice = (s: GameState): number => sale(s, askPrice(s));
export function openFractal(s: GameState): Result {
  if (fractalOpen(s) || !echoShows(s, FRACTAL.egg.biome)) return { ok: false, why: tr('Town locked') };
  if (!debit(s.ledger, 'coins', fractalPrice(s))) return { ok: false, why: tr('Not enough coins') };
  s.fractal.openedAt = s.clock.simNow; return { ok: true };
}
