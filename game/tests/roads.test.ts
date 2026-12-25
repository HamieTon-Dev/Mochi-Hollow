// Visitors' roads: four or five in every biome, clear of buildings and names, and walkable from the first day. Plus the place of the joystick.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BIOMES } from '../src/data/biomes.ts';
import { LARGE, SMALL } from '../src/data/venues.ts';
import { worldPoint } from '../src/world/layout.ts';
import { kept, roadsOf } from '../src/world/roads.ts';
import { STICK_R, stickAt, USUAL_STICK } from '../src/ui/stickSpot.ts';


for (const MAP of [SMALL, LARGE]) for (const b of BIOMES) test(`roads: ${b.name}, ${MAP === LARGE ? 'large' : 'small'} town, has four or five, clear of everything`, () => {
  const roads = roadsOf(b.id, MAP), boxes = kept(b.id, MAP); assert.ok(roads.length >= 4 && roads.length <= 5); assert.equal(new Set(roads.map(r => r.side)).size, 4);
  for (const r of roads) {
    const [out] = r.way, end = r.way[r.way.length - 1]; assert.ok(out.x < 0 || out.y < 0 || out.x > MAP.w || out.y > MAP.h); assert.ok(end.x > 300 && end.x < MAP.w - 300);
    for (const p of r.way) assert.ok(boxes.every(q => p.x < q.x0 || p.x > q.x1 || p.y < q.y0 || p.y > q.y1), `${r.side} road runs through something at ${Math.round(p.x)},${Math.round(p.y)}`);
    for (let i = 1; i < r.way.length; i++) assert.ok(Math.hypot(r.way[i].x - r.way[i - 1].x, r.way[i].y - r.way[i - 1].y) < 160);
    const s = r.side === 'north' ? 1.4 : 1.1, art = r.side === 'north' || r.side === 'south' ? { x0: r.post.x - 128 * s, x1: r.post.x + 128 * s, y0: r.post.y - 215 * s, y1: r.post.y } : { x0: r.post.x - 118, x1: r.post.x + 118, y0: r.post.y - 120, y1: r.post.y + 8 };
    const hit = boxes.find(q => q.x0 < art.x1 && q.x1 > art.x0 && q.y0 + 125 < art.y1 && q.y1 > art.y0); assert.ok(!hit, `${r.side} sign covers something: ${JSON.stringify([art, hit])}`);
  }
  const [u0, v0, u1, v1] = b.territories[0].region, top = worldPoint(MAP, u0, v0).y, low = worldPoint(MAP, u1, v1).y;
  assert.ok(roads.filter(r => r.way.slice(1).every(p => p.y >= top && p.y <= low)).length >= 2, 'at least two roads on open land from the start');
});
test('joystick: stays on every screen, wherever the player puts it', () => {
  for (const [w, h] of [[720, 1280], [720, 1560], [1600, 720], [960, 1280], [2275, 1280]]) for (const ui of [0.8, 1, 1.4]) for (const s of [USUAL_STICK, { x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 0, y: 1 }]) {
    const e = { top: 40, bottom: 60, left: 0, right: 0 }, p = stickAt(w, h, e, s, ui), r = STICK_R * p.k; assert.ok(p.x - r >= 0 && p.x + r <= w && p.y - r >= e.top && p.y + r <= h - e.bottom, JSON.stringify([w, h, ui, s, p]));
  }
});
