// ReaderGecko (owner, 2026-12-22 and 2026-12-23): he can hatch in every town and is the last of each town's Glitched Encrypted Mochi, where he counts like the others.
// He reads, earns no coins, and builds only when no other Mochi is free.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assignHomes, builderPower, buildPlan, claim, finishedTiers, freeBuilders, incomePerHour, kindsOf, newGame, pickIndex, residents, tierComplete, workRate, type GameState, type Mochi } from '../src/game/economy.ts';
import { landPedia, pediaFor } from '../src/game/goals.ts';
import { BIOMES } from '../src/data/biomes.ts';
import { BUILD, MOCHI_ATTRS, READER_GECKO_BUILD, READER_GECKO_SHARE, REPEAT_CHANCE } from '../src/data/economy.ts';
import { RARITIES } from '../src/data/rarity.ts';
import { familyOf, indicesFor, isLand, isReader, isStar, isWinter, mochiExists, READER_GECKO, readerIndex, readerLives, speciesFor, winterIndices } from '../src/data/roster.ts';
import { FAMILIES } from '../src/data/families.ts';
import { lookCell, READ, reading, readsBeside, SIT_DOWN, STAND_UP, TURN_PAGE } from '../src/game/reading.ts';
import { SHOP_DECOR } from '../src/data/decorShop.ts';
import { plan } from '../tools/stage.ts';

const B = 'sprout_meadow', T = READER_GECKO.tier, kind = (b: string) => speciesFor(b, T, readerIndex(b)).id;
let n = 0;
const moveIn = (s: GameState, biome: string, tier: number, index: number): Mochi => {
  const uid = `m_t${n++}`, sp = speciesFor(biome, tier, index);
  return s.mochi[uid] = { uid, index, speciesId: sp.id, name: sp.name, biome, tier, seed: 7 + n, attrs: { productivity: 1, construction: 1, speed: 1, luck: 0 }, specialty: 'gather', home: null, pinned: false, bornAt: 0, jobs: 0 };
};
const open = (s: GameState): void => { for (const b of BIOMES) { s.biomes[b.id].unlocked = true; s.biomes[b.id].hatchery.level = 30; } };
/** The egg number of a town's own Mochi. */
const number = (b: string, id: string) => indicesFor(b, T).find(i => speciesFor(b, T, i).id === id)!;
/** A town's Glitched Encrypted Mochi without him. */
const others = (b: string) => kindsOf(b, T).filter(k => k !== kind(b));

test('ReaderGecko is the last Glitched Encrypted Mochi of every town, with an egg number of his own there', () => {
  assert.equal(RARITIES[T].id, 'GLITCHED_ENCRYPTED'); assert.equal(T, RARITIES.length - 1);
  assert.equal(new Set(BIOMES.map(b => readerIndex(b.id))).size, BIOMES.length, 'one number per town');
  for (const { id: b } of BIOMES) {
    const i = readerIndex(b), sp = speciesFor(b, T, i);
    assert.ok(readerLives(b)); assert.ok(isReader(i)); assert.ok(!isLand(i) && !isStar(i) && !isWinter(i)); assert.equal(familyOf(i), null);
    assert.equal(sp.name, 'ReaderGecko'); assert.equal(sp.art, READER_GECKO.art); assert.equal(sp.id, `${b}.t11.readergecko`); assert.ok(!sp.placeholder);
    assert.ok(mochiExists(b, T, i)); assert.ok(!mochiExists(b, T - 1, i), 'only as Glitched Encrypted');
    assert.equal(indicesFor(b, T).at(-1), i); assert.equal(indicesFor(b, T).filter(isReader).length, 1); assert.equal(kindsOf(b, T).at(-1), sp.id, 'he counts as one of the town\'s Glitched Encrypted Mochi');
    for (let t = 0; t < RARITIES.length; t++) { if (t !== T) assert.ok(!indicesFor(b, t).some(isReader)); assert.ok(!winterIndices(b, t).some(isReader)); }
    const book = pediaFor(newGame(0, 1), b), last = book.at(-1)!;
    assert.equal(last.art, READER_GECKO.art); assert.equal(last.tier, T); assert.equal(last.hatched, 0); assert.equal(book.filter(e => e.art === READER_GECKO.art).length, 1);
    assert.ok(book.every((e, k) => !k || e.tier >= book[k - 1].tier), 'the chapter runs from Common to Glitched Encrypted, so he stands at the end of its last part');
    assert.equal(book.filter(e => e.tier === T && !e.family).length, kindsOf(b, T).length, 'the book and the eggs count the same Mochi');
  }
  assert.ok(!readerLives('maple_glade')); assert.ok(!mochiExists('maple_glade', T, readerIndex('maple_glade')), 'not in a town that is not in the game'); assert.ok(!indicesFor('maple_glade', T).some(isReader));
  assert.ok(!landPedia(newGame(0, 1)).some(e => e.art === READER_GECKO.art), 'not among the Adventure Mochi');
});

test('a Glitched Encrypted egg holds him with his share, in every town alike, and far less often where one already lives', () => {
  const N = 40000;
  for (const b of [BIOMES[0].id, BIOMES[BIOMES.length - 1].id]) {
    const s = newGame(0, 11); open(s);
    let got = 0; for (let i = 0; i < N; i++) { const index = pickIndex(s, b, T); if (isReader(index)) { got++; assert.equal(index, readerIndex(b)); } }
    assert.ok(Math.abs(got / N - READER_GECKO_SHARE) < 0.012, `${b}: ${got / N} of the Glitched Encrypted eggs, want ${READER_GECKO_SHARE}`);
    moveIn(s, b, T, readerIndex(b));
    got = 0; for (let i = 0; i < N; i++) if (isReader(pickIndex(s, b, T))) got++;
    assert.ok(Math.abs(got / N - READER_GECKO_SHARE * REPEAT_CHANCE) < 0.004, `${b}: ${got / N} once one lives there, want ${READER_GECKO_SHARE * REPEAT_CHANCE}`);
  }
  const s = newGame(0, 5); open(s);
  for (let i = 0; i < 4000; i++) { assert.ok(!isReader(pickIndex(s, B, T - 1)), 'never from another rarity'); assert.ok(!isReader(pickIndex(s, B, T, FAMILIES[i % FAMILIES.length])), 'never from a family egg'); }
  for (let i = 0; i < 2000; i++) { const index = pickIndex(s, B, T); assert.ok(mochiExists(B, T, index)); }
});

test('he is never the one a player waits for longest: with one of the others left to find, the egg holds him', () => {
  for (const b of BIOMES.map(x => x.id)) {
    const s = newGame(0, 21); open(s);
    const rest = others(b);
    for (const id of rest.slice(2)) moveIn(s, b, T, number(b, id));
    let got = 0; for (let i = 0; i < 300; i++) if (isReader(pickIndex(s, b, T))) got++;
    assert.ok(got < 80, `${b}: two left to find, he is still a matter of luck (${got} of 300)`);
    moveIn(s, b, T, number(b, rest[1]));
    for (let i = 0; i < 50; i++) assert.equal(pickIndex(s, b, T), readerIndex(b), `${b}: one left to find`);
    const gecko = moveIn(s, b, T, readerIndex(b));
    for (let i = 0; i < 50; i++) if (!isReader(pickIndex(s, b, T))) got = -1;
    assert.equal(got, -1, `${b}: once he is home, the last one can be found`);
    assert.ok(!tierComplete(s, b, T)); moveIn(s, b, T, number(b, rest[0])); assert.ok(tierComplete(s, b, T)); assert.ok(finishedTiers(s, b).has(T));
    // a town whose own Glitched Encrypted Mochi were all home before he came into the game: it is open again, and the next such egg is his
    delete s.mochi[gecko.uid];
    assert.ok(!tierComplete(s, b, T)); assert.ok(!finishedTiers(s, b).has(T), `${b}: the town hands out Glitched Encrypted eggs until he is home`);
    for (let i = 0; i < 20; i++) assert.equal(pickIndex(s, b, T), readerIndex(b));
  }
});

test('he hatches like any egg, counts in his town\'s book, takes no job seat and earns no coins', () => {
  const s = newGame(0, 3), b = s.biomes[B]; open(s);
  b.hatchery.slots[0] = { id: 'inc_gecko', tier: T, index: readerIndex(B), speciesId: kind(B), seed: 99, startedAt: 0, readyAt: 0 };
  const m = claim(s, B, 0)!;
  assert.equal(m.name, 'ReaderGecko'); assert.equal(s.pedia[readerIndex(B)].count, 1); assert.equal(residents(s, B).length, 1);
  const page = pediaFor(s, B).at(-1)!; assert.equal(page.hatched, 1); assert.equal(page.owned, 1); assert.notEqual(page.first, null);
  assert.equal(pediaFor(s, 'petal_creek').at(-1)!.hatched, 0, 'found in one town is not found in the next');
  for (const st of Object.values(b.stations)) st.level = Math.max(st.level, 3);
  const other = moveIn(s, B, 0, indicesFor(B, 0)[0]);
  m.home = Object.values(b.stations)[0].id; m.pinned = true;   // even a seat from an older save does not hold
  assignHomes(s, B);
  assert.equal(m.home, null); assert.equal(m.pinned, false); assert.ok(other.home, 'the other Mochi has the job');
  assert.equal(workRate(s, m), 0); assert.ok(incomePerHour(s, B) > 0);
  const before = incomePerHour(s, B); delete s.mochi[m.uid]; assignHomes(s, B); assert.equal(incomePerHour(s, B), before, 'the town earns the same with or without him');
  // one who lives in a town under another town's number (a test save of 2026-12-23) is at home there and counts as found there
  const old = newGame(0, 4); open(old); moveIn(old, 'petal_creek', T, readerIndex(B));
  assert.ok(mochiExists('petal_creek', T, readerIndex(B))); const there = pediaFor(old, 'petal_creek').at(-1)!; assert.equal(there.hatched, 1); assert.equal(there.owned, 1); assert.notEqual(there.first, null);
});

test('he builds only when no other Mochi is free, and then far better than anyone', () => {
  const s = newGame(0, 8); open(s);
  const gecko = moveIn(s, B, T, readerIndex(B));
  assert.deepEqual(freeBuilders(s, B).map(m => m.uid), [gecko.uid], 'alone, he puts his book down');
  const best = RARITIES[T].construction * MOCHI_ATTRS.construction[1];   // the best any other Mochi can be
  assert.ok(builderPower(gecko) > 4 * best, `his power ${builderPower(gecko)}, the best other ${best}`);
  const alone = buildPlan(s, B, 1000); assert.deepEqual(alone.crew.map(m => m.uid), [gecko.uid]); assert.equal(alone.speed, READER_GECKO_BUILD.maxSpeed); assert.equal(alone.sec, 200);
  assert.ok(READER_GECKO_BUILD.maxSpeed >= 2 * BUILD.maxSpeed, 'alone he is twice as fast as the best crew of three others');
  const a = moveIn(s, B, 0, indicesFor(B, 0)[0]), c = moveIn(s, B, 1, indicesFor(B, 1)[0]);
  assert.deepEqual(freeBuilders(s, B).map(m => m.uid).sort(), [a.uid, c.uid].sort(), 'with others free, he reads on');
  const three = [0, 1, 2].map(k => { const m = moveIn(s, B, T, number(B, others(B)[k])); m.attrs.construction = MOCHI_ATTRS.construction[1]; return m; });
  const crew = buildPlan(s, B, 1000); assert.deepEqual(crew.crew.map(m => m.uid).sort(), three.map(m => m.uid).sort()); assert.equal(crew.speed, BUILD.maxSpeed, 'the best crew without him stops at the usual top speed');
  for (const m of [a, c, ...three]) m.home = 'x:y';
  assert.deepEqual(freeBuilders(s, B).map(m => m.uid), [gecko.uid], 'everyone else has a job: he helps');
});

test('his three picture sheets go into a release, and he knows the decorations he reads beside', () => {
  const files = plan().files;
  for (const f of ['front_128px', 'idle_4x2_128px', 'read_8x5_128px']) assert.ok(files.includes(`assets/mochi_hollow/pets/special/readergecko/${f}.png`), f);
  const all = Object.values(SHOP_DECOR).flatMap(x => x.list), calm = all.filter(d => readsBeside(d.id));
  for (const d of all) if (d.sound?.startsWith('chime')) assert.ok(readsBeside(d.id), d.name);
  assert.ok(calm.length >= 5 && calm.length < all.length / 2, `${calm.length} of ${all.length}: ${calm.map(d => d.name).join(', ')}`);
  assert.ok(!readsBeside('no_such_decoration'));
});

test('reading: five places a line, a step back now and then, a blink only at a line\'s end, a page every 20 to 45 seconds', () => {
  let seed = 12345; const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
  assert.deepEqual(SIT_DOWN.map(x => x.cell), Array.from({ length: 17 }, (_, i) => i)); assert.deepEqual(STAND_UP.map(x => x.cell), SIT_DOWN.map(x => x.cell).reverse());
  assert.deepEqual(TURN_PAGE.map(x => x.cell), [30, 31, 32, 33, 34, 35, 36, 37, 38]); assert.equal(lookCell(0, 0), 17); assert.equal(lookCell(4, 1), 26); assert.equal(READ.sit, 39);
  const it = reading(rand); let t = 0, page = 0, pages = 0, last = -1, sinceBlink = 0, blinks = 0, backs = 0, lower = false;
  while (pages < 40) {
    const { cell, ms } = it.next().value;
    assert.ok(cell >= 17 && cell <= 38, `cell ${cell}`); assert.ok(ms >= 70 && ms <= 300, `${ms} ms`);
    if (cell === 30) { assert.ok(page >= 20000 && page < 45000 + 4000, `a page took ${page} ms`); assert.ok(lower, 'the lower half was read before the page is turned'); pages++; page = 0; lower = false; }
    else if (cell < 30) page += ms;
    if (cell === 27) { blinks++; assert.ok(sinceBlink >= 8000, `blinked after ${sinceBlink} ms`); assert.ok(last === lookCell(4, 0) || last === lookCell(4, 1), 'a blink follows the end of a line'); sinceBlink = 0; }
    else if (cell < 27) { sinceBlink += ms; if ((cell - 17) % 2) lower = true; if (last >= 17 && last < 27 && cell === last - 2) backs++; }
    last = cell; t += ms;
  }
  assert.ok(blinks > 40 && blinks < 200, `${blinks} blinks in ${Math.round(t / 1000)} s`); assert.ok(backs > 50, `${backs} steps back`);
  const quick = reading(rand, 2500); let ms = 0; for (;;) { const x = quick.next().value; if (x.cell === 30) break; ms += x.ms; }
  assert.ok(ms >= 2500 && ms < 5000, `the first page of the hatch reveal took ${ms} ms`);
});
