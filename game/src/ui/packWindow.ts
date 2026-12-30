// Opening a card pack (owner, 2026-12-21): swipe along the dashed line, the foil tears where the finger goes and the strip flies off; three cards slide out and are turned over one by one.
// How well it is torn never changes the cards. They belong to the player (and are saved) before the first one shows.
import { tr } from '../core/i18n.ts';
import Phaser from 'phaser';
import { biomeDef } from '../data/biomes.ts';
import { cardPets, packName } from '../data/cards.ts';
import type { PackPile, Pulled } from '../game/cards.ts';
import { queuePortraits, portraitKey } from '../core/pixelMochi.ts';
import { cardBack, CARD_H, CARD_W, drawCard, hexOf, packFrames, packKey, PACK_MS, pill } from './cardArt.ts';
import { fitText, markFrame } from './fit.ts';
import { C, CSS, FONT, makeButton, type Button } from './theme.ts';
import { jelly, LOOK } from './jelly.ts';

export type PackHost = { txt(x: number, y: number, s: string, size?: number, color?: string, font?: string): Phaser.GameObjects.Text; tap(): void; sound(key: string, volume: number, tune?: number): void; close(): void; reduce: boolean; audit(): void;
  /** Takes the pack out of the bag and gives its cards. null: it is gone already. */ grant(id: string): Pulled[] | null; /** The pack to open after this one. */ next(like: PackPile): PackPile | null };
/** Kept while the window is built again for a turned phone. */
export type PackState = { pack: PackPile; pulled: Pulled[] | null; open: boolean[] };
export const packSize = (wide: boolean) => wide ? { w: 1240, h: 690 } : { w: 700, h: 1130 };

/** The pack on its 96 x 128 picture: left and right edge, and the row where it tears. */
const L = 13, R = 83, CUT = 25, AW = 96, AH = 128;
/** How far from the line (picture dots) a finger still tears. */
const REACH = 26;
const zig = (x: number) => CUT + [0, 1, 2, 1, 0, -1, 0, 1, 1, 0, -1, -1][x % 12];
type Slot = { x: number; y: number; w: number };
let made = 0;

export class PackWindow {
  readonly state: PackState; readonly wide: boolean;
  private sc: Phaser.Scene; private host: PackHost; private panel: Phaser.GameObjects.Container; private stage!: Phaser.GameObjects.Container; private w: number; private h: number;
  private tweens: Phaser.Tweens.Tween[] = []; private timers: Phaser.Time.TimerEvent[] = []; private keys: string[] = []; private gone = false;
  // the pack
  private pack!: Phaser.GameObjects.Container; private S = 5; private torn!: Phaser.GameObjects.Image; private rest!: Phaser.GameObjects.Image; private low!: Phaser.GameObjects.Image; private rim!: Phaser.GameObjects.Image; private light!: Phaser.GameObjects.Graphics; private dash!: Phaser.GameObjects.Graphics; private hint?: Phaser.GameObjects.Container; private tip!: Phaser.GameObjects.Text;
  private p = 0; private want = 0; private dir: 0 | 1 | -1 = 0; private from: { x: number } | null = null; private wobble = 0; private byHand = true; private frame = 0; private clock = 0; private tick = 0; private ripped = false; private help?: Button;
  // the cards
  private cards: { box: Phaser.GameObjects.Container; back: Phaser.GameObjects.Image; got: Pulled; slot: Slot; busy: boolean }[] = []; private foot?: Phaser.GameObjects.Container;

  constructor(scene: Phaser.Scene, panel: Phaser.GameObjects.Container, host: PackHost, wide: boolean, state: PackState) {
    this.sc = scene; this.panel = panel; this.host = host; this.wide = wide; this.state = state; const z = packSize(wide); this.w = z.w; this.h = z.h;
    // the table stays dark under its light words: dark jelly with a gold rim, over a dark shadow
    const { w, h } = this, bg = scene.add.graphics(); bg.fillStyle(C.plumDeep, 0.5).fillRoundedRect(-w / 2, -h / 2 + 10, w, h, 40); jelly(bg, -w / 2, -h / 2, w, h, 40, 0x5d4763, { ...LOOK.window, shine: 0.5, drop: 0, edge: 0xe9c46f }); markFrame(bg, -w / 2, -h / 2, w, h, 8);
    bg.setInteractive(new Phaser.Geom.Rectangle(-w / 2, -h / 2, w, h), Phaser.Geom.Rectangle.Contains); panel.add(bg);
    scene.input.on('pointerdown', this.down, this); scene.input.on('pointermove', this.move, this); scene.input.on('pointerup', this.up, this); scene.events.on('update', this.update, this);
    panel.once(Phaser.GameObjects.Events.DESTROY, () => { this.gone = true; this.stop(); scene.input?.off('pointerdown', this.down, this); scene.input?.off('pointermove', this.move, this); scene.input?.off('pointerup', this.up, this); scene.events.off('update', this.update, this); this.forget(); });
    this.start();
  }
  // ------------------------------------------------------------ little helpers
  private stop(): void { this.tweens.forEach(t => t.stop()); this.timers.forEach(t => t.remove()); this.tweens = []; this.timers = []; }
  private forget(): void { for (const k of this.keys) if (this.sc.textures?.exists(k)) this.sc.textures.remove(k); this.keys = []; }
  private tween(c: Phaser.Types.Tweens.TweenBuilderConfig): Phaser.Tweens.Tween { const t = this.sc.tweens.add(c) as Phaser.Tweens.Tween; this.tweens.push(t); return t; }
  private wait(ms: number, fn: () => void): void { this.timers.push(this.sc.time.delayedCall(ms, () => { if (!this.gone) fn(); })); }
  private words(x: number, y: number, s: string, size: number, color: string, w: number, h: number, font?: string): Phaser.GameObjects.Text { return fitText(this.host.txt(x, y, s, size, color, font).setOrigin(0.5).setAlign('center'), { w, h, wrap: h > size * 2 }); }
  private get top(): number { return -this.h / 2; }

  /** A fresh stage for the pack in `state`, or its cards when it is open already. */
  private start(): void {
    this.stop(); this.stage?.destroy(); this.forget(); this.stage = this.sc.add.container(0, 0); this.panel.add(this.stage); this.cards = []; this.foot = undefined; this.hint = undefined; this.help = undefined;
    this.p = this.want = 0; this.dir = 0; this.from = null; this.wobble = 0; this.byHand = true; this.ripped = false; this.frame = 0;
    const q = this.state.pack, hue = hexOf(q.kind), glow = this.sc.add.graphics(); for (let i = 7; i > 0; i--) glow.fillStyle(hue, 0.055).fillCircle(0, 10, i * Math.min(this.w, this.h) / 15); this.stage.add(glow);
    this.stage.add([this.words(0, this.top + 48, packName(q.kind), 38, '#fff0cf', this.w - 220, 54, FONT.display), this.words(0, this.top + 88, biomeDef(q.biome).name, 21, '#f0d9e6', this.w - 220, 30),
      makeButton(this.sc, this.w / 2 - 58, this.top + 56, 72, 64, '✕', () => { this.host.tap(); this.host.close(); }, false, 28)]);
    if (this.state.pulled) this.deal(false); else this.seal();
    this.sc.time.delayedCall(350, () => { if (!this.gone) this.host.audit(); });
  }

  // ------------------------------------------------------------ the closed pack
  /** Cuts the pack picture in two along a zigzag, once for every picture of a glitched pack. */
  private cut(): { top: string; low: string; rim: string } {
    const key = packKey(this.state.pack.kind), n = packFrames(this.state.pack.kind), id = ++made, sheet = (k: string) => { const t = this.sc.textures.createCanvas(`tear_${id}_${k}`, AW * n, AH)!; t.setFilter(Phaser.Textures.FilterMode.NEAREST); this.keys.push(t.key); return t; };
    const top = sheet('top'), low = sheet('low'), rim = sheet('rim'), a = top.getContext(), b = low.getContext(), c = rim.getContext(); for (const g of [a, b]) g.imageSmoothingEnabled = false;
    for (let f = 0; f < n; f++) {
      const fr = this.sc.textures.getFrame(key, n > 1 ? f : undefined), img = fr.source.image as CanvasImageSource;
      for (let x = 0; x < AW; x++) { const y = zig(x); a.drawImage(img, fr.cutX + x, fr.cutY, 1, y, f * AW + x, 0, 1, y); b.drawImage(img, fr.cutX + x, fr.cutY + y, 1, AH - y, f * AW + x, y, 1, AH - y); }
      // the torn edge: a bright line of bare foil, only where the pack has pixels
      const px = b.getImageData(f * AW, 0, AW, AH).data;
      for (let x = 0; x < AW; x++) for (let i = 0; i < 2; i++) { const y = zig(x) + i; if (px[(y * AW + x) * 4 + 3] > 120) { c.fillStyle = i ? '#e7d6df' : '#ffffff'; c.fillRect(f * AW + x, y, 1, 1); } }
      for (const t of [top, low, rim]) t.add(`f${f}`, 0, f * AW, 0, AW, AH);
    }
    for (const t of [top, low, rim]) t.refresh();
    return { top: top.key, low: low.key, rim: rim.key };
  }
  private seal(): void {
    const { sc, wide, w, h } = this, k = this.cut(), foot = h / 2 - 70, y0 = this.top + 120, room = (wide ? foot - 60 : foot - 130) - y0; this.S = Math.min(room / 116, 5.4); const S = this.S, cy = y0 + room / 2 + 2;
    this.pack = sc.add.container(0, cy + 3 * S - 2 * S).setScale(S); this.stage.add(this.pack);
    const part = (key: string) => sc.add.image(0, 0, key, 'f0').setOrigin(0.5);
    this.light = sc.add.graphics(); this.low = part(k.low); this.rim = part(k.rim); this.torn = part(k.top); this.rest = part(k.top); this.dash = sc.add.graphics(); this.pack.add([this.light, this.low, this.rim, this.torn, this.rest, this.dash]);
    const tipY = wide ? 0 : foot - 92; this.tip = wide ? this.words(-w / 2 + 210, 0, tr('Swipe along the dashed line to tear the pack open.'), 26, '#fff0cf', 300, 150) : this.words(0, tipY, tr('Swipe along the dashed line to tear the pack open.'), 25, '#fff0cf', w - 90, 40); this.stage.add(this.tip);
    this.help = makeButton(sc, 0, foot, 300, 74, tr('Open it for me'), () => { this.host.tap(); this.auto(); }, false, 27); this.stage.add(this.help);
    this.pose();
    if (this.host.reduce) return;
    this.pack.setScale(S * 0.7).setAlpha(0); this.tween({ targets: this.pack, scale: S, alpha: 1, duration: 420, ease: 'Back.Out' });
    this.tween({ targets: this.pack, angle: { from: -1.2, to: 1.2 }, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    // a little light runs along the line until the first swipe
    const dot = sc.add.graphics().fillStyle(0xffffff, 0.35).fillCircle(0, 0, 7).fillStyle(0xffffff, 0.95).fillCircle(0, 0, 3.6); this.hint = sc.add.container(L - AW / 2, CUT - AH / 2, [dot]); this.pack.add(this.hint);
    this.tween({ targets: this.hint, x: R - AW / 2, alpha: { from: 1, to: 0.15 }, duration: 1300, ease: 'Sine.InOut', repeat: -1, repeatDelay: 500, delay: 500 });
  }
  /** Draws the pack torn as far as `p`. */
  private pose(): void {
    const { p, dir } = this, d = dir || 1, x = d > 0 ? L + p * (R - L) : R - p * (R - L), y = CUT, f = `f${this.frame}`, at = (im: Phaser.GameObjects.Image) => im.setFrame(f, false, false);
    at(this.low); at(this.rim).setVisible(p > 0); if (d > 0) this.rim.setCrop(0, 0, x, AH); else this.rim.setCrop(x, 0, AW - x, AH);
    for (const im of [this.torn, this.rest]) at(im).setOrigin(x / AW, y / AH).setPosition(x - AW / 2, y - AH / 2);
    if (d > 0) { this.torn.setCrop(0, 0, x, AH); this.rest.setCrop(x, 0, AW - x, AH); } else { this.torn.setCrop(x, 0, AW - x, AH); this.rest.setCrop(0, 0, x, AH); }
    this.torn.setVisible(p > 0).setRotation(d * (0.1 + 0.55 * p) * Math.min(1, p * 5)).setScale(1, 1 - 0.18 * p);
    const g = this.light.clear(), a = d > 0 ? L + 3 : x, b = d > 0 ? x : R - 3, hue = hexOf(this.state.pack.kind);
    if (b > a + 2) for (let i = 5; i > 0; i--) g.fillStyle(i < 3 ? 0xfffbe6 : hue, 0.2).fillEllipse((a + b) / 2 - AW / 2, y - AH / 2 + 1, b - a, i * 5 * (0.4 + p * 0.6));
    const q = this.dash.clear().fillStyle(C.plumDeep, 0.8); for (let u = L + 3; u < R - 3; u += 6) if (d > 0 ? u >= x : u + 3 <= x) { q.fillStyle(C.plumDeep, 0.75).fillRect(u - AW / 2 - 0.5, y - AH / 2 - 1, 4, 2.4).fillStyle(0xffffff, 1).fillRect(u - AW / 2, y - AH / 2 - 0.6, 3, 1.4); }
  }
  private local(e: Phaser.Input.Pointer): { x: number; y: number } { const o = this.pack.getWorldTransformMatrix().applyInverse(e.x, e.y); return { x: o.x + AW / 2, y: o.y + AH / 2 }; }
  private get sealed(): boolean { return !this.gone && !this.state.pulled && !this.ripped; }
  private down(e: Phaser.Input.Pointer): void { if (!this.sealed || !this.byHand) return; const q = this.local(e); if (Math.abs(q.y - CUT) < REACH && q.x > -30 && q.x < AW + 30) this.from = { x: q.x }; }
  private move(e: Phaser.Input.Pointer): void {
    if (!this.from || !this.sealed || !e.isDown) return; const q = this.local(e), dy = Math.abs(q.y - CUT);
    if (!this.dir) { if (Math.abs(q.x - this.from.x) < 3) return; this.dir = q.x > this.from.x ? 1 : -1; this.hint?.destroy(); this.hint = undefined; }
    if (dy > REACH) return;   // too far from the line: the foil holds
    this.wobble = Math.max(this.wobble, dy); this.want = Math.max(this.want, Phaser.Math.Clamp(this.dir > 0 ? (q.x - L) / (R - L) : (R - q.x) / (R - L), 0, 1));
  }
  private up(): void { this.from = null; }
  private auto(): void { if (!this.sealed) return; this.byHand = false; this.from = null; this.dir ||= 1; this.hint?.destroy(); this.hint = undefined; if (this.host.reduce) this.p = 1; this.want = 1; }
  private update(_t: number, ms: number): void {
    if (!this.sealed) return; this.clock += ms; let draw = false;
    const n = packFrames(this.state.pack.kind); if (n > 1 && !this.host.reduce) { const f = Math.floor(this.clock / PACK_MS) % n; if (f !== this.frame) { this.frame = f; draw = true; } }
    if (this.want > this.p) {
      this.p = Math.min(this.want, this.p + ms / (this.byHand ? 260 : 900)); draw = true;
      if (this.clock > this.tick) { this.tick = this.clock + 75; this.host.sound('mh_c_crinkle', 0.55, Math.random() * 500 - 250); }
      if (!this.host.reduce && Math.random() < 0.5) this.bits(1, this.dir > 0 ? L + this.p * (R - L) : R - this.p * (R - L), 0.5);
    }
    if (draw) this.pose(); if (this.p >= 0.97) this.rip();
  }
  /** Bits of foil from place `x` on the line. */
  private bits(n: number, x: number, force: number): void {
    const hue = hexOf(this.state.pack.kind);
    for (let i = 0; i < n; i++) {
      const at = x < 0 ? L + Math.random() * (R - L) : x, b = this.sc.add.rectangle(this.pack.x + (at - AW / 2) * this.S, this.pack.y + (CUT - AH / 2) * this.S, 8 + Math.random() * 10, 8 + Math.random() * 6, [0xffffff, hue, 0xffe9a8][i % 3 || Math.floor(Math.random() * 3)]).setAngle(Math.random() * 90); this.stage.add(b);
      const up = (90 + Math.random() * 220) * force, sx = (Math.random() - 0.5) * 420 * force; this.tween({ targets: b, x: b.x + sx, angle: 360, duration: 900 }); this.tween({ targets: b, y: { from: b.y, to: b.y - up }, duration: 320, ease: 'Quad.Out', yoyo: true, hold: 0 }); this.tween({ targets: b, alpha: 0, delay: 420, duration: 380, onComplete: () => b.destroy() });
    }
  }

  // ------------------------------------------------------------ open
  private rip(): void {
    this.ripped = true; const got = this.host.grant(this.state.pack.id); if (!got) { this.host.close(); return; }
    this.state.pulled = got; this.state.open = got.map(() => false); this.host.sound('mh_c_rip', 0.8); this.help?.destroy(); this.hint?.destroy(); this.dash.clear();
    const missing = queuePortraits(this.sc, cardPets(got.map(g => g.card.id))); if (missing && !this.sc.load.isLoading()) this.sc.load.start();
    const neat = this.byHand && this.wobble < 6; this.tip.destroy();
    if (this.host.reduce) { this.ready(() => this.start()); return; }
    if (this.byHand) { const t = this.words(0, this.wide ? this.top + 120 : this.h / 2 - 160, neat ? tr('Perfect tear!') : tr('Nice tear!'), 40, neat ? '#ffe08a' : '#fff0cf', 500, 60, FONT.display).setScale(0.6); this.stage.add(t); this.tween({ targets: t, scale: 1, duration: 260, ease: 'Back.Out' }); this.tween({ targets: t, alpha: 0, delay: 900, duration: 300 }); }
    this.bits(16, -1, 1); this.rest.setVisible(false); this.tween({ targets: this.torn, x: this.torn.x + this.dir * 30, y: this.torn.y - 60, rotation: this.torn.rotation + this.dir * 1.6, alpha: 0, duration: 620, ease: 'Quad.Out' });
    this.tween({ targets: this.pack, y: this.pack.y + 14, duration: 90, yoyo: true });
    this.wait(330, () => this.ready(() => this.deal(true)));
  }
  /** Waits for the pictures of the Mochi on the cards; a slow phone goes on after 3 seconds all the same. */
  private ready(then: () => void, tries = 0): void { if (tries > 30 || cardPets(this.state.pulled!.map(g => g.card.id)).every(id => this.sc.textures.exists(portraitKey(id)))) { queuePortraits(this.sc, cardPets(this.state.pulled!.map(g => g.card.id))); then(); } else this.wait(100, () => this.ready(then, tries + 1)); }
  private slots(): Slot[] {
    const t = this.top; if (this.wide) { const w = 322, y = t + 122 + w * CARD_H / CARD_W / 2 - 4; return [-1, 0, 1].map(i => ({ x: i * 384, y, w: 300 })); }
    const w = 276, h = w * CARD_H / CARD_W, y1 = t + 112 + h / 2, y2 = y1 + h + 62; return [{ x: -156, y: y1, w }, { x: 156, y: y1, w }, { x: 0, y: y2, w }];
  }
  /** Lays the three cards on the table: out of the pack, or at once. */
  private deal(show: boolean): void {
    const slots = this.slots(), S = this.S;
    this.state.pulled!.forEach((got, i) => {
      const slot = slots[i], back = cardBack(this.sc, slot.w), box = this.sc.add.container(slot.x, slot.y, [back]), hit = this.sc.add.zone(0, 0, slot.w, slot.w * CARD_H / CARD_W).setInteractive({ useHandCursor: true }); box.add(hit);
      const c = { box, back, got, slot, busy: show }; this.cards.push(c); hit.on('pointerup', () => { if (!c.busy && !this.state.open[i]) this.turn(i); });
      this.stage.add(box); if (this.state.open[i]) this.face(i);
      if (!show) return;
      // from inside the pack, over its edge, to its place on the table
      this.stage.moveBelow(box, this.pack); const small = 50 * S / slot.w, y0 = this.pack.y + 6 * S; box.setPosition((i - 1) * 3 * S, y0).setScale(small).setAngle((i - 1) * 3);
      this.wait(i * 170, () => { this.host.sound('mh_c_flip', 0.5, i * 120); this.tween({ targets: box, y: y0 - 62 * S, duration: 340, ease: 'Quad.Out' }); });
      this.wait(i * 170 + 350, () => { this.stage.bringToTop(box); this.tween({ targets: box, x: slot.x, y: slot.y, scale: 1, angle: 0, duration: 480, ease: 'Cubic.InOut', onComplete: () => { c.busy = false; if (i === 2) this.table(); } }); });
    });
    if (!show) { this.table(); return; }
    this.wait(560, () => this.tween({ targets: this.pack, y: this.pack.y + 420, alpha: 0, duration: 520, ease: 'Quad.In', onComplete: () => this.pack.setVisible(false) }));
  }
  /** Turns a card over. Rare ones tremble first and shine. */
  private turn(i: number, quick = false): void {
    const c = this.cards[i]; if (c.busy || this.state.open[i]) return; c.busy = true; this.state.open[i] = true; const tier = c.got.card.tier;
    const over = () => { this.host.sound('mh_c_flip', 0.8, -100); if (this.host.reduce) { this.face(i); done(); return; }
      this.tween({ targets: c.box, scaleX: 0, y: c.slot.y - 16, duration: 130, ease: 'Sine.In', onComplete: () => { this.face(i); this.shine(i, tier); this.tween({ targets: c.box, scaleX: 1, y: c.slot.y, duration: 260, ease: 'Back.Out', onComplete: done }); } }); };
    const done = () => { c.busy = false; c.box.setScale(1); this.table(); };
    if (this.host.reduce || tier < 4) { over(); return; }
    this.tween({ targets: c.box, angle: { from: -2.4, to: 2.4 }, scale: 1.05, duration: 60, yoyo: true, repeat: quick ? 2 : 5, onComplete: () => { c.box.setAngle(0).setScale(1); over(); } });
  }
  private face(i: number): void {
    const c = this.cards[i]; c.back.setVisible(false); c.box.addAt(drawCard(this.sc, c.got.card, c.slot.w, true), 0);
    const n = c.got.isNew ? tr('New card!') : tr('You have it already'); this.stage.add(pill(this.sc, c.slot.x, c.slot.y + c.slot.w * CARD_H / CARD_W / 2 + 28, n, 21, c.got.isNew ? C.honey : C.creamDim, CSS.plum, c.slot.w - 30));
  }
  private shine(i: number, tier: number): void {
    const c = this.cards[i], hue = hexOf(tier), g = this.sc.add.graphics({ x: c.slot.x, y: c.slot.y }).setBlendMode(Phaser.BlendModes.ADD), n = 14, r = c.slot.w * (0.75 + Math.min(tier, 8) * 0.05); this.stage.addAt(g, 1);
    for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2; g.fillStyle(k % 2 ? 0xfff3c4 : hue, 0.3).fillTriangle(0, 0, Math.cos(a - 0.12) * r, Math.sin(a - 0.12) * r, Math.cos(a + 0.12) * r, Math.sin(a + 0.12) * r); }
    if (tier >= 4) { this.host.sound('mh_sfx_discover', 0.5); this.tween({ targets: g, angle: 360, duration: 16000, repeat: -1 }); this.tween({ targets: g, alpha: { from: 1, to: 0.65 }, duration: 900, yoyo: true, repeat: -1 }); }
    else this.tween({ targets: g, angle: 30, alpha: 0, scale: 1.2, duration: 800, ease: 'Quad.Out' });
    for (let k = 0; k < 8 + tier * 2; k++) { const a = Math.random() * Math.PI * 2, s = this.sc.add.rectangle(c.slot.x, c.slot.y, 9, 9, k % 2 ? hue : 0xfff3c4).setAngle(45); this.stage.addAt(s, 2); const d = c.slot.w * (0.65 + Math.random() * 0.4); this.tween({ targets: s, x: s.x + Math.cos(a) * d, y: s.y + Math.sin(a) * d * 1.2, alpha: 0, duration: 700 + Math.random() * 300, ease: 'Quad.Out', onComplete: () => s.destroy() }); }
  }
  /** The buttons under the cards. */
  private table(): void {
    if (this.gone) return; this.foot?.destroy(); const all = this.state.open.every(Boolean), y = this.h / 2 - 60, foot = this.foot = this.sc.add.container(0, y); this.stage.add(foot);
    if (!all) { foot.add([this.words(this.wide ? -250 : -160, 0, tr('Tap a card to turn it over'), 24, '#fff0cf', 320, 40), makeButton(this.sc, this.wide ? 250 : 190, 0, 250, 74, tr('Turn them all'), () => { this.host.tap(); this.state.open.forEach((o, i) => { if (!o) this.wait(this.host.reduce ? 0 : i * 260, () => this.turn(i, true)); }); }, true, 26)]); return; }
    const next = this.host.next(this.state.pack);
    foot.add(makeButton(this.sc, next ? -165 : 0, 0, 300, 78, tr('Done'), () => { this.host.tap(); this.host.close(); }, !next, 30)); if (next) foot.add(makeButton(this.sc, 165, 0, 300, 78, next.kind === this.state.pack.kind && next.biome === this.state.pack.biome ? tr('Open another') : tr`Open ${packName(next.kind)}`, () => { this.host.tap(); this.again(next); }, true, 28));
    this.host.audit();
  }
  private again(next: PackPile): void { this.state.pack = next; this.state.pulled = null; this.state.open = []; this.start(); }
}
