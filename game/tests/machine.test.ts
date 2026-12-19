// Lucky Mochi Machine: when it opens, spins, exact odds, prize eggs, choosing an egg, save migration.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advance, bagFor, claim, incubate, newGame, ownedSpecies, SAVE_VERSION, type GameState } from '../src/game/economy.ts';
import { buildMachine, buySpin, freeSpins, machineStage, prizes, spin, spinsLeft } from '../src/game/machine.ts';
import { MACHINE } from '../src/data/machine.ts';
import { indicesFor, speciesFor } from '../src/data/roster.ts';
import { memoryStorage, migrate, readSave, validate, writeSave } from '../src/game/save.ts';

const B = 'sprout_meadow', DAY = 86400, T0 = 40 * DAY + 100;
function withMochi(n: number, seed = 5): GameState {
  const s = newGame(T0, seed); s.eggs = [];
  for (let k = 0; k < n; k++) { const i = indicesFor(B, 0)[k], sp = speciesFor(B, 0, i), uid = `m_x${k}`;
    s.mochi[uid] = { uid, index: i, speciesId: sp.id, name: sp.name, biome: B, tier: 0, seed: k, attrs: { productivity: 1, construction: 1, speed: 1, luck: 0 }, specialty: 'gather', home: null, pinned: false, bornAt: T0, jobs: 0 }; }
  return s;
}
function ready(seed = 5): GameState { const s = withMochi(20, seed); s.ledger.wallet.coins = 1e6; assert.ok(buildMachine(s).ok); advance(s, T0 + MACHINE.buildSec); return s; }

test('machine: opens at 20 Mochi, costs coins once, and is ready after its build time', () => {
  const few = withMochi(19); few.ledger.wallet.coins = 1e6;
  assert.equal(machineStage(few), 'locked'); assert.equal(buildMachine(few).ok, false); assert.equal(few.ledger.wallet.coins, 1e6);
  const s = withMochi(20); s.ledger.wallet.coins = MACHINE.cost - 1; assert.equal(buildMachine(s).ok, false);
  s.ledger.wallet.coins = MACHINE.cost; assert.ok(buildMachine(s).ok); assert.equal(s.ledger.wallet.coins, 0);
  assert.equal(machineStage(s), 'building'); assert.equal(spinsLeft(s), 0); assert.equal(spin(s, B), null); assert.equal(buildMachine(s).ok, false);
  advance(s, T0 + MACHINE.buildSec); assert.equal(machineStage(s), 'ready');
});
test('machine: one free spin a day, missed days do not pile up, and a reload does not give another', () => {
  let s = ready(); assert.equal(freeSpins(s), 1);
  assert.equal(spin(s, B)!.free, true); assert.equal(spin(s, B), null);
  const store = memoryStorage(); writeSave(store, s, T0); s = readSave(store, T0).state; assert.equal(spin(s, B), null);
  advance(s, T0 + 5 * DAY); assert.equal(spinsLeft(s), 1); assert.ok(spin(s, B)); assert.equal(spin(s, B), null);
});
test('machine: bought spins cost Crystals only when bought, wait in the save, and follow the free one', () => {
  let s = ready(); const c = () => s.ledger.wallet.crystals;
  s.ledger.wallet.crystals = MACHINE.spinCrystals - 1; assert.equal(buySpin(s).ok, false); assert.equal(c(), MACHINE.spinCrystals - 1);
  s.ledger.wallet.crystals = MACHINE.spinCrystals; assert.ok(buySpin(s).ok); assert.equal(c(), 0); assert.equal(spinsLeft(s), 2);
  const store = memoryStorage(); writeSave(store, s, T0); s = readSave(store, T0).state;
  assert.equal(spin(s, B)!.free, true); assert.equal(spin(s, B)!.free, false); assert.equal(spin(s, B), null); assert.equal(s.machine.bought, 0);
});
test('machine: every spin puts exactly the Mochi it shows into the bag, and that egg hatches it', () => {
  const s = ready(); s.biomes[B].hatchery.level = 10; s.biomes[B].hatchery.slots = [null, null];
  s.machine.bought = 1; const before = { ...s.biomes[B].hatchery.pity }, shown = prizes(s, B).map(p => p.species.id), a = spin(s, B)!;
  assert.ok(shown.includes(a.prize.species.id)); assert.equal(bagFor(s, B).length, 1);
  assert.ok(ownedSpecies(s, B).has(a.prize.species.id)); assert.ok(!prizes(s, B).some(p => p.species.id === a.prize.species.id), 'the list moves on to another Mochi');
  s.biomes[B].territories.push('east_glade'); const coins = s.ledger.wallet.coins;
  assert.ok(incubate(s, B, 0, a.egg.id).ok); assert.equal(s.ledger.wallet.coins, coins); assert.equal(s.eggs.length, 0);
  const slot = s.biomes[B].hatchery.slots[0]!; assert.equal(slot.speciesId, a.prize.species.id); assert.deepEqual(s.biomes[B].hatchery.pity, before);
  advance(s, slot.readyAt); const m = claim(s, B, 0)!; assert.equal(m.speciesId, a.prize.species.id); assert.equal(m.tier, a.prize.tier);
});
test('machine: ten prizes, Rare to Glitched Encrypted, new ones first, with odds that add up and come true', () => {
  const s = ready(), list = prizes(s, B);
  assert.deepEqual(list.map(p => p.tier), [2, 3, 4, 5, 6, 7, 8, 9, 10, 11]); assert.ok(Math.abs(list.reduce((a, p) => a + p.chance, 0) - 1) < 1e-9);
  assert.ok(list.every(p => p.isNew)); assert.deepEqual(prizes(s, B), list, 'the list holds still');
  advance(s, s.clock.simNow + DAY); assert.notDeepEqual(prizes(s, B).map(p => p.species.id), list.map(p => p.species.id));
  const n = Array(12).fill(0), N = 12000; for (let i = 0; i < N; i++) { s.machine.bought = 1; n[spin(s, B)!.prize.tier]++; s.eggs = []; }
  MACHINE.odds.forEach((p, t) => assert.ok(Math.abs(n[t] / N - p) < 0.004 + 3.5 * Math.sqrt(p * (1 - p) / N), `tier ${t}: ${n[t] / N} vs ${p}`));
});
test('bag: the player chooses the egg, the hatchery only hatches; a wrong egg changes nothing', () => {
  const s = withMochi(1); s.ledger.wallet.coins = 1e6;
  for (const id of ['egg_a', 'egg_b']) s.eggs.push({ id, biome: B, source: 'drop', at: T0 });
  s.eggs.push({ id: 'egg_c', biome: 'petal_creek', source: 'drop', at: T0 });
  assert.equal(incubate(s, B, 0, 'egg_c').ok, false); assert.equal(incubate(s, B, 0, 'nope').ok, false); assert.equal(s.eggs.length, 3); assert.equal(s.ledger.wallet.coins, 1e6);
  assert.ok(incubate(s, B, 0, 'egg_b').ok); assert.deepEqual(s.eggs.map(e => e.id), ['egg_a', 'egg_c']); assert.equal(s.ledger.wallet.coins, 1e6);
  s.biomes[B].hatchery.slots = [null]; s.eggs = s.eggs.filter(e => e.biome !== B); assert.equal(incubate(s, B, 0).ok, false, 'the hatchery sells nothing'); assert.equal(s.ledger.wallet.coins, 1e6);
});
test('migration v9 -> v10 adds an unbuilt machine and leaves everything else alone', () => {
  const s = withMochi(3), old = JSON.parse(JSON.stringify(s)); delete old.machine; old.version = 9;
  const m = migrate(old); assert.equal(m.version, SAVE_VERSION); assert.deepEqual(validate(m), []);
  assert.deepEqual(m, JSON.parse(JSON.stringify(s)));
});
