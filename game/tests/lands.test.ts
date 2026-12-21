// The adventure lands: every story can be played to its end, everything can be walked to, each land gives its four eggs once, and old saves start fresh.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { AREAS, LAND, LAND_ART, LAND_TIERS, LANDS, landDef } from '../src/data/lands.ts';
import { isLand, landIndex, landOf, speciesFor } from '../src/data/roster.ts';
import { LAND_SPECIES, SPECIES } from '../src/data/species.ts';
import { claim, incubate, newGame, SAVE_VERSION, type GameState } from '../src/game/economy.ts';
import { DAY, dayOf, landPedia, pediaFor } from '../src/game/goals.ts';
import { areaOpen, bestFriend, eggGoals, finishWish, gameLevel, gameWon, landCalls, landDone, landFinds, landKept, landLines, landNav, landOpen, landPick, landStep, landTalked, nestBag, nestEggs, nestHatched, nestSeconds, neighbors, nextLand, pickNestEgg, stepSpots, takeWish, wishReady, wishWaiting } from '../src/game/lands.ts';
import { reach, reached } from '../src/game/advMap.ts';
import { migrate, validate } from '../src/game/save.ts';

const T0 = 5e6, fresh = (n = 1): GameState => { const s = newGame(T0 + n, n); s.adv.done = 1; return s; };
const again = (s: GameState): GameState => { const b = migrate(JSON.parse(JSON.stringify(s))); assert.deepEqual(validate(b), []); return b; };
function step(s: GameState, a: typeof AREAS[number]): void {
  const st = landStep(s, a)!, at = s.lands[a.id]?.step ?? 0;
  if (st.do === 'talk') landTalked(s, a);
  else if (st.do === 'play') for (let i = 0; i < st.n!; i++) gameWon(s, a, gameLevel(s, a));
  else if (st.do === 'nest') { while ((s.lands[a.id]?.step ?? 0) === at) { const e = nestEggs(s, a)!; assert.equal(e.at.length, LAND.eggs); for (let i = 0; i < LAND.eggs; i++) assert.ok(pickNestEgg(s, a, i)); assert.equal(pickNestEgg(s, a, 0), false); while (nestBag(s, a) > 0) { const t = nestSeconds(s, a); assert.ok(t >= LAND.nestMin && t <= LAND.nestMax); assert.ok(nestHatched(s, a)); } } }
  else { const n = landFinds(s, a)!.at.length; assert.equal(n, st.n, `${a.id} step ${at}`); for (let i = 0; i < n; i++) { assert.equal(s.lands[a.id]?.step ?? 0, at); assert.ok(landPick(s, a, i)); } }
  assert.ok(s.lands[a.id].step > at, `${a.id} step ${at}`);
}
for (const a of AREAS) test(`land ${a.id}: the story runs to its end, is kept after every step and pays every chapter`, () => {
  let s = fresh(3); assert.equal(areaOpen(s, a), false); s.isle.hearts = Math.max(landDef(a.land).hearts, a.hearts ?? 0); assert.ok(areaOpen(s, a)); assert.ok(landCalls(s, a)); const h0 = s.isle.hearts; let n = 0, coins = s.ledger.wallet.coins, paid = 0;
  while (!landDone(s, a)) { const L = landLines(s, a); assert.ok(L.length >= 1 && L.length <= 6, `${a.id} ${L.length} lines`); step(s, a); s = again(s); if (s.ledger.wallet.coins > coins) { paid++; coins = s.ledger.wallet.coins; } assert.ok(++n < 40); }
  const ends = a.steps.filter(x => x.ends).length; assert.equal(ends, 3); assert.ok(paid >= ends); assert.ok(s.isle.hearts >= h0 + ends * LAND.chapterHearts); assert.equal(landTalked(s, a), null); assert.equal(landFinds(s, a), null); assert.ok(landKept(s, a).length > 0);
  // the wishes of a week: each can be granted, once a day
  for (let d = 0; d < 7; d++) { const w = wishWaiting(s, a)!; assert.ok(w, `${a.id} day ${d}`); assert.ok(takeWish(s, a)); assert.equal(takeWish(s, a), false); assert.equal(finishWish(s, a), null); if (w.do === 'find') { const f = landFinds(s, a)!; assert.equal(f.at.length, w.n); f.at.forEach((_, i) => assert.ok(landPick(s, a, i))); } else for (let i = 0; i < w.n; i++) gameWon(s, a, 1); assert.ok(wishReady(s, a)); s = again(s); assert.ok(finishWish(s, a)); assert.equal(finishWish(s, a), null); s.clock.simNow = (dayOf(s) + 1) * DAY + 60; }
});
/** Where the eggs of every land hatch (owner, 2026-12-21). */
const HOMES: Record<string, string> = { isle: 'sprout_meadow', candy: 'petal_creek', forest: 'honey_orchard', sky: 'tide_lagoon', frost: 'starlight_grotto', deep: 'starlight_grotto' };

test('lands: everything that is looked for, tended or visited can be walked to at every point of the story', () => {
  for (const a of AREAS) for (const done of [0, 6, 99]) {
    const nav = landNav(a, done), seen = reach(nav, a.start), ok = (p: { x: number; y: number }, what: string) => assert.ok(reached(nav, seen, p), `${a.id} ${what} ${p.x},${p.y}`);
    a.steps.forEach((st, i) => { if (st.do === 'find' || st.do === 'tend') { const l = stepSpots(a, i); assert.equal(l.length, st.n); l.forEach(p => ok(p, `step ${i}`)); } });
    a.people.forEach(p => ok({ x: p.at.x, y: p.at.y + 105 }, p.name)); ok(a.gameAt, 'game'); ok({ x: a.sign.x, y: a.sign.y - 70 }, 'sign'); if (a.nest) ok(a.nest, 'nest');
  }
});
test('lands: each land lays its four eggs once, for four kinds of care, and they hatch the Mochi that live only there', () => {
  for (const l of LANDS) {
    const s = fresh(9), of = AREAS.filter(a => a.land === l.id); s.isle.hearts = 200; s.isle.lead = Object.keys(s.mochi)[0] ?? null;
    for (const a of of) while (!landDone(s, a)) step(s, a);
    if (l.id === 'isle') { s.isle.step = 999; s.isle.points = 999; }
    for (const a of of) for (let i = gameLevel(s, a); i <= LAND.levels; i++) if ((s.lands[a.id].best) < i) gameWon(s, a, i);
    for (let d = 0; d < 400 && (s.landEggs[l.id] ?? 0) < 4; d++) { for (const a of of) if (takeWish(s, a)) { const f = landFinds(s, a); if (f) f.at.forEach((_, i) => landPick(s, a, i)); else for (let i = 0; i < 9; i++) gameWon(s, a, 1); finishWish(s, a); } s.clock.simNow += DAY; }
    assert.ok(eggGoals(s, l.id).every(g => g.have >= g.of), JSON.stringify(eggGoals(s, l.id))); assert.equal(s.landEggs[l.id], 4); assert.ok(of.every(a => a.people.every(p => bestFriend(s, p.id))));
    const eggs = s.eggs.filter(e => e.land === l.id); assert.ok(eggs.every(e => e.biome === HOMES[l.id]), 'the eggs are taken home to the biome of their land (owner, 2026-12-21)'); assert.equal(s.biomes[l.home].unlocked, l.home === 'sprout_meadow'); s.biomes[l.home].unlocked = true; assert.deepEqual(eggs.map(e => e.prize!.index), [0, 1, 2, 3].map(k => landIndex(l.id, k).index)); if (l.id === 'isle') s.isle.step = 0;
    for (const [k, e] of eggs.entries()) { assert.ok(incubate(s, e.biome, 0, e.id).ok); s.clock.simNow += 1e7; const m = claim(s, e.biome, 0)!; assert.equal(speciesFor(m.biome, m.tier, m.index).art, l.mochi[k]); assert.equal(m.tier, LAND_TIERS[k]); assert.ok(isLand(m.index)); assert.equal(landOf(m.index), l.id); }
    assert.equal(landPedia(s).filter(e => e.hatched && e.owned === 1).length, 4); assert.ok(pediaFor(s, eggs[0].biome).every(e => !l.mochi.includes(e.art)));
    s.isle.points = Math.min(s.isle.points, 400); assert.deepEqual(validate(s), []);
  }
});
test('lands: they open one after the other, and playing on always earns enough Hearts for the next', () => {
  let s = fresh(4); assert.ok(landOpen(s, 'isle')); assert.equal(nextLand(s)!.id, 'forest'); s.isle.hearts = 10;   // the Beach's own story gives ten
  for (let i = 0; i < 40 && AREAS.some(a => !landDone(s, a)); i++) { const a = AREAS.find(x => areaOpen(s, x) && !landDone(s, x)); assert.ok(a, `stuck at ${s.isle.hearts} Hearts`); while (!landDone(s, a)) step(s, a); }
  assert.ok(LANDS.every(l => landOpen(s, l.id))); assert.ok(neighbors(s, AREAS[0]) >= 8); s = again(s);
});
test('lands: names, pictures and saves', () => {
  assert.deepEqual(Object.keys(LAND_SPECIES), LANDS.map(l => l.id)); const all = new Set(Object.values(SPECIES).flat().map(x => x.id));
  for (const l of LANDS) { assert.deepEqual(LAND_SPECIES[l.id].map(x => x.id), l.mochi); assert.deepEqual(LAND_SPECIES[l.id].map(x => x.tier), LAND_TIERS); for (const id of l.mochi) { assert.ok(!all.has(id), id); for (const f of ['front_128px', 'idle_4x2_128px']) assert.ok(existsSync(`public/assets/mochi_hollow/pets/lands/${l.id}/${id}/${f}.png`)); } }
  for (const id of LAND_ART) if (!id.startsWith('mh_') && id !== 'hut' && id !== 'boat') assert.ok(existsSync(`public/assets/mochi_hollow/world/lands/${id}.png`), id);
  for (const a of AREAS) for (const x of [...a.steps, ...a.wishes]) assert.ok((x.say ?? '').length <= 260 && ('more' in x ? x.more ?? '' : '').length <= 260, `${a.id}: ${x.say}`);
  const old = JSON.parse(JSON.stringify(fresh(5))) as Record<string, unknown>; delete old.lands; delete old.friends; delete old.landEggs; old.version = 23; const s = migrate(old); assert.equal(s.version, SAVE_VERSION); assert.deepEqual(s.lands, {}); assert.deepEqual(validate(s), []);
  s.landEggs.isle = 9; assert.ok(validate(s).length > 0);
});

test('eggs of the lands hatch in the home biome of their land; older saves move the ones still in the bag', () => {
  assert.deepEqual(Object.fromEntries(LANDS.map(l => [l.id, l.home])), HOMES);
  const old = JSON.parse(JSON.stringify(newGame(0))); delete old.cards; old.version = 25;
  old.eggs.push({ id: 'egg_a', biome: 'sprout_meadow', source: 'land', land: 'frost', at: 0, prize: landIndex('frost', 0) }, { id: 'egg_b', biome: 'sprout_meadow', source: 'gift', at: 0 });
  const up = migrate(old); assert.equal(up.version, SAVE_VERSION); assert.equal(up.eggs.find(e => e.id === 'egg_a')!.biome, 'starlight_grotto'); assert.equal(up.eggs.find(e => e.id === 'egg_b')!.biome, 'sprout_meadow'); assert.deepEqual(validate(up), []);
  assert.equal(incubate(up, 'sprout_meadow', 0, 'egg_a').ok, false, 'it waits in the bag until its biome is open');
});
