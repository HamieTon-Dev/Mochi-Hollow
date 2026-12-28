// The short way of drawing (src/core/quickDraw.ts) and the small picture (src/core/smallPicture.ts), owner 2026-12-28.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const { stripTypeScriptTypes } = await import('node:module') as unknown as { stripTypeScriptTypes(s: string): string };
const load = async (f: string, names: string[]) => await import(`data:text/javascript,${encodeURIComponent(stripTypeScriptTypes(names.map(n => { const m = new RegExp(`export (?:const|function) ${n}\\b[^\\n]*(?:\\n(?:  |\\})[^\\n]*)*`).exec(src(f)); assert.ok(m, n); return m[0]; }).join('\n')))}`);

test('only what is wholly off the screen is left out', async () => {
  const { corners, outside } = await load('src/core/quickDraw.ts', ['corners', 'outside']) as { corners(m: number[], x: number, y: number, xw: number, yh: number, o: Float32Array): void; outside(q: ArrayLike<number>, w: number, h: number): boolean };
  const at = (x: number, y: number, m = [1, 0, 0, 1]) => { const q = new Float32Array(8); corners([...m, x, y], -10, -10, 10, 10, q); return outside(q, 100, 200); };
  assert.equal(at(50, 50), false); assert.equal(at(-9, 50), false); assert.equal(at(-11, 50), true); assert.equal(at(109, 209), false); assert.equal(at(111, 50), true); assert.equal(at(50, 211), true); assert.equal(at(50, -11), true);
  assert.equal(at(-13, 50, [0.7071, 0.7071, -0.7071, 0.7071]), false, 'turned, its corner still reaches in'); assert.equal(at(50, 100, [20, 0, 0, 20]), false, 'larger than the screen');
});
test('the small picture never cuts off a point that was asked for', async () => {
  const { shrink } = await load('src/core/smallPicture.ts', ['shrink']) as { shrink(b: number[], k: number): number[] };
  assert.deepEqual(shrink([0, 0, 960, 1280], 0.75), [0, 0, 720, 960]);
  for (const b of [[3, 5, 101, 77], [11, 0, 1, 1], [0, 7, 333, 9]]) { const [x, y, w, h] = shrink(b, 0.75); assert.ok(x <= b[0] * 0.75 && y <= b[1] * 0.75 && x + w >= (b[0] + b[2]) * 0.75 && y + h >= (b[1] + b[3]) * 0.75); }
});
test('no screen is painted with more points than it has', async () => {
  const { fitPoints } = await load('src/core/smallPicture.ts', ['fitPoints']) as { fitPoints(k: number, a: number, r: number): number };
  assert.equal(fitPoints(1, 960, 1620), 1, 'iPad: the glass has more'); assert.equal(fitPoints(1, 800, 800), 1); assert.equal(Math.round(1778 * fitPoints(1, 1778, 1280)), 1280); assert.ok(fitPoints(0.75, 1778, 1280) < 0.55); assert.equal(fitPoints(1, 800, 0), 1, 'not laid out yet');
});
test('the engine still draws a plain picture the way the short way copies', () => {
  const E = 'node_modules/phaser/src/renderer/webgl/renderNodes/', quad = src(`${E}BatchHandlerQuad.js`);
  assert.match(quad, /batchQuad: function \(currentContext, glTexture, quad, uvSource, tints, renderOptions\)/); assert.match(src(`${E}submitter/SubmitterQuad.js`), /tints\[4\] = getTint\(tint2TopLeft, tintEffect \/ 255\)/);
  assert.match(src(`${E}transformer/TransformerImage.js`), /gameObject\.willRoundVertices\(camera, onlyTranslate\)/);
});
