// Mochi Push: plays, prices, what falls is paid once, the pile survives a restart, and no coin ever gets stuck.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, type GameState } from '../src/game/economy.ts';
import { buyPush, collectPush, drawPrize, dropCoin, openPusher, payPush, pushBagCoins, pushCoinValue, pushPlays, pushPrice, pushWait } from '../src/game/pusher.ts';
import { M, pegsOf } from '../src/game/pusherSim.ts';
import { PUSHER } from '../src/data/pusher.ts';
import { migrate, validate } from '../src/game/save.ts';

const B = 'sprout_meadow', T0 = 4e6, game = (): GameState => { const s = newGame(T0, 5); s.ledger.wallet.coins = 1e6; return s; };
const run = (sim: ReturnType<typeof openPusher>, sec: number) => { for (let i = 0; i < sec * 60; i++) sim.step(); };

test('pusher: ten coin plays, one back every two hours, then earned Crystals', () => {
  const s = game(); assert.equal(pushPlays(s), 10); assert.equal(pushWait(s), 0); assert.equal(PUSHER.playCrystals, 30);
  const price = pushPrice(s), had = s.ledger.wallet.coins; assert.equal(price, pushCoinValue(s) * 100);
  assert.ok(buyPush(s, 'coins').ok); assert.equal(s.push.coins, 100); assert.equal(s.ledger.wallet.coins, had - price); assert.equal(pushPlays(s), 9); assert.equal(pushWait(s), 7200);
  for (let i = 0; i < 9; i++) assert.ok(buyPush(s, 'coins').ok); assert.equal(pushPlays(s), 0); assert.equal(buyPush(s, 'coins').ok, false); assert.equal(s.push.coins, 1000);
  s.clock.simNow += 7199; assert.equal(pushPlays(s), 0); assert.equal(pushWait(s), 1); s.clock.simNow += 1; assert.equal(pushPlays(s), 1); assert.equal(pushWait(s), 7200);
  s.clock.simNow += 9 * 7200; assert.equal(pushPlays(s), 10); assert.equal(pushWait(s), 0);
  s.ledger.wallet.crystals = 40; s.ledger.bought = 15; assert.equal(buyPush(s, 'crystals').ok, false, 'bought Crystals do not count');
  s.ledger.bought = 0; assert.ok(buyPush(s, 'crystals').ok); assert.equal(s.ledger.wallet.crystals, 10); assert.equal(s.push.coins, 1100);
  s.ledger.wallet.coins = 0; assert.equal(buyPush(s, 'coins').ok, false); assert.equal(s.push.coins, 1100);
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
test('pusher: 300 coins, no jam, nothing hangs in the pegs, about as much falls as goes in', () => {
  const s = game(); for (let i = 0; i < 3; i++) buyPush(s, 'coins'); const sim = openPusher(s, B), high = new Map<number, number>(); let fell = 0, prizes = 0;
  for (let i = 0; i < 300; i++) {
    assert.ok(dropCoin(s, sim, B, [1, -1, Math.sin(i), 0.9][i % 4]));
    for (let k = 0; k < 60; k++) { sim.step(); for (const b of sim.bodies) if (b.y > 95) { const n = (high.get(b.id) ?? 0) + 1; high.set(b.id, n); assert.ok(n < 150, 'a coin hangs in the pegs'); } }
    for (const g of collectPush(s, sim, B)) if (g.win.kind === 'coin') fell++; else prizes++;
  }
  assert.equal(s.push.coins, 0); assert.equal(dropCoin(s, sim, B, 0), false); assert.ok(fell > 200 && fell < 400, `${fell} coins fell`); assert.ok(prizes > 12 && prizes < 45, `${prizes} prizes fell`);
  assert.ok(sim.bodies.every(b => Number.isFinite(b.x + b.y + b.z) && Math.abs(b.x) <= M.half)); assert.deepEqual(validate(s), []);
});
test('pusher: no peg stands closer to a wall than a coin is wide', () => { for (const r of [0, 1]) for (const x of pegsOf(r)) assert.ok(M.half - Math.abs(x) - M.pegR > 42); });
test('pusher: closing the game keeps the pile and the coins; nothing is paid twice', () => {
  const s = game(); buyPush(s, 'coins'); const a = openPusher(s, B); for (let i = 0; i < 30; i++) { dropCoin(s, a, B, 0); run(a, 1); collectPush(s, a, B); } assert.ok(dropCoin(s, a, B, 0.5));
  const back = JSON.parse(JSON.stringify(s)) as GameState, b = openPusher(back, B); assert.deepEqual(validate(back), []); assert.equal(b.bodies.length, a.bodies.length); assert.equal(back.push.coins, 69);
  assert.equal(b.bodies.filter(x => x.fall).length, a.bodies.filter(x => x.fall).length); const had = back.ledger.wallet.coins; run(b, 0.2); collectPush(back, b, B); assert.ok(back.ledger.wallet.coins - had < pushBagCoins(back) * 2);
});
test('migration v18 -> v19: an old save finds a full machine', () => {
  const old = JSON.parse(JSON.stringify(game())); old.version = 18; delete old.push; const m = migrate(old); assert.deepEqual(validate(m), []); assert.equal(pushPlays(m), 10); assert.equal(m.push.pile, null); assert.ok(openPusher(m, B).bodies.length > 80);
});
