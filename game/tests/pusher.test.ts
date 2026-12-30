import { dropStack, quickDrop } from '../src/game/pusher.ts';
import { ADS } from '../src/data/economy.ts';
import { adStatus, beginAd, grantAd } from '../src/game/economy.ts';
import { beginPushAd, grantPushAd } from '../src/game/pusher.ts';
// Mochi Push: plays, prices, what falls is paid once, the pile survives a restart, and no coin ever gets stuck.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, type GameState } from '../src/game/economy.ts';
import { buyPush, collectPush, drawPrize, dropCoin, openPusher, payPush, pushBagCoins, pushCoinValue, pushPlays, pushPrice, pushWait, testPacks } from '../src/game/pusher.ts';
import { M, pegsOf } from '../src/game/pusherSim.ts';
import { PUSHER } from '../src/data/pusher.ts';
import { migrate, validate } from '../src/game/save.ts';

const B = 'sprout_meadow', T0 = 4e6, game = (): GameState => { const s = newGame(T0, 5); s.ledger.wallet.coins = 1e6; return s; };
const run = (sim: ReturnType<typeof openPusher>, sec: number) => { for (let i = 0; i < sec * 60; i++) sim.step(); };

test('pusher: ten coin plays, one back every two hours, then earned Crystals', () => {
  const s = game(); assert.equal(pushPlays(s), 10); assert.equal(pushWait(s), 0); assert.equal(PUSHER.playCrystals, 30);
  const price = pushPrice(s), had = s.ledger.wallet.coins; assert.equal(PUSHER.coinsPerPlay, 250); assert.equal(PUSHER.coinPays, 0.02); assert.equal(price, 100, "the lowest price");
  assert.ok(buyPush(s, 'coins').ok); assert.equal(s.push.coins, 250); assert.equal(s.ledger.wallet.coins, had - price); assert.equal(pushPlays(s), 9); assert.equal(pushWait(s), 7200);
  for (let i = 0; i < 9; i++) assert.ok(buyPush(s, 'coins').ok); assert.equal(pushPlays(s), 0); assert.equal(buyPush(s, 'coins').ok, false); assert.equal(s.push.coins, 2500);
  s.clock.simNow += 7199; assert.equal(pushPlays(s), 0); assert.equal(pushWait(s), 1); s.clock.simNow += 1; assert.equal(pushPlays(s), 1); assert.equal(pushWait(s), 7200);
  s.clock.simNow += 9 * 7200; assert.equal(pushPlays(s), 10); assert.equal(pushWait(s), 0);
  s.ledger.wallet.crystals = 40; s.ledger.bought = 15; assert.equal(buyPush(s, 'crystals').ok, false, 'bought Crystals do not count');
  s.ledger.bought = 0; assert.ok(buyPush(s, 'crystals').ok); assert.equal(s.ledger.wallet.crystals, 10); assert.equal(s.push.coins, 2750);
  s.ledger.wallet.coins = 0; assert.equal(buyPush(s, 'coins').ok, false); assert.equal(s.push.coins, 2750);
});
test('pusher: every prize is paid as promised', () => {
  const s = game(), coins = () => s.ledger.wallet.coins; let had = coins();
  assert.equal(payPush(s, B, 'coin', 0).n, pushCoinValue(s)); assert.equal(coins(), had + pushCoinValue(s)); had = coins();
  payPush(s, B, 'bag', 0); assert.equal(coins(), had + pushBagCoins(s));
  const eggs = s.eggs.length; payPush(s, B, 'egg', 4); assert.equal(s.eggs.length, eggs + 1); assert.equal(s.eggs.at(-1)!.atLeast, 4);
  const w = payPush(s, B, 'basket', 0); assert.ok(w.n >= 5 && w.n <= 15); assert.equal(s.kitchen.pantry[w.item], w.n);
  payPush(s, B, 'fruit', 0); payPush(s, B, 'gold', 0); assert.equal(s.fruit.common, 1); assert.equal(s.fruit.gold, 1);
  const seen: Record<string, number> = {}; for (let i = 0; i < 8000; i++) { const p = drawPrize(s, B); seen[p.kind] = (seen[p.kind] ?? 0) + 1; }
  for (const [k, p] of Object.entries(PUSHER.odds)) assert.ok(Math.abs(seen[k] / 8000 - p) < 0.02, k);
  assert.ok(Math.abs(Object.values(PUSHER.odds).reduce((a, p) => a + p, 0) - 1) < 1e-9);
});
test('pusher: 500 coins, no jam, nothing hangs in the pegs, about as much falls as goes in', () => {
  const s = game(); s.ledger.wallet.coins *= 9; for (let i = 0; i < 2; i++) buyPush(s, 'coins'); const sim = openPusher(s, B), high = new Map<number, number>(); let fell = 0, prizes = 0;
  for (let i = 0; i < 500; i++) {
    assert.ok(dropCoin(s, sim, B, [1, -1, Math.sin(i), 0.9][i % 4]));
    for (let k = 0; k < 60; k++) { sim.step(); for (const b of sim.bodies) if (b.y > 95) { const n = (high.get(b.id) ?? 0) + 1; high.set(b.id, n); assert.ok(n < 150, 'a coin hangs in the pegs'); } }
    for (const g of collectPush(s, sim, B)) if (g.win.kind === 'coin') fell++; else prizes++;
  }
  assert.equal(s.push.coins, 0); assert.equal(dropCoin(s, sim, B, 0), false); assert.ok(fell > 380 && fell < 650, `${fell} coins fell`); assert.ok(prizes > 15 && prizes < 50, `${prizes} prizes fell`);
  assert.ok(sim.bodies.every(b => Number.isFinite(b.x + b.y + b.z) && Math.abs(b.x) <= M.half)); assert.deepEqual(validate(s), []);
});
test('pusher: no peg stands closer to a wall than a coin is wide', () => { for (const r of [0, 1]) for (const x of pegsOf(r)) assert.ok(M.half - Math.abs(x) - M.pegR > 42); });
test('pusher: closing the game keeps the pile and the coins; nothing is paid twice', () => {
  const s = game(); buyPush(s, 'coins'); const a = openPusher(s, B); for (let i = 0; i < 30; i++) { dropCoin(s, a, B, 0); run(a, 1); collectPush(s, a, B); } assert.ok(dropCoin(s, a, B, 0.5));
  const back = JSON.parse(JSON.stringify(s)) as GameState, b = openPusher(back, B); assert.deepEqual(validate(back), []); assert.equal(b.bodies.length, a.bodies.length); assert.equal(back.push.coins, 219);
  assert.ok(b.bodies.at(-1)!.fall, 'the coin just dropped still falls');   // an older coin at the lowest peg may count as falling or not
  const had = back.ledger.wallet.coins; run(b, 0.2); collectPush(back, b, B); assert.ok(back.ledger.wallet.coins - had < pushBagCoins(back) * 2);
});
test('migration v18 -> v19: an old save finds a full machine', () => {
  const old = JSON.parse(JSON.stringify(game())); old.version = 18; delete old.push; const m = migrate(old); assert.deepEqual(validate(m), []); assert.equal(pushPlays(m), 10); assert.equal(m.push.pile, null); assert.ok(openPusher(m, B).bodies.length > 80);
});

test('pusher: an ad gives 250 coins once, shares the 3 ads, and takes no coin play', () => {
  const s = newGame(1e9, 3), plays = pushPlays(s);
  for (let i = 0; i < ADS.perRound; i++) { const offer = beginPushAd(s)!; assert.ok(grantPushAd(s, offer).ok); assert.equal(grantPushAd(s, offer).ok, false, 'the same ad never pays twice'); assert.equal(s.push.coins, 250 * (i + 1)); }
  assert.equal(pushPlays(s), plays); assert.equal(beginPushAd(s), null); assert.equal(beginAd(s), null, 'the shop ad waits too');
  s.clock.simNow += ADS.waitSec; assert.ok(beginPushAd(s)); assert.ok(grantAd(s, beginAd(s)!).ok); assert.equal(adStatus(s).left, ADS.perRound - 1);
});

test('pusher: five coins within three seconds bring a free stack of 15; slower ones do not', () => {
  const s = newGame(1e9, 4), sim = openPusher(s, 'sprout_meadow'), t: number[] = []; s.push.coins = 50;
  for (const at of [0, 1, 2, 3, 4, 5, 6]) assert.equal(quickDrop(s, t, at), false, 'one tap a second is never quick');
  t.length = 0; assert.deepEqual([10, 10.7, 11.4, 12.1, 12.8, 13].map(at => quickDrop(s, t, at)), [false, false, false, false, true, false]); assert.equal(s.push.stacks, 1);
  const had = sim.bodies.length; assert.ok(dropStack(s, sim, 0.3)); assert.equal(sim.bodies.length, had + PUSHER.stack); assert.equal(s.push.coins, 50, 'no coin of the player is used'); assert.equal(s.push.dropped, 0); assert.equal(dropStack(s, sim, 0), false);
  assert.deepEqual([20, 20.2, 20.4, 20.6, 20.8, 21].map(at => quickDrop(s, t, at)), Array(6).fill(false), 'it rests after a stack'); s.clock.simNow += PUSHER.stackRestSec; assert.deepEqual([28, 28.2, 28.4, 28.6, 28.8].map(at => quickDrop(s, t, at)), [false, false, false, false, true]); assert.deepEqual([29, 29.1, 29.2, 29.3, 29.4].map(at => quickDrop(s, t, at)), Array(5).fill(false), 'one at a time'); assert.ok(dropStack(s, sim, 0));
  for (let i = 0; i < 90; i++) sim.step(); const high = Math.max(...sim.bodies.map(b => b.y)); assert.ok(high > 60, `it lands as a tower: ${high}`);
  // as fast as anyone can: every coin of three plays with its stacks, and nothing breaks
  s.push.coins = 300; let most = 0; const clock: number[] = [];
  for (let i = 0; i < 300 * 12 + 6000; i++) { if (i % 12 === 0 && s.push.coins) { dropCoin(s, sim, 'sprout_meadow', Math.sin(i)); quickDrop(s, clock, i / 60); } s.clock.simNow += 1 / 60; if (i % 54 === 0) dropStack(s, sim, Math.sin(i * 0.7)); sim.step(); collectPush(s, sim, 'sprout_meadow'); most = Math.max(most, sim.bodies.length); }
  assert.ok(sim.bodies.every(b => Number.isFinite(b.x + b.y + b.z) && Math.abs(b.x) <= 262)); assert.deepEqual(validate(s), []); console.log('most bodies', most, 'left', sim.bodies.length, 'stacks waiting', s.push.stacks);
});

test('holding Drop: a coin every 0.12 seconds (owner, 2026-12-21), and the first repeat waits long enough for a slow tap', () => {
  assert.equal(PUSHER.holdSec, 0.12); assert.ok(PUSHER.holdFirst >= 0.35 && PUSHER.holdFirst <= 0.5);
});

test('card packs in Mochi Push: the test button drops three; one that falls lands in the binder and is saved with the pile', () => {
  const s = newGame(0), sim = openPusher(s, 'sprout_meadow'), n = sim.bodies.length;
  assert.ok(!('pack' in PUSHER.odds), 'packs come on top: the approved odds of the other prizes are as they were');
  testPacks(s, sim); const packs = sim.bodies.filter(b => b.kind === 'pack');
  assert.equal(sim.bodies.length, n + 3); assert.equal(packs.length, 3); assert.ok(packs.every(b => b.tier >= 0 && b.tier < 15));
  assert.equal(s.push.pile!.filter(r => r[0] === 6).length, 3); assert.deepEqual(validate(s), []);
  assert.equal(openPusher(s, 'sprout_meadow').bodies.filter(b => b.kind === 'pack').length, 3, 'still there after closing the game');
  const win = payPush(s, 'sprout_meadow', 'pack', 13); assert.equal(win.kind, 'pack');
  assert.deepEqual(s.cards.packs.map(p => [p.biome, p.kind]), [['sprout_meadow', 13]]); assert.deepEqual(validate(s), []);
});

test('card packs in Mochi Push: one lands on the pile every so many coins, on top of the other prizes, from a stream of its own', () => {
  const s = newGame(0); s.ledger.wallet.coins = 1e30; for (let i = 0; i < 2; i++) buyPush(s, 'coins'); const t = JSON.parse(JSON.stringify(s)) as GameState;
  const sim = openPusher(s, 'sprout_meadow'), had = sim.bodies.length; let packs = 0, others = 0; const at: number[] = [];
  for (let i = 1; i <= 500; i++) { const n = sim.bodies.length, p = sim.bodies.filter(b => b.kind === 'pack').length; assert.ok(dropCoin(s, sim, 'sprout_meadow', 0)); const more = sim.bodies.filter(b => b.kind === 'pack').length - p; if (more) { packs += more; at.push(i); } others += sim.bodies.length - n - 1 - more; }
  const due = [0, 1, 2, 3, 4, 5].map(k => PUSHER.packFirst + k * PUSHER.packEvery).filter(n => n <= 500); assert.deepEqual(at, due); assert.equal(packs, due.length); assert.ok(due.length >= 2); assert.equal(others, Math.floor(500 / PUSHER.prizeEvery), 'the other prizes come as often as before'); assert.ok(sim.bodies.length > had);
  assert.ok(sim.bodies.filter(b => b.kind === 'pack').every(b => b.tier >= 0 && b.tier < 15));
  // the eggs and the other prizes are drawn exactly as without packs: the stream that decides them was not touched
  const plain = openPusher(t, 'sprout_meadow'), keep = PUSHER.packEvery; (PUSHER as unknown as { packEvery: number }).packEvery = 1e9;
  try { for (let i = 0; i < 500; i++) dropCoin(t, plain, 'sprout_meadow', 0); } finally { (PUSHER as unknown as { packEvery: number }).packEvery = keep; }
  assert.equal(t.rng, s.rng); assert.deepEqual(plain.bodies.filter(b => b.kind !== 'coin' && b.kind !== 'pack').map(b => [b.kind, b.tier]), sim.bodies.filter(b => b.kind !== 'coin' && b.kind !== 'pack').map(b => [b.kind, b.tier])); assert.deepEqual(validate(s), []);
});
