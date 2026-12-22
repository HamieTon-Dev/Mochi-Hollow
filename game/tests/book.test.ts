// The Mochipedia as a book: every Mochi is printed exactly once, chapters start on a left page, and the paper bends without tearing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame } from '../src/game/economy.ts';
import { bend, bookPages, entriesOf, pageOf, PER_PAGE } from '../src/game/book.ts';
import { BIOMES } from '../src/data/biomes.ts';
import { LAND_BOOK, pediaFor, winterPedia } from '../src/game/goals.ts';

for (const spread of [false, true]) test(`book: every Mochi stands on exactly one page (${spread ? 'two pages' : 'one page'})`, () => {
  const s = newGame(1e9, 2), pages = bookPages(s, spread);
  for (const b of BIOMES) for (const winter of [false, true]) {
    const all = winter ? winterPedia(s, b.id) : pediaFor(s, b.id), printed = pages.filter(p => p.biome === b.id && p.kind === 'list' && p.winter === winter).flatMap(p => entriesOf(s, p));
    assert.deepEqual(printed.map(e => e.art), all.map(e => e.art)); all.forEach((e, i) => assert.ok(entriesOf(s, pages[pageOf(pages, b.id, winter, i)]).some(x => x.art === e.art)));
  }
  assert.equal(pages.filter(p => p.biome === LAND_BOOK && p.kind === 'list').flatMap(p => entriesOf(s, p)).length, 29);   // 24 of the lands and the five star Mochi
  for (const p of pages) { const l = entriesOf(s, p); assert.ok(l.length <= PER_PAGE); if (p.kind === 'list') { assert.ok(l.length); if (!p.winter && p.biome !== LAND_BOOK) assert.ok(l.every(e => e.tier === p.tier)); } }
  if (spread) { assert.equal(pages.length % 2, 0); pages.forEach((p, i) => { if (p.kind === 'contents') assert.equal(i % 2, 0); }); }
});
test('book: a sheet lies flat right, bends over and lies flat left, always in one piece', () => {
  const flat = (t: number) => bend(t, 640, 30).at(-1)!.x1; assert.ok(Math.abs(flat(0) - 640) < 1e-6); assert.ok(Math.abs(flat(1) + 640) < 1e-6);
  for (let t = 0; t <= 1.0001; t += 0.02) { const l = bend(Math.min(1, t), 640, 30); let x = 0; for (const q of l) { assert.ok(Math.abs(q.x0 - x) < 1e-9); assert.ok(Math.abs(q.x1 - q.x0) <= 640 / 30 + 1e-6); assert.ok(q.light > 0.6 && q.light <= 1); assert.ok(q.tall >= 1 && q.tall < 1.15); x = q.x1; } }
});
