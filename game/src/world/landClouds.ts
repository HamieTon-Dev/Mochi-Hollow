// Dark clouds that hide land the player has not bought yet. They drift gently and part when it is unlocked.
import Phaser from 'phaser';
import { CLOUD_H, CLOUD_SHAPES, CLOUD_W, paintCloud, type Tone } from '../core/cloudArt.ts';

export type Rect = { x0: number; y0: number; x1: number; y1: number };
const TONES: Tone[] = [
  { hi: '#6c6385', mid: '#504869', low: '#352e4a' },
  { hi: '#7d7496', mid: '#5e5577', low: '#403857' },
];
const BACKING = 0x453d5c, SCALE = 1.4, PART_MS = 1600;
const BODY_W = 230 * SCALE, BODY_H = 150 * SCALE;   // half the painted part of one cloud
const OVER = 35, OVER_EDGE = 170;                   // how far clouds reach past the land; further where nothing open is hidden
export const LAND_CLOUD_DEPTH = 1e6;
/** Lowest point of the clouds below open-side land edges, drifting included. */
export const CLOUD_REACH = OVER + 10;

type Puff = { img: Phaser.GameObjects.Image; x: number; y: number; phase: number; dx: number; dy: number };

export class LandClouds {
  private puffs: Puff[] = [];
  private backing: Phaser.GameObjects.Graphics;
  private parting = -1;
  private still: boolean;

  constructor(scene: Phaser.Scene, r: Rect, world: { w: number; h: number }, neighbours: Rect[], still: boolean) {
    this.still = still;
    const rnd = new Phaser.Math.RandomDataGenerator([`land-${r.x0}-${r.y0}`]);
    const key = (t: number, s: number) => `cloud_land_${t}_${s}`;
    TONES.forEach((tone, t) => { for (let s = 0; s < CLOUD_SHAPES; s++) paintCloud(scene.textures, key(t, s), s, tone); });
    // clouds reach further where they cannot hide open land: the map's edge and the next locked land
    const overX = neighbours.filter(n => n.y0 < r.y1 && n.y1 > r.y0), overY = neighbours.filter(n => n.x0 < r.x1 && n.x1 > r.x0);
    const near = (a: number, b: number) => Math.abs(a - b) < 2;
    const left = r.x0 <= 0 || overX.some(n => near(n.x1, r.x0)) ? OVER_EDGE : OVER, right = r.x1 >= world.w || overX.some(n => near(n.x0, r.x1)) ? OVER_EDGE : OVER;
    const top = r.y0 <= 0 || overY.some(n => near(n.y1, r.y0)) ? OVER_EDGE : OVER, bottom = r.y1 >= world.h || overY.some(n => near(n.y0, r.y1)) ? OVER_EDGE : OVER;
    // solid middle, so nothing shows through between clouds
    this.backing = scene.add.graphics().setDepth(LAND_CLOUD_DEPTH);
    this.backing.fillStyle(BACKING, 1).fillRoundedRect(r.x0 + 50, r.y0 + 50, r.x1 - r.x0 - 100, r.y1 - r.y0 - 100, 110);
    const ax = r.x0 - left + BODY_W, bx = r.x1 + right - BODY_W, ay = r.y0 - top + BODY_H, by = r.y1 + bottom - BODY_H;
    const cols = Math.max(2, Math.ceil((bx - ax) / 300) + 1), rows = Math.max(2, Math.ceil((by - ay) / 190) + 1);
    const cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const x = ax + (bx - ax) * i / (cols - 1) + rnd.between(-14, 14), y = ay + (by - ay) * j / (rows - 1) + rnd.between(-10, 10);
      const img = scene.add.image(x, y, key((i + j) % TONES.length, rnd.between(0, CLOUD_SHAPES - 1)))
        .setScale(SCALE).setFlipX(rnd.frac() < 0.5).setDepth(LAND_CLOUD_DEPTH + 1 + j + rnd.frac() * 0.5);
      const side = x === cx ? 1 : Math.sign(x - cx);
      this.puffs.push({ img, x, y, phase: rnd.frac() * Math.PI * 2, dx: side * (500 + rnd.between(0, 250)), dy: (y - cy) * 0.35 - 120 });
    }
  }

  /** Drift apart and fade; update() returns false once they are gone. */
  part(): void { if (this.parting < 0) this.parting = 0; }

  update(time: number, delta: number, view: Phaser.Geom.Rectangle): boolean {
    if (this.parting >= 0) this.parting = Math.min(1, this.parting + Math.min(delta, 50) / PART_MS);
    if (this.parting >= 1) { this.destroy(); return false; }
    const k = Math.max(0, this.parting), go = this.still ? 0 : Phaser.Math.Easing.Quadratic.In(k), t = this.still ? 0 : time / 1000;
    this.backing.setAlpha(1 - Math.min(1, k * 2));
    const hw = CLOUD_W / 2 * SCALE, hh = CLOUD_H / 2 * SCALE;
    for (const p of this.puffs) {
      const x = p.x + Math.sin(t * 0.45 + p.phase) * 12 + p.dx * go, y = p.y + Math.sin(t * 0.6 + p.phase * 2) * 7 + p.dy * go;
      p.img.setPosition(x, y).setAlpha(1 - k * k).setVisible(x + hw > view.x && x - hw < view.right && y + hh > view.y && y - hh < view.bottom);
    }
    return true;
  }

  destroy(): void { this.backing.destroy(); for (const p of this.puffs) p.img.destroy(); this.puffs = []; }
}
