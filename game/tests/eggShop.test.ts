// Mochi Egg Merchant: ten spots, countdown, better eggs, prices, saves.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buyEgg, offers, rotateLeft } from '../src/game/eggShop.ts';
import { EGG_SHOP } from '../src/data/eggShop.ts';
import { BIOMES } from '../src/data/biomes.ts';
import { biomeScale } from '../src/data/biome_scale.ts';
import { advance, eggPrice, incubate, newGame, SAVE_VERSION } from '../src/game/economy.ts';
import { memoryStorage, migrate, readSave, validate, writeSave } from '../src/game/save.ts';

const B = 'sprout_meadow', T0 = 40 * 86400 + 100, K = EGG_SHOP.kinds;
const rich = (level = 5) => { const s = newGame(T0, 5); s.eggs = []; s.ledger.wallet.coins = 1e12; s.biomes[B].hatchery.level = level; return s; };
test('shop: open from the start with ten eggs at the normal price, and every biome has a place for it', () => {
  const s = newGame(T0, 1), list = offers(s, B); assert.equal(list.length, 10); assert.ok(list.every(o => o.wait === 0));
  for (const o of list) if (o.kind === 'plain') assert.equal(o.price, eggPrice(s, B));
  for (const b of BIOMES) assert.ok(EGG_SHOP.at[b.id], b.id);
  s.biomes.petal_creek.unlocked = true; assert.equal(eggPrice(s, 'petal_creek'), eggPrice(s, B) * biomeScale('petal_creek'));
});
test('shop: buying pays once, fills the bag, and only that spot counts down', () => {
  const s = rich(), o = offers(s, B)[3], had = s.ledger.wallet.coins;
  assert.ok(buyEgg(s, B, 3, o.kind).ok); assert.equal(s.ledger.wallet.coins, had - o.price); assert.equal(s.eggs.length, 1);
  assert.equal(buyEgg(s, B, 3).ok, false); assert.equal(s.eggs.length, 1); assert.equal(offers(s, B).filter(x => x.wait > 0).length, 1); assert.equal(offers(s, B)[3].wait, K[o.kind].restockSec);
  advance(s, s.clock.simNow + K[o.kind].restockSec); assert.equal(offers(s, B)[3].wait, 0); assert.ok(buyEgg(s, B, 3).ok);
});
test('shop: eggs waiting in the bag count for the price, so stocking up is never cheaper than before', () => {
  const s = rich(), p = eggPrice(s, B); buyEgg(s, B, 0); const q = eggPrice(s, B); assert.ok(q > p); incubate(s, B, 0); assert.equal(eggPrice(s, B), q);
  s.eggs.push({ id: 'egg_free', biome: B, source: 'drop', at: T0 }); assert.equal(eggPrice(s, B), q, 'free eggs do not raise it');
});
test('shop: refusals cost nothing', () => {
  const s = rich(); s.ledger.wallet.coins = 1; assert.equal(buyEgg(s, B, 0).ok, false); assert.equal(buyEgg(s, B, 99).ok, false); assert.equal(buyEgg(s, 'petal_creek', 0).ok, false);
  s.ledger.wallet.coins = 1e9; const o = offers(s, B)[0]; assert.equal(buyEgg(s, B, 0, o.kind === 'plain' ? 'rare' : 'plain').ok, false, 'the egg was swapped meanwhile'); assert.equal(s.ledger.wallet.coins, 1e9); assert.equal(s.eggs.length, 0);
});
test('shop: better eggs turn up as often as set, not before the hatchery can hatch them, and rotate', () => {
  const s = rich(), n = { plain: 0, rare: 0, legendary: 0 }, W = 3000; s.clock.simNow = 0; let same = 0, last = '';
  for (let i = 0; i < W; i++) { s.clock.simNow = i * EGG_SHOP.rotateSec; const list = offers(s, B); list.forEach(o => n[o.kind]++); const k = list.map(o => o.kind).join(); same += Number(k === last && k.includes('rare')); last = k; }
  assert.ok(Math.abs(n.rare / W / 10 - K.rare.chance) < 0.005, `${n.rare / W / 10}`); assert.ok(Math.abs(n.legendary / W / 10 - K.legendary.chance) < 0.002); assert.ok(same < W * 0.02);
  s.biomes[B].hatchery.level = 1; for (let i = 0; i < W; i++) { s.clock.simNow = i * EGG_SHOP.rotateSec; assert.ok(offers(s, B).every(o => o.kind !== 'legendary')); }
  assert.ok(rotateLeft(s) > 0 && rotateLeft(s) <= EGG_SHOP.rotateSec);
});
test('shop: a better egg always holds at least its rarity, can hold more, and leaves the guarantees alone', () => {
  const s = rich(12), pity = { rare: 3, high: 9 }; s.biomes[B].hatchery.pity = { ...pity };
  for (const k of ['rare', 'legendary'] as const) {
    const seen = new Set<number>();
    for (let i = 0; i < 1500; i++) { s.biomes[B].hatchery.slots = [null]; s.eggs = [{ id: 'egg_x', biome: B, source: 'shop', at: T0, atLeast: K[k].atLeast }]; assert.ok(incubate(s, B, 0).ok); seen.add(s.biomes[B].hatchery.slots[0]!.tier); }
    assert.equal(Math.min(...seen), K[k].atLeast); assert.ok(seen.size > 1); assert.ok(Math.max(...seen) <= 8, 'nothing the hatchery cannot hatch');
  }
  assert.deepEqual(s.biomes[B].hatchery.pity, pity);
});
test('shop: closing the game changes nothing on the shelf, and v11 saves open with a full shop', () => {
  let s = rich(); buyEgg(s, B, 2); const list = offers(s, B), store = memoryStorage(); writeSave(store, s, T0); s = readSave(store, T0).state; assert.deepEqual(offers(s, B), list);
  const old = JSON.parse(JSON.stringify(newGame(T0, 3))); delete old.shop; old.version = 11; const m = migrate(old); assert.equal(m.version, SAVE_VERSION); assert.deepEqual(validate(m), []); assert.ok(offers(m, B).every(o => !o.wait));
});
test('shop: the numbers the owner approved on 2026-12-19', () => {
  assert.deepEqual([EGG_SHOP.spots, EGG_SHOP.rotateSec], [10, 4 * 3600]);
  assert.deepEqual(Object.values(K).map(k => [k.atLeast, k.chance, k.price, k.restockSec]), [[0, 1, 1, 300], [2, 0.04, 1.5, 1800], [4, 0.004, 2.5, 7200]]);
});
