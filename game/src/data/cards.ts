// Trading cards (owner, 2026-12-21): one card for every Mochi of the biomes, 4,985 in all. A card is known by its biome and its Mochi, so new Mochi simply bring new cards.
// Packs come in the same kinds as the eggs: 0-11 a rarity, 12-14 Angel, Fairy and Elemental (FAMILY_EGG). Cards of a family are only in the packs of that family, as their Mochi are only in its eggs.
// PROVISIONAL numbers: what a pack holds.
import { an, tr } from '../core/i18n.ts';
import { BIOMES } from './biomes.ts';
import { eggOfFamily, FAMILIES, FAMILY_EGG, FAMILY_NAMES, familyOfEgg, type Family } from './families.ts';
import { RARITIES } from './rarity.ts';
import { SPECIES, STAR_SPECIES } from './species.ts';
import { AWARDS, STAR_EGG_CARD, starCard } from './goals.ts';

export type Card = { /** biome.species */ id: string; biome: string; tier: number; /** The Mochi on it. The Star Egg card has none: it shows an egg. So nothing may take this name for a Mochi without looking (cardPets below). */ art?: string; name: string; family?: Family; /** A card no pack holds: what it shows in place of a Mochi. */ prize?: 'egg'; /** Place among the cards of its rarity, from 1, and how many those are. */ no: number; of: number };
export const PACK = { cards: 3, /** The other two cards of a rarity pack may be this many rarities lower than the pack. */ below: 2 };
/** PROVISIONAL (the owner decides after trying). A pack that is won or stands in the Mochi Mart: the chance of each rarity, Common first (the egg chances of the capsules), and how often it is an Angel, Fairy or Elemental pack instead. */
export const PACK_WINS = {
  odds: [0.5, 0.25, 0.13, 0.065, 0.03, 0.013, 0.006, 0.003, 0.0015, 0.0008, 0.0005, 0.0002], family: 0.08,
  /** Chance of a pack: a visitor's village helped; a story chapter of a land or the island finished; a daily wish or favor granted; a game level beaten for the first time. */
  visitor: 0.5, chapter: 1, wish: 0.35, level: 0.25,
  /** Things that can be done over and over: a game played again, a fish landed. Only so many packs a day come from them. */
  replay: 0.12, fish: 0.06, repeatsPerDay: 2,
} as const;
/** Draws the kind of a pack with `r`, a stream of numbers from 0 to 1. */
export function packKind(r: () => number, atLeast = 0): number {
  if (r() < PACK_WINS.family) return FAMILY_EGG + Math.floor(r() * FAMILIES.length);
  const odds = (PACK_WINS.odds as readonly number[]).map((p, t) => t < atLeast ? 0 : p); let roll = r() * odds.reduce((a, p) => a + p, 0), t = atLeast; while (t < odds.length - 1 && roll >= odds[t]) roll -= odds[t++]; return t;
}
const kin = (f?: Family) => f ? eggOfFamily(f) : 0;
/** Every card of a biome: rarity after rarity, in each first the Mochi of the normal eggs, then Angel, Fairy and Elemental. */
export const CARDS: Record<string, Card[]> = Object.fromEntries(BIOMES.map(b => [b.id, RARITIES.flatMap((_, tier) => {
  const row = SPECIES[b.id].filter(x => x.tier === tier).map((x, i) => ({ x, i })).sort((a, c) => kin(a.x.family) - kin(c.x.family) || a.i - c.i);
  return row.map(({ x }, i): Card => ({ id: `${b.id}.${x.id}`, biome: b.id, tier, art: x.id, name: x.name, family: x.family, no: i + 1, of: row.length }));
})]));
/** Cards that no pack holds (owner, 2026-12-22): each is the prize of a far award (data/goals.ts). In place of a biome they carry a star: the highest rarity there is. */
export const STAR_ZONE = 'star', STAR_NAME = 'Star cards';
export const PRIZE_CARDS: Card[] = [{ id: STAR_EGG_CARD, biome: STAR_ZONE, tier: RARITIES.length - 1, name: 'The Star Egg', prize: 'egg', no: 1, of: 1 + STAR_SPECIES.length },
  ...STAR_SPECIES.map((x, k): Card => ({ id: starCard(x.id), biome: STAR_ZONE, tier: x.tier, art: x.id, name: x.name, no: 2 + k, of: 1 + STAR_SPECIES.length }))];
const byId = new Map([...Object.values(CARDS).flat(), ...PRIZE_CARDS].map(c => [c.id, c]));
export const cardOf = (id: string): Card | undefined => byId.get(id);
/** The Mochi pictures a row of cards needs, each once. Empty frames, cards without a Mochi (the Star Egg) and cards this version does not know are left out. */
export const cardPets = (ids: readonly (string | null | undefined)[]): string[] => [...new Set(ids.flatMap(id => (id ? cardOf(id)?.art : undefined) ?? []))];
/** The award a Star card comes from (owner, 2026-12-22: a Star card says "Unknown" until it is found, then which reward it came from). */
export const cardAward = (id: string): string | undefined => AWARDS.find(a => a.card === id || (a.star !== undefined && !!STAR_SPECIES[a.star] && starCard(STAR_SPECIES[a.star].id) === id))?.name;
/** Every card there is: the 4,985 of the packs and the prize cards (owner, 2026-12-22: they count to the collection, and every card added raises this number). */
export const CARD_COUNT = byId.size;
const piles = new Map<string, Card[]>();
/** The cards of one rarity that a pack can hold. */
export function cardsIn(biome: string, tier: number, family: Family | null): Card[] { const k = `${biome}:${tier}:${family}`; let l = piles.get(k); if (!l) piles.set(k, l = CARDS[biome].filter(c => c.tier === tier && (c.family ?? null) === family)); return l; }
/** Chance of every rarity for a card that is `min` or better: the weights of the eggs. */
export function cardOdds(min: number): number[] { const w = RARITIES.map((r, t) => t < min ? 0 : r.weight), sum = w.reduce((a, x) => a + x, 0); return w.map(x => x / sum); }
/** The name a pack carries: its family (Angel) or its rarity (Rare). Names stay as they are in every language. */
export const packWord = (kind: number): string => { const f = familyOfEgg(kind); return f ? FAMILY_NAMES[f].name : RARITIES[kind].name; };
export const packName = (kind: number): string => tr`${packWord(kind)} pack`;
export const cardPackName = (kind: number): string => tr`${packWord(kind)} card pack`;
/** "A Rare pack of cards", "An Epic pack of cards". */
export const aPack = (kind: number, cap = true): string => { const f = familyOfEgg(kind), n = f ? FAMILY_NAMES[f].name : RARITIES[kind].name; return cap ? (an(n) ? tr`An ${n} pack of cards` : tr`A ${n} pack of cards`) : an(n) ? tr`an ${n} pack of cards` : tr`a ${n} pack of cards`; };
