// Where things stand on the map, without the engine, so tests/layout.test.ts can check every biome for overlaps.
import { biomeDef } from '../data/biomes.ts';
import { MACHINE_KINDS, machineSpot } from '../data/machines.ts';
import { concertPoints, DISPLAY, FIELD } from '../data/venues.ts';
import { CART } from '../data/kitchen.ts';
import { EGG_SHOP } from '../data/eggShop.ts';

export type Box = { x0: number; y0: number; x1: number; y1: number };
export const boxesTouch = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

/** Stand-in add-ons that make a station look better between milestones are drawn at this size too. */
export const WORLD_SCALE = 1.25;
/** Painted props stand on this part of their picture. */
export const PROP_OY = 232 / 256;

/** Map position of a layout point (u, v). */
export function worldPoint(size: { w: number; h: number }, u: number, v: number): { x: number; y: number } {
  return { x: 330 + u * (size.w - 660), y: 470 + v * (size.h - 800) };
}

/** Small props in front of a station: [from level, picture, x, y, scale]. */
export const EXTRAS: [number, string, number, number, number][] = [
  [2, 'mh_prop_daisy_cluster', -78, 18, 0.3], [3, 'mh_prop_garden_lantern', 82, 10, 0.34], [10, 'mh_b2_prop_supply_crate', -88, 28, 0.3],
  [15, 'mh_b2_prop_firefly_lantern', 104, 34, 0.32], [30, 'mh_prop_tulip_cluster', 64, 24, 0.3],
];

// ------------------------------------------------------------------ warming eggs
export const EGG_SCALE = 0.6;
/** Feet of each warming egg, from the incubator. Up to three stand in one row; more make two rows, so they fit between the stations. Back row first. */
export function eggSpots(n: number): { x: number; y: number }[] {
  const back = n <= 3 ? n : Math.ceil(n / 2);
  return Array.from({ length: n }, (_, i) => {
    const front = i >= back, row = front ? n - back : back, k = front ? i - back : i;
    return { x: (k - (row - 1) / 2) * 56, y: front ? 94 : 28 };
  });
}
/** Ground kept free for the eggs at any hatchery level, from the incubator, with room to rock. */
export const EGG_ZONE: Box = { x0: -90, y0: -36, x1: 90, y1: 104 };
/** Mochi stay out of here: one standing just below would hide the front row. */
export const EGG_NO_WALK: Box = { x0: -110, y0: 10, x1: 110, y1: 195 };
/** Builders of the hatchery stand beside it, off the eggs. */
export const HATCHERY_SEATS: [number, number][] = [[-120, -30], [120, -30], [-100, -80]];

// ------------------------------------------------------------------ progress bars
/** Above every building, Mochi, cloud and the night, so nothing on the map can hide a progress bar. */
export const STATUS_DEPTH = 1.6e6;
/** Height of the bar above the ground point. */
export const STATUS_Y = { station: -170 * WORLD_SCALE, hatchery: -205, cart: -190 } as const;
/** Room a bar and its words take, around the bar's top middle. */
export const STATUS_BOX: Box = { x0: -100, y0: -40, x1: 100, y1: 18 };

/** The emptiest place for the Christmas tree on the land every player has from the start. */
const trees = new Map<string, { u: number; v: number }>();
export function festSpot(biome: string): { u: number; v: number } {
  const hit = trees.get(biome); if (hit) return hit;
  const d = biomeDef(biome), land = d.territories[0], [u0, v0, u1, v1] = land.region, busy = [...concertPoints(biome), ...(DISPLAY.at[biome] ?? []), d.hatchery, ...MACHINE_KINDS.map(k => machineSpot(biome, k)), CART.at[biome], EGG_SHOP.at[biome], ...d.territories.flatMap(t => [...t.plots, ...t.spots])].filter(Boolean);
  let best = { u: d.hatchery.u, v: d.hatchery.v }, far = -1;
  for (let i = 0; i <= 96; i++) for (let j = 0; j <= 24; j++) {
    const u = u0 + (u1 - u0) * (0.07 + 0.86 * i / 96), v = v0 + (v1 - v0) * (0.14 + 0.74 * j / 24), gap = Math.min(...busy.map(p => {   // the tree is tall: names under things behind it must stay readable
      const dx = (p.u - u) * FIELD.w, dy = (p.v - v) * FIELD.h; return Math.hypot(dx * 1.15, Math.max(0, dy > 0 ? dy - 150 : -dy - 230));
    }));
    if (gap > far) { far = gap; best = { u, v }; }
  }
  trees.set(biome, best); return best;
}

/** The northern hot spring of Starlight Grotto stands a little lower than planned, off the name of the quarry. */
export const spotDrop = (biome: string, v: number): number => biome === 'starlight_grotto' && v < 0.2 ? 12 : 0;
