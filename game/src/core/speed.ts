// How hard the game may work on this device (owner, 2026-12-28: smooth on weak and old devices, no hot phones).
// Checked at every launch: little memory, or a game that was cut off while it was on the screen the last time, starts with the light picture.
// Then the real speed is watched, because a device can have memory and still be slow. Income, timers, eggs and odds never depend on any of this.
import Phaser from 'phaser';
import { loadSettings } from './settings.ts';
import { APP_VERSION } from './version.ts';

export type Quality = 'auto' | 'light' | 'full';
/** Up to this much memory (GB, as the browser rounds it) a device starts light. A window of watching in ms; how many slow ones in a row; slower than this is slow (ms per picture). */
export const SPEED = { memory: 2, window: 6000, windows: 2, slow: 25, work: 12, uneven: 0.28, settle: 15000 };
const KEY = 'mh_speed_v1', ON = 'mh_on_screen';
export type Known = { memory?: number; /** What was found out with this version of the game. */ found?: boolean; /** The last game ended while it was on the screen. */ cut?: boolean };
export const startsLight = (k: Known): boolean => k.found === true || k.cut === true || (k.memory !== undefined && k.memory <= SPEED.memory);
/** Every how many pictures of the screen the game draws one: about 60 in a second, or 30. Whole steps, so movement stays even. A 90 Hz screen keeps its 90. */
export const every = (hz: number, calm: boolean): number => calm ? Math.max(1, Math.round(hz / 30)) : Math.max(1, Math.floor(hz / 55));
export type Seen = { /** Mean time from picture to picture, its spread, and the time the game worked for one, in ms. */ gap: number; spread: number; work: number };
/** Slow because of the game. A phone in its own power saving shows an even 30 pictures with little work: that is not slow. */
export const isSlow = (s: Seen): boolean => s.gap > SPEED.slow && (s.work > SPEED.work || s.spread / s.gap > SPEED.uneven);

const read = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } }, write = (k: string, v: string): void => { try { localStorage.setItem(k, v); } catch { /* the check is made again next time */ } };
let auto = false, saver = false, quality: Quality = 'auto', step = 1, hz = 60, bad = 0;
/** The light picture is on. */
export const isLight = (): boolean => quality === 'light' || (quality === 'auto' && auto);
export const speedState = () => ({ auto, quality, light: isLight(), hz: Math.round(hz), step, bad });
function pace(): void { step = every(hz, saver || isLight()); bad = 0; }
/** After a change in Settings. */
export function applySpeed(): void { const s = loadSettings(); saver = s.saver; quality = s.quality; pace(); }

type Loop = Phaser.Core.TimeStep & { callback: (time: number, delta: number) => void };
export function setupSpeed(game: Phaser.Game): void {
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  auto = startsLight({ memory, found: read(KEY) === APP_VERSION, cut: read(ON) === '1' });
  const mark = () => write(ON, document.hidden ? '0' : '1'); mark(); document.addEventListener('visibilitychange', mark); window.addEventListener('pagehide', () => write(ON, '0'));
  applySpeed();
  const loop = game.loop as Loop, run = loop.callback.bind(loop); let n = 0, owed = 0, last = 0, tick = 0, from = performance.now(); let gaps: number[] = [], ticks: number[] = [], work = 0;
  const fresh = () => { gaps = []; ticks = []; work = 0; from = performance.now(); };
  document.addEventListener('visibilitychange', () => { last = tick = 0; fresh(); });
  loop.callback = (time, delta) => {
    // two clocks: how often the screen changes (its own time stamps), and how often the game really shows a new picture
    const t = performance.now(); if (tick && time > tick && time - tick < 500) ticks.push(time - tick); tick = time;
    owed += delta; if (++n >= step) { n = 0; const d = owed; owed = 0; if (last && t - last < 500) gaps.push(t - last); last = t; run(time, d); work += performance.now() - t; }
    if (t - from < SPEED.window || gaps.length < 20 || ticks.length < 20) return;
    const gap = gaps.reduce((a, g) => a + g, 0) / gaps.length, seen: Seen = { gap, spread: Math.sqrt(gaps.reduce((a, g) => a + (g - gap) ** 2, 0) / gaps.length), work: work / gaps.length };
    // the fastest tenth tells how often this screen changes, however slow the game is
    const sharp = ticks.sort((a, b) => a - b)[Math.floor(ticks.length * 0.1)], was = hz; hz = Math.min(240, Math.max(30, 1000 / Math.max(4, sharp))); if (every(hz, saver || isLight()) !== every(was, saver || isLight())) pace();
    fresh(); if (quality !== 'auto' || auto || t < SPEED.settle || !game.scene.isActive('World')) return;
    bad = isSlow(seen) ? bad + 1 : 0; if (bad >= SPEED.windows) { auto = true; write(KEY, APP_VERSION); pace(); }
  };
}
