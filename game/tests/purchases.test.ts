// Real-money purchases: handed out once, saved before the store is told, never usable in the Lucky Machine.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { betterOdds, eggsLeft, incubate, kindsOf, newGame, SAVE_VERSION, type GameState } from '../src/game/economy.ts';
import { memoryStorage, migrate, readSave, validate, writeSave } from '../src/game/save.ts';
import { grantPurchase, owns, packEggTown } from '../src/game/purchases.ts';
import { credit, debit, debitEarned, earnedCrystals } from '../src/game/ledger.ts';
import { decorSlots, packDecor, placeDecor } from '../src/game/goals.ts';
import { buyClawPlay } from '../src/game/claw.ts';
import { CLAW } from '../src/data/claw.ts';
import { PACK_DECOR } from '../src/data/goals.ts';
import { PRODUCTS, productDef } from '../src/data/products.ts';
import { EGG_PACK } from '../src/data/packs.ts';
import { rarityIndex } from '../src/data/rarity.ts';
import { indicesFor, speciesFor } from '../src/data/roster.ts';
import { appleId, AppStore, fromAppleId, Shopkeeper, type Grant } from '../src/core/purchases.ts';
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
test('bought Crystals are spent first and never pay in the machines', () => {
  const s = fresh(); s.ledger.wallet.crystals = 5;
  grantPurchase(s, 'crystals_100', 't'); assert.equal(earnedCrystals(s.ledger), 5);
  assert.equal(buyClawPlay(s).ok, false); assert.equal(s.ledger.wallet.crystals, 105);
  assert.ok(debit(s.ledger, 'crystals', 40)); assert.equal(s.ledger.bought, 60); assert.equal(earnedCrystals(s.ledger), 5);
  credit(s.ledger, 'crystals', CLAW.playCrystals); assert.ok(buyClawPlay(s).ok); assert.equal(earnedCrystals(s.ledger), 5); assert.equal(s.ledger.bought, 60);
  assert.ok(debit(s.ledger, 'crystals', 63)); assert.equal(s.ledger.bought, 0); assert.equal(earnedCrystals(s.ledger), 2);
  assert.equal(debitEarned(s.ledger, 3), false); assert.equal(debitEarned(s.ledger, NaN), false);
});
test('packs with decorations: once each, free to place in every biome, locked without the pack', () => {
  const s = fresh(), slot = decorSlots(B, false).find(x => x.land === 'core')!.id, coins = s.ledger.wallet.coins;
  assert.equal(placeDecor(s, B, slot, 'golden_dome').ok, false);
  grantPurchase(s, 'supporter_pack', 't'); assert.ok(owns(s, 'supporter_pack')); assert.equal(packDecor(s).length, 2);
  assert.ok(placeDecor(s, B, slot, 'golden_dome').ok); assert.equal(s.ledger.wallet.coins, coins); assert.equal(s.ledger.bought, 800);
  grantPurchase(s, 'starter_pack', 'a'); assert.equal(grantPurchase(s, 'starter_pack', 'b'), 'known'); assert.equal(s.ledger.bought, 1100);
});
test('Supporter Pack: 800 Crystals and an egg pack, Abyssal or better, for the town the player is in; once only', () => {
  const s = fresh(), had = s.ledger.wallet.crystals, bag = s.eggs.length, abyssal = rarityIndex('ABYSSAL'), p = productDef('supporter_pack')!;
  assert.equal(abyssal, 9); assert.deepEqual([p.crystals, p.eggs, p.decor, p.guide], [800, { n: EGG_PACK.eggs, atLeast: abyssal }, ['golden_dome', 'crystal_dome'], '$4.99']);
  assert.equal(grantPurchase(s, 'supporter_pack', 't1', 1, B), 'granted'); assert.equal(s.ledger.wallet.crystals, had + 800);
  const eggs = s.eggs.slice(bag); assert.equal(eggs.length, 3);
  for (const e of eggs) assert.deepEqual([e.biome, e.atLeast, e.source, e.prize, e.winter], [B, abyssal, 'pack', undefined, undefined]);
  assert.equal(new Set(s.eggs.map(e => e.id)).size, s.eggs.length); assert.deepEqual(validate(s), []);
  assert.equal(grantPurchase(s, 'supporter_pack', 't2', 1, B), 'known'); assert.equal(s.eggs.length, bag + 3); assert.equal(s.ledger.wallet.crystals, had + 800);   // a second receipt (a restore) gives nothing more
  // the first hatchery of the game still hatches what the egg promises
  const slots = s.biomes[B].hatchery.slots; slots[0] = null; assert.ok(incubate(s, B, 0, eggs[0].id).ok); assert.ok(slots[0]!.tier >= abyssal); assert.equal(s.eggs.length, bag + 2);
  // nobody says where (a purchase replayed from the cloud): the newest open town. A locked town is never used.
  const t = fresh(); t.biomes.petal_creek.unlocked = true; grantPurchase(t, 'supporter_pack', 'x'); assert.ok(t.eggs.slice(-3).every(e => e.biome === 'petal_creek'));
  assert.equal(packEggTown(t, B), B); assert.equal(packEggTown(t, 'tide_lagoon'), 'petal_creek'); assert.equal(packEggTown(t, 'nowhere'), 'petal_creek');
  // a town whose Mochi are all home is passed over while another has some to find: paid eggs can always be warmed
  let n = 0; for (let tier = 0; tier < 12; tier++) for (const id of kindsOf(B, tier)) { const index = indicesFor(B, tier).find(i => speciesFor(B, tier, i).id === id)!, uid = `m_t${n++}`;
    t.mochi[uid] = { uid, index, speciesId: id, name: id, biome: B, tier, seed: n, attrs: { productivity: 1, construction: 1, speed: 1, luck: 0 }, specialty: 'gather', home: null, pinned: false, bornAt: 0, jobs: 0 }; }
  assert.equal(eggsLeft(t, B), false); assert.equal(packEggTown(t, B), 'petal_creek');
  t.biomes.petal_creek.unlocked = false; assert.equal(packEggTown(t, B), B);   // nowhere else to go: they wait in the bag
});
test('buying: saved first, then finished; packs can be bought again', async () => {
  const s = fresh(), store = new TestStore(), steps: string[] = [], told: string[] = [];
  const finish = store.finish.bind(store); store.finish = async (t, c) => { steps.push(`finish ${c}`); await finish(t, c); };
  const keeper = new Shopkeeper(store, b => { steps.push('save'); return grantTo(s)(b); }, id => told.push(id));
  assert.equal(await keeper.buy('crystals_150'), 'failed');   // no price from the store yet
  assert.equal(await keeper.open(), true); assert.equal(keeper.offers.has('remove_ads'), false);
  assert.equal(await keeper.buy('crystals_150'), 'bought'); assert.deepEqual(steps, ['save', 'finish true']); assert.equal(store.open.length, 0);
  assert.equal(await keeper.buy('crystals_150'), 'bought'); assert.equal(s.ledger.bought, 300);
  assert.equal(await keeper.buy('starter_pack'), 'bought'); assert.equal(await keeper.buy('starter_pack'), 'owned');
  assert.equal(s.ledger.bought, 600); assert.deepEqual(told, ['crystals_150', 'crystals_150', 'starter_pack']);
  const two = await Promise.all([keeper.buy('crystals_150'), keeper.buy('crystals_150')]); assert.deepEqual(two, ['bought', 'busy']);
});
test('crashes, slow payments and refusals never lose or double a purchase', async () => {
  const s = fresh(), store = new TestStore(); let disk = true;
  const keeper = new Shopkeeper(store, b => { if (!disk) return 'unsaved'; return grantTo(s)(b); }, () => {}); await keeper.open();
  disk = false; await keeper.buy('crystals_150'); assert.equal(s.ledger.bought, 0); assert.equal(store.open.length, 1);   // not saved: stays open
  disk = true; assert.equal(await keeper.restore(), 1); assert.equal(s.ledger.bought, 150); assert.equal(store.open.length, 0);
  const finish = store.finish; store.finish = async () => { throw new Error('offline'); };   // handed out, but the store never heard
  await keeper.buy('crystals_150'); assert.equal(s.ledger.bought, 300); assert.equal(store.open.length, 1);
  store.finish = finish; assert.equal(await keeper.restore(), 0); assert.equal(s.ledger.bought, 300); assert.equal(store.open.length, 0);
  store.next = 'pending'; assert.equal(await keeper.buy('crystals_500'), 'pending'); assert.equal(s.ledger.bought, 300);
  store.pay(); assert.equal(await keeper.restore(), 0); assert.equal(s.ledger.bought, 800);
  store.next = 'cancelled'; assert.equal(await keeper.buy('crystals_500'), 'cancelled'); assert.equal(s.ledger.bought, 800);
  const strict = new Shopkeeper(store, grantTo(s), () => {}, async () => false); await strict.open(); store.next = 'bought';
  await strict.buy('crystals_150'); assert.equal(s.ledger.bought, 800);   // a failed check hands out nothing
  store.offers = async () => { throw new Error('offline'); }; assert.equal(await new Shopkeeper(store, grantTo(s), () => {}).open(), false);
});
test('save v12 -> v13 keeps everything and counts all Crystals as earned', () => {
  const old = copy(fresh()) as unknown as Record<string, unknown> & { ledger: Record<string, unknown> }; delete old.store; delete old.ledger.bought; old.version = 12;
  (old.ledger.wallet as { crystals: number }).crystals = 77;
  const m = migrate(old); assert.equal(m.version, SAVE_VERSION); assert.deepEqual(validate(m), []); assert.equal(earnedCrystals(m.ledger), 77);
  grantPurchase(m, 'starter_pack', 'tok'); const disk = memoryStorage(); writeSave(disk, m, 5); const back = readSave(disk, 6).state;
  assert.deepEqual(back.store, { owned: ['starter_pack'], done: ['tok'] }); assert.equal(back.ledger.bought, 300);
});
test('the odds shown for the Supporter Pack are the ones its eggs hatch with', () => {
  const min = productDef('supporter_pack')!.eggs!.atLeast, biome = 'sprout_meadow';
  for (const level of [1, 25, 60]) {
    const s = fresh(); s.biomes[biome].hatchery.level = level; const odds = betterOdds(s, biome, min), seen = odds.map(() => 0), N = 1500;
    assert.ok(Math.abs(odds.reduce((a, x) => a + x, 0) - 1) < 1e-9); assert.ok(odds.slice(0, min).every(x => x === 0));
    for (let i = 0; i < N; i++) { s.eggs = [{ id: 'e', biome, source: 'pack', at: 0, atLeast: min }]; s.biomes[biome].hatchery.slots = s.biomes[biome].hatchery.slots.map(() => null); assert.ok(incubate(s, biome, 0, 'e').ok); seen[s.biomes[biome].hatchery.slots[0]!.tier]++; }
    odds.forEach((p, t) => assert.ok(Math.abs(seen[t] / N - p) < 0.06, `level ${level}, rarity ${t}: ${seen[t] / N} for ${p}`));
  }
});
test('the App Store has its own ids for the one-time packs; the game and Google Play never see them', async () => {
  for (const [name, id] of [['AppleStore', 'supporter_pack_once'], ['PlayStore', 'supporter_pack']] as const) {
    const s = fresh(), asked: string[][] = [], bought: string[] = [], done: string[] = [], item = { id, token: 'one', quantity: 1, pending: false };
    let owned: (typeof item)[] = [], hear: (d: { items: (typeof item)[] }) => void = () => {};
    const store = new AppStore(name, {
      offers: async o => { asked.push(o.ids); return { items: o.ids.map(i => ({ id: i, price: '$1' })) }; },
      buy: async o => { bought.push(o.id); owned = [item]; return { answer: 'bought', items: [item] }; },
      owned: async () => ({ items: owned }), finish: async o => { done.push(`${o.token} ${o.consume}`); }, addListener: async (_e, fn) => { hear = fn; } });
    const keeper = new Shopkeeper(store, grantTo(s), () => {}); assert.ok(await keeper.open());
    assert.ok(asked[0].includes(id) && asked[0].includes('crystals_150')); assert.equal(asked[0].includes('supporter_pack'), name === 'PlayStore');
    assert.ok(keeper.offers.has('supporter_pack') && keeper.offers.has('starter_pack'));
    assert.equal(await keeper.buy('supporter_pack'), 'bought'); assert.deepEqual(bought, [id]); assert.ok(owns(s, 'supporter_pack')); assert.equal(s.ledger.bought, 800);
    hear({ items: [item] }); assert.equal(await keeper.restore(), 0); assert.equal(s.ledger.bought, 800); assert.ok(done.length && done.every(d => d === 'one false'));
    // a new phone: Restore purchases brings it back
    const t = fresh(); assert.equal(await new Shopkeeper(store, grantTo(t), () => {}).restore(), 1); assert.ok(owns(t, 'supporter_pack'));
  }
  for (const p of PRODUCTS) assert.equal(fromAppleId(appleId(p.id)), p.id);
});
