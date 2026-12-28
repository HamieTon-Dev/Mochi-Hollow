// How hard the game may work on this device (owner, 2026-12-28: smooth on weak and old devices, no hot phones).
// Checked at every launch: little memory, or a game that was cut off while it was on the screen the last time, starts with the light picture.
// Then the real speed is watched, because a device can have memory and still be slow. A device that is slow or cut off even with the light picture gets the
// small one: the same, painted with fewer points. While nobody touches the screen every device rests. Income, timers, eggs and odds never depend on any of this.
import Phaser from 'phaser';
import { loadSettings } from './settings.ts';
import { setPoints } from './smallPicture.ts';
import { APP_VERSION } from './version.ts';

export type Quality = 'auto' | 'light' | 'full';
/** Up to this much memory (GB, as the browser rounds it) a device starts light. A window of watching in ms; how many slow ones in a row; slower than this is slow (ms per picture; `slowCalm` where 30 a second are asked for). `rest`: ms without a touch until the game rests. `small`: how many of the points across the small picture keeps. */
export const SPEED = { memory: 2, window: 6000, windows: 2, slow: 25, slowCalm: 45, work: 12, uneven: 0.28, settle: 15000, rest: 30000, small: 0.75 };
const KEY = 'mh_speed_v1', ON = 'mh_on_screen';
/** 0 the full picture, 1 the light one, 2 the small one. */
export type Level = 0 | 1 | 2;
export type Known = { memory?: number; /** The level this version of the game ended up with on this device. */ found?: Level; /** The last game ended while it was on the screen: one level lower than it had. */ cut?: boolean };
export const startLevel = (k: Known): Level => Math.min(2, Math.max(k.found ?? 0, k.memory !== undefined && k.memory <= SPEED.memory ? 1 : 0) + (k.cut ? 1 : 0)) as Level;
/** Every how many pictures of the screen the game draws one: about 60 in a second, or 30. Whole steps, so movement stays even. A 90 Hz screen keeps its 90. */
export const every = (hz: number, calm: boolean): number => calm ? Math.max(1, Math.round(hz / 30)) : Math.max(1, Math.floor(hz / 55));
export type Seen = { /** Mean time from picture to picture, its spread, and the time the game worked for one, in ms. */ gap: number; spread: number; work: number };
/** Slow because of the game. A phone in its own power saving shows an even 30 pictures with little work: that is not slow. */
export const isSlow = (s: Seen, calm = false): boolean => s.gap > (calm ? SPEED.slowCalm : SPEED.slow) && (s.work > SPEED.work || s.spread / s.gap > SPEED.uneven);

const read = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } }, write = (k: string, v: string): void => { try { localStorage.setItem(k, v); } catch { /* the check is made again next time */ } };
let auto: Level = 0, touched = 0, resting = false, saver = false, quality: Quality = 'auto', step = 1, hz = 60, bad = 0;
/** The light picture is on. */
export const isLight = (): boolean => quality === 'light' || (quality === 'auto' && auto > 0);
export const speedState = () => ({ auto, quality, light: isLight(), resting, hz: Math.round(hz), step, bad });
const calm = (): boolean => saver || resting || isLight();
function pace(): void { step = every(hz, calm()); bad = 0; }
/** The level found by watching, kept for this version of the game. */
function found(l: Level): void { auto = l; write(KEY, `${APP_VERSION}|${l}`); applySpeed(); }
/** After a change in Settings. */
export function applySpeed(): void { const s = loadSettings(); saver = s.saver; quality = s.quality; setPoints(quality === 'auto' && auto === 2 ? SPEED.small : 1); pace(); }

type Loop = Phaser.Core.TimeStep & { callback: (time: number, delta: number) => void };
/** `lively`: something is to be watched without touching, such as a concert, so the game does not rest. */
export function setupSpeed(game: Phaser.Game, lively: () => boolean = () => false): void {
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const [version, level] = (read(KEY) ?? '').split('|'), cut = read(ON) === '1'; auto = startLevel({ memory, found: version === APP_VERSION ? (level === '2' ? 2 : 1) : 0, cut });
  if (cut) write(KEY, `${APP_VERSION}|${auto}`);   // otherwise the start after the next one would be the full picture again, and be cut off again
  const touch = () => { touched = performance.now(); if (resting) { resting = false; pace(); } }; touch(); for (const e of ['pointerdown', 'pointermove', 'wheel', 'keydown']) window.addEventListener(e, touch, { capture: true, passive: true });
  const mark = () => write(ON, document.hidden ? '0' : '1'); mark(); document.addEventListener('visibilitychange', mark); window.addEventListener('pagehide', () => write(ON, '0'));
  applySpeed();
  const loop = game.loop as Loop, run = loop.callback.bind(loop); let n = 0, owed = 0, last = 0, tick = 0, from = performance.now(); let gaps: number[] = [], ticks: number[] = [], work = 0;
  const fresh = () => { gaps = []; ticks = []; work = 0; from = performance.now(); };
  document.addEventListener('visibilitychange', () => { last = tick = 0; touch(); fresh(); });
  loop.callback = (time, delta) => {
    // two clocks: how often the screen changes (its own time stamps), and how often the game really shows a new picture
    const t = performance.now(); if (tick && time > tick && time - tick < 500) ticks.push(time - tick); tick = time;
    if (!resting && t - touched > SPEED.rest && !lively()) { resting = true; pace(); fresh(); } else if (resting && lively()) touch();
    owed += delta; if (++n >= step) { n = 0; const d = owed; owed = 0; if (last && t - last < 500) gaps.push(t - last); last = t; run(time, d); work += performance.now() - t; }
    if (t - from < SPEED.window || gaps.length < 20 || ticks.length < 20) return;
    const gap = gaps.reduce((a, g) => a + g, 0) / gaps.length, seen: Seen = { gap, spread: Math.sqrt(gaps.reduce((a, g) => a + (g - gap) ** 2, 0) / gaps.length), work: work / gaps.length };
    // the fastest tenth tells how often this screen changes, however slow the game is
    const sharp = ticks.sort((a, b) => a - b)[Math.floor(ticks.length * 0.1)], was = hz; hz = Math.min(240, Math.max(30, 1000 / Math.max(4, sharp))); if (every(hz, calm()) !== every(was, calm())) pace();
    fresh(); if (quality !== 'auto' || auto === 2 || t < SPEED.settle || !game.scene.isActive('World')) return;
    bad = isSlow(seen, calm()) ? bad + 1 : 0; if (bad >= SPEED.windows) found(auto + 1 as Level);
  };
}
