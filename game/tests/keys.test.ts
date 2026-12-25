import test from 'node:test';
import assert from 'node:assert/strict';
import { heldKeys, menuIndex, setupKeys } from '../src/core/keys.ts';

test('keys move and zoom the map, open the menu, and let go when the window loses focus', () => {
  const on: Record<string, (e: unknown) => void> = {}, pressed: number[] = []; let closed = 0, stopped = 0;
  (globalThis as { window?: unknown }).window = { addEventListener: (n: string, f: (e: unknown) => void) => { on[n] = f; } };
  const hud = { pressMenu: (i: number) => pressed.push(i) };
  setupKeys({ scene: { isActive: () => true, getScene: () => hud } } as never, () => { closed++; });
  const key = (code: string, more = {}) => ({ code, preventDefault: () => stopped++, ...more });
  on.keydown(key('KeyD')); on.keydown(key('ArrowUp')); on.keydown(key('Equal'));
  assert.deepEqual(heldKeys(), { x: 1, y: -1, zoom: 1 });
  on.keydown(key('KeyA')); assert.equal(heldKeys().x, 0); on.keyup(key('KeyD')); assert.equal(heldKeys().x, -1);
  on.blur({}); assert.deepEqual(heldKeys(), { x: 0, y: 0, zoom: 0 });
  on.keydown(key('Digit3')); on.keydown(key('Digit3', { repeat: true })); on.keydown(key('Digit1', { ctrlKey: true })); assert.deepEqual(pressed, [2]);
  stopped = 0; on.keydown(key('Escape')); on.keydown(key('Escape', { repeat: true })); assert.equal(closed, 1); assert.equal(stopped, 2);
  assert.equal(menuIndex('Digit8'), -1); assert.equal(menuIndex('Digit7'), 6); assert.equal(menuIndex('Numpad5'), 4);
  delete (globalThis as { window?: unknown }).window;
});
