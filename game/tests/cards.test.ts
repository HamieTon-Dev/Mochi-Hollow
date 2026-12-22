// Trading cards: the list, the packs and the save.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { newGame, SAVE_VERSION } from '../src/game/economy.ts';
import { cardsFound, givePack, openPack, packHome, packPiles, seeCards, winPack } from '../src/game/cards.ts';
import { aPack, CARD_COUNT, CARDS, cardOdds, cardOf, cardsIn, PACK, PACK_WINS, packKind } from '../src/data/cards.ts';
import { BIOMES } from '../src/data/biomes.ts';
import { rng } from '../src/game/advMap.ts';
import { EGG_KINDS, FAMILIES, familyOfEgg } from '../src/data/families.ts';
import { SPECIES } from '../src/data/species.ts';
import { memoryStorage, migrate, readSave, validate, writeSave } from '../src/game/save.ts';
const T0 = 40 * 86400, B = 'sprout_meadow';

test('cards: one card for every Mochi, 4,985, numbered inside its rarity', () => {
  assert.equal(CARD_COUNT, 4991);   // 4,985 in the packs, the Star Egg and the five star Mochi
  for (const b of BIOMES) { assert.equal(CARDS[b.id].length, SPECIES[b.id].length); for (let t = 0; t < 12; t++) { const of = CARDS[b.id].filter(c => c.tier === t); of.forEach((c, i) => { assert.equal(c.no, i + 1); assert.equal(c.of, of.length); const x = SPECIES[b.id].find(x => x.id === c.art)!; assert.equal(x.tier, t); assert.equal(c.name, x.name); }); for (const f of [null, ...FAMILIES]) assert.ok(cardsIn(b.id, t, f).length > 0); } }
});
test('cards: a pack gives three cards of its biome, the last of its rarity or better, and is gone', () => {
  const s = newGame(T0, 4); let total = 0;
  for (const b of BIOMES) for (let t = 0; t < 12; t++) for (let i = 0; i < 40; i++) {
    const p = givePack(s, b.id, t), got = openPack(s, p.id)!; total += 3; assert.equal(got.length, PACK.cards); assert.ok(got.every(g => g.card.biome === b.id && !g.card.family && g.card.tier >= Math.max(0, t - PACK.below))); assert.ok(got[2].card.tier >= t); assert.equal(openPack(s, p.id), null);
  }
  assert.equal(Object.values(s.cards.own).reduce((a, n) => a + n, 0), total); assert.equal(s.cards.packs.length, 0); assert.equal(s.cards.opened, total / 3); assert.equal(s.cards.fresh.length, cardsFound(s)); assert.deepEqual(validate(s), []);
  for (let t = 0; t < 12; t++) assert.ok(Math.abs(cardOdds(t).reduce((a, x) => a + x, 0) - 1) < 1e-9);
});
test('cards: an Angel, Fairy or Elemental pack holds only cards of its family, of any rarity', () => {
  const s = newGame(T0, 3); for (let k = 12; k < EGG_KINDS; k++) { const tiers = new Set<number>(); for (let i = 0; i < 300; i++) for (const g of openPack(s, givePack(s, 'tide_lagoon', k).id)!) { assert.equal(g.card.family, familyOfEgg(k)); tiers.add(g.card.tier); } assert.ok(tiers.size >= 5); }
});
test('cards: a card is new once; looking at it in the book takes the mark away', () => {
  const s = newGame(T0, 9), seen = new Set<string>(); for (let i = 0; i < 200; i++) for (const g of openPack(s, givePack(s, B, 0).id)!) { assert.equal(g.isNew, !seen.has(g.card.id)); seen.add(g.card.id); }
  const [a] = s.cards.fresh; assert.ok(seeCards(s, [a])); assert.ok(!seeCards(s, [a])); assert.ok(!s.cards.fresh.includes(a)); assert.ok(cardOf(a));
});
test('cards: equal packs lie on one pile, this biome first, rarest first', () => {
  const s = newGame(T0); givePack(s, 'petal_creek', 11); givePack(s, B, 0); givePack(s, B, 4); givePack(s, B, 0); assert.deepEqual(packPiles(s, B).map(p => [p.biome, p.kind, p.n]), [[B, 4, 1], [B, 0, 2], ['petal_creek', 11, 1]]);
});
test('cards: the save keeps them, older saves start without, damaged ones are refused', () => {
  const s = newGame(T0, 2), store = memoryStorage(); givePack(s, B, 3); openPack(s, givePack(s, B, 5).id); writeSave(store, s, T0); assert.deepEqual(readSave(store, T0).state.cards, s.cards);
  const old = JSON.parse(JSON.stringify(newGame(T0))); delete old.cards; old.version = 25; const up = migrate(old); assert.equal(up.version, SAVE_VERSION); assert.deepEqual(up.cards, { own: {}, fresh: [], packs: [], opened: 0 }); assert.deepEqual(validate(up), []);
  for (const spoil of [(c: any) => { c.own['x.y'] = 1; }, (c: any) => { c.packs[0].kind = 15; }, (c: any) => { c.packs[0].biome = 'moon'; }, (c: any) => { delete c.own; }]) { const bad = JSON.parse(JSON.stringify(s)); spoil(bad.cards); assert.ok(validate(bad).includes('cards')); }
});
test('cards: every picture is on disk', () => {
  const D = 'public/assets/mochi_hollow/world/cards/'; for (let t = 0; t < EGG_KINDS; t++) for (const k of t < 12 ? ['pack', 'frame'] : ['pack']) assert.ok(existsSync(`${D}${k}_${String(t).padStart(2, '0')}.png`), `${k} ${t}`);
  for (const b of BIOMES) assert.ok(existsSync(`${D}scene_${b.id}.png`)); for (const k of ['back', 'sign', 'sign_a', 'sign_b', 'pack_05_4x3', 'pack_11_4x3']) assert.ok(existsSync(`${D}${k}.png`), k);
});

test('won packs: chances of their own stream, at once in the bag, repeatable things capped a day', () => {
  const s = newGame(0); s.clock.simNow = 86400 * 50; const rng0 = s.rng;
  for (let i = 0; i < 20; i++) { const k = winPack(s, 'sprout_meadow', 'chapter'); assert.ok(k !== null && k >= 0 && k < 15); }
  assert.equal(s.cards.packs.length, 20); assert.ok(s.cards.packs.every(p => p.biome === 'sprout_meadow')); assert.equal(s.rng, rng0, 'the egg stream is not touched'); assert.equal(packHome(s), 'sprout_meadow');
  let got = 0; for (let i = 0; i < 400; i++) if (winPack(s, 'sprout_meadow', i % 2 ? 'replay' : 'fish') !== null) got++;
  assert.equal(got, PACK_WINS.repeatsPerDay, 'no more than this a day from games and fishing'); assert.equal(winPack(s, 'sprout_meadow', 'replay'), null);
  s.clock.simNow += 86400; got = 0; for (let i = 0; i < 400; i++) if (winPack(s, 'sprout_meadow', 'replay') !== null) got++; assert.equal(got, PACK_WINS.repeatsPerDay, 'a new day, new chances');
  assert.deepEqual(validate(s), []); assert.ok(Math.abs(PACK_WINS.odds.reduce((a, p) => a + p, 0) - 1) < 1e-9); assert.equal(aPack(3), 'An Epic pack of cards'); assert.equal(aPack(2), 'A Rare pack of cards');
  const seen = new Array(15).fill(0), r = rng(7); for (let i = 0; i < 100000; i++) seen[packKind(r)]++;
  assert.ok(Math.abs(seen.slice(12).reduce((a, n) => a + n, 0) / 100000 - PACK_WINS.family) < 0.01); PACK_WINS.odds.slice(0, 5).forEach((p, t) => assert.ok(Math.abs(seen[t] / 100000 / (1 - PACK_WINS.family) - p) < 0.01, `rarity ${t}`));
});

test('PROVISIONAL pack numbers: what a busy day and a calm day bring', () => {
  // a busy day: 8 visitor villages, 3 daily wishes, 10 games played again, 6 fish, both free Mart packs. a calm day: 2 villages, 1 wish, 2 games, 1 free Mart pack.
  const run = (villages: number, wishes: number, games: number, fish: number, free: number) => {
    const s = newGame(0), days = 3000, kinds = new Array(15).fill(0); const from = { villages: 0, wishes: 0, games: 0, free: 0 }, r = rng(99); let n = 0;
    for (let d = 0; d < days; d++) {
      s.clock.simNow = (d + 100) * 86400; s.cards.packs.length = 0;
      for (let i = 0; i < villages; i++) if (r() < PACK_WINS.visitor) { from.villages++; kinds[packKind(r)]++; n++; }
      for (let i = 0; i < wishes; i++) { const k = winPack(s, 'sprout_meadow', 'wish'); if (k !== null) { from.wishes++; kinds[k]++; n++; } }
      for (let i = 0; i < games + fish; i++) { const k = winPack(s, 'sprout_meadow', i < games ? 'replay' : 'fish'); if (k !== null) { from.games++; kinds[k]++; n++; } }
      for (let i = 0; i < free; i++) { from.free++; kinds[packKind(r)]++; n++; }
    }
    return { perDay: +(n / days).toFixed(2), villages: +(from.villages / days).toFixed(2), wishes: +(from.wishes / days).toFixed(2), gamesAndFish: +(from.games / days).toFixed(2), martFree: +(from.free / days).toFixed(2), rareOrBetterEvery: +(days / kinds.slice(2, 12).reduce((a, k) => a + k, 0)).toFixed(1), legendaryOrBetterEvery: +(days / kinds.slice(4, 12).reduce((a, k) => a + k, 0)).toFixed(1), familyEvery: +(days / kinds.slice(12).reduce((a, k) => a + k, 0)).toFixed(1) };
  };
  const busy = run(8, 3, 10, 6, 2), calm = run(2, 1, 2, 0, 1); console.log('busy day', JSON.stringify(busy)); console.log('calm day', JSON.stringify(calm));
  assert.ok(busy.perDay > calm.perDay && busy.perDay < 12 && calm.perDay > 1);
});
