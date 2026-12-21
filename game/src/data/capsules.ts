// Mochi Capsules: turn the handle, a capsule rolls out. One free turn every 24 hours, then Crystals.
// The kinds of prizes and their ranges are the owner's; the Crystal price, chances and fruit amounts are PROVISIONAL.
export const CAPSULES = {
  freeEverySec: 24 * 3600,
  turnCrystals: 8,
  /** Chance of each kind of prize; they add up to 1. */
  odds: { coins: 0.15, fruit: 0.3, eggs: 0.25, pantry: 0.24, crystals: 0.06 },
  /** Coins: 30 to 120 minutes of income, and seldom (owner, 2026-12-20). */
  coinsMin: 30, coinsMax: 120,
  /** Fruit: this many Hatching Fruit, or one time in `goldIn` 1-2 Golden Fruit. */
  fruitMin: 2, fruitMax: 6, goldIn: 5,
  /** Eggs: this many, each with its own rarity. */
  eggsMin: 3, eggsMax: 7,
  eggOdds: [0.5, 0.25, 0.13, 0.065, 0.03, 0.013, 0.006, 0.003, 0.0015, 0.0008, 0.0005, 0.0002],
  /** One ingredient the player is low on. Small bundles are more common than big ones. */
  pantryMin: 10, pantryMax: 180,
  crystalsMin: 1, crystalsMax: 15,
} as const;
export type CapsuleKind = keyof typeof CAPSULES.odds;
export const CAPSULE_COLORS = 5;
