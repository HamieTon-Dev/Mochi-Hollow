// Trading cards (owner, 2026-12-21): one card for every Mochi of the biomes, 4,985 in all. A card is known by its biome and its Mochi, so new Mochi simply bring new cards.
// Packs come in the same kinds as the eggs: 0-11 a rarity, 12-14 Angel, Fairy and Elemental (FAMILY_EGG). Cards of a family are only in the packs of that family, as their Mochi are only in its eggs.
// PROVISIONAL numbers: what a pack holds.
import { BIOMES } from './biomes.ts';
import { eggOfFamily, FAMILY_NAMES, familyOfEgg, type Family } from './families.ts';
import { RARITIES } from './rarity.ts';
import { SPECIES } from './species.ts';

export type Card = { /** biome.species */ id: string; biome: string; tier: number; art: string; name: string; family?: Family; /** Place among the cards of its rarity, from 1, and how many those are. */ no: number; of: number };
export const PACK = { cards: 3, /** The other two cards of a rarity pack may be this many rarities lower than the pack. */ below: 2 };
const kin = (f?: Family) => f ? eggOfFamily(f) : 0;
/** Every card of a biome: rarity after rarity, in each first the Mochi of the normal eggs, then Angel, Fairy and Elemental. */
export const CARDS: Record<string, Card[]> = Object.fromEntries(BIOMES.map(b => [b.id, RARITIES.flatMap((_, tier) => {
  const row = SPECIES[b.id].filter(x => x.tier === tier).map((x, i) => ({ x, i })).sort((a, c) => kin(a.x.family) - kin(c.x.family) || a.i - c.i);
  return row.map(({ x }, i): Card => ({ id: `${b.id}.${x.id}`, biome: b.id, tier, art: x.id, name: x.name, family: x.family, no: i + 1, of: row.length }));
})]));
const byId = new Map(Object.values(CARDS).flat().map(c => [c.id, c]));
export const cardOf = (id: string): Card | undefined => byId.get(id);
export const CARD_COUNT = byId.size;
const piles = new Map<string, Card[]>();
/** The cards of one rarity that a pack can hold. */
export function cardsIn(biome: string, tier: number, family: Family | null): Card[] { const k = `${biome}:${tier}:${family}`; let l = piles.get(k); if (!l) piles.set(k, l = CARDS[biome].filter(c => c.tier === tier && (c.family ?? null) === family)); return l; }
/** Chance of every rarity for a card that is `min` or better: the weights of the eggs. */
export function cardOdds(min: number): number[] { const w = RARITIES.map((r, t) => t < min ? 0 : r.weight), sum = w.reduce((a, x) => a + x, 0); return w.map(x => x / sum); }
export const packName = (kind: number): string => { const f = familyOfEgg(kind); return `${f ? FAMILY_NAMES[f].name : RARITIES[kind].name} pack`; };
