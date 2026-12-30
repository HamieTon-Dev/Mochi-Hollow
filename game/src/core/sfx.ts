import { tr } from './i18n.ts';
import type Phaser from 'phaser';
import { loadSettings } from './settings.ts';

/** Play a short sound at the player's level. 'gather' = the frequent little reward sounds, which have their own slider. */
export function sfx(scene: Phaser.Scene, key: string, volume: number, group: 'sound' | 'gather' = 'sound', detune = 0): void {
  const level = loadSettings()[group];
  if (level > 0 && scene.cache.audio.exists(key)) scene.sound.play(key, { volume: volume * level, detune });
}

/** The sounds a tap on the interface can make (Settings: Selection sound). The owner chose them from two lists, 2026-12-22: "38 is default, 32 is selectable
 *  sound, 30 as well, 24 as well, and and lastly 23", after "I like: 1, 3, and 21 ... including the original one from before the change".
 *  The first is what a new player hears. Only ever add at the end: the setting keeps a place in this list.
 *  tools/squish/make_squish20.py makes the files (the numbers are its numbers); they are loaded at start-up with the symbols of the navigation (ui/nav.ts).
 *  `file` empty: a sound the game has anyway. */
export const TAPS = [
  { name: tr('Mochi plip'), key: 'mh_tap_plip', file: 'tap_plip.wav' },           // 38
  { name: tr('Raindrop'), key: 'mh_tap_raindrop', file: 'tap_raindrop.wav' },      // 32, "Raindrop on a leaf"
  { name: tr('Gel plip'), key: 'mh_tap_gel', file: 'tap_gel.wav' },                // 30
  { name: tr('Honey drop'), key: 'mh_tap_honey', file: 'tap_honey.wav' },          // 24
  { name: tr('Dew drop'), key: 'mh_tap_dew', file: 'tap_dew.wav' },                // 23
  { name: tr('Water drop'), key: 'mh_tap_drop', file: 'tap_drop.wav' },            // 1
  { name: tr('Double bubble'), key: 'mh_tap_bubble', file: 'tap_bubble.wav' },     // 3
  { name: tr('Drip with echo'), key: 'mh_tap_drip', file: 'tap_drip.wav' },        // 21
  { name: tr('Original'), key: 'mh_sfx_ui_tap', file: '' },
] as const;
export const TAP_DIR = 'assets/mochi_hollow/world/ui/';
/** The chosen sound; a number this list does not have falls back to the first. */
export const tapOf = (i: number): typeof TAPS[number] => TAPS[i] ?? TAPS[0];
export function tapSfx(scene: Phaser.Scene, volume = 0.8): void {
  const t = tapOf(loadSettings().tap);
  if (t.file && scene.cache.audio.exists(t.key)) sfx(scene, t.key, volume); else sfx(scene, 'mh_sfx_ui_tap', volume * 0.6);   // the tap of before was played at this level
}
