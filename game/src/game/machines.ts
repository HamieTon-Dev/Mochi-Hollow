// When the machines are switched on, and what is free in each of them right now.
import { MACHINES, type MachineKind } from '../data/machines.ts';
import { capsuleFree, capsuleWait } from './capsules.ts';
import { clawFree, clawPlaysLeft } from './claw.ts';
import { pushPlays, pushPrice, pushWait } from './pusher.ts';
import { vendFreeLeft } from './vending.ts';
import { secondsToNextDay } from './goals.ts';
import type { GameState } from './economy.ts';

export const mochiCount = (s: GameState) => Object.keys(s.mochi).length;
/** How often a machine was used, ever. */
export const machineUses = (s: GameState, kind: MachineKind) => kind === 'capsule' ? s.caps.turns : kind === 'mart' ? s.vend.buys : kind === 'claw' ? s.claw.plays : s.push.plays;
export const machinesOpen = (s: GameState) => mochiCount(s) >= MACHINES.needMochi || s.caps.turns + s.vend.buys + s.claw.plays + s.push.plays > 0;
/** Free goes (for Mochi Push: plays that cost coins) waiting now, and the seconds until the next ones. */
export const machineFree = (s: GameState, kind: MachineKind): { n: number; wait: number } => !machinesOpen(s) ? { n: 0, wait: 0 }
  : kind === 'capsule' ? { n: capsuleFree(s), wait: capsuleWait(s) } : kind === 'mart' ? { n: vendFreeLeft(s), wait: secondsToNextDay(s) } : kind === 'claw' ? { n: clawFree(s), wait: secondsToNextDay(s) } : { n: pushPlays(s), wait: pushWait(s) };
/** A claw play that was started or paid for and still waits. */
export const clawWaiting = (s: GameState) => !!s.claw.play || clawPlaysLeft(s) > clawFree(s);
/** Mochi Push: coins that wait to be dropped, or a play the player can pay for. */
export const pushWaiting = (s: GameState) => s.push.coins > 0 || (pushPlays(s) > 0 && s.ledger.wallet.coins >= pushPrice(s));
