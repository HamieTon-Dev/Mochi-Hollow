// One Mochi in a grid to choose from: its picture, name, a small line, and a tick. Used for who comes along on an adventure and who moves to the village.
import Phaser from 'phaser';
import { petFitScale, petOriginY, petReady, portraitKey } from '../core/pixelMochi.ts';
import { speciesFor } from '../data/roster.ts';
import type { Mochi } from '../game/economy.ts';
import { fitText } from './fit.ts';
import { C, CSS } from './theme.ts';

export const CELL = { w: 136, h: 138, dx: 142, dy: 146, cols: 4, rows: 3 };
type Txt = (x: number, y: number, s: string, size: number, color?: string) => Phaser.GameObjects.Text;
/** Where cell i of a page stands, around the middle of the grid; a short last row is centred. */
export const cellAt = (i: number, n: number): { x: number; y: number } => { const { cols, dx, dy } = CELL, row = Math.floor(i / cols), inRow = Math.min(cols, n - row * cols); return { x: (i % cols - (inRow - 1) / 2) * dx, y: row * dy }; };
/** `tap` answers whether the Mochi is chosen now. */
export function mochiCell(scene: Phaser.Scene, txt: Txt, x: number, y: number, m: Mochi, line: string, on: boolean, tap: () => boolean): Phaser.GameObjects.GameObject[] {
  const g = scene.add.graphics({ x, y }), { w, h } = CELL, art = speciesFor(m.biome, m.tier, m.index).art;
  const draw = (chosen: boolean) => {
    g.clear().fillStyle(chosen ? C.mint : 0xffffff, chosen ? 0.75 : 0.7).fillRoundedRect(-w / 2, -h / 2, w, h, 22).lineStyle(chosen ? 5 : 3, chosen ? C.plum : C.honey, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, 22);
    g.fillStyle(chosen ? C.leaf : 0xffffff, 1).fillCircle(w / 2 - 22, -h / 2 + 22, 13).lineStyle(3, C.plum, 1).strokeCircle(w / 2 - 22, -h / 2 + 22, 13);
    if (chosen) g.lineStyle(4, C.plum, 1).beginPath().moveTo(w / 2 - 28, -h / 2 + 22).lineTo(w / 2 - 23, -h / 2 + 28).lineTo(w / 2 - 15, -h / 2 + 16).strokePath();
  };
  draw(on);
  const zone = scene.add.zone(x, y, w, h).setInteractive({ useHandCursor: true }).on('pointerup', () => draw(tap()));
  return [g, ...(petReady(scene, art) ? [scene.add.sprite(x - 6, y + 20, portraitKey(art)).setOrigin(0.5, petOriginY(art)).setScale(petFitScale(art, 68, 1.3))] : []),
    fitText(txt(x, y + 32, m.name, 19).setOrigin(0.5), { w: w - 14, h: 24 }), fitText(txt(x, y + 55, line, 17, CSS.shadow).setOrigin(0.5), { w: w - 14, h: 19 }), zone];
}
