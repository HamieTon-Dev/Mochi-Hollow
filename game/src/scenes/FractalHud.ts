// Over Fractal Meadow: its name and the coins at the top, the way back and the wide view at the bottom.
import { tr } from '../core/i18n.ts';
import Phaser from 'phaser';
import { view } from '../core/settings.ts';
import { tapSfx } from '../core/sfx.ts';
import { biomeDef } from '../data/biomes.ts';
import { FRACTAL } from '../data/fractal.ts';
import { game } from '../game/service.ts';
import { auditOverlaps, fitText, markFrame, setFitted } from '../ui/fit.ts';
import { withCoin } from '../ui/format.ts';
import { jelly, LOOK } from '../ui/jelly.ts';
import { CSS, FONT, makeButton, tint, type Button } from '../ui/theme.ts';
import type { FractalScene } from './FractalScene.ts';
import type { HudScene } from './HudScene.ts';

const W = 340, H = 104;
export class FractalHud extends Phaser.Scene {
  private plate!: Phaser.GameObjects.Container; private coins!: Phaser.GameObjects.Text; private back!: Button; private all!: Button; private shown = '';
  constructor() { super('FractalHud'); }
  private get meadow(): FractalScene { return this.scene.get('Fractal') as FractalScene; }
  create(): void {
    this.shown = ''; const g = this.add.graphics(); jelly(g, 0, 0, W, H, 28, tint().fill, LOOK.glass); markFrame(g, 0, 0, W, H, 6);
    const txt = (y: number, s: string, size: number, color: string, font: string) => this.add.text(W / 2, y, s, { fontFamily: font, fontSize: `${size * view.text}px`, fontStyle: 'bold', color, align: 'center' }).setOrigin(0.5).setStroke(CSS.cream, 5);
    this.coins = txt(74, '', 25, CSS.plum, FONT.body); this.plate = this.add.container(0, 0, [g, fitText(txt(34, FRACTAL.name, 30, CSS.hollow, FONT.display), { w: W - 30, h: 48 }), this.coins]);
    this.back = makeButton(this, 0, 0, 400, 80, tr`Go to ${biomeDef(game.biome).name}`, () => { tapSfx(this); void this.meadow.leave(); }, true, 28);
    this.all = makeButton(this, 0, 0, 200, 80, tr('Whole planet'), () => { tapSfx(this); this.meadow.overview(); }, false, 26);
    this.layout(); this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this); this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this));
    this.update(); if (import.meta.env.DEV) this.time.delayedCall(300, () => { const hits = auditOverlaps(this); if (hits.length) console.warn('[ui-overlap] fractal:', hits.map(h => `${h.a} × ${h.b}`).join(' | ')); });
  }
  update(): void { const s = withCoin(game.state.ledger.wallet.coins); if (s !== this.shown) { this.shown = s; setFitted(this.coins, s, { w: W - 40, h: 40 }); } }
  private layout(): void {
    const { width: w, height: h } = this.scale, e = (this.scene.get('Hud') as HudScene).edge, k = Math.min(view.ui, (w - e.left - e.right - 40) / 640, 1.2), y = h - e.bottom - 58 * k, m = w / 2 + (e.left - e.right) / 2;
    this.plate.setScale(k).setPosition(e.left + 12, e.top + 12); this.back.setScale(k).setPosition(m - 110 * k, y); this.all.setScale(k).setPosition(m + 210 * k, y);
  }
  /** Is this finger on a button? Then the planet stays where it is. */
  hits(p: Phaser.Input.Pointer): boolean { return [this.plate, this.back, this.all].some(o => o?.active && o.getBounds().contains(p.x, p.y)); }
}
