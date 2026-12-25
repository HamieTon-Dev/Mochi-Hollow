// Card displays: two per biome, from biome level 25, eight cards each, chosen from the player's own.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BIOMES } from '../src/data/biomes.ts';
import { CARDS } from '../src/data/cards.ts';
import { DISPLAY } from '../src/data/venues.ts';
import { biomeLevel, newGame, refreshProgress } from '../src/game/economy.ts';
import { buildDisplay, displayStage, onShow, shelfOf, showCard } from '../src/game/displays.ts';
import { migrate, validate } from '../src/game/save.ts';

const B = 'sprout_meadow';
/** Raises the biome level the honest way: higher stations. */
const grow = (s: ReturnType<typeof newGame>, to: number) => { const b = s.biomes[B]; for (let i = 1; biomeLevel(s, B).level < to && i < 400; i++) { b.hatchery.level = Math.min(10, i); for (const x of Object.values(b.stations)) x.level = i; refreshProgress(s); } };
test('displays: every biome has two, locked below level 25, then built and filled', () => {
  for (const b of BIOMES) assert.equal(DISPLAY.at[b.id].length, 2); assert.equal(DISPLAY.level, 25);
  const s = newGame(5e6, 3); assert.equal(displayStage(s, B, 0), 'locked'); assert.equal(buildDisplay(s, B, 0), false); assert.equal(s.cards.shows, undefined);
  grow(s, 25); assert.ok(biomeLevel(s, B).level >= 25); assert.equal(displayStage(s, B, 0), 'locked', 'only in a large town'); s.biomes[B].wide = true; assert.equal(displayStage(s, B, 0), 'ready'); assert.equal(displayStage(s, 'petal_creek', 0), 'locked'); assert.ok(buildDisplay(s, B, 0)); assert.equal(displayStage(s, B, 1), 'ready'); assert.equal(buildDisplay(s, B, 0), false); assert.equal(buildDisplay(s, B, 2), false);
  const [a, c] = CARDS[B]; assert.equal(showCard(s, B, 0, 0, a.id), false, 'a card the player does not have'); s.cards.own[a.id] = 1; s.cards.own[c.id] = 2;
  assert.ok(showCard(s, B, 0, 0, a.id)); assert.ok(showCard(s, B, 0, 2, c.id)); assert.equal(showCard(s, B, 0, 8, a.id), false); assert.equal(DISPLAY.slots, 8); assert.equal(showCard(s, B, 1, 0, a.id), false, 'not built yet');
  assert.ok(buildDisplay(s, B, 1)); assert.ok(showCard(s, B, 1, 1, a.id)); assert.deepEqual(shelfOf(s, B, 0), [null, null, c.id, null, null, null, null, null], 'one card stands in one place'); assert.deepEqual(onShow(s).sort(), [a.id, c.id].sort());
  const back = migrate(JSON.parse(JSON.stringify(s))); assert.deepEqual(validate(back), []); assert.deepEqual(back.cards.shows, s.cards.shows); assert.ok(showCard(back, B, 1, 1, null)); assert.deepEqual(onShow(back), [c.id]); assert.equal(back.cards.own[a.id], 1, 'taken down, still owned');
});
test('displays: a save with a broken display is caught', () => {
  for (const bad of [{ nowhere: [null, null] }, { [B]: [null] }, { [B]: [['x', null, null], null] }, []]) { const s = newGame(5e6, 4); (s.cards as { shows?: unknown }).shows = bad; assert.ok(validate(s).includes('cards'), JSON.stringify(bad)); }
});
test('displays: one built with three frames gets all eight', () => {
  const s = newGame(5e6, 5), [a] = CARDS[B]; s.cards.own[a.id] = 1; s.cards.shows = { [B]: [[a.id, null, null], null] }; assert.deepEqual(validate(s), []);
  assert.deepEqual(shelfOf(s, B, 0), [a.id, null, null, null, null, null, null, null]); assert.ok(showCard(s, B, 0, 7, a.id)); assert.equal(shelfOf(s, B, 0)![0], null); assert.deepEqual(validate(migrate(JSON.parse(JSON.stringify(s)))), []);
});
test('displays: the Star Egg card stands in a frame and asks for no Mochi picture', async () => {
  // 2026-12-22: the card named a Mochi "egg" that does not exist; the display could not be opened again and the town's pictures stopped loading
  const { STAR_EGG_CARD } = await import('../src/data/goals.ts'), { cardPets, PRIZE_CARDS } = await import('../src/data/cards.ts'), { SPECIES, STAR_SPECIES } = await import('../src/data/species.ts');
  const s = newGame(5e6, 6), [a] = CARDS[B]; grow(s, 25); s.biomes[B].wide = true; assert.ok(buildDisplay(s, B, 0));
  s.cards.own[STAR_EGG_CARD] = 1; s.cards.own[a.id] = 1; assert.ok(showCard(s, B, 0, 0, STAR_EGG_CARD)); assert.deepEqual(cardPets(shelfOf(s, B, 0)!), [], 'an egg, not a Mochi');
  assert.ok(showCard(s, B, 0, 1, a.id)); assert.equal(showCard(s, B, 0, 2, PRIZE_CARDS[1].id), false, 'not found yet');
  assert.deepEqual(cardPets([...shelfOf(s, B, 0)!, 'gone.card', a.id, undefined]), [a.art], 'each Mochi once; empty frames and cards nobody knows are left out');
  const mochi = new Set([...Object.values(SPECIES).flat(), ...STAR_SPECIES].map(x => x.id));
  for (const c of [...Object.values(CARDS).flat(), ...PRIZE_CARDS]) assert.ok(c.prize ? c.art === undefined : !!c.art && mochi.has(c.art), c.id);
  assert.deepEqual(validate(migrate(JSON.parse(JSON.stringify(s)))), []);
});
