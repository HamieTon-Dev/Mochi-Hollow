// Real-money purchases: handed out once, saved before the store is told, never usable in the Lucky Machine.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { newGame, SAVE_VERSION, type GameState } from '../src/game/economy.ts';
import { memoryStorage, migrate, readSave, validate, writeSave } from '../src/game/save.ts';
import { grantPurchase, owns } from '../src/game/purchases.ts';
import { credit, debit, debitEarned, earnedCrystals } from '../src/game/ledger.ts';
import { decorSlots, packDecor, placeDecor } from '../src/game/goals.ts';
import { buySpin } from '../src/game/machine.ts';
import { MACHINE } from '../src/data/machine.ts';
import { PACK_DECOR } from '../src/data/goals.ts';
import { PRODUCTS } from '../src/data/products.ts';
import { Shopkeeper, type Grant } from '../src/core/purchases.ts';
import { TestStore } from '../src/core/testStore.ts';

const B = 'sprout_meadow', fresh = (): GameState => newGame(1000, 7), copy = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const grantTo = (s: GameState): Grant => b => grantPurchase(s, b.id, b.token, b.quantity);

test('products: ids a store accepts, all different, decorations with a picture', () => {
  assert.equal(new Set(PRODUCTS.map(p => p.id)).size, PRODUCTS.length);
  for (const p of PRODUCTS) { assert.match(p.id, /^[a-z0-9][a-z0-9_.]*$/); for (const d of p.decor) assert.ok(PACK_DECOR.some(x => x.id === d), d); if (p.kind === 'pack') assert.ok(p.crystals > 0); }
  for (const d of PACK_DECOR) assert.ok(existsSync(`public/assets/mochi_expansion/batch2/props/${d.prop.replace('mh_b2_prop_', '')}.png`), d.prop);
});
test('a purchase is handed out once, even after hundreds of other rewards', () => {
  const s = fresh(), had = s.ledger.wallet.crystals;
  assert.equal(grantPurchase(s, 'crystals_550', 'tok', 1), 'granted'); assert.equal(s.ledger.wallet.crystals, had + 550);
  for (let i = 0; i < 400; i++) credit(s.ledger, 'coins', 1, `x${i}`);
  assert.equal(grantPurchase(s, 'crystals_550', 'tok', 1), 'known'); assert.equal(s.ledger.wallet.crystals, had + 550);
  assert.equal(grantPurchase(s, 'crystals_100', 'tok2', 3), 'granted'); assert.equal(s.ledger.bought, 850);
  for (const [id, tok, n] of [['nope', 'a', 1], ['crystals_100', '', 1], ['crystals_100', 'b', 0], ['crystals_100', 'c', 1.5]] as const) assert.equal(grantPurchase(s, id, tok, n), 'unknown');
  assert.equal(s.ledger.bought, 850); assert.deepEqual(validate(s), []);
});
test('bought Crystals are spent first and never pay for a spin', () => {
  const s = fresh(); s.machine.readyAt = 0; s.ledger.wallet.crystals = 5;
  grantPurchase(s, 'crystals_100', 't'); assert.equal(earnedCrystals(s.ledger), 5);
  assert.equal(buySpin(s).ok, false); assert.equal(s.ledger.wallet.crystals, 105);
  assert.ok(debit(s.ledger, 'crystals', 40)); assert.equal(s.ledger.bought, 60); assert.equal(earnedCrystals(s.ledger), 5);
  credit(s.ledger, 'crystals', MACHINE.spinCrystals); assert.ok(buySpin(s).ok); assert.equal(earnedCrystals(s.ledger), 5); assert.equal(s.ledger.bought, 60);
  assert.ok(debit(s.ledger, 'crystals', 63)); assert.equal(s.ledger.bought, 0); assert.equal(earnedCrystals(s.ledger), 2);
  assert.equal(debitEarned(s.ledger, 3), false); assert.equal(debitEarned(s.ledger, NaN), false);
});
test('packs with decorations: once each, free to place in every biome, locked without the pack', () => {
  const s = fresh(), slot = decorSlots(B).find(x => x.land === 'core')!.id, coins = s.ledger.wallet.coins;
  assert.equal(placeDecor(s, B, slot, 'golden_dome').ok, false);
  grantPurchase(s, 'supporter_pack', 't'); assert.ok(owns(s, 'supporter_pack')); assert.equal(packDecor(s).length, 2);
  assert.ok(placeDecor(s, B, slot, 'golden_dome').ok); assert.equal(s.ledger.wallet.coins, coins); assert.equal(s.ledger.bought, 0);
  grantPurchase(s, 'starter_pack', 'a'); assert.equal(grantPurchase(s, 'starter_pack', 'b'), 'known'); assert.equal(s.ledger.bought, 300);
});
test('buying: saved first, then finished; packs can be bought again', async () => {
  const s = fresh(), store = new TestStore(), steps: string[] = [], told: string[] = [];
  const finish = store.finish.bind(store); store.finish = async (t, c) => { steps.push(`finish ${c}`); await finish(t, c); };
  const keeper = new Shopkeeper(store, b => { steps.push('save'); return grantTo(s)(b); }, id => told.push(id));
  assert.equal(await keeper.buy('crystals_100'), 'failed');   // no price from the store yet
  assert.equal(await keeper.open(), true); assert.equal(keeper.offers.has('remove_ads'), false);
  assert.equal(await keeper.buy('crystals_100'), 'bought'); assert.deepEqual(steps, ['save', 'finish true']); assert.equal(store.open.length, 0);
  assert.equal(await keeper.buy('crystals_100'), 'bought'); assert.equal(s.ledger.bought, 200);
  assert.equal(await keeper.buy('starter_pack'), 'bought'); assert.equal(await keeper.buy('starter_pack'), 'owned');
  assert.equal(s.ledger.bought, 500); assert.deepEqual(told, ['crystals_100', 'crystals_100', 'starter_pack']);
  const two = await Promise.all([keeper.buy('crystals_100'), keeper.buy('crystals_100')]); assert.deepEqual(two, ['bought', 'busy']);
});
test('crashes, slow payments and refusals never lose or double a purchase', async () => {
  const s = fresh(), store = new TestStore(); let disk = true;
  const keeper = new Shopkeeper(store, b => { if (!disk) return 'unsaved'; return grantTo(s)(b); }, () => {}); await keeper.open();
  disk = false; await keeper.buy('crystals_100'); assert.equal(s.ledger.bought, 0); assert.equal(store.open.length, 1);   // not saved: stays open
  disk = true; assert.equal(await keeper.restore(), 1); assert.equal(s.ledger.bought, 100); assert.equal(store.open.length, 0);
  const finish = store.finish; store.finish = async () => { throw new Error('offline'); };   // handed out, but the store never heard
  await keeper.buy('crystals_100'); assert.equal(s.ledger.bought, 200); assert.equal(store.open.length, 1);
  store.finish = finish; assert.equal(await keeper.restore(), 0); assert.equal(s.ledger.bought, 200); assert.equal(store.open.length, 0);
  store.next = 'pending'; assert.equal(await keeper.buy('crystals_550'), 'pending'); assert.equal(s.ledger.bought, 200);
  store.pay(); assert.equal(await keeper.restore(), 0); assert.equal(s.ledger.bought, 750);
  store.next = 'cancelled'; assert.equal(await keeper.buy('crystals_550'), 'cancelled'); assert.equal(s.ledger.bought, 750);
  const strict = new Shopkeeper(store, grantTo(s), () => {}, async () => false); await strict.open(); store.next = 'bought';
  await strict.buy('crystals_100'); assert.equal(s.ledger.bought, 750);   // a failed check hands out nothing
  store.offers = async () => { throw new Error('offline'); }; assert.equal(await new Shopkeeper(store, grantTo(s), () => {}).open(), false);
});
test('save v12 -> v13 keeps everything and counts all Crystals as earned', () => {
  const old = copy(fresh()) as unknown as Record<string, unknown> & { ledger: Record<string, unknown> }; delete old.store; delete old.ledger.bought; old.version = 12;
  (old.ledger.wallet as { crystals: number }).crystals = 77;
  const m = migrate(old); assert.equal(m.version, SAVE_VERSION); assert.deepEqual(validate(m), []); assert.equal(earnedCrystals(m.ledger), 77);
  grantPurchase(m, 'starter_pack', 'tok'); const disk = memoryStorage(); writeSave(disk, m, 5); const back = readSave(disk, 6).state;
  assert.deepEqual(back.store, { owned: ['starter_pack'], done: ['tok'] }); assert.equal(back.ledger.bought, 300);
});
