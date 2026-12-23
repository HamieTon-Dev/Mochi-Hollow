// Fishing from the pier. Owner, 2026-12-22: "Players dont know they only come at night. Make all the fish to be able to be caught in the mini game so they can finish it".
// Moonfish and Starry Drifter bit only while the game's clock said night. Here: every kind bites at any hour by its weight, those two come to everyone before long,
// a bite survives closing the game, and a player with ordinary hands lands every kind at 30 and at 60 pictures a second.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COCO, FISH, FISHING, type Fish } from '../src/data/isle.ts';
import { mix, rng } from '../src/game/advMap.ts';
import { newGame, type GameState } from '../src/game/economy.ts';
import { castLine, did, fishKinds, inGreen, landFish, landSeconds, loseFish, newReel, reelStep } from '../src/game/isle.ts';
import { migrate, validate } from '../src/game/save.ts';

const LESSON = COCO.findIndex(x => x.do === 'fish'), LAST = FISH.slice(-2), SUM = FISH.reduce((a, f) => a + f.weight, 0);
/** Someone at the pier with so many casts made before: the story told, or still at another step of it. */
const angler = (n: number, casts = 0, step = COCO.length): GameState => { const s = newGame(1766400000 + n * 7919.37, n); s.adv.done = 1; s.isle.step = step; s.isle.casts = casts; return s; };
const kept = (s: GameState): GameState => { const b = migrate(JSON.parse(JSON.stringify(s))); assert.deepEqual(validate(b), []); return b; };
const missing = (s: GameState): Fish[] => LAST.filter(f => !s.isle.fish[f.id]);

test('fishing: the kinds, their order, how often they bite and how strong they are stay as they were, and none waits for the night', () => {
  assert.deepEqual(FISH.map(f => `${f.id} ${f.weight} ${f.pull}`), ['sardine 26 1', 'guppy 22 1', 'mackerel 18 2', 'puff 14 2', 'angel 9 2', 'golden 3 3', 'moonfish 16 2', 'starry 12 3']);
  for (const f of FISH) assert.ok(!('night' in f), `${f.name} bites at any hour`);
  assert.equal('shyEvery' in FISHING, false, 'no cast belongs to a kind by a rule of its own');
});

test('fishing: every kind bites, by its weight', () => {
  const s = angler(999), seen: Record<string, number> = {}, N = 24000;
  for (let i = 0; i < N; i++) { const f = castLine(s)!; seen[f.id] = (seen[f.id] ?? 0) + 1; if (i % 10 === 9) loseFish(s); else landFish(s); }
  for (const f of FISH) assert.ok(Math.abs((seen[f.id] ?? 0) / N - f.weight / SUM) < 0.012, `${f.id}: ${seen[f.id] ?? 0} of ${N}`);
  assert.equal(fishKinds(s), FISH.length);
});

test("fishing: Moonfish and Starry Drifter come to everyone before long, in Captain Coco's lesson or after it", () => {
  const took: number[] = []; assert.equal(did(angler(1, 0, LESSON), 'fish'), false);
  for (let n = 1; n <= 400; n++) {
    const s = angler(n, n % 53, n % 4 === 0 ? LESSON : COCO.length); let casts = 0;
    while (missing(s).length) { assert.ok(casts < 100, `save ${n}: ${casts} casts, and ${missing(s).map(f => f.name).join(' and ')} never came`); assert.ok(castLine(s)); casts++; if (casts % 9 === 0) loseFish(s); else assert.ok(landFish(s)); }
    took.push(casts);
  }
  took.sort((a, b) => a - b); assert.ok(took[200] <= 16, `half of the players have met both after ${took[200]} casts`);
});

test('fishing: a bite stays the same after closing the game, and the save keeps its shape', () => {
  const s = angler(3, 2), f = castLine(s)!, back = kept(s); assert.equal(castLine(back)!.id, f.id); assert.equal(back.isle.casts, s.isle.casts);
  const b = kept(s), got = landFish(b)!; assert.equal(got.fish.id, f.id); assert.ok(got.first); assert.equal(b.isle.fish[f.id], 1); assert.equal(b.isle.line, null);
  // one that got away makes room: the next cast is settled by its own number alone
  loseFish(s); assert.equal(s.isle.line, null); assert.equal(castLine(s)!.id, castLine(angler(3, 3))!.id);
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
  for (const f of LAST) { let a = 0, b = 0; for (let i = 0; i < TRIES; i++) { a += pullIn(f, ORDINARY, 30, false, i + 1).secs; b += pullIn(f, ORDINARY, 30, true, i + 1).secs; } assert.ok(b < a, f.name); }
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
