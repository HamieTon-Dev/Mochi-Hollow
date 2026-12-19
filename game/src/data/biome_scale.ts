// How much bigger each biome's coin numbers are than Sprout Meadow's.
// Every price and every job payout in a biome is multiplied by its scale, so a new
// biome is a fresh climb instead of something old savings buy out at once.
// Owner-approved 2026-12-18 (x1,000 per biome). Tuned with tools/biomes.ts (docs/biome_pacing.md).
export const BIOME_STEP = 1000;
export const BIOME_SCALE: Record<string, number> = {
  sprout_meadow: 1,
  petal_creek: BIOME_STEP,
  honey_orchard: BIOME_STEP ** 2,
  tide_lagoon: BIOME_STEP ** 3,
  starlight_grotto: BIOME_STEP ** 4,
};
export const biomeScale = (id: string) => BIOME_SCALE[id] ?? 1;
