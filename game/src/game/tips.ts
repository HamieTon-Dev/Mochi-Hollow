// Which first-time card is due (data/tips.ts), without the engine. What was read is kept in GoalsState.tutorial.seen, so no save migration is needed.
import { TIPS, type TipId, tipKey } from '../data/tips.ts';
import type { GameState } from './economy.ts';
import { isleOpen } from './isle.ts';
import { journeysOpen } from './journey.ts';
import { machinesOpen } from './machines.ts';

const OFF = 'tip_off', START = 'tip_start', all = Object.keys(TIPS) as TipId[];
const put = (s: GameState, key: string): void => { const l = s.goals.tutorial.seen; if (!l.includes(key)) l.push(key); };
/** The first look at a save. Somebody who has played for a while is not told what they already do every day; what is new to them still gets its card. */
export function beginTips(s: GameState): void {
  if (s.goals.tutorial.seen.includes(START)) return;
  put(s, START); if (s.stats.eggsHatched < 5) return;
  const know: TipId[] = ['welcome', 'buttons', 'hatchery', 'eggs', 'station', 'builds', 'land', 'map', 'roster', 'goals', 'bag', 'cart', 'shop', 'decor', 'pedia'];
  if (s.caps.turns + s.vend.buys + s.claw.plays + s.push.plays > 0) know.push('machines');
  if (journeysOpen(s)) know.push('journey');
  if (s.adv.done > 0) know.push('visitor');
  if (s.isle.step > 0) know.push('advmode', 'advmap', 'beach');
  if (s.isle.casts > 0) know.push('fishing');
  if (Object.values(s.lands).some(l => l.step > 0)) know.push('place');
  for (const id of know) put(s, tipKey(id));
}
export const tipDue = (s: GameState, id: TipId): boolean => { beginTips(s); const l = s.goals.tutorial.seen; return !l.includes(OFF) && !l.includes(tipKey(id)); };
export const markTip = (s: GameState, id: TipId): void => put(s, tipKey(id));
/** "No more tips". */
export const stopTips = (s: GameState): void => put(s, OFF);
/** Settings: every card comes once more. */
export function resetTips(s: GameState): void { const t = s.goals.tutorial; t.seen = [...t.seen.filter(k => !k.startsWith('tip_')), START]; }
/** Cards that come by themselves at home, as soon as something opened. Every other card waits until its window is opened. */
export function tipNews(s: GameState): TipId | null {
  const open: [TipId, boolean][] = [['welcome', true], ['buttons', s.stats.eggsHatched > 0], ['machines', machinesOpen(s)], ['advmode', isleOpen(s)], ['journey', journeysOpen(s)]];
  return open.find(([id, on]) => on && tipDue(s, id))?.[0] ?? null;
}
export const TIP_IDS: readonly TipId[] = all;
