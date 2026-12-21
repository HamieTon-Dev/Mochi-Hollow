// The card display, near by: three slots. Tapping one opens the card book to choose what stands there.
import Phaser from 'phaser';
import { cardOf } from '../data/cards.ts';
import type { Shelf } from '../game/displays.ts';
import { loadSettings } from '../core/settings.ts';
import { CARD_H, CARD_W, drawCard } from './cardArt.ts';
import { fitText, markFrame } from './fit.ts';
import { drawStand } from './displayStand.ts';
import { C, CSS, FONT, makeButton } from './theme.ts';

export const SHOW_W = 680, SHOW_H = 560;
type Host = { txt(x: number, y: number, s: string, size: number, color?: string, font?: string): Phaser.GameObjects.Text; tap(): void; close(): void; pick(slot: number): void; down(slot: number): void };
const W = 178, H = W * CARD_H / CARD_W, STEP = 206;
export function fillDisplay(scene: Phaser.Scene, p: Phaser.GameObjects.Container, biome: string, shelf: Shelf, name: string, host: Host): void {
  const top = -SHOW_H / 2, y = top + 252;
  p.add(fitText(host.txt(0, top + 50, name, 38, CSS.hollow, FONT.display).setOrigin(0.5), { w: 480, h: 56 }));
  p.add(makeButton(scene, SHOW_W / 2 - 50, top + 48, 60, 56, '✕', () => { host.tap(); host.close(); }, false, 26));
  const g = scene.add.graphics(); drawStand(g, biome, -SHOW_W / 2 + 22, y - H / 2 - 18, SHOW_W - 44, H + 36, 20); p.add(g); markFrame(g, -SHOW_W / 2 + 22, y - H / 2 - 18, SHOW_W - 44, H + 36, 14);
  shelf.forEach((id, i) => {
    const x = (i - (shelf.length - 1) / 2) * STEP, card = id ? cardOf(id) : undefined;
    if (card) p.add(drawCard(scene, card, W, true, !loadSettings().reduceMotion).setPosition(x, y));
    else { const e = scene.add.graphics().fillStyle(C.cream, 0.22).fillRoundedRect(x - W / 2, y - H / 2, W, H, 12).lineStyle(4, C.cream, 0.9).strokeRoundedRect(x - W / 2, y - H / 2, W, H, 12); p.add([e, host.txt(x, y - 14, '+', 64, CSS.cream, FONT.display).setOrigin(0.5), fitText(host.txt(x, y + 44, 'Choose a card', 20, CSS.cream).setOrigin(0.5), { w: W - 20, h: 30 })]); }
    const z = scene.add.zone(x, y, W, H).setInteractive({ useHandCursor: true }); z.on('pointerup', () => { host.tap(); host.pick(i); }); p.add(z);
    if (card) p.add(makeButton(scene, x, y + H / 2 + 58, 160, 54, 'Take down', () => { host.tap(); host.down(i); }, false, 21));
  });
  p.add(fitText(host.txt(0, SHOW_H / 2 - 38, 'Tap a slot to choose a card from your book. Your cards stay yours.', 20, CSS.shadow).setOrigin(0.5), { w: SHOW_W - 70, h: 32 }));
}
