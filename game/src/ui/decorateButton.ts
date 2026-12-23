// The Decorate button of the bottom bar has a look of its own (owner, 2026-12-22): the Decorator's pastel colors, and his paintbrush leaning on it.
import Phaser from 'phaser';
import { C, type Button } from './theme.ts';

/** His colors, from the left: rose, peach, butter, mint, sky, lilac. */
const PASTEL = [0xffcfe0, 0xffdfc6, 0xfff2bd, 0xd0f1d8, 0xcde6fb, 0xe2d7fb] as const;
/** Lays the colors over a plain button made by makeButton (width w, height h), under its label, and adds the brush at its upper left corner. */
export function dressDecorate(scene: Phaser.Scene, b: Button, w: number, h: number): void {
  const r = h / 2, g = scene.add.graphics(), mid = Math.max(0, w - 2 * r), part = mid / (PASTEL.length - 2);
  g.fillStyle(PASTEL[0], 1).fillRoundedRect(-w / 2, -h / 2, r + 1, h, { tl: r, bl: r, tr: 0, br: 0 });
  for (let i = 1; i < PASTEL.length - 1; i++) g.fillStyle(PASTEL[i], 1).fillRect(-w / 2 + r + (i - 1) * part - 0.5, -h / 2, part + 1, h);
  g.fillStyle(PASTEL[PASTEL.length - 1], 1).fillRoundedRect(w / 2 - r - 1, -h / 2, r + 1, h, { tl: 0, bl: 0, tr: r, br: r });
  g.fillStyle(0xffffff, 0.4).fillRoundedRect(-w / 2 + 14, -h / 2 + 7, w - 28, h * 0.32, h * 0.16);   // the same gloss as the other buttons
  g.lineStyle(4, C.plum, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, r);
  b.addAt(g, 1);
  // the paintbrush: handle, metal ring, bristles with a dab of paint
  const brush = scene.add.graphics({ x: -w / 2 + 15, y: -h / 2 + 5 }).setAngle(-38);
  brush.fillStyle(C.plum, 1).fillRoundedRect(-4.5, -4, 9, 34, 4).fillStyle(0x9a6a45, 1).fillRoundedRect(-2.5, 4, 5, 24, 2.5);
  brush.fillStyle(0xcfd4dc, 1).fillRect(-3, -1, 6, 6).fillStyle(C.plum, 1).fillEllipse(0, -8, 11, 17).fillStyle(0xff7fa8, 1).fillEllipse(0, -8, 7, 13).fillStyle(0xffffff, 0.7).fillEllipse(-1.2, -10, 2, 5);
  b.add(brush);
}
