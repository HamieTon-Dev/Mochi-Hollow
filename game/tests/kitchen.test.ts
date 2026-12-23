// Food cart update: gathering, cooking, journeys with treasure chests, hatching fruit, save migration.
import { test } from 'node:test';
import { warm } from './helpers.ts';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { advance, assignHomes, claim, eggOdds, gatherRate, incomePerHour, incubate, isAway, newGame, pinMochi, residents, rhythmOf, SAVE_VERSION, scoreForLevel, type GameState } from '../src/game/economy.ts';
import { buildCart, cartStage, dishPrice, dishWorth, finishCook, sellFood, startCook, stock } from '../src/game/kitchen.ts';
import { beginShortcut, chestChance, feedEgg, grantShortcut, journeySec, journeysOpen, journeyStage, rareChance, resting, restLeft, sendJourney, travellers, welcomeJourney } from '../src/game/journey.ts';
import { bakeScore, dishSkill, GOLD, stirScore } from '../src/data/cooking.ts';
import { CART, DISH_MINUTES, FRUIT, FRUIT_IDS, INGREDIENTS, JOURNEY, RECIPES, recipeDef, recipesOf } from '../src/data/kitchen.ts';
import { BIOMES } from '../src/data/biomes.ts';
import { PIXEL_STATION_ART, workstationDef, WORKSTATIONS } from '../src/data/workstations.ts';
import { PITY } from '../src/data/economy.ts';
import { indicesFor, speciesFor } from '../src/data/roster.ts';
import { memoryStorage, migrate, readSave, validate, writeSave } from '../src/game/save.ts';

const B = 'sprout_meadow', T0 = 40 * 86400 + 100;
function withMochi(n: number, seed = 5): GameState {
  const s = newGame(T0, seed);
  for (let k = 0; k < n; k++) { const i = indicesFor(B, 0)[k % 20], sp = speciesFor(B, 0, i), uid = `m_x${k}`;
    s.mochi[uid] = { uid, index: i, speciesId: sp.id, name: sp.name, biome: B, tier: 0, seed: k + 1, attrs: { productivity: 1, construction: 1, speed: 1, luck: 0 }, specialty: 'gather', home: null, pinned: false, bornAt: T0, jobs: 0 }; }
  assignHomes(s, B); return s;
}
function withCart(): GameState { const s = withMochi(3); s.kitchen.carts[B] = T0; s.biomes[B].bestScore = scoreForLevel(CART.level); return s; }

test('gathering: a Common Mochi at a level 1 patch brings 1 berry per 15 s of work, better ones more, also while away', () => {
  const s = withMochi(1), m = s.mochi.m_x0, st = s.biomes[B].stations.p_berry; st.level = 1; assignHomes(s, B);
  assert.equal(m.home, st.id); assert.ok(Math.abs(gatherRate(s, m)!.perSec - 1 / 15) < 1e-12);
  const rh = rhythmOf(m.seed); advance(s, T0 + rh.cycle * 3);
  assert.ok(Math.abs(s.kitchen.pantry.berry - rh.workPerCycle * 3 / 15) < 1e-6);
  const slow = gatherRate(s, m)!.perSec; st.level = 10; assert.ok(gatherRate(s, m)!.perSec > slow);
  const at10 = gatherRate(s, m)!.perSec; m.tier = 5; assert.ok(gatherRate(s, m)!.perSec > at10);
});
test('gathering: every ingredient has a patch in its biome, and honey comes from the hive', () => {
  for (const i of INGREDIENTS) assert.ok(WORKSTATIONS.some(w => w.yields === i.id), i.id);
  assert.equal(workstationDef('honey_hive').yields, 'honey'); assert.equal(workstationDef('flower_bed').yields, 'petal');
});
test('recipes: jam needs only berries and sells for 500, the cake for 500K, prices rise, needs can be met', () => {
  assert.deepEqual(Object.keys(recipeDef('berry_jam').needs), ['berry']); assert.equal(recipeDef('berry_jam').price, 500); assert.equal(recipeDef('rainbow_cake').price, 5e5);
  RECIPES.forEach((r, i) => {
    if (i && RECIPES[i - 1].biome === r.biome) { assert.ok(r.price > RECIPES[i - 1].price); assert.ok(r.level >= RECIPES[i - 1].level); }
    for (const id of Object.keys(r.needs)) assert.ok(INGREDIENTS.some(x => x.id === id && x.biome === r.biome) || RECIPES.findIndex(x => x.id === id) < i && RECIPES.some(x => x.id === id), `${r.id} needs ${id}`);
  });
});
test('food cart: opens at its level, costs coins once, then is built', () => {
  const s = withMochi(1); s.ledger.wallet.coins = 1e6; assert.equal(cartStage(s, B), 'locked'); assert.equal(buildCart(s, B).ok, false);
  s.biomes[B].bestScore = scoreForLevel(CART.level);
  assert.equal(cartStage(s, B), 'open'); assert.ok(buildCart(s, B).ok); assert.equal(buildCart(s, B).ok, false);
  assert.equal(s.ledger.wallet.coins, 1e6 - CART.cost); advance(s, T0 + CART.buildSec); assert.equal(cartStage(s, B), 'ready');
});
test('cooking: takes ingredients once, pays once, and survives closing the game mid-dish', () => {
  let s = withCart(); s.kitchen.pantry.berry = 45.5;
  assert.ok(startCook(s, 'berry_jam', 'm_x0').ok); assert.equal(startCook(s, 'berry_jam', 'm_x0').ok, false); assert.equal(stock(s, 'berry'), 5);
  const store = memoryStorage(); writeSave(store, s, T0); s = readSave(store, T0).state;
  const price = finishCook(s, 0)!.price; assert.equal(finishCook(s, 1), null); assert.equal(price, dishPrice(s, recipeDef('berry_jam'), s.mochi.m_x0, 0)); assert.equal(stock(s, 'berry_jam'), 1);
  const had = s.ledger.wallet.coins; assert.equal(sellFood(s, 'berry_jam', price), price); assert.equal(sellFood(s, 'berry_jam', price), 0); assert.equal(s.ledger.wallet.coins, had + price);
  assert.equal(startCook(s, 'berry_jam', 'm_x0').ok, false);
});
test('a dish follows its town: the listed price, or minutes of the town\'s income when that is more (owner, 2026-12-23)', () => {
  for (const b of Object.keys(CART.at)) { const m = recipesOf(b).map(r => r.minutes); assert.deepEqual(m, [...DISH_MINUTES], `${b}: one number for each place on the menu`); for (let i = 1; i < m.length; i++) assert.ok(m[i] > m[i - 1]); }
  const s = withCart(), jam = recipeDef('berry_jam'), cake = recipeDef('rainbow_cake'), far = recipeDef('lily_tea');
  assert.equal(dishWorth(s, jam), 500, 'a small town: the listed price'); assert.equal(dishWorth(s, cake), 5e5);
  for (const st of Object.values(s.biomes[B].stations)) if (st.level > 0) st.level = 60;      // the town grows rich
  const perMin = incomePerHour(s, B) / 60; assert.ok(perMin * jam.minutes > jam.price, 'the test town earns enough');
  assert.equal(dishWorth(s, cake), cake.minutes * perMin); assert.equal(dishPrice(s, cake, undefined, 0), Math.round(cake.minutes * perMin)); assert.equal(dishPrice(s, cake, undefined, 1), Math.round(cake.minutes * perMin * (1 + CART.skillBonus)));
  for (let i = 1; i < 14; i++) assert.ok(dishWorth(s, recipesOf(B)[i]) > dishWorth(s, recipesOf(B)[i - 1]), 'a later dish still pays more');
  assert.equal(dishWorth(s, far), far.price, 'only its own town counts: nobody lives in Petal Creek');
  // the price is set when the dish is cooked and stays with it
  s.kitchen.pantry.berry = 40; assert.ok(startCook(s, 'berry_jam', 'm_x0').ok); const got = finishCook(s, 0)!.price; assert.equal(got, dishPrice(s, jam, s.mochi.m_x0, 0));
  for (const st of Object.values(s.biomes[B].stations)) if (st.level > 0) st.level = 1;
  assert.deepEqual(s.kitchen.foods.berry_jam, [got]); assert.equal(sellFood(s, 'berry_jam', got), got);
});
test('cooking: skill adds at most half and bad timing never ruins a dish', () => {
  const s = withCart(), r = recipeDef('berry_jam'); assert.equal(dishPrice(s, r, undefined, 0), 500); assert.equal(dishPrice(s, r, undefined, 1), 750);
  for (const bad of [9, -3, NaN]) { const p = dishPrice(s, r, undefined, bad); assert.ok(p >= 500 && p <= 750); }
  assert.equal(bakeScore((GOLD[0] + GOLD[1]) / 2), 1); assert.equal(bakeScore(0), 0); assert.ok(bakeScore(1) >= 0);
  assert.equal(stirScore(1), 1); assert.equal(stirScore(1e9), 0.5); assert.ok(Math.abs(dishSkill(1, 1) - 1) < 1e-12);
});
/** The same game with more Mochi living in another biome, so journeys are open. */
function traveling(n: number): GameState {
  const s = withMochi(n);
  for (let k = n; k < JOURNEY.needMochi; k++) s.mochi[`m_y${k}`] = { ...s.mochi.m_x0, uid: `m_y${k}`, biome: 'petal_creek', home: null };
  return s;
}
test('journey: opens at 40 Mochi in the whole game; a team that is already out still comes home', () => {
  const s = traveling(3); assert.equal(JOURNEY.needMochi, 40); assert.ok(journeysOpen(s));
  delete s.mochi.m_y39; assert.equal(journeysOpen(s), false); assert.equal(sendJourney(s, B, ['m_x0']).ok, false); assert.equal(journeyStage(s, B), 'home');
  s.mochi.m_y39 = { ...s.mochi.m_y38, uid: 'm_y39' }; assert.ok(sendJourney(s, B, ['m_x0', 'm_x1']).ok);
  for (const u of Object.keys(s.mochi)) if (u.startsWith('m_y')) delete s.mochi[u];   // an older save with a team out and only 3 Mochi
  const store = memoryStorage(); writeSave(store, s, s.clock.simNow); const back = readSave(store, s.clock.simNow).state; assert.equal(journeyStage(back, B), 'away');
  advance(back, T0 + journeySec(1)); const gift = welcomeJourney(back, B)!; assert.equal(gift.uids.length, 2); assert.ok(gift.coins > 0);
  assert.equal(sendJourney(back, B, ['m_x2']).ok, false);
});
test('journey: 1 to 10 Mochi, shorter with a better hatchery, travellers do not earn, gift comes once', () => {
  assert.equal(journeySec(1), 8 * 3600); assert.ok(journeySec(10) < journeySec(5)); assert.ok(journeySec(999) >= 8 * 3600 * JOURNEY.minFactor - 1);
  let s = traveling(12); assert.equal(sendJourney(s, B, []).ok, false); assert.equal(sendJourney(s, B, residents(s, B).map(m => m.uid).slice(0, 11)).ok, false);
  const st = Object.values(s.biomes[B].stations).find(x => x.level > 0)!; assert.ok(pinMochi(s, 'm_x3', st.id).ok);
  const team = ['m_x3', ...travellers(s, B, 10).map(m => m.uid).filter(u => u !== 'm_x3').slice(0, 9)];
  assert.ok(sendJourney(s, B, team).ok); assert.equal(sendJourney(s, B, ['m_x11']).ok, false);
  for (const u of team) { assert.ok(isAway(s, u)); assert.equal(s.mochi[u].home, null); }
  assert.equal(welcomeJourney(s, B), null);
  const store = memoryStorage(); writeSave(store, s, T0); s = readSave(store, T0).state; assert.deepEqual(validate(s), []);
  advance(s, T0 + journeySec(1)); assert.equal(journeyStage(s, B), 'back');
  const coins = s.ledger.wallet.coins, gift = welcomeJourney(s, B)!;
  assert.equal(s.ledger.wallet.coins, coins + gift.coins + (gift.chest?.coins ?? 0)); assert.ok(gift.crystals >= 1); assert.ok(FRUIT_IDS.some(k => gift.fruit[k] > 0));
  assert.equal(welcomeJourney(s, B), null); assert.equal(s.mochi.m_x3.home, st.id); assert.equal(s.mochi.m_x3.pinned, true);
});
test('journey: treasure chests turn up about as often as shown and everything in them is paid', () => {
  let found = 0; const N = 3000, s = traveling(10), team = residents(s, B).map(m => m.uid);
  for (let i = 0; i < N; i++) {
    assert.ok(sendJourney(s, B, team).ok); s.journeys[B].trip!.endsAt = s.clock.simNow - JOURNEY.restSec;
    const pantry = { ...s.kitchen.pantry }, gold = s.fruit.gold, g = welcomeJourney(s, B)!;
    if (!g.chest) { assert.deepEqual(s.kitchen.pantry, pantry); continue; }
    found++; assert.ok(g.chest.coins > g.coins); assert.equal(Object.keys(g.chest.items).length, JOURNEY.chest.kinds); assert.equal(s.fruit.gold, gold + g.fruit.gold + g.chest.fruit.gold);
    for (const [id, n] of Object.entries(g.chest.items)) assert.equal(s.kitchen.pantry[id], (pantry[id] ?? 0) + n);
  }
  assert.ok(chestChance(10) > chestChance(1)); assert.ok(Math.abs(found / N - chestChance(10)) < 0.025, `${found / N}`);
});
test('journey: no daily limit; only travellers rest, 8 hours from the moment they get home', () => {
  const s = traveling(6);
  for (let i = 0; i < 5; i++) {   // one after another with rested Mochi, never an ad
    const m = s.mochi[`m_x${i}`], end = s.clock.simNow + journeySec(1); assert.ok(sendJourney(s, B, [m.uid]).ok); assert.equal(sendJourney(s, B, ['m_x5']).ok, false, 'one team at a time');
    advance(s, end + 600); welcomeJourney(s, B);
    assert.equal(restLeft(s, m), JOURNEY.restSec - 600); assert.equal(sendJourney(s, B, [m.uid]).ok, false); assert.ok(!travellers(s, B, 10).includes(m));
  }
  assert.equal(restLeft(s, s.mochi.m_x5), 0); assert.equal(restLeft(s, s.mochi.m_x0), 0); assert.ok(sendJourney(s, B, ['m_x0', 'm_x5']).ok);
});
test('journey: an optional ad ends the journey or the rest, and an old ad does nothing', () => {
  const s = traveling(3); assert.equal(beginShortcut(s, B, 'home'), null); assert.equal(beginShortcut(s, B, 'rest'), null);
  sendJourney(s, B, ['m_x0', 'm_x1']); const o = beginShortcut(s, B, 'home')!; assert.ok(grantShortcut(s, o).ok); assert.equal(journeyStage(s, B), 'back'); assert.equal(grantShortcut(s, o).ok, false);
  welcomeJourney(s, B); assert.equal(resting(s, B).length, 2);
  const r = beginShortcut(s, B, 'rest')!; assert.ok(grantShortcut(s, r).ok); assert.equal(resting(s, B).length, 0); assert.equal(grantShortcut(s, r).ok, false);
  advance(s, s.clock.simNow + 5); assert.ok(sendJourney(s, B, ['m_x0']).ok); assert.equal(grantShortcut(s, o).ok, false, 'an ad for an earlier journey');
});
test('fruit: once per egg, hatches sooner, rarer fruit is better, and never makes an egg worse', () => {
  let last = rareChance(eggOdds(5), null), cut = 0;
  for (const k of FRUIT_IDS) { assert.ok(rareChance(eggOdds(5), k) > last); last = rareChance(eggOdds(5), k); assert.ok(FRUIT[k].cut > cut); cut = FRUIT[k].cut; }
  let rare = 0; const N = 2500;
  const s = withMochi(0); s.biomes[B].hatchery.level = 5; s.biomes[B].hatchery.slots.length = 1; s.fruit.glitched = N;
  for (let i = 0; i < N; i++) {
    s.biomes[B].hatchery.pity = { rare: 0, high: 0 }; s.biomes[B].hatchery.slots[0] = null; s.ledger.wallet.coins = 1e9; s.eggs = [];
    assert.ok(warm(s, B, 0).ok); const e = s.biomes[B].hatchery.slots[0]!, tier = e.tier, left = e.readyAt - s.clock.simNow;
    assert.ok(feedEgg(s, B, 0, 'glitched').ok); assert.ok(e.tier >= tier); assert.ok(e.readyAt - s.clock.simNow < left); assert.equal(feedEgg(s, B, 0, 'glitched').ok, false);
    assert.equal(speciesFor(B, e.tier, e.index).id, e.speciesId); if (e.tier >= PITY.rareTier) rare++;
  }
  assert.equal(s.fruit.glitched, 0); assert.ok(Math.abs(rare / N - rareChance(eggOdds(5), 'glitched')) < 0.035, `${rare / N} vs ${rareChance(eggOdds(5), 'glitched')}`);
});
test('fruit: a prize egg keeps its Mochi and only hatches sooner', () => {
  const s = withMochi(0); s.eggs = [{ id: 'e_p', biome: B, source: 'machine', at: T0, prize: { tier: 4, index: indicesFor(B, 4)[0] } }]; s.fruit.glitched = 1;
  assert.ok(incubate(s, B, 0, 'e_p').ok); const before = { ...s.biomes[B].hatchery.slots[0]! }; assert.ok(feedEgg(s, B, 0, 'glitched').ok);
  const after = s.biomes[B].hatchery.slots[0]!; assert.equal(after.speciesId, before.speciesId); assert.ok(after.readyAt < before.readyAt);
  advance(s, after.readyAt); assert.equal(claim(s, B, 0)!.tier, 4);
});
test('migration v10 -> v11 adds kitchen, journeys, fruit and new plots, and keeps the rest', () => {
  const old = JSON.parse(JSON.stringify(withMochi(4))) as GameState & Record<string, unknown>, coins = old.ledger.wallet.coins = 777;
  old.version = 10; const fresh = ['p_wheat', 'p_sugar']; for (const p of fresh) delete old.biomes[B].stations[p];
  for (const k of ['kitchen', 'journeys', 'fruit']) delete (old as Record<string, unknown>)[k];
  const m = migrate(old); assert.equal(m.version, SAVE_VERSION); assert.deepEqual(validate(m), []); assert.equal(m.ledger.wallet.coins, coins); assert.equal(Object.keys(m.mochi).length, 4);
  for (const p of fresh) assert.equal(m.biomes[B].stations[p].level, 0);
  assert.deepEqual(m.fruit, { common: 0, gold: 0, glitched: 0 }); assert.equal(BIOMES[0].id, B);
});

test('every biome has a full kitchen: cart, 5 ingredients, 14 recipes, and its first dish beats the last of the biome before', () => {
  let last = 0; assert.equal(new Set(RECIPES.map(r => r.id)).size, RECIPES.length); assert.equal(new Set(INGREDIENTS.map(i => i.id)).size, INGREDIENTS.length);
  for (const b of BIOMES) {
    const menu = RECIPES.filter(r => r.biome === b.id), mine = INGREDIENTS.filter(i => i.biome === b.id).map(i => i.id), types = b.territories.flatMap(t => t.plots.map(p => workstationDef(p.station)));
    assert.ok(CART.at[b.id], b.id); assert.equal(menu.length, 14); assert.equal(mine.length, 5);
    assert.ok(menu[0].price > last, `${b.id} starts above ${last}`); last = menu[13].price;
    for (const id of mine) { assert.ok(types.some(t => t.yields === id), `${id} grows in ${b.id}`); assert.ok(menu.some(r => r.needs[id]), `${id} is used`); }
    for (const t of types) assert.ok(t.biomes === '*' || t.biomes.includes(b.id), t.id);
  }
});
test('every kitchen and station picture exists', () => {
  const at = (f: string) => existsSync(`public/${f}`), dir = 'assets/mochi_hollow/world/kitchen/';
  for (const x of [...INGREDIENTS, ...RECIPES]) assert.ok(at(`${dir}${x.id}.png`), x.id);
  for (const b of BIOMES.slice(1)) for (const p of ['cart', 'cart_bare', 'cart_open']) assert.ok(at(`${dir}${p}_${b.id}.png`), `${p} ${b.id}`);
  for (const a of Object.values(PIXEL_STATION_ART)) assert.ok(at(a.url), a.url);
  for (const w of WORKSTATIONS) for (const s of w.stages) if (s.texture.startsWith('px_')) assert.ok(PIXEL_STATION_ART[s.texture], s.texture);
});
test('save: a save from before the later kitchens gets their build spots, on owned land only, and keeps the rest', () => {
  const s = withMochi(1), b = s.biomes.petal_creek; b.unlocked = true; b.stations.p_1.level = 7;
  for (const k of ['p_crop1', 'p_crop2']) delete b.stations[k];
  const store = memoryStorage(); writeSave(store, s, T0); const r = readSave(store, T0).state.biomes.petal_creek;
  assert.equal(r.stations.p_crop1.level, 0); assert.equal(r.stations.p_crop2.type, 'peach_trees'); assert.equal(r.stations.p_1.level, 7); assert.equal(r.stations.p_extra1, undefined);
});
