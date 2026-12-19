import test from 'node:test';
import assert from 'node:assert/strict';
import { hourAt, isNight, NIGHT, seenActivityAt, skyAt } from '../src/game/daytime.ts';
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
