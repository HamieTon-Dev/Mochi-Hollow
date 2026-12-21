// The three machines: when they switch on, what is free, and what the old slot machine leaves behind in a save.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { incubate, newGame, SAVE_VERSION, type GameState } from '../src/game/economy.ts';
import { clawWaiting, machineFree, machinesOpen } from '../src/game/machines.ts';
import { MACHINE_KINDS, MACHINES } from '../src/data/machines.ts';
import { CAPSULES } from '../src/data/capsules.ts';
import { turnCapsule } from '../src/game/capsules.ts';
import { buyClawPlay, startClaw } from '../src/game/claw.ts';
import { freeItem, vendBuy } from '../src/game/vending.ts';
import { earnedCrystals } from '../src/game/ledger.ts';
import { indicesFor, speciesFor } from '../src/data/roster.ts';
import { migrate, validate } from '../src/game/save.ts';

const B = 'sprout_meadow', DAY = 86400, T0 = 40 * DAY + 100;
function withMochi(n: number, seed = 5): GameState {
  const s = newGame(T0, seed); s.eggs = [];
  for (let k = 0; k < n; k++) { const i = indicesFor(B, 0)[k], sp = speciesFor(B, 0, i), uid = `m_x${k}`;
    s.mochi[uid] = { uid, index: i, speciesId: sp.id, name: sp.name, biome: B, tier: 0, seed: k, attrs: { productivity: 1, construction: 1, speed: 1, luck: 0 }, specialty: 'gather', home: null, pinned: false, bornAt: T0, jobs: 0 }; }
  return s;
}

test('machines: asleep until 20 Mochi, then each has its free go and says when the next one comes', () => {
  const few = withMochi(MACHINES.needMochi - 1); assert.equal(machinesOpen(few), false); for (const k of MACHINE_KINDS) assert.equal(machineFree(few, k).n, 0);
  const s = withMochi(MACHINES.needMochi); assert.ok(machinesOpen(s)); assert.deepEqual(MACHINE_KINDS.map(k => machineFree(s, k).n), [5, 1, 1, 10]);
  assert.ok(turnCapsule(s, B, 'free').ok); assert.deepEqual(machineFree(s, 'capsule'), { n: 4, wait: CAPSULES.freeEverySec });
  assert.ok(vendBuy(s, B, freeItem(s, B), 'free').ok); const v = machineFree(s, 'mart'); assert.equal(v.n, 0); assert.ok(v.wait > 0 && v.wait <= DAY);
  assert.equal(clawWaiting(s), false); assert.ok(startClaw(s, B)); assert.equal(machineFree(s, 'claw').n, 0); assert.ok(clawWaiting(s), 'a started play waits');
  s.claw.play = null; assert.equal(clawWaiting(s), false); s.ledger.wallet.crystals = 10; s.ledger.bought = 0; assert.ok(buyClawPlay(s).ok); assert.ok(clawWaiting(s));
  s.mochi = {}; assert.ok(machinesOpen(s), 'once used, they stay on');
});
test('bag: the player chooses the egg, the hatchery only hatches; a wrong egg changes nothing', () => {
  const s = withMochi(1); s.ledger.wallet.coins = 1e6;
  for (const id of ['egg_a', 'egg_b']) s.eggs.push({ id, biome: B, source: 'drop', at: T0 });
  s.eggs.push({ id: 'egg_c', biome: 'petal_creek', source: 'drop', at: T0 });
  assert.equal(incubate(s, B, 0, 'egg_c').ok, false); assert.equal(incubate(s, B, 0, 'nope').ok, false); assert.equal(s.eggs.length, 3); assert.equal(s.ledger.wallet.coins, 1e6);
  assert.ok(incubate(s, B, 0, 'egg_b').ok); assert.deepEqual(s.eggs.map(e => e.id), ['egg_a', 'egg_c']); assert.equal(s.ledger.wallet.coins, 1e6);
  s.biomes[B].hatchery.slots = [null]; s.eggs = s.eggs.filter(e => e.biome !== B); assert.equal(incubate(s, B, 0).ok, false, 'the hatchery sells nothing'); assert.equal(s.ledger.wallet.coins, 1e6);
});
test('migration v9: an old save comes all the way without a slot machine', () => {
  const s = withMochi(3), old = JSON.parse(JSON.stringify(s)); old.version = 9;
  const m = migrate(old); assert.equal(m.version, SAVE_VERSION); assert.deepEqual(validate(m), []);
  assert.deepEqual(m, JSON.parse(JSON.stringify(s)));
});
test('migration v17 -> v18 pays the slot machine back: its price and spins that were bought, as earned Crystals', () => {
  const base = JSON.parse(JSON.stringify(withMochi(20))), was = { ...base.ledger.wallet }; base.version = 17;
  const built = migrate({ ...structuredClone(base), machine: { readyAt: T0, day: 3, used: 1, bought: 4, spins: 9 } }), none = migrate({ ...structuredClone(base), machine: { readyAt: null, day: -1, used: 0, bought: 0, spins: 0 } });
  assert.equal(built.ledger.wallet.crystals, was.crystals + 40); assert.equal(built.ledger.wallet.coins, was.coins + 2500); assert.equal(earnedCrystals(built.ledger), earnedCrystals(none.ledger) + 40);
  assert.deepEqual(none.ledger.wallet, was); for (const m of [built, none]) { assert.ok(!('machine' in m)); assert.deepEqual(validate(m), []); }
});
