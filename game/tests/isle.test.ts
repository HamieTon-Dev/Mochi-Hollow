// Paradise Island: Captain Coco's story from start to end, every place on the beach can be walked to, fish, the favor of the day, and old saves.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ASKS, BEACH, COCO, FISH, ISLE, ISLE_ART, shoreY } from '../src/data/isle.ts';
import { existsSync } from 'node:fs';
import { newGame, SAVE_VERSION, type GameState } from '../src/game/economy.ts';
import { DAY, dayOf } from '../src/game/goals.ts';
import { askReady, askToday, askWaiting, canFish, castLine, did, finds, finishAsk, fishKinds, friendHearts, isleLines, isleOpen, landFish, loseFish, luckyFloat, mendPier, pickUp, shellSpots, shyCast, stepOf, storyDone, takeAsk, talked } from '../src/game/isle.ts';
import { reach, reached } from '../src/game/advMap.ts';
import { beachNav } from '../src/game/beach.ts';
import { migrate, validate } from '../src/game/save.ts';

const T0 = 5e6, fresh = (n = 1) => newGame(T0 + n, n);
const again = (s: GameState): GameState => { const b = migrate(JSON.parse(JSON.stringify(s))); assert.deepEqual(validate(b), []); return b; };
/** Plays one step the way a player would. */
function step(s: GameState): void {
  const t = stepOf(s)!, at = s.isle.step;
  if (t.do === 'talk') { talked(s); }
  else if (t.do === 'mend') assert.ok(mendPier(s));
  else if (t.do === 'fish') { for (let i = 0; i < t.n!; i++) { assert.ok(castLine(s, false)); assert.ok(landFish(s)); } }
  else { const n = finds(s)!.at.length; assert.equal(n, t.n); assert.ok(!pickUp(s, 99)); for (let i = 0; i < n; i++) { assert.equal(s.isle.step, at); assert.ok(pickUp(s, i)); if (i < n - 1) assert.ok(!pickUp(s, i)); } }
  assert.equal(s.isle.step, at + 1);
}
test('island: the story can be played to the end, saved after every step, and pays each chapter once', () => {
  let s = fresh(); assert.equal(isleOpen(s), false); s.adv.done = 1; assert.ok(isleOpen(s)); let coins = s.ledger.wallet.coins, paid = 0;
  assert.equal(mendPier(s), false); assert.equal(castLine(s, true), null); assert.equal(pickUp(s, 0), false); assert.equal(askWaiting(s), null);
  while (!storyDone(s)) { assert.ok(isleLines(s).length >= 2 && isleLines(s).length <= 4); step(s); s = again(s); if (s.ledger.wallet.coins > coins) { paid++; coins = s.ledger.wallet.coins; } }
  assert.equal(paid, 3); assert.equal(friendHearts(s), 3); assert.equal(s.isle.hearts, 10 + fishKinds(s)); assert.equal(s.fruit.common, fresh().fruit.common + 1); assert.equal(talked(s), null);
  for (const w of ['planks', 'mend', 'logs', 'cargo'] as const) assert.ok(did(s, w));
});
test('island: the pier and the fishing open when the story says so', () => {
  const s = fresh(2); assert.equal(did(s, 'mend'), false); while (!did(s, 'mend')) { assert.equal(canFish(s), false); step(s); } while (stepOf(s)!.do !== 'fish') step(s); assert.ok(canFish(s));
});
test('island: a different favor every day, paid once, and five friendship hearts bring the Lucky Float', () => {
  let s = fresh(3); while (!storyDone(s)) step(s); const kinds = new Set<string>(); assert.equal(luckyFloat(s), false);
  for (let d = 0; d < 6; d++) {
    const h = s.isle.hearts, c = s.ledger.wallet.coins; kinds.add(askWaiting(s)!); assert.ok(takeAsk(s)); assert.equal(takeAsk(s), false); assert.equal(finishAsk(s), null); const a = askToday(s)!; let news = 0;
    if (a.kind === 'shells') for (let i = 0; i < 5; i++) assert.ok(pickUp(s, i)); else for (let i = 0; i < 3; i++) { castLine(s, true); if (landFish(s)!.first) news++; }
    s = again(s); assert.ok(askReady(s)); assert.ok(finishAsk(s)); assert.equal(finishAsk(s), null); assert.equal(s.isle.hearts, h + ISLE.askHearts + news); assert.ok(s.ledger.wallet.coins > c); assert.equal(askWaiting(s), null); assert.equal(finds(s), null);
    s.clock.simNow = (dayOf(s) + 1) * DAY + 60;
  }
  assert.equal(kinds.size, 2); assert.ok(luckyFloat(s)); assert.equal(friendHearts(s), 5);
  assert.ok(takeAsk(s)); s.clock.simNow += DAY; assert.equal(askToday(s), null); assert.ok(askWaiting(s), 'a favor that was not finished makes room for a new one');
});
// Since 2026-12-22 (owner: players could not catch the last two fish) a kind of the night that was never met takes every third cast at any hour: tests/fishing.test.ts.
test('island: fish come by their odds, by day a night kind bites only as a first meeting, and reloading never changes a bite', () => {
  const s = fresh(4); while (!canFish(s)) step(s); const seen: Record<string, number> = {};
  const f = castLine(s, false)!; assert.equal(castLine(again(s), true)!.id, f.id); loseFish(s); assert.equal(landFish(s), null);
  for (let i = 0; i < 4000; i++) { const met = { ...s.isle.fish }, shy = shyCast(s); castLine(s, i % 2 === 1); const id = s.isle.line!; if (i % 2 === 0 && FISH.find(x => x.id === id)!.night) assert.ok(shy && !met[id], 'by day a night kind bites only on a shy cast, and only while it was never met'); seen[id] = (seen[id] ?? 0) + 1; landFish(s); }
  assert.equal(fishKinds(s), FISH.length); assert.ok(seen.sardine > seen.golden * 4); assert.ok(seen.golden > 40);
});
test('island: everything on the beach can be walked to, and only the mended pier leads over the water', () => {
  for (const whole of [false, true]) {
    const nav = beachNav(whole), seen = reach(nav, BEACH.start), ok = (p: { x: number; y: number }, what: string) => assert.ok(reached(nav, seen, p), `${what} ${p.x},${p.y}`);
    for (const k of ['planks', 'logs', 'cargo', 'shells', 'folk'] as const) BEACH[k].forEach(p => { ok(p, k); assert.ok(p.y > shoreY(p.x) + 30, `${k} in the sea`); });
    ok({ x: BEACH.coco.x, y: BEACH.coco.y + 105 }, 'coco'); ok({ x: BEACH.pier.x, y: BEACH.pier.y + 60 }, 'pier'); assert.equal(reached(nav, seen, BEACH.end), whole); assert.equal(reached(nav, seen, { x: 500, y: 500 }), false);
  }
  for (let d = 0; d < 60; d++) assert.equal(new Set(shellSpots(d).map(p => p.x)).size, 5);
});
test('island: texts are short enough, pictures exist, and older saves start on an untouched island', () => {
  assert.ok(COCO.every(x => (x.say ?? '').length <= 260 && (x.more ?? '').length <= 260)); assert.equal(COCO.reduce((a, x) => a + (x.hearts ?? 0), 0), 10); assert.ok(Object.values(ASKS).every(a => a.n >= 3));
  for (const id of ISLE_ART) assert.ok(existsSync(`public/assets/mochi_hollow/world/isle/${id}.png`), id);
  const old = JSON.parse(JSON.stringify(fresh(5))) as Record<string, unknown>; delete old.isle; old.version = 22; const s = migrate(old); assert.equal(s.version, SAVE_VERSION); assert.equal(s.isle.step, 0); assert.deepEqual(validate(s), []);
  s.isle.step = 99; assert.ok(validate(s).includes('island'));
});
