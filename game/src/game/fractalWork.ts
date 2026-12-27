// What the Mochi of Fractal Meadow earn. The machines are staffed by themselves: the rarest Mochi work at the best machine, as in the
// numbers the owner approved (docs/FRACTAL_MEADOW.md, tools/fractal_sim.ts). Works on the meadow's state alone, so that economy.ts can use it.
import { FRACTAL_MACHINES, FRACTAL_WORK, FRACTAL_HATCHERY, fractalSpecies } from '../data/fractal.ts';
import type { FractalState } from './economy.ts';

const W = FRACTAL_WORK, MOST = FRACTAL_MACHINES.length * W.workers[W.workers.length - 1];
export const machineLevel = (f: FractalState, no: number): number => f.machines[FRACTAL_MACHINES[no].id]?.level ?? 0;
export const crewSize = (level: number): number => level < 1 ? 0 : W.workers[Math.min(W.workers.length, level) - 1];
/** Coins an hour of one Mochi of this rarity at this machine. */
export const workerPay = (no: number, level: number, tier: number): number => W.yield * W.yieldStep ** no * W.grow ** (level - 1) * W.rarity[tier];
/** Who works where: the ids at every machine, the rarest first. One entry for each Mochi, so a Mochi that lives here twice can work twice. */
export function crews(f: FractalState, level: (no: number) => number = no => machineLevel(f, no)): string[][] {
  const by: string[][] = [[], [], [], [], []], out: string[][] = FRACTAL_MACHINES.map(() => []);
  for (const id in f.mochi) { const t = fractalSpecies(id)?.tier; if (t !== undefined) for (let i = f.mochi[id].count; i > 0 && by[t].length < MOST; i--) by[t].push(id); }
  const line = by[4].concat(by[3], by[2], by[1], by[0]); let k = 0;
  for (let no = out.length - 1; no >= 0; no--) for (let i = crewSize(level(no)); i > 0 && k < line.length; i--) out[no].push(line[k++]);
  return out;
}
const pays = (all: string[][], level: (no: number) => number): number[] => all.map((ids, no) => ids.reduce((a, id) => a + workerPay(no, level(no), fractalSpecies(id)!.tier), 0));
/** Coins an hour of every machine. */
export const machinePays = (f: FractalState): number[] => { const at = (no: number) => machineLevel(f, no); return pays(crews(f, at), at); };
export const fractalPerHour = (f: FractalState): number => f.openedAt === null ? 0 : machinePays(f).reduce((a, x) => a + x, 0);
/** How much more the whole meadow earns with one more level of this machine. */
export function gainOf(f: FractalState, no: number): number { const at = (n: number) => machineLevel(f, n) + (n === no ? 1 : 0); return pays(crews(f, at), at).reduce((a, x) => a + x, 0) - fractalPerHour(f); }

/** The next thing that gets ready in the meadow, and what happens then. */
export function nextDue(f: FractalState): { at: number; id: string; done: () => void } | null {
  let best: { at: number; id: string; done: () => void } | null = null;
  if (f.timer) best = { at: f.timer.endsAt, id: 'fractal:hatchery', done: () => { f.level = Math.min(FRACTAL_HATCHERY.max, f.level + 1); f.timer = null; } };
  for (const m of FRACTAL_MACHINES) { const x = f.machines[m.id], t = x?.timer; if (t && (!best || t.endsAt < best.at)) best = { at: t.endsAt, id: `fractal:${m.id}`, done: () => { x.level = Math.min(W.max, x.level + 1); x.timer = null; } }; }
  return best;
}
