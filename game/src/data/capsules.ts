// Mochi Capsules: turn the handle, a capsule rolls out. Five free turns every 3 hours, then Crystals.
// Numbers: owner, 2026-12-20 (do not change without the owner).
export const CAPSULES = {
  /** This many free turns; all of them are back this long after the first one was used. */
  freeTurns: 5, freeEverySec: 3 * 3600,
  turnCrystals: 10,
  /** A Forged or rarer egg comes at the latest on a turn between these two, drawn anew each time one is won. */
  rareTier: 6, rareMin: 13, rareMax: 20,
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
