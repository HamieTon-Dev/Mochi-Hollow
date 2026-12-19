// Player preferences, persisted locally. Kept tiny and synchronous so every
// scene can read them; the real save system will own this later.
const KEY = 'mh_settings_v1';

export type WorldSizeId = 'compact' | 'expanded' | 'massive';
export type Settings = { sound: boolean; /** Background music; needs sound on too. */ music: boolean; reduceMotion: boolean; /** Battery saver: 30 frames per second. */ saver: boolean; worldSize: WorldSizeId; /** Last visited biome. */ biome: string };

const systemReducedMotion = (): boolean =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as Partial<Settings>;
      return { sound: s.sound ?? true, music: s.music ?? true, reduceMotion: s.reduceMotion ?? systemReducedMotion(), saver: s.saver ?? false, worldSize: s.worldSize ?? 'expanded', biome: s.biome ?? '' };
    }
  } catch { /* storage unavailable: fall through to defaults */ }
  return { sound: true, music: true, reduceMotion: systemReducedMotion(), saver: false, worldSize: 'expanded', biome: '' };
}

export function saveSettings(s: Settings): void {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ }
}
