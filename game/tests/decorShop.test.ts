// The Decoration shop: a hut in every larger town from biome level 25, for one hour of coins. Three decorations stand at the stand;
// a bought one is sold out, and 12 hours later something new stands there (owner, 2026-12-22).
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { BIOMES } from '../src/data/biomes.ts';
import { DECORATOR_ART, SHOP_CELL, SHOP_COLS, SHOP_DECOR, shopDecor, shopList } from '../src/data/decorShop.ts';
import { DECOR } from '../src/data/goals.ts';
import { DECOR_SHOP, buildShop, buyShopDecor, restock, shopCost, shopFound, shopPrice, shopStage } from '../src/game/decorShop.ts';
import { biomeLevel, incomePerHour, newGame, refreshProgress } from '../src/game/economy.ts';
import { decorIn, decorSlots, freeSlots, HUT_COUNTER, hutBoxes, hutGround, placeDecor, shopSide, shopSides, shopSite } from '../src/game/goals.ts';
import { placesOf } from '../src/data/places.ts';
import { migrate, validate } from '../src/game/save.ts';
import { growTown, TOWN } from '../src/game/town.ts';

const B = 'sprout_meadow', HOUR = 3600;
const grow = (s: ReturnType<typeof newGame>, to: number) => { const b = s.biomes[B]; for (let i = 1; biomeLevel(s, B).level < to && i < 400; i++) { b.hatchery.level = Math.min(10, i); for (const x of Object.values(b.stations)) x.level = i; refreshProgress(s); } };
/** A larger Sprout Meadow at level 25 with plenty of coins. */
const town = () => { const s = newGame(5e6, 3); grow(s, TOWN.level); s.ledger.wallet.crystals = TOWN.crystals; assert.ok(growTown(s, B, 'crystals').ok); s.ledger.wallet.coins = 1e30; return s; };
const ids = (s: ReturnType<typeof newGame>) => s.goals.decor[B].shop!.slots.map(x => 'id' in x ? x.id : null);
const size = (file: string) => { const b = readFileSync(file); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

test('decoration shop: only in a larger town, from biome level 25', () => {
  const s = newGame(5e6, 3); s.ledger.wallet.coins = 1e30; assert.equal(shopStage(s, B), 'none'); assert.equal(buildShop(s, B).ok, false);
  grow(s, TOWN.level); assert.equal(shopStage(s, B), 'none'); assert.equal(buildShop(s, B).ok, false);   // level 25, but the town is still small
  s.ledger.wallet.crystals = TOWN.crystals; assert.ok(growTown(s, B, 'crystals').ok); assert.equal(shopStage(s, B), 'ready'); assert.equal(shopStage(s, 'petal_creek'), 'none');
  assert.equal(DECOR_SHOP.level, 25); assert.equal(DECOR_SHOP.slots, 3); assert.equal(DECOR_SHOP.restockSec, 12 * HOUR);
});
test('decoration shop: the hut costs what all Mochi earn in one hour, and is built once', () => {
  const s = town(), cost = shopCost(s); assert.equal(cost, Math.max(1, Math.ceil(incomePerHour(s))));
  s.ledger.wallet.coins = cost - 1; assert.equal(buildShop(s, B).ok, false); assert.equal(s.ledger.wallet.coins, cost - 1); assert.equal(shopStage(s, B), 'ready');
  s.ledger.wallet.coins = cost + 7; assert.ok(buildShop(s, B).ok); assert.equal(s.ledger.wallet.coins, 7); assert.equal(shopStage(s, B), 'built'); assert.equal(s.goals.decor[B].shop!.built, s.clock.simNow);
  s.ledger.wallet.coins = 1e30; assert.equal(buildShop(s, B).ok, false); assert.equal(s.ledger.wallet.coins, 1e30);
});
test('decoration shop: three different decorations of this biome stand at the stand', () => {
  const s = town(); assert.ok(buildShop(s, B).ok); const now = ids(s); assert.equal(now.length, 3); assert.equal(new Set(now).size, 3);
  for (const id of now) { assert.ok(id); assert.equal(shopDecor(id!)?.biome, B); assert.ok(!decorIn(s, B).owned.includes(id!)); }
  assert.deepEqual(restock(s, B).map(x => 'id' in x ? x.id : null), now);   // looking again changes nothing
  assert.deepEqual(shopFound(s, B), { have: 0, of: 45 });
});
test('decoration shop: a bought one is sold out, and 12 hours later something new stands there', () => {
  const s = town(); assert.ok(buildShop(s, B).ok); const [a, b, c] = ids(s), price = shopPrice(s); assert.equal(price, Math.max(1, Math.ceil(incomePerHour(s) * DECOR_SHOP.priceHours)));
  s.ledger.wallet.coins = price - 1; assert.deepEqual(buyShopDecor(s, B, 1), { ok: false, why: 'Not enough coins' }); assert.deepEqual(ids(s), [a, b, c]);
  s.ledger.wallet.coins = price + 3; const t0 = s.clock.simNow; assert.ok(buyShopDecor(s, B, 1).ok); assert.equal(s.ledger.wallet.coins, 3); assert.ok(decorIn(s, B).owned.includes(b!));
  assert.deepEqual(s.goals.decor[B].shop!.slots[1], { until: t0 + 12 * HOUR }); assert.deepEqual(ids(s), [a, null, c]); assert.deepEqual(shopFound(s, B), { have: 1, of: 45 });
  s.ledger.wallet.coins = 1e30; assert.deepEqual(buyShopDecor(s, B, 1), { ok: false, why: 'Sold out' }); assert.equal(s.ledger.wallet.coins, 1e30); assert.equal(buyShopDecor(s, B, 7).ok, false);
  s.clock.simNow = t0 + 12 * HOUR - 1; assert.deepEqual(ids({ ...s, goals: s.goals }), [a, null, c]); restock(s, B); assert.deepEqual(ids(s), [a, null, c]);   // one second too early
  s.clock.simNow = t0 + 12 * HOUR; restock(s, B); const fresh = ids(s)[1]; assert.ok(fresh); assert.ok(![a, b, c].includes(fresh)); assert.equal(shopDecor(fresh!)?.biome, B); assert.equal(ids(s)[0], a); assert.equal(ids(s)[2], c);
});
test('decoration shop: the same save always gets the same stock', () => {
  const s = town(), twin = migrate(JSON.parse(JSON.stringify(s))); assert.ok(buildShop(s, B).ok); assert.ok(buildShop(twin, B).ok); assert.deepEqual(ids(twin), ids(s));
  for (const x of [s, twin]) { assert.ok(buyShopDecor(x, B, 0).ok); x.clock.simNow += 13 * HOUR; restock(x, B); } assert.deepEqual(ids(twin), ids(s));
});
test('decoration shop: nothing is sold twice; with everything found the stand is empty', () => {
  const s = town(); assert.ok(buildShop(s, B).ok); const seen = new Set<string>();
  for (let i = 0; i < 60 && shopFound(s, B).have < 45; i++) {
    for (const [n, id] of ids(s).entries()) if (id) { assert.ok(!seen.has(id), id); seen.add(id); assert.ok(buyShopDecor(s, B, n).ok); }
    s.clock.simNow += 12 * HOUR; restock(s, B);
  }
  assert.equal(seen.size, 45); assert.deepEqual(shopFound(s, B), { have: 45, of: 45 }); assert.equal(new Set(decorIn(s, B).owned).size, decorIn(s, B).owned.length);
  s.clock.simNow += 100 * HOUR; assert.deepEqual(restock(s, B), [{ until: 0 }, { until: 0 }, { until: 0 }]); assert.deepEqual(buyShopDecor(s, B, 0), { ok: false, why: 'You have every decoration of this shop' });
});
test('decoration shop: with two left to find, only those two stand there', () => {
  const s = town(), all = shopList(B); s.goals.decor[B] = { owned: all.slice(2).map(x => x.id), placed: {} }; assert.ok(buildShop(s, B).ok);
  const now = ids(s); assert.deepEqual([...now.filter(Boolean)].sort(), [all[0].id, all[1].id]); assert.equal(now.filter(x => x === null).length, 1);
});
test('decoration shop: a bought decoration is placed as often as wanted, in its own biome only', () => {
  const s = town(), spots = decorSlots(B, true).filter(x => x.land === 'core' && x.id !== shopSite(B)!.id), mine = shopList(B)[0].id;
  assert.deepEqual(placeDecor(s, B, spots[0].id, mine), { ok: false, why: 'Comes from the Decoration shop' }); assert.deepEqual(placeDecor(s, B, spots[0].id, 'ds_petal_01'), { ok: false, why: 'This decoration belongs to another biome' });
  assert.ok(buildShop(s, B).ok); s.goals.decor[B].shop!.slots[0] = { id: mine }; assert.ok(buyShopDecor(s, B, 0).ok); const coins = s.ledger.wallet.coins;
  for (const x of spots.slice(0, 3)) assert.ok(placeDecor(s, B, x.id, mine).ok); assert.equal(s.ledger.wallet.coins, coins); assert.equal(Object.values(decorIn(s, B).placed).filter(x => x === mine).length, 3);
  assert.ok(placeDecor(s, B, spots[0].id, null).ok); assert.equal(decorIn(s, B).placed[spots[0].id], undefined); assert.ok(decorIn(s, B).owned.includes(mine));
});
test('decoration shop: the hut takes one decoration spot of the first land; what stood there goes back into the shed', () => {
  for (const b of BIOMES) {
    const site = shopSite(b.id)!, all = decorSlots(b.id, true), first = b.territories[0].id; assert.ok(site, b.id); assert.equal(site.land, first); assert.ok(all.some(x => x.id === site.id));
    assert.ok(!decorSlots(b.id, false).some(x => x.id === site.id && x.land === first && decorSlots(b.id, false).filter(y => y.land === first).indexOf(x) < 2), b.id);   // never one of the first two spots
  }
  const s = town(), site = shopSite(B)!, lamp = DECOR[0].id; assert.ok(placeDecor(s, B, site.id, lamp).ok); assert.equal(freeSlots(s, B).length, decorSlots(B, true).length);
  assert.ok(buildShop(s, B).ok); assert.equal(decorIn(s, B).placed[site.id], undefined); assert.ok(decorIn(s, B).owned.includes(lamp));
  assert.deepEqual(placeDecor(s, B, site.id, lamp), { ok: false, why: 'The Decoration shop stands here' }); assert.ok(!freeSlots(s, B).some(x => x.id === site.id)); assert.equal(freeSlots(s, B).length, decorSlots(B, true).length - 1);
});
test('decoration shop: it is saved and comes back; a broken one is refused', () => {
  const s = town(); assert.ok(buildShop(s, B).ok); assert.ok(buyShopDecor(s, B, 2).ok); assert.deepEqual(validate(s), []);
  const back = migrate(JSON.parse(JSON.stringify(s))); assert.deepEqual(validate(back), []); assert.deepEqual(back.goals.decor[B], s.goals.decor[B]); assert.equal(shopStage(back, B), 'built');
  const old = migrate(JSON.parse(JSON.stringify(newGame(5e6, 3)))); assert.deepEqual(validate(old), []); assert.equal(shopStage(old, B), 'none');   // a save from before the shop
  const bad = JSON.parse(JSON.stringify(s)); bad.goals.decor[B].shop.slots = 'x'; assert.ok(validate(bad).some(e => e.includes('decoration shop')));
  const bad2 = JSON.parse(JSON.stringify(s)); bad2.goals.decor[B].shop.slots[0] = { id: 5 }; assert.ok(validate(bad2).some(e => e.includes('decoration shop')));
});
test('decoration shop: 45 decorations in every biome, each with its pictures', () => {
  const root = 'public/assets/mochi_hollow/world/decor_shop', strips = 'public/assets/mochi_hollow/world/decor_anim', all = new Set<string>();
  assert.deepEqual(Object.keys(SHOP_DECOR), BIOMES.map(b => b.id));
  for (const b of BIOMES) {
    const list = shopList(b.id); assert.equal(list.length, 45, b.id); assert.equal(new Set(list.map(x => x.name)).size, 45, b.id);
    assert.deepEqual(size(`${root}/${b.id}.png`), [SHOP_COLS * SHOP_CELL, 5 * SHOP_CELL]); assert.deepEqual(size(`${root}/hut_${b.id}.png`), [128, 128]);
    for (const [i, d] of list.entries()) {
      assert.match(d.id, /^ds_[a-z]+_\d\d$/); assert.ok(!all.has(d.id)); all.add(d.id); assert.equal(d.cell, i); assert.equal(shopDecor(d.id)?.biome, b.id); assert.ok(!/pus/i.test(d.name), d.name);
      assert.ok(d.base > 0.5 && d.base <= 1 && d.h > 8 && d.h <= SHOP_CELL && d.w > 8 && d.w <= SHOP_CELL, d.id);
      const a = d.anim; if (!a) { assert.ok(!existsSync(`${strips}/${d.id}.png`), d.id); continue; }
      assert.deepEqual(size(`${strips}/${d.id}.png`), [a.cols * SHOP_CELL, Math.ceil(a.n / a.cols) * SHOP_CELL], d.id);
      assert.ok(a.seq.length > 0 && a.seq.every(f => Number.isInteger(f) && f >= 0 && f < a.n), d.id); assert.ok(a.rest >= 0 && a.rest < a.n && a.fps > 0, d.id);
      if (a.dayN) assert.deepEqual(size(`${strips}/${d.id}_day.png`), [Math.min(8, a.dayN) * SHOP_CELL, Math.ceil(a.dayN / 8) * SHOP_CELL], d.id);
    }
  }
  assert.equal(all.size, 225); assert.equal(shopDecor('lantern'), undefined);
  for (const d of DECOR) assert.equal(shopDecor(d.id), undefined);   // the ten everyday decorations are no shop decorations
  // the Decorator: one sheet of 128 px frames, 8 in a row, every movement on rows of its own
  assert.deepEqual(size(`${root}/decorator_128px.png`), [8 * 128, DECORATOR_ART.rows * 128]);
  const frames = Object.values(DECORATOR_ART.clips).flat(); assert.equal(new Set(frames).size, frames.length); assert.ok(frames.every(f => f >= 0 && f < DECORATOR_ART.rows * 8));
  for (const name of ['idle', 'walk', 'blink', 'wave', 'take', 'reach', 'stroke', 'leave', 'look', 'tape', 'smile'] as const) assert.ok(DECORATOR_ART.clips[name].length > 0, name);
});

test('decoration shop: in every larger town the hut, its two lines of words and the Decorator touch nothing', () => {
  const touch = (a: { x0: number; y0: number; x1: number; y1: number }, b: typeof a) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
  for (const b of BIOMES) {
    const l = placesOf(b.id, true), { w: W, h: H } = l.field, site = shopSite(b.id)!, p = { x: site.u * W, y: site.v * H }, box = hutBoxes(p), ground = hutGround(b.id), hub = l.def.hatchery;
    // nothing fixed, no name, no Winter tree, and no line of words above a building ("3 ready to hatch!", a progress bar): the owner saw "3 for sale" run into the hatchery's line (2026-12-22)
    for (const g of ground) { assert.ok(!touch(g, box.walls), `${b.id}: the hut or its words touch something at ${Math.round(g.x0)},${Math.round(g.y0)}`); assert.ok(!touch(g, box.roof), `${b.id}: the roof touches something`); }
    const side = shopSide(b.id); assert.ok(shopSides(b.id).includes(side), `${b.id}: no free corner for the Decorator`); assert.ok(ground.every(g => !touch(g, box.side(side))), b.id); assert.ok(HUT_COUNTER[b.id]);
    // the hatchery's own lines stand up to 300 above it and 150 to each side: the hut's two lines (down to 80 under it) keep clear of them
    const dx = hub.u * W - p.x, dy = hub.v * H - p.y; assert.ok(Math.abs(dx) > 300 || dy - 300 > 80 || dy < -190, `${b.id}: hut ${Math.round(dx)},${Math.round(dy)} from the hatchery`);
    // no other decoration spot right below (a tall decoration would stand in front of the words) or inside the hut
    for (const s of decorSlots(b.id, true)) if (s.id !== site.id) { const q = { x: s.u * W, y: s.v * H }; assert.ok(!(Math.abs(q.x - p.x) < 250 && q.y - p.y > 0 && q.y - p.y < 340), `${b.id}: ${s.id} stands in front of the hut`); assert.ok(!touch({ x0: q.x - 100, y0: q.y - 200, x1: q.x + 100, y1: q.y + 30 }, box.walls), `${b.id}: ${s.id} is inside the hut`); }
    assert.ok(Math.hypot(dx, dy) < 600, `${b.id}: the hut is ${Math.round(Math.hypot(dx, dy))} from the hatchery`);   // near the middle of town, where players look
  }
});
