import { tr } from '../core/i18n.ts';
import { loadSettings, view } from '../core/settings.ts';
import Phaser from 'phaser';
import { fitText, setFitted } from './fit.ts';
import { deep, jelly, LOOK, mix, type Corners, type JellyLook } from './jelly.ts';

export const DESIGN_W = 720;
export const DESIGN_H = 1280;

export const C = {
  plum: 0x534456, plumDeep: 0x3e3242, cream: 0xfff5df, creamDim: 0xf0dfbf,
  leaf: 0xb9e1ae, leafHover: 0xd1edbd, leafDown: 0x93c68b, honey: 0xe4b657,
  night: 0x111822, mint: 0x9be7c2, gold: 0xf4cc82,
} as const;
export const CSS = {
  plum: '#534456', cream: '#fff5df', night: '#111822', mint: '#9be7c2', gold: '#f4cc82',
  mochi: '#68965f', hollow: '#bc7b50', shadow: '#70516b', mist: '#91b7ad', paper: '#eaf8f2',
  /** Not enough: a strong red that cannot be taken for the green. */ short: '#c4122f',
} as const;
/** Colours a player can pick for the interface: the plain buttons, the bars, the rims of the windows (owner, 2026-12-22: every jelly colour can be chosen).
 *  A saved game keeps the place of its colour in this list: only ever add at the end. */
export const TINTS = [
  { name: tr('Cream'), fill: 0xfff5df, hover: 0xffffff, down: 0xf0dfbf }, { name: tr('Peach'), fill: 0xfbdcc6, hover: 0xfde8d9, down: 0xeec5a9 },
  { name: tr('Blush'), fill: 0xf8d5da, hover: 0xfce5e8, down: 0xe9bcc3 }, { name: tr('Lilac'), fill: 0xe3d7f1, hover: 0xeee6f8, down: 0xcdbde1 },
  { name: tr('Sky'), fill: 0xcfe3f3, hover: 0xe0eef8, down: 0xb4cee3 }, { name: tr('Butter'), fill: 0xf8e9b4, hover: 0xfcf2cd, down: 0xe8d595 },
  { name: tr('Strawberry'), fill: 0xfcc4d4, hover: 0xfdd9e3, down: 0xf3a9bf }, { name: tr('Matcha'), fill: 0xcbeab5, hover: 0xdcf2cb, down: 0xb0d994 },
] as const;
export const tint = () => TINTS[view.tint] ?? TINTS[0];
/** The Buy, Build and Cook buttons: green. While the player's own colour is the green one they are honey gold, so the two always stay apart. */
export const go = (): { fill: number; hover: number; down: number } => tint().fill === 0xcbeab5 ? { fill: 0xf7d47c, hover: 0xfbe2a2, down: 0xe6bb58 } : { fill: C.leaf, hover: C.leafHover, down: C.leafDown };
/** The colour of the windows: cream with a little of the player's colour in it, so words in every colour stay easy to read. */
export const paper = (): number => mix(C.cream, tint().fill, 0.22);
/** A window, a sheet or a page of the interface as a piece of jelly in the player's colour. x, y = its top left corner. */
export function panel(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, r: number | Corners = 40, look: JellyLook = {}): void {
  jelly(g, x, y, w, h, r, paper(), { ...LOOK.window, edge: deepTint(), ...look });
}
/** The deep shade of the player's colour: the rim of the windows. */
export const deepTint = (): number => deep(tint().fill);
/** A shade deeper than the windows: what lies inside one. */
export const paperDim = (): number => mix(paper(), tint().down, 0.45);
/** A row, a slot or a card lying inside a window. No colour given: a shade deeper than the window. */
export function card(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, r: number | Corners = 18, col: number = paperDim(), look: JellyLook = {}): void {
  jelly(g, x, y, w, h, r, col, { ...LOOK.card, ...look });
}
/** A small tag, a counter or a price plate, round at both ends. No colour given: the player's colour. */
export function chip(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, col: number = tint().fill, look: JellyLook = {}): void {
  jelly(g, x, y, w, h, h / 2, col, { ...LOOK.chip, ...look });
}
/** The first screens, before the meadow: pastel sky blue (owner's choice, 2026-12-20). Also in index.html, styles.xml and capacitor.config.json. */
export const SPLASH_BLUE = { top: '#cfeafb', bottom: '#a9d8f2', flat: '#bfe2f7' } as const;

export const FONT = {
  display: "'Fraunces', 'MochiIcons', Georgia, serif",
  body: "'Nunito', 'MochiIcons', 'Trebuchet MS', sans-serif",
  mono: "'DM Mono', Consolas, monospace",
} as const;

/** Top-left of the 720x1280 design frame inside an expanded (taller/wider) game. */
export function safeOrigin(scene: Phaser.Scene): { x: number; y: number } {
  return { x: Math.round((scene.scale.width - DESIGN_W) / 2), y: Math.round((scene.scale.height - DESIGN_H) / 2) };
}

export type Button = Phaser.GameObjects.Container & { setEnabled(on: boolean, /** Off because the player cannot pay yet: red and readable instead of faded. */ short?: boolean): void; setLabel(s: string): void };

/** A jelly button: the player's colour, or the green of the Buy buttons (primary). Pressed, it squashes like jelly and springs back. */
export function makeButton(
  scene: Phaser.Scene, x: number, y: number, w: number, h: number, label: string,
  onTap: () => void, primary = true, fontSize = primary ? 38 : 28,
): Button {
  const c = scene.add.container(x, y) as Button;
  const g = scene.add.graphics();
  const look = primary ? go() : tint();
  let fill: number = look.fill;
  const full = fill, hover = look.hover, down = look.down;
  const r = h / 2;
  const draw = (col: number) => { g.clear(); jelly(g, -w / 2, -h / 2, w, h, r, col, LOOK.button); };
  draw(fill);
  const t = scene.add.text(0, -2, label, {
    fontFamily: FONT.body, fontSize: `${fontSize * view.text}px`, color: CSS.plum, fontStyle: 'bold',
  }).setOrigin(0.5);
  const hit = scene.add.zone(0, 0, w, h + 8).setInteractive({ useHandCursor: true });
  // labels always fit inside the button (wrap to 2 lines, then shrink)
  const box = { w: w - Math.min(36, h * 0.5), h: h - 14, wrap: true, min: 12 };
  t.setAlign('center'); fitText(t, box);
  c.setLabel = (s: string) => setFitted(t, s, box);
  c.add([g, t, hit]);
  let enabled = true;
  hit.on('pointerover', () => enabled && draw(hover));
  hit.on('pointerout', () => { draw(fill); scene.tweens.killTweensOf(c); c.setScale(1); });
  hit.on('pointerdown', () => { if (!enabled) return; draw(down); scene.tweens.killTweensOf(c); c.setScale(1.03, 0.92); });   // pressed in: wider and flatter, as jelly gives way
  hit.on('pointerup', () => {
    if (!enabled) return;
    draw(fill); c.setScale(1);
    if (!loadSettings().reduceMotion) scene.tweens.add({ targets: c, scaleX: { from: 0.97, to: 1 }, scaleY: { from: 1.07, to: 1 }, duration: 240, ease: 'Back.Out' });   // one soft spring back, no shaking
    onTap();
  });
  c.setEnabled = (on, short = false) => {
    enabled = on; const red = !on && short; c.setAlpha(on || red ? 1 : 0.5);
    fill = red ? 0xffe3df : full; draw(fill); t.setColor(red ? CSS.short : CSS.plum);
  };
  c.setSize(w, h);
  return c;
}
