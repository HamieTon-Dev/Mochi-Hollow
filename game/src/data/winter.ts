// Winter Mochi Fest (owner's event, 2026-12-19): every year from November 30 to January 31, by the game clock in the player's own time zone.
// PROVISIONAL, waiting for the owner: the Winter egg's price and countdown. Dates and discounts are the owner's. Engine-free.
export const WINTER = {
  name: 'Winter Mochi Fest',
  /** First year the fest is held. Day and month are inclusive. */
  first: 2026, from: { month: 11, day: 30 }, to: { month: 1, day: 31 },
  /** Everything bought with coins costs this much less. */
  coinsOff: 0.25,
  /** Crystal packs: half price, through their own store products (data/products.ts). */
  crystalsOff: 0.5,
  /** price: times a normal egg here. restockSec: countdown after buying one, per biome. */
  egg: { price: 2, restockSec: 20 * 60 },
  /** The visit gift: one egg, always this rarity or better. */
  gift: { atLeast: 4 },
} as const;

/** Dev-only: pretend it is winter or not (null = real date). */
let devWinter: boolean | null = null;
export const setDevWinter = (on: boolean | null) => { if (import.meta.env?.DEV) devWinter = on; };

/** The year this fest began, or null outside the season. t: game time in seconds. */
export function winterAt(t: number): number | null {
  const d = new Date(t * 1000), y = d.getFullYear(), at = (d.getMonth() + 1) * 100 + d.getDate();
  if (devWinter !== null) return devWinter ? Math.max(WINTER.first, at <= 131 ? y - 1 : y) : null;
  const year = at >= WINTER.from.month * 100 + WINTER.from.day ? y : at <= WINTER.to.month * 100 + WINTER.to.day ? y - 1 : null;
  return year !== null && year >= WINTER.first ? year : null;
}
/** When the fest of that year ends: midnight after the last day. */
export const winterEnds = (year: number): number => new Date(year + 1, WINTER.to.month - 1, WINTER.to.day + 1).getTime() / 1000;
