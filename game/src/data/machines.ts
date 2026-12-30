import { tr } from '../core/i18n.ts';
// The machines of the Mochi Arcade. What each one sells and gives is in capsules.ts, vending.ts, claw.ts and pusher.ts.
export type MachineKind = 'capsule' | 'mart' | 'claw' | 'pusher';
type Spot = { u: number; v: number };
export const MACHINE_KINDS: MachineKind[] = ['capsule', 'mart', 'claw', 'pusher'];
/** The building on the map that holds all four (owner, 2026-12-23). */
export const ARCADE = { name: 'Mochi Arcade',
  /** Its picture is 256 px wide and high; the ground line is at 229 of them. */ scale: 1.15, ground: 229 / 256,
  /** Where it stands. It keeps clear of everything on the map and of every decoration spot (tests/layout.test.ts). */
  at: { u: 0.5, v: 0.517 }, own: {} as Record<string, { small?: Spot; wide?: Spot }> };
export const MACHINES = {
  /** Mochi living with the player, all biomes together, before the machines switch on (the owner's number for the slot machine they replace, 2026-12-18). Nothing to build or pay. */
  needMochi: 20,
  /** Where they stood on the map until the Mochi Arcade took them in (owner, 2026-12-23). Nothing is drawn there any more, but the decoration spots and the Winter tree were worked out around these
   * places: keep them, so that nothing a player has put up moves.
   * The capsule machine stood front and centre in every biome, where the slot machine was. The others keep clear of everything already on the map (tests/layout.test.ts), so no decoration of a player had to move. */
  at: { capsule: { u: 0.5, v: 0.51 }, mart: { u: 0.471, v: 0.599 }, claw: { u: 0.284, v: 0.605 }, pusher: { u: 0.76, v: 0.828 } } as Record<MachineKind, Spot>,
  /** Biomes where the usual place is taken. Read them through placesOf (data/places.ts). */
  // Mochi Push stands in the most open part of the lower lands, away from the rest (owner, 2026-12-20: no clutter). It shows once that land is bought; its side button opens it from the start.
  own: { sprout_meadow: { mart: { u: 0.269, v: 0.51 }, claw: { u: 0.165, v: 0.592 } }, petal_creek: { claw: { u: 0.292, v: 0.636 }, pusher: { u: 0.4, v: 0.795 } }, starlight_grotto: { claw: { u: 0.292, v: 0.636 }, pusher: { u: 0.4, v: 0.795 } } } as Record<string, Partial<Record<MachineKind, Spot>>>,
  names: { capsule: 'Mochi Capsules', mart: 'Mochi Mart', claw: 'Bunny Claw', pusher: 'Mochi Push' } as Record<MachineKind, string>,
  /** Shown until the machine is used for the first time. */
  tips: {
    capsule: [tr('Turn the handle and a surprise ball rolls out.'), tr('It can hold coins, fruit, eggs, ingredients or Crystals.'), tr('Free turns come back every few hours.')],
    mart: [tr('Tap a shelf to pick a treat, then choose how to pay.'), tr('One treat is free every day, and a card pack twice a day.'), tr('An empty shelf fills up again after a while.')],
    claw: [tr('Push the stick to steer the claw, near or far too.'), tr('Watch the shadow on the pile, then press Drop.'), tr('Every play has three grabs, and every grab wins.')],
    pusher: [tr('Lean the stick to choose where your coin drops.'), tr('Tap Drop once, or hold it to keep coins coming.'), tr('Whatever slides off the front edge is yours.')],
  } as Record<MachineKind, string[]>,
};
