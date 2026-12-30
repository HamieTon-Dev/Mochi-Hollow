// The Decoration shop (the owner's design, 2026-12-22): a hut in every larger town, where the Decorator sells decorations found only in that biome (data/decorShop.ts, 45 each).
// The owner's rules: built from biome level 25, on the larger map, for what all Mochi earn in one hour. Three things stand at the stand.
// A bought one leaves a "Sold out" sign, and 12 hours later something new stands there.
// A decoration is bought once and then placed as often as wanted, like every other decoration (goals.ts: placeDecor).
// PROVISIONAL (mine, the owner has not decided it): the price of one decoration. Engine-free.
import { tr } from '../core/i18n.ts';
import { shopList } from '../data/decorShop.ts';
import { biomeLevel, incomePerHour, rand, sale, type GameState, type Result } from './economy.ts';
import { decorBook, shopSite } from './goals.ts';
import { debit } from './ledger.ts';
import { isWide } from './town.ts';

export const DECOR_SHOP = { level: 25, hours: 1, slots: 3, restockSec: 12 * 3600, /** PROVISIONAL: one decoration costs what all Mochi earn in this many hours. */ priceHours: 1 } as const;
/** One place at the stand: a decoration for sale, or sold out until `until` (0: nothing is left to come). */
export type ShopSlot = { id: string } | { until: number };
export type DecorShopState = { /** When the hut was built. */ built: number; slots: ShopSlot[] };

const fail = (why: string): Result => ({ ok: false, why }), OK: Result = { ok: true };
/** none: no larger town yet, or too low a level. ready: can be built. built: the hut stands. */
export function shopStage(s: GameState, biome: string): 'none' | 'ready' | 'built' {
  if (s.goals.decor[biome]?.shop) return 'built';
  return s.biomes[biome]?.unlocked && isWide(s, biome) && shopList(biome).length > 0 && biomeLevel(s, biome).level >= DECOR_SHOP.level ? 'ready' : 'none';
}
/** The hut: what all Mochi earn in one hour, as they earn now. */
export const shopCost = (s: GameState): number => sale(s, Math.max(1, Math.ceil(incomePerHour(s) * DECOR_SHOP.hours)));
/** One decoration. */
export const shopPrice = (s: GameState): number => sale(s, Math.max(1, Math.ceil(incomePerHour(s) * DECOR_SHOP.priceHours)));
/** How many of this biome's shop decorations the player has. */
export const shopFound = (s: GameState, biome: string): { have: number; of: number } => { const own = new Set(s.goals.decor[biome]?.owned ?? []), all = shopList(biome); return { have: all.filter(x => own.has(x.id)).length, of: all.length }; };

/** Builds the hut. What stood on its place goes back into the shed (it stays owned). */
export function buildShop(s: GameState, biome: string): Result {
  const at = shopStage(s, biome);
  if (at !== 'ready') return fail(at === 'built' ? tr('The Decoration shop stands already') : tr`Opens in the larger town, from town level ${DECOR_SHOP.level}`);
  if (!debit(s.ledger, 'coins', shopCost(s))) return fail(tr('Not enough coins'));
  const d = decorBook(s, biome), site = shopSite(biome); if (site) delete d.placed[site.id];
  d.shop = { built: s.clock.simNow, slots: [] }; restock(s, biome);
  return OK;
}
/** Puts something new on every empty place and on every place whose 12 hours are over: one the player does not own and that is not at the stand already.
 * Uses the save's own random numbers, so closing the game never changes what comes. Returns the places (empty without a hut). */
export function restock(s: GameState, biome: string): ShopSlot[] {
  const d = s.goals.decor[biome], shop = d?.shop; if (!d || !shop) return [];
  const now = s.clock.simNow;
  for (let i = 0; i < DECOR_SHOP.slots; i++) {
    const at = shop.slots[i]; if (at && ('id' in at || at.until > now)) continue;
    const out = new Set([...d.owned, ...shop.slots.flatMap(x => x && 'id' in x ? [x.id] : [])]), left = shopList(biome).filter(x => !out.has(x.id));
    shop.slots[i] = left.length ? { id: left[Math.floor(rand(s) * left.length)].id } : { until: 0 };
  }
  return shop.slots;
}
/** Buys what stands on place `i`. The place is sold out for 12 hours. */
export function buyShopDecor(s: GameState, biome: string, i: number): Result {
  const d = s.goals.decor[biome], at = restock(s, biome)[i];
  if (!d?.shop || !at) return fail(tr('The Decoration shop is not built yet'));
  if (!('id' in at)) return fail(at.until ? tr('Sold out') : tr('You have every decoration of this shop'));
  if (!debit(s.ledger, 'coins', shopPrice(s))) return fail(tr('Not enough coins'));
  d.owned.push(at.id); (d.fresh ??= []).push(at.id); d.shop.slots[i] = { until: s.clock.simNow + DECOR_SHOP.restockSec };
  return OK;
}
