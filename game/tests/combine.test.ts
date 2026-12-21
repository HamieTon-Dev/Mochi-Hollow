// Duplicate Mochis: two become one egg, of a rarity that is not complete, and the last one of a kind is never used.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { indicesFor, speciesFor } from '../src/data/roster.ts';
import { combine, combineTier, combineWhy, duplicates } from '../src/game/combine.ts';
import { attrsFromSeed, finishedTiers, incubate, kindsOf, newGame, openOdds, ownedSpecies, type GameState } from '../src/game/economy.ts';
import { validate } from '../src/game/save.ts';

const B = 'sprout_meadow'; let n = 0;
const add = (s: GameState, tier: number, kind: number): string => { const id = kindsOf(B, tier)[kind], index = indicesFor(B, tier).find(i => speciesFor(B, tier, i).id === id)!, sp = speciesFor(B, tier, index), uid = `m_t${n++}`; s.mochi[uid] = { uid, index, speciesId: sp.id, name: sp.name, biome: B, tier, seed: n, ...attrsFromSeed(n), home: null, pinned: false, bornAt: 0, jobs: 0 }; return uid; };
const fresh = (): GameState => { const s = newGame(5e6, 7); s.biomes[B].hatchery.level = 20; return s; };

test('combine: only Mochi owned more than once show up, and the last one of a kind stays', () => {
  const s = fresh(), a = add(s, 0, 0), b = add(s, 0, 0), c = add(s, 0, 1), d = add(s, 1, 0), e = add(s, 1, 0);
  assert.deepEqual(new Set(duplicates(s, B).map(m => m.uid)), new Set([a, b, d, e])); assert.ok(!duplicates(s, B).some(m => m.uid === c));
  assert.ok(combineWhy(s, B, [a, b])); assert.ok(combineWhy(s, B, [a, a])); assert.ok(combineWhy(s, B, [c])); assert.ok(combineWhy(s, B, ['nobody', a])); assert.equal(combineWhy(s, B, [a, d]), null);
  for (const bad of [[a], [], [a, b], [a, a], [a, c], [a, d, e]]) { const had = JSON.stringify(s); assert.equal(combine(s, B, bad).ok, false); assert.equal(JSON.stringify(s), had, 'nothing changes'); }
  const eggs = s.eggs.length, r = combine(s, B, [a, d]); assert.ok(r.ok); assert.equal(s.eggs.length, eggs + 1); assert.ok(!s.mochi[a] && !s.mochi[d] && s.mochi[b] && s.mochi[e]); assert.deepEqual(validate(s), []); assert.equal(duplicates(s, B).length, 0); assert.equal(combine(s, B, [a, d]).ok, false, 'only once');
});
test('combine: the egg has a rarity that still has Mochi to find, from the plainer of the two upwards', () => {
  const s = fresh(), all = (t: number) => { kindsOf(B, t).forEach((_, k) => add(s, t, k)); }; all(0); all(1); const a = add(s, 0, 0), b = add(s, 1, 1);
  assert.ok(finishedTiers(s, B).has(0) && finishedTiers(s, B).has(1)); assert.equal(combineTier(s, B, [a, b]), 2);
  const r = combine(s, B, [a, b]); assert.ok(r.ok && r.tier === 2); const egg = s.eggs[s.eggs.length - 1]; assert.equal(egg.atLeast, 2); assert.equal(egg.source, 'combine'); assert.ok(finishedTiers(s, B).has(0), 'the collection stays whole');
  assert.ok(ownedSpecies(s, B).size > 0); s.mochi = {}; assert.ok(incubate(s, B, 0, egg.id).ok); assert.ok(s.biomes[B].hatchery.slots[0]!.tier >= 2); assert.deepEqual(validate(s), []);
});
test('combine: rare duplicates never make a plainer egg while something rarer is missing; nothing left means no egg', () => {
  const s = fresh(), a = add(s, 3, 0), b = add(s, 3, 1); add(s, 3, 0); add(s, 3, 1); assert.equal(combineTier(s, B, [a, b]), 3);
  const top = openOdds(s, B).reduce((a, p, t) => p > 0 ? t : a, 0); for (let t = 3; t <= top; t++) kindsOf(B, t).forEach((_, k) => add(s, t, k)); assert.equal(combineTier(s, B, [a, b]), 2, 'the best one below');
  for (let t = 0; t < 3; t++) kindsOf(B, t).forEach((_, k) => add(s, t, k)); assert.equal(combineTier(s, B, [a, b]), null); const had = Object.keys(s.mochi).length; assert.equal(combine(s, B, [a, b]).ok, false); assert.equal(Object.keys(s.mochi).length, had);
});
