// Biome definitions. Every biome supports all 12 rarity tiers.
// Positions (u, v) are normalised 0..1 across the biome's world so the same
// layout scales to whichever world size the owner picks in Phase 2.

import { biomeScale } from './biome_scale.ts';
import { spread } from './venues.ts';

export type Plot = { id: string; station: string; u: number; v: number };
export type Spot = { kind: 'play' | 'rest' | 'sleep'; prop: string; u: number; v: number };
export type Territory = {
  id: string; name: string;
  /** Area this land covers, normalised [u0, v0, u1, v1]. Locked land is shown dimmed. */
  region: [number, number, number, number];
  /** Unlock: coin cost and permanent biome level. The core territory is free. */
  cost: number; biomeLevel: number;
  /** Extra population capacity this land adds. */
  population: number;
  plots: Plot[]; spots: Spot[];
};
/** Scenery from the existing pack, loaded only while the biome is open. */
export type BiomeTheme = { sky: string; trees: string[]; plants: string[]; logs: string[] };
export type BiomeDef = {
  id: string; name: string;
  /** Painted terrain swatch set from the asset pack. */
  tiles: string;
  /** Unlock rule (first biome has none). Example value only: tuned by simulation. */
  unlock: { biome: string; level: number } | null;
  /** Base population capacity before territories and residences. */
  population: number;
  /** Hatchery position (u, v), always in the core territory. */
  hatchery: { u: number; v: number };
  territories: Territory[];
  theme: BiomeTheme;
};

const SPROUT_MEADOW: BiomeDef = {
  id: 'sprout_meadow', name: 'Sprout Meadow', tiles: 'sprout_meadow',
  unlock: null, population: 20, hatchery: { u: 0.5, v: 0.4 },
  theme: { sky: '#86b765',
    trees: ['mh_prop_sage_blossom_tree', 'mh_prop_cherry_blossom_tree', 'mh_prop_willow_tree', 'mh_b2_prop_wisteria_tree', 'mh_b2_prop_ginkgo_tree'],
    plants: ['mh_prop_daisy_cluster', 'mh_prop_tulip_cluster', 'mh_prop_lavender_cluster', 'mh_b2_prop_mint_succulents', 'mh_b2_prop_pink_fern', 'mh_prop_pebble_cluster'],
    logs: ['mh_prop_mossy_log', 'mh_prop_pebble_cluster'] },
  territories: [
    { id: 'core', name: 'Meadow Heart', region: [0, 0.24, 1, 0.64], cost: 0, biomeLevel: 1, population: 0,
      plots: [
        { id: 'p_berry', station: 'berry_patch', u: 0.32, v: 0.42 },
        { id: 'p_flower', station: 'flower_bed', u: 0.68, v: 0.42 },
        { id: 'p_wheat', station: 'wheat_field', u: 0.1, v: 0.49 },
        { id: 'p_sugar', station: 'sugar_patch', u: 0.88, v: 0.5 },
        { id: 'p_home1', station: 'cozy_cottage', u: 0.1, v: 0.35 },
        { id: 'p_home2', station: 'cozy_cottage', u: 0.9, v: 0.35 },
      ],
      spots: [
        { kind: 'play', prop: 'mh_b2_prop_wooden_toy_ball', u: 0.37, v: 0.56 },
        { kind: 'rest', prop: 'mh_b2_prop_hot_spring_pool', u: 0.62, v: 0.61 },
        { kind: 'sleep', prop: 'mh_b2_prop_wicker_pet_bed', u: 0.25, v: 0.6 },
      ] },
    { id: 'east_glade', name: 'East Glade', region: [0.5, 0.64, 1, 1], cost: 2500, biomeLevel: 5, population: 25,
      plots: [{ id: 'p_mill', station: 'seed_mill', u: 0.78, v: 0.7 }, { id: 'p_hive', station: 'honey_hive', u: 0.6, v: 0.93 }, { id: 'p_laundry', station: 'bubble_laundry', u: 0.76, v: 0.94 }, { id: 'p_home3', station: 'cozy_cottage', u: 0.93, v: 0.95 }],
      spots: [
        { kind: 'play', prop: 'mh_b2_prop_braided_rope_hoop', u: 0.66, v: 0.78 },
        { kind: 'sleep', prop: 'mh_b2_prop_pet_cushions', u: 0.86, v: 0.84 },
      ] },
    { id: 'west_woods', name: 'West Woods', region: [0, 0.64, 0.5, 1], cost: 40000, biomeLevel: 8, population: 45,
      plots: [{ id: 'p_grove', station: 'mushroom_grove', u: 0.22, v: 0.75 }, { id: 'p_orchard', station: 'orange_orchard', u: 0.42, v: 0.72 }, { id: 'p_toys', station: 'toy_workshop', u: 0.24, v: 0.97 }, { id: 'p_home4', station: 'cozy_cottage', u: 0.08, v: 0.94 }],
      spots: [{ kind: 'rest', prop: 'mh_b2_prop_hot_spring_pool', u: 0.32, v: 0.88 }] },
    { id: 'north_hill', name: 'Wishing Hill', region: [0, 0, 1, 0.24], cost: 600000, biomeLevel: 12, population: 80,
      plots: [{ id: 'p_well', station: 'wishing_well', u: 0.5, v: 0.12 }, { id: 'p_kites', station: 'kite_stand', u: 0.14, v: 0.12 }, { id: 'p_home5', station: 'cozy_cottage', u: 0.78, v: 0.12 }],
      spots: [{ kind: 'sleep', prop: 'mh_b2_prop_wicker_pet_bed', u: 0.34, v: 0.16 }] },
  ],
};

// ------------------------------------------------------------------ later biomes (Phase 5)
type Side = 'east' | 'west' | 'north';
/** Build spots per side of the map. Biomes open the sides in different orders, so layouts differ. */
const SIDES: Record<Side, { region: Territory['region']; jobs: [number, number][]; /** third station; the last one is for land with two jobs already */ extra: [number, number]; extraBusy?: [number, number]; home: [number, number]; spots: [number, number][] }> = {
  east: { region: [0.5, 0.64, 1, 1], jobs: [[0.78, 0.7], [0.6, 0.93]], extra: [0.76, 0.94], home: [0.93, 0.95], spots: [[0.66, 0.78], [0.86, 0.84]] },
  west: { region: [0, 0.64, 0.5, 1], jobs: [[0.22, 0.75], [0.42, 0.72]], extra: [0.24, 0.97], home: [0.08, 0.94], spots: [[0.32, 0.88], [0.12, 0.84]] },
  north: { region: [0, 0, 1, 0.24], jobs: [[0.5, 0.12], [0.2, 0.11]], extra: [0.16, 0.12], extraBusy: [0.06, 0.2], home: [0.8, 0.12], spots: [[0.64, 0.17], [0.35, 0.17]] },
};
const CORES: [number, number][][] = [   // starter, early, home, home
  [[0.3, 0.5], [0.7, 0.36], [0.1, 0.36], [0.9, 0.5]],
  [[0.28, 0.35], [0.72, 0.51], [0.1, 0.5], [0.9, 0.35]],
];
/** Crop patches of the food cart update, per core layout. */
const CROPS: [number, number][][] = [[[0.1, 0.5], [0.9, 0.36]], [[0.1, 0.36], [0.9, 0.49]]];
type Expansion = {
  id: string; name: string; prev: string; core: 0 | 1; home: string;
  /** Six stations: starter, early | land 1 | land 2, land 2 | land 3. */
  stations: [string, string, string, string, string, string];
  /** Food cart update: two crop patches in the core, then one more job per land. */
  extras: [string, string, string, string, string];
  lands: [Side, string][]; play: string; sleep: string; theme: BiomeTheme;
};
const expansion = (x: Expansion): BiomeDef => {
  const k = biomeScale(x.id), [c1, c2, h1, h2] = CORES[x.core];
  const at = (id: string, station: string, [u, v]: [number, number]): Plot => ({ id, station, u, v });
  const POOL = 'mh_b2_prop_hot_spring_pool';
  const jobs = [[x.stations[2]], [x.stations[3], x.stations[4]], [x.stations[5]]];
  const rules = [{ cost: 2500, level: 5, pop: 25 }, { cost: 40000, level: 8, pop: 45 }, { cost: 600000, level: 12, pop: 80 }];
  let n = 3;
  return {
    id: x.id, name: x.name, tiles: x.id, unlock: { biome: x.prev, level: 20 }, population: 20,
    hatchery: { u: 0.5, v: 0.4 }, theme: x.theme,
    territories: [
      { id: 'core', name: `${x.name} Heart`, region: [0, 0.24, 1, 0.64], cost: 0, biomeLevel: 1, population: 0,
        plots: [at('p_1', x.stations[0], c1), at('p_2', x.stations[1], c2), at('p_home1', x.home, h1), at('p_home2', x.home, h2),
          at('p_crop1', x.extras[0], CROPS[x.core][0]), at('p_crop2', x.extras[1], CROPS[x.core][1])],
        spots: [{ kind: 'play', prop: x.play, u: 0.37, v: 0.57 }, { kind: 'rest', prop: POOL, u: 0.62, v: 0.61 }, { kind: 'sleep', prop: x.sleep, u: 0.2, v: 0.61 }] },
      ...x.lands.map(([side, name], i): Territory => {
        const S = SIDES[side], r = rules[i];
        return { id: `land${i + 1}`, name, region: S.region, cost: r.cost * k, biomeLevel: r.level, population: r.pop,
          plots: [...jobs[i].map((st, j) => at(`p_${n++}`, st, S.jobs[j])), at(`p_home${i + 3}`, x.home, S.home),
            at(`p_extra${i + 1}`, x.extras[2 + i], jobs[i].length > 1 && S.extraBusy ? S.extraBusy : S.extra)],
          spots: [{ kind: i === 1 ? 'rest' : 'play', prop: i === 1 ? POOL : x.play, u: S.spots[0][0], v: S.spots[0][1] },
            { kind: 'sleep', prop: x.sleep, u: S.spots[1][0], v: S.spots[1][1] }] };
      }),
    ],
  };
};

/** One line about each place, for the Map. */
export const BIOME_BLURB: Record<string, string> = {
  sprout_meadow: 'Berry rows, flower beds and soft grass.',
  petal_creek: 'Lily ponds, blossom trees and a rainbow fountain.',
  honey_orchard: 'Sunflowers, beehives and warm jam.',
  tide_lagoon: 'Palm shores, tide pools and buried treasure.',
  starlight_grotto: 'Glowing mushrooms, crystals and stargazing.',
};

export const BIOMES: BiomeDef[] = ([
  SPROUT_MEADOW,
  expansion({ id: 'petal_creek', name: 'Petal Creek', prev: 'sprout_meadow', core: 0, home: 'willow_cottage',
    stations: ['lily_pond', 'reed_weavers', 'lotus_garden', 'bridge_fishery', 'petal_perfumery', 'rainbow_fountain'],
    extras: ['rice_paddy', 'peach_trees', 'fan_painters', 'paper_boat_dock', 'lantern_float'],
    lands: [['west', 'Lotus Bend'], ['east', 'Fisher Banks'], ['north', 'Rainbow Falls']],
    play: 'mh_b2_prop_braided_rope_hoop', sleep: 'mh_b2_prop_pet_cushions',
    theme: { sky: '#8fc6b4', trees: ['mh_prop_willow_tree', 'mh_prop_cherry_blossom_tree', 'mh_b2_prop_wisteria_tree'],
      plants: ['mh_prop_tulip_cluster', 'mh_prop_lavender_cluster', 'mh_b2_prop_pink_fern', 'mh_prop_cattail_reeds'], logs: ['mh_b2_prop_stepping_stones', 'mh_prop_pebble_cluster'] } }),
  expansion({ id: 'honey_orchard', name: 'Honey Orchard', prev: 'petal_creek', core: 1, home: 'orchard_cottage',
    stations: ['sunflower_row', 'honeycomb_hives', 'jam_kitchen', 'hay_barn', 'pumpkin_field', 'golden_windmill'],
    extras: ['corn_field', 'apple_trees', 'candle_makers', 'barrel_makers', 'balloon_rides'],
    lands: [['east', 'Jam Corner'], ['north', 'Harvest Ridge'], ['west', 'Windmill Field']],
    play: 'mh_b2_prop_wooden_toy_ball', sleep: 'mh_b2_prop_wicker_pet_bed',
    theme: { sky: '#d9b45e', trees: ['mh_prop_orange_tree', 'mh_b2_prop_ginkgo_tree', 'mh_b2_prop_red_maple_tree'],
      plants: ['mh_prop_sunflower_cluster', 'mh_prop_daisy_cluster', 'mh_b2_prop_autumn_leaf_pile'], logs: ['mh_prop_mossy_log', 'mh_b2_prop_ribbon_hay_bale'] } }),
  expansion({ id: 'tide_lagoon', name: 'Tide Lagoon', prev: 'honey_orchard', core: 0, home: 'tide_cottage',
    stations: ['shell_beach', 'tide_pool', 'palm_grove', 'treasure_dig', 'pearl_nursery', 'lantern_reef'],
    extras: ['pineapple_patch', 'mango_trees', 'surfboard_shack', 'shell_jewelers', 'sail_loft'],
    lands: [['north', 'Palm Point'], ['west', 'Pearl Cove'], ['east', 'Lantern Shore']],
    play: 'mh_b2_prop_wooden_toy_ball', sleep: 'mh_b2_prop_garden_towels',
    theme: { sky: '#7fc9d6', trees: ['mh_prop_coastal_palm', 'mh_prop_willow_tree'],
      plants: ['mh_prop_coral_shell_cluster', 'mh_prop_cattail_reeds', 'mh_b2_prop_mint_succulents', 'mh_prop_pebble_cluster'], logs: ['mh_b2_prop_stepping_stones', 'mh_prop_pebble_cluster'] } }),
  expansion({ id: 'starlight_grotto', name: 'Starlight Grotto', prev: 'tide_lagoon', core: 1, home: 'grotto_cottage',
    stations: ['glowcap_tree', 'crystal_vein', 'mushroom_workshop', 'moonstone_quarry', 'moonbeam_swing', 'star_observatory'],
    extras: ['starberry_bushes', 'moonmelon_vines', 'potion_stand', 'gem_cutters', 'comet_catchers'],
    lands: [['west', 'Crystal Hall'], ['north', 'Moonstone Rise'], ['east', 'Observatory Ledge']],
    play: 'mh_b2_prop_plush_star', sleep: 'mh_b2_prop_pet_cushions',
    theme: { sky: '#5b5590', trees: ['mh_prop_glow_mushroom_tree', 'mh_b2_prop_wisteria_tree'],
      plants: ['mh_prop_glow_mushroom_cluster', 'mh_prop_amethyst_crystals', 'mh_b2_prop_snowdrop_cluster', 'mh_prop_lavender_cluster'], logs: ['mh_prop_mossy_log', 'mh_prop_pebble_cluster'] } }),
] as BiomeDef[]).map(b => ({ ...b, hatchery: spread(b.id, b.hatchery), territories: b.territories.map(t => ({ ...t, plots: t.plots.map(p => spread(b.id, p)), spots: t.spots.map(p => spread(b.id, p)) })) }));

export const biomeDef = (id: string): BiomeDef => {
  const d = BIOMES.find(b => b.id === id);
  if (!d) throw new Error(`Unknown biome ${id}`);
  return d;
};
