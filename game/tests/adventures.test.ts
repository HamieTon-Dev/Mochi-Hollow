// Adventures: names, visit times, villages where nothing blocks the way, and one payment per adventure.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ADV, TASKS, VILLAGES, VISITORS, type TaskKind } from '../src/data/adventures.ts';
import { PIXEL_STATION_ART } from '../src/data/workstations.ts';
import { SPECIES } from '../src/data/species.ts';
import { makeVillage, reach, reached } from '../src/game/advMap.ts';
import { allDone, duplicates, finishTrip, gather, leaders, leaveTrip, makeJob, moveIn, startTrip, tickVisits, visitHere } from '../src/game/adventures.ts';
import { attrsFromSeed, incomePerHour, newGame, SAVE_VERSION, type GameState } from '../src/game/economy.ts';
import { migrate, validate } from '../src/game/save.ts';
import { indicesFor, speciesFor } from '../src/data/roster.ts';

const B = 'sprout_meadow', T0 = 5e6;
const game = (tier = 0): GameState => {
  const s = newGame(T0, 9);
  for (let i = 0; i < 4; i++) { const index = indicesFor(B, tier)[i], sp = speciesFor(B, tier, index); s.mochi[`m_${i}`] = { uid: `m_${i}`, index, speciesId: sp.id, name: sp.name, biome: B, tier, seed: i, ...attrsFromSeed(i), home: null, pinned: false, bornAt: T0, jobs: 0 }; }
  return s;
};
const untilVisit = (s: GameState) => { for (let i = 0; i < 2000 && !visitHere(s, B); i++) { s.clock.simNow++; tickVisits(s, B); } return visitHere(s, B)!; };

test('adventures: 200 visitors with their own name and Mochi, thousands of village names', () => {
  assert.equal(VISITORS.length, 200); assert.equal(new Set(VISITORS.map(v => v.name)).size, 200); assert.equal(new Set(VISITORS.map(v => v.art)).size, 200);
  const all = new Set(Object.values(SPECIES).flat().map(x => x.id)); assert.ok(VISITORS.every(v => all.has(v.art)));
  assert.ok(VILLAGES.length > 5000, `${VILLAGES.length} villages`); assert.equal(new Set(VILLAGES).size, VILLAGES.length); assert.ok(VILLAGES.every(v => v.length <= 18)); assert.ok(PIXEL_STATION_ART);
});
test('adventures: a visitor comes 3 to 14 minutes after the last one, waits 3 minutes, and nobody comes twice in 200 visits', () => {
  const s = game(), met = new Set<number>(), gaps: number[] = []; let left = s.clock.simNow;
  tickVisits(s, B);
  for (let n = 0; n < 200; n++) {
    const v = untilVisit(s), came = s.clock.simNow; gaps.push(came - left); met.add(v.npc); assert.equal(v.until - came, 180);
    s.clock.simNow = v.until - 1; assert.equal(tickVisits(s, B), false); s.clock.simNow++; assert.equal(visitHere(s, B), null); assert.ok(tickVisits(s, B)); left = s.clock.simNow;
  }
  assert.equal(met.size, 200); assert.ok(Math.min(...gaps) >= 179 && Math.max(...gaps) <= 842, `${Math.min(...gaps)}-${Math.max(...gaps)}`); assert.ok(Math.max(...gaps) - Math.min(...gaps) > 500); assert.deepEqual(validate(s), []);
  const early = newGame(T0, 3); early.clock.simNow += 9999; assert.equal(tickVisits(early, B), false); early.clock.simNow += 9999; assert.equal(tickVisits(early, B), false);
});
test('adventures: in 1500 villages everything can be reached, also before the bridge is fixed', () => {
  const kinds = new Map<TaskKind, number>(), sets = new Set<string>(); let rivers = 0, broken = 0;
  for (let i = 0; i < 1500; i++) {
    const m = makeVillage(i * 99991), whole = reach(m.nav, m.start), near = m.cut ? reach(m.cut, m.start) : whole;
    assert.equal(m.tasks.length, 5); assert.equal(new Set(m.tasks.map(t => t.kind)).size, 5); if (m.river.length) rivers++; if (m.cut) broken++;
    sets.add(m.tasks.map(t => t.kind).sort().join());
    for (const t of m.tasks) {
      kinds.set(t.kind, (kinds.get(t.kind) ?? 0) + 1); assert.ok(t.items.length >= 3); const seen = t.kind === 'bridge' ? near : whole;
      for (const p of [...t.items, ...(t.goal ? [t.goal] : [])]) assert.ok(reached(m.nav, seen, p), `${i}: ${t.kind} cannot be reached`);
      assert.equal(!!t.goal, !!TASKS[t.kind].make);
    }
    if (m.cut) { const far = m.houses.filter(h => (h.x < m.bridge!.x) !== (m.start.x < m.bridge!.x)); assert.ok(far.every(h => !reached(m.nav, near, { x: h.x, y: h.y + 62 })), `${i}: the broken bridge can be walked round`); }
  }
  assert.equal(kinds.size, 9); assert.ok(Math.min(...kinds.values()) > 250, JSON.stringify([...kinds])); assert.ok(sets.size >= 60, `${sets.size}`); assert.ok(rivers > 600 && broken > 300 && rivers < 1250);
  assert.deepEqual(makeVillage(42).tasks, makeVillage(42).tasks);
});
function play(s: GameState): void {
  const m = makeVillage(s.adv.trip!.seed);
  m.tasks.forEach((t, i) => { assert.equal(makeJob(s, m, i), false); t.items.forEach((_, k) => { assert.ok(gather(s, m, i, k)); assert.equal(gather(s, m, i, k), false); }); assert.equal(gather(s, m, i, 9), false); if (t.goal) assert.ok(makeJob(s, m, i)); });
  assert.ok(allDone(s.adv.trip!, m));
}
test('adventures: start, close the game in the middle, finish, and be paid once', () => {
  const s = game(); assert.equal(startTrip(s, B, 'm_0').ok, false); untilVisit(s); assert.equal(startTrip(s, B, 'nobody').ok, false); assert.ok(leaders(s, B).length >= 1);
  assert.ok(startTrip(s, B, 'm_0').ok); assert.equal(visitHere(s, B), null); assert.equal(finishTrip(s), null);
  s.adv.trip!.pos = [500, 600]; const back = migrate(JSON.parse(JSON.stringify(s))); assert.deepEqual(validate(back), []); play(back);
  const coins = back.ledger.wallet.coins, eggs = back.eggs.length, got = finishTrip(back)!;
  assert.equal(back.ledger.wallet.coins - coins, Math.max(ADV.minCoins, Math.round(incomePerHour(back) / 6))); assert.equal(got.coins, back.ledger.wallet.coins - coins); assert.equal(back.eggs.length, eggs + 1); assert.equal(back.fruit.common, 1);
  assert.equal(finishTrip(back), null); assert.equal(back.adv.done, 1); assert.deepEqual(validate(back), []);
  untilVisit(back); assert.ok(startTrip(back, B, 'm_1').ok); untilVisit(back); assert.equal(startTrip(back, B, 'm_1').ok, false, 'one adventure at a time'); leaveTrip(back); assert.ok(startTrip(back, B, 'm_1').ok);
});
test('adventures: the player chooses duplicates, and only those may move to the village for good', () => {
  const s = game(); for (let k = 0; k < 14; k++) s.mochi[`x_${k}`] = { ...s.mochi.m_0, uid: `x_${k}` };
  const same = Object.values(s.mochi).filter(m => m.speciesId === s.mochi.m_0.speciesId).map(m => m.uid), alone = Object.values(s.mochi).filter(m => !same.includes(m.uid));
  assert.deepEqual(duplicates(s, B).map(m => m.uid).sort(), [...same].sort()); untilVisit(s);
  const no = (crew: string[], why: string) => { assert.equal(startTrip(s, B, 'm_0', crew).ok, false, why); assert.equal(s.adv.trip, null); };
  no(['m_0'], 'the leader twice'); no(['x_1', 'x_1'], 'one Mochi twice'); no(['nobody'], 'unknown'); no(Array.from({ length: 11 }, (_, i) => `x_${i}`), 'too many'); if (alone.length) no([alone[0].uid], 'the only one of its kind');
  assert.ok(startTrip(s, B, 'm_0', ['x_1', 'x_2', 'x_3']).ok); const back = migrate(JSON.parse(JSON.stringify(s))); assert.deepEqual(validate(back), []); play(back);
  const had = Object.keys(back.mochi).length, p = finishTrip(back)!; assert.deepEqual(p.crew, ['x_1', 'x_2', 'x_3']); assert.equal(Object.keys(back.mochi).length, had, 'nobody moves by itself');
  assert.equal(moveIn(back, ['x_1', 'x_3']), 2); assert.equal(Object.keys(back.mochi).length, had - 2); assert.ok(back.mochi.x_2 && !back.mochi.x_1); assert.equal(moveIn(back, ['x_1', 'x_3']), 0); assert.equal(back.adv.settled[back.mochi.m_0.speciesId], 2); assert.deepEqual(validate(back), []);
  moveIn(back, Object.keys(back.mochi)); const kinds = new Set(Object.values(back.mochi).map(m => m.speciesId)); assert.equal(Object.keys(back.mochi).length, kinds.size, 'one of every kind stays'); assert.ok(incomePerHour(back) >= 0);
});
test('adventures: an older save gets them with everything else unchanged', () => {
  const s = game() as unknown as Record<string, unknown>; delete s.adv; s.version = 19; const m = migrate(JSON.parse(JSON.stringify(s))); assert.equal(m.version, SAVE_VERSION); assert.deepEqual(validate(m), []); assert.equal(m.adv.visits, 0); assert.equal(Object.keys(m.mochi).length, 4);
});
test('adventures: an adventure open before the player could choose goes on with the leader', () => {
  const s = game(); untilVisit(s); startTrip(s, B, 'm_0'); const old = JSON.parse(JSON.stringify(s)); old.version = 20; delete old.adv.trip.crew; delete old.adv.settled; old.adv.trip.team = 7;
  const m = migrate(old); assert.equal(m.version, SAVE_VERSION); assert.deepEqual(validate(m), []); assert.deepEqual(m.adv.trip!.crew, []); play(m); assert.ok(finishTrip(m));
});
