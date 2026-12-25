// The two sizes of a biome (owner, 2026-12-21): the small town every player begins with, and the large one: everything spread out, room everywhere, a concert area of its own
// in every biome and two card displays. data/places.ts puts both together. The layouts in biomes.ts, machines.ts, kitchen.ts and eggShop.ts are those of the small town, from 0 to 1.
// In the middle land of a large town a clearing for the concert is opened at `split`: what stands left of it moves left, what stands right of it moves right. Other lands are only spread out.
export type Spot = { u: number; v: number };
/** Size of the maps. */
export const SMALL = { w: 2160, h: 3840 }, LARGE = { w: 5400, h: 3840 };
/** The part of the map that u and v run over (world/layout.ts, worldPoint). */
export const FIELD = { w: LARGE.w - 660, h: LARGE.h - 800 }, SMALL_FIELD = { w: SMALL.w - 660, h: SMALL.h - 800 };
/** Middle land, as in biomes.ts. */
const MID = [0.24, 0.64], GAP = 1130 / FIELD.w;
/** Where the clearing opens. Another place in every biome, so no two concert areas are alike. */
const SPLIT: Record<string, number> = { sprout_meadow: 0.78, petal_creek: 0.235, honey_orchard: 0.57, tide_lagoon: 0.42, starlight_grotto: 1 };
export function spread<T extends Spot>(biome: string, p: T): T {
  const at = SPLIT[biome]; if (at === undefined || p.v < MID[0] || p.v > MID[1]) return p;
  return { ...p, u: p.u * (1 - GAP) + (p.u > at ? GAP : 0) };
}
/** Free ground for the stage and the Mochi in front of it: its middle, and its size on the map. */
export const CONCERT = { w: 1000, h: 620, at: (biome: string): Spot => ({ u: (SPLIT[biome] ?? 0.78) * (1 - GAP) + GAP / 2, v: 0.442 }) };

/** Card displays: two in every biome, each can be built from this biome level on (owner). Eight cards each (owner, 2026-12-21). PROVISIONAL: building is free. */
export const DISPLAY = {
  level: 25, slots: 8,
  // already on the wide map: clear of the roads, far from each other (tests/layout.test.ts and tests/venues.test.ts look after both)
  at: {
    sprout_meadow: [{ u: 0.156, v: 0.313 }, { u: 0.553, v: 0.549 }], petal_creek: [{ u: 0.148, v: 0.313 }, { u: 0.692, v: 0.319 }], honey_orchard: [{ u: 0.152, v: 0.477 }, { u: 0.848, v: 0.319 }],
    tide_lagoon: [{ u: 0.152, v: 0.313 }, { u: 0.848, v: 0.313 }], starlight_grotto: [{ u: 0.152, v: 0.477 }, { u: 0.608, v: 0.326 }],
  } as Record<string, [Spot, Spot]>,
};
/** The sign about the larger town, top left in every small one. */
export const SIGN: Record<string, Spot> = { sprout_meadow: { u: 0.21, v: 0.2105 }, petal_creek: { u: 0.21, v: 0.2385 }, honey_orchard: { u: 0.2233, v: 0.2418 }, tide_lagoon: { u: 0.21, v: 0.2385 }, starlight_grotto: { u: 0.2233, v: 0.2286 } };
