// Workstation TYPES (data-driven). Instances live on predefined build plots
// (see biomes.ts). Anchors are in prop-local pixels relative to the ground
// anchor (0,0), +y is toward the camera. All numbers are PROPOSED DEFAULTS.

import { tr } from '../core/i18n.ts';
import { biomeScale } from './biome_scale.ts';

export type JobAction = 'harvest' | 'gather' | 'garden' | 'craft' | 'bake' | 'fish' | 'mine' | 'refine' | 'stargaze';

export type VisualStage = { minLevel: number; label: string; texture: string; scale: number };

/** PixelLab station art. Key -> file and ground anchor (fraction of height). `frames`: a strip that sways, `size` its frame. */
export type StationArt = { url: string; originY: number; frames?: number; size?: [number, number] };
export const PIXEL_STATION_ART: Record<string, StationArt> = Object.fromEntries([
  ...([['berry_basic', 0.86], ['berry_improved', 0.78], ['flower_basic', 0.84], ['flower_improved', 0.9], ['mill_basic', 0.93], ['mill_improved', 0.91], ['construction', 0.9],
    ['laundry', 0.8], ['toys', 0.8], ['kites', 0.84]] as const)
    .map(([k, oy]): [string, StationArt] => [`px_st_${k}`, { url: `assets/mochi_hollow/world/sprout_meadow/stations/${k}.png`, originY: oy }]),
  ...([['boats', 0.79], ['fans', 0.77], ['lanterns', 0.85], ['candles', 0.79], ['barrels', 0.74], ['balloon', 0.88], ['surfboards', 0.8], ['jewelry', 0.78], ['sails', 0.81],
    ['potions', 0.79], ['gems', 0.8], ['comets', 0.82]] as const).map(([k, oy]): [string, StationArt] => [`px_st_${k}`, { url: `assets/mochi_hollow/world/stations/${k}.png`, originY: oy }]),
  // crop patches: anchors for the basic, improved and grand look
  ...([['wheat', 0.78, 0.83, 0.83], ['sugar', 0.77, 0.8, 0.8], ['rice', 0.72, 0.83, 0.86], ['peach', 0.77, 0.83, 0.83], ['corn', 0.76, 0.79, 0.83], ['apple', 0.8, 0.87, 0.83],
    ['pineapple', 0.72, 0.79, 0.8], ['mango', 0.81, 0.82, 0.82], ['starberry', 0.67, 0.83, 0.84], ['moonmelon', 0.73, 0.85, 0.8]] as const)
    .flatMap(([c, ...oy]) => (['basic', 'improved', 'grand'] as const).map((look, i): [string, StationArt] =>
      [`px_st_${c}_${look}`, { url: `assets/mochi_hollow/world/stations/${c}_${look}.png`, originY: oy[i], frames: 7, size: [168, c === 'starberry' && look === 'grand' ? 176 : 168] }])),
]);

export type WorkstationDef = {
  id: string;
  name: string;
  action: JobAction;
  /** Biomes allowed to build this type ('*' = any). */
  biomes: string[] | '*';
  unlock: { biomeLevel: number };
  build: { cost: number; sec: number };
  maxLevel: number;
  /** Seconds of work per job. Jobs only happen during a Mochi's work time. */
  jobSec: number;
  /** Coins per job per unit of worker multiplier, at level 1. */
  baseIncome: number;
  /** Income multiplier per level. */
  incomeGrowth: number;
  /** Worker capacity by level (index = level-1; last value repeats). */
  workersByLevel: number[];
  upgrade: { costBase: number; costGrowth: number; secBase: number; secGrowth: number };
  /** Bonus multiplier for a Mochi whose specialty matches `action`. */
  specialtyBonus: number;
  /** Ingredient gathered here on top of the coins (data/kitchen.ts). */
  yields?: string;
  /** How Mochi move at this job, and the sparkle they make, when the usual hop does not suit it. */
  motion?: 'scrub' | 'hammer' | 'tug'; fx?: string;
  footprint: { w: number; h: number };
  entrance: [number, number];
  workerAnchors: [number, number][];
  interactionAnchors: [number, number][];
  /** Optional drop-off point for carried goods (visual only). */
  delivery?: [number, number];
  /** Visual milestones; between them use add-ons, lights and particles. */
  stages: VisualStage[];
  /** Homes (residences): no workers; each built level adds Mochi capacity to the biome. */
  /** Places at level 1, and per level after it. Above level `more` every level adds one place more than the level before (room for the big families of 1.9.2; early levels are unchanged). */
  housing?: { base: number; perLevel: number; more: number };
};

/** Proposed visual milestones (owner-tunable): Basic, Improved, Advanced, Premium, Master, Legendary. */
export const STAGE_MILESTONES = [
  { minLevel: 1, label: tr('Basic') }, { minLevel: 5, label: tr('Improved') }, { minLevel: 10, label: tr('Advanced') },
  { minLevel: 20, label: tr('Premium') }, { minLevel: 40, label: tr('Master') }, { minLevel: 50, label: tr('Legendary') },
] as const;

/** Until new art exists every stage reuses one prop (stand-in), growing slightly. */
const stagesFrom = (texture: string, scale: number): VisualStage[] =>
  STAGE_MILESTONES.map((m, i) => ({ ...m, texture, scale: scale * (1 + i * 0.04) }));

/** Drawn Basic + Improved looks, and for crop patches a grand one from Premium on; other milestones reuse the last look, a little bigger. */
const pixelStages = (basic: string, improved: string, grand?: string): VisualStage[] => {
  const last = grand ? 3 : 1;
  return STAGE_MILESTONES.map((m, i) => ({ ...m, texture: `px_st_${i === 0 ? basic : grand && i >= 3 ? grand : improved}`, scale: 1.5 + Math.max(0, i - last) * 0.06 }));
};
const patchStages = (crop: string) => pixelStages(`${crop}_basic`, `${crop}_improved`, `${crop}_grand`);

const ring: [number, number][] = [[-70, 30], [70, 30], [-40, 60], [40, 60], [0, 75], [-95, 55], [95, 55], [0, 95]];

// Upgrade costGrowth 1.9 (well 1.95): owner-approved 2026-12-18 (balance proposal E).
export const WORKSTATIONS: WorkstationDef[] = [
  {
    id: 'berry_patch', yields: 'berry', name: 'Berry Patch', action: 'harvest', biomes: '*', unlock: { biomeLevel: 1 },
    build: { cost: 0, sec: 0 }, maxLevel: 50, jobSec: 20, baseIncome: 3, incomeGrowth: 1.2,
    workersByLevel: [1, 1, 2, 2, 2, 3, 3, 3, 4], upgrade: { costBase: 50, costGrowth: 1.9, secBase: 20, secGrowth: 1.55 },
    specialtyBonus: 0.25, footprint: { w: 150, h: 60 }, entrance: [0, 40], workerAnchors: ring, interactionAnchors: [[0, 0]],
    stages: pixelStages('berry_basic', 'berry_improved'),
  },
  {
    id: 'flower_bed', yields: 'petal', name: 'Flower Bed', action: 'garden', biomes: '*', unlock: { biomeLevel: 3 },
    build: { cost: 300, sec: 75 }, maxLevel: 50, jobSec: 45, baseIncome: 12, incomeGrowth: 1.2,
    workersByLevel: [1, 1, 2, 2, 2, 3, 3, 3, 4], upgrade: { costBase: 300, costGrowth: 1.9, secBase: 75, secGrowth: 1.55 },
    specialtyBonus: 0.25, footprint: { w: 120, h: 50 }, entrance: [0, 40], workerAnchors: ring, interactionAnchors: [[0, 0]],
    stages: pixelStages('flower_basic', 'flower_improved'),
  },
  {
    id: 'seed_mill', name: 'Seed Mill', action: 'craft', biomes: '*', unlock: { biomeLevel: 7 },
    build: { cost: 4000, sec: 1000 }, maxLevel: 50, jobSec: 90, baseIncome: 60, incomeGrowth: 1.2,
    // slower but holds more workers: good home for many low-tier Mochi (teamwork)
    workersByLevel: [2, 2, 3, 3, 4, 4, 5, 5, 6], upgrade: { costBase: 4000, costGrowth: 1.9, secBase: 1000, secGrowth: 1.55 },
    specialtyBonus: 0.3, footprint: { w: 170, h: 70 }, entrance: [0, 50], workerAnchors: ring, interactionAnchors: [[0, 0]],
    delivery: [90, 20], stages: pixelStages('mill_basic', 'mill_improved'),
  },
  {
    id: 'honey_hive', yields: 'honey', name: 'Honey Hive', action: 'gather', biomes: '*', unlock: { biomeLevel: 5 },
    build: { cost: 1500, sec: 300 }, maxLevel: 50, jobSec: 60, baseIncome: 30, incomeGrowth: 1.2,
    workersByLevel: [1, 1, 2, 2, 2, 3, 3, 3, 4], upgrade: { costBase: 1500, costGrowth: 1.9, secBase: 300, secGrowth: 1.55 },
    specialtyBonus: 0.25, footprint: { w: 120, h: 50 }, entrance: [0, 40], workerAnchors: ring, interactionAnchors: [[0, 0]],
    stages: stagesFrom('mh_prop_honey_beehive', 0.6),
  },
  {
    id: 'orange_orchard', name: 'Orange Orchard', action: 'harvest', biomes: '*', unlock: { biomeLevel: 10 },
    build: { cost: 20000, sec: 4000 }, maxLevel: 50, jobSec: 120, baseIncome: 150, incomeGrowth: 1.2,
    workersByLevel: [1, 2, 2, 3, 3, 3, 4, 4, 5], upgrade: { costBase: 20000, costGrowth: 1.9, secBase: 4000, secGrowth: 1.55 },
    specialtyBonus: 0.25, footprint: { w: 150, h: 60 }, entrance: [0, 40], workerAnchors: ring, interactionAnchors: [[0, 0]],
    stages: stagesFrom('mh_prop_orange_tree', 0.62),
  },
  {
    // Residence: raises the biome's population cap (D9). Coin sink that grows with the biome.
    id: 'cozy_cottage', name: 'Cozy Cottage', action: 'craft', biomes: '*', unlock: { biomeLevel: 2 },
    build: { cost: 250, sec: 30 }, maxLevel: 30, jobSec: 1, baseIncome: 0, incomeGrowth: 1,
    workersByLevel: [0], upgrade: { costBase: 250, costGrowth: 1.55, secBase: 30, secGrowth: 1.45 },
    specialtyBonus: 0, footprint: { w: 130, h: 60 }, entrance: [0, 40], workerAnchors: ring, interactionAnchors: [[0, 0]],
    housing: { base: 4, perLevel: 4, more: 10 },
    stages: STAGE_MILESTONES.map((m, i) => ({ ...m, texture: i === 0 ? 'mh_prop_leaf_cottage' : 'mh_b2_prop_mushroom_cottage', scale: 0.62 + Math.max(0, i - 1) * 0.03 })),
  },
  {
    id: 'mushroom_grove', name: 'Mushroom Grove', action: 'gather', biomes: '*', unlock: { biomeLevel: 12 },
    build: { cost: 60000, sec: 15000 }, maxLevel: 50, jobSec: 180, baseIncome: 400, incomeGrowth: 1.2,
    workersByLevel: [1, 1, 2, 2, 2, 3, 3, 3, 4], upgrade: { costBase: 60000, costGrowth: 1.9, secBase: 15000, secGrowth: 1.55 },
    specialtyBonus: 0.25, footprint: { w: 150, h: 60 }, entrance: [0, 40], workerAnchors: ring, interactionAnchors: [[0, 0]],
    stages: stagesFrom('mh_prop_glow_mushroom_cluster', 0.6),
  },
  {
    id: 'wishing_well', name: 'Wishing Well', action: 'stargaze', biomes: '*', unlock: { biomeLevel: 17 },
    // few seats, very high pay: where rare Mochi shine
    build: { cost: 900000, sec: 40000 }, maxLevel: 50, jobSec: 360, baseIncome: 3000, incomeGrowth: 1.22,
    workersByLevel: [1, 1, 1, 2, 2, 2, 3], upgrade: { costBase: 900000, costGrowth: 1.95, secBase: 40000, secGrowth: 1.5 },
    specialtyBonus: 0.35, footprint: { w: 130, h: 70 }, entrance: [0, 50], workerAnchors: ring, interactionAnchors: [[0, 0]],
    stages: stagesFrom('mh_b2_prop_wishing_well', 0.55),
  },
  // Food cart update (2026-12-19). Costs and pay are provisional; they sit between the stations around them.
  {
    id: 'wheat_field', yields: 'wheat', name: 'Wheat Field', action: 'harvest', biomes: ['sprout_meadow'], unlock: { biomeLevel: 4 },
    build: { cost: 900, sec: 150 }, maxLevel: 50, jobSec: 45, baseIncome: 18, incomeGrowth: 1.2,
    workersByLevel: [1, 1, 2, 2, 2, 3, 3, 3, 4], upgrade: { costBase: 900, costGrowth: 1.9, secBase: 150, secGrowth: 1.55 },
    specialtyBonus: 0.25, footprint: { w: 150, h: 60 }, entrance: [0, 40], workerAnchors: ring, interactionAnchors: [[0, 0]],
    stages: patchStages('wheat'),
  },
  {
    id: 'sugar_patch', yields: 'sugar', name: 'Sugar Patch', action: 'garden', biomes: ['sprout_meadow'], unlock: { biomeLevel: 6 },
    build: { cost: 2500, sec: 500 }, maxLevel: 50, jobSec: 70, baseIncome: 40, incomeGrowth: 1.2,
    workersByLevel: [1, 1, 2, 2, 2, 3, 3, 3, 4], upgrade: { costBase: 2500, costGrowth: 1.9, secBase: 500, secGrowth: 1.55 },
    specialtyBonus: 0.25, footprint: { w: 150, h: 60 }, entrance: [0, 40], workerAnchors: ring, interactionAnchors: [[0, 0]],
    stages: patchStages('sugar'),
  },
  {
    id: 'bubble_laundry', name: 'Bubble Laundry', action: 'refine', motion: 'scrub', fx: 'mh_fx_bubble', biomes: ['sprout_meadow'], unlock: { biomeLevel: 9 },
    build: { cost: 12000, sec: 2500 }, maxLevel: 50, jobSec: 100, baseIncome: 95, incomeGrowth: 1.2,
    workersByLevel: [2, 2, 3, 3, 4, 4, 5, 5, 6], upgrade: { costBase: 12000, costGrowth: 1.9, secBase: 2500, secGrowth: 1.55 },
    specialtyBonus: 0.3, footprint: { w: 150, h: 60 }, entrance: [0, 40], workerAnchors: ring, interactionAnchors: [[0, 0]],
    stages: pixelStages('laundry', 'laundry'),
  },
  {
    id: 'toy_workshop', name: 'Toy Workshop', action: 'craft', motion: 'hammer', biomes: ['sprout_meadow'], unlock: { biomeLevel: 13 },
    build: { cost: 150000, sec: 20000 }, maxLevel: 50, jobSec: 200, baseIncome: 620, incomeGrowth: 1.2,
    workersByLevel: [1, 2, 2, 3, 3, 3, 4, 4, 5], upgrade: { costBase: 150000, costGrowth: 1.9, secBase: 20000, secGrowth: 1.55 },
    specialtyBonus: 0.25, footprint: { w: 150, h: 60 }, entrance: [0, 40], workerAnchors: ring, interactionAnchors: [[0, 0]],
    stages: pixelStages('toys', 'toys'),
  },
  {
    id: 'kite_stand', name: 'Kite Stand', action: 'stargaze', motion: 'tug', biomes: ['sprout_meadow'], unlock: { biomeLevel: 15 },
    build: { cost: 400000, sec: 30000 }, maxLevel: 50, jobSec: 280, baseIncome: 1500, incomeGrowth: 1.2,
    workersByLevel: [1, 1, 2, 2, 2, 3, 3, 3, 4], upgrade: { costBase: 400000, costGrowth: 1.9, secBase: 30000, secGrowth: 1.55 },
    specialtyBonus: 0.35, footprint: { w: 150, h: 60 }, entrance: [0, 40], workerAnchors: ring, interactionAnchors: [[0, 0]],
    stages: pixelStages('kites', 'kites'),
  },
];

// ------------------------------------------------------------------ later biomes (Phase 5)
/** Station roles, from the free starter to the few-seat showpiece. Numbers are before biome scale. */
const ROLES = {
  starter: { unlock: 1, cost: 0, sec: 0, up: 50, upSec: 20, jobSec: 20, pay: 3 },
  early: { unlock: 2, cost: 300, sec: 75, up: 300, upSec: 75, jobSec: 45, pay: 12 },
  middle: { unlock: 5, cost: 4000, sec: 1000, up: 4000, upSec: 1000, jobSec: 90, pay: 60 },
  strong: { unlock: 10, cost: 20000, sec: 4000, up: 20000, upSec: 4000, jobSec: 120, pay: 150 },
  grand: { unlock: 12, cost: 60000, sec: 15000, up: 60000, upSec: 15000, jobSec: 180, pay: 400 },
  star: { unlock: 17, cost: 900000, sec: 40000, up: 900000, upSec: 40000, jobSec: 360, pay: 3000 },
} as const;
/** Crew styles make stations differ: many hands for less each, balanced, or few experts who love their job. */
const STYLES = {
  crowd: { pay: 0.8, job: 0.7, seats: [2, 2, 3, 3, 4, 4, 5, 5, 6], specialty: 0.15 },
  steady: { pay: 1, job: 1, seats: [1, 2, 2, 3, 3, 3, 4, 4, 5], specialty: 0.25 },
  expert: { pay: 1.3, job: 1.6, seats: [1, 1, 1, 2, 2, 2, 3], specialty: 0.5 },
} as const;

type Row = [id: string, name: string, role: keyof typeof ROLES, style: keyof typeof STYLES, action: JobAction, prop: string, scale: number];
const biomeStations = (biome: string, rows: Row[], home: [string, string]): WorkstationDef[] => {
  const k = biomeScale(biome);
  return [...rows.map(([id, name, role, style, action, prop, scale]): WorkstationDef => {
    const r = ROLES[role], t = STYLES[style], jobSec = Math.round(r.jobSec * t.job);
    return {
      id, name, action, biomes: [biome], unlock: { biomeLevel: r.unlock }, build: { cost: r.cost * k, sec: r.sec }, maxLevel: 50,
      jobSec, baseIncome: r.pay / r.jobSec * jobSec * t.pay * k, incomeGrowth: role === 'star' ? 1.22 : 1.2,
      workersByLevel: [...t.seats],
      upgrade: { costBase: r.up * k, costGrowth: role === 'star' ? 1.95 : 1.9, secBase: r.upSec, secGrowth: role === 'star' ? 1.5 : 1.55 },
      specialtyBonus: t.specialty, footprint: { w: 140, h: 60 }, entrance: [0, 40], workerAnchors: ring, interactionAnchors: [[0, 0]],
      stages: stagesFrom(prop, scale),
    };
  }), { ...workstationDef('cozy_cottage'), id: home[0], name: home[1], biomes: [biome],
    build: { cost: 250 * k, sec: 30 }, upgrade: { costBase: 250 * k, costGrowth: 1.55, secBase: 30, secGrowth: 1.45 } }];
};

/** Food cart stations of a later biome: Sprout Meadow's two crop patches and three jobs with their own look, name and biome scale. */
type Job = [id: string, name: string, art: string, action: JobAction, fx?: string];
const cartStations = (biome: string, patches: [Job, Job], jobs: [Job, Job, Job]): WorkstationDef[] => {
  const k = biomeScale(biome), like = (model: string, [id, name, art, action, fx]: Job, crop: boolean): WorkstationDef => {
    const d = workstationDef(model);
    return { ...d, id, name, action, fx, yields: crop ? art : undefined, biomes: [biome], build: { ...d.build, cost: d.build.cost * k }, baseIncome: d.baseIncome * k,
      upgrade: { ...d.upgrade, costBase: d.upgrade.costBase * k }, stages: crop ? patchStages(art) : pixelStages(art, art) };
  };
  return [like('wheat_field', patches[0], true), like('sugar_patch', patches[1], true),
    like('bubble_laundry', jobs[0], false), like('toy_workshop', jobs[1], false), like('kite_stand', jobs[2], false)];
};

export function workstationDef(id: string): WorkstationDef {
  const d = WORKSTATIONS.find(w => w.id === id);
  if (!d) throw new Error(`Unknown workstation type ${id}`);
  return d;
}

WORKSTATIONS.push(
  ...biomeStations('petal_creek', [
    ['lily_pond', 'Lily Pond', 'starter', 'steady', 'harvest', 'mh_prop_lily_pad_cluster', 0.6],
    ['reed_weavers', 'Reed Weavers', 'early', 'crowd', 'craft', 'mh_prop_cattail_reeds', 0.6],
    ['lotus_garden', 'Lotus Garden', 'middle', 'expert', 'garden', 'mh_b2_prop_lotus_basin', 0.6],
    ['bridge_fishery', 'Bridge Fishery', 'strong', 'crowd', 'fish', 'mh_prop_wooden_bridge', 0.68],
    ['petal_perfumery', 'Petal Perfumery', 'grand', 'steady', 'refine', 'mh_prop_petal_gazebo', 0.68],
    ['rainbow_fountain', 'Rainbow Fountain', 'star', 'expert', 'stargaze', 'mh_prop_water_fountain', 0.6],
  ], ['willow_cottage', 'Willow Cottage']),
  ...biomeStations('honey_orchard', [
    ['sunflower_row', 'Sunflower Row', 'starter', 'crowd', 'harvest', 'mh_prop_sunflower_cluster', 0.6],
    ['honeycomb_hives', 'Honeycomb Hives', 'early', 'steady', 'gather', 'mh_prop_honey_beehive', 0.6],
    ['jam_kitchen', 'Jam Kitchen', 'middle', 'steady', 'bake', 'mh_b2_prop_berry_treat_jar', 0.58],
    ['hay_barn', 'Hay Barn', 'strong', 'crowd', 'craft', 'mh_b2_prop_ribbon_hay_bale', 0.62],
    ['pumpkin_field', 'Pumpkin Field', 'grand', 'expert', 'garden', 'mh_prop_pumpkin_patch', 0.62],
    ['golden_windmill', 'Golden Windmill', 'star', 'steady', 'refine', 'mh_b2_prop_pastel_windmill', 0.7],
  ], ['orchard_cottage', 'Orchard Cottage']),
  ...biomeStations('tide_lagoon', [
    ['shell_beach', 'Shell Beach', 'starter', 'crowd', 'gather', 'mh_prop_coral_shell_cluster', 0.6],
    ['tide_pool', 'Tide Pool', 'early', 'expert', 'fish', 'mh_b2_prop_cat_fountain', 0.56],
    ['palm_grove', 'Palm Grove', 'middle', 'crowd', 'harvest', 'mh_prop_coastal_palm', 0.66],
    ['treasure_dig', 'Treasure Dig', 'strong', 'expert', 'mine', 'mh_prop_treasure_chest', 0.56],
    ['pearl_nursery', 'Pearl Nursery', 'grand', 'steady', 'refine', 'mh_prop_tide_cradle_empty', 0.58],
    ['lantern_reef', 'Lantern Reef', 'star', 'crowd', 'craft', 'mh_b2_prop_firefly_lantern', 0.6],
  ], ['tide_cottage', 'Tide Cottage']),
  ...biomeStations('starlight_grotto', [
    ['glowcap_tree', 'Glowcap Tree', 'starter', 'steady', 'harvest', 'mh_prop_glow_mushroom_tree', 0.66],
    ['crystal_vein', 'Crystal Vein', 'early', 'crowd', 'mine', 'mh_prop_amethyst_crystals', 0.6],
    ['mushroom_workshop', 'Mushroom Workshop', 'middle', 'steady', 'craft', 'mh_b2_prop_mushroom_stool', 0.56],
    ['moonstone_quarry', 'Moonstone Quarry', 'strong', 'expert', 'refine', 'mh_b2_prop_moonstone_pillar', 0.6],
    ['moonbeam_swing', 'Moonbeam Swing', 'grand', 'crowd', 'gather', 'mh_b2_prop_moon_swing', 0.66],
    ['star_observatory', 'Star Observatory', 'star', 'expert', 'stargaze', 'mh_prop_star_telescope', 0.62],
  ], ['grotto_cottage', 'Grotto Cottage']),
  // food cart update, biomes 2-5
  ...cartStations('petal_creek', [['rice_paddy', 'Rice Paddy', 'rice', 'harvest'], ['peach_trees', 'Peach Trees', 'peach', 'garden']],
    [['fan_painters', 'Fan Painters', 'fans', 'craft'], ['paper_boat_dock', 'Paper Boat Dock', 'boats', 'craft'], ['lantern_float', 'Lantern Float', 'lanterns', 'stargaze']]),
  ...cartStations('honey_orchard', [['corn_field', 'Corn Field', 'corn', 'harvest'], ['apple_trees', 'Apple Trees', 'apple', 'garden']],
    [['candle_makers', 'Candle Makers', 'candles', 'refine'], ['barrel_makers', 'Barrel Makers', 'barrels', 'craft'], ['balloon_rides', 'Balloon Rides', 'balloon', 'stargaze']]),
  ...cartStations('tide_lagoon', [['pineapple_patch', 'Pineapple Patch', 'pineapple', 'harvest'], ['mango_trees', 'Mango Trees', 'mango', 'garden']],
    [['surfboard_shack', 'Surfboard Shack', 'surfboards', 'refine'], ['shell_jewelers', 'Shell Jewelers', 'jewelry', 'craft'], ['sail_loft', 'Sail Loft', 'sails', 'craft']]),
  ...cartStations('starlight_grotto', [['starberry_bushes', 'Starberry Bushes', 'starberry', 'harvest'], ['moonmelon_vines', 'Moonmelon Vines', 'moonmelon', 'garden']],
    [['potion_stand', 'Potion Stand', 'potions', 'refine', 'mh_fx_bubble'], ['gem_cutters', 'Gem Cutters', 'gems', 'mine'], ['comet_catchers', 'Comet Catchers', 'comets', 'stargaze']]),
);
// what the first stations of the later biomes give the food cart
for (const [id, item] of Object.entries({ lily_pond: 'lily', reed_weavers: 'reed_sugar', lotus_garden: 'lotus', sunflower_row: 'sunflower_seeds', honeycomb_hives: 'honeycomb', jam_kitchen: 'fruit_syrup',
  shell_beach: 'sea_salt', tide_pool: 'seaweed', palm_grove: 'coconut', glowcap_tree: 'glowcap', crystal_vein: 'crystal_sugar', mushroom_workshop: 'moon_flour' })) workstationDef(id).yields = item;
