import test from 'node:test';
import assert from 'node:assert/strict';
import { VENDING, vendItem } from '../src/data/vending.ts';
import { advance, incomePerHour, newGame, SAVE_VERSION, type GameState } from '../src/game/economy.ts';
import { canPay, coinPrice, freeItem, vendBuy, vendFreeLeft, vendGives, vendSlots } from '../src/game/vending.ts';
import { creditBought, earnedCrystals } from '../src/game/ledger.ts';
import { DAY } from '../src/game/goals.ts';
import { MIN_COINS_PER_MINUTE } from '../src/data/goals.ts';
import { INGREDIENTS } from '../src/data/kitchen.ts';
import { memoryStorage, migrate, readSave, validate, writeSave } from '../src/game/save.ts';

const T0 = 1_700_000_000_000, B = 'sprout_meadow';
const rich = (): GameState => { const s = newGame(T0); s.ledger.wallet.coins = 1e12; s.ledger.wallet.crystals = 500; return s; };

test('the shelf: twelve packs, every one can be bought some way, ids are unique', () => {
  const s = rich(), slots = vendSlots(s, B);
  assert.equal(slots.length, 12); assert.equal(new Set(VENDING.items.map(i => i.id)).size, 12);
  for (const o of slots) { assert.ok(o.coins !== null || o.crystals !== null); assert.equal(o.wait, 0); assert.ok(vendGives(o.item).length > 3); assert.ok(o.item.restockSec >= 3600); assert.ok(o.item.stock > 1); assert.equal(o.left, o.item.stock); }
  assert.equal(slots.filter(o => o.free).length, 1); assert.ok(VENDING.items.findIndex(i => i.id === freeItem(s, B)) < VENDING.freeFrom);
  const it = vendItem('candy')!; assert.equal(coinPrice(s, it), Math.max(MIN_COINS_PER_MINUTE * it.minutes!, Math.round(incomePerHour(s) * it.minutes! / 60)));
});

test('one free pack a day, and it changes with the day', () => {
  const s = rich(), free = freeItem(s, B), coins = s.ledger.wallet.coins, gems = s.ledger.wallet.crystals;
  assert.equal(vendFreeLeft(s), 1);
  const other = VENDING.items.find(i => i.id !== free)!.id; assert.deepEqual(vendBuy(s, B, other, 'free'), { ok: false, why: 'Not free today' });
  assert.ok(vendBuy(s, B, free, 'free').ok); assert.equal(vendFreeLeft(s), 0);
  assert.equal(s.ledger.wallet.coins, coins);
  assert.equal(s.ledger.wallet.crystals, gems); assert.ok(vendSlots(s, B).every(o => !o.free));
  advance(s, s.clock.simNow + DAY); assert.equal(vendFreeLeft(s), 1); assert.equal(vendSlots(s, B).filter(o => o.free).length, 1);
  const seen = new Set<string>(); for (let d = 0; d < 40; d++) { seen.add(freeItem(s, B)); advance(s, s.clock.simNow + DAY); } assert.ok(seen.size >= 4);
});

test('paying: coins or earned Crystals, the right amount, never both', () => {
  const s = rich(), slot = () => vendSlots(s, B).find(o => o.item.id === 'fruit_basket')!, price = slot().coins!, coins = s.ledger.wallet.coins;
  const r = vendBuy(s, B, 'fruit_basket', 'coins'); assert.ok(r.ok && r.got.fruit.common === 4);
  assert.equal(s.ledger.wallet.coins, coins - price); assert.equal(s.fruit.common, 4); assert.equal(s.ledger.wallet.crystals, 500);
  assert.equal(slot().left, 3); assert.equal(slot().wait, 0); assert.ok(canPay(s, slot(), 'coins'));
  assert.ok(vendBuy(s, B, 'gift_box', 'crystals').ok); assert.equal(s.ledger.wallet.crystals, 485); assert.equal(s.eggs.at(-1)!.atLeast, 2);
  assert.ok(VENDING.items.every(i => i.give.kind !== 'coins'), 'no coins sold here'); assert.deepEqual(vendBuy(s, B, 'crystal_jar', 'crystals'), { ok: false, why: 'Not sold for Crystals' });
  assert.ok(vendBuy(s, B, 'crystal_jar', 'coins').ok); assert.equal(s.ledger.wallet.crystals, 495);
  const poor = newGame(T0); poor.ledger.wallet.coins = 0; assert.deepEqual(vendBuy(poor, B, 'star_bag', 'coins'), { ok: false, why: 'Not enough coins' });
  poor.ledger.wallet.crystals = 0; creditBought(poor.ledger, 100); assert.equal(earnedCrystals(poor.ledger), 0);
  assert.deepEqual(vendBuy(poor, B, 'star_bag', 'crystals'), { ok: false, why: 'Not enough earned Crystals' }); assert.equal(poor.ledger.wallet.crystals, 100);
  assert.deepEqual(vendBuy(s, 'nowhere', 'candy', 'coins'), { ok: false, why: 'Not sold here' }); assert.deepEqual(vendBuy(s, B, 'nothing', 'coins'), { ok: false, why: 'Not sold here' });
});

test('what the packs give', () => {
  const s = rich(), mine = INGREDIENTS.filter(i => i.biome === B).map(i => i.id);
  for (const id of mine) s.kitchen.pantry[id] = 50; s.kitchen.pantry[mine[2]] = 1;
  let r = vendBuy(s, B, 'snack_bag', 'coins'); assert.ok(r.ok && r.got.pantry[mine[2]] === 20); assert.equal(s.kitchen.pantry[mine[2]], 21);
  r = vendBuy(s, B, 'star_bag', 'coins'); assert.ok(r.ok && Object.keys(r.got.pantry).length === 3 && Object.values(r.got.pantry).every(n => n === 30));
  const eggs = s.eggs.length; r = vendBuy(s, B, 'egg_nest', 'coins'); assert.ok(r.ok && r.got.eggs.length === 3); assert.equal(s.eggs.length, eggs + 3); assert.equal(s.eggs.at(-1)!.atLeast, undefined);
  assert.ok(vendBuy(s, B, 'egg_nest_2', 'coins').ok); assert.equal(s.eggs.length, eggs + 6); assert.equal(vendSlots(s, B).filter(o => o.left === 3 && o.item.name === 'Egg bundle').length, 2, 'each lane has its own stock');
  assert.ok(vendBuy(s, B, 'glitch_candy', 'crystals').ok); assert.equal(s.fruit.glitched, 1); assert.ok(vendBuy(s, B, 'gold_candy', 'coins').ok); assert.equal(s.fruit.gold, 1);
  assert.ok(vendBuy(s, B, 'epic_box', 'coins').ok); assert.deepEqual(s.eggs.slice(-3).map(e => e.atLeast), [6, 6, 6]);
});

test('sold out until the countdown ends; each biome has its own shelf; the save keeps it', () => {
  const s = rich(), it = vendItem('candy')!;
  const slot = () => vendSlots(s, B).find(o => o.item.id === 'candy')!;
  for (let left = it.stock; left > 0; left--) { assert.equal(slot().left, left); assert.equal(slot().wait, 0, 'no timer while some are left'); assert.ok(vendBuy(s, B, 'candy', 'coins').ok); }
  assert.equal(slot().left, 0); assert.equal(slot().wait, it.restockSec); assert.equal(canPay(s, slot(), 'coins'), false); assert.deepEqual(vendBuy(s, B, 'candy', 'coins'), { ok: false, why: 'Sold out' });
  assert.equal(vendSlots(s, B).filter(o => o.free).length, 1); assert.notEqual(freeItem(s, B), 'candy');
  s.biomes.petal_creek = { ...s.biomes[B], unlocked: true }; assert.equal(vendSlots(s, 'petal_creek').find(o => o.item.id === 'candy')!.wait, 0);
  const store = memoryStorage(); writeSave(store, s, T0); const back = readSave(store, T0).state; assert.deepEqual(back.vend, s.vend); assert.deepEqual(validate(back), []);
  advance(s, s.clock.simNow + it.restockSec - 1); assert.equal(slot().wait, 1); advance(s, s.clock.simNow + 1); assert.equal(slot().wait, 0); assert.equal(slot().left, it.stock); assert.ok(vendBuy(s, B, 'candy', 'coins').ok); assert.equal(slot().left, it.stock - 1); assert.equal(s.vend.buys, it.stock + 1);
  const old = JSON.parse(JSON.stringify(newGame(T0))); delete old.vend; old.version = 15;
  const up = migrate(old); assert.equal(up.version, SAVE_VERSION); assert.deepEqual(up.vend, { day: -1, used: 0, buys: 0, lanes: {} }); assert.deepEqual(validate(up), []);
});
