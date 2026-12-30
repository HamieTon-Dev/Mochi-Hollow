// Mochi Push, the coin pusher. Numbers: owner, 2026-12-20 (do not change without the owner).
export const PUSHER = {
  /** One play: this many coins to drop, for this many minutes of income. */
  coinsPerPlay: 250, playMinutes: 2,
  /** A fallen coin pays this much of one minute of income (owner). A play costs 2 minutes and its coins pay back about 5. */
  coinPays: 0.02,
  /** So many coin plays can wait; one comes back every 2 hours. */
  plays: 10, playEverySec: 2 * 3600,
  /** With no coin play left: Crystals for the same coins. */
  playCrystals: 30,
  /** A new prize lands on the pile after this many dropped coins (about 20 a play). */
  prizeEvery: 12,
  /** Card packs (owner, 2026-12-21: seen on the pile every play, won only now and then). One lands after every so many dropped coins, the first after `packFirst`. They come on top: the prizes below are as often as before. PROVISIONAL numbers.
   * Played 24 times each (a play = 250 coins): every 250 coins a pack lies on the pile all the time and one is won in 23 of 24 plays; every 375: on the pile 99% of the time, won in 15 of 24; every 500: 84%, won in 12 of 24; every 750: 56%, won in 8 of 24. */
  packEvery: 375, packFirst: 30,
  /** What it is; adds up to 1. */
  odds: { fruit: 0.375, egg: 0.25, basket: 0.25, bag: 0.0625, gold: 0.0625 },
  /** A coin pack holds this many minutes of income. */
  bagMinutes: 10,
  /** A basket holds this many of one ingredient, the one the player has least of. */
  basketMin: 5, basketMax: 15,
  /** Seconds between two coins while the button is held (owner, 2026-12-21: first 0.25, then 0.12). The first repeat waits `holdFirst`, so a slow tap still drops one coin. */
  holdSec: 0.12, holdFirst: 0.4,
  /** Quick fingers (owner, 2026-12-20): this many coins dropped within these seconds bring a free stack this tall. */
  quickCoins: 5, quickSec: 3, stack: 15,
  /** Seconds after a free stack dropped before quick coins count again (owner: 7-10). */
  stackRestSec: 8,
  /** With this many bodies in the machine a free stack waits until some have fallen. */
  stackRoom: 520,
} as const;
/** Bodies a saved pile may hold: far more than ever lie in it. */
export const PILE_MAX = 1200;
