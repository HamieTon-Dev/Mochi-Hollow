// Economy formulas and tunables (PROPOSED DEFAULTS; nothing final without owner approval).
import type { JobAction } from './workstations.ts';

/** The starting Crystal pays for finishing the first egg at once (owner, 2026-12-18). */
export const START = { coins: 60, crystals: 1, eggs: 1 } as const;

export const EGGS = {
  /** Price of a normal biome egg = cost * (1 + n / priceStep)^pricePow, n = Mochi living there + eggs warming + bought eggs in the bag.
   * Owner, 2026-12-19: normal eggs must stay cheap. (Before: 1.2^n, which passed 21K at 37 Mochi and a billion at 97.) */
  cost: 25, priceStep: 10, pricePow: 2,
  /** Mochi above this count no longer make eggs dearer. It is the number at home when Sprout Meadow had 240 kinds, so later kinds never raise the top price. */
  priceMaxCount: 239,
  /** Once the lowest rarities are finished in a biome, its eggs only hold better ones: the price goes up by this per finished step. */
  pricePerTier: 12,
  /** Each hatchery level multiplies tier t's weight by (1 + luck*(level-1))^t. */
  luckPerLevel: 0.03,
  /** Chance a finished job drops a free biome egg (D3). Capped per day. */
  dropChancePerJob: 0.004, dropCapPerDay: 3,
} as const;

/**
 * Pity (owner-approved 2026-12-18). Counters live per biome and are saved.
 * The egg that would reach `rareAt` / `highAt` eggs without that tier is guaranteed it or better.
 * Hatching within `quickSec` of an egg being ready adds `quickBonus` extra progress, which favours active play.
 * 0 switches a guarantee off.
 */
export const PITY = { rareTier: 2, rareAt: 8, highTier: 4, highAt: 30, quickSec: 900, quickBonus: 1 } as const;

/** Chance that an egg holds a Mochi the player already owns, while its rarity still has one they do not (owner, 2026-12-18). */
export const REPEAT_CHANCE = 0.1;
/** ReaderGecko's share of the Glitched Encrypted Mochi that hatch from normal eggs, the same in every town. A STAND-IN: proposed to the owner on 2026-12-23
 *  and not decided. About 1 egg in 4,000 at hatchery level 22 and 1 in 1,200 at level 30 (tools/gecko_odds.ts). Where one already lives, the next comes only as a repeat (× REPEAT_CHANCE). */
export const READER_GECKO_SHARE = 0.1;

export const HATCHERY = {
  maxLevel: 30,
  slotsByLevel: [1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 6],
  upgrade: { costBase: 120, costGrowth: 1.6, secBase: 30, secGrowth: 1.6 },
  /** Incubation time multiplier per level (efficiency), floored. */
  speedPerLevel: 0.02, minTimeFactor: 0.5,
} as const;

/** Per-Mochi attributes rolled from its seed at incubation start. */
/** Builders: Mochi without a job seat help construction (Phase 3). Speed is fixed when work starts. */
export const BUILD = { maxBuilders: 3, perPower: 0.2, maxSpeed: 2.5 } as const;
/** ReaderGecko builds far better than anyone (owner, 2026-12-23: "better than everyone else's. Like way better"). STAND-IN numbers, the owner decides:
 *  his building power is that of more than four of the best other Mochi (4.5 each), and what he builds goes up 5 times as fast as with no builder at all.
 *  Any crew without him stops at BUILD.maxSpeed, however good it is. */
export const READER_GECKO_BUILD = { power: 20, maxSpeed: 5 } as const;

export const MOCHI_ATTRS = {
  productivity: [0.9, 1.15],     // multiplier on job income
  construction: [0.8, 1.2],      // multiplier on rarity construction power (Phase 3)
  speed: [0.85, 1.2],            // walk speed multiplier (visual only)
  luck: [0, 0.05],               // small bonus to free egg drops
  /** Teamwork: +x income per co-worker at the same station, capped. Lets low tiers matter. */
  teamworkPerCoworker: 0.04, teamworkCap: 0.2,
  specialties: ['harvest', 'gather', 'garden', 'craft', 'bake', 'fish', 'mine', 'refine', 'stargaze'] as JobAction[],
} as const;

export const BIOME_LEVEL = {
  maxLevel: 50,
  /** Score needed for level n = base * (n-1)^pow. */
  base: 40, pow: 2.0,
  score: {
    mochiBase: 10, mochiGrowth: 1.8,      // per resident Mochi by tier
    perStationLevel: 60, perHomeLevel: 5, perHatcheryLevel: 35, perTerritory: 150,
    perSpeciesDiscovered: 25,             // collection milestone
    incomeLog10: 40,                      // 40 points per x10 lifetime income
  },
} as const;

/** Autonomous rhythm: [min,max] seconds per segment; order shuffled per Mochi. */
export const ACTIVITY = {
  work: { count: 2, sec: [180, 420] },
  play: { count: 1, sec: [60, 180] },
  rest: { count: 1, sec: [60, 180] },
  sleep: { count: 1, sec: [240, 600] },
} as const;

export const OFFLINE = { capHours: 12 } as const;

/** Crystal timer-skip pricing (hook only; never spent automatically). */
export const CRYSTAL = { secondsPerCrystal: 300, minCost: 1 } as const;

/**
 * Reward ads. Limit and wait are the owner's numbers (3 ads, then 25 minutes).
 * The wait starts when the THIRD ad is rewarded and runs on the game clock, so time away counts;
 * when it ends all three are available again.
 * Approved by the owner on 2026-12-23, then doubled on their word ("Ads give double the amount of coins"): incomeMinutes was 5, minCoins 50.
 */
export const ADS = { perRound: 3, waitSec: 25 * 60, incomeMinutes: 10, minCoins: 100, crystals: 1 } as const;
