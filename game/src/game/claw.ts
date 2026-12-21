// Bunny Claw rules. The pit, every grab and every prize won are decided here and saved before anything moves on screen.
import { CLAW } from '../data/claw.ts';
import { MIN_COINS_PER_MINUTE } from '../data/goals.ts';
import { credit, debitEarned } from './ledger.ts';
import { dayOf } from './goals.ts';
import { finishedTiers, incomePerHour, newId, rand, without, type ClawEgg, type ClawPlay, type ClawWin, type GameState, type Result } from './economy.ts';

const fail = (why: string): Result => ({ ok: false, why });
export type { ClawEgg, ClawPlay, ClawWin } from './economy.ts';

export const clawFree = (s: GameState) => dayOf(s) > s.claw.day ? CLAW.freePerDay : Math.max(0, CLAW.freePerDay - s.claw.used);
export const clawPlaysLeft = (s: GameState) => clawFree(s) + s.claw.bought;
/** Half the width of the spot that grabs this prize: packs and bags are as easy as it gets, eggs get narrower with rarity. */
export const reachOf = (e: Pick<ClawEgg, 'kind' | 'tier'>) => e.kind === 'egg' ? Math.max(CLAW.reachMin, CLAW.reach - CLAW.reachStep * e.tier) : CLAW.reach;
/** Coins in a bag right now. */
export const bagCoins = (s: GameState) => Math.max(MIN_COINS_PER_MINUTE * CLAW.bagMinutes, Math.round(incomePerHour(s) * CLAW.bagMinutes / 60));

/** Buying adds one play. It waits, saved, until it is used. */
export function buyClawPlay(s: GameState): Result {
  if (!debitEarned(s.ledger, CLAW.playCrystals)) return fail('Not enough earned Crystals');
  s.claw.bought++;
  return { ok: true };
}

function fillPit(s: GameState, biome: string): ClawEgg[] {
  const open = without(CLAW.odds, finishedTiers(s, biome)), odds = open.some(p => p > 0) ? open : [...CLAW.odds], sum = odds.reduce((a, p) => a + p, 0);
  const tier = () => { let roll = rand(s) * sum, t = 0; while (t < odds.length - 1 && roll >= odds[t]) roll -= odds[t++]; return t; };
  const nudge = () => (rand(s) * 2 - 1) * CLAW.jitter;
  const spots: { x: number; z: number; col: number; row: number; lvl: number }[] = [];
  for (let col = 0; col < CLAW.cols; col++) for (let row = 0; row < CLAW.rows; row++) {
    const high = CLAW.highMin + Math.floor(rand(s) * (CLAW.highMax - CLAW.highMin + 1));
    for (let lvl = 0; lvl < high; lvl++) spots.push({ x: (col + 0.5) / CLAW.cols + nudge(), z: (row + 0.5) / CLAW.rows + nudge() * 2, col, row, lvl });
  }
  for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(rand(s) * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }   // every prize lands on a random spot
  const bags = CLAW.bagsMin + Math.floor(rand(s) * (CLAW.bagsMax - CLAW.bagsMin + 1));
  return spots.map((at, id): ClawEgg => {
    if (id < CLAW.fruitPacks) return rand(s) * CLAW.goldIn < 1 ? { id, kind: 'gold', tier: 0, n: 1, ...at } : { id, kind: 'fruit', tier: 0, n: CLAW.fruitMin + Math.floor(rand(s) * (CLAW.fruitMax - CLAW.fruitMin + 1)), ...at };
    if (id < CLAW.fruitPacks + bags) return { id, kind: 'coins', tier: 0, n: 1, ...at };
    return { id, kind: 'egg', tier: tier(), n: 1, ...at };
  });
}

/** Start a play: the free one goes first. A play already running is handed back as it is, so closing the game never rerolls the pit. */
export function startClaw(s: GameState, biome: string): ClawPlay | null {
  if (s.claw.play) return s.claw.play;
  if (!s.biomes[biome]?.unlocked || clawPlaysLeft(s) < 1) return null;
  const day = dayOf(s);
  if (clawFree(s) > 0) { s.claw.used = day > s.claw.day ? 1 : s.claw.used + 1; s.claw.day = Math.max(day, s.claw.day); } else s.claw.bought--;
  s.claw.plays++;
  return s.claw.play = { biome, eggs: fillPit(s, biome), left: CLAW.grabs, won: [] };
}

/** The prizes the claw can reach: the top one of every column. */
export const tops = (eggs: readonly ClawEgg[]): ClawEgg[] => eggs.filter(e => !eggs.some(o => o.col === e.col && o.row === e.row && o.lvl > e.lvl));
/** How far off a prize the claw is: 1 is the edge of its spot. Depth counts less than left and right. */
const off = (e: ClawEgg, x: number, z: number) => Math.hypot(e.x - x, (e.z - z) / CLAW.deep);
/** Which prize a drop at x, z (both 0..1) takes: the top prize whose spot the claw is best centred on. Off every spot, the claw slips and takes the nearest pack or bag, or the nearest egg of the lowest rarity when none is left. */
export function aimAt(eggs: readonly ClawEgg[], x: number, z: number): { egg: ClawEgg; aimed: boolean } | null {
  if (!eggs.length) return null;
  const all = eggs; eggs = tops(all);
  const hit = eggs.map(egg => ({ egg, off: off(egg, x, z) / reachOf(egg) })).filter(o => o.off <= 1).sort((a, b) => a.off - b.off)[0];
  if (hit) return { egg: hit.egg, aimed: true };
  const plain = eggs.filter(e => e.kind !== 'egg'), low = Math.min(...eggs.map(e => e.tier));
  return { egg: (plain.length ? plain : eggs.filter(e => e.tier === low)).sort((a, b) => off(a, x, z) - off(b, x, z))[0], aimed: false };
}

/** Drop the claw at x, z. The prize is out of the pit and paid or in the bag before the claw moves. */
export function clawGrab(s: GameState, x: number, z: number): { egg: ClawEgg; aimed: boolean; win: ClawWin; left: number } | null {
  const play = s.claw.play;
  if (!play || play.left < 1 || !Number.isFinite(x) || !Number.isFinite(z)) return null;
  const got = aimAt(play.eggs, Math.min(1, Math.max(0, x)), Math.min(1, Math.max(0, z)));
  if (!got) return null;
  const e = got.egg, win: ClawWin = { kind: e.kind, tier: e.tier, n: e.kind === 'coins' ? bagCoins(s) : e.n };
  play.eggs = play.eggs.filter(o => o.id !== e.id);
  if (e.kind === 'egg') s.eggs.push({ id: newId(s, 'egg'), biome: play.biome, source: 'machine', at: s.clock.simNow, ...(e.tier > 0 ? { atLeast: e.tier } : {}) });
  else if (e.kind === 'coins') credit(s.ledger, 'coins', win.n);
  else s.fruit[e.kind === 'gold' ? 'gold' : 'common'] += win.n;
  play.won.push(win); play.left--;
  return { ...got, win, left: play.left };
}
/** The play is over and its prizes were shown: clear the pit. */
export function endClaw(s: GameState): ClawWin[] {
  const won = s.claw.play?.won ?? [];
  if (s.claw.play && s.claw.play.left < 1) s.claw.play = null;
  return won;
}
