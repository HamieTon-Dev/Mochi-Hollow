import test from 'node:test';
import assert from 'node:assert/strict';
import { DESIRES, hourAt, isNight, liking, NIGHT, pickDesire, seenActivityAt, skyAt, STROLL, strollAt, strolling, tastes, type Desire } from '../src/game/daytime.ts';
import { activityAt, rhythmOf, workSeconds } from '../src/game/economy.ts';

const DAY = 86400, MID = 20000 * DAY;   // midnight, zone 0

test('daytime: the hour is the clock in the player\'s zone', () => {
  assert.equal(hourAt(MID, 0), 0);
  assert.equal(hourAt(MID + 13.5 * 3600, 0), 13.5);
  assert.equal(hourAt(MID, -5 * 3600), 19);
  const d = new Date(1797655000 * 1000);
  assert.ok(Math.abs(hourAt(1797655000) - (d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600)) < 1e-6);
});

test('daytime: noon is clear, midnight is dark blue moonlight, and the light never jumps', () => {
  assert.deepEqual(skyAt(12), { light: [1, 1, 1], lamps: 0, moon: 0, sun: 0 });
  const n = skyAt(0); assert.ok(n.moon === 1 && n.lamps === 1 && n.light[2] > n.light[0]);
  assert.deepEqual(skyAt(24), n);
  for (const h of [6.5, 19]) { const s = skyAt(h); assert.ok(s.sun === 1 && s.light[0] > s.light[2]); }
  for (let m = 1; m <= 1440; m++) { const a = skyAt((m - 1) / 60), b = skyAt(m / 60);
    for (const k of [0, 1, 2]) assert.ok(Math.abs(a.light[k] - b.light[k]) < 0.02, `minute ${m}`); }
});

test('daytime: naps that start at night last 1.3x; by day nothing changes; pay is untouched', () => {
  for (const seed of [3, 77, 4242, 999983]) {
    const rh = rhythmOf(seed), nap = rh.segments.find(x => x.act === 'sleep')!.len;
    const asleep = (from: number) => { let t = from; const is = (x: number) => seenActivityAt(seed, x, 0).act === 'sleep';
      while (is(t)) t++; while (!is(t)) t++; const a = t; while (is(t)) t++; return t - a; };
    assert.ok(Math.abs(asleep(MID + 22 * 3600) - nap * NIGHT.sleep) <= 1);
    assert.equal(asleep(MID + 11 * 3600), nap);
    for (let t = MID + 10 * 3600; t < MID + 12 * 3600; t += 37) assert.equal(seenActivityAt(seed, t, 0).act, activityAt(seed, t).act);
    const c = rh.cycle, per = (h: number) => workSeconds(seed, MID + h * 3600, MID + h * 3600 + c);
    assert.ok(Math.abs(per(23) - per(12)) < 1e-6 && Math.abs(per(23) - rh.workPerCycle) < 1e-6);
  }
  assert.ok(isNight(23) && isNight(3) && !isNight(6) && !isNight(12));
});

test('stroll: every Mochi explores about a quarter of the time, in its own stretches of random length, and never in its sleep', () => {
  let on = 0, all = 0; const DAY = 86400, lens = new Set<number>(), starts = new Set<number>();
  for (let seed = 1; seed <= 60; seed++) {
    let mine = 0;
    for (let t = 1e6; t < 1e6 + DAY; t += 10) { const s = strollAt(seed * 7919, t); all++; if (s.on) { on++; mine++; assert.ok(t >= s.start && t < s.end); const len = s.end - s.start; lens.add(Math.round(len)); starts.add(Math.round(s.start % STROLL.cycle));
      assert.ok(len >= STROLL.cycle * (STROLL.share - STROLL.spread) - 1e-6 && len <= STROLL.cycle * (STROLL.share + STROLL.spread) + 1e-6); } }
    assert.ok(mine / (DAY / 10) > 0.2 && mine / (DAY / 10) < 0.3, `seed ${seed}: ${mine / (DAY / 10)}`);
  }
  assert.ok(Math.abs(on / all - STROLL.share) < 0.01, `share ${on / all}`); assert.ok(lens.size > 50 && starts.size > 200, 'no two alike');
  assert.deepEqual(strollAt(5, 123456), strollAt(5, 123456));
  // at one moment only some of the town is out, never everybody
  for (let t = 2e6; t < 2e6 + 7200; t += 300) { let out = 0; for (let seed = 1; seed <= 200; seed++) if (strollAt(seed * 31, t).on) out++; assert.ok(out > 20 && out < 85, `${out} of 200`); }
  for (let seed = 1; seed <= 40; seed++) for (let t = 3e6; t < 3e6 + DAY; t += 61) if (seenActivityAt(seed, t, 0).act === 'sleep') assert.equal(strolling(seed, t, 0), false);
});

test('stroll desires: every Mochi has its own tastes, fixed for life, and follows them without doing the same thing over and over', () => {
  const kinds = Object.keys(DESIRES) as Desire[];
  // the same Mochi always likes the same things; two Mochi differ
  assert.deepEqual(tastes(4242), tastes(4242));
  assert.notDeepEqual(tastes(4242).like, tastes(4243).like);
  const tops = new Set<string>();
  for (let seed = 1; seed <= 300; seed++) {
    const t = tastes(seed * 7919);
    assert.ok(t.calm >= 0 && t.calm < 1);
    for (const k of kinds) assert.ok(t.like[k] >= DESIRES[k] * 0.3 && t.like[k] <= DESIRES[k] * 1.7, `${k} of ${seed}`);
    tops.add(kinds.reduce((a, k) => t.like[k] > t.like[a] ? k : a));
  }
  assert.equal(tops.size, kinds.length, 'each desire is the favourite of some Mochi');
  // only what is there can be chosen; the eggs, the friend and the own spot never twice in a row
  const like = tastes(99).like;
  for (let i = 0; i < 400; i++) {
    const roll = (i + 0.5) / 400;
    assert.ok(['roam', 'spot', 'eggs'].includes(pickDesire(like, roll, ['roam', 'spot', 'eggs'])));
    for (const last of ['eggs', 'friend', 'spot'] as const) assert.notEqual(pickDesire(like, roll, kinds, last), last);
  }
  assert.equal(pickDesire(like, 0.5, ['roam'], 'roam'), 'roam');
  assert.equal(pickDesire(like, 0.5, ['spot'], 'spot'), 'spot', 'with nothing else to choose it stays');
  // over many choices the shares follow the tastes
  const n: Record<string, number> = {}; let last: Desire | undefined;
  let r = 12345; const roll = () => { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; return r / 4294967296; };
  for (let i = 0; i < 20000; i++) { last = pickDesire(DESIRES, roll(), kinds, last); n[last] = (n[last] ?? 0) + 1; }
  assert.ok(n.decor > n.eggs && n.decor > n.friend && n.decor > n.roam, JSON.stringify(n));
  for (const k of kinds) assert.ok(n[k] > 1500, `${k} happens often enough: ${n[k]}`);
  // a liking belongs to the Mochi and the thing
  assert.equal(liking(5, 'core:1'), liking(5, 'core:1'));
  assert.notEqual(liking(5, 'core:1'), liking(5, 'core:2'));
  assert.notEqual(liking(5, 'core:1'), liking(6, 'core:1'));
});
