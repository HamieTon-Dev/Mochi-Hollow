// The Lucky Mochi Machine. PROPOSED numbers: cost, odds and Crystal price await the owner's approval.
export const MACHINE = {
  /** Mochi living with the player, all biomes together, before it can be built (owner, 2026-12-18). */
  needMochi: 20,
  cost: 2500, buildSec: 60,
  /** Free spins per game day (owner, 2026-12-18). */
  freePerDay: 1,
  spinCrystals: 10,
  /** Chance of each prize, by rarity. One Mochi per rarity is on the prize list, so the list shows the exact odds. Adds up to 1. */
  odds: [0, 0, 0.45, 0.27, 0.14, 0.07, 0.035, 0.02, 0.009, 0.004, 0.0015, 0.0005],
  /** Where it stands in every biome. */
  at: { u: 0.5, v: 0.51 },
} as const;
