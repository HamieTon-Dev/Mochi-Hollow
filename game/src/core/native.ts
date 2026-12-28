// Phone shell glue (Capacitor). In a browser none of this runs.
import type Phaser from 'phaser';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { applyTurn } from './turn.ts';
import { game as mochi } from '../game/service.ts';

/** A scene that can use the Android Back button: true = handled (it closed something). */
export type BackAware = { handleBack?(): boolean };

/** Front-most scene first. Back closes one thing at a time; with nothing open it sends the app to the background. */
export function goBack(game: Phaser.Game): boolean {
  return game.scene.getScenes(true).reverse().some(s => (s as unknown as BackAware).handleBack?.() === true);
}
export function setupNative(game: Phaser.Game): void {
  if (!Capacitor.isNativePlatform()) return;
  applyTurn();
  void App.addListener('backButton', () => { if (!goBack(game)) { mochi.save(); void App.minimizeApp(); } });
  void App.addListener('pause', () => mochi.save());
}
/** The graphics chip can take its pictures away, mostly when memory runs out. The engine puts them back; if that does not happen while the game is on the screen, the game is saved and opened again. */
export function setupRescue(game: Phaser.Game): void {
  let lost = false; const again = () => { if (lost && !document.hidden) { mochi.save(); location.reload(); } };
  game.events.on('contextlost', () => { lost = true; mochi.save(); setTimeout(again, 4000); });
  game.renderer.on('restorewebgl', () => { lost = false; });   // the engine tells this on its renderer, not on the game
  document.addEventListener('visibilitychange', () => { if (lost && !document.hidden) setTimeout(again, 1500); });
}
