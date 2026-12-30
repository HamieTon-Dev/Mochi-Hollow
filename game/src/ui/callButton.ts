// A wide button that calls for attention: a gold glow and a small shake, over and over, while something waits behind it.
// It follows the clock only and keeps no state, so a panel that is redrawn every second does not start it afresh.
import Phaser from 'phaser';
import { loadSettings } from '../core/settings.ts';

/** ms: one round, how long the glow lasts, and when in the round the shake runs. */
const ROUND = 4200, GLOW = 2600, SHAKE_AT = 700, SHAKE = 720;
/** 0 to 1: the glow at this time. */
export const glowAt = (t: number): number => { const u = (t % ROUND) / GLOW; return u >= 1 ? 0 : Math.sin(Math.PI * u) ** 0.6; };
/** Degrees: the shake at this time, fading out. */
export const shakeAt = (t: number): number => { const u = (t % ROUND - SHAKE_AT) / SHAKE; return u <= 0 || u >= 1 ? 0 : Math.sin(u * Math.PI * 6) * 3.2 * (1 - u); };

export type Call = { set(on: boolean): void };
export function callButton(scene: Phaser.Scene, box: Phaser.GameObjects.Container, w: number, h: number, on = false): Call {
  const glow = scene.add.graphics().setAlpha(0), r = h / 2;
  for (const o of [6, 4, 2]) glow.fillStyle(0xffd257, 0.3).fillRoundedRect(-w / 2 - o, -h / 2 - o, w + o * 2, h + o * 2, r + o);
  glow.fillStyle(0xffe071, 0.75).fillRoundedRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4, r - 2).lineStyle(5, 0xffc21f, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, r);
  box.addAt(glow, 1);   // over the button's own colour, under its words
  const step = (time: number) => { if (!on) return; glow.setAlpha(glowAt(time)); box.setAngle(loadSettings().reduceMotion ? 0 : shakeAt(time)); };
  scene.events.on(Phaser.Scenes.Events.UPDATE, step); box.once(Phaser.GameObjects.Events.DESTROY, () => scene.events.off(Phaser.Scenes.Events.UPDATE, step));
  return { set(v) { if (v === on) return; on = v; if (!v) { glow.setAlpha(0); box.setAngle(0); } } };
}
