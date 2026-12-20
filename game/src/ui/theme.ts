import { view } from '../core/settings.ts';
import Phaser from 'phaser';
import { fitText, setFitted } from './fit.ts';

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
/** Colours a player can pick for the plain buttons. The green Buy, Build and Cook buttons never change. No green here, so the two stay apart. */
export const TINTS = [
  { name: 'Cream', fill: 0xfff5df, hover: 0xffffff, down: 0xf0dfbf }, { name: 'Peach', fill: 0xfbdcc6, hover: 0xfde8d9, down: 0xeec5a9 },
  { name: 'Blush', fill: 0xf8d5da, hover: 0xfce5e8, down: 0xe9bcc3 }, { name: 'Lilac', fill: 0xe3d7f1, hover: 0xeee6f8, down: 0xcdbde1 },
  { name: 'Sky', fill: 0xcfe3f3, hover: 0xe0eef8, down: 0xb4cee3 }, { name: 'Butter', fill: 0xf8e9b4, hover: 0xfcf2cd, down: 0xe8d595 },
] as const;
export const tint = () => TINTS[view.tint] ?? TINTS[0];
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

/** Rounded pill button: plum outline, cream or leaf fill, press squish. */
export function makeButton(
  scene: Phaser.Scene, x: number, y: number, w: number, h: number, label: string,
  onTap: () => void, primary = true, fontSize = primary ? 38 : 28,
): Button {
  const c = scene.add.container(x, y) as Button;
  const g = scene.add.graphics();
  let fill: number = primary ? C.leaf : tint().fill;
  const full = fill;
  const hover = primary ? C.leafHover : tint().hover;
  const down = primary ? C.leafDown : tint().down;
  const r = h / 2;
  const draw = (col: number) => {
    g.clear();
    g.fillStyle(C.plum, 0.35).fillRoundedRect(-w / 2, -h / 2 + 7, w, h, r);   // soft drop
    g.fillStyle(col, 1).fillRoundedRect(-w / 2, -h / 2, w, h, r);
    g.fillStyle(0xffffff, 0.35).fillRoundedRect(-w / 2 + 14, -h / 2 + 7, w - 28, h * 0.32, h * 0.16); // gloss
    g.lineStyle(4, C.plum, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, r);
  };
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
  hit.on('pointerout', () => { draw(fill); c.setScale(1); });
  hit.on('pointerdown', () => { if (!enabled) return; draw(down); c.setScale(0.96); });
  hit.on('pointerup', () => {
    if (!enabled) return;
    draw(fill); c.setScale(1);
    scene.tweens.add({ targets: c, scale: { from: 1.06, to: 1 }, duration: 180, ease: 'Back.Out' });
    onTap();
  });
  c.setEnabled = (on, short = false) => {
    enabled = on; const red = !on && short; c.setAlpha(on || red ? 1 : 0.5);
    fill = red ? 0xffe3df : full; draw(fill); t.setColor(red ? CSS.short : CSS.plum);
  };
  c.setSize(w, h);
  return c;
}
