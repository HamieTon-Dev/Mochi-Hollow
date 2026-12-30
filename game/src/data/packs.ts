import { tr } from '../core/i18n.ts';
// What Crystals buy in the Mochi Crystal Shop. Every price and amount here was approved by the owner on 2026-12-19: ask before changing them. Eggs are always for the biome the player is in. Engine-free.
/** Coins: what all your Mochi earn in `hours`, and never less than `least` (grows with the best biome). */
export type CoinPack = { id: string; name: string; hours: number; least: number; crystals: number; art: string };
export const COIN_PACKS: CoinPack[] = [
  { id: 'coins_small', name: tr('Coin pouch'), hours: 2, least: 500, crystals: 25, art: 'shop_coins_a' },
  { id: 'coins_medium', name: tr('Coin stacks'), hours: 8, least: 2500, crystals: 90, art: 'shop_coins_b' },
  { id: 'coins_large', name: tr('Coin mountain'), hours: 24, least: 9000, crystals: 240, art: 'shop_coins_c' },
];
/** Egg packs: this many eggs of exactly one rarity. Sold once the hatchery can hatch that rarity, like at the Egg Merchant. */
export const EGG_PACK = {
  eggs: 3,
  /** Crystals per rarity, Common first. */
  crystals: [30, 60, 120, 240, 450, 800, 1400, 2400, 4000, 6500, 10000, 16000],
  /** Only during the Winter Mochi Fest: Winter eggs, each this rarity or better. */
  winter: { eggs: 3, atLeast: 2, crystals: 300 },
} as const;
