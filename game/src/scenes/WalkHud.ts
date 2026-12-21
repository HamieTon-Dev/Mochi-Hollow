// What lies over any place the player walks through with the joystick: the card with what to do, Pause, the job button, speech lines and windows.
// Used by the villages (AdventureHud) and by Paradise Island (IsleHud).
import Phaser from 'phaser';
import { Joystick, StickMover } from '../ui/stick.ts';
import { sfx } from '../core/sfx.ts';
import { view } from '../core/settings.ts';
import { auditOverlaps, fitText, markFrame, setFitted } from '../ui/fit.ts';
import { C, CSS, FONT, makeButton, type Button } from '../ui/theme.ts';
import type { HudScene } from './HudScene.ts';

export const CW = 404;
export type Line = { text: string; done: boolean };
export abstract class WalkHud extends Phaser.Scene {
  protected stick!: Joystick; protected card!: Phaser.GameObjects.Container; protected cardH = 252; protected pause!: Button; protected act!: Button;
  private rows: { mark: Phaser.GameObjects.Graphics; text: Phaser.GameObjects.Text; sig: string }[] = [];
  protected bubble?: Phaser.GameObjects.Container; protected modal?: Phaser.GameObjects.Container; protected size = { w: 1, h: 1 }; protected mover?: StickMover;
  /** A window that stands at the bottom of the screen. */ protected low = false;
  /** The little game that runs now, every frame. */
  protected play?: (dt: number) => void;
  protected get inset() { return (this.scene.get('Hud') as HudScene).edge; }
  protected txt(x: number, y: number, s: string, size: number, color: string = CSS.plum, font: string = FONT.body) { return this.add.text(x, y, s, { fontFamily: font, fontSize: `${size * view.text}px`, fontStyle: 'bold', color, align: 'center' }); }
  protected tap = () => sfx(this, 'mh_sfx_ui_tap', 0.5);
  protected board(x: number, y: number, w: number, h: number, r: number, line = 4): Phaser.GameObjects.Graphics {
    const g = this.add.graphics(); g.fillStyle(C.plum, 0.35).fillRoundedRect(x, y + 7, w, h, r).fillStyle(C.cream, 1).fillRoundedRect(x, y, w, h, r).lineStyle(line, C.plum, 1).strokeRoundedRect(x, y, w, h, r); markFrame(g, x, y, w, h, 6); return g;
  }
  protected abstract openPause(): void;
  /** What the job button does. */ protected abstract onAct(): void;

  protected setup(title: string, lines: Line[]): void {
    this.modal = undefined; this.mover = undefined; this.play = undefined; this.bubble = undefined; this.low = false; this.card = undefined as unknown as Phaser.GameObjects.Container;
    this.stick = new Joystick(this);
    this.pause = makeButton(this, 0, 0, 132, 62, 'Pause', () => { this.tap(); this.openPause(); }, false, 24);
    this.act = makeButton(this, 0, 0, 300, 84, 'Go', () => { this.tap(); this.onAct(); }, true, 32); this.act.setVisible(false);
    this.buildCard(title, lines);
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this); this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this));
  }
  protected buildCard(title: string, lines: Line[]): void {
    this.card?.destroy(); this.rows = []; this.cardH = 62 + lines.length * 38;
    this.card = this.add.container(0, 0, [this.board(0, 0, CW, this.cardH, 28), fitText(this.txt(CW / 2, 30, title, 27, CSS.hollow, FONT.display).setOrigin(0.5), { w: CW - 40, h: 38 })]);
    lines.forEach((_, i) => { const mark = this.add.graphics({ x: 34, y: 70 + i * 38 }), text = this.txt(58, 70 + i * 38, '', 23).setOrigin(0, 0.5); this.card.add([mark, text]); this.rows.push({ mark, text, sig: '' }); });
    this.paintLines(lines); this.layout();
  }
  protected get rowCount(): number { return this.rows.length; }
  protected paintLines(lines: Line[]): void {
    lines.forEach((l, i) => {
      const r = this.rows[i], sig = l.text + l.done; if (!r || r.sig === sig) return;
      r.sig = sig; setFitted(r.text, l.text, { w: CW - 82, h: 34 }); r.text.setColor(l.done ? '#4d7a45' : CSS.plum);
      r.mark.clear().fillStyle(l.done ? C.leaf : 0xffffff, 1).fillCircle(0, 0, 13).lineStyle(3, C.plum, 1).strokeCircle(0, 0, 13); if (l.done) r.mark.lineStyle(4, C.plum, 1).beginPath().moveTo(-6, 0).lineTo(-1, 6).lineTo(7, -6).strokePath();
    });
  }
  /** Shows the job button with this label, or hides it. */
  protected showAct(label: string | null): void {
    const on = !!label && !this.modal && !this.mover; if (on) this.act.setLabel(label!);
    if (this.act.visible !== on) { this.act.setVisible(on); if (on) this.audit('job button'); }
    this.stick.live = !this.modal && !this.mover; if (!this.stick.live) this.stick.free();
  }
  protected audit(where: string): void { if (import.meta.env.DEV) this.time.delayedCall(350, () => { const hits = auditOverlaps(this); if (hits.length) console.warn(`[ui-overlap] ${where}:`, hits.map(h => `${h.a} × ${h.b}`).join(' | ')); }); }
  way(): { x: number; y: number } { return this.stick?.active && !this.modal && !this.mover ? this.stick.way : { x: 0, y: 0 }; }

  protected layout(): void {
    const { width: W, height: H } = this.scale, e = this.inset, k = Math.min(view.ui, (W - e.left - e.right - 40) / (CW + 150), 1.2);
    this.card?.setScale(k).setPosition(e.left + 12, e.top + 12); this.pause.setScale(k).setPosition(W - e.right - 12 - 66 * k, e.top + 12 + 33 * k);
    this.stick.place(W, H, e);
    // the job button keeps clear of the joystick: beside it, or above it
    const s = this.stick, r = 110 * s.scaleX, half = 150 * k; let x = W / 2, y = H - e.bottom - 70 * k;
    if (Math.abs(s.x - x) < half + r && s.y + r > y - 50 * k) { const X = s.x > W / 2 ? s.x - r - half - 8 : s.x + r + half + 8; if (X - half > e.left + 8 && X + half < W - e.right - 8) x = X; else y = s.y - r - 56 * k; }
    this.act.setScale(k).setPosition(x, y); this.bubble?.setPosition(W / 2, e.top + 12 + (this.cardH + 62) * k); this.mover?.layout(); this.extra(k);
    if (!this.modal) return;
    const [dim, panel] = this.modal.list as [Phaser.GameObjects.Rectangle, Phaser.GameObjects.Container]; dim.setSize(W, H); dim.input?.hitArea.setTo(0, 0, W, H);
    const z = Math.min(view.ui, (W - e.left - e.right - 16) / this.size.w, (H - e.top - e.bottom - 16) / this.size.h); panel.setPosition(W / 2, this.low ? H - e.bottom - 24 - this.size.h * z / 2 : H / 2).setScale(z);
  }
  /** Places what only one kind of adventure has. */
  protected extra(_k: number): void { /* nothing here */ }
  /** Someone speaks: a line under the card for a few seconds. */
  say(s: string): void {
    if (!this.card?.active) return;
    this.bubble?.destroy(); const w = Math.min(600, this.scale.width - 40), t = fitText(this.txt(0, 0, s, 25).setOrigin(0.5), { w: w - 50, h: 76, wrap: true }), h = t.displayHeight + 30, x = t.displayWidth + 54;
    const b = this.bubble = this.add.container(0, 0, [this.board(-x / 2, -h / 2, x, h, 24), t]); this.layout();
    this.tweens.add({ targets: b, alpha: 0, delay: 3800, duration: 300, onComplete: () => { b.destroy(); if (this.bubble === b) this.bubble = undefined; } });
  }

  // ---------------------------------------------------------------- windows
  protected window(w: number, h: number, title: string, low = false): Phaser.GameObjects.Container {
    this.modal?.destroy(); this.size = { w, h }; this.low = low; const dim = this.add.rectangle(0, 0, 10, 10, C.plumDeep, low ? 0.25 : 0.6).setOrigin(0).setInteractive();
    const panel = this.add.container(0, 0, [this.board(-w / 2, -h / 2, w, h, 40, 5)]); if (title) panel.add(fitText(this.txt(0, -h / 2 + 52, title, 40, CSS.hollow, FONT.display).setOrigin(0.5), { w: w - 70, h: 58 }));
    this.modal = this.add.container(0, 0, [dim, panel]).setDepth(100); this.layout(); this.audit(title || 'window'); return panel;
  }
  protected close(): void { this.modal?.destroy(); this.modal = undefined; this.play = undefined; this.low = false; }
  protected moveStick(): void {
    this.close(); this.stick.setVisible(false); this.mover = new StickMover(this, () => ({ w: this.scale.width, h: this.scale.height, inset: this.inset }), this.tap, () => this.endMove()); this.audit('move joystick');
  }
  protected endMove(): void { this.mover?.destroy(); this.mover = undefined; this.stick.setVisible(true); this.layout(); }

  /** An arrow runs along a board: tap while it is over the nail. Three good hits; a miss costs nothing. */
  protected hammer(title: string, won: () => void): void {
    const p = this.window(600, 560, title), W = 460, g = this.add.graphics(), hint = this.txt(0, -168, '', 24, CSS.shadow).setOrigin(0.5), speed = [0.62, 0.78, 0.95], wide = 0.1; let at = 0, dir = 1, hits = 0, nail = 0.5, shake = 0;
    const say = (s: string) => setFitted(hint, s, { w: 500, h: 60, wrap: true }), draw = () => {
      const dx = shake > 0 ? Math.sin(shake * 60) * 5 : 0, X = -W / 2 + W * nail + dx, M = -W / 2 + W * at;
      g.clear().fillStyle(0xc98d55, 1).fillRoundedRect(-W / 2 + dx, -62, W, 92, 16).lineStyle(4, C.plum, 1).strokeRoundedRect(-W / 2 + dx, -62, W, 92, 16).lineStyle(3, 0xa56f3e, 0.7); for (const y of [-38, -14, 10]) g.lineBetween(-W / 2 + 18 + dx, y, W / 2 - 18 + dx, y + 3);
      if (hits < 3) g.fillStyle(0x7fcf74, 0.75).fillRoundedRect(X - W * wide, -56, W * wide * 2, 80, 12).fillStyle(0x6b6178, 1).fillRect(X - 4, -46, 8, 34).fillRoundedRect(X - 16, -54, 32, 10, 4);
      g.fillStyle(C.plum, 1).fillTriangle(M - 17, -104, M + 17, -104, M, -72).fillStyle(0xffd65a, 1).fillTriangle(M - 10, -99, M + 10, -99, M, -81).lineStyle(4, C.plum, 0.6).lineBetween(M, -70, M, 26);
      for (let i = 0; i < 3; i++) g.fillStyle(i < hits ? 0x7fcf74 : 0xffffff, 1).fillCircle(-44 + i * 44, 68, 15).lineStyle(3, C.plum, 1).strokeCircle(-44 + i * 44, 68, 15);
    };
    const hit = () => {
      if (hits >= 3) return;
      if (Math.abs(at - nail) > wide + 0.015) { sfx(this, 'mh_sfx_ui_tap', 0.4); say('Almost! Try again.'); return; }
      hits++; shake = 0.25; sfx(this, 'mh_k_plop', 0.9, 'sound', -300 + hits * 150); if (hits === 3) { say('Good as new!'); won(); } else { say('Bonk! Well hit.'); nail = 0.18 + Math.random() * 0.64; }
    };
    p.add([g, hint, makeButton(this, 0, 172, 320, 100, 'Hit!', hit, true, 40)]); say('Tap Hit while the arrow is over the nail.'); draw();
    this.play = dt => { if (hits < 3) { at += dir * dt * speed[hits]; if (at > 1) { at = 1; dir = -1; } if (at < 0) { at = 0; dir = 1; } } shake = Math.max(0, shake - dt); draw(); };
  }
}
