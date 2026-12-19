import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { allowed, MUSIC, MUSIC_DIR, nextTrack } from '../src/data/music.ts';
import { BIOMES } from '../src/data/biomes.ts';
import { clockText } from '../src/ui/format.ts';

test('music: biome songs stay home, the rest follow the time of day, everywhere', () => {
  const where = [null, ...BIOMES.map(b => b.id)];
  for (const at of where) for (const night of [false, true]) {
    let prev: string | null = null; const heard = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const t = nextTrack(prev, at, night);
      assert.ok(allowed(t, at, night)); assert.notEqual(t.id, prev);
      if (t.biome) assert.equal(t.biome, at); else assert.equal(t.when, night ? 'night' : 'day');
      heard.add(t.id); prev = t.id;
    }
    assert.deepEqual([...heard].sort(), MUSIC.filter(t => allowed(t, at, night)).map(t => t.id).sort());
  }
  assert.equal(nextTrack('mochi_morning', 'sprout_meadow', false).id, 'sprout_meadow');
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
