// Mochi Push rules. The pile itself decides what is won (pusherSim.ts); a prize is paid the moment it falls off the edge, and paid and saved before it shows in the tray.
import { tr } from '../core/i18n.ts';
import { CAPSULES } from '../data/capsules.ts';
import { MIN_COINS_PER_MINUTE } from '../data/goals.ts';
import { INGREDIENTS } from '../data/kitchen.ts';
import { PUSHER } from '../data/pusher.ts';
import { START_PILE } from '../data/pusherPile.ts';
import { givePack } from './cards.ts';
import { packKind } from '../data/cards.ts';
import { mix, rng } from './advMap.ts';
import { EGG_KINDS } from '../data/families.ts';
import { credit, debit, debitEarned } from './ledger.ts';
import { adStatus, adTxn, eggInside, finishedTiers, incomePerHour, machineEgg, newId, rand, useAd, without, type GameState, type Result } from './economy.ts';
import { M, Pusher, type PushKind } from './pusherSim.ts';

const KINDS: PushKind[] = ['coin', 'egg', 'fruit', 'gold', 'basket', 'bag', 'pack'];
export type PushWin = { kind: PushKind; tier: number; n: number; item: string };
const fail = (why: string): Result => ({ ok: false, why });

const perMinute = (s: GameState) => Math.max(MIN_COINS_PER_MINUTE, incomePerHour(s) / 60);
/** What one coin pays when it falls. */
export const pushCoinValue = (s: GameState) => Math.max(1, Math.round(perMinute(s) * PUSHER.coinPays));
export const pushPrice = (s: GameState) => Math.max(100, Math.round(perMinute(s) * PUSHER.playMinutes));
export const pushBagCoins = (s: GameState) => Math.round(perMinute(s) * PUSHER.bagMinutes);
/** Coin plays ready now. `push.full` is the moment all of them are back. */
export const pushPlays = (s: GameState) => Math.min(PUSHER.plays, Math.max(0, PUSHER.plays - Math.ceil(Math.max(0, s.push.full - s.clock.simNow) / PUSHER.playEverySec)));
/** Seconds until the next coin play is back; 0 = none is missing. */
export const pushWait = (s: GameState) => { const left = Math.max(0, s.push.full - s.clock.simNow); return Math.ceil(left % PUSHER.playEverySec || (left ? PUSHER.playEverySec : 0)); };

/** One play: more coins to drop. They stay until they are dropped, also when the game is closed. */
export function buyPush(s: GameState, pay: 'coins' | 'crystals'): Result {
  if (pay === 'coins') {
    if (pushPlays(s) < 1) return fail(tr('No coin plays left right now'));
    if (!debit(s.ledger, 'coins', pushPrice(s))) return fail(tr('Not enough coins'));
    s.push.full = Math.max(s.push.full, s.clock.simNow) + PUSHER.playEverySec;
  } else if (!debitEarned(s.ledger, PUSHER.playCrystals)) return fail(tr('Not enough earned Crystals'));
  s.push.coins += PUSHER.coinsPerPlay; s.push.plays++;
  return { ok: true };
}

/** An ad pays the coins of one play (owner, 2026-12-20). It uses up one of the shared ads, but no coin play. */
export type PushAd = { txn: string };
export const beginPushAd = (s: GameState): PushAd | null => adStatus(s).left > 0 ? { txn: adTxn(s) } : null;
export function grantPushAd(s: GameState, offer: PushAd): Result {
  const r = useAd(s, offer.txn);
  if (r.ok) { s.push.coins += PUSHER.coinsPerPlay; s.push.plays++; }
  return r;
}

const pick = (s: GameState, odds: readonly number[]): number => { let roll = rand(s) * odds.reduce((a, p) => a + p, 0), t = 0; while (t < odds.length - 1 && roll >= odds[t]) roll -= odds[t++]; return t; };
function eggTier(s: GameState, biome: string): number { const open = without(CAPSULES.eggOdds, finishedTiers(s, biome)); return machineEgg(s, biome, pick(s, open.some(p => p > 0) ? open : CAPSULES.eggOdds)); }
/** A new prize for the pile. */
export function drawPrize(s: GameState, biome: string): { kind: PushKind; tier: number } {
  const list = Object.keys(PUSHER.odds) as (keyof typeof PUSHER.odds)[], kind = list[pick(s, list.map(k => PUSHER.odds[k]))];
  return { kind, tier: kind === 'egg' ? eggTier(s, biome) : 0 };
}

/** DEV only (owner, 2026-12-21: to try it out): three card packs of any kind land on the pusher. */
export function testPacks(s: GameState, sim: Pusher): void { for (const side of [-1, 0, 1]) { const b = sim.prize('pack', Math.floor(Math.random() * EGG_KINDS)); b.x = side * 140 + (Math.random() - 0.5) * 60; } keepPile(s, sim); }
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
  if (s.push.dropped % PUSHER.packEvery === PUSHER.packFirst) sim.prize('pack', packKind(rng(mix(mix(s.createdAt) ^ mix(s.push.dropped * 31 + 5)))));   // its own stream: the other prizes and the eggs are drawn as before
  keepPile(s, sim); return true;
}
/** Seconds until quick coins can win a free stack again. */
export const stackRest = (s: GameState) => Math.max(0, (s.push.stackAt ?? 0) - s.clock.simNow);
/** Notes a dropped coin. True when the last ones came quickly enough for a free stack; the count then starts again. `times`: seconds of the drops so far, kept by the window. */
export function quickDrop(s: GameState, times: number[], now: number): boolean {
  if (s.push.stacks || stackRest(s) > 0) { times.length = 0; return false; }   // one stack at a time, then a rest
  times.push(now); while (now - times[0] > PUSHER.quickSec) times.shift();
  if (times.length < PUSHER.quickCoins) return false;
  times.length = 0; s.push.stacks = (s.push.stacks ?? 0) + 1; return true;
}
/** Drops one free stack that was won, as soon as there is room. It costs none of the player's coins and brings no extra prize. */
export function dropStack(s: GameState, sim: Pusher, aim: number): boolean {
  if (!s.push.stacks || sim.bodies.length > PUSHER.stackRoom || !Number.isFinite(aim)) return false;
  s.push.stacks--; s.push.stackAt = s.clock.simNow + PUSHER.stackRestSec; sim.stack(aim, PUSHER.stack); keepPile(s, sim); return true;
}
/** Pays one thing that fell off the edge. */
export function payPush(s: GameState, biome: string, kind: PushKind, tier: number): PushWin {
  const win: PushWin = { kind, tier, n: 1, item: '' };
  if (kind === 'coin') credit(s.ledger, 'coins', win.n = pushCoinValue(s));
  else if (kind === 'bag') credit(s.ledger, 'coins', win.n = pushBagCoins(s));
  else if (kind === 'egg') s.eggs.push({ id: newId(s, 'egg'), biome, source: 'machine', at: s.clock.simNow, ...eggInside(tier) });
  else if (kind === 'pack') givePack(s, biome, tier);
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
