// Player preferences, persisted locally. Kept tiny and synchronous so every
// scene can read them; the real save system will own this later.
import type { Dock, Edge } from '../ui/dock.ts';
import type { ConcertEvery } from '../data/concert.ts';
import type { Quality } from './speed.ts';
import { deviceMemory } from './memory.ts';
const KEY = 'mh_settings_v1';

export type WorldSizeId = 'compact' | 'expanded' | 'massive';
export type Settings = { /** Levels from 0 (off) to 1. gather: the little coin and ingredient sounds. */ sound: number; music: number; gather: number; reduceMotion: boolean; /** The player set "Less motion" themself: then the device no longer decides. */ motionSet?: true; /** Battery saver: 30 frames per second. */ saver: boolean; /** The light picture: decided by the game (core/speed.ts), always, or never. */ quality: Quality; worldSize: WorldSizeId; /** Last visited biome. */ biome: string;
  /** Concerts in the larger towns: none at all, or how often (owner, 2026-12-21). */ concerts: boolean; concertEvery: ConcertEvery;
  /** How the phone may turn. */ turn: Turn; /** Size of buttons and of writing, 1 = normal. */ ui: number; text: number;
  /** Size of the bar at the bottom on top of the button size, 1 = normal; and whether the bars at the top and the bottom write a word under each symbol (owner, 2026-12-23). */ bar: number; words: boolean;
  /** The language the player chose (a tag of core/i18n.ts LANGUAGES); missing = the language of the device. */ lang?: string;
  /** Colour of the plain buttons, an index into TINTS (ui/theme.ts). */ tint: number; /** The sound of a tap on the interface, an index into TAPS (core/sfx.ts). */ tap: number; /** Where the player put the two button groups; missing = the usual place. */ /** Where the joystick of the adventures lies, as parts of the free room; missing = bottom right. */ stick?: { x: number; y: number }; docks: { menu?: Dock; side?: Dock } };
export type Turn = 'auto' | 'upright' | 'sideways';
export const SIZE_MIN = 0.8, SIZE_MAX = 1.4;
/** The two sizes in use now; kept here because every label asks for them. */
export const view = { ui: 1, text: 1, tint: 0, bar: 1, words: true };
const size = (x: unknown) => typeof x === 'number' && Number.isFinite(x) ? Math.min(SIZE_MAX, Math.max(SIZE_MIN, x)) : 1;
const part = (x: unknown) => typeof x === 'number' && Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0.5;
const dock = (x?: Partial<Dock>): Dock | undefined => x && (['left', 'right', 'top', 'bottom'] as (Edge | undefined)[]).includes(x.edge) ? { edge: x.edge!, along: part(x.along), gap: part(x.gap) } : undefined;
/** Phones start upright; tablets and computers follow the screen. */
const firstTurn = (): Turn => typeof window !== 'undefined' && Math.min(window.screen?.width ?? 0, window.screen?.height ?? 0) >= 600 ? 'auto' : 'upright';

const systemReducedMotion = (): boolean =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
/** Below this many GB "Less motion" is on until the player switches it off (owner, 2026-12-28: "turned on by default if the device has less than 4GB of ram"). */
export const CALM_BELOW = 4;
const smallMemory = (): boolean => (deviceMemory() ?? CALM_BELOW) < CALM_BELOW;
/** What the player chose stays. Older versions saved the usual value like a choice: an "on" from then is kept, an "off" is not yet a choice. */
const motion = (s: Partial<Settings> = {}): Pick<Settings, 'reduceMotion' | 'motionSet'> => s.motionSet || s.reduceMotion === true ? { reduceMotion: s.reduceMotion === true, motionSet: true } : { reduceMotion: smallMemory() || (s.reduceMotion ?? systemReducedMotion()) };
/** The switch in both Settings pages. */
export function flipMotion(): boolean { const s = loadSettings(); s.reduceMotion = !s.reduceMotion; s.motionSet = true; saveSettings(s); return s.reduceMotion; }

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as Partial<Settings>;
      // older versions stored on/off, and switching sound off silenced the music too
      const level = (x: unknown, d = 1) => typeof x === 'number' && Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : x === false ? 0 : d, off = (s.sound as unknown) === false;
      return { sound: level(s.sound), music: off ? 0 : level(s.music), gather: off ? 0 : level(s.gather), ...motion(s), saver: s.saver ?? false, quality: s.quality === 'light' || s.quality === 'full' ? s.quality : 'auto', worldSize: s.worldSize ?? 'expanded', biome: s.biome ?? '', concerts: s.concerts !== false, concertEvery: s.concertEvery === 'four' || s.concertEvery === 'night' ? s.concertEvery : 'two',
        ...(s.stick ? { stick: { x: part(s.stick.x), y: part(s.stick.y) } } : {}), ...(typeof s.lang === 'string' ? { lang: s.lang } : {}), turn: s.turn === 'auto' || s.turn === 'upright' || s.turn === 'sideways' ? s.turn : firstTurn(), ui: size(s.ui), text: size(s.text), bar: size(s.bar), words: s.words !== false, tint: Number.isInteger(s.tint) ? Math.max(0, s.tint!) : 0, tap: Number.isInteger(s.tap) ? Math.max(0, s.tap!) : 0, docks: { menu: dock(s.docks?.menu), side: dock(s.docks?.side) } };
    }
  } catch { /* storage unavailable: fall through to defaults */ }
  return { sound: 1, music: 1, gather: 1, ...motion(), saver: false, quality: 'auto', worldSize: 'expanded', biome: '', concerts: true, concertEvery: 'two', turn: firstTurn(), ui: 1, text: 1, bar: 1, words: true, tint: 0, tap: 0, docks: {} };
}

/** True on a device where the game has never been started: no settings and no saved game. The title screen then asks for the language once. */
export function freshInstall(): boolean { try { return localStorage.getItem(KEY) === null && localStorage.getItem('mh_save_main') === null; } catch { return false; } }

export function saveSettings(s: Settings): void {
  view.ui = s.ui; view.text = s.text; view.tint = s.tint; view.bar = s.bar; view.words = s.words;
  try { localStorage.setItem(KEY, JSON.stringify(s.motionSet ? s : { ...s, reduceMotion: undefined })); /* the usual value is worked out anew each time */ } catch { /* ignore */ }
}

{ const s = loadSettings(); view.ui = s.ui; view.text = s.text; view.tint = s.tint; view.bar = s.bar; view.words = s.words; }
