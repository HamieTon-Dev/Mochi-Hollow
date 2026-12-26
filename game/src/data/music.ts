// Which song may play where and when. Files are made by tools/make_music.py (no cover art, Opus).
// `biome`: plays only there, day and night. `when`: plays anywhere at that time, the menu and the splash included. Neither: anywhere, at any time.
// Fractal Meadow is a world of its own: only its four songs play there (owner, 2026-12-26), and they play nowhere else.
// Never during a concert: that has its own songs.
// To give a biome its own song, add one line with its `biome`.
import { FRACTAL } from './fractal.ts';
export type Track = { id: string; biome?: string; when?: 'day' | 'night' };
export const MUSIC: readonly Track[] = [
  { id: 'mochi_morning', when: 'day' },
  { id: 'link_cable', when: 'day' },
  { id: 'new_game_plus', biome: 'starlight_grotto' },   // owner, 2026-12-19: not in the first biome, the menu or the splash
  { id: 'mochi_night_1' },
  { id: 'mochi_night_2', when: 'night' },
  { id: 'sprout_meadow', biome: 'sprout_meadow' },
  // owner, 2026-12-21: "any biome any time of day except concert"
  ...['link', 'starlight_remix_1', 'starlight_remix_2', 'starlight_remix_3', 'new_game_remix', 'mochi_2', 'mochi_3', 'mochi_4'].map(id => ({ id })),
  // owner, 2026-12-22: "Each song has an associated Mochi Town that it hooks to" (the file "Honey Grotto" is Honey Orchard's), and
  // "Bamboo calm and Dreamy calm can play on any level". Bamboo calm came as the very same file as Petal Creek's song, so it is in once, as that.
  { id: 'sprout_meadow_2', biome: 'sprout_meadow' }, { id: 'petal_creek', biome: 'petal_creek' }, { id: 'honey_orchard', biome: 'honey_orchard' },
  { id: 'tide_lagoon', biome: 'tide_lagoon' }, { id: 'starlight_grotto', biome: 'starlight_grotto' },
  { id: 'dreamy_calm' },
  // owner, 2026-12-25: every song of the PC game's track list, by day and by night as there. The bought ones: docs/MUSIC_LICENSE.md.
  ...['endless_wandering', 'starlight_path', 'long_dreaming_road', 'weight_of_dunes', 'veil_of_tomorrow', 'calming_mochi', 'mochi_meditation_time', 'mochi_reflections', 'mochis_first_light', 'sleepy_mochi_time', 'walking_around_mochi_town'].map(id => ({ id, when: 'day' as const })),
  ...['drifting_beyond_time', 'fragments_of_dawn', 'lonely_whispers', 'lost_between_stars', 'silent_loom', 'through_silent_valleys', 'cozy_quiet', 'deep_space_meditation', 'drifting_through_the_fog', 'mochi_town_night'].map(id => ({ id, when: 'night' as const })),
  ...['floating_through_space', 'mochi_in_space', 'fractal_mochi_memories', 'fractal_quiet_mochi_memories'].map(id => ({ id, biome: FRACTAL.id })),
];
export const MUSIC_DIR = 'assets/mochi_hollow/music/';
export const MUSIC_MIX = { volume: 0.45, fadeSec: 2.5 } as const;

export const allowed = (t: Track, biome: string | null, night: boolean): boolean =>
  t.biome || biome === FRACTAL.id ? t.biome === biome : !t.when || t.when === (night ? 'night' : 'day');

/** Shuffled, so it always feels fresh (owner, 2026-12-21): any song that fits and was not heard yet; when all were heard, any but the last one. `heard`: oldest first. */
export function nextTrack(heard: readonly string[], biome: string | null, night: boolean, rnd: () => number = Math.random): Track {
  const list = MUSIC.filter(t => allowed(t, biome, night)), fresh = list.filter(t => !heard.includes(t.id)), pool = fresh.length ? fresh : list.filter(t => t.id !== heard[heard.length - 1]);
  return pool[Math.floor(rnd() * pool.length)];
}
