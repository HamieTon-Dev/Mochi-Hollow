// Angel, Fairy and Elemental eggs (owner, 2026-12-21): their Mochi hatch only from them, and they hatch nothing else.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bagFor, claim, familiesDone, familiesOpen, finishedTiers, incubate, kindsOf, newGame, SAVE_VERSION, type GameState } from '../src/game/economy.ts';
import { bestOffer, buyEgg, eggName, eggRank, forSale, offers } from '../src/game/eggShop.ts';
import { feedEgg, feedOdds } from '../src/game/journey.ts';
import { turnCapsule } from '../src/game/capsules.ts';
import { startClaw, clawGrab, tops, endClaw } from '../src/game/claw.ts';
import { drawPrize, payPush } from '../src/game/pusher.ts';
import { vendBuy } from '../src/game/vending.ts';
import { memoryStorage, migrate, readSave, validate, writeSave } from '../src/game/save.ts';
import { EGG_KINDS, eggOfFamily, FAMILIES, FAMILY_EGG, FAMILY_EGG_WIN, familyOfEgg } from '../src/data/families.ts';
import { BIOMES, biomeDef } from '../src/data/biomes.ts';
import { workstationDef } from '../src/data/workstations.ts';
import { familyOf, indicesFor, speciesFor } from '../src/data/roster.ts';
import { existsSync } from 'node:fs';

const B = 'sprout_meadow', T0 = 40 * 86400 + 100;
const fresh = (level = 12, seed = 5): GameState => { const s = newGame(T0, seed); s.eggs = []; s.ledger.wallet.coins = 1e12; s.biomes[B].hatchery.level = level; s.biomes[B].hatchery.slots = [null]; return s; };

test('families: normal eggs never hold them, in every biome and from every source', () => {
  for (const d of BIOMES) for (const src of [{}, { atLeast: 3 }]) {
    const s = fresh(20, 7); s.biomes[d.id].unlocked = true; s.biomes[d.id].hatchery.level = 20;
    for (let i = 0; i < 400; i++) { s.biomes[d.id].hatchery.slots = [null]; s.eggs = [{ id: 'e', biome: d.id, source: 'shop', at: T0, ...src }]; assert.ok(incubate(s, d.id, 0).ok); assert.equal(familyOf(s.biomes[d.id].hatchery.slots[0]!.index), null); }
  }
});
test('families: an Angel egg holds only Angels of its biome, at the chances of the hatchery, and leaves the guarantees alone; fruit keeps it so', () => {
  for (const f of FAMILIES) {
    const s = fresh(12), seen = new Set<number>(); s.biomes[B].hatchery.pity = { rare: 3, high: 9 };
    for (let i = 0; i < 1500; i++) {
      const h = s.biomes[B].hatchery; h.slots = [null]; s.eggs = [{ id: 'e', biome: B, source: 'shop', at: T0, family: f }]; assert.ok(incubate(s, B, 0).ok);
      assert.equal(familyOf(h.slots[0]!.index), f); seen.add(h.slots[0]!.tier); assert.ok(Math.abs(feedOdds(s, B, h.slots[0]!).reduce((a, x) => a + x, 0) - 1) < 1e-9);
      if (i % 3 === 0) { s.fruit.glitched = 1; assert.ok(feedEgg(s, B, 0, 'glitched').ok); assert.equal(familyOf(h.slots[0]!.index), f); assert.ok(h.slots[0]!.speciesId.startsWith(B)); }
    }
    assert.deepEqual(s.biomes[B].hatchery.pity, { rare: 3, high: 9 }); assert.ok(seen.has(0) && seen.has(1) && Math.max(...seen) <= 8, 'nothing the hatchery cannot hatch');
    s.clock.simNow += 1e8; const m = claim(s, B, 0)!; assert.equal(familyOf(m.index), f);
  }
});
test('families: 20 kinds per rarity, and a finished rarity leaves the egg; with all home repeats are welcome', () => {
  const s = fresh(30);
  for (const f of FAMILIES) for (let t = 0; t < 12; t++) assert.equal(kindsOf(B, t, f).length, 20);
  for (let t = 0; t < 12; t++) for (const id of kindsOf(B, t, 'fairy')) { const index = indicesFor(B, t).find(i => speciesFor(B, t, i).id === id)!; s.mochi[id] = { uid: id, index, speciesId: id, name: id, biome: B, tier: t, seed: 1, attrs: { productivity: 1, construction: 1, speed: 1, luck: 0 }, specialty: 'gather', home: null, pinned: false, bornAt: T0, jobs: 0 }; }
  assert.equal(finishedTiers(s, B, 'fairy').size, 12); assert.equal(finishedTiers(s, B).size, 0); assert.deepEqual(familiesOpen(s, B), ['angel', 'elemental']); assert.equal(familiesDone(s, B), false);
  for (let i = 0; i < 300; i++) { s.clock.simNow = T0 + i * 14400; assert.ok(offers(s, B).every(o => familyOfEgg(o.tier) !== 'fairy')); }
  const b = s.biomes[B], land = biomeDef(B).territories; b.territories = land.map(t => t.id); for (const p of land.flatMap(t => t.plots)) b.stations[p.id] = { id: `${B}:${p.id}`, plot: p.id, type: p.station, level: workstationDef(p.station).housing ? 30 : 0, timer: null };
  s.eggs = [{ id: 'e', biome: B, source: 'shop', at: T0, family: 'fairy' }]; assert.ok(incubate(s, B, 0).ok); assert.equal(familyOf(b.hatchery.slots[0]!.index), 'fairy');
});
test('families: the merchant sells them at their price, and what is on the shelf is what lands in the bag', () => {
  const s = fresh(5); let sold = 0;
  for (let i = 0; i < 400 && sold < 6; i++) {
    s.clock.simNow = T0 + i * 14400; const o = offers(s, B).find(x => x.tier >= FAMILY_EGG); if (!o) continue; assert.equal(o.normal, false); assert.ok(eggRank(bestOffer(s, B)!) >= 3.5); assert.ok(forSale(s, B));
    const had = s.ledger.wallet.coins, price = o.price; assert.ok(buyEgg(s, B, o.spot, o.tier).ok); assert.equal(s.ledger.wallet.coins, had - price); const e = s.eggs.pop()!; assert.equal(e.family, familyOfEgg(o.tier)); assert.equal(e.atLeast, undefined); assert.equal(offers(s, B)[o.spot].wait, 1800); sold++;
  }
  assert.equal(sold, 6); assert.deepEqual(FAMILIES.map(f => eggName(eggOfFamily(f))), ['Angel egg', 'Fairy egg', 'Elemental egg']);
});
test('families: every machine gives them now and then', () => {
  const s = fresh(5, 11); let all = 0, kin = 0; const take = () => { for (const e of s.eggs) { all++; if (e.family) kin++; assert.ok(!(e.family && e.atLeast)); } const n = kin; s.eggs = []; return n; };
  s.ledger.wallet.crystals = 1e9; for (let i = 0; i < 2500; i++) turnCapsule(s, B, 'crystals'); const caps = take(); assert.ok(caps > 0);
  for (let i = 0; i < 1500; i++) { const p = drawPrize(s, B); if (p.kind === 'egg') { assert.ok(p.tier < EGG_KINDS); payPush(s, B, 'egg', p.tier); } } const push = take(); assert.ok(push > caps);
  for (let i = 0; i < 400; i++) { s.claw.bought = 1; startClaw(s, B); while (s.claw.play!.left) { const at = tops(s.claw.play!.eggs).find(e => e.kind === 'egg') ?? tops(s.claw.play!.eggs)[0]; clawGrab(s, at.x, at.z); } endClaw(s); } const claw = take(); assert.ok(claw > push);
  for (let i = 0; i < 300; i++) { s.vend.lanes = {}; vendBuy(s, B, 'egg_nest', 'coins'); } assert.ok(take() > claw);
  assert.ok(Math.abs(kin / all - FAMILY_EGG_WIN) < 0.02, `${kin / all}`);
});
test('families: saves keep the eggs, broken ones are refused, and Boltcorgi became Neonpup', () => {
  const s = fresh(), store = memoryStorage(); s.eggs = [{ id: 'e', biome: B, source: 'machine', at: T0, family: 'angel' }]; s.push.pile = [[1, 0, 50, 0, 14]]; writeSave(store, s, T0); const back = readSave(store, T0); assert.equal(back.source, 'main'); assert.equal(back.state.eggs[0].family, 'angel'); assert.equal(bagFor(back.state, B).length, 1);
  const bad = JSON.parse(JSON.stringify(s)); bad.eggs[0].family = 'dragon'; assert.ok(validate(bad).length); const pile = JSON.parse(JSON.stringify(s)); pile.push.pile[0][4] = 15; assert.ok(validate(pile).length);
  const old = JSON.parse(JSON.stringify(newGame(T0, 3))), index = indicesFor(B, 8).find(i => speciesFor(B, 8, i).art === 'moonlit_boltcorgi')!; assert.equal(speciesFor(B, 8, index).name, 'Moonlit Neonpup'); old.version = 24;
  old.mochi.a = { uid: 'a', index, speciesId: speciesFor(B, 8, index).id, name: 'Moonlit Boltcorgi', biome: B, tier: 8, seed: 1, attrs: { productivity: 1, construction: 1, speed: 1, luck: 0 }, specialty: 'gather', home: null, pinned: false, bornAt: T0, jobs: 0 };
  const m = migrate(old); assert.equal(m.version, SAVE_VERSION); assert.equal(m.mochi.a.name, 'Moonlit Neonpup'); assert.deepEqual(validate(m), []);
});
test('families: each egg has its moving picture, and Glowpup its place', () => {
  for (const f of FAMILIES) assert.ok(existsSync(`public/assets/mochi_hollow/eggs/family/${f}_8x4_128px.png`));
  assert.ok(kindsOf(B, 5).some(k => k.endsWith('.glowpup')));
});
test('eggs: an egg of a rarity never holds less, in any biome and at any hatchery level, also when that rarity is complete', () => {
  for (const d of BIOMES) for (const level of [1, 3, 8, 14, 30]) for (let t = 1; t < 12; t++) for (let i = 0; i < 12; i++) {
    const s = fresh(1, 100 * t + i); s.biomes[d.id].unlocked = true; s.biomes[d.id].hatchery.level = level; s.biomes[d.id].hatchery.slots = [null]; s.eggs = [{ id: 'e', biome: d.id, source: 'machine', at: T0, atLeast: t }];
    assert.ok(incubate(s, d.id, 0).ok); const x = s.biomes[d.id].hatchery.slots[0]!; assert.ok(x.tier >= t, `${d.id} level ${level}: ${t} became ${x.tier}`); assert.equal(speciesFor(d.id, x.tier, x.index).id, x.speciesId);
  }
  // every Abyssal Mochi is home, and the hatchery is still small: the egg brings one of them again
  const s = fresh(1), b = s.biomes[B], land = biomeDef(B).territories; b.territories = land.map(t => t.id); for (const p of land.flatMap(t => t.plots)) b.stations[p.id] = { id: `${B}:${p.id}`, plot: p.id, type: p.station, level: workstationDef(p.station).housing ? 30 : 0, timer: null };
  for (const id of kindsOf(B, 9)) { const index = indicesFor(B, 9).find(i => speciesFor(B, 9, i).id === id)!; s.mochi[id] = { uid: id, index, speciesId: id, name: id, biome: B, tier: 9, seed: 1, attrs: { productivity: 1, construction: 1, speed: 1, luck: 0 }, specialty: 'gather', home: null, pinned: false, bornAt: T0, jobs: 0 }; }
  assert.ok(finishedTiers(s, B).has(9)); s.eggs = [{ id: 'e', biome: B, source: 'machine', at: T0, atLeast: 9 }]; assert.ok(incubate(s, B, 0).ok); assert.equal(b.hatchery.slots[0]!.tier, 9);
});
