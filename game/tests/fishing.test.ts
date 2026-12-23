// Fishing from the pier. Owner, 2026-12-22: "Players are unable to catch the last two fish". They are the two kinds of the night, and they bit only
// while the phone's clock said night. Here: both come at any hour to whoever never met them, every other cast is settled exactly as before,
// a bite survives closing the game, and a player with ordinary hands lands every kind at 30 and at 60 pictures a second.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COCO, FISH, FISHING, type Fish } from '../src/data/isle.ts';
import { mix, rng } from '../src/game/advMap.ts';
import { newGame, type GameState } from '../src/game/economy.ts';
import { castLine, did, fishKinds, inGreen, landFish, landSeconds, loseFish, newReel, reelStep, shyCast } from '../src/game/isle.ts';
import { migrate, validate } from '../src/game/save.ts';

const LESSON = COCO.findIndex(x => x.do === 'fish'), NIGHT = FISH.filter(f => f.night), FEW = 2 * FISHING.shyEvery, day = false, dark = true;
/** Someone at the pier with so many casts made before: the story told, or still at another step of it. */
const angler = (n: number, casts = 0, step = COCO.length): GameState => { const s = newGame(1766400000 + n * 7919.37, n); s.adv.done = 1; s.isle.step = step; s.isle.casts = casts; return s; };
const kept = (s: GameState): GameState => { const b = migrate(JSON.parse(JSON.stringify(s))); assert.deepEqual(validate(b), []); return b; };
const missing = (s: GameState): Fish[] => NIGHT.filter(f => !s.isle.fish[f.id]);
/** What bit before the change: settled by the cast's own number, the kinds of the night only at night. */
const before = (s: GameState, night: boolean): string => {
  const r = rng(mix(mix(s.createdAt) ^ mix(s.isle.casts * 13 + 7))), pool = FISH.filter(f => night || !f.night);
  let roll = r() * pool.reduce((a, f) => a + f.weight, 0), i = 0; while (i < pool.length - 1 && roll >= pool[i].weight) roll -= pool[i++].weight; return pool[i].id;
};

test('fishing: the kinds, their order, how often they bite and how strong they are stay as they were', () => {
  assert.deepEqual(FISH.map(f => `${f.id} ${f.weight} ${f.pull}${f.night ? ' night' : ''}`), ['sardine 26 1', 'guppy 22 1', 'mackerel 18 2', 'puff 14 2', 'angel 9 2', 'golden 3 3', 'moonfish 16 2 night', 'starry 12 3 night']);
  assert.deepEqual(FISH.slice(-2), NIGHT, 'the last two kinds are the two of the night');
});

test('fishing: by day the last two kinds come to whoever never met them, each within a few casts', () => {
  assert.ok(FEW <= 6, 'a few casts');
  for (let n = 1; n <= 400; n++) {
    const s = angler(n, n % 53); let casts = 0;
    while (missing(s).length) { assert.ok(casts < FEW, `save ${n}: ${casts} casts by day, and ${missing(s).map(f => f.name).join(' and ')} never came`); assert.ok(castLine(s, day)); casts++; assert.ok(landFish(s)); }
    assert.ok(casts >= NIGHT.length); assert.ok(fishKinds(s) >= NIGHT.length);
  }
  // one that got away comes back with the next cast that belongs to the night, and so does the other kind after it
  const s = angler(7, 20); while (!shyCast(s)) { castLine(s, day); landFish(s); }
  const lost = castLine(s, day)!; assert.ok(lost.night); loseFish(s); assert.equal(missing(s).length, 2); const met: string[] = [];
  for (let i = 0; i < FEW; i++) { const turn = shyCast(s), f = castLine(s, day)!; assert.equal(!!f.night, turn); if (landFish(s)!.first && f.night) met.push(f.id); }
  assert.deepEqual(met.sort(), NIGHT.map(f => f.id).sort());
});

test('fishing: every other cast brings the same fish as before, and kinds of the night that were met keep to the night', () => {
  let shy = 0, plain = 0;
  for (let n = 1; n <= 200; n++) {
    const s = angler(n, n % 7), hour = rng(n);
    for (let i = 0; i < 80; i++) {
      const night = hour() < 0.4, old = before(s, night), want = missing(s), theirs = shyCast(s) && want.length > 0, f = castLine(s, night)!;
      if (theirs) { shy++; assert.ok(want.includes(f), 'that cast belongs to a kind of the night never met before'); } else { plain++; assert.equal(f.id, old, `save ${n}, cast ${s.isle.casts}`); }
      if (hour() < 0.9) landFish(s); else loseFish(s);
    }
    assert.equal(missing(s).length, 0);
  }
  assert.ok(shy >= 200 && plain > shy * 20, `${shy} casts for the night, ${plain} as before`);
  // long after: by day none of the night and the others by their weights, at night all eight by their weights
  const s = angler(999); for (const f of NIGHT) s.isle.fish[f.id] = 1;
  for (const night of [day, dark]) {
    const seen: Record<string, number> = {}, pool = FISH.filter(f => night || !f.night), sum = pool.reduce((a, f) => a + f.weight, 0), N = 20000;
    for (let i = 0; i < N; i++) { const old = before(s, night), f = castLine(s, night)!; assert.equal(f.id, old); seen[f.id] = (seen[f.id] ?? 0) + 1; landFish(s); }
    for (const f of FISH) assert.ok(Math.abs((seen[f.id] ?? 0) / N - (pool.includes(f) ? f.weight / sum : 0)) < 0.012, `${f.id} ${night ? 'at night' : 'by day'}: ${seen[f.id] ?? 0} of ${N}`);
  }
});

test("fishing: Captain Coco's lesson is as it was, and the first fish of the night comes soon after it", () => {
  for (let n = 1; n <= 120; n++) {
    const s = angler(n, 0, LESSON); let casts = 0; assert.equal(did(s, 'fish'), false);
    while (!did(s, 'fish')) { assert.equal(shyCast(s), false); const old = before(s, day), f = castLine(s, day)!; assert.equal(f.id, old); assert.ok(!f.night); if (n % 5 === 0 && s.isle.casts === 2) loseFish(s); else landFish(s); }
    while (missing(s).length) { assert.ok(casts++ < FEW, `save ${n}`); castLine(s, day); landFish(s); }
  }
});

test('fishing: a bite stays the same after closing the game, whatever the hour, and the save keeps its shape', () => {
  const s = angler(3, FISHING.shyEvery - 1); assert.ok(shyCast(s)); const f = castLine(s, day)!; assert.ok(f.night); assert.equal(shyCast(s), false);
  for (const night of [day, dark]) { const b = kept(s); assert.equal(castLine(b, night)!.id, f.id); assert.equal(b.isle.casts, s.isle.casts); }
  const b = kept(s), got = landFish(b)!; assert.equal(got.fish.id, f.id); assert.ok(got.first); assert.equal(b.isle.fish[f.id], 1); assert.equal(b.isle.line, null);
  assert.deepEqual(Object.keys(kept(b).isle).sort(), Object.keys(kept(angler(4)).isle).sort(), 'nothing new is saved');
});

// ---- a player with ordinary hands, at the rules the screen plays by (reelStep)
/** react: seconds from seeing the marker pass the middle of the green to the finger moving, give or take a fifth. eye: how exactly the marker is read, in parts of the bar.
 * rest: seconds between two moves of the finger, at least. tap: seconds to tap after the splash. */
type Hands = { react: number; eye: number; rest: number; tap: number };
const CAREFUL: Hands = { react: 0.25, eye: 0.02, rest: 0.08, tap: 0.45 }, ORDINARY: Hands = { react: 0.35, eye: 0.03, rest: 0.1, tap: 0.6 }, SLOW: Hands = { react: 0.5, eye: 0.05, rest: 0.14, tap: 0.9 };
/** Pulls one hooked fish in, frame by frame. `finger`: instead of hands that look, a finger that is down or up by the clock alone. Seconds it took, and the share of them in the green. */
function pullIn(fish: Fish, h: Hands, fps: number, swimmer: boolean, seed: number, finger?: (t: number) => boolean): { secs: number; green: number } {
  const r = rng(seed), bell = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()), reel = newReel(), o = { calm: false, swimmer };
  let now = 3 + r() * 20, t = 0, held = true, plan = -1, moved = 0, green = 0;   // the tap that hooked the fish is still down
  while (t < 300) {
    const dt = Math.min(0.05, (0.85 + r() * 0.3) / fps), had = reel.done; t += dt; now += dt; if (finger) held = finger(t);
    const step = reelStep(reel, fish, held, dt, now, o); assert.ok(reel.done >= had && reel.at >= 0 && reel.at <= 1, 'outside the green nothing is lost'); if (inGreen(reel, swimmer)) green += dt;
    if (step.landed) return { secs: t, green: green / t };
    if (finger) continue;
    if (plan >= 0 && t >= plan) { held = !held; plan = -1; moved = t; }
    if (plan < 0 && t - moved >= h.rest && (reel.at + bell() * h.eye < FISHING.mid) !== held) plan = t + Math.max(0.06, h.react * (1 + bell() * 0.22));
  }
  return { secs: Infinity, green: green / t };
}

test('fishing: a player with ordinary hands lands every kind, at 30 and at 60 pictures a second', () => {
  const TRIES = 80, worst: Record<string, number> = {};
  for (const f of FISH) for (const fps of [30, 60]) for (const [who, h, limit] of [['careful', CAREFUL, 10], ['ordinary', ORDINARY, 18], ['slow', SLOW, 24]] as const) {
    assert.ok(h.tap * 2 < FISHING.biteSeconds, 'the splash leaves time to tap twice over');
    let most = 0, green = 0; for (let i = 0; i < TRIES; i++) { const g = pullIn(f, h, fps, false, mix(i * 31 + fps) ^ mix(f.weight * 7 + f.pull)); most = Math.max(most, g.secs); green += g.green / TRIES; }
    assert.ok(most <= limit, `${f.name}, ${who} hands, ${fps} a second: ${most.toFixed(1)} s at the worst, ${limit} s allowed`); assert.ok(most >= landSeconds(f)); assert.ok(green > 0.3, `${f.name}, ${who}: ${green.toFixed(2)} of the time in the green`);
    worst[who] = Math.max(worst[who] ?? 0, most);
  }
  assert.ok(worst.careful < worst.ordinary && worst.ordinary < worst.slow);
  // a Mochi of the water makes it easier, never harder
  for (const f of NIGHT) { let a = 0, b = 0; for (let i = 0; i < TRIES; i++) { a += pullIn(f, ORDINARY, 30, false, i + 1).secs; b += pullIn(f, ORDINARY, 30, true, i + 1).secs; } assert.ok(b < a, f.name); }
});

test('fishing: nobody has to be quick or exact, and a hooked fish can not be lost', () => {
  assert.ok(FISHING.biteSeconds >= 2 && FISHING.biteSecondsCalm >= FISHING.biteSeconds, 'seconds, not a third of one, to tap after the splash');
  for (const f of FISH) {
    const tug = (FISHING.tugSlow[1] + FISHING.tugFast[1]) * f.pull;
    assert.ok(FISHING.rise - tug > 0.1 && FISHING.sink - tug > 0.05, `${f.name}: the marker rises with the finger down and sinks with it up, whatever the fish does`);
    assert.ok(2 * FISHING.wide / FISHING.rise >= 0.35 && 2 * FISHING.wide / FISHING.sink >= 0.35, 'at its own pace the marker needs more than a third of a second through the green');
    // no hands at all: a finger that never lets go, one that never touches, and one that taps by the clock without looking
    assert.ok(pullIn(f, SLOW, 30, false, 5, () => true).secs < 120, `${f.name}: holding on for good`);
    assert.equal(pullIn(f, SLOW, 30, false, 5, () => false).secs, Infinity, 'left alone the fish waits on the hook');
    for (const beat of [0.3, 0.5, 0.8]) assert.ok(pullIn(f, SLOW, 60, false, 9, t => t % beat < beat * 0.47).secs < 120, `${f.name}: tapping every ${beat} s without looking`);
  }
});
