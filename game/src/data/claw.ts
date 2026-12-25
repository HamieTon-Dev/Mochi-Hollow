// Bunny Claw: three grabs a play. The pit holds Mochi fruit packs, one or two coin bags, and eggs from Rare up to Glitched Encrypted;
// the claw takes the prize its shadow lies on (owner, 2026-12-20), so aiming well wins the rare ones.
// Owner approved 2026-12-20 (do not change without the owner): the Crystal price, what the packs hold, the egg odds, and coin bags worth 45 minutes of income.
export const CLAW = {
  /** Free plays per game day (owner, 2026-12-20). */
  freePerDay: 1,
  /** Grabs in one play: every grab wins one prize (owner, 2026-12-20). */
  grabs: 3,
  playCrystals: 10,
  /** The pit is a pile: stacks stand this many across and this many deep, each this high. Only the top prize of a stack can be grabbed, so a buried one must be dug out. */
  cols: 6, rows: 3, highMin: 1, highMax: 3,
  /** Mochi fruit packs in the pit, and how many pieces one holds. One pack in `goldIn` holds a single gold fruit instead. */
  fruitPacks: 6, fruitMin: 2, fruitMax: 4, goldIn: 5,
  /** Coin bags in the pit (owner: 1-2), and the minutes of income one holds. */
  bagsMin: 1, bagsMax: 2, bagMinutes: 45,
  /** How far a prize may lie from its spot, in pit widths. */
  jitter: 0.02,
  /** Seconds to aim before the claw drops by itself. */
  aimSec: 12,
  /** Chance of each rarity for one egg in the pit, Common first: only Rare and rarer (owner, 2026-12-20). Adds up to 1. */
  odds: [0, 0, 0.5, 0.25, 0.12, 0.06, 0.035, 0.018, 0.009, 0.005, 0.002, 0.001],
  /** Front to back a prize may lie this many times further off than left to right: depth is harder to judge. */
  deep: 2.4,
} as const;
