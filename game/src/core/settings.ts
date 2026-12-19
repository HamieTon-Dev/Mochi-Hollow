// Player preferences, persisted locally. Kept tiny and synchronous so every
// scene can read them; the real save system will own this later.
const KEY = 'mh_settings_v1';

export type WorldSizeId = 'compact' | 'expanded' | 'massive';
export type Settings = { /** Levels from 0 (off) to 1. gather: the little coin and ingredient sounds. */ sound: number; music: number; gather: number; reduceMotion: boolean; /** Battery saver: 30 frames per second. */ saver: boolean; worldSize: WorldSizeId; /** Last visited biome. */ biome: string };

const systemReducedMotion = (): boolean =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as Partial<Settings>;
      // older versions stored on/off, and switching sound off silenced the music too
      const level = (x: unknown, d = 1) => typeof x === 'number' && Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : x === false ? 0 : d, off = (s.sound as unknown) === false;
      return { sound: level(s.sound), music: off ? 0 : level(s.music), gather: off ? 0 : level(s.gather), reduceMotion: s.reduceMotion ?? systemReducedMotion(), saver: s.saver ?? false, worldSize: s.worldSize ?? 'expanded', biome: s.biome ?? '' };
    }
  } catch { /* storage unavailable: fall through to defaults */ }
  return { sound: 1, music: 1, gather: 1, reduceMotion: systemReducedMotion(), saver: false, worldSize: 'expanded', biome: '' };
}

export function saveSettings(s: Settings): void {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ }
}
