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

// How much longer things take in each biome than in Sprout Meadow (owner asked for slow late-game
// building and hatching, 2026-12-18; exact numbers provisional). Order = BIOME_SCALE.
export const BIOME_TIME = {
  build: [1, 6, 20, 50, 120],
  hatch: [1, 2.5, 5, 9, 15],
  /** The stretch never pushes one build past this many days. Times that are longer anyway stay as they are. */
  buildCapDays: [0, 3, 5, 7, 10],
};
const place = (id: string) => Math.max(0, Object.keys(BIOME_SCALE).indexOf(id));
/** Build or upgrade seconds in a biome. Never shorter than in Sprout Meadow. */
export const biomeBuildSec = (id: string, sec: number): number => {
  const i = place(id);
  return Math.round(Math.max(sec, Math.min(sec * BIOME_TIME.build[i], BIOME_TIME.buildCapDays[i] * 86400)));
};
/** Hatch seconds in a biome. Rare eggs are slow already, so they stretch less; they still always take longest. */
export const biomeHatchSec = (id: string, sec: number, tier: number, tiers: number): number =>
  Math.round(sec * (1 + (BIOME_TIME.hatch[place(id)] - 1) * (1 - tier / tiers)));
