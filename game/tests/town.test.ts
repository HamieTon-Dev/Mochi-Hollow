// The larger town: from biome level 25, for 12 hours of coins or 1,000 Crystals, once per biome.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { biomeLevel, incomePerHour, newGame, refreshProgress } from '../src/game/economy.ts';
import { decorIn, decorSlots, placeDecor } from '../src/game/goals.ts';
import { migrate, validate } from '../src/game/save.ts';
import { growTown, isWide, TOWN, townCost, townStage } from '../src/game/town.ts';
import { DECOR } from '../src/data/goals.ts';

const B = 'sprout_meadow';
const grow = (s: ReturnType<typeof newGame>, to: number) => { const b = s.biomes[B]; for (let i = 1; biomeLevel(s, B).level < to && i < 400; i++) { b.hatchery.level = Math.min(10, i); for (const x of Object.values(b.stations)) x.level = i; refreshProgress(s); } };
test('town: starts small, can grow from level 25', () => {
  const s = newGame(5e6, 3); assert.equal(isWide(s, B), false); assert.equal(townStage(s, B), 'locked'); s.ledger.wallet.crystals = 5000; s.ledger.wallet.coins = 1e30;
  assert.equal(growTown(s, B, 'crystals').ok, false); assert.equal(growTown(s, B, 'coins').ok, false); assert.equal(s.ledger.wallet.crystals, 5000);
  grow(s, TOWN.level); assert.equal(townStage(s, B), 'ready'); assert.equal(townStage(s, 'petal_creek'), 'locked');
});
test('town: the coin price is 12 hours of earnings; either price pays once', () => {
  for (const pay of ['coins', 'crystals'] as const) {
    const s = newGame(5e6, 3); grow(s, TOWN.level); const cost = townCost(s); assert.equal(cost, Math.max(1, Math.ceil(incomePerHour(s) * 12))); assert.equal(TOWN.hours, 12);
    s.ledger.wallet.coins = cost - 1; s.ledger.wallet.crystals = TOWN.crystals - 1; assert.equal(growTown(s, B, pay).ok, false); assert.equal(isWide(s, B), false); assert.equal(s.ledger.wallet.coins, cost - 1);
    s.ledger.wallet.coins = cost + 5; s.ledger.wallet.crystals = TOWN.crystals + 5; assert.ok(growTown(s, B, pay).ok); assert.deepEqual([s.ledger.wallet.coins, s.ledger.wallet.crystals], pay === 'coins' ? [5, 1005] : [cost + 5, 5]);
    assert.equal(townStage(s, B), 'large'); s.ledger.wallet.crystals = 9999; assert.equal(growTown(s, B, 'crystals').ok, false); assert.equal(s.ledger.wallet.crystals, 9999);
    const back = migrate(JSON.parse(JSON.stringify(s))); assert.deepEqual(validate(back), []); assert.ok(isWide(back, B)); assert.equal(isWide(back, 'petal_creek'), false);
  }
});
test('town: decorations stay when it grows, and more places open', () => {
  const s = newGame(5e6, 3); grow(s, TOWN.level); s.ledger.wallet.coins = 1e30; s.ledger.wallet.crystals = 1000; const spot = decorSlots(B, false).find(x => x.land === 'core')!;
  assert.ok(placeDecor(s, B, spot.id, DECOR[0].id).ok); const later = decorSlots(B, true).find(x => x.land === 'core' && !decorSlots(B, false).some(y => y.id === x.id))!; assert.equal(placeDecor(s, B, later.id, DECOR[0].id).ok, false);
  assert.ok(growTown(s, B, 'crystals').ok); assert.equal(decorIn(s, B).placed[spot.id], DECOR[0].id); assert.ok(decorSlots(B, true).some(x => x.id === spot.id)); assert.ok(placeDecor(s, B, later.id, DECOR[0].id).ok);
});
test('town: a broken size in a save is caught', () => { const s = newGame(5e6, 3); (s.biomes[B] as { wide?: unknown }).wide = 'yes'; assert.ok(validate(s).some(x => x.includes('town size'))); });
