// Settings nobody has touched yet. Owner, 2026-12-23: "First time opening the game "Button Labels" is on."
import { test } from 'node:test';
import assert from 'node:assert/strict';

// the game keeps its settings in the browser's storage: a stand-in for it, set up before the settings are loaded
const store = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) } });
const { freshInstall, loadSettings, saveSettings, view } = await import('../src/core/settings.ts');
const KEY = 'mh_settings_v1';

test('Button Labels are on at the first launch and for settings saved before the switch existed; switched off, they stay off', () => {
  store.clear();
  assert.ok(freshInstall()); assert.equal(loadSettings().words, true, 'first launch'); assert.equal(view.words, true, 'the bars write their words from the start');
  store.set(KEY, JSON.stringify({ sound: 1, music: 0.5, ui: 1.1 }));   // settings as version 1.9.7 saved them: no such switch yet
  assert.ok(!freshInstall()); assert.equal(loadSettings().words, true, 'after an update');
  const s = loadSettings(); s.words = false; saveSettings(s);
  assert.equal(loadSettings().words, false, 'the player switched them off'); assert.equal(view.words, false, 'and the bars follow at once');
  assert.equal(JSON.parse(store.get(KEY)!).words, false);
  s.words = true; saveSettings(s); assert.equal(loadSettings().words, true); assert.equal(view.words, true);
});

test('the other choices of a first launch: full sound, normal sizes, concerts on', () => {
  store.clear();
  const s = loadSettings();
  assert.deepEqual([s.sound, s.music, s.gather, s.ui, s.text, s.bar, s.tint, s.tap, s.concerts, s.saver], [1, 1, 1, 1, 1, 1, 0, 0, true, false]);
});

test('"Less motion" is on below 4 GB of memory until the player decides; the choice then stays', async () => {
  const { flipMotion } = await import('../src/core/settings.ts'), had = Object.getOwnPropertyDescriptor(globalThis, 'navigator'), gb = (n?: number) => Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { deviceMemory: n } });
  try {
    store.clear(); for (const [n, on] of [[1, true], [2, true], [3, true], [4, false], [8, false], [undefined, false]] as const) { gb(n); assert.equal(loadSettings().reduceMotion, on, `${n} GB`); }
    gb(2); const s = loadSettings(); s.tap = 2; saveSettings(s); assert.equal('reduceMotion' in JSON.parse(store.get(KEY)!), false, 'the usual value is not saved as a choice'); assert.equal(loadSettings().reduceMotion, true);
    assert.equal(flipMotion(), false); assert.equal(loadSettings().reduceMotion, false, 'switched off on a small device: stays off'); const t = loadSettings(); t.tap = 1; saveSettings(t); assert.equal(loadSettings().reduceMotion, false);
    gb(8); store.clear(); assert.equal(flipMotion(), true); assert.equal(loadSettings().reduceMotion, true, 'switched on by the player');
    store.set(KEY, JSON.stringify({ reduceMotion: false })); assert.equal(loadSettings().reduceMotion, false); gb(2); assert.equal(loadSettings().reduceMotion, true, 'saved by an older version, never chosen');
    gb(8); store.set(KEY, JSON.stringify({ reduceMotion: true })); assert.equal(loadSettings().reduceMotion, true, 'an older "on" is kept');
  } finally { if (had) Object.defineProperty(globalThis, 'navigator', had); store.clear(); }
});
