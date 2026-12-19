// Egg shop rules. What stands on a spot follows from the save alone, so closing the game never rerolls it.
import { EGG_SHOP, type ShopEgg } from '../data/eggShop.ts';
import { RARITIES } from '../data/rarity.ts';
import { debit } from './ledger.ts';
import { eggPrice, eggsLeft, newId, noEggsWhy, openOdds, type EggItem, type GameState, type Result } from './economy.ts';

const fail = (why: string): Result => ({ ok: false, why });
const hash = (text: string) => { let h = 0x811c9dc5; for (const c of text) { h ^= c.charCodeAt(0); h = Math.imul(h, 0x01000193); } h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 13; return (h >>> 0) / 2 ** 32; };
export type Offer = { spot: number; kind: ShopEgg; price: number; /** 0 = on sale, otherwise seconds until the next egg. */ wait: number };

const spotOf = (s: GameState, biome: string, i: number) => s.shop[biome]?.[i] ?? { sold: 0, readyAt: 0 };
/** Seconds until unsold eggs are swapped. */
export const rotateLeft = (s: GameState) => EGG_SHOP.rotateSec - s.clock.simNow % EGG_SHOP.rotateSec;
/** Better eggs only turn up once the hatchery can hatch that rarity, while it has a Mochi the player still misses, and only if they beat a normal egg. */
export const kindOpen = (s: GameState, biome: string, k: ShopEgg, odds = openOdds(s, biome)) => { const min = EGG_SHOP.kinds[k].atLeast; return s.biomes[biome].hatchery.level >= RARITIES[min].unlockHatcheryLevel && (k === 'plain' || odds.some((x, t) => t < min && x > 0)) && odds.some((x, t) => t >= min && x > 0); };
export function offers(s: GameState, biome: string): Offer[] {
  const K = EGG_SHOP.kinds, base = eggPrice(s, biome), odds = openOdds(s, biome), turn = Math.floor(s.clock.simNow / EGG_SHOP.rotateSec);
  return Array.from({ length: EGG_SHOP.spots }, (_, spot) => {
    const at = spotOf(s, biome, spot), roll = hash(`${s.createdAt}:${biome}:${spot}:${at.sold}:${turn}`);
    const want: ShopEgg[] = roll < K.legendary.chance ? ['legendary', 'rare'] : roll < K.legendary.chance + K.rare.chance ? ['rare'] : [], kind = want.find(k => kindOpen(s, biome, k, odds)) ?? 'plain';
    return { spot, kind, price: Math.round(base * K[kind].price), wait: Math.max(0, at.readyAt - s.clock.simNow) };
  });
}
/** Pay, put the egg in the bag, start the spot's countdown. `kind` is what the player saw, so a swap at the last moment never sells another egg. */
export function buyEgg(s: GameState, biome: string, spot: number, kind?: ShopEgg): Result {
  if (!s.biomes[biome]?.unlocked) return fail('Biome locked');
  if (!eggsLeft(s, biome)) return fail(noEggsWhy(s, biome));
  const o = offers(s, biome)[spot];
  if (!o) return fail('No such egg');
  if (o.wait > 0) return fail('A fresh egg is on its way');
  if (kind && kind !== o.kind) return fail('The merchant just swapped that egg');
  if (!debit(s.ledger, 'coins', o.price)) return fail('Not enough coins');
  const K = EGG_SHOP.kinds[o.kind], egg: EggItem = { id: newId(s, 'egg'), biome, source: 'shop', at: s.clock.simNow, ...(K.atLeast ? { atLeast: K.atLeast } : {}) };
  s.eggs.push(egg);
  (s.shop[biome] ??= {})[spot] = { sold: spotOf(s, biome, spot).sold + 1, readyAt: s.clock.simNow + K.restockSec };
  return { ok: true };
}
