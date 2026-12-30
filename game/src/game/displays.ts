// Card displays (owner, 2026-12-21): two in every large town (game/town.ts), each can be built from biome level 25 on. Tap a slot, then choose the card from the card book.
// Cards stay in the book. A card stands in one slot at a time: choosing it again moves it. Saved in CardState.shows, which older saves simply do not have.
import { cardOf } from '../data/cards.ts';
import { DISPLAY } from '../data/venues.ts';
import { biomeLevel, type GameState } from './economy.ts';
import { isWide } from './town.ts';

export type Shelf = (string | null)[];
/** A display built while it had three frames gets the other five. */
export const shelfOf = (s: GameState, biome: string, i: number): Shelf | null => { const x = s.cards.shows?.[biome]?.[i] ?? null; while (x && x.length < DISPLAY.slots) x.push(null); return x; };
export function displayStage(s: GameState, biome: string, i: number): 'locked' | 'ready' | 'built' { return shelfOf(s, biome, i) ? 'built' : isWide(s, biome) && biomeLevel(s, biome).level >= DISPLAY.level ? 'ready' : 'locked'; }
export function buildDisplay(s: GameState, biome: string, i: number): boolean {
  if (!DISPLAY.at[biome]?.[i] || displayStage(s, biome, i) !== 'ready') return false;
  const all = (s.cards.shows ??= {})[biome] ??= [null, null]; all[i] = Array.from({ length: DISPLAY.slots }, () => null); return true;
}
/** Every card on show, anywhere. */
export const onShow = (s: GameState): string[] => Object.values(s.cards.shows ?? {}).flatMap(b => b.flatMap(x => x ?? [])).filter(c => c !== null);
/** Puts a card the player owns into a slot, or takes the one there down (null). */
export function showCard(s: GameState, biome: string, i: number, slot: number, card: string | null): boolean {
  const shelf = shelfOf(s, biome, i); if (!shelf || slot < 0 || slot >= DISPLAY.slots || !Number.isInteger(slot)) return false;
  if (card !== null) { if (!cardOf(card) || !s.cards.own[card]) return false; for (const b of Object.values(s.cards.shows!)) for (const x of b) x?.forEach((c, k) => { if (c === card) x[k] = null; }); }
  shelf[slot] = card; return true;
}
/** For the save check. */
export const showsFine = (shows: unknown): boolean => shows === undefined || (typeof shows === 'object' && shows !== null && !Array.isArray(shows) && Object.entries(shows).every(([b, l]) => DISPLAY.at[b] && Array.isArray(l) && l.length === 2 && l.every(x => x === null || (Array.isArray(x) && x.length >= 1 && x.length <= DISPLAY.slots && x.every(c => c === null || (typeof c === 'string' && !!cardOf(c)))))));
