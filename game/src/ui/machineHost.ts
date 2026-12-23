// What a machine window needs from the screen it opens in.
import type Phaser from 'phaser';
import { panel } from './theme.ts';
import { markFrame } from './fit.ts';
export interface MachineHost {
  txt(x: number, y: number, s: string, size?: number, color?: string, font?: string): Phaser.GameObjects.Text;
  tap(): void; chime(key: string): void; close(): void; toHatchery(): void; reduce: boolean; audit(where: string): void;
}
/** A machine stands free in the arcade room, without a window around it (owner, 2026-12-23): only its words lie on small plates, so they stay readable. x, y: the middle. */
export function plate(scene: Phaser.Scene, x: number, y: number, w: number, h: number): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics(); panel(g, x - w / 2, y - h / 2, w, h, Math.min(h / 2, 26), { drop: 4, rim: 3.5 }); markFrame(g, x - w / 2, y - h / 2, w, h, 3); return g;
}
