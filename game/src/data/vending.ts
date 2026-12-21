// Mochi Vending: the daily rewards machine, one in every biome. Twelve lanes on four shelves, several of the same pack in each; one pack is free each day.
// Owner: a lane holds more than one, and the sold-out timer starts only when its last one is gone.
// Packs, prices, stock and restock times: owner, 2026-12-20 (do not change without the owner). No coins are sold here; egg bundles and golden candy fill two lanes each.
import type { FruitId } from './kitchen.ts';

export type VendGive =
  | { kind: 'coins'; /** Minutes of the player's income. */ minutes: number }
  | { kind: 'fruit'; fruit: FruitId; n: number }
  | { kind: 'pantry'; /** n of each of this many ingredients of the biome, the ones the player has least of. */ n: number; sorts: number }
  | { kind: 'eggs'; n: number; /** Lowest rarity inside (0 = a normal egg). */ atLeast: number }
  | { kind: 'crystals'; n: number };
/** minutes: the coin price, in minutes of income (null = not sold for coins). crystals: the Crystal price (null = not sold for Crystals). */
export type VendItem = { id: string; name: string; art: string; tint?: number; give: VendGive; minutes: number | null; crystals: number | null; /** How many stand in the lane when it is full. */ stock: number; /** The lane is filled up again this long after its last one is sold. */ restockSec: number };
const H = 3600;
export const VENDING = {
  /** One pack a day is free: today's free slot, picked from the first `freeFrom` packs. */
  freePerDay: 1, freeFrom: 6,
  cols: 3,
  items: [
    { id: 'candy', name: 'Mochi candy', art: 'candy', give: { kind: 'fruit', fruit: 'common', n: 1 }, minutes: 10, crystals: 2, stock: 5, restockSec: 1 * H },
    { id: 'snack_bag', name: 'Snack bag', art: 'bag', give: { kind: 'pantry', n: 20, sorts: 1 }, minutes: 15, crystals: 3, stock: 5, restockSec: 2 * H },
    { id: 'egg_nest_2', name: 'Egg bundle', art: 'nest', give: { kind: 'eggs', n: 3, atLeast: 0 }, minutes: 45, crystals: 8, stock: 4, restockSec: 4 * H },
    { id: 'fruit_basket', name: 'Fruit basket', art: 'fruit', give: { kind: 'fruit', fruit: 'common', n: 4 }, minutes: 30, crystals: 6, stock: 4, restockSec: 4 * H },
    { id: 'egg_nest', name: 'Egg bundle', art: 'nest', give: { kind: 'eggs', n: 3, atLeast: 0 }, minutes: 45, crystals: 8, stock: 4, restockSec: 4 * H },
    { id: 'star_bag', name: 'Pantry bag', art: 'star_bag', give: { kind: 'pantry', n: 30, sorts: 3 }, minutes: 60, crystals: 10, stock: 4, restockSec: 6 * H },
    { id: 'gold_candy', name: 'Golden candy', art: 'candy', tint: 0xffd76a, give: { kind: 'fruit', fruit: 'gold', n: 1 }, minutes: 90, crystals: 12, stock: 3, restockSec: 8 * H },
    { id: 'gift_box', name: 'Gift box', art: 'gift', give: { kind: 'eggs', n: 1, atLeast: 2 }, minutes: 120, crystals: 15, stock: 3, restockSec: 8 * H },
    { id: 'gold_candy_2', name: 'Golden candy', art: 'candy', tint: 0xffd76a, give: { kind: 'fruit', fruit: 'gold', n: 1 }, minutes: 90, crystals: 12, stock: 3, restockSec: 8 * H },
    { id: 'crystal_jar', name: 'Crystal jar', art: 'jar', give: { kind: 'crystals', n: 10 }, minutes: 480, crystals: null, stock: 2, restockSec: 24 * H },
    { id: 'epic_box', name: 'Epic gift box', art: 'gift', tint: 0xd9b3ff, give: { kind: 'eggs', n: 3, atLeast: 6 }, minutes: 600, crystals: 30, stock: 2, restockSec: 12 * H },
    { id: 'glitch_candy', name: 'Glitched candy', art: 'candy', tint: 0x9dffe3, give: { kind: 'fruit', fruit: 'glitched', n: 1 }, minutes: 720, crystals: 40, stock: 2, restockSec: 24 * H },
  ] as VendItem[],
} as const;
export const vendItem = (id: string) => VENDING.items.find(i => i.id === id);
