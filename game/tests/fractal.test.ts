import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { FRACTAL, FRACTAL_DIR, PLACES, PLANTS, RESTS, TREES } from '../src/data/fractal.ts';
import { concertPoints, placesOf } from '../src/data/places.ts';
import { allowed, MUSIC } from '../src/data/music.ts';
import { TIPS } from '../src/data/tips.ts';
import { decorSlots } from '../src/game/goals.ts';
import { credit } from '../src/game/ledger.ts';
import { incomePerHour, newGame, SAVE_VERSION, scoreForLevel, type GameState } from '../src/game/economy.ts';
import { echoShows, fractalOpen, fractalPrice, openFractal } from '../src/game/fractal.ts';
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
  const old = JSON.parse(JSON.stringify(newGame(T0))); delete old.fractal; old.version = 27; const m = migrate(old); assert.equal(m.version, SAVE_VERSION); assert.deepEqual(m.fractal, { price: null, openedAt: null }); assert.deepEqual(validate(m), []);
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
