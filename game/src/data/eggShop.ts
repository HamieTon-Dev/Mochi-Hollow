import { spreadAll } from './venues.ts';
// Mochi Egg Merchant (owner's idea, 2026-12-19): sells the eggs, so the hatchery only hatches. Open from the start, nothing to build.
// Ten eggs per biome on rotation; a sold egg leaves its spot empty until the countdown ends. Each egg shows a rarity and holds that one or better.
// Most spots hold the lowest rarity the player still misses: the normal egg, at the normal price. A finished rarity is never on the shelf (owner, 2026-12-19).
// Rare and Legendary: chance, price and countdown approved by the owner on 2026-12-19. The other rarities follow the same curve and are PROVISIONAL.
export type EggTier = { chance: number; price: number; restockSec: number };
const row = (chance: number, price: number, restockSec: number): EggTier => ({ chance, price, restockSec });
export const EGG_SHOP = {
  spots: 10,
  /** Unsold eggs are swapped for fresh ones this often. */
  rotateSec: 4 * 3600,
  /** Per rarity, Common first. chance: per spot. price: times a normal egg. restockSec: countdown after buying one. The normal egg always uses `normal`. */
  normal: row(1, 1, 300),
  tiers: [row(1, 1, 300), row(0.1, 4, 600), row(0.04, 10, 1800), row(0.013, 20, 3600), row(0.004, 40, 2 * 3600), row(0.002, 80, 3 * 3600),
    row(0.001, 160, 4 * 3600), row(0.0005, 320, 6 * 3600), row(0.00025, 640, 8 * 3600), row(0.0001, 1280, 10 * 3600), row(0.00005, 2560, 12 * 3600), row(0.00002, 5120, 12 * 3600)],
  /** Angel, Fairy and Elemental eggs, each with this chance per spot. More often than a Legendary egg (owner, 2026-12-21); the numbers are PROVISIONAL. */
  family: row(0.02, 5, 1800),
  /** The Mochi behind the counter. */
  seller: 'gnomebear',
  /** Where the cart stands, per biome: always on land that is open from the start. */
  at: spreadAll({ sprout_meadow: { u: 0.68, v: 0.306 }, petal_creek: { u: 0.7, v: 0.49 }, honey_orchard: { u: 0.3, v: 0.48 }, tide_lagoon: { u: 0.7, v: 0.49 }, starlight_grotto: { u: 0.3, v: 0.48 } }),
} as const;
