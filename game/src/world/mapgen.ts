import Phaser from 'phaser';
import { MAP } from '../data/venues.ts';
import type { BiomeDef } from '../data/biomes.ts';
import { footprint } from './nav.ts';
import { snowed, snowGround } from './winter.ts';

// Modular world builder: no giant textures. Ground is one GPU-repeated tile,
// softened by stamped painted patches and paths; scenery is individual props
// that the culler hides when off-screen.

export type WorldSize = { id: 'compact' | 'expanded' | 'massive'; name: string; w: number; h: number };
export const WORLD_SIZES: WorldSize[] = [
  { id: 'compact', name: 'Compact', w: 1440, h: 2560 },
  { id: 'expanded', name: 'Expanded', ...MAP },
  { id: 'massive', name: 'Massive', w: 4320, h: 7680 },
];

export type Obstacle = { x: number; y: number; rx: number; ry: number };
export type Placed = { obj: Phaser.GameObjects.Image | Phaser.GameObjects.TileSprite; x: number; y: number; r: number; detail: boolean };

/** Half the base width of pack art (256 px pictures), measured from the drawings. */
export const TRUNK = 75, PROP_BASE = 100;
/** Props that lie flat: Mochi may step on them. */
const FLAT = new Set(['mh_b2_prop_stepping_stones']);

const PROP_ORIGIN_Y = 232 / 256;

export function tileKeys(tiles: string) {
  return ['base', 'light', 'accent', 'path'].map(k => ({ key: `mh_tile_${tiles}_${k}`, url: `assets/mochi_expansion/biomes/${tiles}/tile_${k}.png` }));
}

/** Free ground textures of biomes that are not on screen (call before building a world). */
export function dropOtherGround(scene: Phaser.Scene, tiles: string, alsoKeep = tiles): void {
  const keep = [tiles, alsoKeep].flatMap(t => [`mh_tile_${t}_`, `mh_blob_${t}_`]);
  for (const k of scene.textures.getTextureKeys())
    if (/^mh_(tile|blob)_/.test(k) && !keep.some(p => k.startsWith(p))) scene.textures.remove(k);
}

/** Soft-edged painted blob made from a seamless swatch (built once per swatch). */
export function blobTexture(scene: Phaser.Scene, key: string, swatch: string, seed: number): string {
  if (scene.textures.exists(key)) return key;
  const S = 256;
  const img = scene.textures.get(swatch).getSourceImage() as HTMLImageElement;
  const paint = document.createElement('canvas'); paint.width = paint.height = S;
  const pc = paint.getContext('2d')!;
  pc.fillStyle = pc.createPattern(img, 'repeat')!; pc.fillRect(0, 0, S, S);
  const mask = document.createElement('canvas'); mask.width = mask.height = S;
  const mc = mask.getContext('2d')!;
  const rnd = Phaser.Math.RND; rnd.sow([String(seed)]);
  for (let i = 0; i < 7; i++) {
    const cx = S / 2 + rnd.between(-40, 40), cy = S / 2 + rnd.between(-40, 40), r = rnd.between(60, 105);
    const g = mc.createRadialGradient(cx, cy, r * 0.35, cx, cy, r);
    g.addColorStop(0, 'rgba(0,0,0,0.9)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    mc.globalCompositeOperation = 'lighter'; mc.fillStyle = g; mc.fillRect(0, 0, S, S);
  }
  pc.globalCompositeOperation = 'destination-in'; pc.drawImage(mask, 0, 0);
  scene.textures.addCanvas(key, paint);
  return key;
}

type Pt2 = { x: number; y: number };
export type BuiltWorld = { placed: Placed[]; obstacles: Obstacle[] };

export function buildWorld(
  scene: Phaser.Scene, biome: BiomeDef, size: WorldSize,
  anchors: { x: number; y: number }[], hub: { x: number; y: number },
  /** Points of the visitors' roads, and ground that stays free of paths (the concert area). */ roads: { x: number; y: number }[] = [], keep?: { x0: number; y0: number; x1: number; y1: number },
): BuiltWorld {
  const { w: W, h: H } = size;
  const rnd = new Phaser.Math.RandomDataGenerator([`${biome.id}:${size.id}`]);
  const placed: Placed[] = [], obstacles: Obstacle[] = [];
  const t = (k: string) => `mh_tile_${biome.tiles}_${k}`;

  const ground = scene.add.tileSprite(0, 0, W, H, t('base')).setOrigin(0).setDepth(-1e6);
  placed.push({ obj: ground, x: W / 2, y: H / 2, r: Math.max(W, H), detail: false });

  const stamp = (key: string, x: number, y: number, scale: number, depth: number, alpha = 1, detail = false) => {
    const img = scene.add.image(x, y, key).setScale(scale).setDepth(depth).setAlpha(alpha).setAngle(rnd.between(0, 359));
    placed.push({ obj: img, x, y, r: 128 * scale, detail });
  };

  // soft light / accent patches
  const blobs = [0, 1, 2].map(i => blobTexture(scene, `mh_blob_${biome.tiles}_light_${i}`, t('light'), i));
  const accents = [0, 1].map(i => blobTexture(scene, `mh_blob_${biome.tiles}_accent_${i}`, t('accent'), 10 + i));
  const paths = [0, 1, 2].map(i => blobTexture(scene, `mh_blob_${biome.tiles}_path_${i}`, t('path'), 20 + i));
  for (let i = 0; i < Math.round(W * H / 260000); i++)
    stamp(rnd.pick(rnd.frac() < 0.7 ? blobs : accents), rnd.between(0, W), rnd.between(0, H), rnd.realInRange(1.2, 2.6), -9e5, 0.75, true);

  snowGround(scene, W, H, new Phaser.Math.RandomDataGenerator([`${biome.id}:snow`]));

  // gentle winding paths: every place is joined to the nearest road or path, so they grow like those of a village
  const nodes = [hub, ...roads], over = (a: Pt2, b: Pt2) => { if (!keep) return false; for (let k = 0; k <= 20; k++) { const x = a.x + (b.x - a.x) * k / 20, y = a.y + (b.y - a.y) * k / 20; if (x > keep.x0 - 40 && x < keep.x1 + 40 && y > keep.y0 - 40 && y < keep.y1 + 40) return true; } return false; };
  for (const a of [...anchors].sort((p, q) => Phaser.Math.Distance.BetweenPoints(p, hub) - Phaser.Math.Distance.BetweenPoints(q, hub))) {
    const near = [...nodes].sort((p, q) => Phaser.Math.Distance.BetweenPoints(p, a) - Phaser.Math.Distance.BetweenPoints(q, a)), from = near.find(p => !over(p, a)) ?? near[0]; nodes.push(a);
    const d = Phaser.Math.Distance.BetweenPoints(from, a), n = Math.max(2, Math.round(d / 55)); if (d < 40) continue;
    const nx = -(a.y - from.y) / d, ny = (a.x - from.x) / d, phase = rnd.frac() * 6, amp = Math.min(60, d * 0.06);
    for (let i = 0; i <= n; i++) {
      const f = i / n, wob = Math.sin(f * Math.PI * 2 + phase) * amp * Math.sin(f * Math.PI);
      stamp(rnd.pick(paths), from.x + (a.x - from.x) * f + nx * wob, from.y + (a.y - from.y) * f + ny * wob, rnd.realInRange(0.5, 0.62), -8e5, 0.95);
    }
  }

  const prop = (key: string, x: number, y: number, scale: number, block: number, detail: boolean) => {
    const img = scene.add.image(x, y, snowed(scene, key)).setOrigin(0.5, PROP_ORIGIN_Y).setScale(scale).setDepth(y);
    if (rnd.frac() < 0.5) img.setFlipX(true);
    placed.push({ obj: img, x, y: y - 90 * scale, r: 160 * scale, detail });
    if (!FLAT.has(key)) obstacles.push(footprint(x, y, block * scale));
  };
  const clear = (x: number, y: number, r: number) => anchors.every(a => Phaser.Math.Distance.Between(a.x, a.y, x, y) > r)
    && Phaser.Math.Distance.Between(hub.x, hub.y, x, y) > r;

  // tree border, two staggered rows
  for (const inset of [30, 150]) {
    const step = inset === 30 ? 120 : 170;
    for (let x = 0; x <= W; x += step) {
      prop(rnd.pick(biome.theme.trees), x + rnd.between(-30, 30), inset + 120 + rnd.between(-20, 20), rnd.realInRange(0.7, 0.85), TRUNK, false);
      prop(rnd.pick(biome.theme.trees), x + rnd.between(-30, 30), H - inset + rnd.between(-20, 20), rnd.realInRange(0.7, 0.85), TRUNK, false);
    }
    for (let y = inset + 200; y <= H - inset; y += step) {
      prop(rnd.pick(biome.theme.trees), inset + rnd.between(-20, 20), y + rnd.between(-30, 30), rnd.realInRange(0.7, 0.85), TRUNK, false);
      prop(rnd.pick(biome.theme.trees), W - inset + rnd.between(-20, 20), y + rnd.between(-30, 30), rnd.realInRange(0.7, 0.85), TRUNK, false);
    }
  }
  // interior groves and flowers
  for (let i = 0; i < Math.round(W * H / 700000); i++) {
    const x = rnd.between(320, W - 320), y = rnd.between(420, H - 320);
    if (!clear(x, y, 260)) continue;
    for (let k = 0; k < rnd.between(2, 4); k++) prop(rnd.pick(biome.theme.trees), x + rnd.between(-90, 90), y + rnd.between(-50, 50), rnd.realInRange(0.65, 0.8), TRUNK, false);
  }
  for (let i = 0; i < Math.round(W * H / 45000); i++) {
    const x = rnd.between(200, W - 200), y = rnd.between(320, H - 200);
    if (!clear(x, y, 150)) continue;
    prop(rnd.pick(rnd.frac() < 0.12 ? biome.theme.logs : biome.theme.plants), x, y, rnd.realInRange(0.32, 0.45), PROP_BASE, true);
  }
  return { placed, obstacles };
}

/** Culler: hides props outside the camera view (+margin); drops detail when zoomed far out. */
export class Culler {
  private all: Placed[] = [];
  add(p: Placed): void { this.all.push(p); }
  remove(obj: Placed['obj']): void { this.all = this.all.filter(p => p.obj !== obj); }
  update(cam: Phaser.Cameras.Scene2D.Camera, lowDetail: boolean): { visible: number; total: number } {
    const v = cam.worldView, m = 260;
    let visible = 0;
    for (const p of this.all) {
      const on = p.x + p.r > v.x - m && p.x - p.r < v.right + m && p.y + p.r > v.y - m && p.y - p.r < v.bottom + m && !(lowDetail && p.detail);
      if (p.obj.visible !== on) p.obj.setVisible(on);
      if (on) visible++;
    }
    return { visible, total: this.all.length };
  }
}
