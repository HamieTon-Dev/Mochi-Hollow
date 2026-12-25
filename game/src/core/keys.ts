// Keyboard for PC players (Google Play Games on Windows, browsers). Arrows or WASD move the map, + and - zoom,
// 1 to 7 open the places of the navigation (Mochi, Mochi Cards, Goals, Mochi Towns, Decorate, Adventure, Menu), Esc closes. The mouse drags, clicks and zooms with the wheel in WorldScene.
import type Phaser from 'phaser';

const held = new Set<string>();
const on = (...codes: string[]): number => codes.some(c => held.has(c)) ? 1 : 0;
/** What the held keys ask for: map movement (-1, 0, 1) and zoom. */
export const heldKeys = (): { x: number; y: number; zoom: number } => ({
  x: on('ArrowRight', 'KeyD') - on('ArrowLeft', 'KeyA'), y: on('ArrowDown', 'KeyS') - on('ArrowUp', 'KeyW'), zoom: on('Equal', 'NumpadAdd') - on('Minus', 'NumpadSubtract'),
});
/** The place of a number key in the navigation: 0 for "1", up to 6 for "7". -1 for any other key. */
export const menuIndex = (code: string): number => /^(Digit|Numpad)[1-7]$/.test(code) ? Number(code.slice(-1)) - 1 : -1;
/** A real mouse: show the key help. */
export const onPC = (): boolean => typeof window !== 'undefined' && window.matchMedia?.('(hover: hover) and (pointer: fine)').matches === true;

export function setupKeys(game: Phaser.Game, back: () => void): void {
  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    held.add(e.code);
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    if (e.code === 'Escape') { e.preventDefault(); if (!e.repeat) back(); }   // prevented: or Android would also send Back
    const n = menuIndex(e.code);
    if (n >= 0 && !e.repeat && game.scene.isActive('Hud')) (game.scene.getScene('Hud') as Phaser.Scene & { pressMenu(i: number): void }).pressMenu(n);
  });
  window.addEventListener('keyup', e => held.delete(e.code));
  window.addEventListener('blur', () => held.clear());
}
