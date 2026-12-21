// The joystick of the adventures, and the screen where the player puts it where the thumb likes it (Settings, or Pause in an adventure).
import Phaser from 'phaser';
import { loadSettings, saveSettings, view } from '../core/settings.ts';
import { heldKeys } from '../core/keys.ts';
import { stickAt, STICK_R, USUAL_STICK, type Inset, type Spot } from './stickSpot.ts';
import { fitText, markFrame } from './fit.ts';
import { C, CSS, FONT, makeButton } from './theme.ts';

export class Joystick extends Phaser.GameObjects.Container {
  private knob: Phaser.GameObjects.Graphics;
  private finger: number | null = null;
  private dx = 0; private dy = 0;
  /** Off while a window lies over it. */
  live = true;
  constructor(scene: Phaser.Scene) {
    super(scene, 0, 0); scene.add.existing(this);
    const base = scene.add.graphics(); this.knob = scene.add.graphics();
    base.fillStyle(C.plumDeep, 0.28).fillCircle(0, 0, STICK_R).lineStyle(5, C.cream, 0.9).strokeCircle(0, 0, STICK_R).lineStyle(3, C.plum, 0.5).strokeCircle(0, 0, STICK_R + 4);
    for (const a of [0, 90, 180, 270]) { const r = a * Math.PI / 180, p = (l: number, o: number) => ({ x: Math.cos(r) * l - Math.sin(r) * o, y: Math.sin(r) * l + Math.cos(r) * o }), [t, l, q] = [p(80, 0), p(68, 9), p(68, -9)]; base.fillStyle(C.cream, 0.9).fillTriangle(t.x, t.y, l.x, l.y, q.x, q.y); }
    this.knob.fillStyle(C.plum, 0.35).fillCircle(0, 5, 42).fillStyle(C.cream, 1).fillCircle(0, 0, 42).lineStyle(4, C.plum, 1).strokeCircle(0, 0, 42).fillStyle(0xffffff, 0.6).fillEllipse(-10, -16, 36, 18);
    this.add([base, this.knob]);
    const i = scene.input; i.on('pointerdown', this.down, this); i.on('pointermove', this.move, this); i.on('pointerup', this.up, this); i.on('pointerupoutside', this.up, this); scene.game.events.on('blur', this.free, this);
    this.once(Phaser.GameObjects.Events.DESTROY, () => { i.off('pointerdown', this.down, this); i.off('pointermove', this.move, this); i.off('pointerup', this.up, this); i.off('pointerupoutside', this.up, this); scene.game.events.off('blur', this.free, this); });
  }
  place(w: number, h: number, inset: Inset): this { const p = stickAt(w, h, inset, loadSettings().stick ?? USUAL_STICK, view.ui); this.setPosition(p.x, p.y).setScale(p.k); return this; }
  private down(p: Phaser.Input.Pointer): void { if (!this.live || this.finger !== null || Phaser.Math.Distance.Between(p.x, p.y, this.x, this.y) > STICK_R * this.scaleX * 1.45) return; this.finger = p.id; this.move(p); }
  private move(p: Phaser.Input.Pointer): void {
    if (p.id !== this.finger) return;
    const x = (p.x - this.x) / this.scaleX, y = (p.y - this.y) / this.scaleX, d = Math.hypot(x, y), k = d > 66 ? 66 / d : 1;
    this.knob.setPosition(x * k, y * k); const far = Math.min(1, d / 58); this.dx = d < 9 ? 0 : x / d * far; this.dy = d < 9 ? 0 : y / d * far;
  }
  private up(p: Phaser.Input.Pointer): void { if (p.id === this.finger) this.free(); }
  free(): void { this.finger = null; this.dx = this.dy = 0; this.knob.setPosition(0, 0); }
  /** Where it points, length 0 to 1. Arrow keys and WASD steer too. */
  get way(): { x: number; y: number } {
    if (!this.live) return { x: 0, y: 0 };
    if (this.finger !== null) return { x: this.dx, y: this.dy };
    const k = heldKeys(), d = Math.hypot(k.x, k.y) || 1; return { x: k.x / d, y: k.y / d };
  }
}

const W = 460, H = 270;
export class StickMover {
  private back: Phaser.GameObjects.Rectangle; private stick: Joystick; private panel: Phaser.GameObjects.Container; private ring: Phaser.GameObjects.Graphics;
  private held: { dx: number; dy: number } | null = null; private spot: Spot;
  private scene: Phaser.Scene; private screen: () => { w: number; h: number; inset: Inset }; private done: () => void;
  constructor(scene: Phaser.Scene, screen: () => { w: number; h: number; inset: Inset }, tap: () => void, done: () => void) {
    this.scene = scene; this.screen = screen; this.done = done; this.spot = loadSettings().stick ?? USUAL_STICK;
    this.back = scene.add.rectangle(0, 0, 10, 10, C.plumDeep, 0.55).setOrigin(0).setDepth(210).setInteractive();
    const g = scene.add.graphics(), words = (y: number, s: string, size: number, font: string, color: string) => scene.add.text(0, y, s, { fontFamily: font, fontSize: `${size * view.text}px`, fontStyle: 'bold', color, align: 'center' }).setOrigin(0.5);
    g.fillStyle(C.plum, 0.35).fillRoundedRect(-W / 2, -H / 2 + 8, W, H, 34).fillStyle(C.cream, 1).fillRoundedRect(-W / 2, -H / 2, W, H, 34).lineStyle(5, C.plum, 1).strokeRoundedRect(-W / 2, -H / 2, W, H, 34); markFrame(g, -W / 2, -H / 2, W, H, 8);
    this.panel = scene.add.container(0, 0, [g, fitText(words(-92, 'Move the joystick', 32, FONT.display, CSS.hollow), { w: W - 50, h: 46 }), fitText(words(-32, 'Drag it to the place your thumb likes.', 22, FONT.body, CSS.shadow), { w: W - 60, h: 60, wrap: true }),
      makeButton(scene, -106, 72, 196, 72, 'Put back', () => { tap(); this.spot = USUAL_STICK; const s = loadSettings(); delete s.stick; saveSettings(s); this.layout(); }, false, 24), makeButton(scene, 106, 72, 196, 72, 'Done', () => { tap(); this.done(); }, true, 26)]).setDepth(212);
    this.ring = scene.add.graphics().setDepth(213); this.stick = new Joystick(scene).setDepth(214); this.stick.live = false;
    scene.input.on('pointerdown', this.grab, this); scene.input.on('pointermove', this.move, this); scene.input.on('pointerup', this.drop, this); scene.input.on('pointerupoutside', this.drop, this); this.layout();
  }
  private grab(p: Phaser.Input.Pointer): void { if (Phaser.Math.Distance.Between(p.x, p.y, this.stick.x, this.stick.y) < STICK_R * this.stick.scaleX * 1.2) this.held = { dx: p.x - this.stick.x, dy: p.y - this.stick.y }; }
  private move(p: Phaser.Input.Pointer): void {
    if (!this.held) return; const { w, h, inset } = this.screen(), a = stickAt(w, h, inset, { x: 0, y: 0 }, view.ui), b = stickAt(w, h, inset, { x: 1, y: 1 }, view.ui), part = (v: number, lo: number, hi: number) => hi > lo ? Phaser.Math.Clamp((v - lo) / (hi - lo), 0, 1) : 0.5;
    this.spot = { x: part(p.x - this.held.dx, a.x, b.x), y: part(p.y - this.held.dy, a.y, b.y) }; this.layout();
  }
  private drop(): void { if (!this.held) return; this.held = null; const s = loadSettings(); s.stick = this.spot; saveSettings(s); this.layout(); }
  layout(): void {
    const { w, h, inset } = this.screen(), p = stickAt(w, h, inset, this.spot, view.ui), r = STICK_R * p.k; this.back.setSize(w, h); this.back.input?.hitArea.setTo(0, 0, w, h);
    this.stick.setPosition(p.x, p.y).setScale(p.k); this.ring.clear().lineStyle(6, this.held ? 0xffe08a : 0xffffff, 1).strokeCircle(p.x, p.y, r + 12);
    // the window stays clear of the joystick: over or under it, or beside it on a wide screen
    const wide = w > h * 1.3, z = Math.min(1.2, (w - inset.left - inset.right - 24) / W, (h - inset.top - inset.bottom - 24) / H), L = inset.left + W * z / 2 + 12, R = w - inset.right - W * z / 2 - 12, up = p.y > h / 2;
    this.panel.setScale(z).setPosition(wide ? (p.x > w / 2 ? L : R) : w / 2, wide ? h / 2 : up ? Math.max(inset.top + H * z / 2 + 12, (inset.top + p.y - r) / 2 - 20) : Math.min(h - inset.bottom - H * z / 2 - 12, (p.y + r + h - inset.bottom) / 2 + 20));
  }
  destroy(): void { const i = this.scene.input; i.off('pointerdown', this.grab, this); i.off('pointermove', this.move, this); i.off('pointerup', this.drop, this); i.off('pointerupoutside', this.drop, this); [this.back, this.panel, this.ring, this.stick].forEach(o => o.destroy()); }
}
