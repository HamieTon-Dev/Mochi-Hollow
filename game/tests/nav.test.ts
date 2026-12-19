// Mochi walk around props, never through them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { footprint, NavGrid, type Pt } from '../src/world/nav.ts';

const clear = (nav: NavGrid, a: Pt, path: Pt[]) => {
  let from = a;
  for (const to of path) { for (let i = 0; i <= 200; i++) if (!nav.isOpen(from.x + (to.x - from.x) * i / 200, from.y + (to.y - from.y) * i / 200)) return false; from = to; }
  return true;
};
test('walking: a small flower in the way is walked around', () => {
  const nav = new NavGrid(800, 800), a = { x: 100, y: 400 }, b = { x: 700, y: 400 };
  nav.mark(footprint(400, 412, 35));
  const path = nav.find(a, b);
  assert.ok(path.length > 1); assert.ok(clear(nav, a, path)); assert.deepEqual(path.at(-1), b);
});
test('walking: a crowded field never makes a Mochi cross a prop', () => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const nav = new NavGrid(2000, 2000); for (let i = 0; i < 120; i++) nav.mark(footprint(rnd() * 2000, rnd() * 2000, 30 + rnd() * 60));
  for (let i = 0; i < 300; i++) {
    const a = nav.nearestOpen({ x: rnd() * 2000, y: rnd() * 2000 }), b = { x: rnd() * 2000, y: rnd() * 2000 };
    assert.ok(clear(nav, a, nav.find(a, b)));
  }
});
test('walking: an unreachable place means going as near as possible, not through the wall', () => {
  const nav = new NavGrid(800, 800), a = { x: 100, y: 410 }; nav.blockRect(400, 0, 440, 799);
  const path = nav.find(a, { x: 700, y: 410 });
  assert.ok(clear(nav, a, path)); assert.ok(path.at(-1)!.x > 360 && path.at(-1)!.x < 400);
});
test('walking: a Mochi standing in a prop steps out first; removing a prop keeps its neighbour solid', () => {
  const nav = new NavGrid(800, 800), one = footprint(400, 400, 60), two = footprint(440, 400, 60); nav.mark(one); nav.mark(two);
  const path = nav.find({ x: 400, y: 380 }, { x: 700, y: 380 });
  assert.ok(nav.isOpen(path[0].x, path[0].y)); assert.ok(clear(nav, path[0], path.slice(1)));
  nav.unmark(one); assert.equal(nav.isOpen(440, 376), false); nav.unmark(two); assert.equal(nav.isOpen(440, 376), true);
});
