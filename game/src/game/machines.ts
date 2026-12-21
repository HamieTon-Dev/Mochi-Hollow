// When the three machines are switched on, and what is free in each of them right now.
import { MACHINES, type MachineKind } from '../data/machines.ts';
import { capsuleFree, capsuleWait } from './capsules.ts';
import { clawFree, clawPlaysLeft } from './claw.ts';
import { vendFreeLeft } from './vending.ts';
import { secondsToNextDay } from './goals.ts';
import type { GameState } from './economy.ts';

export const mochiCount = (s: GameState) => Object.keys(s.mochi).length;
/** How often a machine was used, ever. */
export const machineUses = (s: GameState, kind: MachineKind) => kind === 'capsule' ? s.caps.turns : kind === 'mart' ? s.vend.buys : s.claw.plays;
export const machinesOpen = (s: GameState) => mochiCount(s) >= MACHINES.needMochi || s.caps.turns + s.vend.buys + s.claw.plays > 0;
/** Free goes waiting now, and the seconds until the next ones. */
export const machineFree = (s: GameState, kind: MachineKind): { n: number; wait: number } => !machinesOpen(s) ? { n: 0, wait: 0 }
  : kind === 'capsule' ? { n: capsuleFree(s), wait: capsuleWait(s) } : kind === 'mart' ? { n: vendFreeLeft(s), wait: secondsToNextDay(s) } : { n: clawFree(s), wait: secondsToNextDay(s) };
/** A claw play that was started or paid for and still waits. */
export const clawWaiting = (s: GameState) => !!s.claw.play || clawPlaysLeft(s) > clawFree(s);
