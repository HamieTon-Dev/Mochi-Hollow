// Egg index -> biome -> species/variant mapping. STABLE: changing this file
// changes which Mochi an existing egg index hatches, so it needs a migration.
import { SPECIES } from './species.ts';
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

export function indicesFor(biome: string, tier: number): number[] {
  const slot = INDEX_BIOME_SLOTS.indexOf(biome as typeof INDEX_BIOME_SLOTS[number]);
  if (slot < 0) return [];
  return (eggIndex.byTier[tier] as number[]).filter((_, i) => i % INDEX_BIOME_SLOTS.length === slot);
}

export type SpeciesDef = { id: string; name: string; biome: string; tier: number; art: string; placeholder: boolean };

/**
 * Which species an egg index hatches. A tier's indices are dealt in order across
 * its three species, so the first three new eggs of a tier show all three.
 * Biomes whose roster is not drawn yet use the three pilot Mochi as stand-ins.
 */
const PILOTS = ['sproutbun', 'bubblefin', 'honeybop'];
const place = new Map<number, number>();
for (const b of INDEX_BIOME_SLOTS) for (let t = 0; t < LEGACY_TIER_KEYS.length; t++) indicesFor(b, t).forEach((i, n) => place.set(i, n));

export function speciesFor(biome: string, tier: number, index: number): SpeciesDef {
  const drawn = SPECIES[biome]?.filter(x => x.tier === tier);
  if (drawn?.length) {
    const sp = drawn[(place.get(index) ?? index) % drawn.length];
    return { id: `${biome}.t${String(tier).padStart(2, '0')}.${sp.id}`, name: sp.name, biome, tier, art: sp.id, placeholder: false };
  }
  const art = PILOTS[(tier + index) % PILOTS.length];
  return { id: `${biome}.t${String(tier).padStart(2, '0')}.placeholder`, name: art[0].toUpperCase() + art.slice(1), biome, tier, art, placeholder: true };
}

/** Every Mochi artwork a biome can show (what the world has to load). */
export const artFor = (biome: string): string[] => SPECIES[biome]?.map(x => x.id) ?? PILOTS;

/** Deterministic cosmetic variant (palette/markings/accessory) for an index. */
export const variantFor = (index: number) => ({ palette: index % 8, markings: Math.floor(index / 8) % 6, accessory: Math.floor(index / 48) % 5 });
