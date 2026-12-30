// The list of the game's languages: in Settings, and once on the title screen of a new install (docs/TRANSLATION.md).
// Every language is written in its own words. The list lies on top of the window it was opened from.
import Phaser from 'phaser';
import { LANGUAGES, language } from '../core/i18n.ts';
import { loadSettings, saveSettings } from '../core/settings.ts';
import { pickList } from './pickList.ts';

/**
 * Opens the list with the language in use marked. Another one is saved and the game starts again in it; `before` runs first (to save the game).
 * `first`: the question of a new install. Closing it keeps the marked language, so it is not asked again.
 */
export function pickLanguage(scene: Phaser.Scene, tap: () => void, before?: () => void, first = false): void {
  const now = language(), keep = (tag: string) => { const s = loadSettings(); if (s.lang !== tag) { s.lang = tag; saveSettings(s); } };
  pickList(scene, { title: now.choose, items: LANGUAGES.map(l => l.own), cols: 3, chosen: LANGUAGES.indexOf(now), tap,
    pick: i => { const to = LANGUAGES[i]; keep(to.tag); if (to !== now) { before?.(); location.reload(); } return true; },
    closed: () => { if (first) keep(now.tag); } });
}
