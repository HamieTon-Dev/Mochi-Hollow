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
/** Battery saver: 30 frames per second instead of the screen's full rate. Income and timers are not affected. */
export function applyFrameRate(game: Phaser.Game, saver: boolean): void {
  game.loop.setFPSLimit(saver ? 30 : 0);
}
