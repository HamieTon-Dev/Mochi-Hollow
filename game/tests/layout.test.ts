// Nothing on the map may cover the warming eggs or an upgrade bar, in any biome. Uses the real size of every drawing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { BIOMES } from '../src/data/biomes.ts';
import { type Places, placesOf } from '../src/data/places.ts';
import { CONCERT } from '../src/data/venues.ts';
import { DECOR, PACK_DECOR } from '../src/data/goals.ts';
import { HATCHERY } from '../src/data/economy.ts';
import { MACHINE_KINDS, type MachineKind } from '../src/data/machines.ts';
import { PIXEL_STATION_ART, workstationDef } from '../src/data/workstations.ts';
import { decorSlots } from '../src/game/goals.ts';
import { eggSlots, visualStage } from '../src/game/economy.ts';
import { type Box, boxesTouch, EGG_NO_WALK, EGG_SCALE, EGG_ZONE, eggSpots, EXTRAS, festSpot, HATCHERY_SEATS, spotDrop, PROP_OY, STATUS_BOX, STATUS_Y, WORLD_SCALE, worldPoint } from '../src/world/layout.ts';


/** The drawn part of a picture (or of all frames of a strip), as fractions of one frame. */
const seen = new Map<string, Box>();
function drawn(url: string, frames = 1): Box {
  const hit = seen.get(url); if (hit) return hit;
  const b = readFileSync(`public/${url}`), idat: Buffer[] = []; let w = 0, h = 0;
  for (let p = 8; p < b.length;) {
    const n = b.readUInt32BE(p), t = b.toString('latin1', p + 4, p + 8), d = b.subarray(p + 8, p + 8 + n);
    if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); assert.deepEqual([d[8], d[9], d[12]], [8, 6, 0], `${url}: save it as a plain 8-bit RGBA PNG`); }
    if (t === 'IDAT') idat.push(d);
    p += n + 12;
  }
  const raw = inflateSync(Buffer.concat(idat)), row = w * 4, px = Buffer.alloc(row * h), fw = w / frames, out = { x0: fw, y0: h, x1: 0, y1: 0 };
  for (let y = 0; y < h; y++) for (let i = 0; i < row; i++) {
    const f = raw[y * (row + 1)], at = y * row + i, a = i >= 4 ? px[at - 4] : 0, u = y ? px[at - row] : 0, c = i >= 4 && y ? px[at - row - 4] : 0;
    const q = a + u - c, pa = Math.abs(q - a), pb = Math.abs(q - u), pc = Math.abs(q - c);
    px[at] = raw[y * (row + 1) + 1 + i] + (f === 1 ? a : f === 2 ? u : f === 3 ? (a + u) >> 1 : f === 4 ? (pa <= pb && pa <= pc ? a : pb <= pc ? u : c) : 0);
    if (i % 4 === 3 && px[at] > 40) { const x = ((i - 3) / 4) % fw; out.x0 = Math.min(out.x0, x); out.x1 = Math.max(out.x1, x + 1); out.y0 = Math.min(out.y0, y); out.y1 = Math.max(out.y1, y + 1); }
  }
  const r = { x0: out.x0 / fw, y0: out.y0 / h, x1: out.x1 / fw, y1: out.y1 / h }; seen.set(url, r); return r;
}
/** Where a picture's drawn part lands on the map. w, h: size of one frame. A mirrored picture is covered both ways. */
function place(x: number, y: number, url: string, w: number, h: number, scale: number, ox: number, oy: number, frames = 1, flips = false): Box {
  const d = drawn(url, frames), l = flips ? Math.min(d.x0, 1 - d.x1) : d.x0, r = flips ? Math.max(d.x1, 1 - d.x0) : d.x1;
  return { x0: x + (l - ox) * w * scale, y0: y + (d.y0 - oy) * h * scale, x1: x + (r - ox) * w * scale, y1: y + (d.y1 - oy) * h * scale };
}
const pack = new Map((JSON.parse(readFileSync('public/assets/mochi_expansion/data/assets.json', 'utf8')) as { assets?: { key: string; path: string }[] } & { key: string; path: string }[]).assets?.map(a => [a.key, a.path])
  ?? (JSON.parse(readFileSync('public/assets/mochi_expansion/data/assets.json', 'utf8')) as { key: string; path: string }[]).map(a => [a.key, a.path]));
const prop = (key: string, x: number, y: number, scale: number) => place(x, y, `assets/mochi_expansion/${pack.get(key)}`, 256, 256, scale, 0.5, PROP_OY, 1, true);
const size = (url: string) => { const b = readFileSync(`public/${url}`); return [b.readUInt32BE(16), b.readUInt32BE(20)] as const; };
const shift = (b: Box, p: { x: number; y: number }): Box => ({ x0: b.x0 + p.x, y0: b.y0 + p.y, x1: b.x1 + p.x, y1: b.y1 + p.y });

/** Everything a station shows at a level. */
function station(type: string, x: number, y: number, level: number): Box[] {
  const st = visualStage(workstationDef(type), level), art = PIXEL_STATION_ART[st.texture];
  const [w, h] = art ? art.size ?? size(art.url) : [256, 256];
  return [art ? place(x, y, art.url, w, h, st.scale, 0.5, art.originY, art.frames) : prop(st.texture, x, y, st.scale * WORLD_SCALE * 1.35),
    ...(level >= 20 ? [prop('mh_b2_prop_flower_arch', x, y - 18 * WORLD_SCALE, 0.62 * WORLD_SCALE)] : []),
    ...(level >= 5 ? [-70, 70].map(dx => prop('mh_prop_picket_fence', x + dx * WORLD_SCALE, y - 14 * WORLD_SCALE, 0.36 * WORLD_SCALE)) : []),
    ...EXTRAS.filter(e => level >= e[0]).map(e => prop(e[1], x + e[2] * WORLD_SCALE, y + e[3] * WORLD_SCALE, e[4] * WORLD_SCALE))];
}

/** A machine's drawing over all its frames, and the two lines under it. */
function machine(l: Places, k: MachineKind): { art: Box; name: Box } {
  const p = worldPoint(l.size, l.machine[k].u, l.machine[k].v), url = `assets/mochi_hollow/world/machines/${k}.png`, d = drawn(url, 8);
  const rows = size(url)[1] / 256, y0 = rows > 1 ? 0 : d.y0;   // two rows of frames: take the whole height
  return { art: { x0: p.x + (d.x0 - 0.5) * 197, x1: p.x + (d.x1 - 0.5) * 197, y0: p.y + (y0 - 251 / 256) * 197, y1: p.y }, name: { x0: p.x - (k === 'claw' ? 68 : 84), x1: p.x + (k === 'claw' ? 68 : 84), y0: p.y + 20, y1: p.y + 76 } };
}

test('warming eggs: six fit without touching each other and stay on their ground', () => {
  const egg = drawn('assets/mochi_hollow/eggs/128px/00_COMMON/egg_0003.png'), K = 128 * EGG_SCALE;
  for (let lv = 1; lv <= HATCHERY.maxLevel; lv++) {
    const n = eggSlots(lv), boxes = eggSpots(n).map(p => ({ x0: p.x + (egg.x0 - 0.5) * K, x1: p.x + (egg.x1 - 0.5) * K, y0: p.y + 4 + (egg.y0 - 114 / 128) * K, y1: p.y + 8 }));
    assert.equal(boxes.length, n);
    for (const [i, b] of boxes.entries()) {
      assert.ok(b.x0 >= EGG_ZONE.x0 + 6 && b.x1 <= EGG_ZONE.x1 - 6 && b.y0 >= EGG_ZONE.y0 && b.y1 <= EGG_ZONE.y1, `slot ${i + 1} of ${n} leaves the egg ground`);
      for (const o of boxes.slice(i + 1)) assert.ok(!boxesTouch(b, o), `${n} slots: eggs touch`);
    }
  }
});

for (const wide of [false, true]) for (const d of BIOMES) {
  const l = placesOf(d.id, wide), b = { ...l.def, name: `${d.name}, ${wide ? 'large' : 'small'} town` }, MAP = l.size;
  const at = (p: { u: number; v: number }) => worldPoint(MAP, p.u, p.v), hub = at(b.hatchery), zone = shift(EGG_ZONE, hub);
  const plots = b.territories.flatMap(t => t.plots.map(p => ({ ...p, ...at(p) })));
  test(`warming eggs: nothing stands on them in ${b.name}`, () => {
    const hits: string[] = [], check = (name: string, boxes: Box[]) => { if (boxes.some(x => boxesTouch(x, zone))) hits.push(name); };
    for (const p of plots) for (const lv of [1, 2, 3, 5, 10, 15, 20, 30, 40, 50]) check(`${p.station} level ${lv}`, station(p.station, p.x, p.y, lv));
    for (const t of b.territories) for (const s of t.spots) { const p = at(s); check(s.prop, [prop(s.prop, p.x, p.y, (s.prop.includes('hot_spring') ? 0.85 : 0.5) * WORLD_SCALE)]); }
    for (const s of decorSlots(b.id, wide)) for (const d of [...DECOR, ...PACK_DECOR]) { const p = at(s); check(`${d.id} on ${s.id}`, [prop(d.prop, p.x, p.y, d.scale * WORLD_SCALE)]); }
    const cart = (n: string, p: { u: number; v: number }, pic: string) => { const c = at(p), url = `assets/mochi_hollow/world/kitchen/${pic}.png`; check(n, [place(c.x, c.y, url, ...size(url), 1, 0.5, 0.97)]); };
    cart('food cart', l.cart!, b.id === 'sprout_meadow' ? 'cart' : `cart_${b.id}`); cart('egg merchant', l.shop, 'cart_eggs');
for (const k of MACHINE_KINDS) check(`${k} machine`, [machine(l, k).art]);
    const f = at(festSpot(b.id, wide)); check('christmas tree', [{ x0: f.x - 180, y0: f.y - 300, x1: f.x + 180, y1: f.y + 20 }]);
    assert.deepEqual(hits, []);
  });
  test(`machines: they, their names and everything around them stay apart in ${b.name}`, () => {
    const hits: string[] = [], boxes = MACHINE_KINDS.map(k => ({ k, ...machine(l, k) }));
    const check = (n: string, list: Box[], slack = 0) => { for (const m of boxes) for (const o of list) for (const [part, x] of [['drawing', m.art], ['name', m.name]] as const) if (boxesTouch(x, { x0: o.x0 + slack, y0: o.y0 + slack, x1: o.x1 - slack, y1: o.y1 - slack })) hits.push(`${m.k} ${part}: ${n}`); };
    for (const p of plots) { for (const lv of [1, 5, 10, 20, 30, 50]) check(`${p.id} level ${lv}`, station(p.station, p.x, p.y, lv), 6); check(`${p.id} name`, [{ x0: p.x - 105, y0: p.y + 20, x1: p.x + 105, y1: p.y + 78 }]); }
    for (const t of b.territories) for (const s of t.spots) { const p = at(s); check(s.prop, [prop(s.prop, p.x, p.y, (s.prop.includes('hot_spring') ? 0.85 : 0.5) * WORLD_SCALE)], 6); }
    for (const [n, c] of [['food cart', at(l.cart!)], ['egg merchant', at(l.shop)]] as const) check(n, [{ x0: c.x - 120, y0: c.y - 235, x1: c.x + 120, y1: c.y + 78 }]);
    for (const s of decorSlots(b.id, wide)) for (const d of [...DECOR, ...PACK_DECOR]) { const p = at(s); check(`${d.id} on ${s.id}`, [prop(d.prop, p.x, p.y, d.scale * WORLD_SCALE)], 10); }
    const f = at(festSpot(b.id, wide)); check('christmas tree', [{ x0: f.x - 170, y0: f.y - 300, x1: f.x + 170, y1: f.y + 40 }]);
    for (const [i, x] of boxes.entries()) { for (const y of boxes.slice(i + 1)) if ([x.art, x.name].some(p => [y.art, y.name].some(q => boxesTouch(p, q)))) hits.push(`${x.k} and ${y.k}`); assert.ok(Math.min(x.art.x0, x.name.x0) >= 250, `${x.k} leaves the land`); }
    assert.deepEqual([...new Set(hits)], []);
  });
  test(`names on the ground: nothing that stands in front covers one in ${b.name}`, () => {
    const hits: string[] = [], len = (t: string, px: number) => t.length * px / 2;
    const names = [...plots.map(p => ({ n: workstationDef(p.station).name, y: p.y, b: { x0: p.x - len(workstationDef(p.station).name, 10.5), x1: p.x + len(workstationDef(p.station).name, 10.5), y0: p.y + 48 * WORLD_SCALE - 9, y1: p.y + 48 * WORLD_SCALE + 9 } })),
      ...MACHINE_KINDS.map(k => { const m = machine(l, k); return { n: k, y: m.art.y1, b: { ...m.name, x0: m.name.x0 + 14, x1: m.name.x1 - 14, y0: m.art.y1 + 24, y1: m.art.y1 + 70 } }; })];
    // 30: roofs and rocks are narrow at the top
    const check = (n: string, y: number, o: Box) => { for (const x of names) if (y > x.y && boxesTouch(x.b, { x0: o.x0 + 24, x1: o.x1 - 24, y0: o.y0 + 30, y1: o.y1 })) hits.push(`${x.n}: ${n}`); };
    for (const t of b.territories) for (const s of t.spots) { const p = at(s), y = p.y + spotDrop(b.id, s.v); check(s.prop, y, prop(s.prop, p.x, y, (s.prop.includes('hot_spring') ? 0.85 : 0.5) * WORLD_SCALE)); }
    for (const s of decorSlots(b.id, wide)) for (const d of [...DECOR, ...PACK_DECOR]) { const p = at(s); check(`${d.id} on ${s.id}`, p.y, prop(d.prop, p.x, p.y, d.scale * WORLD_SCALE)); }
    for (const k of MACHINE_KINDS) { const m = machine(l, k); check(`${k} machine`, m.art.y1, m.art); }
    for (const p of plots) for (const e of EXTRAS) { const o = prop(e[1], p.x + e[2] * WORLD_SCALE, p.y + e[3] * WORLD_SCALE, e[4] * WORLD_SCALE), own = names.find(x => x.n === workstationDef(p.station).name)!; if (boxesTouch(own.b, { x0: o.x0 + 6, x1: o.x1 - 6, y0: o.y0, y1: o.y1 - 5 })) hits.push(`${own.n}: its own ${e[1]}`); }
    assert.deepEqual([...new Set(hits)], []);
  });
  if (wide) test(`the concert area and both card displays stay free in ${b.name}`, () => {
    const c = at(l.concert!), hits: string[] = [], shows = l.displays.map(at), areas = [{ n: 'concert', b: { x0: c.x - CONCERT.w / 2, x1: c.x + CONCERT.w / 2, y0: c.y - CONCERT.h / 2, y1: c.y + CONCERT.h / 2 } }, ...shows.map((p, i) => ({ n: `display ${i + 1}`, b: { x0: p.x - 153, x1: p.x + 153, y0: p.y - 284, y1: p.y + 80 } }))];
    const check = (n: string, list: Box[]) => { for (const a of areas) for (const o of list) if (boxesTouch(a.b, o)) hits.push(`${a.n}: ${n}`); };
    for (const p of plots) { for (const lv of [1, 5, 20, 50]) check(p.id, station(p.station, p.x, p.y, lv)); check(`${p.id} name`, [{ x0: p.x - 105, y0: p.y + 20, x1: p.x + 105, y1: p.y + 78 }]); }
    for (const t of b.territories) for (const s of t.spots) { const p = at(s); check(s.prop, [prop(s.prop, p.x, p.y, (s.prop.includes('hot_spring') ? 0.85 : 0.5) * WORLD_SCALE)]); }
    for (const s of decorSlots(b.id, wide)) for (const d of [...DECOR, ...PACK_DECOR]) { const p = at(s); check(`${d.id} on ${s.id}`, [prop(d.prop, p.x, p.y, d.scale * WORLD_SCALE)]); }
    for (const k of MACHINE_KINDS) { const m = machine(l, k); check(k, [m.art, m.name]); }
    for (const p of [l.cart!, l.shop].map(at)) check('cart', [{ x0: p.x - 120, y0: p.y - 235, x1: p.x + 120, y1: p.y + 78 }]);
    const f = at(festSpot(b.id, wide)); check('christmas tree', [{ x0: f.x - 180, y0: f.y - 300, x1: f.x + 180, y1: f.y + 40 }]); for (const s of areas.slice(1)) if (boxesTouch(areas[0].b, s.b)) hits.push(s.n);
    for (const a of areas) assert.ok(a.b.x0 > 290 && a.b.x1 < MAP.w - 290, `${a.n} leaves the land`); assert.ok(Math.abs(shows[0].x - shows[1].x) > 1200); assert.deepEqual([...new Set(hits)], []);
  });
  if (!wide) test(`the sign about the larger town stands free in ${b.name}`, () => {
    const p = at(l.sign!), sign = { x0: p.x - 65, x1: p.x + 65, y0: p.y - 124, y1: p.y + 61 }, hits: string[] = [], check = (n: string, list: Box[]) => { for (const o of list) if (boxesTouch(sign, o)) hits.push(n); };
    for (const q of plots) { for (const lv of [1, 5, 20, 50]) check(q.id, station(q.station, q.x, q.y, lv)); check(`${q.id} name`, [{ x0: q.x - 105, y0: q.y + 20, x1: q.x + 105, y1: q.y + 78 }, shift(STATUS_BOX, { x: q.x, y: q.y + STATUS_Y.station })]); }
    for (const t of b.territories) for (const s of t.spots) { const q = at(s); check(s.prop, [prop(s.prop, q.x, q.y, (s.prop.includes('hot_spring') ? 0.85 : 0.5) * WORLD_SCALE)]); }
    for (const s of decorSlots(b.id, false)) for (const x of [...DECOR, ...PACK_DECOR]) { const q = at(s); check(`${x.id} on ${s.id}`, [prop(x.prop, q.x, q.y, x.scale * WORLD_SCALE)]); }
    const c = at(l.cart!), url = `assets/mochi_hollow/world/kitchen/${b.id === 'sprout_meadow' ? 'cart' : `cart_${b.id}`}.png`; check('food cart', [place(c.x, c.y, url, ...size(url), 1, 0.5, 0.97), shift(STATUS_BOX, { x: c.x, y: c.y + STATUS_Y.cart })]);
    assert.ok(p.x < MAP.w / 2 && p.y < MAP.h / 2, 'top left'); assert.deepEqual([...new Set(hits)], []);
  });
  test(`upgrade bars: all can run at once without covering each other in ${b.name}`, () => {
    const bars = [{ n: 'hatchery', b: shift(STATUS_BOX, { x: hub.x, y: hub.y + STATUS_Y.hatchery }) }, ...plots.map(p => ({ n: p.id, b: shift(STATUS_BOX, { x: p.x, y: p.y + STATUS_Y.station }) })),
      { n: 'cart', b: shift(STATUS_BOX, { x: at(l.cart!).x, y: at(l.cart!).y + STATUS_Y.cart }) }];
    for (const [i, x] of bars.entries()) {
      for (const y of bars.slice(i + 1)) assert.ok(!boxesTouch(x.b, y.b), `${x.n} and ${y.n}`);
      assert.ok(!boxesTouch(x.b, zone), `${x.n} bar lies on the eggs`);
      assert.ok(x.b.x0 >= 0 && x.b.x1 <= MAP.w && x.b.y0 >= 0, `${x.n} leaves the map`);
    }
  });
}

test('hatchery builders stand off the eggs', () => {
  for (const [x, y] of HATCHERY_SEATS) assert.ok(x < EGG_NO_WALK.x0 || x > EGG_NO_WALK.x1 || y < EGG_NO_WALK.y0);
});
test('upgrade bars: one layer above the map draws them all', () => {
  const views = readFileSync('src/world/views.ts', 'utf8');
  assert.equal([...views.matchAll(/\bbar\(/g)].length, 2, 'only BuildStatus may draw a bar: inside a building it ends up behind the picture');
  assert.match(views, /setDepth\(STATUS_DEPTH\)/);
  // whatever is drawn later must not go above the bars (the map debug grid is for development only)
  for (const f of ['src/scenes/WorldScene.ts', ...readdirSync('src/world').map(x => `src/world/${x}`)]) for (const m of readFileSync(f, 'utf8').matchAll(/DEPTH = ([\d.e]+)/g))
    assert.ok(Number(m[1]) <= 1.6e6, `${f}: ${m[0]}`);
});
