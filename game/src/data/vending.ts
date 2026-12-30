// Mochi Vending: the daily rewards machine, one in every biome. Twelve lanes on four shelves, several of the same pack in each; one pack is free each day.
// Owner: a lane holds more than one, and the sold-out timer starts only when its last one is gone.
// Packs, prices, stock and restock times: owner, 2026-12-20 (do not change without the owner). No coins are sold here; egg bundles and card packs fill two lanes each.
// Owner, 2026-12-23: "Mochi mart prices are too high", every coin price is a tenth of what it was (a card pack 36 minutes of income, was 6 hours). The Crystal prices are as they were.
import { tr } from '../core/i18n.ts';
import type { FruitId } from './kitchen.ts';

export type VendGive =
  | { kind: 'coins'; /** Minutes of the player's income. */ minutes: number }
  | { kind: 'fruit'; fruit: FruitId; n: number }
  | { kind: 'pantry'; /** n of each of this many ingredients of the biome, the ones the player has least of. */ n: number; sorts: number }
  | { kind: 'eggs'; n: number; /** Lowest rarity inside (0 = a normal egg). */ atLeast: number }
  | { kind: 'crystals'; n: number }
  | { kind: 'cards'; /** Lowest rarity the lane can hold (0 = any). */ atLeast: number };
/** minutes: the coin price, in minutes of income (null = not sold for coins). crystals: the Crystal price (null = not sold for Crystals). */
export type VendItem = { id: string; name: string; art: string; tint?: number; give: VendGive; minutes: number | null; crystals: number | null; /** How many stand in the lane when it is full. */ stock: number; /** The lane is filled up again this long after its last one is sold. */ restockSec: number };
const H = 3600;
export const VENDING = {
  /** One pack a day is free: today's free slot, picked from the first `freeFrom` packs. */
  freePerDay: 1, freeFrom: 6,
  cols: 3,
  /** Card packs (owner, 2026-12-21): two lanes, in place of the Pantry bag and of one Golden candy. Each holds 8 packs and is filled anew every 30 minutes, with a pack of another rarity.
   * In every filling the first `coinPacks` cost 36 minutes of income each (6 hours until 2026-12-23), the others 75 Crystals; one pack is free every 12 hours. PROVISIONAL (not the owner's): which rarity a lane holds (PACK_WINS in data/cards.ts), the second lane Rare or better. */
  cards: { coinPacks: 2, freeEverySec: 12 * H },
  items: [
    { id: 'candy', name: tr('Mochi candy'), art: 'candy', give: { kind: 'fruit', fruit: 'common', n: 1 }, minutes: 1, crystals: 2, stock: 5, restockSec: 1 * H },
    { id: 'snack_bag', name: tr('Snack bag'), art: 'bag', give: { kind: 'pantry', n: 20, sorts: 1 }, minutes: 1.5, crystals: 3, stock: 5, restockSec: 2 * H },
    { id: 'egg_nest_2', name: tr('Egg bundle'), art: 'nest', give: { kind: 'eggs', n: 3, atLeast: 0 }, minutes: 4.5, crystals: 8, stock: 4, restockSec: 4 * H },
    { id: 'fruit_basket', name: tr('Fruit basket'), art: 'fruit', give: { kind: 'fruit', fruit: 'common', n: 4 }, minutes: 3, crystals: 6, stock: 4, restockSec: 4 * H },
    { id: 'egg_nest', name: tr('Egg bundle'), art: 'nest', give: { kind: 'eggs', n: 3, atLeast: 0 }, minutes: 4.5, crystals: 8, stock: 4, restockSec: 4 * H },
    { id: 'card_pack', name: tr('Card pack'), art: 'cards', give: { kind: 'cards', atLeast: 0 }, minutes: 36, crystals: 75, stock: 8, restockSec: H / 2 },
    { id: 'gold_candy', name: tr('Golden candy'), art: 'candy', tint: 0xffd76a, give: { kind: 'fruit', fruit: 'gold', n: 1 }, minutes: 9, crystals: 12, stock: 3, restockSec: 8 * H },
    { id: 'gift_box', name: tr('Gift box'), art: 'gift', give: { kind: 'eggs', n: 1, atLeast: 2 }, minutes: 12, crystals: 15, stock: 3, restockSec: 8 * H },
    { id: 'card_pack_2', name: tr('Card pack'), art: 'cards', give: { kind: 'cards', atLeast: 2 }, minutes: 36, crystals: 75, stock: 8, restockSec: H / 2 },
    { id: 'crystal_jar', name: tr('Crystal jar'), art: 'jar', give: { kind: 'crystals', n: 10 }, minutes: 48, crystals: null, stock: 2, restockSec: 24 * H },
    { id: 'epic_box', name: tr('Epic gift box'), art: 'gift', tint: 0xd9b3ff, give: { kind: 'eggs', n: 3, atLeast: 6 }, minutes: 60, crystals: 30, stock: 2, restockSec: 12 * H },
    { id: 'glitch_candy', name: tr('Glitched candy'), art: 'candy', tint: 0x9dffe3, give: { kind: 'fruit', fruit: 'glitched', n: 1 }, minutes: 72, crystals: 40, stock: 2, restockSec: 24 * H },
  ] as VendItem[],
} as const;
export const vendItem = (id: string) => VENDING.items.find(i => i.id === id);
