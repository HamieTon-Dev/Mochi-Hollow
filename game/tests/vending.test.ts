import test from 'node:test';
import assert from 'node:assert/strict';
import { VENDING, vendItem } from '../src/data/vending.ts';
import { advance, incomePerHour, newGame, SAVE_VERSION, type GameState } from '../src/game/economy.ts';
import { canPay, coinPrice, freeItem, lanePack, packFreeWait, vendBuy, vendFreeLeft, vendGives, vendSlots } from '../src/game/vending.ts';
import { familyOfEgg } from '../src/data/families.ts';
import { creditBought, earnedCrystals } from '../src/game/ledger.ts';
import { DAY } from '../src/game/goals.ts';
import { MIN_COINS_PER_MINUTE } from '../src/data/goals.ts';
import { INGREDIENTS } from '../src/data/kitchen.ts';
import { memoryStorage, migrate, readSave, validate, writeSave } from '../src/game/save.ts';

const T0 = 1_700_000_000_000, B = 'sprout_meadow';
/** Today's free treat: the card lanes have a free pack of their own. */
const daily = (o: { free: boolean; pack?: number }) => o.free && o.pack === undefined;
const rich = (): GameState => { const s = newGame(T0); s.ledger.wallet.coins = 1e12; s.ledger.wallet.crystals = 500; return s; };

test('the shelf: twelve packs, every one can be bought some way, ids are unique', () => {
  const s = rich(), slots = vendSlots(s, B);
  assert.equal(slots.length, 12); assert.equal(new Set(VENDING.items.map(i => i.id)).size, 12);
  for (const o of slots) { assert.ok(o.coins !== null || o.crystals !== null); assert.equal(o.wait, 0); assert.ok(vendGives(o.item).length > 3); assert.ok(o.item.restockSec >= 1800); assert.ok(o.item.stock > 1); assert.equal(o.left, o.item.stock); }
  assert.equal(slots.filter(daily).length, 1); assert.ok(VENDING.items.findIndex(i => i.id === freeItem(s, B)) < VENDING.freeFrom);
  const it = vendItem('candy')!; assert.equal(coinPrice(s, it), Math.max(MIN_COINS_PER_MINUTE * it.minutes!, Math.round(incomePerHour(s) * it.minutes! / 60)));
});

test('one free pack a day, and it changes with the day', () => {
  const s = rich(), free = freeItem(s, B), coins = s.ledger.wallet.coins, gems = s.ledger.wallet.crystals;
  assert.equal(vendFreeLeft(s), 1);
  const other = VENDING.items.find(i => i.id !== free)!.id; assert.deepEqual(vendBuy(s, B, other, 'free'), { ok: false, why: 'Not free today' });
  assert.ok(vendBuy(s, B, free, 'free').ok); assert.equal(vendFreeLeft(s), 0);
  assert.equal(s.ledger.wallet.coins, coins);
  assert.equal(s.ledger.wallet.crystals, gems); assert.ok(vendSlots(s, B).filter(daily).length === 0);
  advance(s, s.clock.simNow + DAY); assert.equal(vendFreeLeft(s), 1); assert.equal(vendSlots(s, B).filter(daily).length, 1);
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
  const poor = newGame(T0); poor.ledger.wallet.coins = 0; assert.deepEqual(vendBuy(poor, B, 'snack_bag', 'coins'), { ok: false, why: 'Not enough coins' });
  poor.ledger.wallet.crystals = 0; creditBought(poor.ledger, 100); assert.equal(earnedCrystals(poor.ledger), 0);
  assert.deepEqual(vendBuy(poor, B, 'snack_bag', 'crystals'), { ok: false, why: 'Not enough earned Crystals' }); assert.equal(poor.ledger.wallet.crystals, 100);
  assert.deepEqual(vendBuy(s, 'nowhere', 'candy', 'coins'), { ok: false, why: 'Not sold here' }); assert.deepEqual(vendBuy(s, B, 'nothing', 'coins'), { ok: false, why: 'Not sold here' });
});

test('what the packs give', () => {
  const s = rich(), mine = INGREDIENTS.filter(i => i.biome === B).map(i => i.id);
  for (const id of mine) s.kitchen.pantry[id] = 50; s.kitchen.pantry[mine[2]] = 1;
  let r = vendBuy(s, B, 'snack_bag', 'coins'); assert.ok(r.ok && r.got.pantry[mine[2]] === 20); assert.equal(s.kitchen.pantry[mine[2]], 21);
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
  assert.equal(vendSlots(s, B).filter(daily).length, 1); assert.notEqual(freeItem(s, B), 'candy');
  s.biomes.petal_creek = { ...s.biomes[B], unlocked: true }; assert.equal(vendSlots(s, 'petal_creek').find(o => o.item.id === 'candy')!.wait, 0);
  const store = memoryStorage(); writeSave(store, s, T0); const back = readSave(store, T0).state; assert.deepEqual(back.vend, s.vend); assert.deepEqual(validate(back), []);
  advance(s, s.clock.simNow + it.restockSec - 1); assert.equal(slot().wait, 1); advance(s, s.clock.simNow + 1); assert.equal(slot().wait, 0); assert.equal(slot().left, it.stock); assert.ok(vendBuy(s, B, 'candy', 'coins').ok); assert.equal(slot().left, it.stock - 1); assert.equal(s.vend.buys, it.stock + 1);
  const old = JSON.parse(JSON.stringify(newGame(T0))); delete old.vend; old.version = 15;
  const up = migrate(old); assert.equal(up.version, SAVE_VERSION); assert.deepEqual(up.vend, { day: -1, used: 0, buys: 0, lanes: {} }); assert.deepEqual(validate(up), []);
});

test('card packs (owner, 2026-12-21): 8 in a lane, one free every 12 hours, two for 36 minutes of income (a tenth of the first price, owner 2026-12-23), the others 75 Crystals, a new filling every half hour', () => {
  const s = rich(); s.clock.simNow = 1800 * 1000 + 60; const it = vendItem('card_pack')!, lane = (id = 'card_pack') => vendSlots(s, B).find(o => o.item.id === id)!;
  assert.equal(VENDING.items.filter(i => i.give.kind === 'cards').length, 2); assert.equal(it.stock, 8); assert.equal(it.restockSec, 1800); assert.equal(it.crystals, 75); assert.equal(it.minutes, 36);
  assert.ok(!VENDING.items.some(i => i.id === 'star_bag' || i.id === 'gold_candy_2')); assert.equal(VENDING.items.filter(i => i.name === 'Golden candy').length, 1);
  let o = lane(); const kind = o.pack!; assert.equal(o.left, 8); assert.ok(o.free); assert.equal(o.coinLeft, 2); assert.equal(o.refill, 1740); assert.equal(o.coins, Math.max(MIN_COINS_PER_MINUTE * 36, Math.round(incomePerHour(s) * 36 / 60)));
  const coins = s.ledger.wallet.coins, gems = s.ledger.wallet.crystals, price = o.coins!;
  let r = vendBuy(s, B, 'card_pack', 'free'); assert.ok(r.ok && r.got.pack === kind); assert.deepEqual(s.cards.packs.map(p => [p.biome, p.kind]), [[B, kind]]); assert.equal(s.ledger.wallet.coins, coins);
  assert.equal(packFreeWait(s), 12 * 3600); assert.ok(!lane().free && !lane('card_pack_2').free, 'one free pack for both lanes'); assert.deepEqual(vendBuy(s, B, 'card_pack_2', 'free'), { ok: false, why: 'No free pack right now' });
  assert.ok(vendBuy(s, B, 'card_pack', 'coins').ok); assert.equal(lane().coinLeft, 1); assert.ok(vendBuy(s, B, 'card_pack', 'coins').ok); assert.equal(s.ledger.wallet.coins, coins - 2 * price);
  o = lane(); assert.equal(o.coins, null); assert.equal(o.coinLeft, 0); assert.equal(o.left, 5); assert.deepEqual(vendBuy(s, B, 'card_pack', 'coins'), { ok: false, why: 'Not sold for coins' }); assert.equal(lane('card_pack_2').coinLeft, 2, 'each lane has its own two');
  for (let i = 0; i < 5; i++) assert.ok(vendBuy(s, B, 'card_pack', 'crystals').ok); assert.equal(s.ledger.wallet.crystals, gems - 375); assert.equal(s.cards.packs.length, 8); assert.ok(s.cards.packs.every(p => p.kind === kind));
  o = lane(); assert.equal(o.left, 0); assert.equal(o.wait, 1740); assert.deepEqual(vendBuy(s, B, 'card_pack', 'crystals'), { ok: false, why: 'Sold out' }); assert.deepEqual(validate(s), []);
  const store = memoryStorage(); writeSave(store, s, T0); assert.deepEqual(readSave(store, T0).state.vend, s.vend);
  advance(s, s.clock.simNow + 1739); assert.equal(lane().left, 0); advance(s, s.clock.simNow + 1); o = lane(); assert.equal(o.left, 8); assert.equal(o.coinLeft, 2); assert.ok(o.coins !== null); assert.ok(!o.free); assert.equal(o.refill, 1800);
  advance(s, s.clock.simNow + 12 * 3600); assert.ok(lane().free && lane('card_pack_2').free); assert.ok(vendBuy(s, B, 'card_pack_2', 'free').ok); assert.equal(lane().coinLeft, 2, 'the free pack is none of the coin packs');
  // what stands in the lanes over a year of half hours
  const seen = [new Array(15).fill(0), new Array(15).fill(0)], two = vendItem('card_pack_2')!; let same = 0;
  for (let i = 0; i < 17520; i++) { s.clock.simNow += 1800; const a = lanePack(s, B, it), b = lanePack(s, B, two); seen[0][a]++; seen[1][b]++; if (a === b) same++; assert.equal(lanePack(s, B, it), a); assert.ok(b >= 2, 'the second lane is Rare or better'); }
  assert.ok(seen[0][0] > 7000 && seen[0][0] < 9000); assert.ok(seen[0].slice(12).reduce((x, n) => x + n, 0) > 1000); assert.ok(seen[0].every((n, k) => n > 0 || k > 8), `${seen[0]}`); assert.ok(same < 6000);
  assert.ok([12, 13, 14].every(k => familyOfEgg(k))); console.log('card lane 1 over a year:', seen[0].join(' ')); console.log('card lane 2 over a year:', seen[1].join(' '));
});
