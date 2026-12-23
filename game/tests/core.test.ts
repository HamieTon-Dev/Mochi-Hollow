// Core rules tests. Run: npm test
import { test } from 'node:test';
import { warm } from './helpers.ts';
import assert from 'node:assert/strict';
import { credit, debit, newLedger } from '../src/game/ledger.ts';
import { newClock, observe } from '../src/game/clock.ts';
import {
  advance, biomeLevel, capacity, claim, eggOdds, newGame, pinMochi, residents, syncToWall, unlockTerritory,
  upgradeHatchery, upgradeStation, workRate, workSeconds, activityAt, rhythmOf, crystalSkipCost, skipWithCrystals,
  freeBuilders, stationUpgradeSec, stationWorkers, SAVE_VERSION, nextEggOdds, pityLeft, isQuickHatch,
  type GameState,
} from '../src/game/economy.ts';
import { checksum, memoryStorage, migrate, readSave, validate, writeSave } from '../src/game/save.ts';
import { RARITIES } from '../src/data/rarity.ts';
import { artFor, indicesFor, INDEX_BIOME_SLOTS, speciesFor } from '../src/data/roster.ts';
import { CORE_SPECIES, EXTRA_SPECIES, SPECIES } from '../src/data/species.ts';
import { FAMILIES } from '../src/data/families.ts';
import { existsSync } from 'node:fs';
import { workstationDef, WORKSTATIONS } from '../src/data/workstations.ts';
import { BIOMES } from '../src/data/biomes.ts';
import { biomeScale } from '../src/data/biome_scale.ts';
import { eggPrice, hatcheryUpgradeCost, incomePerHour } from '../src/game/economy.ts';
import { PITY } from '../src/data/economy.ts';
import { coins as fmtCoins } from '../src/ui/format.ts';
import eggIndex from '../src/data/egg_index.json' with { type: 'json' };
import proposal from '../docs/roster_proposal.json' with { type: 'json' };

const B = 'sprout_meadow';
const fresh = (seed = 42): GameState => newGame(0, seed);
/** Hatch one egg immediately (test helper). */
function hatchOne(s: GameState, slot = 0) {
  assert.equal(warm(s, B, slot).ok, true);
  advance(s, s.biomes[B].hatchery.slots[slot]!.readyAt);
  return claim(s, B, slot)!;
}

// ------------------------------------------------------------------ currency
test('ledger: credit, debit, never negative', () => {
  const l = newLedger(10);
  assert.equal(debit(l, 'coins', 4), true);
  assert.equal(l.wallet.coins, 6);
  assert.equal(debit(l, 'coins', 7), false);
  assert.equal(l.wallet.coins, 6);
});
test('ledger: rejects invalid amounts', () => {
  const l = newLedger(10);
  for (const bad of [-1, NaN, Infinity]) { assert.equal(credit(l, 'coins', bad), false); assert.equal(debit(l, 'coins', bad), false); }
  assert.equal(l.wallet.coins, 10);
});
test('ledger: one-time grants are idempotent', () => {
  const l = newLedger(0);
  assert.equal(credit(l, 'coins', 100, 'offline_1'), true);
  assert.equal(credit(l, 'coins', 100, 'offline_1'), false);
  assert.equal(l.wallet.coins, 100);
});
test('large numbers keep precision in normal ranges and format', () => {
  const l = newLedger(0);
  credit(l, 'coins', 1e12); credit(l, 'coins', 1);
  assert.equal(l.wallet.coins, 1e12 + 1);
  assert.equal(fmtCoins(1500), '1.50K');
  assert.equal(fmtCoins(2.5e9), '2.50B');
  assert.equal(fmtCoins(1e15), '1.00e15');   // owner rule: scientific past 999T
});

// ------------------------------------------------------------------ data integrity
test('rarity: 12 legacy tiers, 2x per tier, top = 2048x', () => {
  assert.deepEqual(RARITIES.map(r => r.id), eggIndex.tiers);
  assert.equal(RARITIES[11].production / RARITIES[0].production, 2048);
});
test('egg index: every legacy index maps to exactly one biome slot', () => {
  const all = INDEX_BIOME_SLOTS.flatMap(b => RARITIES.flatMap((_, t) => indicesFor(b, t)));
  assert.equal(new Set(all).size, all.length);
  assert.equal(all.filter(i => i < 10000).length, 2222);
  assert.equal(all.length, 2222 + Object.values(EXTRA_SPECIES).flat().length + BIOMES.length);   // and ReaderGecko's number in each town that is in the game
  assert.equal(all.filter(i => i >= 150000).length, BIOMES.length);
});
test('odds: normalised, gated tiers are zero at low hatchery level', () => {
  const o = eggOdds(1);
  assert.ok(Math.abs(o.reduce((a, b) => a + b, 0) - 1) < 1e-9);
  assert.equal(o[11], 0);
  assert.ok(eggOdds(30)[11] > 0);
});

// ------------------------------------------------------------------ eggs
test('new game: starter egg, no Mochi, berry patch built', () => {
  const s = fresh();
  assert.equal(s.eggs.length, 1);
  assert.equal(Object.keys(s.mochi).length, 0);
  assert.equal(s.biomes[B].stations.p_berry.level, 1);
});
test('incubation: starter egg is free, outcome committed at start', () => {
  const s = fresh();
  const coins = s.ledger.wallet.coins;
  assert.equal(warm(s, B, 0).ok, true);
  assert.equal(s.ledger.wallet.coins, coins);
  const inc = s.biomes[B].hatchery.slots[0]!;
  assert.ok(indicesFor(B, inc.tier).includes(inc.index));
});
test('hatch outcome survives save/reload (no re-roll)', () => {
  const s = fresh(); warm(s, B, 0);
  const before = { ...s.biomes[B].hatchery.slots[0]! };
  const store = memoryStorage(); writeSave(store, s, 0);
  const loaded = readSave(store, 0).state;
  assert.deepEqual(loaded.biomes[B].hatchery.slots[0], before);
  advance(loaded, before.readyAt);
  const m = claim(loaded, B, 0)!;
  assert.equal(m.index, before.index); assert.equal(m.tier, before.tier);
});
test('hatch grants exactly once and not early', () => {
  const s = fresh(); warm(s, B, 0);
  assert.equal(claim(s, B, 0), null);
  advance(s, s.biomes[B].hatchery.slots[0]!.readyAt);
  assert.ok(claim(s, B, 0));
  assert.equal(claim(s, B, 0), null);
  assert.equal(Object.keys(s.mochi).length, 1);
});
test('simultaneous incubation in multiple slots', () => {
  const s = fresh(); s.ledger.wallet.coins = 1e9;
  s.biomes[B].hatchery.slots = [null, null, null]; s.biomes[B].hatchery.level = 6;
  for (const i of [0, 1, 2]) assert.equal(warm(s, B, i).ok, true);
  advance(s, Math.max(...s.biomes[B].hatchery.slots.map(x => x!.readyAt)));
  for (const i of [0, 1, 2]) assert.ok(claim(s, B, i));
  assert.equal(Object.keys(s.mochi).length, 3);
});
test('population cap blocks new eggs', () => {
  const s = fresh(); s.ledger.wallet.coins = 1e12;
  const cap = capacity(s.biomes[B]);
  for (let i = 0; i < cap; i++) hatchOne(s);
  assert.equal(residents(s, B).length, cap);
  const r = warm(s, B, 0);
  assert.equal(r.ok, false);
});
test('invalid inputs are rejected', () => {
  const s = fresh();
  assert.equal(warm(s, 'nope', 0).ok, false);
  assert.equal(warm(s, B, 9).ok, false);
  assert.equal(warm(s, 'petal_creek', 0).ok, false);   // locked
  assert.equal(upgradeStation(s, B, 'p_nope').ok, false);
});

// ------------------------------------------------------------------ production
test('rhythm: work seconds integral matches sampling, Mochi are desynchronised', () => {
  const seed = 123456;
  let sampled = 0;
  for (let t = 1000; t < 1000 + 7200; t++) if (activityAt(seed, t + 0.5).act === 'work') sampled++;
  assert.ok(Math.abs(workSeconds(seed, 1000, 8200) - sampled) <= 2);
  const acts = new Set([1, 2, 3, 4, 5, 6, 7, 8].map(k => activityAt(k * 7919, 5000).act));
  assert.ok(acts.size >= 2, 'eight Mochi should not all be doing the same thing');
  assert.ok(rhythmOf(seed).cycle > 0);
});
test('production: income equals rate x work seconds; rarity scales it', () => {
  const s = fresh(); const m = hatchOne(s);
  const t0 = s.clock.simNow, rate = workRate(s, m);
  assert.ok(rate > 0, 'first Mochi auto-employed at berry patch');
  const before = s.ledger.wallet.coins;
  advance(s, t0 + 3600);
  assert.ok(Math.abs(s.ledger.wallet.coins - before - rate * workSeconds(m.seed, t0, t0 + 3600)) < 1e-6);
  const r0 = workRate(s, m); m.tier += 3;
  assert.ok(Math.abs(workRate(s, m) / r0 - 8) < 1e-9);
});
test('pinning: manual override keeps a seat, unpin returns to auto', () => {
  const s = fresh(); const m = hatchOne(s);
  assert.equal(pinMochi(s, m.uid, `${B}:p_berry`).ok, true);
  assert.equal(m.pinned, true);
  assert.equal(pinMochi(s, m.uid, `${B}:p_flower`).ok, false);  // not built yet
  assert.equal(pinMochi(s, m.uid, null).ok, true);
  assert.equal(m.pinned, false);
});

// ------------------------------------------------------------------ construction / upgrades
test('station build and upgrade complete on time', () => {
  const s = fresh(); s.ledger.wallet.coins = 1e9; s.biomes[B].bestScore = 1e9;
  assert.equal(upgradeStation(s, B, 'p_flower').ok, true);
  const t = s.biomes[B].stations.p_flower.timer!;
  advance(s, t.endsAt - 1);
  assert.equal(s.biomes[B].stations.p_flower.level, 0);
  advance(s, t.endsAt);
  assert.equal(s.biomes[B].stations.p_flower.level, 1);
});
test('hatchery upgrade adds slots', () => {
  const s = fresh(); s.ledger.wallet.coins = 1e9;
  upgradeHatchery(s, B); advance(s, s.biomes[B].hatchery.timer!.endsAt);
  upgradeHatchery(s, B); advance(s, s.biomes[B].hatchery.timer!.endsAt);
  assert.equal(s.biomes[B].hatchery.level, 3);
  assert.equal(s.biomes[B].hatchery.slots.length, 2);
});
test('territory unlock adds plots and capacity', () => {
  const s = fresh(); s.ledger.wallet.coins = 1e9; s.biomes[B].bestScore = 1e9;
  const cap = capacity(s.biomes[B]);
  assert.equal(unlockTerritory(s, B, 'east_glade').ok, true);
  assert.ok(capacity(s.biomes[B]) > cap);
  assert.ok(s.biomes[B].stations.p_mill);
  assert.equal(unlockTerritory(s, B, 'east_glade').ok, false);
});
test('crystal skip needs explicit matching price and never goes negative', () => {
  const s = fresh(); s.ledger.wallet.coins = 1e9; s.biomes[B].bestScore = 1e9;
  upgradeStation(s, B, 'p_flower');
  const t = s.biomes[B].stations.p_flower.timer!;
  const cost = crystalSkipCost(t.endsAt - s.clock.simNow);
  s.ledger.wallet.crystals = 0;
  assert.equal(skipWithCrystals(s, t, cost).ok, false);           // no crystals
  s.ledger.wallet.crystals = cost;
  assert.equal(skipWithCrystals(s, t, cost + 1).ok, false);       // stale price
  assert.equal(skipWithCrystals(s, t, cost).ok, true);
  assert.equal(s.ledger.wallet.crystals, 0);
});

// ------------------------------------------------------------------ progression
test('biome level is permanent (high-water mark)', () => {
  const s = fresh(); s.ledger.wallet.coins = 1e12;
  for (let i = 0; i < 10; i++) hatchOne(s);
  const lv = biomeLevel(s, B).level;
  for (const k of Object.keys(s.mochi)) delete s.mochi[k];
  advance(s, s.clock.simNow + 10);
  assert.equal(biomeLevel(s, B).level, lv);
});
test('next biome unlocks at the configured level', () => {
  const s = fresh();
  assert.equal(s.biomes.petal_creek.unlocked, false);
  s.biomes[B].bestScore = 1e9;
  advance(s, 1);
  assert.equal(s.biomes.petal_creek.unlocked, true);
});

// ------------------------------------------------------------------ offline & clock
test('offline: capped income, timers still finish, report created once', () => {
  const s = fresh(); const m = hatchOne(s); s.ledger.wallet.coins = 1e9; s.biomes[B].bestScore = 1e9;
  upgradeStation(s, B, 'p_flower');
  const start = s.clock.simNow, before = s.ledger.wallet.coins;
  const rep = syncToWall(s, start + 48 * 3600, true);
  const capped = workRate(s, m) * workSeconds(m.seed, start, start + 12 * 3600);
  assert.ok(rep.coins <= capped * 1.5 + 1, 'income limited to the offline cap');
  assert.ok(s.ledger.wallet.coins > before);
  assert.equal(s.biomes[B].stations.p_flower.level, 1);
  assert.ok(s.pendingOffline && s.pendingOffline.away >= 48 * 3600 - 1);
});
test('clock rewind never produces extra income', () => {
  const s = fresh(); hatchOne(s);
  syncToWall(s, 10000);
  const coins = s.ledger.wallet.coins;
  syncToWall(s, 5000);              // device clock set back
  assert.equal(s.ledger.wallet.coins, coins);
  assert.equal(s.clock.rewindsDetected, 1);
  syncToWall(s, 10000);             // back to "now": still nothing new
  assert.equal(s.ledger.wallet.coins, coins);
  const c = newClock(100); assert.equal(observe(c, 50).target, 100);
});
test('a build finished with Crystals is done at once, also while the game clock waits for a device clock that was set back', () => {
  for (const back of [0, 7 * 3600]) {
    const s = fresh(); hatchOne(s); s.ledger.wallet.coins = 1e9; s.ledger.wallet.crystals = 500;
    syncToWall(s, 100000);
    assert.ok(upgradeHatchery(s, B).ok); assert.ok(upgradeStation(s, B, 'p_flower').ok);
    const h = s.biomes[B].hatchery, st = s.biomes[B].stations.p_flower, level = h.level, coins = s.ledger.wallet.coins;
    syncToWall(s, 100000 - back);   // the device clock is behind the game clock: the game waits
    assert.equal(h.level, level); assert.ok(h.timer && st.timer, 'a build that is not due does not finish');
    assert.ok(skipWithCrystals(s, h.timer, crystalSkipCost(h.timer.endsAt - s.clock.simNow)).ok);
    const rep = syncToWall(s, 100000 - back + 0.25);
    assert.equal(h.level, level + 1, `${back} s behind: the hatchery is done`); assert.equal(h.timer, null); assert.deepEqual(rep.finished, [h.id]);
    assert.ok(st.timer, 'the other build goes on');
    if (back) { assert.equal(s.clock.simNow, 100000, 'the game clock did not move'); assert.equal(s.ledger.wallet.coins, coins, 'and nothing was earned'); }
    assert.ok(skipWithCrystals(s, st.timer, crystalSkipCost(st.timer!.endsAt - s.clock.simNow)).ok); syncToWall(s, 100000 - back + 0.5); assert.equal(st.timer, null); assert.equal(st.level, 1);
  }
});

// ------------------------------------------------------------------ saves
test('save round-trip, checksum, validation', () => {
  const s = fresh(); hatchOne(s);
  const store = memoryStorage(); writeSave(store, s, 0);
  const r = readSave(store, 0);
  assert.equal(r.source, 'main');
  assert.deepEqual(r.state, s);
  assert.deepEqual(validate(r.state), []);
  assert.equal(checksum('abc'), checksum('abc'));
  assert.notEqual(checksum('abc'), checksum('abd'));
});
test('corrupted main falls back to backup', () => {
  const s = fresh(); const store = memoryStorage();
  writeSave(store, s, 0); s.ledger.wallet.coins = 999; writeSave(store, s, 1);
  store.set('mh_save_main', store.get('mh_save_main')!.slice(0, 50));   // truncated write
  const r = readSave(store, 2);
  assert.equal(r.source, 'backup');
});
test('interrupted write recovers from temp', () => {
  const s = fresh(); const store = memoryStorage();
  writeSave(store, s, 0);
  const good = store.get('mh_save_main')!;
  store.set('mh_save_temp', good); store.set('mh_save_main', '{broken');
  store.remove('mh_save_backup');
  assert.equal(readSave(store, 0).source, 'temp');
});
test('migration v1 -> current keeps coins', () => {
  const m = migrate({ version: 1, now: 5, coins: 1234 });
  assert.equal(m.version, SAVE_VERSION);
  assert.equal(m.ledger.wallet.coins, 1234);
  assert.throws(() => migrate({ version: 99 }));
  assert.throws(() => migrate({ version: SAVE_VERSION + 1 }));
});
test('negative balance in a save is rejected', () => {
  const s = fresh(); s.ledger.wallet.coins = -5;
  assert.ok(validate(s).includes('negative balance'));
});

// ------------------------------------------------------------------ Phase 3: homes, builders, migration
test('homes raise population capacity per level', () => {
  const s = fresh(); s.ledger.wallet.coins = 1e9; s.biomes[B].bestScore = 1e9;
  const cap = capacity(s.biomes[B]);
  assert.equal(upgradeStation(s, B, 'p_home1').ok, true);
  advance(s, s.biomes[B].stations.p_home1.timer!.endsAt);
  assert.equal(capacity(s.biomes[B]), cap + 4);
  upgradeStation(s, B, 'p_home1'); advance(s, s.biomes[B].stations.p_home1.timer!.endsAt);
  assert.equal(capacity(s.biomes[B]), cap + 8);
  assert.equal(stationWorkers(workstationDef('cozy_cottage'), 5), 0, 'homes have no job seats');
});
test('jobless Mochi build faster; speed is recorded at start', () => {
  const s = fresh(); s.ledger.wallet.coins = 1e12; s.biomes[B].bestScore = 1e9;
  for (let i = 0; i < 4; i++) hatchOne(s);           // berry patch has 1 seat: 3 are jobless
  const free = freeBuilders(s, B);
  assert.equal(free.length, 3);
  const base = stationUpgradeSec(workstationDef('flower_bed'), 0);
  assert.equal(upgradeStation(s, B, 'p_flower').ok, true);
  const t = s.biomes[B].stations.p_flower.timer!;
  assert.equal(t.builders!.length, 3);
  assert.ok(t.endsAt - t.startedAt < base, 'builders shorten the timer');
  assert.equal(freeBuilders(s, B).length, 0, 'busy builders are not reused');
});
test('construction without builders takes the base time', () => {
  const s = fresh(); s.ledger.wallet.coins = 1e9; s.biomes[B].bestScore = 1e9;
  upgradeStation(s, B, 'p_flower');
  const t = s.biomes[B].stations.p_flower.timer!;
  assert.equal(t.endsAt - t.startedAt, stationUpgradeSec(workstationDef('flower_bed'), 0));
});
test('migration v2 -> v3 adds new plots without touching existing ones', () => {
  const s = fresh(); s.ledger.wallet.coins = 1e9; s.biomes[B].bestScore = 1e9;
  unlockTerritory(s, B, 'east_glade');
  const old = JSON.parse(JSON.stringify(s));
  old.version = 2; delete old.biomes[B].stations.p_home1; delete old.biomes[B].stations.p_hive;
  old.biomes[B].stations.p_berry.level = 7;
  const m = migrate(old);
  assert.equal(m.version, SAVE_VERSION);
  assert.equal(m.biomes[B].stations.p_berry.level, 7);
  assert.equal(m.biomes[B].stations.p_home1.level, 0);
  assert.ok(m.biomes[B].stations.p_hive);
  assert.equal(m.biomes[B].stations.p_orchard, undefined, 'land not owned gets no plots');
  assert.deepEqual(validate(m), []);
});

// ------------------------------------------------------------------ number format (owner rule)
import { num, duration as dur } from '../src/ui/format.ts';
test('numbers: plain, then K/M/B/T up to 999T, then scientific', () => {
  const cases: [number, string][] = [
    [0, '0'], [7, '7'], [100, '100'], [999, '999'], [999.9, '999'], [1000, '1.00K'], [1234, '1.23K'], [10_000, '10.0K'],
    [99_999, '99.9K'], [100_000, '100K'], [999_999, '999K'], [1e6, '1.00M'], [999e6, '999M'], [999_999_999, '999M'],
    [1e9, '1.00B'], [1e12, '1.00T'], [999e12, '999T'], [999_999_999_999_999, '999T'],
    [1e15, '1.00e15'], [4.567e27, '4.56e27'], [1e300, '1.00e300'], [-1500, '-1.50K'], [0.5, '0.5'], [2.25, '2.25'],
  ];
  for (const [n, s] of cases) assert.equal(num(n), s, `num(${n})`);
  assert.equal(num(Infinity), '∞'); assert.equal(num(NaN), '0');
});
test('numbers never show a rounded-up unit (no "1000K") at every boundary', () => {
  for (let e = 3; e < 15; e++) for (const k of [0.9999999, 0.99999, 1, 1.0000001]) {
    const s = num(Math.pow(10, e) * k);
    assert.ok(/^\d{1,3}(\.\d+)?[KMBT]?$/.test(s), `${e} ${k} -> ${s}`);
    assert.ok(!/^1000/.test(s), s);
  }
  assert.equal(dur(86400 * 5000), '5.00Kd');
});

// ------------------------------------------------------------------ pity rule
test('pity: guaranteed egg is Rare+ / Legendary+, then the counter resets', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const s = fresh(seed), h = s.biomes[B].hatchery;
    h.pity.rare = PITY.rareAt - 1;
    assert.equal(pityLeft(s.biomes[B]).rare, 1);
    warm(s, B, 0);
    assert.ok(h.slots[0]!.tier >= PITY.rareTier); assert.equal(h.pity.rare, 0);
    const t = fresh(seed), g = t.biomes[B].hatchery;
    g.level = 10; g.pity.high = PITY.highAt - 1;
    warm(t, B, 0);
    assert.ok(g.slots[0]!.tier >= PITY.highTier); assert.deepEqual(g.pity, { rare: 0, high: 0 });
  }
});
test('pity: no Legendary guarantee before the tier unlocks; odds always sum to 1', () => {
  const b = fresh().biomes[B]; b.hatchery.pity.high = 999;
  assert.equal(pityLeft(b).high, null);
  for (const level of [1, 3, 10, 30]) for (const rare of [0, 999]) {
    b.hatchery.level = level; b.hatchery.pity.rare = rare;
    assert.ok(Math.abs(nextEggOdds(b).reduce((a, x) => a + x, 0) - 1) < 1e-9);
  }
});
test('pity: quick hatches add extra progress, late ones do not', () => {
  for (const [late, bonus] of [[0, PITY.quickBonus], [PITY.quickSec + 1, 0]]) {
    const s = fresh(), h = s.biomes[B].hatchery;
    warm(s, B, 0); const before = h.pity.rare, inc = h.slots[0]!;
    advance(s, inc.readyAt + late);
    assert.equal(isQuickHatch(s, inc), bonus > 0);
    claim(s, B, 0); assert.equal(h.pity.rare, before + bonus);
  }
});
test('migration v3 -> v4 adds pity counters and keeps progress', () => {
  const s = fresh(); s.ledger.wallet.coins = 777; hatchOne(s);
  const old = JSON.parse(JSON.stringify(s)); old.version = 3;
  for (const b of Object.values(old.biomes) as any[]) delete b.hatchery.pity;
  const m = migrate(old);
  assert.equal(m.version, SAVE_VERSION); assert.equal(Object.keys(m.mochi).length, 1);
  assert.equal(m.ledger.wallet.coins, s.ledger.wallet.coins);
  assert.deepEqual(m.biomes[B].hatchery.pity, { rare: 0, high: 0 }); assert.deepEqual(validate(m), []);
});

// ------------------------------------------------------------------ Phase 5: biomes
test('biomes: every plot uses a station allowed there, ids are unique, plots are spaced apart', () => {
  assert.equal(new Set(WORKSTATIONS.map(w => w.id)).size, WORKSTATIONS.length);
  for (const b of BIOMES) {
    const plots = b.territories.flatMap(t => t.plots);
    assert.equal(new Set(plots.map(p => p.id)).size, plots.length, b.id);
    assert.ok(plots.some(p => workstationDef(p.station).build.cost === 0 && workstationDef(p.station).unlock.biomeLevel === 1), `${b.id} needs a free starter`);
    for (const p of plots) { const w = workstationDef(p.station); assert.ok(w.biomes === '*' || w.biomes.includes(b.id), `${b.id} ${p.station}`); }
    // expanded map: 1500 x 3040 walkable units
    for (let i = 0; i < plots.length; i++) for (let j = i + 1; j < plots.length; j++)
      assert.ok(Math.hypot((plots[i].u - plots[j].u) * 1500, (plots[i].v - plots[j].v) * 3040) > 200, `${b.id} ${plots[i].id}/${plots[j].id}`);
    for (let t = 0; t < RARITIES.length; t++) assert.ok(indicesFor(b.id, t).length > 0, `${b.id} tier ${t}`);
  }
});
test('biomes: level 20 opens the next one only, and it stays open', () => {
  const s = fresh();
  for (let i = 0; i < BIOMES.length; i++) {
    assert.equal(s.biomes[BIOMES[i].id].unlocked, true);
    if (BIOMES[i + 1]) assert.equal(s.biomes[BIOMES[i + 1].id].unlocked, false);
    s.biomes[BIOMES[i].id].bestScore = 1e9;
    advance(s, s.clock.simNow + 1);
  }
  for (const b of Object.values(s.biomes)) b.bestScore = 0;
  advance(s, s.clock.simNow + 1);
  assert.ok(Object.values(s.biomes).every(b => b.unlocked));
});
test('biomes: prices and pay scale together; biomes keep their own Mochi and income', () => {
  const s = fresh(), P = 'petal_creek', k = biomeScale(P);
  assert.equal(upgradeHatchery(s, P).ok, false); assert.equal(upgradeStation(s, P, 'p_1').ok, false); assert.equal(warm(s, P, 0).ok, false);
  s.biomes[P].unlocked = true; s.ledger.wallet.coins = 1e12;
  assert.equal(eggPrice(s, P), eggPrice(s, B) * k); assert.ok(Math.abs(hatcheryUpgradeCost(3, P) / k - hatcheryUpgradeCost(3, B)) <= 0.5);
  warm(s, P, 0); advance(s, s.biomes[P].hatchery.slots[0]!.readyAt);
  const m = claim(s, P, 0)!;
  assert.equal(m.biome, P); assert.equal(m.home, `${P}:p_1`);
  assert.equal(residents(s, B).length, 0); assert.equal(incomePerHour(s, B), 0);
  assert.ok(incomePerHour(s, P) > 0); assert.equal(incomePerHour(s), incomePerHour(s, P));
});
test('migration v4 -> v5 gives later biomes their real plots and leaves Sprout Meadow alone', () => {
  const s = fresh(); hatchOne(s); s.biomes[B].stations.p_flower.level = 4; s.biomes.petal_creek.unlocked = true;
  const old = JSON.parse(JSON.stringify(s)); old.version = 4;
  old.biomes.petal_creek.stations = { p_berry: { id: 'petal_creek:p_berry', plot: 'p_berry', type: 'berry_patch', level: 1, timer: null } };
  const m = migrate(old);
  assert.equal(m.version, SAVE_VERSION); assert.equal(m.biomes.petal_creek.unlocked, true);
  assert.deepEqual(Object.keys(m.biomes.petal_creek.stations), ['p_1', 'p_2', 'p_home1', 'p_home2', 'p_crop1', 'p_crop2']);
  assert.deepEqual(m.biomes[B], s.biomes[B]); assert.deepEqual(m.mochi, s.mochi); assert.deepEqual(validate(m), []);
});

// ------------------------------------------------------------------ Phase 5: roster
const EGG_SAMPLE = ['daisypeep', 'rosedrake', 'prismchick', 'omega_zapgecko'];
const PILOT_IDS = ['sproutbun', 'bubblefin', 'honeybop'];
assert.ok(SPECIES[B], 'Sprout Meadow stays installed');
for (const [biome, list] of Object.entries(CORE_SPECIES)) test(`roster: ${biome} has 3 drawn species per rarity, all hatchable, with art on disk`, () => {
  assert.ok(BIOMES.some(b => b.id === biome), 'a real biome');
  assert.equal(list.length, 36); assert.equal(new Set(list.map(x => x.id)).size, 36); assert.equal(new Set(list.map(x => x.name)).size, 36);
  // order is save data: it must stay the owner-approved one
  assert.deepEqual(list.map(x => x.concept), RARITIES.flatMap((_, t) => (proposal.picks as unknown as Record<string, Record<string, string[]>>)[biome][t]));
  for (let t = 0; t < RARITIES.length; t++) {
    const pool = indicesFor(biome, t).filter(i => i < 10000), tier = list.filter(x => x.tier === t);
    assert.equal(tier.length, 3, `tier ${t}`);
    assert.deepEqual([...new Set(pool.map(i => speciesFor(biome, t, i).art))].sort(), tier.map(x => x.id).sort(), `tier ${t}`);
    assert.equal(new Set(pool.slice(0, 3).map(i => speciesFor(biome, t, i).art)).size, 3);
    pool.forEach((i, n) => {
      const sp = speciesFor(biome, t, i);
      assert.deepEqual([sp.art, sp.name, sp.placeholder], [tier[n % 3].id, tier[n % 3].name, false], `egg ${i}`);
      assert.ok(artFor(biome).includes(sp.art));
    });
  }
  for (const x of list) {
    // a pilot keeps its own art (the Title screen shows it); everything else must bring new art
    assert.equal(!x.front, PILOT_IDS.includes(x.id), x.id);
    if (!x.front) continue;
    for (const f of ['front_128px', 'idle_4x2_128px']) assert.ok(existsSync(`public/assets/mochi_hollow/pets/${biome}/${x.id}/${f}.png`), x.id);
    assert.ok(x.front.frames.length >= 6 && x.front.frames[0] === 0);
    assert.ok(x.front.blink >= 1 && x.front.blink <= 7, x.id);
  }
});
test('roster: normal eggs of Sprout Meadow hold 36 to 38 Mochi of every rarity, each with its own egg number and art on disk', () => {
  for (let t = 0; t < RARITIES.length; t++) {
    const tier = SPECIES[B].filter(x => x.tier === t && !x.family), pool = indicesFor(B, t).filter(i => i < 150000 && ((i - 10000) % 500 < 100 || i < 10000));   // without ReaderGecko: he has rules of his own (readerGecko.test.ts)
    assert.equal(tier.length, t < 4 ? 36 : t === 5 ? 38 : 37, `tier ${t}`);
    assert.deepEqual(new Set(pool.map(i => speciesFor(B, t, i).art)), new Set(tier.map(x => x.id)));
    assert.equal(pool.filter(i => i >= 10000).length, EXTRA_SPECIES[B].filter(x => x.tier === t && !x.family).length);
  }
  assert.equal(new Set(SPECIES[B].filter(x => !x.family).map(x => x.name)).size, 441);
  // egg numbers are save data: these must never move
  assert.deepEqual([[0, 10016], [3, 11516], [11, 15516], [11, 15532]].map(([t, i]) => speciesFor(B, t, i).art), EGG_SAMPLE);
  for (const x of EXTRA_SPECIES[B].filter(y => !y.family)) {
    for (const f of ['front_128px', x.front!.cells ? 'idle_4x4_128px' : 'idle_4x2_128px']) assert.ok(existsSync(`public/assets/mochi_hollow/pets/${B}/${x.id}/${f}.png`), x.id);
    assert.equal(!!x.base, x.front!.cells === 16, x.id);
    if (x.base) { const b = SPECIES[B].find(y => y.id === x.base); assert.ok(b && !b.base && b.tier !== x.tier, x.id); }
  }
});
test('roster: the second batch adds 200 Mochi to every biome, 60 drawn and 140 special, with art on disk', () => {
  for (const b of BIOMES) {
    const more = EXTRA_SPECIES[b.id].filter(x => !x.family).slice(-200), list = SPECIES[b.id].filter(x => !x.family);
    assert.equal(list.length, b.id === B ? 441 : 236); assert.equal(more.filter(x => !x.base).length, 60); assert.equal(more.filter(x => x.base).length, 140);
    assert.equal(new Set(list.map(x => x.name)).size, list.length); assert.ok(!list.some(x => x.id.includes('pomegranowl')), 'the owner did not like it');
    for (const x of more) {
      for (const f of ['front_128px', x.front!.cells ? 'idle_4x4_128px' : 'idle_4x2_128px']) assert.ok(existsSync(`public/assets/mochi_hollow/pets/${b.id}/${x.id}/${f}.png`), x.id);
      assert.ok(x.front!.frames.length >= 5 && x.front!.frames[0] === 0, x.id); if (x.base) assert.ok(list.some(y => y.id === x.base && !y.base && y.tier !== x.tier), x.id);
    }
  }
  // egg numbers are save data: these must never move
  assert.deepEqual([[B, 0, 10033], ['petal_creek', 0, 20016], ['honey_orchard', 3, 31518], ['tide_lagoon', 4, 42016], ['starlight_grotto', 11, 55520]].map(([b, t, i]) => speciesFor(b as string, t as number, i as number).name), ['Wishlamb', 'Pansypup', 'Blossomowl', 'Goldshell', 'Crystaldrake']);
});
test('roster: angels, fairies and elementals: 20 of each in every rarity, 4 drawn and 16 painted by the game', () => {
  for (const b of BIOMES) for (const f of FAMILIES) {
    const l = EXTRA_SPECIES[b.id].filter(x => x.family === f); assert.equal(l.length, 240, `${b.id} ${f}`);
    for (let t = 0; t < 12; t++) { const of = l.filter(x => x.tier === t); assert.deepEqual([of.filter(x => !x.base).length, of.filter(x => x.base).length], [4, 16]); }
    assert.equal(new Set(l.map(x => x.name)).size, 240);
    for (const x of l) {
      if (!x.base) { assert.equal(x.paint, undefined); for (const p of ['front_128px', 'idle_4x2_128px']) assert.ok(existsSync(`public/assets/mochi_hollow/pets/${b.id}/${x.id}/${p}.png`), x.id); continue; }
      const base = l.find(y => y.id === x.base)!; assert.ok(!base.base && base.tier !== x.tier, x.id); assert.equal(x.paint!.look.length, 3); assert.ok(x.paint!.look.every(c => /^[0-9a-f]{6}$/.test(c)), x.id); assert.equal(x.front!.cells, 16); assert.equal(x.paint!.blink, base.front!.blink);
    }
  }
});
test('eggs: every Mochi of a rarity is equally likely', () => {
  const s = fresh(), n = new Map<string, number>(); s.biomes[B].hatchery.slots = [null];
  for (let i = 0; i < 6000; i++) { s.ledger.wallet.coins = 1e9; s.pedia = {}; warm(s, B, 0); const x = s.biomes[B].hatchery.slots[0]!; if (x.tier === 0) n.set(x.speciesId, (n.get(x.speciesId) ?? 0) + 1); s.biomes[B].hatchery.slots[0] = null; }
  const c = [...n.values()], kinds = SPECIES[B].filter(x => x.tier === 0 && !x.family).length, mean = c.reduce((a, b) => a + b, 0) / kinds;
  assert.equal(c.length, kinds); assert.ok(Math.min(...c) > mean * 0.45 && Math.max(...c) < mean * 1.7, c.join());
});
test('roster: species ids are unique across biomes; biomes not installed yet hatch stand-ins', () => {
  const ids = Object.values(SPECIES).flat().map(x => x.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const b of BIOMES) for (let t = 0; t < RARITIES.length; t++) {
    assert.ok(indicesFor(b.id, t).length >= 3, `${b.id} tier ${t} has eggs for 3 species`);
    for (const i of indicesFor(b.id, t)) {
      const sp = speciesFor(b.id, t, i);
      assert.equal(sp.placeholder, !SPECIES[b.id]); assert.ok(artFor(b.id).includes(sp.art));
    }
  }
  if (!SPECIES.petal_creek) assert.equal(speciesFor('petal_creek', 0, 4).placeholder, true);
});
test('migration v5 -> v6 turns stand-ins into drawn species without touching anything else', () => {
  const s = fresh(); hatchOne(s); s.ledger.wallet.coins = 1e6; warm(s, B, 0);
  const old = JSON.parse(JSON.stringify(s)); old.version = 5;
  for (const m of Object.values(old.mochi) as { speciesId: string; name: string }[]) { m.speciesId = 'sprout_meadow.t00.placeholder'; m.name = 'Bubblefin'; }
  old.biomes[B].hatchery.slots[0].speciesId = 'sprout_meadow.t00.placeholder';
  assert.deepEqual(migrate(old), s);
});

test('v7 saves: installed roster replaces only unresolved species, on every load', () => {
  const s = fresh();
  hatchOne(s); s.ledger.wallet.coins = 1e6;
  hatchOne(s);
  assert.ok(warm(s, B, 0).ok);
  const old = structuredClone(s);
  const first = Object.values(old.mochi)[0];
  first.speciesId = 'sprout_meadow.t00.placeholder';
  first.name = 'Bubblefin';
  old.biomes[B].hatchery.slots[0]!.speciesId = 'sprout_meadow.t00.placeholder';
  for (const source of ['main', 'temp', 'backup'] as const) {
    const store = memoryStorage();
    writeSave(store, old, 10);
    const data = store.get('mh_save_main')!;
    store.remove('mh_save_main');
    store.set('mh_save_' + source, data);
    const loaded = readSave(store, 10);
    assert.equal(loaded.source, source);
    assert.deepEqual(loaded.state, s);
    writeSave(store, loaded.state, 10);
    assert.deepEqual(readSave(store, 10).state, s);
  }
});

test('v7 saves: unreleased biomes remain placeholders without changing their progress', () => {
  const biome = BIOMES.find(d => !SPECIES[d.id])?.id;
  if (!biome) return; // all rosters are installed
  const s = fresh(); s.ledger.wallet.coins = 1e12;
  s.biomes[biome].unlocked = true;
  assert.ok(warm(s, biome, 0).ok);
  advance(s, s.biomes[biome].hatchery.slots[0]!.readyAt);
  const m = claim(s, biome, 0)!;
  assert.ok(m.speciesId.endsWith('.placeholder'));
  assert.ok(warm(s, biome, 0).ok);
  const store = memoryStorage();
  writeSave(store, s, 10);
  assert.deepEqual(readSave(store, 10).state, s);
});
