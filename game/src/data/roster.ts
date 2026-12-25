// Egg index -> biome -> species/variant mapping. STABLE: changing this file
// changes which Mochi an existing egg index hatches, so it needs a migration.
import type { Family } from './families.ts';
import { CORE_SPECIES, EXTRA_SPECIES, LAND_SPECIES, SPECIAL_SPECIES, SPECIES, STAR_SPECIES, WINTER_SPECIES, type Species } from './species.ts';
import eggIndex from './egg_index.json' with { type: 'json' };

/**
 * Nine planned biome slots. Each tier's legacy indices are dealt round-robin
 * across these slots, so adding a biome later never moves an existing index.
 * Slots without a launched biome keep their indices in reserve.
 */
export const INDEX_BIOME_SLOTS = [
  'sprout_meadow', 'petal_creek', 'honey_orchard', 'tide_lagoon', 'starlight_grotto',
  'maple_glade', 'frostbell_hollow', 'cloudberry_heights', 'moonlit_springs',
] as const;

export const LEGACY_TIER_KEYS = eggIndex.tiers as string[];

function legacyIndices(biome: string, tier: number): number[] {
  const slot = INDEX_BIOME_SLOTS.indexOf(biome as typeof INDEX_BIOME_SLOTS[number]);
  if (slot < 0) return [];
  return (eggIndex.byTier[tier] as number[]).filter((_, i) => i % INDEX_BIOME_SLOTS.length === slot);
}

/** Mochi added after the original 2222 eggs each get one egg number far above them, so no old egg ever changes. */
const EXTRA_FROM = 10000, EXTRA_PER_BIOME = 10000, EXTRA_PER_TIER = 500;
const extra = new Map<number, Species>(), pools = new Map<string, number[]>();
for (const [n, b] of INDEX_BIOME_SLOTS.entries()) {
  for (let t = 0; t < LEGACY_TIER_KEYS.length; t++) pools.set(`${b}:${t}`, legacyIndices(b, t));
  for (const x of EXTRA_SPECIES[b] ?? []) {
    const i = EXTRA_FROM + n * EXTRA_PER_BIOME + x.tier * EXTRA_PER_TIER + Number(x.concept.slice(4));
    if (extra.has(i)) throw new Error(`Egg ${i} has two Mochi`);
    extra.set(i, x); pools.get(`${b}:${x.tier}`)!.push(i);
  }
}
/** Winter Mochi have their own numbers, far above all others: biome slot, then place in the list. */
const WINTER_FROM = 200000, WINTER_PER_BIOME = 1000;
const winterPools = new Map<string, number[]>();
for (const [n, b] of INDEX_BIOME_SLOTS.entries()) (WINTER_SPECIES[b] ?? []).forEach((x, k) => {
  const i = WINTER_FROM + n * WINTER_PER_BIOME + k, key = `${b}:${x.tier}`;
  extra.set(i, x); winterPools.set(key, [...(winterPools.get(key) ?? []), i]);
});
/** Mochi with rules of their own have numbers between the added Mochi and the Winter ones: a hundred for each of them, one per biome slot. */
const SPECIAL_FROM = 150000, SPECIAL_PER = 100;
/** ReaderGecko (owner, 2026-12-22 and 2026-12-23): he can hatch in every town, and he is the last of each town's Glitched Encrypted Mochi: he stands at the end of
 *  that part of the Mochipedia and counts towards the town's totals like the others. So every town has an egg number of its own for him.
 *  A Glitched Encrypted egg holds him now and then (game/economy.ts pickIndex); he is not drawn like the others. */
export const READER_GECKO = { tier: SPECIAL_SPECIES[0].tier, art: SPECIAL_SPECIES[0].id } as const;
for (let k = 0; k < SPECIAL_PER; k++) extra.set(SPECIAL_FROM + k, SPECIAL_SPECIES[0]);
export const isReader = (index: number): boolean => index >= SPECIAL_FROM && index < SPECIAL_FROM + SPECIAL_PER;
/** He lives in the towns that are in the game (their own Mochi are drawn). */
export const readerLives = (biome: string): boolean => !!CORE_SPECIES[biome]?.length;
/** His egg number in this town. */
export const readerIndex = (biome: string): number => SPECIAL_FROM + Math.max(0, INDEX_BIOME_SLOTS.indexOf(biome as typeof INDEX_BIOME_SLOTS[number]));
for (const b of INDEX_BIOME_SLOTS) if (readerLives(b)) pools.get(`${b}:${READER_GECKO.tier}`)!.push(readerIndex(b));
/** Angel, Fairy or Elemental, or null. */
export const familyOf = (index: number): Family | null => extra.get(index)?.family ?? null;
export const isWinter = (index: number): boolean => index >= WINTER_FROM && index < LAND_FROM;
/** The Mochi of the adventure lands: land, then place in its list. They hatch only from the land's own eggs, in any biome. */
const LAND_FROM = 300000, LAND_PER = 100, LAND_ORDER = Object.keys(LAND_SPECIES);
for (const [n, l] of LAND_ORDER.entries()) LAND_SPECIES[l].forEach((x, k) => extra.set(LAND_FROM + n * LAND_PER + k, x));
export const isLand = (index: number): boolean => index >= LAND_FROM;
/** The land an egg number belongs to. */
/** Star Mochi: far above the lands, in the order of STAR_SPECIES. Counted with the land Mochi (isLand), because they too hatch only from their own eggs. */
const STAR_FROM = 390000;
STAR_SPECIES.forEach((x, k) => extra.set(STAR_FROM + k, x));
export const isStar = (index: number): boolean => index >= STAR_FROM && index < STAR_FROM + 1000;
export const starIndex = (k: number): { tier: number; index: number } => ({ tier: STAR_SPECIES[k].tier, index: STAR_FROM + k });
/** The picture name of the star egg, where a land's name goes. */
export const STAR_LAND = 'star';
export const landOf = (index: number): string => isStar(index) ? STAR_LAND : LAND_ORDER[Math.floor((index - LAND_FROM) / LAND_PER)] ?? LAND_ORDER[0];
export const landIndex = (land: string, k: number): { tier: number; index: number } => ({ tier: LAND_SPECIES[land][k].tier, index: LAND_FROM + LAND_ORDER.indexOf(land) * LAND_PER + k });
/** Egg numbers of this biome's Winter Mochi of one rarity. */
export const winterIndices = (biome: string, tier: number): number[] => winterPools.get(`${biome}:${tier}`) ?? [];
/** Every egg number that can hatch from a normal egg in this biome at this rarity. */
export const indicesFor = (biome: string, tier: number): number[] => pools.get(`${biome}:${tier}`) ?? [];

/** Is there really a Mochi with this egg number, of this rarity, that can live in this biome? Normal, family and Winter Mochi belong to one biome; Mochi of the adventure lands and Star Mochi live in any launched biome, and so does ReaderGecko under any of his numbers. For what comes from outside the game (a friend's trade): speciesFor answers for any number. */
export const mochiExists = (biome: string, tier: number, index: number): boolean =>
  isLand(index) || isReader(index) ? extra.get(index)?.tier === tier && !!CORE_SPECIES[biome]?.length : indicesFor(biome, tier).includes(index) || winterIndices(biome, tier).includes(index);

export type SpeciesDef = { id: string; name: string; biome: string; tier: number; art: string; placeholder: boolean };

/**
 * Which species an egg index hatches. A tier's original indices are dealt in order across
 * its three species, so the first three new eggs of a tier show all three.
 * Biomes whose roster is not drawn yet use the three pilot Mochi as stand-ins.
 */
const PILOTS = ['sproutbun', 'bubblefin', 'honeybop'];
const place = new Map<number, number>();
for (const b of INDEX_BIOME_SLOTS) for (let t = 0; t < LEGACY_TIER_KEYS.length; t++) indicesFor(b, t).forEach((i, n) => place.set(i, n));

export function speciesFor(biome: string, tier: number, index: number): SpeciesDef {
  const drawn = CORE_SPECIES[biome]?.filter(x => x.tier === tier);
  if (drawn?.length) {
    const sp = extra.get(index) ?? drawn[(place.get(index) ?? index) % drawn.length];
    return { id: `${biome}.t${String(tier).padStart(2, '0')}.${sp.id}`, name: sp.name, biome, tier, art: sp.id, placeholder: false };
  }
  const art = PILOTS[(tier + index) % PILOTS.length];
  return { id: `${biome}.t${String(tier).padStart(2, '0')}.placeholder`, name: art[0].toUpperCase() + art.slice(1), biome, tier, art, placeholder: true };
}

/** Every Mochi artwork a biome can show. The world loads only the ones that live or are warming there. */
export const artFor = (biome: string): string[] => SPECIES[biome] ? [...SPECIES[biome], ...(WINTER_SPECIES[biome] ?? []), ...Object.values(LAND_SPECIES).flat(), ...SPECIAL_SPECIES].map(x => x.id) : PILOTS;

/** Deterministic cosmetic variant (palette/markings/accessory) for an index. */
export const variantFor = (index: number) => ({ palette: index % 8, markings: Math.floor(index / 8) % 6, accessory: Math.floor(index / 48) % 5 });
