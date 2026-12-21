// Mochi Push, the coin pusher. Numbers: owner, 2026-12-20 (do not change without the owner).
export const PUSHER = {
  /** One play: this many coins to drop, for this many minutes of income. */
  coinsPerPlay: 100, playMinutes: 2,
  /** So many coin plays can wait; one comes back every 2 hours. */
  plays: 10, playEverySec: 2 * 3600,
  /** With no coin play left: Crystals for the same 100 coins. */
  playCrystals: 30,
  /** A new prize lands on the pile after this many dropped coins (about 8 a play). */
  prizeEvery: 12,
  /** What it is; adds up to 1. */
  odds: { fruit: 0.375, egg: 0.25, basket: 0.25, bag: 0.0625, gold: 0.0625 },
  /** A coin pack holds this many minutes of income. */
  bagMinutes: 10,
  /** A basket holds this many of one ingredient, the one the player has least of. */
  basketMin: 5, basketMax: 15,
  /** Seconds between two coins while the button is held. */
  holdSec: 1,
} as const;
/** Bodies a saved pile may hold: far more than ever lie in it. */
export const PILE_MAX = 400;
