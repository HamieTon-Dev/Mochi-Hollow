// The soft shadow and the coloured ring under every Mochi, as pictures from one sheet.
// Drawn as shapes they made the engine stop and start its drawing three times for each Mochi: slow on weak devices (measured 2026-12-28).
import Phaser from 'phaser';

const KEY = 'mh_ovals', W = 256, H = 72, GAP = 4;
/** The ring is made for the size a Mochi has in a town (scale 0.72): 50.4 x 14.4 with a line of 3, three times as fine as it is shown. */
const RING = { at: 0.72, fine: 3, w: 70 * 0.72, h: 20 * 0.72, line: 3 };
function sheet(scene: Phaser.Scene): string {
  if (scene.textures.exists(KEY)) return KEY;
  const t = scene.textures.createCanvas(KEY, W, H * 2 + GAP)!, c = t.getContext(); c.fillStyle = c.strokeStyle = '#fff';
  c.beginPath(); c.ellipse(W / 2, H / 2, W / 2 - 2, H / 2 - 2, 0, 0, Math.PI * 2); c.fill();
  c.lineWidth = RING.line * RING.fine; c.beginPath(); c.ellipse(W / 2, H + GAP + H / 2, RING.w * RING.fine / 2, RING.h * RING.fine / 2, 0, 0, Math.PI * 2); c.stroke();
  t.add('full', 0, 0, 0, W, H); t.add('ring', 0, 0, H + GAP, W, H); t.refresh(); return KEY;
}
/** A filled oval of this size, like scene.add.ellipse. */
export function oval(scene: Phaser.Scene, x: number, y: number, w: number, h: number, color: number, alpha: number): Phaser.GameObjects.Image {
  return scene.add.image(x, y, sheet(scene), 'full').setScale(w / (W - 4), h / (H - 4)).setTint(color).setAlpha(alpha);
}
export function ovalRing(scene: Phaser.Scene, x: number, y: number, scale: number, color: number, alpha: number): Phaser.GameObjects.Image {
  return scene.add.image(x, y, sheet(scene), 'ring').setScale(scale / RING.at / RING.fine).setTint(color).setAlpha(alpha);
}
