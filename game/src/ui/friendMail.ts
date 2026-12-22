// The little letter beside the Friends button: it shows only while something from a friend waits.
// 'often' (a friend request; later a trade request or a delivered gift) glows and hops every few seconds; 'calm' (later: a coin bag) glows and wiggles now and then, like the Shop button. Owner's rule, 2026-12-22.
import Phaser from 'phaser';
import { loadSettings } from '../core/settings.ts';
import { C } from './theme.ts';

export type MailCall = 'none' | 'calm' | 'often';
/** ms between glows and between shakes (the calm numbers are the Shop button's). */
const PACE = { calm: { glow: [20000, 45000], shake: [45000, 90000] }, often: { glow: [3500, 5500], shake: [5000, 8000] } } as const;
export class FriendMail extends Phaser.GameObjects.Container {
  private glow: Phaser.GameObjects.Graphics; private level: MailCall = 'none'; private nextGlow = 0; private nextShake = 0; private y0: number;
  constructor(scene: Phaser.Scene, x: number, y: number, onTap: () => void) {
    super(scene, x, y); this.y0 = y;
    const W = 46, H = 32, g = scene.add.graphics(); this.glow = scene.add.graphics().setAlpha(0);
    for (const o of [9, 6, 3]) this.glow.fillStyle(0xffd257, 0.34).fillRoundedRect(-W / 2 - o, -H / 2 - o, W + o * 2, H + o * 2, 7 + o);
    g.fillStyle(C.plum, 0.3).fillRoundedRect(-W / 2, -H / 2 + 4, W, H, 7).fillStyle(C.cream, 1).fillRoundedRect(-W / 2, -H / 2, W, H, 7).lineStyle(4, C.plum, 1).strokeRoundedRect(-W / 2, -H / 2, W, H, 7);
    g.lineStyle(3, C.plum, 1).beginPath().moveTo(-W / 2 + 3, -H / 2 + 4).lineTo(0, 3).lineTo(W / 2 - 3, -H / 2 + 4).strokePath();   // the flap
    g.fillStyle(0xe8697d, 1).fillCircle(W / 2 - 3, -H / 2 + 2, 7).lineStyle(3, C.plum, 1).strokeCircle(W / 2 - 3, -H / 2 + 2, 7);   // the "something new" dot
    this.add([this.glow, g]).setSize(W + 16, H + 16).setInteractive({ useHandCursor: true }).on('pointerup', onTap).setVisible(false);
    const step = (time: number) => this.step(time); scene.events.on(Phaser.Scenes.Events.UPDATE, step); this.once(Phaser.GameObjects.Events.DESTROY, () => scene.events.off(Phaser.Scenes.Events.UPDATE, step));
  }
  set(level: MailCall): void { if (level === this.level) return; this.level = level; this.nextGlow = this.nextShake = 0; this.scene.tweens.killTweensOf([this, this.glow]); this.glow.setAlpha(0); this.setAngle(0).setY(this.y0).setVisible(level !== 'none'); }
  private step(time: number): void {
    if (this.level === 'none') return;
    const p = PACE[this.level], R = (r: readonly [number, number]) => Phaser.Math.Between(r[0], r[1]), often = this.level === 'often';
    if (!this.nextGlow) { this.nextGlow = time + 500; this.nextShake = time + (often ? 1400 : R(p.shake)); return; }
    if (time >= this.nextGlow) { this.nextGlow = time + R(p.glow); this.scene.tweens.add({ targets: this.glow, alpha: 1, duration: 650, hold: 1300, yoyo: true, ease: 'Sine.InOut' }); }
    if (time >= this.nextShake) {
      this.nextShake = time + R(p.shake); if (loadSettings().reduceMotion) return;
      if (often) this.scene.tweens.add({ targets: this, y: this.y0 - 9, duration: 150, yoyo: true, repeat: 1, ease: 'Sine.Out', onComplete: () => this.setY(this.y0) });
      this.scene.tweens.add({ targets: this, angle: { from: -9, to: 9 }, duration: 90, yoyo: true, repeat: 2, onComplete: () => this.setAngle(0) });
    }
  }
}
