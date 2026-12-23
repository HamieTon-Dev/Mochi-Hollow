// The unhatched eggs as piles of equal ones, for the egg chooser of the hatchery and the Eggs part of the bag.
import { tr } from '../core/i18n.ts';
import { incubationTime, type EggItem, type GameState } from '../game/economy.ts';
import { eggName } from '../game/eggShop.ts';
import { eggOfFamily, FAMILIES, FAMILY_NAMES } from '../data/families.ts';
import { RARITIES } from '../data/rarity.ts';
import { isStar, speciesFor, STAR_LAND } from '../data/roster.ts';
import { WINTER } from '../data/winter.ts';
import { duration } from './format.ts';

export type EggPile = { /** One egg of the pile. */ id: string; biome: string; /** The Mochi inside, when it is known. */ art: string; name: string; sub: string; tier: number; winter?: boolean; land?: string };

/** Piles of the eggs given (all of one biome): Winter eggs, surprise eggs, family eggs, better eggs from the rarest down, then the eggs whose Mochi is known. */
export function eggPiles(eggs: EggItem[], biome: string, hatchLevel: number): EggPile[] {
  const plain = eggs.filter(e => !e.prize && !e.atLeast && !e.winter && !e.family), cold = eggs.filter(e => e.winter), starry = eggs.filter(e => e.prize && isStar(e.prize.index)), many = (n: number) => n > 1 ? ` ×${n}` : '';
  const snowy = [WINTER.gift.atLeast, 0].flatMap(n => { const of = cold.filter(e => (e.atLeast ?? 0) === n); return of.length ? [{ id: of[0].id, biome, art: '', name: `${n ? tr('Legendary Winter egg') : tr('Winter egg')}${many(of.length)}`, sub: n ? tr`${RARITIES[n].name} or better` : tr('A Winter Mochi'), tier: n, winter: true }] : []; });
  return [...snowy, ...(plain.length ? [{ id: plain[0].id, biome, art: '', name: tr`Surprise egg${many(plain.length)}`, sub: tr('Could be anyone'), tier: 0 }] : []),
    ...FAMILIES.flatMap(f => { const of = eggs.filter(e => e.family === f), x = eggOfFamily(f); return of.length ? [{ id: of[0].id, biome, art: '', name: `${eggName(x)}${many(of.length)}`, sub: tr`Only ${FAMILY_NAMES[f].name} Mochi`, tier: x }] : []; }),
    ...RARITIES.map((_, i) => RARITIES.length - 1 - i).flatMap(x => { const of = x ? eggs.filter(e => e.atLeast === x && !e.winter) : []; return of.length ? [{ id: of[0].id, biome, art: '', name: `${eggName(x)}${many(of.length)}`, sub: tr`${RARITIES[x].name} or better`, tier: x }] : []; }),
    ...(starry.length ? [{ id: starry[0].id, biome, art: '', name: tr`Star egg${many(starry.length)}`, sub: tr('Special egg from a reward or special event'), tier: starry[0].prize!.tier, land: STAR_LAND }] : []),
    ...eggs.flatMap(e => e.prize && !isStar(e.prize.index) ? [{ e, sp: speciesFor(e.biome, e.prize.tier, e.prize.index) }] : []).sort((x, y) => y.sp.tier - x.sp.tier)
      .map(({ e, sp }) => ({ id: e.id, biome, art: sp.art, name: sp.name, sub: `${RARITIES[sp.tier].name} · ${duration(incubationTime(sp.tier, hatchLevel, biome))}`, tier: sp.tier, land: e.land }))];
}
/** Every egg the player carries: the biome they are in first, then the others in the order of the map. Eggs of another biome say where they belong. */
export function allEggPiles(s: GameState, here: string, order: readonly string[]): EggPile[] {
  return [here, ...order.filter(b => b !== here)].flatMap(b => { const of = s.eggs.filter(e => e.biome === b); return of.length ? eggPiles(of, b, s.biomes[b]?.hatchery.level ?? 1) : []; });
}
