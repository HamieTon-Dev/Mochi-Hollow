import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WORKSTATIONS } from '../src/data/workstations.ts';
import { JOB_WORDS, taskWords } from '../src/data/tasks.ts';

test('Mochi panel: every workplace has its own short words', () => {
  const jobs = WORKSTATIONS.filter(w => !w.housing).map(w => w.id);
  assert.deepEqual(jobs.filter(id => !JOB_WORDS[id]), []);
  assert.deepEqual(Object.keys(JOB_WORDS).filter(id => !jobs.includes(id)), []);
  assert.equal(new Set(Object.values(JOB_WORDS)).size, jobs.length);
});
test('Mochi panel: every activity says something', () => {
  for (const act of ['work', 'play', 'rest', 'sleep'] as const) for (const walking of [true, false]) for (const station of [null, 'wheat_field']) for (const building of [true, false])
    assert.match(taskWords({ act, station, stationName: 'Wheat Field', building, away: false, walking }), /^[A-Z][a-z ]+/i);
  assert.equal(taskWords({ act: 'sleep', station: 'wheat_field', building: false, away: false, walking: false }), 'Napping');
  assert.equal(taskWords({ act: 'work', station: 'wheat_field', building: false, away: false, walking: false }), 'Harvesting wheat');
  assert.equal(taskWords({ act: 'work', station: 'wheat_field', building: false, away: true, walking: true }), 'Away on a journey');
});

test('a strolling Mochi says what it feels like, on the way and once it is there, and a stroll comes before its job in words', () => {
  const base = { act: 'work' as const, station: 'wheat_field', stationName: 'Wheat Field', building: false, away: false };
  assert.equal(taskWords({ ...base, walking: false, strolling: true }), 'Out for a stroll');
  assert.equal(taskWords({ ...base, walking: false, strolling: true, mood: null }), 'Out for a stroll');
  const seen = new Set<string>();
  for (const mood of ['decor', 'eggs', 'friend', 'spot', 'roam'] as const) for (const walking of [true, false]) {
    const w = taskWords({ ...base, walking, strolling: true, mood });
    assert.match(w, /^[A-Z][a-z ]+$/); assert.ok(w.length <= 30, w); assert.ok(!/wheat/i.test(w)); seen.add(w);
  }
  assert.equal(seen.size, 10);
  assert.equal(taskWords({ ...base, walking: false, strolling: true, mood: 'decor' }), 'Admiring a decoration');
  assert.equal(taskWords({ ...base, away: true, walking: false, strolling: true, mood: 'eggs' }), 'Away on a journey');
});
