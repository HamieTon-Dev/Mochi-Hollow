// The look of a first-time card (data/tips.ts): a title, one short page at a time, a count, "Next" or "Got it!", and a way to have no more of them.
import type Phaser from 'phaser';
import { TIPS, type TipId } from '../data/tips.ts';
import { fitText } from './fit.ts';
import { C, CSS, FONT, makeButton } from './theme.ts';

export const TIP_W = 600, TIP_H = 664;
export type TipHost = { txt(x: number, y: number, s: string, size: number, color?: string, font?: string): Phaser.GameObjects.Text; tap(): void; /** The last page was read. */ done(): void; /** No more cards, ever. */ skipAll(): void };
export function fillTip(scene: Phaser.Scene, panel: Phaser.GameObjects.Container, id: TipId, host: TipHost, page = 0, box?: Phaser.GameObjects.Container): void {
  box?.destroy();
  const d = TIPS[id], n = d.pages.length, last = page >= n - 1, top = -TIP_H / 2, inner = scene.add.container(0, 0); panel.add(inner);
  const paper = scene.add.graphics(); paper.fillStyle(0xffffff, 0.75).fillRoundedRect(-262, top + 126, 524, 320, 26).lineStyle(3, C.honey, 1).strokeRoundedRect(-262, top + 126, 524, 320, 26);
  inner.add([paper, fitText(host.txt(0, top + 68, d.title, 38, CSS.hollow, FONT.display).setOrigin(0.5), { w: 540, h: 70 }),
    fitText(host.txt(0, top + 286, d.pages[page], 28).setOrigin(0.5), { w: 480, h: 292, wrap: true })]);
  if (n > 1) { const dots = scene.add.graphics(); for (let i = 0; i < n; i++) dots.fillStyle(C.plum, i === page ? 1 : 0.22).fillCircle((i - (n - 1) / 2) * 32, top + 476, 8); inner.add(dots); }
  inner.add(makeButton(scene, 0, top + 534, 320, 82, last ? 'Got it!' : 'Next', () => { host.tap(); if (last) host.done(); else fillTip(scene, panel, id, host, page + 1, inner); }, true, 32));
  inner.add(makeButton(scene, 0, top + 614, 250, 44, 'No more tips', () => { host.tap(); host.skipAll(); }, false, 18));
}
