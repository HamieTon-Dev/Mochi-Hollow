// Winter Mochi Fest: dates, discount, Winter eggs, the yearly gift, the save and the half-price products.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { bagFor, claim, eggPrice, fest, incubate, newGame, pityLeft, SAVE_VERSION, sale, upgradeStation, stationUpgradeCost, type GameState } from '../src/game/economy.ts';
import { migrate, validate } from '../src/game/save.ts';
import { credit } from '../src/game/ledger.ts';
import { buyWinterEgg, claimFestGift, festGiftReady, winterEggPrice, winterFound } from '../src/game/winter.ts';
import { WINTER, winterAt, winterEnds } from '../src/data/winter.ts';
import { WINTER_SPECIES } from '../src/data/species.ts';
import { indicesFor, isWinter, speciesFor } from '../src/data/roster.ts';
import { BIOMES } from '../src/data/biomes.ts';
import { workstationDef } from '../src/data/workstations.ts';
import { PRODUCTS, productDef } from '../src/data/products.ts';
import { plan } from '../tools/stage.ts';

const B = 'sprout_meadow', at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime() / 1000;
const game = (t: number): GameState => { const s = newGame(t, 7); credit(s.ledger, 'coins', 1e9, 'x'); return s; };

test('fest: November 30 to January 31, every year from 2026', () => {
  for (const [y, m, d, want] of [[2026, 11, 29, null], [2026, 11, 30, 2026], [2026, 12, 25, 2026], [2027, 1, 31, 2026], [2027, 2, 1, null], [2027, 7, 1, null], [2027, 11, 30, 2027], [2026, 1, 15, null], [2025, 12, 25, null]] as const)
    assert.equal(winterAt(at(y, m, d)), want, `${y}-${m}-${d}`);
  assert.equal(winterAt(winterEnds(2026) - 1), 2026); assert.equal(winterAt(winterEnds(2026)), null);
});
test('180 Winter Mochi: three per rarity in every biome, own ids, art shipped, never in a normal egg', () => {
  const ids = new Set<string>(), files = new Set(plan().files);
  for (const b of BIOMES) {
    const list = WINTER_SPECIES[b.id]; assert.equal(list.length, 36);
    for (let t = 0; t < 12; t++) {
      assert.equal(list.filter(x => x.tier === t).length, 3, `${b.id} ${t}`);
      assert.ok(indicesFor(b.id, t).every(i => !isWinter(i)));
    }
    for (const x of list) { assert.ok(!ids.has(x.id), x.id); ids.add(x.id); for (const f of ['front_128px', 'idle_4x2_128px']) { const p = `assets/mochi_hollow/pets/${b.id}/${x.id}/${f}.png`; assert.ok(existsSync(`public/${p}`) && files.has(p), p); } }
  }
  assert.equal(ids.size, 180); assert.ok(files.has('assets/mochi_hollow/winter/tree.png'));
});
test('everything bought with coins costs 25% less during the fest only', () => {
  const on = game(at(2026, 12, 20)), off = game(at(2026, 10, 20));
  assert.equal(sale(on, 1000), 750); assert.equal(sale(off, 1000), 1000); assert.equal(eggPrice(on, B), Math.ceil(eggPrice(off, B) * 0.75));
  for (const s of [on, off]) {
    const st = Object.values(s.biomes[B].stations).find(x => x.level > 0)!, d = workstationDef(st.type), plot = Object.keys(s.biomes[B].stations).find(k => s.biomes[B].stations[k] === st)!, was = s.ledger.wallet.coins;
    const r = upgradeStation(s, B, plot); assert.ok(r.ok, JSON.stringify(r)); assert.equal(was - s.ledger.wallet.coins, sale(s, stationUpgradeCost(d, 1)));
  }
});
test('Winter eggs: sold, warmed and hatched only during the fest, always a Winter Mochi', () => {
  const s = game(at(2026, 12, 20)), price = winterEggPrice(s, B), was = s.ledger.wallet.coins;
  assert.equal(price, Math.ceil(eggPrice(s, B) * 1.5)); assert.equal(WINTER.egg.restockSec, 300);
  assert.ok(buyWinterEgg(s, B).ok); assert.equal(was - s.ledger.wallet.coins, price); assert.equal(buyWinterEgg(s, B).ok, false);
  s.clock.simNow += WINTER.egg.restockSec; assert.ok(buyWinterEgg(s, B).ok);
  const [one, two] = s.eggs.filter(e => e.winter), pity = JSON.stringify(pityLeft(s.biomes[B]));
  assert.ok(incubate(s, B, 0, one.id).ok); const inc = s.biomes[B].hatchery.slots[0]!; assert.ok(isWinter(inc.index)); assert.equal(JSON.stringify(pityLeft(s.biomes[B])), pity);
  // a warming egg still hatches after the fest; one in the bag sleeps until next winter
  s.clock.simNow = Math.max(inc.readyAt, winterEnds(2026)) + 60; assert.equal(fest(s), null);
  const m = claim(s, B, 0)!; assert.ok(isWinter(m.index)); assert.equal(winterFound(s, B).have, 1); assert.deepEqual(validate(s), []);
  assert.ok(!bagFor(s, B).some(e => e.winter)); assert.equal(incubate(s, B, 0, two.id).ok, false); assert.equal(buyWinterEgg(s, B).ok, false);
  s.clock.simNow = at(2027, 12, 1); assert.ok(incubate(s, B, 0, two.id).ok);
});
test('visit gift: one Legendary Winter egg every winter', () => {
  const s = game(at(2027, 1, 5)); assert.ok(festGiftReady(s)); assert.ok(claimFestGift(s, B).ok); assert.equal(claimFestGift(s, B).ok, false);
  const egg = s.eggs.find(e => e.winter)!; assert.ok(incubate(s, B, 0, egg.id).ok);
  const inc = s.biomes[B].hatchery.slots[0]!; assert.ok(inc.tier >= 4); assert.equal(speciesFor(B, inc.tier, inc.index).tier, inc.tier);
  s.clock.simNow = at(2027, 6, 1); assert.equal(festGiftReady(s), false); s.clock.simNow = at(2027, 12, 1); assert.ok(festGiftReady(s));
});
test('a save from before the fest loads', () => {
  const s = JSON.parse(JSON.stringify(newGame(1000, 7))); delete s.winter; s.version = 13;
  const r = migrate(s) as GameState; assert.equal(r.version, SAVE_VERSION); assert.deepEqual(r.winter, { gift: 0, shop: {} }); assert.deepEqual(validate(r), []);
});
test('half-price Crystal packs: same Crystals as the pack they stand in for', () => {
  const list = PRODUCTS.filter(p => p.season === 'winter'), usd = (x: string) => Number(x.slice(1));
  assert.equal(list.length, PRODUCTS.filter(p => p.kind === 'pack' && !p.season && !p.hidden).length);
  for (const p of list) { const was = productDef(p.was!)!; assert.equal(p.crystals, was.crystals); assert.ok(Math.abs(usd(p.guide) - usd(was.guide) / 2) < 0.01); }
});
