// Where everything stands in a biome. Every biome begins as a small town and can grow into a large one (owner, 2026-12-21; game/town.ts): the same buildings, spread out,
// with a concert area and two card displays. Always ask here, never the raw positions in biomes.ts, machines.ts, kitchen.ts and eggShop.ts.
import { type BiomeDef, biomeDef } from './biomes.ts';
import { EGG_SHOP } from './eggShop.ts';
import { CART } from './kitchen.ts';
import { ARCADE, MACHINE_KINDS, type MachineKind, MACHINES } from './machines.ts';
import { CONCERT, DISPLAY, FIELD, LARGE, SIGN, SMALL, SMALL_FIELD, type Spot, spread } from './venues.ts';

export type Places = { wide: boolean; size: { w: number; h: number }; field: { w: number; h: number }; def: BiomeDef; /** Where the machines stood before the arcade: only for the decoration spots and the Winter tree. */ machine: Record<MachineKind, Spot>; arcade: Spot; cart: Spot | undefined; shop: Spot;
  /** Large town only. */ displays: Spot[]; concert: Spot | null; /** Small town only: the sign that tells about the larger one. */ sign: Spot | null };
const memory = new Map<string, Places>();
export function placesOf(biome: string, wide: boolean): Places {
  const key = `${biome}:${wide}`, hit = memory.get(key); if (hit) return hit;
  const d = biomeDef(biome), to = <T extends Spot>(p: T): T => wide ? spread(biome, p) : p;
  const out: Places = {
    wide, size: wide ? LARGE : SMALL, field: wide ? FIELD : SMALL_FIELD,
    def: { ...d, hatchery: to(d.hatchery), territories: d.territories.map(t => ({ ...t, plots: t.plots.map(to), spots: t.spots.map(to) })) },
    machine: Object.fromEntries(MACHINE_KINDS.map(k => [k, to(MACHINES.own[biome]?.[k] ?? MACHINES.at[k])])) as Record<MachineKind, Spot>,
    arcade: ARCADE.own[biome]?.[wide ? 'wide' : 'small'] ?? to(ARCADE.at),
    cart: CART.at[biome] && to(CART.at[biome]), shop: to(EGG_SHOP.at[biome]), displays: wide ? DISPLAY.at[biome] : [], concert: wide ? CONCERT.at(biome) : null, sign: wide ? null : SIGN[biome] ?? null,
  };
  memory.set(key, out); return out;
}
/** The ground every fixed thing of a town takes, with the name under it: how far it reaches to the left, up, to the right and down from its own point (map pixels).
 * The roads keep off it (world/roads.ts), and the Decoration shop looks for a place clear of it (game/goals.ts). */
export type Reach = { at: Spot; l: number; t: number; r: number; b: number };
export function reaches(l: Places): Reach[] {
  const d = l.def, at = (p: Spot, a: number, t: number, r: number, b: number): Reach => ({ at: p, l: a, t, r, b });
  return [at(d.hatchery, 120, 180, 120, 190), ...(l.concert ? [at(l.concert, CONCERT.w / 2, CONCERT.h / 2, CONCERT.w / 2, CONCERT.h / 2)] : []), ...l.displays.map(p => at(p, 158, 290, 158, 92)), ...(l.sign ? [at(l.sign, 95, 150, 95, 88)] : []),
    ...d.territories.flatMap(t => [...t.plots.map(p => at(p, 118, 125, 118, 92)), ...t.spots.map(p => { const w = p.prop.includes('hot_spring') ? 135 : 85; return at(p, w, 70, w, 45); })]),
    at(l.arcade, 125, 130, 125, 98), ...[...(l.cart ? [l.cart] : []), l.shop].map(p => at(p, 118, 120, 118, 92))];
}
/** Points all over the concert area, for everything that looks for an empty place. */
export const concertPoints = (l: Places): Spot[] => l.concert ? [-0.5, -0.25, 0, 0.25, 0.5].flatMap(x => [-0.5, 0, 0.5].map(y => ({ u: l.concert!.u + x * CONCERT.w / l.field.w, v: l.concert!.v + y * CONCERT.h / l.field.h }))) : [];
