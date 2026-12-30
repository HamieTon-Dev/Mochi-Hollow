// Finished rarities, cheap normal eggs, and room for the whole collection (owner, 2026-12-19).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  capacity, claim, eggOdds, eggPrice, eggsLeft, finishedTiers, housingOf, incubate, kindsOf, newGame, nextEggOdds, openOdds, residents, tierComplete, type GameState,
} from '../src/game/economy.ts';
import { buyEgg, offers, soldOut } from '../src/game/eggShop.ts';
import { feedEgg } from '../src/game/journey.ts';
import { turnCapsule } from '../src/game/capsules.ts';
import { BIOMES, biomeDef } from '../src/data/biomes.ts';
import { workstationDef } from '../src/data/workstations.ts';
import { biomeScale } from '../src/data/biome_scale.ts';
import { indicesFor, isReader, speciesFor } from '../src/data/roster.ts';
import { EGG_SHOP } from '../src/data/eggShop.ts';
import { SPECIES } from '../src/data/species.ts';
import { FAMILIES } from '../src/data/families.ts';
import { EGGS } from '../src/data/economy.ts';

const B = 'sprout_meadow', T0 = 40 * 86400;
let n = 0;
/** Moves in every Mochi of these rarities, except `skip` per rarity. */
function fill(s: GameState, biome: string, tiers: number[], skip = 0): void {
  for (const t of tiers) for (const id of kindsOf(biome, t).slice(skip)) {
    const index = indicesFor(biome, t).find(i => speciesFor(biome, t, i).id === id)!, uid = `m_f${n++}`;
    s.mochi[uid] = { uid, index, speciesId: id, name: id, biome, tier: t, seed: n, attrs: { productivity: 1, construction: 1, speed: 1, luck: 0 }, specialty: 'gather', home: null, pinned: false, bornAt: T0, jobs: 0 };
  }
}
/** Moves in every Angel, Fairy and Elemental Mochi: they come from their own eggs. */
function kin(s: GameState, biome = B): GameState {
  for (const f of FAMILIES) for (let t = 0; t < 12; t++) for (const id of kindsOf(biome, t, f)) {
    const index = indicesFor(biome, t).find(i => speciesFor(biome, t, i).id === id)!, uid = `m_k${n++}`;
    s.mochi[uid] = { uid, index, speciesId: id, name: id, biome, tier: t, seed: n, attrs: { productivity: 1, construction: 1, speed: 1, luck: 0 }, specialty: 'gather', home: null, pinned: false, bornAt: T0, jobs: 0 };
  }
  return s;
}
function roomy(level = 30): GameState {
  const s = newGame(T0, 9), b = s.biomes[B]; s.eggs = []; s.ledger.wallet.coins = 1e15; b.hatchery.level = level; b.hatchery.slots = [null, null];
  b.territories = biomeDef(B).territories.map(t => t.id);
  for (const t of biomeDef(B).territories) for (const p of t.plots) b.stations[p.id] = { id: `${B}:${p.id}`, plot: p.id, type: p.station, level: workstationDef(p.station).housing ? 30 : 0, timer: null };
  return s;
}
const all = Array.from({ length: 12 }, (_, t) => t);

test('normal eggs stay cheap, even with every Mochi at home; better eggs cost clearly more', () => {
  const s = kin(roomy()); let last = 0;
  for (let t = 11; t > 0; t--) { const p = eggPrice(s, B); assert.ok(p >= last); last = p; fill(s, B, [t]); }
  fill(s, B, [0], 1); assert.equal(residents(s, B).length, SPECIES[B].length + 1 - 1);   // ReaderGecko is home too; one Common is missing assert.ok(eggPrice(s, B) < 21200, `${eggPrice(s, B)}`);   // the price the owner called too high: never while a Common is missing
  const before = eggPrice(s, B); s.mochi = {}; fill(s, B, [0]); assert.equal(eggPrice(s, B), Math.round(EGGS.cost * EGGS.pricePerTier * (1 + kindsOf(B, 0).length / EGGS.priceStep) ** EGGS.pricePow), 'all Commons home: eggs start at Uncommon and cost more'); assert.ok(before > 0);
  const at = (k: number) => Math.round(EGGS.cost * (1 + k / EGGS.priceStep) ** EGGS.pricePow); assert.deepEqual([0, 5, 10, 20, 37, 100].map(at), [25, 56, 100, 225, 552, 3025]);
  assert.ok(EGG_SHOP.tiers[2].price >= 5 && EGG_SHOP.tiers[4].price > EGG_SHOP.tiers[2].price);
});
test('every biome can house all its Mochi, with room to spare for repeats', () => {
  for (const d of BIOMES) {
    const homes = d.territories.flatMap(t => t.plots).filter(p => workstationDef(p.station).housing);
    const cap = d.population + d.territories.reduce((a, t) => a + t.population, 0) + homes.reduce((a, p) => a + housingOf(p.station, workstationDef(p.station).maxLevel), 0);
    const kinds = SPECIES[d.id].length; assert.ok(cap >= kinds * 1.5, `${d.id}: ${cap} places for ${kinds}`);
  }
});
test('a finished rarity leaves every egg: odds, warming, fruit, better eggs and the machine', () => {
  const s = roomy(12); fill(s, B, [0, 2], 0); fill(s, B, [1], 1);
  assert.deepEqual([...finishedTiers(s, B)], [0, 2]); assert.ok(tierComplete(s, B, 0)); assert.equal(tierComplete(s, B, 1), false);
  const odds = nextEggOdds(s.biomes[B], finishedTiers(s, B)); assert.equal(odds[0], 0); assert.equal(odds[2], 0); assert.ok(Math.abs(odds.reduce((a, x) => a + x, 0) - 1) < 1e-9);
  for (let i = 0; i < 800; i++) {
    const b = s.biomes[B]; b.hatchery.slots = [null]; s.eggs = [{ id: 'e', biome: B, source: 'drop', at: T0, ...(i % 2 ? { atLeast: 2 } : {}) }];
    assert.ok(incubate(s, B, 0).ok); assert.ok(![0, 2].includes(b.hatchery.slots[0]!.tier)); if (i % 2) assert.ok(b.hatchery.slots[0]!.tier > 2);
    s.fruit.glitched = 1; feedEgg(s, B, 0, 'glitched'); assert.ok(![0, 2].includes(b.hatchery.slots[0]!.tier));
  }
  const was = eggOdds(12), now = openOdds(s, B); for (const r of [4, 5, 6, 7, 8]) assert.equal(now[r], was[r], 'the rarest stay as rare as before'); assert.ok(Math.abs(now[1] - was[0] - was[1]) < 1e-9); assert.ok(Math.abs(now[3] - was[2] - was[3]) < 1e-9);
  s.caps.freeAt = 0; for (let i = 0; i < 300; i++) { s.caps.used = 0; const r = turnCapsule(s, B, 'free'); assert.ok(r.ok && !r.got.eggs.some(t => t === 0 || t === 2)); }
});
test('the last missing Mochi completes the rarity when it hatches, not while it warms', () => {
  const s = roomy(); fill(s, B, all.slice(1)); fill(s, B, [0], 1); s.eggs = [{ id: 'e', biome: B, source: 'drop', at: T0 }];
  assert.ok(Math.abs(openOdds(s, B)[0] - 1) < 1e-9); assert.ok(incubate(s, B, 0).ok); assert.equal(eggsLeft(s, B), false); assert.equal(tierComplete(s, B, 0), false);
  s.clock.simNow += 1e7; assert.ok(claim(s, B, 0)); assert.ok(tierComplete(s, B, 0));
});
test('nothing left to hatch: no sale, no lost egg, and other biomes go on', () => {
  const s = kin(roomy(1)), coins = s.ledger.wallet.coins; fill(s, B, [0, 1, 2]);
  s.eggs = [{ id: 'e', biome: B, source: 'drop', at: T0 }]; const r = incubate(s, B, 0); assert.ok(!r.ok && r.why.includes('Upgrade')); assert.equal(s.eggs.length, 1);
  assert.equal(buyEgg(s, B, 0).ok, false); assert.equal(s.ledger.wallet.coins, coins); assert.ok(offers(s, B).length === 0 && !soldOut(s, B), 'a small hatchery is not sold out');
  s.biomes[B].hatchery.level = 2; assert.ok(incubate(s, B, 0).ok); assert.equal(s.biomes[B].hatchery.slots[0]!.tier, 3);
  fill(s, B, all.slice(3)); const done = incubate(s, B, 1, 'none'); assert.equal(done.ok, false); assert.equal(eggsLeft(s, B), false); s.caps.freeAt = 0; for (let i = 0; i < 60; i++) { s.caps.used = 0; assert.ok(turnCapsule(s, B, 'free').ok, 'the capsules still pay, with repeats'); }
  s.biomes.petal_creek.unlocked = true; assert.ok(eggsLeft(s, 'petal_creek')); assert.ok(buyEgg(s, 'petal_creek', 0).ok); assert.equal(eggPrice(s, 'petal_creek') > 25 * biomeScale('petal_creek'), true);
});
test('a player can really collect them all, inside the limit', () => {
  for (const seed of [1, 2, 3]) {
    const s = roomy(); s.rng = seed * 7919; let eggs = 0;
    while (eggsLeft(s, B) && eggs < 2600) { s.eggs = [{ id: 'e', biome: B, source: 'drop', at: s.clock.simNow }]; s.biomes[B].hatchery.slots = [null]; assert.ok(incubate(s, B, 0).ok); s.clock.simNow += 1e7; assert.ok(claim(s, B, 0)); eggs++; }
    assert.ok(all.every(t => tierComplete(s, B, t))); assert.ok(eggs < SPECIES[B].filter(x => !x.family).length * 1.36, `${eggs} eggs`); assert.ok(residents(s, B).length <= capacity(s.biomes[B]));
  }
});
test('the egg shop never shows a finished rarity, and sells out only when every Mochi of the biome is found', () => {
  const s = kin(roomy()), look = () => { const seen = new Set<number>(); for (let i = 0; i < 3000; i++) { s.clock.simNow = T0 + i * EGG_SHOP.rotateSec; for (const o of offers(s, B)) seen.add(o.tier); } return [...seen].sort((a, b) => a - b); };
  assert.equal(look()[0], 0); fill(s, B, [0]); assert.equal(look()[0], 1, 'no Common eggs once all Commons are home');
  fill(s, B, [2]); const now = look(); assert.ok(!now.includes(0) && !now.includes(2) && now.includes(1) && now.includes(3));
  fill(s, B, [1, 3, 4, 5]); const high = look(); assert.ok(high.every(t => t > 5), 'everything up to Glitched is home: only rarer eggs'); assert.ok(high.includes(6) && high.includes(7));
  const o = offers(s, B)[0]; s.ledger.wallet.coins = 1e30; assert.ok(buyEgg(s, B, 0, o.tier).ok); assert.ok(incubate(s, B, 0).ok); assert.ok(s.biomes[B].hatchery.slots[0]!.tier >= o.tier); s.biomes[B].hatchery.slots[0] = null;
  fill(s, B, [6, 7, 8, 9, 10]); assert.deepEqual(look(), [11]); assert.equal(soldOut(s, B), false);
  fill(s, B, [11]); assert.deepEqual(offers(s, B), []); assert.ok(soldOut(s, B)); assert.equal(buyEgg(s, B, 0).ok, false);
  s.biomes.petal_creek.unlocked = true; assert.equal(soldOut(s, 'petal_creek'), false); assert.equal(offers(s, 'petal_creek').length, EGG_SHOP.spots);
});

test('an update that adds Mochi opens a sold-out shop again, for every rarity and in every biome', () => {
  for (const d of BIOMES) for (const t of all) {
    const s = newGame(T0, 5); s.eggs = []; s.ledger.wallet.coins = 1e60; for (const x of BIOMES) s.biomes[x.id].unlocked = true;
    const b = s.biomes[d.id]; b.hatchery.level = 30; b.hatchery.slots = [null]; b.territories = d.territories.map(x => x.id);
    for (const x of d.territories) for (const p of x.plots) b.stations[p.id] = { id: `${d.id}:${p.id}`, plot: p.id, type: p.station, level: workstationDef(p.station).housing ? 30 : 0, timer: null };
    kin(s, d.id); fill(s, d.id, all); assert.ok(soldOut(s, d.id)); assert.deepEqual(offers(s, d.id), []);
    // an older save knows nothing of a new Mochi: exactly as if this one had just been added by an update
    const fresh = kindsOf(d.id, t)[0], old: GameState = JSON.parse(JSON.stringify(s));
    for (const [u, m] of Object.entries(old.mochi)) if (m.speciesId === fresh) delete old.mochi[u];
    assert.equal(soldOut(old, d.id), false, `${d.id} ${t}: the merchant is back`);
    const list = offers(old, d.id); assert.equal(list.length, EGG_SHOP.spots); assert.ok(list.every(o => o.tier === t && o.normal && o.wait === 0), 'only the rarity with something new, at the normal price');
    assert.ok(buyEgg(old, d.id, 0).ok); let found = false;
    for (let i = 0; i < 400 && !found; i++) {
      old.biomes[d.id].hatchery.slots = [null]; if (!old.eggs.length) old.eggs.push({ id: `e${i}`, biome: d.id, source: 'shop', at: T0 });
      assert.ok(incubate(old, d.id, 0).ok); const got = old.biomes[d.id].hatchery.slots[0]!; assert.equal(got.tier, t);
      if (isReader(got.index)) { got.readyAt = 0; assert.ok(claim(old, d.id, 0)); continue; }   // with one Glitched Encrypted Mochi left to find, ReaderGecko comes first (economy.ts readerInside): he moves in, and the new one follows
      found = got.speciesId === fresh;
    }
    assert.ok(found, `${d.id} ${t}: the new Mochi hatches`);
  }
});
test('new Common Mochi are sold even when only rarer ones were still missing', () => {
  const s = kin(roomy(30)); fill(s, B, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]); assert.ok(offers(s, B).every(o => o.tier === 11));
  const gone = Object.entries(s.mochi).filter(([u, m]) => m.tier === 0 && u.startsWith('m_f')).slice(0, 2); for (const [u] of gone) delete s.mochi[u];
  const list = offers(s, B); assert.ok(list.some(o => o.tier === 0 && o.normal)); assert.ok(list.every(o => [0, 11].includes(o.tier))); assert.ok(openOdds(s, B)[0] > 0 && openOdds(s, B)[11] > 0);
});
test('"sold out" and finished rarities are never written into the save', () => {
  const s = roomy(); fill(s, B, all); offers(s, B); soldOut(s, B); buyEgg(s, B, 0); assert.doesNotMatch(JSON.stringify(s), /sold.?out|finished|gone/i);
});
