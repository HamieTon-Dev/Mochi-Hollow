// The folded side buttons: what they show in turn, when they call, and that the opened bar stays on the screen beside its button.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { barPlace, calling, faces } from '../src/game/sideGroups.ts';

test('groups: the name first, then every member with something to tell; only a ready one calls', () => {
  const f = faces('Machines', [{ kind: 'a', says: { text: '2h' } }, { kind: 'b', says: { text: 'Free play', ready: true } }, { kind: 'c', says: null }, { kind: 'd', says: { text: 'Rare egg', ready: true }, quiet: true }]);
  assert.deepEqual(f.map(x => x.says.text), ['Machines', '2h', 'Free play']); assert.deepEqual(calling(f), ['b']); assert.deepEqual(calling(faces('Eggs', [{ kind: 'a', says: { text: '5m' } }])), []);
  assert.equal(faces('Machines', [{ kind: 'a', says: null }]).length, 1);
});
test('groups: the bar lies on the screen and never on its own button', () => {
  for (const [w, h] of [[720, 1280], [720, 1558], [1558, 720], [960, 1280]]) for (const k of [0.6, 1, 1.4]) for (const n of [2, 4]) for (const row of [false, true]) for (const far of [false, true]) for (const u of [0.1, 0.5, 0.9]) {
    const bw = 84 * k, bh = 82 * k, at = row ? { x: 60 + u * (w - 120), y: far ? h - 180 : 200, w: bw, h: bh } : { x: far ? w - 12 - bw / 2 : 12 + bw / 2, y: 60 + u * (h - 120), w: bw, h: bh }, W = (n * 94 + 14) * k, H = 110 * k, free = { x0: 10, y0: 10, x1: w - 10, y1: h - 10 };
    const p = barPlace(at, W, H, free, row), x0 = p.x - W * p.z / 2, x1 = p.x + W * p.z / 2, y0 = p.y - H * p.z / 2, y1 = p.y + H * p.z / 2, why = JSON.stringify([w, h, k, n, row, far, u, p]);
    assert.ok(x0 >= 9.9 && x1 <= w - 9.9 && y0 >= 9.9 && y1 <= h - 9.9, why); assert.ok(p.z > 0.8, why); assert.ok(x1 <= at.x - bw / 2 || x0 >= at.x + bw / 2 || y1 <= at.y - bh / 2 || y0 >= at.y + bh / 2, why);
  }
});
