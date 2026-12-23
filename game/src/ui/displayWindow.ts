// The card display, near by: the storybook with its eight frames. Tapping an empty frame opens the card book to choose what stands there; tapping a card offers to change it or take it down.
import { tr } from '../core/i18n.ts';
import Phaser from 'phaser';
import { cardOf } from '../data/cards.ts';
import { RARITIES } from '../data/rarity.ts';
import type { Shelf } from '../game/displays.ts';
import { loadSettings } from '../core/settings.ts';
import { CARD_H, CARD_W, drawCard } from './cardArt.ts';
import { fitText, setFitted } from './fit.ts';
import { BOOK, bookSprite, slotAt } from './displayStand.ts';
import { C, CSS, FONT, makeButton } from './theme.ts';

/** The part of the storybook picture that must be seen: its pages from left to right, and from its top down to where the pages end. */
const PAGES = { w: 184, bottom: 158 };
type Host = { txt(x: number, y: number, s: string, size: number, color?: string, font?: string): Phaser.GameObjects.Text; tap(): void; close(): void; pick(slot: number): void; down(slot: number): void };
/** Fills a window of `w` x `h` that covers the screen (owner, 2026-12-21: "trading card display can fill screen as much as possible to
 * show the cards", "Its full like the MOCHI PUSH game"). The storybook is made as large as the screen allows: upright its pages span the
 * whole width and the stand shows below; sideways the pages fill the height at the left and the words stand beside them. What of the
 * picture reaches beyond the window is cut off. */
export function fillDisplay(scene: Phaser.Scene, p: Phaser.GameObjects.Container, shelf: Shelf, name: string, host: Host, w: number, h: number): void {
  const top = -h / 2, still = loadSettings().reduceMotion, wide = w / h > 1.25, inner = w - 14;
  const K = wide ? Math.min((h - 112) / (PAGES.bottom - BOOK.top), w * 0.64 / PAGES.w) : Math.min(inner / PAGES.w, (h - 300) / (BOOK.feet - BOOK.top));
  const bw = Math.min(inner, PAGES.w * K + (wide ? 0 : 1e9)), bx = wide ? -w / 2 + 7 + bw / 2 : 0, feet = top + 92 + (BOOK.feet - BOOK.top) * K;
  p.add(fitText(host.txt(0, top + 48, name, 38, CSS.hollow, FONT.display).setOrigin(0.5), { w: w - 230, h: 56 }));
  p.add(makeButton(scene, w / 2 - 50, top + 48, 60, 56, '✕', () => { host.tap(); host.close(); }, false, 26));
  const book = bookSprite(scene, K, still).setPosition(bx, feet), rows = wide ? PAGES.bottom + 2 : BOOK.size;
  book.setCrop(BOOK.size / 2 - bw / 2 / K, 0, bw / K, rows); p.add(book);
  // where the words and the two buttons stand: under the book, or beside it
  const cw = wide ? w - bw - 44 : w - 60, cx = wide ? bx + bw / 2 + 22 + cw / 2 : 0, below = wide ? top + 92 + (PAGES.bottom - BOOK.top) * K : feet, mid = wide ? (top + 92 + below) / 2 : 0;
  const sayY = wide ? mid - 70 : feet + 44, two = cw >= 580, ring = scene.add.graphics(), say = fitText(host.txt(cx, sayY, '', 24).setOrigin(0.5), { w: cw, h: 34 }), row = scene.add.container(cx, sayY + 70); let sel = -1;
  const draw = () => {
    row.removeAll(true); ring.clear(); const card = sel >= 0 ? cardOf(shelf[sel] ?? '') : undefined;
    if (!card) { setFitted(say, shelf.some(Boolean) ? tr('Tap a card to change it, or an empty frame to add one.') : tr('Tap a frame to choose a card from your book.'), { w: cw, h: 34 }); return; }
    const at = slotAt(sel, K); ring.lineStyle(6, C.honey, 1).strokeRoundedRect(bx + at.x - at.w / 2 - 5, feet + at.y - at.h / 2 - 5, at.w + 10, at.h + 10, 10);
    setFitted(say, `${card.name} · ${RARITIES[card.tier].name}`, { w: cw, h: 34 });
    const i = sel, bwid = Math.min(270, two ? 270 : cw - 10);
    row.add([makeButton(scene, two ? -150 : 0, 0, bwid, 62, tr('Change card'), () => { host.tap(); host.pick(i); }, true, 24), makeButton(scene, two ? 150 : 0, two ? 0 : 76, bwid, 62, tr('Take down'), () => { host.tap(); host.down(i); }, false, 24)]);
  };
  shelf.forEach((id, i) => {
    const at = slotAt(i, K), card = id ? cardOf(id) : undefined, cwid = Math.min(at.w - 4, (at.h - 4) * CARD_W / CARD_H);
    if (card) p.add(drawCard(scene, card, cwid, true, !still).setPosition(bx + at.x, feet + at.y));
    else p.add(host.txt(bx + at.x, feet + at.y - 3, '+', Math.round(15 * K), '#c9a46a', FONT.display).setOrigin(0.5));
    const z = scene.add.zone(bx + at.x, feet + at.y, at.w + 10, at.h + 10).setInteractive({ useHandCursor: true }); z.on('pointerup', () => { host.tap(); if (card) { sel = sel === i ? -1 : i; draw(); } else host.pick(i); }); p.add(z);
  });
  p.add([ring, say, row, fitText(host.txt(cx, wide ? sayY + 230 : h / 2 - 36, tr('Your cards stay in your book. They only show here.'), 19, CSS.shadow).setOrigin(0.5), { w: cw, h: 30 })]); draw();
}
