// Trading card rules: packs in the bag, opening them, and the cards a player owns. Engine-free.
import { cardOdds, cardOf, cardsIn, PACK, PACK_WINS, packKind, STAR_ZONE, type Card } from '../data/cards.ts';
import { mix, rng } from './advMap.ts';
import { dayOf } from './goals.ts';
import { FAMILY_EGG, familyOfEgg, type Family } from '../data/families.ts';
import { newId, rand, type GameState } from './economy.ts';

export type PackItem = { id: string; biome: string; /** 0-11 a rarity, 12-14 a family, like the eggs. */ kind: number; at: number };
export type CardState = { /** Copies per card. */ own: Record<string, number>; /** Cards not yet looked at in the book. */ fresh: string[]; packs: PackItem[]; opened: number;
  /** Won packs: how many chances were drawn so far, and how many packs came today from things that can be done over and over. */ rolls?: number; day?: number; today?: number;
  /** Card displays per biome: what stands in their slots; null where none is built yet (game/displays.ts). */ shows?: Record<string, ((string | null)[] | null)[]> };
export type Pulled = { card: Card; isNew: boolean };
export type PackPile = { biome: string; kind: number; n: number; /** The pack opened next. */ id: string };

export function givePack(s: GameState, biome: string, kind: number): PackItem { const p = { id: newId(s, 'pack'), biome, kind, at: s.clock.simNow }; s.cards.packs.push(p); return p; }
/** A pack won on a journey holds cards of the biome where the travelling Mochi lives. */
export const packHome = (s: GameState): string => { const m = s.isle.lead ? s.mochi[s.isle.lead] : null; return m && s.biomes[m.biome]?.unlocked ? m.biome : Object.values(s.biomes).find(b => b.unlocked)!.id; };
export type PackWhy = 'chapter' | 'wish' | 'level' | 'replay' | 'fish';
/** Maybe a pack for something done in an adventure land (chances: PACK_WINS). Its kind, with the pack already in the bag, or null. The chances have a stream of their own, so they never move the one that decides eggs. */
export function winPack(s: GameState, biome: string, why: PackWhy): number | null {
  const c = s.cards, again = why === 'replay' || why === 'fish', r = rng(mix(mix(s.createdAt) ^ mix((c.rolls = (c.rolls ?? 0) + 1) * 7919)));
  if (again) { const day = dayOf(s); if (c.day !== day) { c.day = day; c.today = 0; } if ((c.today ?? 0) >= PACK_WINS.repeatsPerDay) return null; }
  if (r() >= PACK_WINS[why]) return null;
  if (again) c.today = (c.today ?? 0) + 1;
  const kind = packKind(r); givePack(s, biome, kind); return kind;
}
/** The packs in the bag, equal ones on one pile: the biome the player is in first, then the families, then rarest first. */
export function packPiles(s: GameState, here: string): PackPile[] {
  const out = new Map<string, PackPile>(); for (const p of s.cards.packs) { const k = `${p.biome}:${p.kind}`, o = out.get(k); if (o) o.n++; else out.set(k, { biome: p.biome, kind: p.kind, n: 1, id: p.id }); }
  return [...out.values()].sort((a, b) => Number(b.biome === here) - Number(a.biome === here) || b.kind - a.kind || (a.biome < b.biome ? -1 : 1));
}
const draw = (s: GameState, biome: string, min: number, family: Family | null): Card => {
  const odds = cardOdds(min); let r = rand(s), tier = odds.length - 1; for (let t = min; t < odds.length; t++) { if (r < odds[t]) { tier = t; break; } r -= odds[t]; }
  const of = cardsIn(biome, tier, family); return of[Math.floor(rand(s) * of.length)];
};
/** Opens a pack: the cards are the player's at once, before anything moves on the screen. The last one of a rarity pack is always of its rarity or better; a family pack holds any rarity, like a family egg. */
export function openPack(s: GameState, id: string): Pulled[] | null {
  const i = s.cards.packs.findIndex(p => p.id === id); if (i < 0) return null;
  const [p] = s.cards.packs.splice(i, 1), family = familyOfEgg(p.kind), base = p.kind < FAMILY_EGG ? p.kind : 0, out: Pulled[] = [];
  for (let k = 0; k < PACK.cards; k++) {
    const card = draw(s, p.biome, k === PACK.cards - 1 ? base : Math.max(0, base - PACK.below), family), n = s.cards.own[card.id] ?? 0;
    s.cards.own[card.id] = n + 1; if (!n) s.cards.fresh.push(card.id); out.push({ card, isNew: !n });
  }
  s.cards.opened++; return out;
}
/** Cards found, of one chapter or of all the packs (prize cards are counted in their own chapter only). */
export const cardsFound = (s: GameState, biome?: string): number => Object.keys(s.cards.own).filter(id => biome ? cardOf(id)?.biome === biome : cardOf(id)?.biome !== STAR_ZONE).length;
/** The player looked at these cards in the book. */
export function seeCards(s: GameState, ids: readonly string[]): boolean { const n = s.cards.fresh.length; s.cards.fresh = s.cards.fresh.filter(x => !ids.includes(x)); return s.cards.fresh.length < n; }
