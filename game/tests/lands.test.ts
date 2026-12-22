// The adventure lands: every story can be played to its end, everything can be walked to, each land gives its four eggs once, and old saves start fresh.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { AREAS, artOf, everyone, LAND, LAND_ART, LAND_TIERS, LANDS, landDef, sidesOf, type Area, type GameId } from '../src/data/lands.ts';
import { isLand, landIndex, landOf, speciesFor } from '../src/data/roster.ts';
import { LAND_SPECIES, SPECIES } from '../src/data/species.ts';
import { claim, incubate, newGame, SAVE_VERSION, type GameState } from '../src/game/economy.ts';
import { DAY, dayOf, landPedia, pediaFor } from '../src/game/goals.ts';
import { areaOpen, bestFriend, eggGoals, finishWish, gameLevel, gameWon, landCalls, landDone, landFinds, landKept, landLines, landNav, landOpen, landPick, landStep, landTalked, nestBag, nestEggs, nestHatched, nestSeconds, neighbors, nextLand, pickNestEgg, sideDone, sideFinds, sideGameOpen, sideLevel, sidePick, sideSpots, sideState, sideStep, sideTalked, sideWon, spots, stepSpots, takeWish, wishReady, wishWaiting } from '../src/game/lands.ts';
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

// ---------------------------------------------------------------- the others who live in a place (owner, 2026-12-21)
const WITH = AREAS.filter(a => sidesOf(a).length);
test('others who live in a place: nothing of its story moves for them, and all they ask for can be seen and walked to', () => {
  assert.ok(WITH.some(a => a.id === 'village')); assert.equal(sidesOf(AREAS.find(a => a.id === 'village')!).length, 3);
  for (const a of WITH) {
    const bare: Area = { ...a, sides: undefined }, busy = a.steps.flatMap((st, i) => st.n && (st.do === 'find' || st.do === 'tend') ? spots(a, i + 1, st.n) : []);
    a.steps.forEach((st, i) => { if (st.do === 'find' || st.do === 'tend') assert.deepEqual(stepSpots(a, i), stepSpots(bare, i), `${a.id} step ${i}`); });
    assert.deepEqual(busy, bare.steps.flatMap((st, i) => st.n && (st.do === 'find' || st.do === 'tend') ? spots(bare, i + 1, st.n) : []), `${a.id}: the plants and the folk of the place keep away from the same spots as before`);
    for (let r = 0; r < 6; r++) assert.deepEqual(spots(a, 500 + r, LAND.eggs), spots(bare, 500 + r, LAND.eggs), `${a.id} nest ${r}`);
    for (let i = 0; i < 24; i++) assert.deepEqual(spots(a, 3000 + i, 1), spots(bare, 3000 + i, 1), `${a.id} home ${i}`);
    assert.deepEqual(spots(a, 777, a.folk.length, 420, busy), spots(bare, 777, a.folk.length, 420, busy)); assert.deepEqual(spots(a, 9000, 18, 170, busy), spots(bare, 9000, 18, 170, busy));
    const nav = landNav(a, 99), seen = reach(nav, a.start), main = a.steps.flatMap((st, i) => st.do === 'find' || st.do === 'tend' ? stepSpots(a, i) : []), all: { x: number; y: number }[] = [];
    // nothing of the story lies behind one of them or under their name
    const eggs = a.nest ? [0, 1, 2, 3, 4, 5].flatMap(r => spots(a, 500 + r, LAND.eggs)) : [];   // eggs lie about only where there is a nest
    for (const sd of sidesOf(a)) assert.ok(![...main, ...eggs].some(t => Math.abs(t.x - sd.person.at.x) < 160 && t.y - sd.person.at.y > -220 && t.y - sd.person.at.y < 125), sd.person.name);
    assert.equal(new Set(everyone(a).map(p => p.id)).size, everyone(a).length); assert.equal(new Set(everyone(a).map(p => p.name)).size, everyone(a).length);
    sidesOf(a).forEach((sd, n) => {
      assert.ok(reached(nav, seen, { x: sd.person.at.x, y: sd.person.at.y + 105 }), sd.person.name); assert.ok(sd.person.at.y <= a.h - 370, `${sd.person.name} stands under the trees of the lower edge`); assert.ok(everyone(a).every(p => p === sd.person || Math.hypot(p.at.x - sd.person.at.x, p.at.y - sd.person.at.y) > 300), sd.person.name);
      assert.equal(sd.steps[0].do, 'talk'); assert.ok(sd.steps[sd.steps.length - 1].ends); assert.equal(sd.steps.filter(x => x.do === 'play').length, 1); assert.ok(sd.steps.every(x => (x.say ?? '').length <= 260 && (x.more ?? '').length <= 260 && (x.do === 'find' || x.do === 'tend' || !!x.say)), sd.person.name);
      sd.steps.forEach((st, i) => { if (st.do !== 'find' && st.do !== 'tend') return; const l = sideSpots(a, n, i); assert.equal(l.length, st.n, `${sd.person.id} ${i}`); for (const p of l) { assert.ok(reached(nav, seen, p)); assert.ok(!a.bigs.some(b => b.r && Math.abs(p.x - b.x) < b.r + 50 && p.y < b.y && p.y > b.y - b.r * 2.7), 'hidden behind a house'); assert.ok(p.y <= a.h - 340 || Math.abs(p.x - a.sign.x) <= 200, 'hidden under the trees of the lower edge'); assert.ok([...main, ...all].every(q => Math.hypot(q.x - p.x, q.y - p.y) >= 60)); } all.push(...l); });
    });
  }
});
test('others who live in a place: a short story each, a game of their own with ten levels, best friends by playing, and nothing of the land eggs changes', () => {
  for (const a of WITH) {
    let s = fresh(6); s.isle.hearts = 200; s.isle.lead = Object.keys(s.mochi)[0] ?? null; const goals = JSON.stringify(eggGoals(s, a.land).map(g => g.of)), people = AREAS.filter(x => x.land === a.land).reduce((n, x) => n + x.people.length, 0) + (a.land === 'isle' ? 1 : 0); assert.equal(eggGoals(s, a.land)[2].of, people);
    sidesOf(a).forEach((sd, n) => {
      const id = sd.person.id; assert.equal(sideGameOpen(s, a, n), false); assert.deepEqual(sideWon(s, a, n, 1), { first: false, gift: null, pack: null }); assert.equal(sideDone(s, a, n), false); assert.ok(landCalls(s, a)); const lines = landLines(s, a).length;
      let h = s.isle.hearts, coins = s.ledger.wallet.coins, keeps = 0; assert.equal(sideTalked(s, a, n), null); assert.equal(landLines(s, a).length, lines + 1); s = again(s);
      for (let guard = 0; !sideDone(s, a, n); guard++) {
        const st = sideStep(s, a, n)!, at = sideState(s, a, n).step; assert.ok(guard < 12);
        if (st.do === 'talk') { const g = sideTalked(s, a, n); assert.equal(!!g, !!st.ends); if (g) { assert.equal(g.hearts, LAND.sideHearts); assert.equal(s.isle.hearts, h + LAND.sideHearts); assert.ok(s.ledger.wallet.coins > coins); assert.equal(g.egg, undefined); } }
        else if (st.do === 'play') { assert.ok(sideGameOpen(s, a, n)); const r = sideWon(s, a, n, sideLevel(s, a, n)); assert.ok(r.first && r.gift && r.gift.hearts === LAND.levelHearts); h += LAND.levelHearts; coins = s.ledger.wallet.coins; }
        else { const f = sideFinds(s, a).find(x => x.side === n)!; assert.equal(f.at.length, st.n); assert.equal(sidePick(s, a, n, 99), false); f.at.forEach((_, i) => { assert.ok(sidePick(s, a, n, i)); }); assert.equal(sidePick(s, a, n, 0), false); if (st.do === 'tend') assert.equal(landKept(s, a).filter(k => k.key === st.leaves).length, st.n); }
        assert.equal(sideState(s, a, n).step, at + 1); s = again(s);
      }
      assert.equal(sideTalked(s, a, n), null); assert.equal(sideStep(s, a, n), null); assert.equal(sideFinds(s, a).some(x => x.side === n), false); assert.equal(bestFriend(s, id), false);
      // the game stays open: the other nine levels pay once each, and playing makes you best friends, with a keepsake
      for (let i = 0; i < 40 && (sideState(s, a, n).best < LAND.levels || !bestFriend(s, id)); i++) { const lv = sideLevel(s, a, n), was = sideState(s, a, n).best, r = sideWon(s, a, n, lv); assert.equal(r.first, was < LAND.levels); if (r.gift?.keepsake) { keeps++; assert.equal(r.gift.keepsake.name, sd.person.gift); } if (!r.first) assert.ok(!r.gift || (r.gift.coins === 0 && r.gift.hearts === 0)); }
      assert.equal(sideState(s, a, n).best, LAND.levels); assert.ok(bestFriend(s, id)); assert.equal(keeps, 1); assert.equal(sideLevel(s, a, n), LAND.levels); s = again(s);
    });
    assert.equal(JSON.stringify(eggGoals(s, a.land).map(g => g.of)), goals); assert.equal(s.landEggs[a.land] ?? 0, 0); assert.equal(landDone(s, a), false); assert.equal(s.lands[a.id].step, 0);
    // the card never grows long: with a long chapter and every little story in hand, the last line counts the rest
    const long = JSON.parse(JSON.stringify(s)) as GameState, most = Math.max(...a.steps.map(x => a.steps.filter(y => y.ch === x.ch).length)); long.lands[a.id].step = a.steps.findIndex(x => a.steps.filter(y => y.ch === x.ch).length === most) + 1; for (const sd of sidesOf(a)) long.lands[a.id].sides![sd.person.id].step = 1;
    const LL = landLines(long, a); assert.equal(LL.length, Math.min(7, most + sidesOf(a).length)); if (most + sidesOf(a).length > 7) assert.match(LL[6].text, /errands/); long.lands[a.id].step = 0; assert.equal(landLines(long, a).length, Math.min(7, a.steps.filter(x => x.ch === 1).length + sidesOf(a).length));
    const bad = JSON.parse(JSON.stringify(s)) as GameState; bad.lands[a.id].sides![sidesOf(a)[0].person.id].best = LAND.levels + 1; assert.ok(validate(bad).length > 0);
    const odd = JSON.parse(JSON.stringify(s)) as GameState; odd.lands[a.id].sides!.somebody_new = { step: 2, got: 0, best: 3, plays: 4 }; assert.deepEqual(validate(odd), []);
    // with the story of the place over, the card stays short and the mark on the map goes out
    while (!landDone(s, a)) step(s, a); const L = landLines(s, a); assert.ok(L.length <= 6, JSON.stringify(L)); assert.ok(L.some(l => l.text === `Game levels ${(sidesOf(a).length + 1) * LAND.levels - LAND.levels + s.lands[a.id].best}/${(sidesOf(a).length + 1) * LAND.levels}`), JSON.stringify(L));
    takeWish(s, a); const f = landFinds(s, a); if (f) f.at.forEach((_, i) => landPick(s, a, i)); else for (let i = 0; i < 9; i++) gameWon(s, a, 1); finishWish(s, a); assert.equal(landCalls(s, a), false);
  }
});
// ---------------------------------------------------------------- three more people in every place (owner, 2026-12-22: the same as Palm Village for the other areas)
test('others who live in a place: every place has three, each with a name, a picture, a quest and a game of an existing kind that is not the game of the place', () => {
  assert.equal(AREAS.length, 9); assert.deepEqual(AREAS.map(a => sidesOf(a).length), AREAS.map(() => 3)); assert.deepEqual(WITH, AREAS);
  // ids are saved (friendship, LandState.sides) and are file names: the first three of each place never change, new ones are appended
  assert.deepEqual(Object.fromEntries(AREAS.map(a => [a.id, sidesOf(a).map(x => x.person.id)])), { village: ['pelly', 'papaya', 'kiwi'], lagoon: ['lily', 'dabble', 'mellow'], jungle: ['lulu', 'tapi', 'zippy'], volcano: ['miso', 'pon', 'lotta'], forest: ['dawdle', 'tock', 'hazel'], frost: ['yuzu', 'juniper', 'biscuit'], candy: ['bubblepig', 'churro', 'sprinkle'], sky: ['zephyr', 'drizzle', 'tambo'], deep: ['nari', 'clink', 'octavo'] });
  const all = AREAS.flatMap(a => everyone(a)), things = new Set(AREAS.flatMap(a => [...a.bigs.map(b => b.key), ...a.trees.map(t => t[0]), ...a.plants.map(t => t[0]), ...LANDS.flatMap(l => [...l.mochi, `egg_${l.id}`])]));
  assert.equal(new Set(all.map(p => p.id)).size, all.length, 'an id twice'); assert.equal(new Set(all.map(p => p.name)).size, all.length, 'a name twice'); assert.ok(all.every(p => p.id !== 'coco' && !things.has(p.id) && !p.id.startsWith('it_')));
  // what every kind of game draws (ui/landGames.ts)
  const NEEDS: Record<GameId, string[]> = { serve: ['it_smoothie', 'it_grillfish', 'it_noodles', 'it_riceball', 'it_skewer', 'it_pancakes', 'it_shavedice', 'it_curry'], dive: ['it_pearl'], echo: ['stone'], pipes: [], glow: ['it_jar'], sled: ['sled', 'pine', 'it_flake'], pairs: ['it_candy', 'it_cupcake', 'it_ribbon', 'it_star', 'it_cocoa', 'it_hibiscus', 'it_shavedice', 'it_pancakes', 'it_note', 'it_flake'], catch: ['it_star', 'it_note'], pop: [], mail: [], garden: ['it_hibiscus'], drum: ['it_note'] };
  for (const a of AREAS) {
    const games = [a.game, ...sidesOf(a).map(x => x.game)], art = new Set(artOf(a)), story = new Set([...a.steps, ...a.wishes].flatMap(x => [x.item, 'leaves' in x ? x.leaves : undefined]));
    assert.equal(new Set(games).size, 4, `${a.id}: four different games`); assert.equal(new Set([a.gameName, ...sidesOf(a).map(x => x.gameName)]).size, 4);
    for (const g of games) { assert.ok(g in NEEDS, g); for (const k of NEEDS[g]) assert.ok(art.has(k), `${a.id} ${g} ${k}`); }
    for (const id of art) { assert.match(id, /^[a-z0-9_]+$/); if (!id.startsWith('mh_') && id !== 'hut' && id !== 'boat') { assert.match(id, /^[a-z_]+$/, `${id}: tools/stage.ts ships world/lands/[a-z_]+.png`); assert.ok(existsSync(`public/assets/mochi_hollow/world/lands/${id}.png`), id); } }
    for (const sd of sidesOf(a)) {
      const p = sd.person, quest = sd.steps.filter(x => x.do === 'find' || x.do === 'tend'); assert.ok(art.has(p.id)); assert.ok(existsSync(`public/assets/mochi_hollow/world/lands/${p.id}.png`), p.id);
      assert.deepEqual(sd.steps.map(x => x.do), ['talk', quest[0].do, 'play', 'talk'], p.name); assert.ok(sd.steps[0].more && sd.steps[0].yes && sd.steps[3].yes);
      // their things never look like the things of the story or a wish of the place, so two errands are never mixed up
      assert.ok(!story.has(quest[0].item), `${p.name}: ${quest[0].item} is used by the story`); if (quest[0].do === 'tend') assert.ok(!story.has(quest[0].leaves), p.name); assert.ok(quest[0].n! >= 4 && quest[0].n! <= 6);
      // words fit where they are shown
      assert.ok(p.name.length <= 16 && sd.gameName.length <= 22 && sd.gameLabel.length <= 19, p.name); assert.equal(p.hello.length, 4); assert.ok(p.hello.every(h => h.length >= 8 && h.length <= 62), p.name); assert.ok(p.gift.length <= 20 && p.giftSay.length <= 160 && p.giftSay.startsWith('Best friends'), p.name);
      assert.ok(sd.steps.every(x => x.list.length <= 27 && (x.yes ?? '').length <= 21), p.name); assert.ok(p.tone > 0xa0a0a0 && p.tone <= 0xffffff);
      assert.ok(p.at.x >= 200 && p.at.x <= a.w - 200 && p.at.y >= 500, `${p.name} stands in the trees of the edge`); assert.ok(!a.pools.some(([X, Y, rx, ry]) => ((p.at.x - X) / (rx + 20)) ** 2 + ((p.at.y - Y) / (ry + 20)) ** 2 < 1), `${p.name} stands in the water`);
      assert.ok(!a.bigs.some(b => b.r && Math.abs(p.at.x - b.x) < b.r + 50 && p.at.y < b.y && p.at.y > b.y - b.r * 2.7), `${p.name} stands behind a house`);
    }
  }
  // what they give is the same everywhere, as in Palm Village (PROVISIONAL)
  assert.deepEqual([LAND.sideMinutes, LAND.sideHearts, LAND.sidePoints, LAND.sidePlayPoints], [5, 3, 10, 5]);
});

test('the Beach has its three others too: a story and a game each, saved like everybody else, and what they ask for lies clear of Captain Coco\'s things', async () => {
  const { BEACH_AREA: B } = await import('../src/data/lands.ts'), { BEACH } = await import('../src/data/isle.ts'), { beachNav } = await import('../src/game/beach.ts'), { withSides, againOpen, startAgain, againFinds, againPick, againReady, finishAgain } = await import('../src/game/lands.ts');
  assert.ok(!AREAS.includes(B)); assert.ok(AREAS.every(a => a.id !== B.id)); assert.deepEqual(sidesOf(B).map(x => x.person.id), ['chip', 'pinch', 'koa']); assert.equal(B.people.length, 0);
  const taken = new Set(AREAS.flatMap(a => everyone(a).map(p => p.id))); for (const sd of sidesOf(B)) { assert.ok(!taken.has(sd.person.id)); assert.ok(existsSync(`public/assets/mochi_hollow/world/lands/${sd.person.id}.png`)); assert.ok(sd.person.hello.length >= 3); }
  // everything can be walked to, with the pier broken or whole, and nothing lies on anything else
  const story = [...BEACH.planks, ...BEACH.logs, ...BEACH.cargo, ...BEACH.shells], mine = sidesOf(B).flatMap(sd => sd.steps.flatMap(st => st.at ?? [])), keep = [BEACH.coco, BEACH.hut, BEACH.sign, BEACH.start, ...sidesOf(B).map(x => x.person.at)];
  assert.equal(mine.length, 15);
  for (const whole of [false, true]) { const nav = beachNav(whole); for (const sd of sidesOf(B)) { const p = sd.person.at; assert.ok(!nav.isOpen(p.x, p.y), 'nobody walks through them'); assert.ok(nav.find(BEACH.start, { x: p.x, y: p.y + 110 }).length > 0, sd.person.id); } for (const p of mine) assert.ok(nav.isOpen(p.x, p.y) && nav.find(BEACH.start, p).length > 0, JSON.stringify(p)); }
  mine.forEach((p, i) => { for (const q of story) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) >= 80, JSON.stringify([p, q])); for (const q of keep) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) >= 120, JSON.stringify([p, q])); for (const q of BEACH.palms) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) >= 90, JSON.stringify([p, q])); mine.forEach((q, k) => { if (k !== i) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) >= 120); }); });
  // no palm stands in front of them, their names or their things
  const hidden = (x: number, y: number, pad: number, low: number) => BEACH.palms.some(p => Math.abs(x - p.x) < 128 * p.s + pad && y > p.y - 232 * p.s - low && y < p.y + 12);
  for (const sd of sidesOf(B)) { const p = sd.person.at; assert.ok(!hidden(p.x, p.y + 40, 50, 50) && !hidden(p.x, p.y - 150, 20, 0), `${sd.person.id} behind a palm`); } for (const p of mine) assert.ok(!hidden(p.x, p.y, 40, 30) && !hidden(p.x, p.y - 70, 20, 0), JSON.stringify(p));
  for (let i = 0; i < 3; i++) for (let k = i + 1; k < 3; k++) { const p = sidesOf(B)[i].person.at, q = sidesOf(B)[k].person.at; assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > 400); }
  for (const sd of sidesOf(B)) for (const q of [BEACH.coco, BEACH.hut, BEACH.sign, BEACH.start, ...BEACH.palms, ...story]) assert.ok(Math.hypot(sd.person.at.x - q.x, sd.person.at.y - q.y) >= 120, `${sd.person.id} ${JSON.stringify(q)}`);
  // the stories, played to their end
  const sideLines = (s: GameState, a: Area) => withSides([], s, a);
  let s = fresh(12); s.isle.hearts = 0; const eggs = JSON.stringify(eggGoals(s, 'isle')); assert.deepEqual(sideLines(s, B), []);
  sidesOf(B).forEach((sd, n) => {
    assert.equal(sideGameOpen(s, B, n), false); const h = s.isle.hearts; assert.equal(sideTalked(s, B, n), null); assert.equal(sideLines(s, B).length, 1); s = again(s);
    const f = sideFinds(s, B).find(x => x.side === n)!; assert.deepEqual(f.at, sd.steps[1].at); f.at.forEach((_, i) => assert.ok(sidePick(s, B, n, i))); assert.equal(sidePick(s, B, n, 0), false); s = again(s);
    assert.ok(sideGameOpen(s, B, n)); const r = sideWon(s, B, n, sideLevel(s, B, n)); assert.ok(r.first && r.gift); const g = sideTalked(s, B, n); assert.ok(g && g.hearts === LAND.sideHearts); assert.ok(sideDone(s, B, n)); assert.equal(s.isle.hearts, h + LAND.levelHearts + LAND.sideHearts); s = again(s);
  });
  assert.deepEqual(Object.keys(s.lands.beach.sides!), ['chip', 'pinch', 'koa']); assert.deepEqual(sideLines(s, B), []); assert.equal(JSON.stringify(eggGoals(s, 'isle').map(g => g.of)), JSON.stringify((JSON.parse(eggs) as { of: number }[]).map(g => g.of)), 'the eggs of the island ask for nothing more');
  // a save with something impossible in it is refused
  const bad = JSON.parse(JSON.stringify(s)) as GameState; bad.lands.beach.sides!.chip.step = 99; assert.ok(validate(bad).includes('lands'));
  // helping again, once every story of the island is told: the same places, a gift at the end
  if (againOpen(s, B, 0)) { assert.ok(startAgain(s, B, 0)); const f = againFinds(s, B)!; assert.deepEqual(f.at, sidesOf(B)[0].steps[1].at); f.at.forEach((_, i) => assert.ok(againPick(s, B, i))); sideWon(s, B, 0, 1); assert.ok(againReady(s, B)); assert.ok(finishAgain(s, B)); s = again(s); }
});
