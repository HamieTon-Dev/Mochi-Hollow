// Phase 6 tunables: daily gift, goals, awards, tutorial and decorations.
// PROVISIONAL: every reward and price in this file is waiting for owner approval.
// Coins are paid as "minutes of your current income" so they stay useful at any stage.

/** One gift per day. Seven-step cycle; a missed day never resets it. */
export const GIFTS = [
  { minutes: 10, crystals: 0 }, { minutes: 15, crystals: 1 }, { minutes: 20, crystals: 1 }, { minutes: 25, crystals: 2 },
  { minutes: 30, crystals: 2 }, { minutes: 40, crystals: 3 }, { minutes: 60, crystals: 5 },
] as const;
/** Smallest coin reward per minute, so brand-new players get something. */
export const MIN_COINS_PER_MINUTE = 4;

export type Metric = 'jobs' | 'earned' | 'hatch' | 'upgrades' | 'pets';
export const GOALS = {
  daily: { pick: 3, minutes: 10, crystals: 1 },
  weekly: { pick: 3, minutes: 60, crystals: 5 },
  /** jobs and earned: hours of current output. The rest: plain counts. */
  size: {
    daily: { jobs: 2, earned: 2, hatch: 1, upgrades: 1, pets: 5 } as Record<Metric, number>,
    weekly: { jobs: 24, earned: 24, hatch: 5, upgrades: 5, pets: 25 } as Record<Metric, number>,
  },
  /** Smallest targets, for players with little or no income yet. */
  min: { daily: { jobs: 10, earned: 100 }, weekly: { jobs: 300, earned: 5000 } },
} as const;

export type AwardMetric = Metric | 'species' | 'tier' | 'biomes' | 'complete' | 'topLevel' | 'gifts' | 'decor' | 'cards' | 'stories' | `story_${string}`;
/** What an award can give besides Crystals. pack: a pack of Mochi Cards (its kind, data/cards.ts). egg: an egg of this rarity or better. fruit: Mochi fruit, kind and number. card: a card that comes only from this award (PRIZE_CARDS in data/cards.ts). star: a star egg with this star Mochi inside (its place in STAR_SPECIES). decor: a decoration that comes only from this award (AWARD_DECOR). */
export type Prize = { pack?: number; egg?: number; fruit?: ['common' | 'gold' | 'glitched', number]; card?: string; star?: number; decor?: string };
export type Award = { id: string; name: string; text: string; metric: AwardMetric; goal: number; crystals: number } & Prize;
const a = (id: string, name: string, text: string, metric: AwardMetric, goal: number, crystals: number, more: Prize = {}): Award => ({ id, name, text, metric, goal, crystals, ...more });
/** The card of the last hatching award. */
export const STAR_EGG_CARD = 'star.egg';
/** The card of a star Mochi: it comes with its star egg. */
export const starCard = (art: string) => `star.${art}`;
/** One star Mochi for every adventure area (owner, 2026-12-22): area, its name, the Mochi, in the order of STAR_SPECIES from place 6 on. Finishing the area's story is an award that gives its star egg. */
export const AREA_STARS = [['beach', 'Beach', 'starseal'], ['village', 'Palm Village', 'leimonkey'], ['lagoon', 'Lagoon', 'pearlturtle'], ['jungle', 'Jungle', 'leaftoucan'], ['volcano', 'Volcano Hot Spring', 'spabara'],
  ['forest', 'Mystical Forest', 'leafraccoon'], ['frost', 'Snowglobe Valley', 'scarfpenguin'], ['candy', 'Sugarplum Fair', 'candysheep'], ['sky', 'Cloudsong Heights', 'clouddragon'], ['deep', 'Coral Deep', 'crownocto']] as const;
/** Ids are saved: never rename or reuse one. */
export const AWARDS: Award[] = [
  a('hatch_1', 'Hello, Mochi', 'Hatch your first egg', 'hatch', 1, 1),
  a('hatch_10', 'Full Basket', 'Hatch 10 eggs', 'hatch', 10, 2),
  a('hatch_50', 'Egg Expert', 'Hatch 50 eggs', 'hatch', 50, 5),
  a('hatch_200', 'Hatchery Hero', 'Hatch 200 eggs', 'hatch', 200, 10),
  a('species_5', 'New Friends', 'Discover 5 Mochi', 'species', 5, 2),
  a('species_18', 'Field Notes', 'Discover 18 Mochi', 'species', 18, 5),
  a('species_60', 'Seasoned Scout', 'Discover 60 Mochi', 'species', 60, 10),
  a('species_120', 'Wide World', 'Discover 120 Mochi', 'species', 120, 15),
  a('species_180', 'Great Naturalist', 'Discover 180 Mochi', 'species', 180, 50),
  a('tier_2', 'Something Rare', 'Find a Rare Mochi or better', 'tier', 2, 2),
  a('tier_4', 'Legend Found', 'Find a Legendary Mochi or better', 'tier', 4, 5),
  a('tier_8', 'Stargazer', 'Find a Celestial Mochi or better', 'tier', 8, 15),
  a('tier_11', 'Beyond Rare', 'Find a Glitched Encrypted Mochi', 'tier', 11, 50),
  a('jobs_50', 'Busy Paws', 'Finish 50 jobs', 'jobs', 50, 1),
  a('jobs_2500', 'Well-Oiled Meadow', 'Finish 2,500 jobs', 'jobs', 2500, 5),
  a('jobs_100000', 'Tireless Team', 'Finish 100,000 jobs', 'jobs', 1e5, 15),
  a('upgrades_5', 'Handy Helper', 'Start 5 builds or upgrades', 'upgrades', 5, 1),
  a('upgrades_50', 'Master Builder', 'Start 50 builds or upgrades', 'upgrades', 50, 5),
  a('upgrades_300', 'Grand Architect', 'Start 300 builds or upgrades', 'upgrades', 300, 15),
  a('earned_1k', 'First Thousand', 'Earn 1K coins from jobs', 'earned', 1e3, 1),
  a('earned_1m', 'Mochi Millions', 'Earn 1M coins from jobs', 'earned', 1e6, 5),
  a('earned_1b', 'Coin Hill', 'Earn 1B coins from jobs', 'earned', 1e9, 10),
  a('earned_1t', 'Coin Mountain', 'Earn 1T coins from jobs', 'earned', 1e12, 20),
  a('biomes_2', 'Over the Hills', 'Open your second biome', 'biomes', 2, 5),
  a('biomes_5', 'World Traveller', 'Open all five biomes', 'biomes', 5, 25),
  a('level_10', 'Growing Home', 'Reach level 10 in any biome', 'topLevel', 10, 3),
  a('level_30', 'Flourishing Home', 'Reach level 30 in any biome', 'topLevel', 30, 10),
  a('complete_1', 'Page Complete', 'Discover every Mochi of one biome', 'complete', 1, 20),
  a('complete_5', 'Mochipedia Complete', 'Discover every Mochi of all five biomes', 'complete', 5, 50),
  a('pets_25', 'Gentle Hands', 'Cuddle Mochi 25 times', 'pets', 25, 2),
  a('gifts_7', 'Daily Visitor', 'Open 7 daily gifts', 'gifts', 7, 3),
  a('decor_5', 'Homemaker', 'Place 5 decorations', 'decor', 5, 3),
  // Far awards (owner, 2026-12-22): every ladder goes about ten times further. Crystals do not grow with them: they get fewer and then stop,
  // and the awards pay packs of cards, eggs and Mochi fruit instead. The last hatching award gives a card found nowhere else.
  // Every one of them gives an egg (owner, 2026-12-22): Legendary on the first steps, rarer and rarer after, and the 15 furthest give a Glitched Encrypted egg.
  // PROVISIONAL: the steps and every prize.
  ...AREA_STARS.map(([id, name, art], k) => a(`story_${id}`, `${name} Star`, `Finish the ${name} story`, `story_${id}`, 1, 0, { star: 6 + k, card: starCard(art) })),
  a('adventure_all', 'Hero of Every Land', 'Finish the story of all 10 adventure areas', 'stories', 10, 0, { star: 5, card: starCard('starhoot') }),
  a('hatch_500', 'Nest Keeper', 'Hatch 500 eggs', 'hatch', 500, 10, { pack: 4, egg: 4 }),
  a('hatch_1000', 'Thousand Shells', 'Hatch 1,000 eggs', 'hatch', 1000, 5, { decor: 'award_podium', pack: 8, fruit: ['gold', 3], egg: 11 }),
  a('hatch_2000', 'The Star Egg', 'Hatch 2,000 eggs', 'hatch', 2000, 0, { card: STAR_EGG_CARD, egg: 11 }),
  a('species_300', 'Roaming Scholar', 'Discover 300 Mochi', 'species', 300, 10, { pack: 3, egg: 4 }),
  a('species_600', 'Living Library', 'Discover 600 Mochi', 'species', 600, 5, { pack: 5, egg: 7 }),
  a('species_1000', 'Thousand Faces', 'Discover 1,000 Mochi', 'species', 1000, 0, { pack: 7, egg: 11 }),
  a('species_1800', 'Keeper of the Hollow', 'Discover 1,800 Mochi', 'species', 1800, 0, { star: 0, card: starCard('trophybun'), pack: 10, fruit: ['glitched', 3], egg: 11 }),
  a('jobs_300000', 'Never Idle', 'Finish 300,000 jobs', 'jobs', 3e5, 10, { fruit: ['common', 5], egg: 4 }),
  a('jobs_1000000', 'A Million Chores', 'Finish 1,000,000 jobs', 'jobs', 1e6, 0, { star: 1, card: starCard('medalotter'), pack: 6, fruit: ['gold', 3], egg: 11 }),
  a('upgrades_600', 'City Planner', 'Start 600 builds or upgrades', 'upgrades', 600, 10, { fruit: ['common', 5], egg: 4 }),
  a('upgrades_1500', 'Skyline Maker', 'Start 1,500 builds or upgrades', 'upgrades', 1500, 5, { pack: 5, egg: 11 }),
  a('upgrades_3000', 'Builder of Worlds', 'Start 3,000 builds or upgrades', 'upgrades', 3000, 0, { star: 2, card: starCard('champcub'), pack: 8, egg: 11 }),
  a('earned_1e15', 'Coin Range', 'Earn 1e15 coins from jobs', 'earned', 1e15, 10, { egg: 4 }),
  a('earned_1e18', 'Coin Continent', 'Earn 1e18 coins from jobs', 'earned', 1e18, 5, { pack: 4, egg: 6 }),
  a('earned_1e21', 'Coin Moon', 'Earn 1e21 coins from jobs', 'earned', 1e21, 0, { pack: 5, fruit: ['common', 5], egg: 7 }),
  a('earned_1e24', 'Coin Sun', 'Earn 1e24 coins from jobs', 'earned', 1e24, 0, { pack: 7, egg: 9 }),
  a('earned_1e27', 'Coin Galaxy', 'Earn 1e27 coins from jobs', 'earned', 1e27, 0, { pack: 8, fruit: ['gold', 3], egg: 11 }),
  a('earned_1e30', 'Coin Universe', 'Earn 1e30 coins from jobs', 'earned', 1e30, 0, { star: 3, card: starCard('crownwhale'), pack: 9, egg: 11 }),
  a('level_40', 'Thriving Home', 'Reach level 40 in any biome', 'topLevel', 40, 10, { decor: 'award_trophy', fruit: ['common', 5], egg: 4 }),
  a('level_50', 'Home at its Best', 'Reach level 50 in any biome', 'topLevel', 50, 5, { pack: 6, egg: 11 }),
  a('pets_100', 'Warm Hugs', 'Cuddle Mochi 100 times', 'pets', 100, 3, { egg: 4 }),
  a('pets_250', 'Best Friend', 'Cuddle Mochi 250 times', 'pets', 250, 0, { decor: 'award_bunny', pack: 2, egg: 7 }),
  a('pets_1000', 'Loved by All', 'Cuddle Mochi 1,000 times', 'pets', 1000, 0, { pack: 3, fruit: ['common', 5], egg: 11 }),
  a('gifts_30', 'Monthly Regular', 'Open 30 daily gifts', 'gifts', 30, 5, { egg: 4 }),
  a('gifts_70', 'Faithful Friend', 'Open 70 daily gifts', 'gifts', 70, 0, { decor: 'award_lamp', pack: 4, egg: 7 }),
  a('gifts_200', 'Part of the Family', 'Open 200 daily gifts', 'gifts', 200, 0, { pack: 6, egg: 11 }),
  a('decor_15', 'Cozy Corners', 'Place 15 decorations', 'decor', 15, 3, { egg: 4 }),
  a('decor_30', 'Garden Designer', 'Place 30 decorations', 'decor', 30, 0, { decor: 'award_fountain', pack: 2, egg: 7 }),
  a('decor_50', 'Town in Bloom', 'Place 50 decorations', 'decor', 50, 0, { pack: 4, egg: 11 }),
  a('cards_10', 'First Binder Page', 'Collect 10 different Mochi Cards', 'cards', 10, 2, { egg: 4 }),
  a('cards_50', 'Card Collector', 'Collect 50 different Mochi Cards', 'cards', 50, 2, { fruit: ['common', 3], egg: 6 }),
  a('cards_200', 'Full Sleeves', 'Collect 200 different Mochi Cards', 'cards', 200, 0, { pack: 3, egg: 7 }),
  a('cards_500', 'Binder Boss', 'Collect 500 different Mochi Cards', 'cards', 500, 0, { pack: 5, egg: 9 }),
  a('cards_1000', 'Card Champion', 'Collect 1,000 different Mochi Cards', 'cards', 1000, 0, { pack: 7, egg: 11 }),
  a('cards_2500', 'Master of Cards', 'Collect 2,500 different Mochi Cards', 'cards', 2500, 0, { star: 4, card: starCard('cometfox'), pack: 9, egg: 11 }),
];

/** Finished in order. `seen` steps finish when the player opens that panel or taps OK.
 * Saves keep the step NUMBER: adding or moving a step needs a save migration. */
export const TUTORIAL = [
  { id: 'egg', text: 'Your first egg is here! Open the Hatchery and warm it up.' },
  { id: 'hatch', text: 'The egg is warming. Finish it now with your Crystal, then tap Hatch!' },
  { id: 'move', text: 'Pinch or turn the mouse wheel to zoom, and drag to move around the map.' },
  { id: 'crew', text: 'Mochi find jobs on their own. Tap the Berry Patch to meet its crew.' },
  { id: 'coins', text: 'Every finished job pays coins. Spend them on new eggs at the Egg Merchant!' },
  { id: 'upgrade', text: 'Upgrade the Berry Patch so every job pays more.' },
  { id: 'second', text: 'At biome level 3, build the Flower Bed: your second workstation.' },
  { id: 'biomes', text: 'Your biome levels up as it grows. Open the Map to see what comes next.' },
  { id: 'offline', text: 'Mochi keep earning for up to 12 hours while you are away. Come back soon!' },
] as const;
export const TUTORIAL_REWARD = { crystals: 3 } as const;

/** Cosmetic only. Bought once per biome, then placed in any of its spots. Cost x the biome's price step. */
export const DECOR = [
  { id: 'lantern', name: 'Garden Lantern', prop: 'mh_prop_garden_lantern', cost: 200, scale: 0.5 },
  { id: 'planter', name: 'Flower Planter', prop: 'mh_prop_flower_planter', cost: 400, scale: 0.5 },
  { id: 'treat_jar', name: 'Berry Treat Jar', prop: 'mh_b2_prop_berry_treat_jar', cost: 800, scale: 0.5 },
  { id: 'mailbox', name: 'Leaf Mailbox', prop: 'mh_b2_prop_leaf_mailbox', cost: 1500, scale: 0.5 },
  { id: 'stool', name: 'Mushroom Stool', prop: 'mh_b2_prop_mushroom_stool', cost: 2500, scale: 0.5 },
  { id: 'picnic', name: 'Sunflower Picnic', prop: 'mh_b2_prop_sunflower_picnic', cost: 5000, scale: 0.5 },
  { id: 'arch', name: 'Flower Arch', prop: 'mh_b2_prop_flower_arch', cost: 15000, scale: 0.75 },
  { id: 'fireflies', name: 'Firefly Lantern', prop: 'mh_b2_prop_firefly_lantern', cost: 40000, scale: 0.55 },
  { id: 'cat_fountain', name: 'Cat Fountain', prop: 'mh_b2_prop_cat_fountain', cost: 100000, scale: 0.7 },
  { id: 'gazebo', name: 'Petal Gazebo', prop: 'mh_prop_petal_gazebo', cost: 500000, scale: 0.9 },
] as const;
/** Decorations that come with shop packs (data/products.ts): free to place in every biome. */
export const PACK_DECOR = [
  { id: 'blossom_basket', name: 'Blossom Basket', prop: 'mh_b2_prop_three_egg_basket_empty', scale: 0.55 },
  { id: 'golden_dome', name: 'Golden Dome', prop: 'mh_b2_prop_golden_incubator_empty', scale: 0.65 },
  { id: 'crystal_dome', name: 'Crystal Dome', prop: 'mh_b2_prop_crystal_incubator_empty', scale: 0.65 },
] as const;
/** Decorations that come only from awards (owner, 2026-12-22): free to place in every biome once the award is claimed. Pixel drawings in world/awards. */
export const AWARD_DECOR = [
  { id: 'award_trophy', name: 'Champion Trophy', prop: 'mh_award_trophy', scale: 0.5 },
  { id: 'award_bunny', name: 'Golden Bunny', prop: 'mh_award_gold_bunny', scale: 0.5 },
  { id: 'award_lamp', name: 'Star Lamp', prop: 'mh_award_star_lamp', scale: 0.62 },
  { id: 'award_fountain', name: 'Star Fountain', prop: 'mh_award_star_fountain', scale: 0.6 },
  { id: 'award_podium', name: "Winner's Podium", prop: 'mh_award_podium', scale: 0.6 },
] as const;
/** Spots in every land of a small town. */
export const DECOR_SMALL = 2;
/** Spots in a land of a large town at most (owner, 2026-12-21: 18 instead of 2, so the wide maps never feel empty; a land may have fewer, so there is room for Mochi). The first two keep their names in the save, so what was placed stays placed. */
export const DECOR_PER_LAND = 18;
/** Two decorations stand at least this far apart: room for Mochi to walk between them. */
export const DECOR_GAP = 270;
