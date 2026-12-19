import type Phaser from 'phaser';
import { loadSettings } from './settings.ts';

/** Play a short sound at the player's level. 'gather' = the frequent little reward sounds, which have their own slider. */
export function sfx(scene: Phaser.Scene, key: string, volume: number, group: 'sound' | 'gather' = 'sound', detune = 0): void {
  const level = loadSettings()[group];
  if (level > 0 && scene.cache.audio.exists(key)) scene.sound.play(key, { volume: volume * level, detune });
}
