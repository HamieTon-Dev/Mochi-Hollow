// Winter Mochi Fest rules: the Winter egg for sale and the yearly visit gift. Dates and numbers: data/winter.ts. Engine-free.
import { tr } from '../core/i18n.ts';
import { WINTER, winterEnds } from '../data/winter.ts';
import { RARITIES } from '../data/rarity.ts';
import { eggPrice, fest, newId, ownedSpecies, winterKinds, type EggItem, type GameState, type Result } from './economy.ts';
import { debit } from './ledger.ts';

const fail = (why: string): Result => ({ ok: false, why });
export const festLeft = (s: GameState): number => { const y = fest(s); return y === null ? 0 : Math.max(0, winterEnds(y) - s.clock.simNow); };
/** Already with the fest discount, because a normal egg is. */
export const winterEggPrice = (s: GameState, biome: string): number => Math.ceil(eggPrice(s, biome) * WINTER.egg.price);
export const winterEggWait = (s: GameState, biome: string): number => Math.max(0, (s.winter.shop[biome] ?? 0) - s.clock.simNow);
const egg = (s: GameState, biome: string, better?: number): EggItem => ({ id: newId(s, 'egg'), biome, source: 'winter', winter: true, at: s.clock.simNow, ...(better ? { atLeast: better } : {}) });

export function buyWinterEgg(s: GameState, biome: string): Result {
  if (fest(s) === null) return fail(tr('The fest is over for this year'));
  if (!s.biomes[biome]?.unlocked) return fail(tr('Town locked'));
  if (winterEggWait(s, biome) > 0) return fail(tr('A fresh Winter egg is on its way'));
  if (!debit(s.ledger, 'coins', winterEggPrice(s, biome))) return fail(tr('Not enough coins'));
  s.eggs.push(egg(s, biome));
  s.winter.shop[biome] = s.clock.simNow + WINTER.egg.restockSec;
  return { ok: true };
}
/** "Visit during the fest": one Legendary Winter egg, once every winter. */
export const festGiftReady = (s: GameState): boolean => { const y = fest(s); return y !== null && s.winter.gift < y; };
export function claimFestGift(s: GameState, biome: string): Result {
  const y = fest(s);
  if (y === null) return fail(tr('The fest is over for this year'));
  if (s.winter.gift >= y) return fail(tr('You already opened this gift'));
  if (!s.biomes[biome]?.unlocked) return fail(tr('Town locked'));
  s.winter.gift = y; s.eggs.push(egg(s, biome, WINTER.gift.atLeast));
  return { ok: true };
}
/** Winter Mochi found at home here, of all there are. */
export function winterFound(s: GameState, biome: string): { have: number; of: number } {
  const all = RARITIES.flatMap((_, t) => winterKinds(biome, t)), own = ownedSpecies(s, biome);
  return { have: all.filter(k => own.has(k)).length, of: all.length };
}
