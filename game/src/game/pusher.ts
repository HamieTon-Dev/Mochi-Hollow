// Mochi Push rules. The pile itself decides what is won (pusherSim.ts); a prize is paid the moment it falls off the edge, and paid and saved before it shows in the tray.
import { CAPSULES } from '../data/capsules.ts';
import { MIN_COINS_PER_MINUTE } from '../data/goals.ts';
import { INGREDIENTS } from '../data/kitchen.ts';
import { PUSHER } from '../data/pusher.ts';
import { START_PILE } from '../data/pusherPile.ts';
import { credit, debit, debitEarned } from './ledger.ts';
import { finishedTiers, incomePerHour, newId, rand, without, type GameState, type Result } from './economy.ts';
import { M, Pusher, type PushKind } from './pusherSim.ts';

const KINDS: PushKind[] = ['coin', 'egg', 'fruit', 'gold', 'basket', 'bag'];
export type PushWin = { kind: PushKind; tier: number; n: number; item: string };
const fail = (why: string): Result => ({ ok: false, why });

const perMinute = (s: GameState) => Math.max(MIN_COINS_PER_MINUTE, incomePerHour(s) / 60);
/** What one coin pays when it falls: its share of what a play costs. */
export const pushCoinValue = (s: GameState) => Math.max(1, Math.round(perMinute(s) * PUSHER.playMinutes / PUSHER.coinsPerPlay));
export const pushPrice = (s: GameState) => pushCoinValue(s) * PUSHER.coinsPerPlay;
export const pushBagCoins = (s: GameState) => Math.round(perMinute(s) * PUSHER.bagMinutes);
/** Coin plays ready now. `push.full` is the moment all of them are back. */
export const pushPlays = (s: GameState) => Math.min(PUSHER.plays, Math.max(0, PUSHER.plays - Math.ceil(Math.max(0, s.push.full - s.clock.simNow) / PUSHER.playEverySec)));
/** Seconds until the next coin play is back; 0 = none is missing. */
export const pushWait = (s: GameState) => { const left = Math.max(0, s.push.full - s.clock.simNow); return Math.ceil(left % PUSHER.playEverySec || (left ? PUSHER.playEverySec : 0)); };

/** 100 more coins to drop. They stay until they are dropped, also when the game is closed. */
export function buyPush(s: GameState, pay: 'coins' | 'crystals'): Result {
  if (pay === 'coins') {
    if (pushPlays(s) < 1) return fail('No coin plays left right now');
    if (!debit(s.ledger, 'coins', pushPrice(s))) return fail('Not enough coins');
    s.push.full = Math.max(s.push.full, s.clock.simNow) + PUSHER.playEverySec;
  } else if (!debitEarned(s.ledger, PUSHER.playCrystals)) return fail('Not enough earned Crystals');
  s.push.coins += PUSHER.coinsPerPlay; s.push.plays++;
  return { ok: true };
}

const pick = (s: GameState, odds: readonly number[]): number => { let roll = rand(s) * odds.reduce((a, p) => a + p, 0), t = 0; while (t < odds.length - 1 && roll >= odds[t]) roll -= odds[t++]; return t; };
function eggTier(s: GameState, biome: string): number { const open = without(CAPSULES.eggOdds, finishedTiers(s, biome)); return pick(s, open.some(p => p > 0) ? open : CAPSULES.eggOdds); }
/** A new prize for the pile. */
export function drawPrize(s: GameState, biome: string): { kind: PushKind; tier: number } {
  const list = Object.keys(PUSHER.odds) as (keyof typeof PUSHER.odds)[], kind = list[pick(s, list.map(k => PUSHER.odds[k]))];
  return { kind, tier: kind === 'egg' ? eggTier(s, biome) : 0 };
}

/** Writes down where everything lies. */
export function keepPile(s: GameState, sim: Pusher): void { s.push.pile = sim.bodies.map(b => [KINDS.indexOf(b.kind), Math.round(b.x), Math.round(b.z), Math.round(b.y), b.tier]); }
/** The machine as it was left; the first time, full and settled. */
export function openPusher(s: GameState, biome: string): Pusher {
  const sim = new Pusher(), rows = s.push.pile ?? START_PILE.map(r => r[0] === 1 ? [...r.slice(0, 4), eggTier(s, biome)] : r);
  for (const [k, x, z, y, tier] of rows) sim.add(KINDS[k], x, z, y, tier, k === 0 && y > M.pegs[1] - 40 && z < 45);
  if (!s.push.pile) keepPile(s, sim);
  return sim;
}
/** One coin into the chute; every so often a new prize comes with it. */
export function dropCoin(s: GameState, sim: Pusher, biome: string, aim: number): boolean {
  if (s.push.coins < 1 || !Number.isFinite(aim)) return false;
  s.push.coins--; s.push.dropped++; sim.drop(aim);
  if (s.push.dropped % PUSHER.prizeEvery === 0) { const p = drawPrize(s, biome); sim.prize(p.kind, p.tier); }
  keepPile(s, sim); return true;
}
/** Pays one thing that fell off the edge. */
export function payPush(s: GameState, biome: string, kind: PushKind, tier: number): PushWin {
  const win: PushWin = { kind, tier, n: 1, item: '' };
  if (kind === 'coin') credit(s.ledger, 'coins', win.n = pushCoinValue(s));
  else if (kind === 'bag') credit(s.ledger, 'coins', win.n = pushBagCoins(s));
  else if (kind === 'egg') s.eggs.push({ id: newId(s, 'egg'), biome, source: 'machine', at: s.clock.simNow, ...(tier > 0 ? { atLeast: tier } : {}) });
  else if (kind === 'basket') {
    const mine = INGREDIENTS.filter(i => i.biome === biome), low = (mine.length ? mine : INGREDIENTS).map(i => i.id).sort((a, b) => (s.kitchen.pantry[a] ?? 0) - (s.kitchen.pantry[b] ?? 0))[0];
    win.item = low; win.n = PUSHER.basketMin + Math.floor(rand(s) * (PUSHER.basketMax - PUSHER.basketMin + 1)); s.kitchen.pantry[low] = (s.kitchen.pantry[low] ?? 0) + win.n;
  } else s.fruit[kind === 'gold' ? 'gold' : 'common']++;
  return win;
}
/** Everything that fell since the last call, paid. The caller saves before showing it. */
export function collectPush(s: GameState, sim: Pusher, biome: string): { win: PushWin; x: number }[] {
  if (!sim.out.length) return [];
  const got = sim.out.splice(0).map(b => ({ win: payPush(s, biome, b.kind, b.tier), x: b.x }));
  keepPile(s, sim); return got;
}
