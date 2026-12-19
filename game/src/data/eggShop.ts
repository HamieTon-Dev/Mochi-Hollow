// Mochi Egg Merchant (owner's idea, 2026-12-19): sells the eggs, so the hatchery only hatches. Open from the start, nothing to build.
// Ten eggs per biome on rotation; a sold egg leaves its spot empty until the countdown ends. A normal egg costs and hatches exactly as
// before. A better egg costs more and always holds at least that rarity. Chances and countdowns approved by the owner on 2026-12-19.
// Price factors raised the same day, when the owner asked for cheap normal eggs: only better eggs may cost as much as before. Ask before changing them.
export type ShopEgg = 'plain' | 'rare' | 'legendary';
export const EGG_SHOP = {
  spots: 10,
  /** Unsold eggs are swapped for fresh ones this often. */
  rotateSec: 4 * 3600,
  /** atLeast: lowest rarity tier inside. chance: per spot. price: times a normal egg. restockSec: countdown after buying one. */
  kinds: {
    plain: { name: 'Mochi egg', atLeast: 0, chance: 1, price: 1, restockSec: 300 },
    rare: { name: 'Rare egg', atLeast: 2, chance: 0.04, price: 10, restockSec: 1800 },
    legendary: { name: 'Legendary egg', atLeast: 4, chance: 0.004, price: 40, restockSec: 2 * 3600 },
  } as Record<ShopEgg, { name: string; atLeast: number; chance: number; price: number; restockSec: number }>,
  /** The Mochi behind the counter. */
  seller: 'gnomebear',
  /** Where the cart stands, per biome: always on land that is open from the start. */
  at: { sprout_meadow: { u: 0.68, v: 0.306 }, petal_creek: { u: 0.7, v: 0.49 }, honey_orchard: { u: 0.3, v: 0.48 }, tide_lagoon: { u: 0.7, v: 0.49 }, starlight_grotto: { u: 0.3, v: 0.48 } } as Record<string, { u: number; v: number }>,
} as const;
