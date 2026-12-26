// Phase 6: Mochipedia, gift, goals, awards, tutorial, decorations, save v7 -> v8.
import { test } from 'node:test';
import { warm } from './helpers.ts';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import * as eco from '../src/game/economy.ts';
import { advance, claim, newGame, residents, upgradeStation, type GameState } from '../src/game/economy.ts';
import {
  DAY, advanceTutorial, awards, claimAward, claimGift, claimGoal, claimable, dayOf, decorCost, decorIn, decorSlots, featureOpen, giftReady,
  goalProgress, pediaFor, petMochi, placeDecor, refreshGoals, skipTutorial, tutorialSeen, tutorialStep, weekOf,
} from '../src/game/goals.ts';
import { AWARDS, DECOR, GIFTS, TUTORIAL } from '../src/data/goals.ts';
import { buyEgg } from '../src/game/eggShop.ts';
import { memoryStorage, migrate, readSave, validate, writeSave } from '../src/game/save.ts';
import { indicesFor } from '../src/data/roster.ts';
import { BIOMES } from '../src/data/biomes.ts';
import { placesOf } from '../src/data/places.ts';
import { RARITIES } from '../src/data/rarity.ts';
import { workstationDef } from '../src/data/workstations.ts';

const B = BIOMES[0].id, T0 = 20000 * DAY + 100;
const fresh = () => { const s = newGame(T0, 7); refreshGoals(s); return s; };
const hatchOne = (s: GameState) => { assert.ok(warm(s, B, 0).ok); advance(s, s.biomes[B].hatchery.slots[0]!.readyAt); return claim(s, B, 0)!; };

test('mochipedia: 4990 entries (4985 and ReaderGecko in each of the five towns); a hatch marks exactly one species as found and owned', () => {
  const s = fresh();
  assert.equal(BIOMES.flatMap(b => pediaFor(s, b.id)).length, 4990);
  assert.equal(pediaFor(s, B).filter(e => e.hatched).length, 0);
  const m = hatchOne(s), found = pediaFor(s, B).filter(e => e.hatched);
  assert.deepEqual(found.map(e => [e.name, e.tier, e.owned, e.hatched]), [[m.name, m.tier, 1, 1]]);
  assert.equal(found[0].first, m.bornAt);
});
test('mochipedia: every egg index of every biome belongs to one entry', () => {
  const s = fresh(); let n = 0;
  for (const b of BIOMES) for (let t = 0; t < RARITIES.length; t++) for (const i of indicesFor(b.id, t)) { s.pedia[i] = { first: 1, count: 1 }; n++; }
  assert.equal(BIOMES.flatMap(b => pediaFor(s, b.id)).reduce((a, e) => a + e.hatched, 0), n);
  assert.equal(awards(s).find(x => x.id === 'complete_5')!.done, true);
});
test('daily gift: once per day, also after a reload, and a missed day keeps your place', () => {
  const s = fresh(), coins = s.ledger.wallet.coins, r = claimGift(s)!;
  assert.ok(r.coins > 0); assert.equal(s.ledger.wallet.coins, coins + r.coins);
  assert.equal(claimGift(s), null);
  const store = memoryStorage(); writeSave(store, s, T0);
  assert.equal(claimGift(readSave(store, T0).state), null);
  advance(s, T0 + 3 * DAY); assert.ok(giftReady(s)); assert.ok(claimGift(s)); assert.equal(s.goals.gift.count, 2);
});
test('daily gift: crystals follow the seven-step cycle', () => {
  const s = fresh();
  for (let d = 0; d < 8; d++) { advance(s, T0 + d * DAY); assert.equal(claimGift(s)!.crystals, GIFTS[d % 7].crystals); }
});
test('goals: three daily and three weekly, all different, and reachable only by playing', () => {
  for (let d = 0; d < 14; d++) {
    const s = newGame(T0 + d * DAY, 3); refreshGoals(s);
    for (const g of [s.goals.daily, s.goals.weekly]) {
      assert.equal(new Set(g.list.map(x => x.metric)).size, 3);
      for (const x of g.list) { assert.ok(x.target > 0); assert.equal(goalProgress(s, x), 0); }
    }
    assert.equal(claimGoal(s, 'daily', 0), null);
  }
});
test('goals: pay once, do not reroll within the day, and pay finished ones at rollover', () => {
  const s = fresh(); s.goals.daily.list = ['pets', 'jobs', 'earned'].map(m => ({ metric: m as 'pets', target: 2, base: 0, claimed: false }));
  const kept = structuredClone(s.goals.daily); refreshGoals(s); assert.deepEqual(s.goals.daily, kept);
  petMochi(s); assert.equal(claimGoal(s, 'daily', 0), null); petMochi(s);
  assert.equal(claimable(s).goals, 2);   // gift + this goal
  const c = s.ledger.wallet.crystals;
  advance(s, T0 + DAY); assert.equal(refreshGoals(s).paid, 1); assert.equal(s.ledger.wallet.crystals, c + 1);
  assert.equal(refreshGoals(s).paid, 0); assert.equal(s.goals.daily.period, dayOf(s)); assert.equal(s.goals.weekly.period, weekOf(s));
});
test('awards: unique ids, claim once, and only when reached', () => {
  assert.equal(new Set(AWARDS.map(a => a.id)).size, AWARDS.length);
  const s = fresh();
  assert.equal(claimAward(s, 'hatch_1'), null); assert.equal(awards(s).filter(a => a.done).length, 0);
  hatchOne(s);
  assert.equal(claimAward(s, 'hatch_1')!.crystals, 1); assert.equal(claimAward(s, 'hatch_1'), null); assert.equal(s.ledger.wallet.crystals, 2);
});
test('tutorial: follows play in order, opens menus step by step, rewards once', () => {
  const s = fresh(), at = () => tutorialStep(s)?.id;
  advanceTutorial(s); assert.equal(at(), 'egg'); assert.ok(!featureOpen(s, 'mochi') && !featureOpen(s, 'goals'));
  tutorialSeen(s, 'biomes'); assert.deepEqual(s.goals.tutorial.seen, []);   // too early to count
  warm(s, B, 0); advanceTutorial(s); assert.equal(at(), 'hatch');
  advance(s, s.biomes[B].hatchery.slots[0]!.readyAt); claim(s, B, 0); advanceTutorial(s); assert.equal(at(), 'move');
  assert.ok(featureOpen(s, 'mochi') && featureOpen(s, 'goals'), 'Goals must not wait for a hint');
  tutorialSeen(s, 'move'); advanceTutorial(s); assert.equal(at(), 'crew');
  tutorialSeen(s, 'crew'); advanceTutorial(s); assert.equal(at(), 'coins');
  advance(s, s.clock.simNow + 3600); advanceTutorial(s); assert.equal(at(), 'upgrade'); assert.ok(featureOpen(s, 'goals'));
  s.ledger.wallet.coins = 1e6; assert.ok(upgradeStation(s, B, 'p_berry').ok); advanceTutorial(s); assert.equal(at(), 'second');
  s.biomes[B].bestScore = 1e5; assert.ok(upgradeStation(s, B, 'p_flower').ok); advanceTutorial(s); assert.equal(at(), 'biomes');
  tutorialSeen(s, 'biomes'); advanceTutorial(s); assert.equal(at(), 'buy');
  assert.ok(buyEgg(s, B, 0).ok); advanceTutorial(s); assert.equal(at(), 'raise'); assert.ok(eco.incubate(s, B, 0).ok); advanceTutorial(s); assert.equal(at(), 'raise');
  advance(s, s.biomes[B].hatchery.slots[0]!.readyAt); claim(s, B, 0); advanceTutorial(s); assert.equal(at(), 'offline'); tutorialSeen(s, 'offline'); const c = s.ledger.wallet.crystals;
  advanceTutorial(s); assert.equal(at(), undefined); assert.equal(s.ledger.wallet.crystals, c + 3); advanceTutorial(s); assert.equal(s.ledger.wallet.crystals, c + 3);
});
test('tutorial: skipping opens everything and pays nothing', () => {
  const s = fresh(); skipTutorial(s); assert.equal(advanceTutorial(s), false); assert.equal(s.ledger.wallet.crystals, 1);
  assert.ok(featureOpen(s, 'mochi') && featureOpen(s, 'goals'));
});
test('decorations: bought once per biome, only on owned land, never change income', () => {
  const s = fresh(); hatchOne(s); const [a, b] = decorSlots(B, false), far = decorSlots(B, false).find(x => x.land !== 'core')!, id = DECOR[0].id;
  s.ledger.wallet.coins = 0; assert.equal(placeDecor(s, B, a.id, id).ok, false);
  s.ledger.wallet.coins = 1000; assert.ok(placeDecor(s, B, a.id, id).ok); assert.equal(s.ledger.wallet.coins, 1000 - decorCost(B, id));
  assert.ok(placeDecor(s, B, b.id, id).ok); assert.equal(s.ledger.wallet.coins, 1000 - decorCost(B, id));
  assert.equal(placeDecor(s, B, far.id, id).ok, false); assert.equal(placeDecor(s, 'petal_creek', decorSlots('petal_creek', false)[0].id, id).ok, false);
  assert.ok(placeDecor(s, B, a.id, null).ok); assert.deepEqual(Object.keys(decorIn(s, B).placed), [b.id]);
});
test('decorations: every spot sits in its land, clear of stations, play spots and other decorations', () => {
  for (const wide of [false, true]) for (const { id } of BIOMES) {
    const { def: d, field: FIELD } = placesOf(id, wide), slots = decorSlots(id, wide), px = (p: { u: number; v: number }) => [p.u * FIELD.w, p.v * FIELD.h];
    for (const t of d.territories) { const n = slots.filter(x => x.land === t.id).length; assert.ok(wide ? n >= 6 && n <= 18 : n === 2, `${d.id} ${t.id}: ${n} spots`); }
    const busy = [d.hatchery, ...d.territories.flatMap(t => [...t.plots, ...t.spots])];
    for (const x of slots) {
      const r = d.territories.find(t => t.id === x.land)!.region;
      assert.ok(x.u > r[0] && x.u < r[2] && x.v > r[1] && x.v < r[3]);
      for (const p of [...busy, ...slots.filter(y => y !== x)]) assert.ok(Math.hypot(px(p)[0] - px(x)[0], px(p)[1] - px(x)[1]) > 150, `${d.id} ${x.id}`);
    }
  }
  const pack = JSON.parse(readFileSync('public/assets/mochi_expansion/data/assets.json', 'utf8')), list = (pack.assets ?? pack) as { key: string; path: string }[];
  for (const x of DECOR) { const at = list.find(y => y.key === x.prop); assert.ok(at && existsSync(`public/assets/mochi_expansion/${at.path}`), x.prop); }
});
test('migration v7 -> v8: progress untouched, past upgrades counted, tutorial finished for existing players', () => {
  const s = fresh(); hatchOne(s); s.ledger.wallet.coins = 1e6; upgradeStation(s, B, 'p_berry'); advance(s, s.clock.simNow + DAY); upgradeStation(s, B, 'p_berry');
  const old = JSON.parse(JSON.stringify(s)); old.version = 7; delete old.goals; delete old.stats.upgrades; delete old.stats.pets;
  const up = migrate(structuredClone(old)); assert.deepEqual(validate(up), []);
  assert.equal(up.stats.upgrades, 2); assert.equal(up.goals.tutorial.step, TUTORIAL.length);
  assert.deepEqual([up.mochi, up.biomes, up.ledger, up.eggs, up.pedia], [old.mochi, old.biomes, old.ledger, old.eggs, old.pedia]);
  const none = JSON.parse(JSON.stringify(newGame(T0, 1))); none.version = 7; delete none.goals; delete none.stats.upgrades; delete none.stats.pets;
  assert.equal(migrate(none).goals.tutorial.step, 0); assert.equal(residents(up, B).length, 1);
});

test('first egg: every new player starts with 1 Crystal, and it finishes that egg whatever its rarity', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const s = newGame(T0, seed); assert.equal(s.ledger.wallet.crystals, 1);
    assert.ok(warm(s, B, 0).ok);
    const inc = s.biomes[B].hatchery.slots[0]!, t = { startedAt: inc.startedAt, get endsAt() { return inc.readyAt; }, set endsAt(v: number) { inc.readyAt = v; } };
    assert.equal(eco.skipCost(s, t, true), 1);
    inc.readyAt = s.clock.simNow + 50 * 3600;   // even the slowest egg
    assert.ok(eco.skipWithCrystals(s, t, 1, true).ok);
    assert.equal(s.ledger.wallet.crystals, 0); assert.ok(inc.readyAt <= s.clock.simNow);
    s.stats.eggsHatched = 1; inc.readyAt = s.clock.simNow + 3600;
    assert.equal(eco.skipCost(s, t, true), 12);  // later eggs: normal price
  }
});

test('repeats: about 10% while a rarity still has an unowned Mochi, and eggs warming together differ', () => {
  let eggs = 0, repeats = 0;
  for (let seed = 1; seed <= 1500; seed++) {
    const s = newGame(T0, seed), own = new Set<string>();
    for (let n = 0; n < 4; n++) {
      s.ledger.wallet.coins = 1e9; assert.ok(warm(s, B, 0).ok);
      const x = s.biomes[B].hatchery.slots[0]!, of = (t: number) => [...own].filter(id => id.includes(`.t${String(t).padStart(2, '0')}.`)).length;
      const had = of(x.tier);
      if (had > 0 && had < 20) { eggs++; if (own.has(x.speciesId)) repeats++; } else if (!had) assert.ok(!own.has(x.speciesId));
      advance(s, x.readyAt); own.add(claim(s, B, 0)!.speciesId);
    }
  }
  assert.ok(eggs > 1000); assert.ok(Math.abs(repeats / eggs - 0.1) < 0.02, `${repeats}/${eggs}`);
});

test('times: each later biome builds and hatches slower, Sprout Meadow is unchanged, rarer eggs always take longer', () => {
  const role = (b: string) => BIOMES.find(x => x.id === b)!.territories.flatMap(t => t.plots).map(p => workstationDef(p.station)).filter(d => !d.housing);
  const ids = BIOMES.map(b => b.id);
  assert.equal(eco.incubationTime(0, 1, ids[0]), 60); assert.equal(eco.hatcheryUpgradeSec(1, ids[0]), 30); assert.equal(eco.stationUpgradeSec(workstationDef('flower_bed'), 0), 75);
  for (let i = 1; i < ids.length; i++) {
    for (let t = 0; t < 12; t++) assert.ok(eco.incubationTime(t, 5, ids[i]) > eco.incubationTime(t, 5, ids[i - 1]));
    for (let t = 1; t < 12; t++) assert.ok(eco.incubationTime(t, 5, ids[i]) > eco.incubationTime(t - 1, 5, ids[i]));
    for (let l = 1; l < 29; l++) assert.ok(eco.hatcheryUpgradeSec(l, ids[i]) >= eco.hatcheryUpgradeSec(l, ids[i - 1]));
    if (i > 1) role(ids[i]).forEach((d, n) => { for (const l of [0, 1, 5, 10, 20]) assert.ok(eco.stationUpgradeSec(d, l) >= eco.stationUpgradeSec(role(ids[i - 1])[n], l) || role(ids[i - 1])[n].unlock.biomeLevel !== d.unlock.biomeLevel); });
  }
});

test('migration v8 -> v9: players keep their tutorial step when the zoom tip is added', () => {
  const old = ['egg', 'hatch', 'crew', 'coins', 'upgrade', 'second', 'biomes', 'offline', undefined];
  old.forEach((id, step) => {
    const s = fresh(); s.version = 8; s.goals.tutorial.step = step;
    assert.equal(tutorialStep(migrate(JSON.parse(JSON.stringify(s))))?.id, id);
  });
});

test('migration v26 -> v27: players keep their tutorial step when buying and hatching a second egg are added', () => {
  ['egg', 'hatch', 'move', 'crew', 'coins', 'upgrade', 'second', 'biomes', 'offline', undefined].forEach((id, step) => {
    const s = fresh(); s.version = 26; s.goals.tutorial.step = step; assert.equal(tutorialStep(migrate(JSON.parse(JSON.stringify(s))))?.id, id);
  });
});

test('far awards: Crystals never grow past the old ones, and a claim hands out its pack, egg, fruit and card once', async () => {
  const { STAR_EGG_CARD } = await import('../src/data/goals.ts'), { cardOf, CARD_COUNT, PRIZE_CARDS } = await import('../src/data/cards.ts'), { cardsFound } = await import('../src/game/cards.ts');
  const far = AWARDS.slice(AWARDS.findIndex(a => a.id === 'hatch_500')); assert.ok(far.length >= 30);
  for (const a of far) assert.ok(a.crystals <= 10, a.id);
  for (const a of far) assert.ok(a.egg !== undefined && a.egg >= 4, a.id); assert.equal(far.filter(a => a.egg === 11).length, 15);
  for (const m of new Set(far.map(a => a.metric))) { const l = far.filter(a => a.metric === m); for (let i = 1; i < l.length; i++) assert.ok(l[i].egg! >= l[i - 1].egg!, m); }
  for (const m of new Set(far.map(a => a.metric))) { const l = far.filter(a => a.metric === m); for (let i = 1; i < l.length; i++) { assert.ok(l[i].goal > l[i - 1].goal, m); assert.ok(l[i].crystals <= l[i - 1].crystals, m); } }
  assert.equal(CARD_COUNT, 4985 + PRIZE_CARDS.length); assert.equal(PRIZE_CARDS.length, 17);
  // owner, 2026-12-22: a Star card says where it came from once it is found; every one of them has an award to name
  const { cardAward } = await import('../src/data/cards.ts'); for (const c of PRIZE_CARDS) assert.ok(cardAward(c.id), c.id); assert.equal(cardAward(STAR_EGG_CARD), 'The Star Egg'); assert.equal(new Set(PRIZE_CARDS.map(c => cardAward(c.id))).size, PRIZE_CARDS.length); assert.equal(cardAward('sprout_meadow.rosehorn'), undefined); assert.equal(cardOf(STAR_EGG_CARD)?.tier, 11);
  const s = fresh(); s.stats.eggsHatched = 2000; const eggs = s.eggs.length, packs = s.cards.packs.length, gold = s.fruit.gold;
  assert.ok(claimAward(s, 'hatch_1000')); assert.equal(s.cards.packs.length, packs + 1); assert.equal(s.cards.packs.at(-1)!.kind, 8); assert.equal(s.fruit.gold, gold + 3);
  assert.ok(claimAward(s, 'hatch_2000')); assert.equal(s.cards.own[STAR_EGG_CARD], 1); assert.equal(cardsFound(s), 1); assert.equal(cardsFound(s, 'star'), 1);
  assert.equal(claimAward(s, 'hatch_2000'), null); assert.equal(s.cards.own[STAR_EGG_CARD], 1); assert.equal(s.eggs.length, eggs + 2); assert.equal(s.eggs.at(-1)!.atLeast, 11);
});

test('star eggs and award decorations come only from claimed awards', async () => {
  const { AWARD_DECOR, starCard } = await import('../src/data/goals.ts'), { STAR_SPECIES } = await import('../src/data/species.ts'), { isLand, isStar, speciesFor, starIndex } = await import('../src/data/roster.ts');
  const { landPedia, packDecor, placeDecor, starHome, decorSlots } = await import('../src/game/goals.ts'), { cardOf } = await import('../src/data/cards.ts');
  const stars = AWARDS.filter(a => a.star !== undefined), gifts = AWARDS.filter(a => a.decor);
  assert.deepEqual(stars.map(a => a.star!).sort((x, y) => x - y), STAR_SPECIES.map((_, k) => k)); assert.deepEqual(gifts.map(a => a.decor).sort(), AWARD_DECOR.map(d => d.id).sort());
  for (const a of stars) { const x = STAR_SPECIES[a.star!]; assert.equal(a.card, undefined); assert.equal(cardOf(starCard(x.id))?.art, x.id); assert.ok(existsSync(`public/assets/mochi_hollow/pets/lands/star/${x.id}/idle_4x2_128px.png`), x.id); }
  for (const d of AWARD_DECOR) assert.ok(existsSync(`public/assets/mochi_hollow/world/awards/${d.prop.replace('mh_award_', '')}.png`), d.id);
  assert.ok(existsSync('public/assets/mochi_hollow/world/lands/egg_star.png'));
  // no normal egg can hold a star Mochi
  for (const b of BIOMES) for (let t = 0; t < RARITIES.length; t++) for (const i of indicesFor(b.id, t)) assert.ok(!isStar(i));
  STAR_SPECIES.forEach((x, k) => { const { tier, index } = starIndex(k); assert.ok(isStar(index) && isLand(index)); assert.equal(speciesFor(starHome(k), tier, index).art, x.id); });
  const s = fresh(); assert.equal(packDecor(s).length, 0); const spot = decorSlots(BIOMES[0].id, false)[0].id;
  assert.equal(placeDecor(s, BIOMES[0].id, spot, 'award_trophy').ok, false);
  s.stats.jobs = 1e6; const eggs = s.eggs.length; assert.ok(claimAward(s, 'jobs_1000000'));
  const egg = s.eggs.find(e => e.prize && isStar(e.prize.index))!; assert.equal(s.eggs.length, eggs + 2); assert.equal(egg.biome, starHome(1)); assert.equal(speciesFor(egg.biome, egg.prize!.tier, egg.prize!.index).art, 'medalotter'); assert.equal(s.cards.own[starCard('medalotter')], undefined);   // the card comes when it hatches
  assert.equal(landPedia(s).filter(e => STAR_SPECIES.some(x => x.id === e.art)).length, STAR_SPECIES.length);
  // who is inside stays a surprise: the card comes with the hatch
  { const h = fresh(), b = BIOMES[0].id; h.biomes[b].hatchery.slots[0] = null; h.eggs.push({ id: 'star_test', biome: b, source: 'gift', at: 0, prize: starIndex(0) }); assert.ok(eco.incubate(h, b, 0, 'star_test').ok); h.biomes[b].hatchery.slots[0]!.readyAt = 0; const m = claim(h, b, 0)!; assert.equal(m.name, STAR_SPECIES[0].name); assert.equal(h.cards.own[starCard(STAR_SPECIES[0].id)], 1); }
  // every adventure area: finishing its story is an award with its own star egg
  const { AREA_STARS } = await import('../src/data/goals.ts'), { AREAS } = await import('../src/data/lands.ts'), { COCO } = await import('../src/data/isle.ts');
  assert.deepEqual(AREA_STARS.map(x => x[0]), ['beach', ...AREAS.map(a => a.id)]); AREA_STARS.forEach(([, , art], k) => assert.equal(STAR_SPECIES[6 + k].id, art));
  assert.equal(claimAward(s, 'story_lagoon'), null); assert.equal(claimAward(s, 'adventure_all'), null);
  const lagoon = AREAS.find(a => a.id === 'lagoon')!; s.lands.lagoon = { ...(s.lands.lagoon ?? {}), step: lagoon.steps.length } as typeof s.lands[string]; assert.ok(claimAward(s, 'story_lagoon')); assert.equal(speciesFor(s.eggs.at(-1)!.biome, 8, s.eggs.at(-1)!.prize!.index).art, 'pearlturtle');
  for (const a of AREAS) s.lands[a.id] = { ...(s.lands[a.id] ?? {}), step: a.steps.length } as typeof s.lands[string]; assert.equal(claimAward(s, 'adventure_all'), null); s.isle.step = COCO.length; assert.ok(claimAward(s, 'adventure_all')); assert.ok(claimAward(s, 'story_beach'));
  s.goals.awards.push('level_40'); assert.deepEqual(packDecor(s).map(d => d.id), ['award_trophy']); const coins = s.ledger.wallet.coins;
  assert.ok(placeDecor(s, BIOMES[0].id, spot, 'award_trophy').ok); assert.equal(s.ledger.wallet.coins, coins); assert.equal(s.goals.decor[BIOMES[0].id].placed[spot], 'award_trophy');
});
