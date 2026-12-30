// Fractal Meadow: the hidden town (docs/FRACTAL_MEADOW.md). Nothing in the game may hint at it before the player finds its egg.
// The pictures and the places come from work/fractal/bake.py. Places are map pixels from the planet's middle.
import species from './fractal_species.json' with { type: 'json' };

export const FRACTAL = {
  id: 'fractal_meadow', name: 'Fractal Meadow',
  /** The egg floats in this town from this level on (owner, 2026-12-26). */
  egg: { biome: 'starlight_grotto', level: 25,
    /** The middle of the floating egg, from the hatchery, in the small and in the larger town: free of everything there (tests/fractal.test.ts). */
    at: { small: { x: 240, y: 20 }, large: { x: 240, y: 330 } } },
  /** What it costs to open: so many hours of the player's own earnings, asked once when the egg is first touched, and never less than `least`. */
  hours: 48, least: 1e18,
  radius: 2000,
} as const;
export const FRACTAL_DIR = 'assets/mochi_hollow/world/fractal/';
export const fracKey = (id: string): string => `frac_${id}`;
export const TREES: readonly (readonly [number, number])[] = [[-1243, -1283], [466, -254], [1525, -259], [-366, -430], [-329, 1604], [-828, 1063], [-1536, 606], [805, 1146], [-374, -1655], [1208, -1361], [417, -1655]];
/** x, y, which of the four plants. */
export const PLANTS: readonly (readonly [number, number, number])[] = [[-1724, -429, 3], [-437, -167, 0], [1114, -55, 3], [-559, -363, 3], [-139, -1156, 0], [961, -284, 2], [523, -394, 3], [1484, 216, 0], [617, 724, 1], [-1738, 470, 1], [1543, -573, 1], [-1307, 86, 0], [-912, -965, 3], [900, 1587, 2], [-252, -1622, 0], [-1112, 1185, 3], [-113, 1145, 1], [1075, 987, 1], [-208, 1776, 3], [1196, 1257, 3], [-1519, 154, 0], [438, 585, 3], [-759, 427, 3], [16, 242, 2], [-1145, -1335, 2], [403, 1413, 2], [-855, -198, 1], [-568, 1510, 0], [1080, -1324, 3], [-277, 344, 2], [-241, -551, 3], [326, 1702, 3], [-973, 782, 1], [1184, -349, 2]];
/** Where Mochi will rest, sleep and play: picture, x, y, width. */
export const RESTS: readonly { art: 'pool' | 'nest' | 'star'; x: number; y: number; w: number }[] = [
  { art: 'pool', x: 810, y: -1403, w: 260 },
  { art: 'pool', x: -820, y: 1420, w: 260 },
  { art: 'nest', x: 820, y: 1420, w: 210 },
  { art: 'nest', x: -820, y: -1420, w: 210 },
  { art: 'star', x: -1640, y: 0, w: 200 },
  { art: 'star', x: 1640, y: 0, w: 200 },
];
/** Where the hatchery, the machines and the homes will stand. Until they are built only a soft light lies there. */
export const PLACES: readonly { id: string; x: number; y: number; w: number }[] = [
  { id: 'hatchery', x: 0, y: 40, w: 330 },
  { id: 'egg_merchant', x: -520, y: 250, w: 270 },
  { id: 'food_cart', x: 520, y: 250, w: 300 },
  { id: 'mochi_arcade', x: 0, y: 640, w: 330 },
  { id: 'decoration_hut', x: 0, y: -560, w: 270 },
  { id: 'prism_harvester', x: 443, y: -996, w: 290 },
  { id: 'gravity_loom', x: 1060, y: -540, w: 290 },
  { id: 'comet_engine', x: 1015, y: 473, w: 290 },
  { id: 'echo_fountain', x: 414, y: 1137, w: 290 },
  { id: 'quantum_mill', x: -456, y: 979, w: 290 },
  { id: 'crystal_reactor', x: -1094, y: 442, w: 290 },
  { id: 'orbit_swing', x: -1048, y: -423, w: 290 },
  { id: 'memory_cube', x: -469, y: -1105, w: 290 },
  { id: 'home', x: 56, y: -1599, w: 270 },
  { id: 'home', x: 1375, y: -893, w: 270 },
  { id: 'home', x: 1318, y: 889, w: 270 },
  { id: 'home', x: 57, y: 1619, w: 270 },
  { id: 'home', x: -1368, y: 923, w: 270 },
  { id: 'home', x: -1342, y: -871, w: 270 },
];

// ---- eggs, hatchery and Mochi (part 2)
/** The five rarities. price: the first egg in coins; it grows by 1/50 with every Mochi found. hours: in the best hatchery, twice as long in a new one (owner: "Quick", 2026-12-26). opens: hatchery level. */
export const FRACTAL_RARITIES = [
  { name: 'Echo', color: '#8affd6', price: 1e19, hours: 4, opens: 1 },
  { name: 'Prism', color: '#a79bff', price: 3e20, hours: 7, opens: 4 },
  { name: 'Kaleido', color: '#ffc36b', price: 8e21, hours: 11, opens: 8 },
  { name: 'Infinite', color: '#ff8ad8', price: 2e23, hours: 18, opens: 12 },
  { name: 'Paradox', color: '#ffe27a', price: 5e24, hours: 30, opens: 16 },
] as const;
export const FRACTAL_HATCHERY = { max: 20, slots: [2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6], cost: 1e20, growth: 1.75, priceStep: 50, /** Upgrading: hours of the first, growth, longest. */ time: { first: 2.6, growth: 1.3, most: 72 } } as const;
/** The holiday eggs, in the order of the rarities they count as. They are sold during the Winter Mochi Fest, for a normal egg's price times WINTER.egg.price as in the towns, and hold only their own eight Mochi. */
export const FRACTAL_HOLIDAY = [
  { name: 'Frost', color: '#9fe0ff' }, { name: 'Candy', color: '#ff9aa8' }, { name: 'Evergreen', color: '#7fe0a8' }, { name: 'Aurora', color: '#9fd8ff' }, { name: 'Everwinter', color: '#ffe08a' },
] as const;

// ---- machines (part 3). The numbers are the owner's approved ones: tools/fractal_sim.ts, "Quick"
/** From the first to the best, and the light of each. Every machine opens when the one before it is level `opens`. */
export const FRACTAL_MACHINES = [
  { id: 'prism_harvester', name: 'Prism Harvester', light: 0xa8ece0 }, { id: 'gravity_loom', name: 'Gravity Loom', light: 0xb4d8f8 },
  { id: 'comet_engine', name: 'Comet Engine', light: 0xffd9b0 }, { id: 'echo_fountain', name: 'Echo Fountain', light: 0xa6e2ee },
  { id: 'quantum_mill', name: 'Quantum Mill', light: 0xeec6de }, { id: 'crystal_reactor', name: 'Crystal Reactor', light: 0xa8ece0 },
  { id: 'orbit_swing', name: 'Orbit Swing', light: 0xb4d8f8 }, { id: 'memory_cube', name: 'Memory Cube', light: 0xffd9b0 },
] as const;
export const FRACTAL_WORK = { opens: 3, max: 50, /** Coins: building the first, times this for each next machine, times this for each level. */ build: 5e19, buildStep: 6, up: 1.7,
  /** Coins an hour of one Echo Mochi at the first machine; each next machine and each level multiply it. */ yield: 6e18, yieldStep: 3, grow: 1.2, /** How much more the rarer ones do. */ rarity: [1, 3, 9, 27, 81],
  /** Mochi at work by level. */ workers: [1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 5], /** Hours: first, growth, longest. */ time: { first: 2, growth: 1.28, most: 72 } } as const;
/** body: the drawn Mochi whose shape it has, from `town`. The list is made by work/fractal/roster.py; ids are saved, so only ever add. */
export type FractalSpecies = { id: string; name: string; tier: number; town: string; body: string; feet: number; height: number; left: boolean; /** From a holiday egg. */ winter?: true };
export const FRACTAL_SPECIES = species as FractalSpecies[];
export const fractalSpecies = (id: string): FractalSpecies | undefined => BY_ID.get(id);
const BY_ID = new Map(FRACTAL_SPECIES.map(x => [x.id, x]));
