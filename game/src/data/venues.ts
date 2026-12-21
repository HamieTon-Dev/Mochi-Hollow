// The wide biomes (owner, 2026-12-21, "D"): everything spread out, room everywhere, a concert area of its own in every biome and two card displays.
// The layouts in biomes.ts, machines.ts, kitchen.ts and eggShop.ts are written as before, from 0 to 1. In the middle land a clearing for the concert is
// opened at `split`: what stands left of it moves left, what stands right of it moves right. Other lands are only spread out.
export type Spot = { u: number; v: number };
/** Size of every biome map. It was 2160 wide until 1.9.3. */
export const MAP = { w: 5400, h: 3840 };
/** The part of the map that u and v run over (world/layout.ts, worldPoint). */
export const FIELD = { w: MAP.w - 660, h: MAP.h - 800 };
/** Middle land, as in biomes.ts. */
const MID = [0.24, 0.64], GAP = 1130 / FIELD.w;
/** Where the clearing opens. Another place in every biome, so no two concert areas are alike. */
const SPLIT: Record<string, number> = { sprout_meadow: 0.78, petal_creek: 0.235, honey_orchard: 0.57, tide_lagoon: 0.42, starlight_grotto: 1 };
export function spread<T extends Spot>(biome: string, p: T): T {
  const at = SPLIT[biome]; if (at === undefined || p.v < MID[0] || p.v > MID[1]) return p;
  return { ...p, u: p.u * (1 - GAP) + (p.u > at ? GAP : 0) };
}
/** The same for a list of one place per biome. */
export const spreadAll = (at: Record<string, Spot>): Record<string, Spot> => Object.fromEntries(Object.entries(at).map(([b, p]) => [b, spread(b, p)]));
/** Free ground for the stage and the Mochi in front of it: its middle, and its size on the map. */
export const CONCERT = { w: 1000, h: 620, at: (biome: string): Spot => ({ u: (SPLIT[biome] ?? 0.78) * (1 - GAP) + GAP / 2, v: 0.442 }) };
/** Points all over the concert area, for everything that looks for an empty place. */
export const concertPoints = (biome: string): Spot[] => { const c = CONCERT.at(biome); return [-0.5, -0.25, 0, 0.25, 0.5].flatMap(x => [-0.5, 0, 0.5].map(y => ({ u: c.u + x * CONCERT.w / FIELD.w, v: c.v + y * CONCERT.h / FIELD.h }))); };

/** Card displays: two in every biome, each can be built from this biome level on (owner). PROVISIONAL: three cards each, building is free. */
export const DISPLAY = {
  level: 25, slots: 3,
  // already on the wide map: clear of the roads, far from each other (tests/layout.test.ts and tests/venues.test.ts look after both)
  at: {
    sprout_meadow: [{ u: 0.156, v: 0.313 }, { u: 0.553, v: 0.549 }], petal_creek: [{ u: 0.148, v: 0.313 }, { u: 0.692, v: 0.319 }], honey_orchard: [{ u: 0.152, v: 0.477 }, { u: 0.848, v: 0.319 }],
    tide_lagoon: [{ u: 0.152, v: 0.313 }, { u: 0.848, v: 0.313 }], starlight_grotto: [{ u: 0.152, v: 0.477 }, { u: 0.608, v: 0.326 }],
  } as Record<string, [Spot, Spot]>,
};
