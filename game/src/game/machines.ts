// When the machines are switched on, and what is free in each of them right now.
import { tr } from '../core/i18n.ts';
import { MACHINE_KINDS, MACHINES, type MachineKind } from '../data/machines.ts';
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
/** What a machine offers right now, in words; empty while it only counts down. */
export function machineNote(s: GameState, kind: MachineKind): string {
  if (!machinesOpen(s)) return ''; const n = machineFree(s, kind).n;
  return kind === 'capsule' ? n ? n > 1 ? tr`${n} free turns!` : tr('1 free turn!') : '' : kind === 'mart' ? n ? tr('Free treat!') : ''
    : kind === 'pusher' ? s.push.coins ? tr`${s.push.coins} coins left` : pushWaiting(s) ? tr('Ready to play') : '' : n ? tr('Free play!') : clawWaiting(s) ? tr('Play waiting') : '';
}
/** The machines that have something waiting, in their order. */
export const machinesCalling = (s: GameState): MachineKind[] => MACHINE_KINDS.filter(k => machineNote(s, k));
