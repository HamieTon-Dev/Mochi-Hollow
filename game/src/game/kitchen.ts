// Food cart rules: what a dish needs, what it is worth, and when it is yours. The window only shows what these decide.
import { tr } from '../core/i18n.ts';
import { CART, RECIPES, isFood, recipeDef, recipesOf, type Recipe } from '../data/kitchen.ts';
import { biomeScale } from '../data/biome_scale.ts';
import { biomeLevel, incomePerHour, isAway, residents, sale, type GameState, type Mochi, type Result } from './economy.ts';
import { credit, debit } from './ledger.ts';

const OK: Result = { ok: true }, fail = (why: string): Result => ({ ok: false, why });
export type CartStage = 'none' | 'locked' | 'open' | 'building' | 'ready';
export function cartStage(s: GameState, biome: string): CartStage {
  if (!CART.at[biome] || !s.biomes[biome]?.unlocked) return 'none';
  const at = s.kitchen.carts[biome];
  if (at !== undefined) return s.clock.simNow >= at ? 'ready' : 'building';
  return biomeLevel(s, biome).level >= CART.level ? 'open' : 'locked';
}
export const cartCost = (biome: string) => CART.cost * biomeScale(biome);
export function buildCart(s: GameState, biome: string): Result {
  const at = cartStage(s, biome);
  if (at === 'locked') return fail(tr`Needs town level ${CART.level}`);
  if (at !== 'open') return fail(tr('Already built'));
  if (!debit(s.ledger, 'coins', sale(s, cartCost(biome)))) return fail(tr('Not enough coins'));
  s.kitchen.carts[biome] = s.clock.simNow + CART.buildSec;
  return OK;
}

/** Whole units in stock: ingredients are gathered in fractions, foods are counted per dish. */
export const stock = (s: GameState, id: string) => isFood(id) ? s.kitchen.foods[id]?.length ?? 0 : Math.floor((s.kitchen.pantry[id] ?? 0) + 1e-9);
export const hasNeeds = (s: GameState, r: Recipe) => Object.entries(r.needs).every(([id, n]) => stock(s, id) >= n);
export const recipeOpen = (s: GameState, r: Recipe) => biomeLevel(s, r.biome).level >= r.level;
/** Mochi that can cook here: at home, not on a journey. */
export const cooksFor = (s: GameState, biome: string): Mochi[] => residents(s, biome).filter(m => !isAway(s, m.uid))
  .sort((a, b) => cookBonus(b) - cookBonus(a) || a.uid.localeCompare(b.uid));
export const cookBonus = (m: Mochi) => m.tier * CART.perTier + (m.specialty === 'bake' ? CART.lovesBaking : 0);
/** What a plain dish is worth right now: its listed price, or so many minutes of what its town earns at this moment, whichever is more (owner, 2026-12-23).
 *  The price is set when the dish is cooked and stays with it on the shelf. */
export const dishWorth = (s: GameState, r: Recipe) => Math.max(r.price, r.minutes * incomePerHour(s, r.biome) / 60);
/** Sale price. skill: 0 (no bonus) to 1 (perfect). */
export const dishPrice = (s: GameState, r: Recipe, cook: Mochi | undefined, skill: number) =>
  Math.round(dishWorth(s, r) * (1 + (cook ? cookBonus(cook) : 0)) * (1 + CART.skillBonus * Math.min(1, Math.max(0, Number.isFinite(skill) ? skill : 0))));

/** Take the ingredients and start. The dish is owed from here on, even if the game closes before it is done. */
export function startCook(s: GameState, recipe: string, cook: string): Result {
  const r = RECIPES.find(x => x.id === recipe), m = s.mochi[cook];
  if (!r) return fail(tr('Unknown recipe'));
  if (cartStage(s, r.biome) !== 'ready') return fail(tr('Build the food cart first'));
  if (s.kitchen.cooking) return fail(tr('Something is already cooking'));
  if (!recipeOpen(s, r)) return fail(tr`Needs town level ${r.level}`);
  if (!m || m.biome !== r.biome || isAway(s, cook)) return fail(tr('Choose a Mochi to cook'));
  if (stock(s, r.id) >= CART.shelf) return fail(tr('The shelf is full. Sell some first'));
  if (!hasNeeds(s, r)) return fail(tr('Not enough ingredients'));
  for (const [id, n] of Object.entries(r.needs)) {
    if (isFood(id)) { const shelf = s.kitchen.foods[id].sort((a, b) => b - a); shelf.length -= n; }   // the plainest ones go in the pot
    else s.kitchen.pantry[id] -= n;
  }
  s.kitchen.cooking = { recipe, cook }; s.kitchen.lastCook = cook;
  return OK;
}
/** Put the finished dish on the shelf, once. Null if nothing is cooking. */
export function finishCook(s: GameState, skill: number): { recipe: Recipe; price: number } | null {
  const c = s.kitchen.cooking;
  if (!c) return null;
  const recipe = recipeDef(c.recipe), price = dishPrice(s, recipe, s.mochi[c.cook], skill);
  s.kitchen.cooking = null;
  (s.kitchen.foods[recipe.id] ??= []).push(price);
  s.kitchen.cooked[recipe.id] = (s.kitchen.cooked[recipe.id] ?? 0) + 1;
  return { recipe, price };
}
/** Sell one dish worth exactly `price`, or the whole shelf of that food. Returns the coins earned. */
export function sellFood(s: GameState, id: string, price?: number): number {
  const shelf = s.kitchen.foods[id];
  if (!shelf?.length) return 0;
  let coins = 0;
  if (price === undefined) { coins = shelf.reduce((a, x) => a + x, 0); s.kitchen.foods[id] = []; }
  else { const i = shelf.lastIndexOf(price); if (i < 0) return 0; coins = price; shelf.splice(i, 1); }
  credit(s.ledger, 'coins', coins); s.kitchen.earned += coins;
  return coins;
}
export const canCookSomething = (s: GameState, biome: string) => cartStage(s, biome) === 'ready' && recipesOf(biome).some(r => recipeOpen(s, r) && hasNeeds(s, r));
