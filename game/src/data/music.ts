// Which song may play where and when. Files are made by tools/make_music.py (no cover art, Opus).
// `biome`: plays only there, day and night. `when`: plays anywhere, the menu and the splash included.
// To give a biome its own song, add one line with its `biome`.
export type Track = { id: string; biome?: string; when?: 'day' | 'night' };
export const MUSIC: readonly Track[] = [
  { id: 'mochi_morning', when: 'day' },
  { id: 'link_cable', when: 'day' },
  { id: 'new_game_plus', biome: 'starlight_grotto' },   // owner, 2026-12-19: not in the first biome, the menu or the splash
  { id: 'mochi_night_1', when: 'night' },
  { id: 'mochi_night_2', when: 'night' },
  { id: 'sprout_meadow', biome: 'sprout_meadow' },
];
export const MUSIC_DIR = 'assets/mochi_hollow/music/';
export const MUSIC_MIX = { volume: 0.45, fadeSec: 2.5 } as const;

export const allowed = (t: Track, biome: string | null, night: boolean): boolean =>
  t.biome ? t.biome === biome : t.when === (night ? 'night' : 'day');

/** The biome's own song first, then in turn with the songs for this time of day. Never the same song twice in a row if there is another. */
export function nextTrack(prev: string | null, biome: string | null, night: boolean, rnd: () => number = Math.random): Track {
  const list = MUSIC.filter(t => allowed(t, biome, night)), home = list.find(t => t.biome);
  if (home && home.id !== prev) return home;
  const rest = list.filter(t => !t.biome), fresh = rest.filter(t => t.id !== prev), pool = fresh.length ? fresh : rest;
  return pool[Math.floor(rnd() * pool.length)];
}
