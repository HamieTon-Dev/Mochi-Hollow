// The launch check (src/core/speed.ts) and the store of painted shapes (src/core/stillShapes.ts), owner 2026-12-28: smooth on weak devices, no hot phones.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const store = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) } });
const src = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
/** The rules stand in files that also import the engine, which needs a browser: only the plain lines are run here. */
const speed = src('src/core/speed.ts'), pick = (name: string): string => { const m = new RegExp(`export const ${name}\\b[^\\n]*`).exec(speed); assert.ok(m, name); return m[0]; };
const { stripTypeScriptTypes } = await import('node:module') as unknown as { stripTypeScriptTypes(s: string): string };
const rules = await import(`data:text/javascript,${encodeURIComponent(stripTypeScriptTypes(['SPEED', 'startsLight', 'every', 'isSlow'].map(pick).join('\n')))}`) as {
  startsLight(k: { memory?: number; found?: boolean; cut?: boolean }): boolean; every(hz: number, calm: boolean): number; isSlow(s: { gap: number; spread: number; work: number }): boolean };

test('little memory, an earlier find or a game that was cut off start light; a device that says nothing starts full', () => {
  assert.equal(rules.startsLight({ memory: 2 }), true); assert.equal(rules.startsLight({ memory: 1 }), true); assert.equal(rules.startsLight({ memory: 4 }), false);
  assert.equal(rules.startsLight({}), false, 'iPhone and iPad do not tell their memory'); assert.equal(rules.startsLight({ found: true }), true); assert.equal(rules.startsLight({ memory: 8, cut: true }), true);
});
test('about 60 pictures a second on every screen, 30 when calm, always in whole steps', () => {
  assert.deepEqual([60, 90, 120, 144].map(hz => rules.every(hz, false)), [1, 1, 2, 2]); assert.deepEqual([30, 60, 90, 120].map(hz => rules.every(hz, true)), [1, 2, 3, 4]);
});
test('slow because of the game is found; a phone in its own power saving is not', () => {
  assert.equal(rules.isSlow({ gap: 16.7, spread: 2, work: 6 }), false); assert.equal(rules.isSlow({ gap: 45, spread: 8, work: 40 }), true);
  assert.equal(rules.isSlow({ gap: 40, spread: 18, work: 7 }), true, 'the graphics chip is the slow part'); assert.equal(rules.isSlow({ gap: 33.3, spread: 1, work: 7 }), false, 'an even 30 from the phone');
});
test('the quality setting starts with the automatic choice, also for older saves', async () => {
  const { loadSettings } = await import('../src/core/settings.ts'); store.clear(); assert.equal(loadSettings().quality, 'auto');
  store.set('mh_settings_v1', JSON.stringify({ sound: 1 })); assert.equal(loadSettings().quality, 'auto'); store.set('mh_settings_v1', JSON.stringify({ quality: 'light' })); assert.equal(loadSettings().quality, 'light');
});
test('the engine still has the parts the painted shapes lean on', () => {
  assert.equal(JSON.parse(src('node_modules/phaser/package.json')).version, '4.3.0', 'a new engine version: look at src/core/stillShapes.ts first, then change this number');
  const shape = src('node_modules/phaser/src/renderer/webgl/renderNodes/BatchHandlerShape.js'), quad = src('node_modules/phaser/src/renderer/webgl/renderNodes/BatchHandlerQuad.js');
  assert.match(shape, /name: 'inPosition',\s+size: 4/); assert.match(quad, /texX, texY,\s+texWidth, texHeight,\s+tintMode,/);
});
test('sounds are asked for by the name the iPhone app has', () => {
  for (const f of ['src/world/concertShow.ts', 'src/ui/townWindow.ts', 'src/core/music.ts']) for (const line of src(f).split('\n')) if (/\.ogg`/.test(line)) assert.match(line, /playable\(`[^`]*\.ogg`\)/, f);
});
test('only art and sounds that are loaded again at every opening may be taken out', () => {
  const m = /export const MAY_GO = \{ art: (\/.*?\/), sounds: (\/.*?\/) \}/.exec(src('src/core/tidy.ts')); assert.ok(m); const art = new RegExp(m[1].slice(1, -1)), snd = new RegExp(m[2].slice(1, -1));
  for (const k of ['mh_band_singer_a', 'px_push_coin0', 'px_claw_bunny', 'px_vend_front', 'mh_show_prop_amp']) assert.match(k, art); for (const k of ['px_m_claw', 'px_arcade', 'px_sproutbun_south', 'mh_c_display_book']) assert.doesNotMatch(k, art); assert.match('mh_show_cheer', snd); assert.doesNotMatch('mh_sfx_ui_tap', snd);
});
