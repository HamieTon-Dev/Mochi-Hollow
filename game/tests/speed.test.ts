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
const rules = await import(`data:text/javascript,${encodeURIComponent(stripTypeScriptTypes(['SPEED', 'startLevel', 'every', 'isSlow'].map(pick).join('\n')))}`) as {
  startLevel(k: { memory?: number; found?: 0 | 1 | 2; cut?: boolean }): number; every(hz: number, calm: boolean): number; isSlow(s: { gap: number; spread: number; work: number }, calm?: boolean): boolean };

test('little memory, an earlier find or a game that was cut off start light; a device that says nothing starts full', () => {
  assert.equal(rules.startLevel({ memory: 2 }), 1); assert.equal(rules.startLevel({ memory: 1 }), 1); assert.equal(rules.startLevel({ memory: 3 }), 1, 'the 9th generation iPad'); assert.equal(rules.startLevel({ memory: 4 }), 0);
  assert.equal(rules.startLevel({}), 0, 'nobody tells'); assert.equal(rules.startLevel({ found: 1 }), 1); assert.equal(rules.startLevel({ memory: 8, cut: true }), 1);
});
test('cut off again although the picture was light: the small picture, and never lower', () => {
  assert.equal(rules.startLevel({ memory: 2, cut: true }), 2); assert.equal(rules.startLevel({ found: 1, cut: true }), 2); assert.equal(rules.startLevel({ found: 2, cut: true }), 2); assert.equal(rules.startLevel({ found: 2, memory: 2 }), 2);
});
test('about 60 pictures a second on every screen, 30 when calm, always in whole steps', () => {
  assert.deepEqual([60, 90, 120, 144].map(hz => rules.every(hz, false)), [1, 1, 2, 2]); assert.deepEqual([30, 60, 90, 120].map(hz => rules.every(hz, true)), [1, 2, 3, 4]);
});
test('slow because of the game is found; a phone in its own power saving is not', () => {
  assert.equal(rules.isSlow({ gap: 16.7, spread: 2, work: 6 }), false); assert.equal(rules.isSlow({ gap: 45, spread: 8, work: 40 }), true);
  assert.equal(rules.isSlow({ gap: 40, spread: 18, work: 7 }), true, 'the graphics chip is the slow part'); assert.equal(rules.isSlow({ gap: 33.3, spread: 1, work: 7 }), false, 'an even 30 from the phone');
  assert.equal(rules.isSlow({ gap: 33.3, spread: 12, work: 20 }, true), false, '30 a second were asked for'); assert.equal(rules.isSlow({ gap: 60, spread: 9, work: 50 }, true), true);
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
  for (const k of ['mh_band_singer_a', 'px_push_coin0', 'px_claw_bunny', 'px_vend_front', 'mh_show_prop_amp', 'px_m_claw_lit', 'px_arcade_room_wide', 'title_lawn']) assert.match(k, art); for (const k of ['px_arcade', 'px_arcade_lit', 'px_sproutbun_south', 'mh_c_display_book', 'mh_title_wash']) assert.doesNotMatch(k, art); assert.match('mh_show_cheer', snd); assert.doesNotMatch('mh_sfx_ui_tap', snd);
});
