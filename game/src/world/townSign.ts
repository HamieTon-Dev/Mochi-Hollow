// The wooden sign, top left in every small town: it tells about the larger town, and glows when the town can grow (owner, 2026-12-21).
import { oval } from '../core/ovals.ts';
import { tr } from '../core/i18n.ts';
import Phaser from 'phaser';
import { LAND_CLOUD_DEPTH } from './landClouds.ts';
import { C, CSS, FONT } from '../ui/theme.ts';
/** The sign: a post with a board; two arrows point apart around a little house. Also the picture of the button at the edge of the screen. */
export function drawTownSign(g: Phaser.GameObjects.Graphics, x: number, y: number, k: number): void {
  const R = (c: number, l: number, t: number, w: number, h: number, r: number) => g.fillStyle(c, 1).fillRoundedRect(x + l * k, y + t * k, w * k, h * k, r * k), T = (c: number, ...p: number[]) => g.fillStyle(c, 1).fillTriangle(x + p[0] * k, y + p[1] * k, x + p[2] * k, y + p[3] * k, x + p[4] * k, y + p[5] * k);
  R(C.plum, -9, -92, 18, 92, 5); R(0x8a5c3a, -5, -90, 10, 87, 3); R(C.plum, -72, -138, 144, 78, 13); R(0xc89262, -68, -134, 136, 70, 10); g.fillStyle(0xffffff, 0.22).fillRoundedRect(x - 60 * k, y - 130 * k, 120 * k, 6 * k, 3 * k);
  for (const d of [-1, 1]) { R(C.plum, d > 0 ? 30 : -46, -104, 16, 12, 2); T(C.plum, d * 42, -114, d * 42, -82, d * 62, -98); T(C.honey, d * 44, -108, d * 44, -88, d * 57, -98); }
  R(C.plum, -20, -104, 40, 34, 5); R(0xfff5df, -16, -100, 32, 27, 3); T(C.plum, -28, -98, 28, -98, 0, -126); T(0xe98a9b, -19, -101, 19, -101, 0, -120); R(0x8a5c3a, -5, -88, 10, 15, 3);
}
export const TOWN_SIGN_SCALE = 0.9;
export class TownSign extends Phaser.GameObjects.Container {
  private note: Phaser.GameObjects.Text; private halo: Phaser.GameObjects.Image; private key = '';
  /** It stands at the edge of the upper land: above that land's clouds. */
  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y); scene.add.existing(this);
    const g = scene.add.graphics(), words = (at: number, s: string, size: number) => scene.add.text(0, at, s, { fontFamily: FONT.body, fontSize: `${size}px`, fontStyle: 'bold', color: CSS.plum, stroke: CSS.cream, strokeThickness: 6 }).setOrigin(0.5);
    drawTownSign(g, 0, 0, 1); this.halo = scene.add.image(0, -98, 'mh_soft_glow').setTint(0xffd257).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(330, 260).setAlpha(0); this.note = words(56, '', 22).setColor('#bc7b50');
    this.add([oval(scene, 0, -2, 90, 22, C.plumDeep, 0.2), this.halo, g, words(28, tr('Larger Town'), 24), this.note]);
    this.setScale(TOWN_SIGN_SCALE).setDepth(LAND_CLOUD_DEPTH + 40).setInteractive({ useHandCursor: true, hitArea: new Phaser.Geom.Rectangle(-90, -145, 180, 225), hitAreaCallback: Phaser.Geom.Rectangle.Contains });
  }
  refresh(ready: boolean, level: number, still: boolean): void {
    const key = `${ready}`; if (key === this.key) return; this.key = key; this.note.setText(ready ? tr('Ready to expand!') : tr`Town Lv ${level}`); this.scene.tweens.killTweensOf([this.halo, this.note]); this.halo.setAlpha(ready ? 0.55 : 0); this.note.setScale(1);
    if (ready && !still) { this.scene.tweens.add({ targets: this.halo, alpha: 0.2, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.InOut' }); this.scene.tweens.add({ targets: this.note, scale: 1.1, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.InOut' }); }
  }
}
