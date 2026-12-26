import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { FRACTAL, FRACTAL_DIR, PLACES, PLANTS, RESTS, TREES } from '../src/data/fractal.ts';
import { concertPoints, placesOf } from '../src/data/places.ts';
import { allowed, MUSIC } from '../src/data/music.ts';
import { TIPS } from '../src/data/tips.ts';
import { decorSlots } from '../src/game/goals.ts';
import { credit } from '../src/game/ledger.ts';
import { incomePerHour, newFractal, newGame, SAVE_VERSION, scoreForLevel, type GameState } from '../src/game/economy.ts';
import { buyFractalEgg, echoShows, fractalEggPrice, fractalFine, fractalFound, fractalHatchSec, fractalHome, fractalKinds, fractalLeft, fractalNests, fractalOpen, fractalPedia, fractalPrice, fractalReady, fractalUpgradeCost, fractalUpgradeSec, hatchFractal, openFractal, settleFractal, upgradeFractal } from '../src/game/fractal.ts';
import { FRACTAL_RARITIES, FRACTAL_SPECIES, fractalSpecies } from '../src/data/fractal.ts';
import { bookPages, entriesOf } from '../src/game/book.ts';
import { FractalPainter, CELL } from '../src/core/fractalPaint.ts';
import { migrate, validate } from '../src/game/save.ts';
import { plan } from '../tools/stage.ts';
import { festSpot, worldPoint } from '../src/world/layout.ts';

const T0 = Date.UTC(2026, 5, 1) / 1000, B = FRACTAL.egg.biome;
const at = (level: number): GameState => { const s = newGame(T0, 5); s.biomes[B].unlocked = true; s.biomes[B].bestScore = scoreForLevel(level); return s; };

test('the hidden egg shows only in Starlight Grotto from level 25 on', () => {
  assert.ok(!echoShows(at(24), B)); assert.ok(echoShows(at(25), B)); assert.ok(!echoShows(at(30), 'sprout_meadow')); const s = at(25); s.biomes[B].unlocked = false; assert.ok(!echoShows(s, B));
});
test('opening: the price is set at the first touch, is paid once, and is needed', () => {
  const s = at(25); assert.ok(!openFractal(s).ok); assert.ok(!fractalOpen(s)); const p = fractalPrice(s); assert.equal(p, Math.max(FRACTAL.least, incomePerHour(s) * FRACTAL.hours));
  credit(s.ledger, 'coins', p * 1.5, 'test'); const had = s.ledger.wallet.coins; assert.ok(openFractal(s).ok); assert.equal(s.ledger.wallet.coins, had - p); assert.ok(fractalOpen(s)); assert.ok(!openFractal(s).ok); assert.equal(s.ledger.wallet.coins, had - p); assert.deepEqual(validate(s), []);
  const low = at(24); credit(low.ledger, 'coins', 1e30, 'test'); assert.ok(!openFractal(low).ok);
});
test('winter takes a quarter off, as for every coin price', () => { const s = at(25), full = fractalPrice(s); s.clock.simNow = Date.UTC(2026, 11, 20) / 1000; assert.equal(fractalPrice(s), Math.ceil(full * 0.75)); });
test('saves of version 27 learn about it', () => {
  const old = JSON.parse(JSON.stringify(newGame(T0))); delete old.fractal; old.version = 27; const m = migrate(old); assert.equal(m.version, SAVE_VERSION); assert.deepEqual(m.fractal, newFractal()); assert.deepEqual(validate(m), []);
});
test('its four songs play there and nowhere else, and nothing else plays there', () => {
  for (const night of [false, true]) { assert.equal(MUSIC.filter(t => allowed(t, FRACTAL.id, night)).length, 4); for (const b of [null, B]) assert.ok(!MUSIC.some(t => t.biome === FRACTAL.id && allowed(t, b, night))); }
});
test('no tip gives the secret away', () => { assert.ok(!/fractal/i.test(JSON.stringify(TIPS))); });
test('the egg floats clear of everything in both sizes of the town', () => {
  for (const wide of [false, true]) {
    const l = placesOf(B, wide), d = l.def, P = (p: { u: number; v: number }) => worldPoint(l.size, p.u, p.v), hub = P(d.hatchery), o = FRACTAL.egg.at[wide ? 'large' : 'small'], x = hub.x + o.x, y = hub.y + o.y;
    for (const b of [d.hatchery, ...concertPoints(l), ...l.displays, l.arcade, ...(l.cart ? [l.cart] : []), l.shop, ...(l.sign ? [l.sign] : []), ...decorSlots(B, wide), festSpot(B, wide), ...d.territories.flatMap(t => [...t.plots, ...t.spots])].map(P)) {
      const gap = Math.hypot(Math.max(0, Math.abs(b.x - x) - 130), y < b.y ? Math.max(0, b.y - 230 - y) : Math.max(0, y - b.y - 84)); assert.ok(gap >= 80, `${wide}: ${Math.round(b.x)},${Math.round(b.y)} is ${Math.round(gap)} away`);
    }
  }
});
test('the planet: everything stands on it, trees hide no place, every picture ships', () => {
  const ships = new Set(plan().files);
  for (const [x, y] of [...TREES, ...PLANTS]) assert.ok(Math.hypot(x, y) < FRACTAL.radius - 150);
  for (const p of [...PLACES, ...RESTS]) { assert.ok(Math.hypot(p.x, p.y) + p.w / 2 < FRACTAL.radius); for (const [x, y] of TREES) assert.ok(Math.abs(p.x - x) > p.w / 2 + 120 || y - 430 > p.y + 60 || y < p.y - p.w, `tree ${x},${y} over ${p.x},${p.y}`); }
  for (const n of ['ground', 'space', 'far_0', 'far_1', 'pool', 'nest', 'star', 'echo_egg', ...[0, 1, 2, 3, 4, 5].map(i => `tree_${i}`), ...[0, 1, 2, 3].map(i => `plant_${i}`)]) assert.ok(existsSync(`public/${FRACTAL_DIR}${n}.webp`) && ships.has(`${FRACTAL_DIR}${n}.webp`), n);
});

const meadow = (level = 1): GameState => { const s = at(25); s.fractal.openedAt = T0; s.fractal.level = level; settleFractal(s); credit(s.ledger, 'coins', 1e30, 'test'); return s; };
test('an egg holds exactly its own rarity, is paid, warms and hatches once', () => {
  for (let t = 0; t < 5; t++) {
    const s = meadow(FRACTAL_RARITIES[t].opens), had = s.ledger.wallet.coins, price = fractalEggPrice(s, t); assert.equal(price, FRACTAL_RARITIES[t].price); assert.ok(buyFractalEgg(s, t).ok); assert.ok(Math.abs(had - price - s.ledger.wallet.coins) <= had * 1e-12);
    const egg = s.fractal.slots[0]!; assert.equal(fractalSpecies(egg.id)!.tier, t); assert.equal(hatchFractal(s, 0), null); assert.equal(fractalReady(s), 0); s.clock.simNow = egg.readyAt; assert.equal(fractalReady(s), 1);
    assert.deepEqual(hatchFractal(s, 0), { id: egg.id, first: true }); assert.equal(hatchFractal(s, 0), null); assert.equal(fractalHome(s), 1); assert.equal(fractalFound(s, t), 1); assert.deepEqual(validate(s), []);
  }
});
test('eggs need an open meadow, a good enough hatchery, a free nest and coins', () => {
  const shut = at(25); credit(shut.ledger, 'coins', 1e30, 'test'); assert.ok(!buyFractalEgg(shut, 0).ok); const s = meadow(); assert.ok(!buyFractalEgg(s, 1).ok); assert.ok(buyFractalEgg(s, 0).ok); assert.ok(buyFractalEgg(s, 0).ok); assert.ok(!buyFractalEgg(s, 0).ok);
  const poor = at(25); poor.fractal.openedAt = T0; const c = poor.ledger.wallet.coins; assert.ok(!buyFractalEgg(poor, 0).ok); assert.equal(poor.ledger.wallet.coins, c); assert.ok(poor.fractal.slots.every(x => x === null));
});
test('every Mochi of a rarity can be found, then its egg is no longer sold', () => {
  const s = meadow(); let eggs = 0; while (fractalLeft(s, 0)) { assert.ok(buyFractalEgg(s, 0).ok); eggs++; s.clock.simNow += 10 * 3600; s.fractal.slots.forEach((x, i) => { if (x) assert.ok(hatchFractal(s, i)); }); assert.ok(eggs < 60); }
  assert.equal(fractalFound(s, 0), fractalKinds(0).length); assert.ok(!buyFractalEgg(s, 0).ok); assert.equal(fractalHome(s), eggs);
});
test('hatch times are the owner\'s "Quick", twice as long at first; upgrading takes time and gives nests', () => {
  assert.deepEqual([0, 1, 2, 3, 4].map(t => fractalHatchSec(t, 20) / 3600), [4, 7, 11, 18, 30]); assert.equal(fractalHatchSec(0, 1), 8 * 3600); assert.deepEqual([1, 3, 6, 9, 12, 20].map(fractalNests), [2, 3, 4, 5, 6, 6]); assert.equal(fractalUpgradeSec(20), 72 * 3600);
  const s = meadow(2); assert.equal(fractalUpgradeCost(s), 1e20 * 1.75); assert.ok(upgradeFractal(s).ok); assert.ok(!upgradeFractal(s).ok); assert.ok(!settleFractal(s)); s.clock.simNow = s.fractal.timer!.endsAt; assert.ok(settleFractal(s)); assert.equal(s.fractal.level, 3); assert.equal(s.fractal.slots.length, 3); assert.equal(s.fractal.timer, null);
  const top = meadow(20); assert.ok(!upgradeFractal(top).ok);
});
test('the Fractal chapter is in the Mochipedia only while the meadow is open', () => {
  for (const two of [false, true]) { assert.ok(!bookPages(at(30), two).some(p => p.biome === FRACTAL.id)); const s = meadow(), p = bookPages(s, two).filter(q => q.biome === FRACTAL.id); assert.equal(p.flatMap(q => entriesOf(s, q)).length, FRACTAL_SPECIES.length); for (const q of p) if (q.kind === 'list') assert.ok(entriesOf(s, q).every(e => e.tier === q.tier)); if (two) assert.equal(p.length % 2, 0); }
  assert.ok(fractalPedia(meadow()).every(e => e.hatched === 0));
});
test('the fractal Mochi: own ids and names, no "pus", and the drawing of each ships', () => {
  const ships = new Set(plan().files); assert.equal(new Set(FRACTAL_SPECIES.map(x => x.id)).size, FRACTAL_SPECIES.length); assert.equal(new Set(FRACTAL_SPECIES.map(x => x.name)).size, FRACTAL_SPECIES.length);
  for (const x of FRACTAL_SPECIES) { assert.ok(!/pus/i.test(x.name), x.name); assert.ok(ships.has(`assets/mochi_hollow/pets/${x.town}/${x.body}/idle_4x2_128px.png`), x.id); } for (let t = 0; t < 5; t++) assert.ok(ships.has(`${FRACTAL_DIR}egg_${t}.webp`)); assert.ok(ships.has(`${FRACTAL_DIR}basin.webp`));
});
test('saves of version 28 keep an open meadow, and a broken one is noticed', () => {
  const old = JSON.parse(JSON.stringify(at(25))); old.fractal = { price: 5e18, openedAt: T0 }; old.version = 28; const m = migrate(old); assert.equal(m.version, SAVE_VERSION); assert.deepEqual(m.fractal, { ...newFractal(), price: 5e18, openedAt: T0 }); assert.deepEqual(validate(m), []);
  assert.ok(!fractalFine({ ...newFractal(), mochi: { nobody: { first: 1, count: 1 } } })); assert.ok(!fractalFine({ ...newFractal(), level: 21 }));
});
test('the painter gives a picture with light in it for every rarity', () => {
  const f = new Uint8ClampedArray(128 * 128 * 4); for (let y = 30; y < 110; y++) for (let x = 30; x < 98; x++) { const i = (y * 128 + x) * 4, eye = y > 60 && y < 68 && (Math.abs(x - 50) < 4 || Math.abs(x - 78) < 4); f.set(eye ? [20, 20, 30, 255] : [200, 170, 150, 255], i); }
  for (let t = 0; t < 5; t++) { const p = new FractalPainter({ frame: f, fractal: t, seed: 3 }).cell(5); assert.equal(p.length, CELL * CELL * 4); const eye = ((64 + 16) * CELL + 50 + 16) * 4; assert.ok(p[eye] + p[eye + 1] + p[eye + 2] > 600, `${t}`); assert.ok(p.every(Number.isFinite)); }
});
