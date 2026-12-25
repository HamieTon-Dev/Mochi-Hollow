import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { allowed, MUSIC, MUSIC_DIR, nextTrack } from '../src/data/music.ts';
import { BIOMES } from '../src/data/biomes.ts';
import { clockText } from '../src/ui/format.ts';

test('music: biome songs stay home, day and night songs keep their time, the others play any time; all shuffled', () => {
  const where = [null, ...BIOMES.map(b => b.id)]; assert.equal(MUSIC.filter(t => !t.biome && !t.when).length, 10); for (const b of BIOMES) assert.ok(MUSIC.some(t => t.biome === b.id), `${b.name} has a song of its own`); assert.equal(new Set(MUSIC.map(t => t.id)).size, MUSIC.length);
  for (const at of where) for (const night of [false, true]) {
    const all = MUSIC.filter(t => allowed(t, at, night)).map(t => t.id).sort(); let heard: string[] = [];
    for (let round = 0; round < 20; round++) {
      const last = heard[heard.length - 1]; heard = round ? [last] : [];
      while (heard.length < all.length) { const t = nextTrack(heard, at, night); assert.ok(allowed(t, at, night)); assert.ok(!heard.includes(t.id), 'nothing twice in a round'); if (t.biome) assert.equal(t.biome, at); if (t.when) assert.equal(t.when, night ? 'night' : 'day'); heard.push(t.id); }
      assert.deepEqual([...heard].sort(), all); assert.notEqual(nextTrack(heard, at, night).id, heard[heard.length - 1]);
    }
    assert.ok(new Set(Array.from({ length: 2000 }, () => nextTrack([], at, night).id)).size === all.length, 'any song can be the first');
  }
});

test('music: every song ships, with no picture inside', () => {
  for (const t of MUSIC) {
    const f = `public/${MUSIC_DIR}${t.id}.ogg`; assert.ok(existsSync(f), f);
    const d = readFileSync(f); assert.equal(d.subarray(0, 4).toString(), 'OggS');
    assert.ok(d.length < 2e6 && !d.includes('METADATA_BLOCK_PICTURE'));
  }
});

test('clock text', () => {
  assert.equal(clockText(0, 'en-US'), '12:00 AM'); assert.equal(clockText(23.75, 'en-US'), '11:45 PM'); assert.equal(clockText(13.5, 'de-DE'), '13:30');
});
test('New game+ belongs to Starlight Grotto and never plays in the first biome, the menu or the splash', () => {
  const t = MUSIC.find(x => x.id === 'new_game_plus')!;
  for (const night of [false, true]) { assert.ok(allowed(t, 'starlight_grotto', night)); for (const b of ['sprout_meadow', null]) assert.equal(allowed(t, b, night), false); }
});
