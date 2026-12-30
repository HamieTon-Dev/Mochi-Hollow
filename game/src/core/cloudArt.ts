// The painted cloud used by biome travel (pale) and by locked land (dark).
import type Phaser from 'phaser';
import { C } from '../ui/theme.ts';

export const CLOUD_W = 512, CLOUD_H = 360, CLOUD_SHAPES = 2;
export type Tone = { hi: string; mid: string; low: string };

// lumps as [x, y, radius]; together they leave a solid middle of at least 300x200
const SHAPES: [number, number, number][][] = [
  [[96, 206, 68], [168, 138, 80], [270, 112, 92], [364, 146, 78], [424, 210, 66], [336, 248, 80], [244, 262, 80], [156, 248, 76], [256, 190, 110]],
  [[88, 220, 62], [146, 158, 74], [226, 116, 86], [324, 122, 86], [402, 176, 76], [434, 228, 56], [350, 254, 76], [256, 260, 84], [164, 252, 74], [262, 186, 112]],
];
const plum = (a: number) => `rgba(${C.plum >> 16},${(C.plum >> 8) & 255},${C.plum & 255},${a})`;

/** Paint one cloud texture, once; it stays in the game's texture cache. */
export function paintCloud(textures: Phaser.Textures.TextureManager, key: string, shape: number, tone: Tone): void {
  if (textures.exists(key)) return;
  const lumps = SHAPES[shape];
  const tex = textures.createCanvas(key, CLOUD_W, CLOUD_H)!, c = tex.context;
  const silhouette = (grow: number) => {
    c.beginPath();
    for (const [x, y, rad] of lumps) { c.moveTo(x + rad + grow, y); c.arc(x, y, rad + grow, 0, Math.PI * 2); }
    c.fill();
  };
  // soft plum halo and outline
  c.save(); c.shadowColor = plum(0.4); c.shadowBlur = 16; c.shadowOffsetY = 4; c.fillStyle = plum(0.5); silhouette(1); c.restore();
  c.fillStyle = tone.low; silhouette(-1);
  // painted lumps, back to front: light from the upper left, shade low on each
  c.globalCompositeOperation = 'source-atop';
  for (const [x, y, rad] of lumps) {
    const g = c.createRadialGradient(x - rad * 0.3, y - rad * 0.42, rad * 0.1, x, y, rad);
    g.addColorStop(0, tone.hi); g.addColorStop(0.55, tone.mid); g.addColorStop(0.9, tone.mid); g.addColorStop(1, tone.low);
    c.globalAlpha = 0.92; c.fillStyle = g;
    c.beginPath(); c.arc(x, y, rad - 2, 0, Math.PI * 2); c.fill();
  }
  c.globalAlpha = 1;
  // melt the middle together so it reads as one body, then shade the belly
  const mid = c.createRadialGradient(CLOUD_W / 2, 186, 20, CLOUD_W / 2, 186, 185);
  mid.addColorStop(0, tone.hi); mid.addColorStop(0.55, tone.hi); mid.addColorStop(1, `${tone.hi}00`);
  c.fillStyle = mid; c.fillRect(0, 0, CLOUD_W, CLOUD_H);
  const belly = c.createLinearGradient(0, 210, 0, 345);
  belly.addColorStop(0, plum(0)); belly.addColorStop(1, plum(0.24));
  c.fillStyle = belly; c.fillRect(0, 0, CLOUD_W, CLOUD_H);
  c.globalCompositeOperation = 'source-over';
  tex.refresh();
}
