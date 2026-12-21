// The machines on the map. What each one sells and gives is in capsules.ts, vending.ts, claw.ts and pusher.ts.
export type MachineKind = 'capsule' | 'mart' | 'claw' | 'pusher';
type Spot = { u: number; v: number };
export const MACHINE_KINDS: MachineKind[] = ['capsule', 'mart', 'claw', 'pusher'];
import { spread } from './venues.ts';
export const MACHINES = {
  /** Mochi living with the player, all biomes together, before the machines switch on (the owner's number for the slot machine they replace, 2026-12-18). Nothing to build or pay. */
  needMochi: 20,
  /** Where they stand: the capsule machine front and centre in every biome, where the slot machine was. The others keep clear of everything already on the map (tests/layout.test.ts), so no decoration of a player had to move. */
  at: { capsule: { u: 0.5, v: 0.51 }, mart: { u: 0.471, v: 0.599 }, claw: { u: 0.284, v: 0.605 }, pusher: { u: 0.76, v: 0.828 } } as Record<MachineKind, Spot>,
  /** Biomes where the usual place is taken. */
  // Mochi Push stands in the most open part of the lower lands, away from the rest (owner, 2026-12-20: no clutter). It shows once that land is bought; its side button opens it from the start.
  own: { sprout_meadow: { mart: { u: 0.269, v: 0.51 }, claw: { u: 0.165, v: 0.592 } }, petal_creek: { claw: { u: 0.292, v: 0.636 }, pusher: { u: 0.4, v: 0.795 } }, starlight_grotto: { claw: { u: 0.292, v: 0.636 }, pusher: { u: 0.4, v: 0.795 } } } as Record<string, Partial<Record<MachineKind, Spot>>>,
  names: { capsule: 'Mochi Capsules', mart: 'Mochi Vending', claw: 'Bunny Claw', pusher: 'Mochi Push' } as Record<MachineKind, string>,
  /** Shown until the machine is used for the first time. */
  tips: {
    capsule: ['Turn the handle and a surprise ball rolls out.', 'It can hold coins, fruit, eggs, ingredients or Crystals.', 'Free turns come back every few hours.'],
    mart: ['Tap a shelf to pick a treat, then choose how to pay.', 'One treat is free every day, and a card pack twice a day.', 'An empty shelf fills up again after a while.'],
    claw: ['Push the stick to steer the claw, near or far too.', 'Watch the shadow on the pile, then press Drop.', 'Every play has three grabs, and every grab wins.'],
    pusher: ['Lean the stick to choose where your coin drops.', 'Tap Drop once, or hold it to keep coins coming.', 'Whatever slides off the front edge is yours.'],
  } as Record<MachineKind, string[]>,
};
export const machineSpot = (biome: string, kind: MachineKind): Spot => spread(biome, MACHINES.own[biome]?.[kind] ?? MACHINES.at[kind]);
