// Over an adventure: the task card, Pause, the joystick, the button of a final job with its little game, and the awards.
import Phaser from 'phaser';
import { Joystick, StickMover } from '../ui/stick.ts';
import { sfx } from '../core/sfx.ts';
import { loadSettings, view } from '../core/settings.ts';
import { TASKS } from '../data/adventures.ts';
import { RARITIES } from '../data/rarity.ts';
import { EGG_BY_TIER, PIXEL_EGGS } from '../core/pixelMochi.ts';
import { moveIn, type AdvPrize } from '../game/adventures.ts';
import type { Mochi } from '../game/economy.ts';
import { auditOverlaps, fitText, markFrame, setFitted } from '../ui/fit.ts';
import { withCoin } from '../ui/format.ts';
import { iconKey } from '../ui/kitchenArt.ts';
import { advKey } from '../world/visitors.ts';
import { C, CSS, FONT, makeButton, type Button } from '../ui/theme.ts';
import { game } from '../game/service.ts';
import { CELL, cellAt, mochiCell } from '../ui/mochiCell.ts';
import type { AdventureScene } from './AdventureScene.ts';
import type { HudScene } from './HudScene.ts';

const CW = 404, CH = 252, TAU = Math.PI * 2;
export class AdventureHud extends Phaser.Scene {
  private stick!: Joystick; private card!: Phaser.GameObjects.Container; private pause!: Button; private act!: Button;
  private rows: { mark: Phaser.GameObjects.Graphics; text: Phaser.GameObjects.Text; sig: string }[] = [];
  private bubble?: Phaser.GameObjects.Container; private modal?: Phaser.GameObjects.Container; private size = { w: 1, h: 1 }; private mover?: StickMover;
  /** The little game that runs now, every frame, and which task it belongs to. */
  private play?: (dt: number) => void; private gameOf = -1;
  /** Set while the awards are shown: leaves for the map. */
  private home?: () => void;
  constructor() { super('AdvHud'); }
  private get adv(): AdventureScene { return this.scene.get('Adventure') as AdventureScene; }
  private get inset() { return (this.scene.get('Hud') as HudScene).edge; }
  private txt(x: number, y: number, s: string, size: number, color: string = CSS.plum, font: string = FONT.body) { return this.add.text(x, y, s, { fontFamily: font, fontSize: `${size * view.text}px`, fontStyle: 'bold', color, align: 'center' }); }
  private tap = () => sfx(this, 'mh_sfx_ui_tap', 0.5);
  private board(x: number, y: number, w: number, h: number, r: number, line = 4): Phaser.GameObjects.Graphics {
    const g = this.add.graphics(); g.fillStyle(C.plum, 0.35).fillRoundedRect(x, y + 7, w, h, r).fillStyle(C.cream, 1).fillRoundedRect(x, y, w, h, r).lineStyle(line, C.plum, 1).strokeRoundedRect(x, y, w, h, r); markFrame(g, x, y, w, h, 6); return g;
  }

  create(): void {
    this.rows = []; this.modal = undefined; this.mover = undefined; this.play = undefined; this.home = undefined; this.bubble = undefined; this.gameOf = -1;
    this.card = this.add.container(0, 0, [this.board(0, 0, CW, CH, 28), fitText(this.txt(CW / 2, 30, this.adv.title, 27, CSS.hollow, FONT.display).setOrigin(0.5), { w: CW - 40, h: 38 })]);
    this.adv.lines().forEach((_, i) => { const mark = this.add.graphics({ x: 34, y: 70 + i * 38 }), text = this.txt(58, 70 + i * 38, '', 23).setOrigin(0, 0.5); this.card.add([mark, text]); this.rows.push({ mark, text, sig: '' }); });
    this.pause = makeButton(this, 0, 0, 132, 62, 'Pause', () => { this.tap(); this.openPause(); }, false, 24);
    this.act = makeButton(this, 0, 0, 300, 84, 'Go', () => { this.tap(); this.startGame(this.adv.job); }, true, 32); this.act.setVisible(false);
    this.stick = new Joystick(this); this.layout();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this); this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this));
    this.audit('adventure');
  }
  private audit(where: string): void { if (import.meta.env.DEV) this.time.delayedCall(350, () => { const hits = auditOverlaps(this); if (hits.length) console.warn(`[ui-overlap] ${where}:`, hits.map(h => `${h.a} × ${h.b}`).join(' | ')); }); }
  way(): { x: number; y: number } { return this.stick?.active && !this.modal && !this.mover ? this.stick.way : { x: 0, y: 0 }; }

  private layout(): void {
    const { width: W, height: H } = this.scale, e = this.inset, k = Math.min(view.ui, (W - e.left - e.right - 40) / (CW + 150), 1.2);
    this.card.setScale(k).setPosition(e.left + 12, e.top + 12); this.pause.setScale(k).setPosition(W - e.right - 12 - 66 * k, e.top + 12 + 33 * k);
    this.stick.place(W, H, e);
    // the job button keeps clear of the joystick: beside it, or above it
    const s = this.stick, r = 110 * s.scaleX, half = 150 * k; let x = W / 2, y = H - e.bottom - 70 * k;
    if (Math.abs(s.x - x) < half + r && s.y + r > y - 50 * k) { const X = s.x > W / 2 ? s.x - r - half - 8 : s.x + r + half + 8; if (X - half > e.left + 8 && X + half < W - e.right - 8) x = X; else y = s.y - r - 56 * k; }
    this.act.setScale(k).setPosition(x, y); this.bubble?.setPosition(W / 2, e.top + 12 + (CH + 62) * k); this.mover?.layout();
    if (!this.modal) return;
    const [dim, panel] = this.modal.list as [Phaser.GameObjects.Rectangle, Phaser.GameObjects.Container]; dim.setSize(W, H); dim.input?.hitArea.setTo(0, 0, W, H);
    panel.setPosition(W / 2, H / 2).setScale(Math.min(view.ui, (W - e.left - e.right - 16) / this.size.w, (H - e.top - e.bottom - 16) / this.size.h));
  }
  /** Someone speaks: a line under the card for a few seconds. */
  say(s: string): void {
    if (!this.card?.active) return;
    this.bubble?.destroy(); const w = Math.min(600, this.scale.width - 40), t = fitText(this.txt(0, 0, s, 25).setOrigin(0.5), { w: w - 50, h: 76, wrap: true }), h = t.displayHeight + 30, x = t.displayWidth + 54;
    const b = this.bubble = this.add.container(0, 0, [this.board(-x / 2, -h / 2, x, h, 24), t]); this.layout();
    this.tweens.add({ targets: b, alpha: 0, delay: 3800, duration: 300, onComplete: () => { b.destroy(); if (this.bubble === b) this.bubble = undefined; } });
  }
  update(_t: number, delta: number): void {
    const a = this.adv; if (!a.map || !a.sys.isActive()) return;
    a.lines().forEach((l, i) => {
      const r = this.rows[i], sig = l.text + l.done; if (!r || r.sig === sig) return;
      r.sig = sig; setFitted(r.text, l.text, { w: CW - 82, h: 34 }); r.text.setColor(l.done ? '#4d7a45' : CSS.plum);
      r.mark.clear().fillStyle(l.done ? C.leaf : 0xffffff, 1).fillCircle(0, 0, 13).lineStyle(3, C.plum, 1).strokeCircle(0, 0, 13); if (l.done) r.mark.lineStyle(4, C.plum, 1).beginPath().moveTo(-6, 0).lineTo(-1, 6).lineTo(7, -6).strokePath();
    });
    const job = !this.modal && !this.mover && a.job >= 0; if (job) this.act.setLabel(TASKS[a.map.tasks[a.job].kind].make!);
    if (this.act.visible !== job) { this.act.setVisible(job); if (job) this.audit('job button'); }
    this.stick.live = !this.modal && !this.mover; if (!this.stick.live) this.stick.free();
    this.play?.(Math.min(delta, 50) / 1000);
  }

  // ---------------------------------------------------------------- windows
  private window(w: number, h: number, title: string): Phaser.GameObjects.Container {
    this.modal?.destroy(); this.size = { w, h }; const dim = this.add.rectangle(0, 0, 10, 10, C.plumDeep, 0.6).setOrigin(0).setInteractive();
    const panel = this.add.container(0, 0, [this.board(-w / 2, -h / 2, w, h, 40, 5), fitText(this.txt(0, -h / 2 + 52, title, 40, CSS.hollow, FONT.display).setOrigin(0.5), { w: w - 70, h: 58 })]);
    this.modal = this.add.container(0, 0, [dim, panel]).setDepth(100); this.layout(); this.audit(title); return panel;
  }
  private close(): void { this.modal?.destroy(); this.modal = undefined; this.play = undefined; this.gameOf = -1; }
  /** Android Back and Esc: closes one thing at a time. */
  handleBack(): boolean { if (this.home) this.home(); else if (this.mover) this.endMove(); else if (this.modal) this.close(); else this.openPause(); return true; }
  private openPause(): void {
    if (this.home) return;
    const p = this.window(560, 560, 'Paused'), go = (y: number, label: string, fn: () => void, main = false) => p.add(makeButton(this, 0, y, 430, 78, label, () => { this.tap(); fn(); }, main, 28));
    go(-150, 'Keep going', () => this.close(), true);
    go(-56, 'Move the joystick', () => { this.close(); this.stick.setVisible(false); this.mover = new StickMover(this, () => ({ w: this.scale.width, h: this.scale.height, inset: this.inset }), this.tap, () => this.endMove()); this.audit('move joystick'); });
    go(38, 'Go home, finish later', () => { this.close(); void this.adv.leave(); }); go(132, 'Give up this adventure', () => this.askGiveUp());
    p.add(fitText(this.txt(0, 222, 'Your steps are kept, also when you close the game.', 20, CSS.shadow).setOrigin(0.5), { w: 480, h: 50, wrap: true }));
  }
  private askGiveUp(): void {
    const p = this.window(540, 340, 'Give up?');
    p.add([fitText(this.txt(0, -40, 'The village will find other help. You get no awards.', 25).setOrigin(0.5), { w: 460, h: 80, wrap: true }),
      makeButton(this, -122, 90, 220, 76, 'Give up', () => { this.tap(); this.close(); void this.adv.leave(true); }, false, 27), makeButton(this, 122, 90, 220, 76, 'Keep going', () => { this.tap(); this.close(); }, true, 27)]);
  }
  private endMove(): void { this.mover?.destroy(); this.mover = undefined; this.stick.setVisible(true); this.layout(); }

  // ---------------------------------------------------------------- the little games
  private startGame(i: number): void {
    const t = this.adv.map.tasks[i]; if (!t || this.modal) return;
    if (TASKS[t.kind].game === 'stir') this.stir(t.items.length); else this.hammer(TASKS[t.kind].make!);
    this.gameOf = i;
  }
  private won(): void { const i = this.gameOf; sfx(this, 'mh_k_ding', 0.8); this.time.delayedCall(700, () => { if (this.gameOf !== i || i < 0) return; this.close(); this.adv.finishJob(i); }); }
  /** An arrow runs along a board: tap while it is over the nail. Three good hits; a miss costs nothing. */
  private hammer(title: string): void {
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
      hits++; shake = 0.25; sfx(this, 'mh_k_plop', 0.9, 'sound', -300 + hits * 150); if (hits === 3) { say('Good as new!'); this.won(); } else { say('Bonk! Well hit.'); nail = 0.18 + Math.random() * 0.64; }
    };
    p.add([g, hint, makeButton(this, 0, 172, 320, 100, 'Hit!', hit, true, 40)]); say('Tap Hit while the arrow is over the nail.'); draw();
    this.play = dt => { if (hits < 3) { at += dir * dt * speed[hits]; if (at > 1) { at = 1; dir = -1; } if (at < 0) { at = 0; dir = 1; } } shake = Math.max(0, shake - dt); draw(); };
  }
  /** Stir the pot: draw circles with a finger, or press the button. */
  private stir(foods: number): void {
    const p = this.window(600, 660, 'Cook the soup'), g = this.add.graphics(), bar = this.add.graphics(), hint = this.txt(0, -218, '', 24, CSS.shadow).setOrigin(0.5), R = 128, y0 = -28, need = TAU * 5; let done = 0, spin = 0, last: number | null = null, push = 0;
    const say = (s: string) => setFitted(hint, s, { w: 500, h: 60, wrap: true }), col = Phaser.Display.Color, [thin, rich] = [col.ValueToColor(0xf3dfae), col.ValueToColor(0xf0944a)];
    const art = ['berry', 'wheat', 'honey', 'sugar', 'petal'].slice(0, foods).map(id => { const a = this.add.image(0, 0, iconKey(id)); return a.setScale(46 / a.width); });
    const draw = () => {
      const f = Math.min(1, done / need), c = col.Interpolate.ColorWithColor(thin, rich, 100, f * 100), X = Math.cos(spin) * R * 0.62, Y = y0 + Math.sin(spin) * R * 0.62;
      g.clear().fillStyle(C.plum, 0.2).fillEllipse(0, y0 + 22, R * 2.4, R * 2.35).fillStyle(0x8d95a8, 1).fillCircle(0, y0, R + 20).lineStyle(6, C.plum, 1).strokeCircle(0, y0, R + 20).fillStyle(col.GetColor(c.r, c.g, c.b), 1).fillCircle(0, y0, R).lineStyle(4, C.plum, 0.6).strokeCircle(0, y0, R).lineStyle(5, 0xffffff, 0.45);
      for (const o of [0, 2.1, 4.2]) g.beginPath().arc(0, y0, R * 0.62, spin + o, spin + o + 1.1).strokePath();
      bar.clear().lineStyle(20, C.plum, 1).lineBetween(X, Y, X + 50, Y - 74).lineStyle(12, 0xd9a066, 1).lineBetween(X, Y, X + 50, Y - 74).fillStyle(0xd9a066, 1).fillEllipse(X, Y, 44, 34).lineStyle(4, C.plum, 1).strokeEllipse(X, Y, 44, 34);
      bar.fillStyle(0xffffff, 1).fillRoundedRect(-200, 146, 400, 26, 13).fillStyle(0x7fcf74, 1).fillRoundedRect(-200, 146, Math.max(26, 400 * f), 26, 13).lineStyle(4, C.plum, 1).strokeRoundedRect(-200, 146, 400, 26, 13);
      art.forEach((a, i) => { const q = spin * 0.8 + i * TAU / art.length + 1.4; a.setPosition(Math.cos(q) * R * 0.45, y0 + Math.sin(q) * R * 0.45).setAlpha(1 - 0.65 * f); });
    };
    const add = (a: number) => { if (done >= need) return; done += a; if (done >= need) { say('Mmm, that smells good!'); this.won(); } };
    const angle = (q: Phaser.Input.Pointer) => { const c = g.getWorldTransformMatrix().transformPoint(0, y0); return Math.atan2(q.y - c.y, q.x - c.x); };
    const zone = this.add.zone(0, y0, R * 2 + 80, R * 2 + 60).setInteractive({ useHandCursor: true }), stop = () => { last = null; };
    zone.on('pointerdown', (q: Phaser.Input.Pointer) => { last = angle(q); }).on('pointerup', stop).on('pointerout', stop);
    zone.on('pointermove', (q: Phaser.Input.Pointer) => { if (!q.isDown || last === null) return; const a = angle(q), d = Phaser.Math.Angle.Wrap(a - last); last = a; spin = a; add(Math.min(0.9, Math.abs(d))); });
    p.add([g, ...art, bar, zone, hint, makeButton(this, 0, 240, 300, 80, 'Stir', () => { push = Math.min(push + 2, 6); sfx(this, 'mh_k_plop', 0.4); }, true, 32)]); say('Stir with your finger, round and round.'); draw();
    this.play = dt => { if (push > 0) { const a = Math.min(push, dt * 6); push -= a; spin += a; add(a); } draw(); };
  }

  /** What the village gives. Everything is already paid when this opens. */
  awards(p: AdvPrize): void {
    if (this.mover) this.endMove();
    const list: { key: string; text: string; size: number }[] = [{ key: iconKey('shop_coins_c'), text: `+${withCoin(p.coins)}`, size: 74 }, { key: iconKey('fruit_common'), text: p.fruit > 1 ? `${p.fruit} Mochi fruits` : 'A Mochi fruit', size: 64 },
      { key: PIXEL_EGGS[EGG_BY_TIER[p.egg]].key, text: p.egg ? `${RARITIES[p.egg].name} egg` : 'A mystery egg', size: 82 }];
    const H = 324 + list.length * 96, box = this.window(600, H, 'Thank you!'), calm = loadSettings().reduceMotion;
    const crew = p.crew.flatMap(u => game.state.mochi[u] ?? []);
    this.home = crew.length ? () => { this.tap(); this.invite(crew); } : () => this.goHome();
    box.add(fitText(this.txt(0, -H / 2 + 104, `${this.adv.title} is happy again.`, 25, CSS.shadow).setOrigin(0.5), { w: 520, h: 44 }));
    list.forEach((l, i) => {
      const y = -H / 2 + 186 + i * 96, g = this.add.graphics(); g.fillStyle(0xffffff, 0.75).fillRoundedRect(-250, y - 42, 500, 84, 24).lineStyle(3, C.honey, 1).strokeRoundedRect(-250, y - 42, 500, 84, 24);
      const im = this.add.image(-196, y, this.textures.exists(l.key) ? l.key : advKey('gem')), s = l.size / Math.max(im.width, im.height); im.setScale(calm ? s : 0);
      box.add([g, im, fitText(this.txt(-136, y, l.text, 28).setOrigin(0, 0.5), { w: 366, h: 60, wrap: true })]); if (!calm) this.tweens.add({ targets: im, scale: s, delay: 180 + i * 160, duration: 320, ease: 'Back.Out' });
    });
    box.add(makeButton(this, 0, H / 2 - 78, 320, 88, crew.length ? 'Next' : 'Go home', () => this.home?.(), true, 34));
  }
  private goHome(): void { this.home = undefined; this.tap(); this.close(); void this.adv.leave(); }
  /** The duplicates that came along may stay in the village for good. Back or "Everyone home" takes all of them home. */
  private invite(crew: Mochi[]): void {
    const rows = Math.ceil(crew.length / CELL.cols), H = 366 + rows * CELL.dy, box = this.window(620, H, 'Who moves in?'), go = new Set(crew.map(m => m.uid)), top = -H / 2;
    this.home = () => this.goHome();
    const label = () => yes.setLabel(go.size ? `${go.size} move${go.size > 1 ? '' : 's'} in` : 'Go home');
    box.add(fitText(this.txt(0, top + 128, `${this.adv.title} would love new neighbors! Ticked friends move there for good.`, 24, CSS.shadow).setOrigin(0.5), { w: 540, h: 70, wrap: true }));
    crew.forEach((m, i) => { const at = cellAt(i, crew.length); box.add(mochiCell(this, (x, y, s, size, color) => this.txt(x, y, s, size, color), at.x, top + 250 + at.y, m, RARITIES[m.tier].name, true, () => { this.tap(); if (!go.delete(m.uid)) go.add(m.uid); label(); return go.has(m.uid); })); });
    const yes = makeButton(this, 146, H / 2 - 74, 260, 88, '', () => { if (moveIn(game.state, [...go])) { game.commit(); game.save(); sfx(this, 'mh_sfx_pet_affection', 0.7); } this.goHome(); }, true, 32);
    box.add([makeButton(this, -146, H / 2 - 74, 260, 88, 'Everyone home', () => this.goHome(), false, 28), yes]); label();
  }
}
