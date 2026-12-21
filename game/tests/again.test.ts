// Helping again (owner, 2026-12-21): once every story of a land is told, a blue "!" stands over its people and their errands can be done again for prizes and maybe eggs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COCO } from '../src/data/isle.ts';
import { areasOf, everyone, LAND, landDef, LANDS, sidesOf, type Area } from '../src/data/lands.ts';
import { landIndex } from '../src/data/roster.ts';
import { reach, reached } from '../src/game/advMap.ts';
import { newGame, type GameState } from '../src/game/economy.ts';
import { DAY, dayOf } from '../src/game/goals.ts';
import * as isle from '../src/game/isle.ts';
import { againFinds, againOf, againOpen, againPick, againReady, againStep, againSteps, againWho, errands, finishAgain, gameLevel, gameWon, landDone, landFinds, landKept, landLines, landNav, landPick, landStep, landTalked, nestBag, nestEggs, nestHatched, pickNestEgg, sideDone, sideFinds, sideLevel, sidePick, sideStep, sideTalked, sideWon, startAgain } from '../src/game/lands.ts';
import { migrate, validate } from '../src/game/save.ts';

const fresh = (n: number): GameState => { const s = newGame(5e6 + n, n); s.adv.done = 1; s.isle.hearts = 500; s.isle.lead = Object.keys(s.mochi)[0] ?? null; return s; };
const kept = (s: GameState): GameState => { const b = migrate(JSON.parse(JSON.stringify(s))); assert.deepEqual(validate(b), []); return b; };
function tell(s: GameState, a: Area): void {
  for (let g = 0; !landDone(s, a); g++) {
    const st = landStep(s, a)!; assert.ok(g < 200);
    if (st.do === 'talk') landTalked(s, a); else if (st.do === 'play') gameWon(s, a, gameLevel(s, a));
    else if (st.do === 'nest') { nestEggs(s, a)!.at.forEach((_, i) => pickNestEgg(s, a, i)); while (nestBag(s, a) > 0) nestHatched(s, a); }
    else landFinds(s, a)!.at.forEach((_, i) => landPick(s, a, i));
  }
}
function tellSide(s: GameState, a: Area, n: number): void {
  for (let g = 0; !sideDone(s, a, n); g++) { const st = sideStep(s, a, n)!; assert.ok(g < 50); if (st.do === 'talk') sideTalked(s, a, n); else if (st.do === 'play') sideWon(s, a, n, sideLevel(s, a, n)); else sideFinds(s, a).find(f => f.side === n)!.at.forEach((_, i) => sidePick(s, a, n, i)); }
}
/** Does one errand again, from asking to the gift. */
function redo(s: GameState, a: Area, who: number): ReturnType<typeof finishAgain> {
  const nav = landNav(a, 99), seen = reach(nav, a.start), want = againSteps(s, a, who), n = who - a.people.length; assert.ok(want.length > 0);
  assert.ok(startAgain(s, a, who)); assert.equal(againWho(s, a), who); assert.equal(startAgain(s, a, who), false); everyone(a).forEach((_, i) => assert.equal(againOpen(s, a, i), false)); assert.equal(finishAgain(s, a), null);
  for (const x of want) {
    assert.equal(againReady(s, a), false); assert.equal(againStep(s, a)!.st, x.st); assert.match(landLines(s, a).map(l => l.text).join('|'), new RegExp(x.st.list.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    if (x.st.do === 'play') { assert.equal(againFinds(s, a), null); for (let i = 0; i < x.st.n!; i++) { assert.equal(againStep(s, a)!.st, x.st); if (n >= 0) sideWon(s, a, n, 1); else gameWon(s, a, 1); } continue; }
    const f = againFinds(s, a)!; assert.equal(f.at.length, x.st.n, `${a.id} ${x.st.list}`); f.at.forEach(p => assert.ok(reached(nav, seen, p), `${a.id} ${x.st.list} ${p.x},${p.y}`));
    // gathered things never lie on what stands there for good; what was tended is cared for where it stands
    const stay = landKept(s, a).map(k => k.at); if (x.st.do === 'find') f.at.forEach(p => assert.ok(!stay.some(q => Math.hypot(q.x - p.x, q.y - p.y) < 100), `${a.id} ${x.st.list}`)); else f.at.forEach(p => assert.ok(stay.some(q => q.x === p.x && q.y === p.y)));
    f.at.forEach((_, i) => { assert.ok(againPick(s, a, i)); if (i < f.at.length - 1) assert.equal(againPick(s, a, i), false); });
  }
  assert.ok(againReady(s, a)); assert.match(landLines(s, a).map(l => l.text).join('|'), /is waiting/); const b = kept(s); assert.deepEqual(againOf(b, a), againOf(s, a));
  const hearts = s.isle.hearts, coins = s.ledger.wallet.coins, g = finishAgain(s, a)!; assert.ok(g); assert.equal(g.hearts, 0); assert.equal(s.isle.hearts, hearts); assert.ok(g.coins > 0 && s.ledger.wallet.coins === coins + g.coins); assert.equal(againOf(s, a), null); assert.equal(finishAgain(s, a), null); return g;
}

for (const land of LANDS) test(`helping again in ${land.name}: only once every story of the land is told, then every errand of everybody, round and round, with new places to look`, () => {
  let s = fresh(7); const L = areasOf(land.id), all = () => L.forEach(a => everyone(a).forEach((_, i) => assert.equal(againOpen(s, a, i), false, `${a.id} ${i}`)));
  all(); if (land.id === 'isle') { s.isle.step = COCO.length; assert.equal(isle.againOpen(s), false); }
  L.forEach((a, k) => { all(); tell(s, a); if (k < L.length - 1) all(); });
  if (land.id === 'isle') assert.ok(isle.againOpen(s));
  for (const a of L) {
    a.people.forEach((p, who) => { assert.ok(errands(a, who).length > 0, p.name); assert.ok(againOpen(s, a, who), p.name); });
    sidesOf(a).forEach((sd, n) => { const who = a.people.length + n; assert.equal(againOpen(s, a, who), false); tellSide(s, a, n); assert.ok(againOpen(s, a, who), sd.person.name); assert.equal(errands(a, who).length, 1); });
    everyone(a).forEach((p, who) => {
      const e = errands(a, who), seenAt = new Set<string>();
      for (let k = 0; k < e.length * 2 + 1; k++) { assert.deepEqual(againSteps(s, a, who), e[k % e.length], `${p.name} ${k}`); const f0 = e[k % e.length][0]; redo(s, a, who); if (f0.st.do === 'find') { startAgain(s, a, who); seenAt.add(JSON.stringify(againFinds(s, a)!.at)); s.lands[a.id].again = null; } s = kept(s); }
      assert.equal(s.lands[a.id].agains![p.id], e.length * 2 + 1); if (seenAt.size) assert.ok(seenAt.size > 1, `${p.name}: new places every time`);
    });
  }
});

test('helping again: eggs come sometimes, one a day at most, with Mochi of that land; the rarer three only once their own egg was earned', () => {
  for (const land of [LANDS[1], LANDS[5]]) {
    let s = fresh(11); const L = areasOf(land.id); L.forEach(a => tell(s, a)); const a = L[0], kinds = [0, 1, 2, 3].map(k => landIndex(land.id, k).index), bag = () => s.eggs.filter(e => e.source === 'land' && e.land === land.id);
    const had = s.landEggs[land.id] ?? 0; assert.ok(had >= 1); let eggs = bag().length, got = 0; const packs: number[] = [];
    for (let d = 0; d < 120; d++) {
      let today = 0; for (let k = 0; k < 4; k++) { const goal = s.landEggs[land.id] ?? 0, g = redo(s, a, k % a.people.length)!; if ((s.landEggs[land.id] ?? 0) > goal) { eggs++; continue; } /* best friends with everyone by now: the land's own egg for that */ if (g.egg) { today++; assert.equal(g.egg, land.id); } if (g.pack !== undefined) packs.push(g.pack); }
      assert.ok(today <= LAND.againEggsPerDay); got += today; assert.equal(bag().length, eggs + today); eggs += today; s.clock.simNow = (dayOf(s) + 1) * DAY + 60; if (d % 30 === 0) s = kept(s);
    }
    // 480 errands at 8 in 100, one a day: some, not many
    assert.ok(got >= 10 && got <= 60, `${land.id} ${got} eggs`); assert.ok(packs.length > 0);
    for (const e of bag()) { assert.equal(e.biome, landDef(land.id).home); assert.ok(kinds.slice(0, Math.max(1, s.landEggs[land.id] ?? 0)).includes(e.prize!.index)); }
    assert.ok((s.landEggs[land.id] ?? 0) <= had + 1, 'the four eggs of the land are counted apart: only the one for being best friends with everyone can come on the way');
  }
});

test('helping Captain Coco again: his three errands round and round, the fish count, and no Hearts', () => {
  let s = fresh(13); s.isle.step = COCO.length; assert.equal(isle.startAgain(s), false); areasOf('isle').forEach(a => tell(s, a)); assert.ok(isle.againOpen(s)); const lists: string[] = [];
  for (let k = 0; k < 7; k++) {
    const want = isle.againSteps(s); lists.push(want.map(x => x.list).join()); assert.ok(isle.startAgain(s)); assert.equal(isle.startAgain(s), false); assert.equal(isle.finishAgain(s), null);
    for (const x of want) {
      assert.equal(isle.againStep(s), x); assert.match(isle.isleLines(s).map(l => l.text).join('|'), new RegExp(x.list));
      if (x.do === 'fish') for (let i = 0; i < x.n!; i++) { assert.ok(isle.castLine(s, false)); assert.ok(isle.landFish(s)); } else { const f = isle.finds(s)!; assert.equal(f.what, x.do); assert.equal(f.at.length, x.n); f.at.forEach((_, i) => assert.ok(isle.pickUp(s, i))); }
    }
    assert.ok(isle.againReady(s)); s = kept(s); const hearts = s.isle.hearts, g = isle.finishAgain(s)!; assert.ok(g.coins > 0); assert.equal(g.hearts, 0); assert.equal(s.isle.hearts, hearts); assert.equal(s.isle.agains, k + 1); assert.ok(isle.againOpen(s));
  }
  assert.equal(new Set(lists).size, 3); assert.equal(lists[0], lists[3]); assert.equal(s.isle.step, COCO.length);
});
