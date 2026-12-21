// Bunny Claw: free play, three grabs, what lies in the pit, aiming, slips, saved pit, save migration, and what the numbers give.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advance, newGame, SAVE_VERSION, type ClawEgg, type GameState } from '../src/game/economy.ts';
import { aimAt, bagCoins, buyClawPlay, clawFree, clawGrab, clawPlaysLeft, endClaw, reachOf, startClaw, tops } from '../src/game/claw.ts';
import { CLAW } from '../src/data/claw.ts';
import { memoryStorage, migrate, readSave, validate, writeSave } from '../src/game/save.ts';

const B = 'sprout_meadow', DAY = 86400, T0 = 40 * DAY + 100;
const fresh = (seed = 5): GameState => { const s = newGame(T0, seed); s.eggs = []; return s; };
const egg = (id: number, tier: number, x: number, col = id, lvl = 0): ClawEgg => ({ id, kind: 'egg', tier, n: 1, x, z: 0.5, col, row: 0, lvl });

test('claw: one free play a day, then bought plays, and three grabs each', () => {
  const s = fresh();
  assert.equal(clawFree(s), 1);
  const play = startClaw(s, B)!;
  assert.ok(play.eggs.length >= CLAW.cols * CLAW.rows * CLAW.highMin && play.eggs.length <= CLAW.cols * CLAW.rows * CLAW.highMax); assert.equal(play.left, CLAW.grabs); assert.equal(clawFree(s), 0);
  assert.equal(startClaw(s, B), play, 'a running play is handed back, not rerolled');
  for (let i = 0; i < CLAW.grabs; i++) assert.ok(clawGrab(s, 0.2 + i * 0.3, 0.5));
  assert.equal(clawGrab(s, 0.5, 0.5), null);
  assert.equal(endClaw(s).length, CLAW.grabs); assert.equal(s.claw.play, null);
  assert.equal(startClaw(s, B), null, 'no play left today');
  s.ledger.wallet.crystals = CLAW.playCrystals - 1; assert.equal(buyClawPlay(s).ok, false);
  s.ledger.wallet.crystals = CLAW.playCrystals; assert.ok(buyClawPlay(s).ok); assert.equal(s.ledger.wallet.crystals, 0); assert.equal(clawPlaysLeft(s), 1);
  assert.ok(startClaw(s, B)); assert.equal(clawPlaysLeft(s), 0);
  s.claw.play = null; advance(s, T0 + DAY); assert.equal(clawFree(s), 1);
});

test('claw: the pit holds fruit packs, one or two coin bags, and only Rare or rarer eggs, on random spots', () => {
  const firstSpots = new Set<number>();
  for (let seed = 1; seed <= 200; seed++) {
    const s = fresh(seed), eggs = startClaw(s, B)!.eggs, n = (k: string) => eggs.filter(e => e.kind === k).length;
    assert.equal(n('fruit') + n('gold'), CLAW.fruitPacks);
    assert.ok(n('coins') >= CLAW.bagsMin && n('coins') <= CLAW.bagsMax);
    assert.ok(eggs.filter(e => e.kind === 'egg').every(e => e.tier >= 2 && e.tier <= 11));
    assert.ok(eggs.every(e => e.x > 0 && e.x < 1 && e.z > 0 && e.z < 1));
    firstSpots.add(eggs[0].col * 16 + eggs[0].row * 4 + eggs[0].lvl);
    for (let c = 0; c < CLAW.cols; c++) for (let r = 0; r < CLAW.rows; r++) { const high = eggs.filter(e => e.col === c && e.row === r).map(e => e.lvl).sort(); assert.deepEqual(high, high.map((_, i) => i), 'a column has no holes'); }
  }
  assert.ok(firstSpots.size > 8, 'prizes move about from play to play');
});

test('claw: centred on a prize wins it, off every spot slips to the nearest pack or bag', () => {
  const pack: ClawEgg = { id: 0, kind: 'fruit', tier: 0, n: 3, x: 0.2, z: 0.5, col: 0, row: 0, lvl: 0 }, rare = egg(1, 6, 0.5), bag: ClawEgg = { id: 2, kind: 'coins', tier: 0, n: 1, x: 0.8, z: 0.5, col: 2, row: 0, lvl: 0 }, eggs = [pack, rare, bag];
  assert.deepEqual(aimAt(eggs, 0.5, 0.5), { egg: rare, aimed: true });
  assert.deepEqual(aimAt(eggs, 0.5, 0.5 + reachOf(rare) * CLAW.deep * 0.99), { egg: rare, aimed: true }, 'depth forgives more');
  assert.deepEqual(aimAt(eggs, 0.5 + reachOf(rare) * 0.99, 0.5), { egg: rare, aimed: true });
  assert.deepEqual(aimAt(eggs, 0.5 + reachOf(rare) * 1.2, 0.5), { egg: bag, aimed: false }, 'just off the rare egg: it slips to the nearest bag');
  assert.deepEqual(aimAt([egg(0, 2, 0.1), egg(1, 7, 0.6)], 0.5, 0.5), { egg: egg(0, 2, 0.1), aimed: false }, 'only eggs left: the lowest rarity');
  assert.ok(reachOf(pack) > reachOf(egg(0, 2, 0)) && reachOf(egg(0, 2, 0)) > reachOf(egg(0, 6, 0)) && reachOf(egg(0, 11, 0)) >= CLAW.reachMin);
  assert.equal(aimAt([], 0.5, 0.5), null);
  const buried = egg(5, 9, 0.5, 1, 0), lid = egg(6, 2, 0.5, 1, 1);
  assert.deepEqual(tops([buried, lid]), [lid]); assert.deepEqual(aimAt([buried, lid], 0.5, 0.5), { egg: lid, aimed: true }, 'a buried prize must be dug out first');
  assert.deepEqual(aimAt([buried], 0.5, 0.5), { egg: buried, aimed: true });
});

test('claw: every prize is paid at once: egg in the bag, coins in the wallet, fruit in the basket', () => {
  const s = fresh(); const play = startClaw(s, B)!;
  const top = tops(play.eggs), e = top.find(o => o.kind === 'egg') ?? top[0]; e.kind = 'egg'; e.tier = 6; e.n = 1;
  const r = clawGrab(s, e.x, e.z)!;
  assert.equal(r.aimed, true); assert.equal(s.eggs.at(-1)!.atLeast, 6); assert.deepEqual(r.win, { kind: 'egg', tier: 6, n: 1 });
  const coins = s.ledger.wallet.coins, bag = tops(play.eggs)[0]; bag.kind = 'coins';
  assert.equal(clawGrab(s, bag.x, bag.z)!.win.n, bagCoins(s)); assert.equal(s.ledger.wallet.coins, coins + bagCoins(s)); assert.ok(bagCoins(s) > 0);
  const pack = tops(play.eggs)[0]; pack.kind = 'fruit'; pack.n = 3;
  const key = (pack.kind as string) === 'gold' ? 'gold' : 'common', had = s.fruit[key];
  clawGrab(s, pack.x, pack.z); assert.equal(s.fruit[key], had + pack.n); assert.equal(play.left, 0);
});

test('claw: an unfinished play survives a save, and old saves gain the claw', () => {
  const s = fresh(); startClaw(s, B); clawGrab(s, 0.4, 0.5);
  assert.deepEqual(validate(s), []);
  const store = memoryStorage(); writeSave(store, s, T0);
  const back = readSave(store, T0).state; assert.deepEqual(back.claw, s.claw);
  const old = JSON.parse(JSON.stringify(fresh())); delete old.claw; old.version = 14;
  const up = migrate(old); assert.equal(up.version, SAVE_VERSION); assert.equal(up.claw.play, null); assert.deepEqual(validate(up), []);
});

test('claw: what 20,000 plays give a careful and a careless player', () => {
  const run = (pick: (s: GameState) => { x: number; z: number }) => { const got = new Array(13).fill(0); const s = fresh(9);
    for (let n = 0; n < 20000; n++) { s.claw.bought = 1; s.claw.used = 1; s.claw.day = 1e9; startClaw(s, B); for (let g = 0; g < CLAW.grabs; g++) { const at = pick(s), w = clawGrab(s, at.x, at.z)!.win; got[w.kind === 'egg' ? w.tier : 12]++; } endClaw(s); s.eggs = []; }
    return got.map(n => n / 20000); };
  const best = run(s => [...tops(s.claw.play!.eggs)].sort((a, b) => b.tier - a.tier)[0]), blind = run(s => ({ x: (s.rng % 1000) / 1000, z: (s.rng % 777) / 777 }));
  const high = (g: number[]) => g.slice(6, 12).reduce((a, n) => a + n, 0);
  console.log('per play, perfect aim (rarities, then packs+bags):', best.map(n => +n.toFixed(4)).join(' '), '| Forged or rarer:', high(best).toFixed(4));
  console.log('per play, random drop (rarities, then packs+bags):', blind.map(n => +n.toFixed(4)).join(' '), '| Forged or rarer:', high(blind).toFixed(4));
  assert.ok(high(best) > high(blind) * 3, 'skill must matter');
  assert.ok(Math.abs(best.reduce((a, n) => a + n, 0) - CLAW.grabs) < 1e-9);
});
