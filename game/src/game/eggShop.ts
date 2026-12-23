// Egg shop rules. What stands on a spot follows from the save alone, so closing the game never rerolls it.
import { an, tr } from '../core/i18n.ts';
import { EGG_SHOP } from '../data/eggShop.ts';
import { RARITIES } from '../data/rarity.ts';
import { debit } from './ledger.ts';
import { eggOfFamily, familyOfEgg, FAMILY_EGG, FAMILY_NAMES } from '../data/families.ts';
import { eggInside, eggPrice, eggsLeft, familiesDone, familiesOpen, finishedTiers, newId, noEggsWhy, openOdds, type EggItem, type GameState, type Result } from './economy.ts';

const fail = (why: string): Result => ({ ok: false, why });
const hash = (text: string) => { let h = 0x811c9dc5; for (const c of text) { h ^= c.charCodeAt(0); h = Math.imul(h, 0x01000193); } h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 13; return (h >>> 0) / 2 ** 32; };
export type Offer = { spot: number; /** Rarity shown: the egg holds this one or better. From FAMILY_EGG on: a family egg (data/families.ts). */ tier: number; /** The lowest rarity still open, at the normal price. */ normal: boolean; price: number; /** 0 = on sale, otherwise seconds until the next egg. */ wait: number };

const spotOf = (s: GameState, biome: string, i: number) => s.shop[biome]?.[i] ?? { sold: 0, readyAt: 0 };
/** Seconds until unsold eggs are swapped. */
export const rotateLeft = (s: GameState) => EGG_SHOP.rotateSec - s.clock.simNow % EGG_SHOP.rotateSec;
export const eggName = (tier: number): string => { const f = familyOfEgg(tier); return tr`${f ? FAMILY_NAMES[f].name : RARITIES[tier].name} egg`; };
/** "a Rare egg", "an Epic egg"; with `cap` "A Rare egg". */
export const anEgg = (tier: number, cap = false): string => { const f = familyOfEgg(tier), n = f ? FAMILY_NAMES[f].name : RARITIES[tier].name; return cap ? (an(n) ? tr`An ${n} egg` : tr`A ${n} egg`) : an(n) ? tr`an ${n} egg` : tr`a ${n} egg`; };
/** Something on the shelf that is worth buying. */
export const forSale = (s: GameState, biome: string): boolean => eggsLeft(s, biome) || familiesOpen(s, biome).length > 0;
/** Every Mochi of the biome is found: the merchant has nothing left to sell and goes home.
 * NEVER store this (or a finished rarity) in the save. It is worked out from the Mochi lists every time, so Mochi added by an update bring the merchant and the right eggs back by themselves. */
export const soldOut = (s: GameState, biome: string): boolean => finishedTiers(s, biome).size === RARITIES.length && familiesDone(s, biome);
/** What stands on each spot. Only rarities that this hatchery can hatch and that still have a Mochi the player misses, and now and then a family egg. With no normal egg left to sell, only those. Empty when there are none. */
export function offers(s: GameState, biome: string): Offer[] {
  const base = eggPrice(s, biome), odds = openOdds(s, biome), low = odds.findIndex(x => x > 0), turn = Math.floor(s.clock.simNow / EGG_SHOP.rotateSec), families = familiesOpen(s, biome);
  if (low < 0 && !families.length) return [];
  return Array.from({ length: EGG_SHOP.spots }, (_, spot) => {
    const at = spotOf(s, biome, spot), wait = Math.max(0, at.readyAt - s.clock.simNow), kin = Math.floor(hash(`${s.createdAt}:${biome}:${spot}:${at.sold}:${turn}:family`) / EGG_SHOP.family.chance);
    const f = low < 0 ? families[spot % families.length] : families[kin]; if (f) return { spot, tier: eggOfFamily(f), normal: false, price: Math.round(base * EGG_SHOP.family.price), wait };
    let roll = hash(`${s.createdAt}:${biome}:${spot}:${at.sold}:${turn}`), tier = EGG_SHOP.tiers.length - 1;
    for (; tier > low; tier--) { if (roll < EGG_SHOP.tiers[tier].chance) break; roll -= EGG_SHOP.tiers[tier].chance; }
    while (tier > low && !(odds[tier] > 0)) tier--;   // not open: the next lower rarity that is
    const normal = tier <= low; if (normal) tier = low;
    return { spot, tier, normal, price: Math.round(base * (normal ? EGG_SHOP.normal : EGG_SHOP.tiers[tier]).price), wait };
  });
}
/** How special an egg is: a family egg comes between Epic and Legendary. */
export const eggRank = (tier: number): number => tier >= FAMILY_EGG ? 3.5 : tier;
/** The best egg on sale that is better than a normal one, or null. */
export const bestOffer = (s: GameState, biome: string): number | null => offers(s, biome).filter(o => !o.wait && !o.normal && o.tier >= 2).reduce<number | null>((b, o) => b === null || eggRank(o.tier) > eggRank(b) ? o.tier : b, null);
/** Pay, put the egg in the bag, start the spot's countdown. `tier` is what the player saw, so a swap at the last moment never sells another egg. */
export function buyEgg(s: GameState, biome: string, spot: number, tier?: number): Result {
  if (!s.biomes[biome]?.unlocked) return fail(tr('Town locked'));
  if (!forSale(s, biome)) return fail(noEggsWhy(s, biome));
  const o = offers(s, biome)[spot];
  if (!o) return fail(tr('No such egg'));
  if (o.wait > 0) return fail(tr('A fresh egg is on its way'));
  if (tier !== undefined && tier !== o.tier) return fail(tr('The merchant just swapped that egg'));
  if (!debit(s.ledger, 'coins', o.price)) return fail(tr('Not enough coins'));
  const K = o.normal ? EGG_SHOP.normal : familyOfEgg(o.tier) ? EGG_SHOP.family : EGG_SHOP.tiers[o.tier], egg: EggItem = { id: newId(s, 'egg'), biome, source: 'shop', at: s.clock.simNow, ...(o.normal ? {} : eggInside(o.tier)) };
  s.eggs.push(egg);
  (s.shop[biome] ??= {})[spot] = { sold: spotOf(s, biome, spot).sold + 1, readyAt: s.clock.simNow + K.restockSec };
  return { ok: true };
}
