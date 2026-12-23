// Ingredients, food cart recipes, hatchery journeys and hatching fruit.
// Owner's rules (2026-12-19): 1 ingredient per 15 s of work at level 1, better Mochi gather more; jam sells for 500 and the
// Rainbow Birthday Cake for 500K; a biome's first recipe beats the last one of the biome before; journeys take 1-10 Mochi,
// 8 hours, less with a better hatchery; one team out at a time, each traveller then rests 8 hours; an optional ad ends a journey or the rest at once; three fruits (common, gold, glitched), one per egg.
// Every other number here is PROVISIONAL. Ids are saved: never rename or reuse one.
import { biomeScale } from './biome_scale.ts';

export type Item = { id: string; name: string; biome: string };
export const INGREDIENTS: Item[] = [
  { id: 'berry', name: 'Mochi berries', biome: 'sprout_meadow' },
  { id: 'petal', name: 'Flower petals', biome: 'sprout_meadow' },
  { id: 'wheat', name: 'Wheat', biome: 'sprout_meadow' },
  { id: 'honey', name: 'Honey', biome: 'sprout_meadow' },
  { id: 'sugar', name: 'Sugar', biome: 'sprout_meadow' },
  ...([['petal_creek', ['lily', 'Lily petals'], ['reed_sugar', 'Reed sugar'], ['lotus', 'Lotus'], ['rice', 'Rice'], ['peach', 'Peaches']],
    ['honey_orchard', ['sunflower_seeds', 'Sunflower seeds'], ['honeycomb', 'Honeycomb'], ['fruit_syrup', 'Fruit syrup'], ['corn', 'Corn'], ['apple', 'Apples']],
    ['tide_lagoon', ['sea_salt', 'Sea salt'], ['seaweed', 'Seaweed'], ['coconut', 'Coconuts'], ['pineapple', 'Pineapples'], ['mango', 'Mangoes']],
    ['starlight_grotto', ['glowcap', 'Glowcaps'], ['crystal_sugar', 'Crystal sugar'], ['moon_flour', 'Moon flour'], ['starberry', 'Starberries'], ['moonmelon', 'Moonmelons']],
  ] as [string, ...[string, string][]][]).flatMap(([biome, ...list]) => list.map(([id, name]): Item => ({ id, name, biome }))),
];
/** Seconds of work per ingredient at station level 1 for a Common Mochi; level and rarity bonuses add to the speed. */
export const GATHER = { sec: 15, perLevel: 0.06, perTier: 0.12 } as const;

export type Recipe = { id: string; name: string; biome: string; level: number; /** The listed price: what the dish sells for at least. */ price: number;
  /** The dish sells for this many minutes of what its town earns, when that is more than the listed price. */ minutes: number; /** ingredient or food id -> amount */ needs: Record<string, number> };
/** Owner, 2026-12-23: "food prices need to scale by income": late in the game a Rainbow Birthday Cake (640K) was one second of income.
 *  A dish now sells for its listed price or for so many minutes of its town's income, whichever is more; one number for each place on the menu, the same in every town.
 *  PROVISIONAL: the rule is the owner's, these numbers are mine (tools/food_sim.ts, tools/food_pay.ts): the last dish is worth about what it was when it opened (3.4 minutes),
 *  and a town that cooks everything it gathers earns roughly two thirds more. */
export const DISH_MINUTES = [0.2, 0.25, 0.35, 0.6, 0.9, 1, 1.25, 1.75, 2, 2.5, 3, 3.5, 4, 5] as const;
type Listed = Omit<Recipe, 'minutes'>;
const sprout = (id: string, name: string, level: number, price: number, needs: Record<string, number>): Listed => ({ id, name, biome: 'sprout_meadow', level, price: price * biomeScale('sprout_meadow'), needs });
/** Later biomes: 14 dishes each, in order. A dish's id is its name in lower case with underscores. */
const MENUS: Record<string, string[]> = {
  petal_creek: ['Lily Tea', 'Reed Candy', 'Rice Dumplings', 'Lily Rice Cake', 'Peach Dango', 'Lotus Rice Bowl', 'Lotus Peach Jelly', 'Lily Rice Pudding', 'Candied Peaches', 'Lotus Peach Tart', 'Lily Peach Parfait', 'Peach Cream Roll', 'Lotus Moon Cake', 'Blossom Festival Cake'],
  honey_orchard: ['Sunflower Brittle', 'Honeycomb Bites', 'Cornbread', 'Sunflower Corn Muffin', 'Apple Honey Cookies', 'Syrup Cornbread', 'Candied Apple', 'Harvest Waffles', 'Honey Baked Apple', 'Apple Syrup Turnover', 'Sunflower Apple Crumble', 'Honey Apple Strudel', 'Amber Syrup Cake', 'Harvest Crown Cake'],
  tide_lagoon: ['Sea Salt Taffy', 'Seaweed Crisps', 'Grilled Pineapple', 'Salted Pineapple Tart', 'Island Fruit Rolls', 'Coconut Pineapple Boat', 'Coconut Mango Ice', 'Lagoon Smoothie', 'Mango Seaweed Wraps', 'Coconut Mango Pudding', 'Salted Mango Cheesecake', 'Wave Roll Cake', 'Coconut Island Cake', 'Treasure Chest Cake'],
  starlight_grotto: ['Glowcap Soup', 'Crystal Lollipops', 'Starberry Jam', 'Starberry Stew', 'Crystal Fruit Salad', 'Starberry Moon Bun', 'Moonmelon Bread', 'Comet Pancakes', 'Moonmelon Sorbet', 'Crescent Croissant', 'Glowberry Parfait', 'Nebula Roll Cake', 'Moonlight Cheesecake', 'Galaxy Celebration Cake'],
};
/** Level, price before biome scale, and needs: a b c come from the first stations, p q from the two crop patches; first and third are dishes 1 and 3.
 *  The last price stays under 1000 times the first, so the next biome's first dish always pays more. */
const LADDER: [number, number, Record<string, number>][] = [
  [3, 750, { a: 40 }], [4, 1250, { b: 40 }], [5, 2100, { p: 60 }], [6, 4200, { p: 80, first: 1 }], [7, 7000, { b: 80, p: 80, q: 40 }],
  [8, 11000, { c: 80, third: 1 }], [9, 18000, { c: 100, q: 100 }], [10, 30000, { p: 140, a: 100, c: 80 }], [11, 48000, { b: 140, q: 140 }],
  [13, 80000, { c: 160, q: 120 }], [15, 130000, { a: 160, p: 160, q: 160 }], [16, 215000, { b: 160, p: 160, q: 160, first: 2 }],
  [18, 360000, { c: 200, p: 180, q: 160 }], [20, 600000, { a: 200, b: 200, p: 200, q: 200 }],
];
const menu = (biome: string): Listed[] => {
  const slug = (n: string) => n.toLowerCase().replace(/ /g, '_'), list = MENUS[biome], mine = INGREDIENTS.filter(i => i.biome === biome).map(i => i.id);
  const real: Record<string, string> = { a: mine[0], b: mine[1], c: mine[2], p: mine[3], q: mine[4], first: slug(list[0]), third: slug(list[2]) };
  return LADDER.map(([level, price, needs], i) => ({ id: slug(list[i]), name: list[i], biome, level, price: price * biomeScale(biome),
    needs: Object.fromEntries(Object.entries(needs).map(([x, n]) => [real[x], n])) }));
};
const LISTED: Listed[] = [
  sprout('berry_jam', 'Berry Jam', 3, 500, { berry: 40 }),
  sprout('petal_tea', 'Petal Tea', 4, 850, { petal: 40 }),
  sprout('sweet_bread', 'Sweet Bread', 5, 1400, { wheat: 60 }),
  sprout('berry_tart', 'Berry Tart', 6, 3000, { wheat: 80, berry_jam: 1 }),
  sprout('petal_cookies', 'Petal Cookies', 7, 5000, { petal: 80, wheat: 80, sugar: 40 }),
  sprout('honey_toast', 'Honey Toast', 8, 8000, { honey: 80, sweet_bread: 1 }),
  sprout('honey_candy', 'Honey Candy', 9, 13000, { honey: 100, sugar: 100 }),
  sprout('berry_pancakes', 'Berry Pancakes', 10, 22000, { wheat: 140, berry: 100, honey: 80 }),
  sprout('petal_macarons', 'Petal Macarons', 11, 36000, { petal: 140, sugar: 140 }),
  sprout('honeycomb_pudding', 'Honeycomb Pudding', 13, 60000, { honey: 160, sugar: 120 }),
  sprout('berry_shortcake', 'Berry Shortcake', 15, 100000, { berry: 160, wheat: 160, sugar: 160 }),
  sprout('petal_roll', 'Petal Roll Cake', 16, 170000, { petal: 160, wheat: 160, sugar: 160, berry_jam: 2 }),
  sprout('honey_cake', 'Golden Honey Cake', 18, 290000, { honey: 200, wheat: 180, sugar: 160 }),
  sprout('rainbow_cake', 'Rainbow Birthday Cake', 20, 500000, { petal: 200, berry: 200, sugar: 200, wheat: 200 }),
  ...Object.keys(MENUS).flatMap(menu),
];
/** In order of price. Needs may name a food cooked earlier. */
export const RECIPES: Recipe[] = (() => { const place: Record<string, number> = {}; return LISTED.map((r): Recipe => { const i = place[r.biome] ?? 0; place[r.biome] = i + 1; return { ...r, minutes: DISH_MINUTES[i] }; }); })();
export const recipeDef = (id: string): Recipe => { const r = RECIPES.find(x => x.id === id); if (!r) throw new Error(`Unknown recipe ${id}`); return r; };
export const recipesOf = (biome: string) => RECIPES.filter(r => r.biome === biome);
export const itemName = (id: string) => INGREDIENTS.find(i => i.id === id)?.name ?? recipeDef(id).name;
export const isFood = (id: string) => RECIPES.some(r => r.id === id);

export const CART = {
  level: 3, cost: 600, buildSec: 60,
  /** Where it stands, per biome that has a kitchen. */
  at: { sprout_meadow: { u: 0.32, v: 0.306 }, petal_creek: { u: 0.3, v: 0.335 }, honey_orchard: { u: 0.7, v: 0.35 }, tide_lagoon: { u: 0.3, v: 0.335 }, starlight_grotto: { u: 0.7, v: 0.35 } } as Record<string, { u: number; v: number }>,
  /** Perfect cooking adds this share of the price. Cooking can never fail. */
  skillBonus: 0.5,
  /** The cook adds a little: per rarity tier, and when it loves to bake. */
  perTier: 0.02, lovesBaking: 0.1,
  /** Most dishes of one kind the pantry holds. */
  shelf: 99,
} as const;

export type FruitId = 'common' | 'gold' | 'glitched';
/** cut: share of the remaining warming time taken off. tries/luck: extra rarity draws (the best one counts), each with better odds. */
export const FRUIT: Record<FruitId, { name: string; cut: number; tries: number; luck: number; chance: number }> = {
  common: { name: 'Hatching Fruit', cut: 0.15, tries: 1, luck: 1, chance: 0.8 },
  gold: { name: 'Golden Fruit', cut: 0.35, tries: 2, luck: 1.2, chance: 0.17 },
  glitched: { name: 'Glitched Fruit', cut: 0.6, tries: 4, luck: 1.5, chance: 0.03 },
};
export const FRUIT_IDS = Object.keys(FRUIT) as FruitId[];

export const JOURNEY = {
  /** Journeys open with this many Mochi in the whole game (owner, 2026-12-21). A team that is already out still comes home. */
  needMochi: 40,
  maxMochi: 10, sec: 8 * 3600,
  /** Shorter per hatchery level above 1, never below the floor. */
  perLevel: 0.02, minFactor: 0.4,
  /** Coins: minutes of the biome's income per traveller, with a floor per traveller (x biome scale). */
  minutesPerMochi: 4, minCoins: 40,
  /** Crystals: one, plus one per this many Mochi. */
  mochiPerCrystal: 5,
  /** Chance that a traveller finds a fruit. Every journey brings at least one. */
  fruitChance: 0.35,
  /** Treasure chest (owner's idea): a small chance, better with more Mochi. Holds this many times the journey's coins,
   *  ingredients of the biome (amount per traveller, of so many kinds) and extra fruit, one of them golden. */
  chest: { base: 0.06, perMochi: 0.008, coins: 2, perMochiItems: 12, kinds: 3, fruit: 2, gold: 1 },
  /** A Mochi that came home rests this long before its next journey (owner's rule). No daily limits; an ad is only a shortcut. */
  restSec: 8 * 3600,
} as const;
