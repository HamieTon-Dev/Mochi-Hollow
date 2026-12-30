// What lies over any place the player walks through with the joystick: the card with what to do, Pause, the job button, speech lines and windows.
// Used by the villages (AdventureHud) and by Paradise Island (IsleHud).
import { tr } from '../core/i18n.ts';
import type { TipId } from '../data/tips.ts';
import { markTip, stopTips, tipDue } from '../game/tips.ts';
import { fillTip, TIP_H, TIP_W } from '../ui/firstTip.ts';
import Phaser from 'phaser';
import { Joystick, StickMover } from '../ui/stick.ts';
import { sfx, tapSfx } from '../core/sfx.ts';
import { areaDef, landDef, landKey, type LandId } from '../data/lands.ts';
import { biomeDef } from '../data/biomes.ts';
import { loadSettings } from '../core/settings.ts';
import { withCoin } from '../ui/format.ts';
import { heartKey, iconKey } from '../ui/kitchenArt.ts';
import { PLACES } from '../data/isle.ts';
import { areaOpen, landCalls, type EggGoal, type LandGift } from '../game/lands.ts';
import { askReady, askWaiting, storyDone } from '../game/isle.ts';
import { game } from '../game/service.ts';
import { advKey } from '../world/visitors.ts';
import { view } from '../core/settings.ts';
import { auditOverlaps, fitText, markFrame, setFitted } from '../ui/fit.ts';
import { C, card, CSS, FONT, makeButton, panel, tint, type Button } from '../ui/theme.ts';
import { jelly, jellyDisc, LOOK, type JellyLook } from '../ui/jelly.ts';
import type { HudScene } from './HudScene.ts';
import { aPack } from '../data/cards.ts';
import { packFrames, packKey, queueCardArt } from '../ui/cardArt.ts';

export const CW = 404;
/** Words on see-through jelly wear a cream stroke this wide, so they stay easy to read over the world. It makes a text that much wider and higher: the box of such words gets as much more room, and they stay the size they were. */
export const HALO = 5;
/** The round frame of the one who speaks: a disc of jelly in their colour, solid, with a soft shine behind them. */
export const FACE: JellyLook = { body: 1, rim: 5, drop: 7, shine: 0.5 };
/** A line somebody says, over the world: nearly solid like a window, with the rim and the shadow of a button. */
const BUBBLE: JellyLook = { rim: 4, drop: 7 };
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
  protected tap = () => tapSfx(this);
  /** A window, or a board that stays nearly solid because several lines of words lie on it: jelly in the colour of the windows. */
  protected board(x: number, y: number, w: number, h: number, r: number, look: JellyLook = {}): Phaser.GameObjects.Graphics {
    const g = this.add.graphics(); panel(g, x, y, w, h, r, look); markFrame(g, x, y, w, h, 6); return g;
  }
  /** A piece lying over the world the player walks through: see-through jelly in the player's colour, like the bars of the town. Words on it wear a cream stroke (HALO). */
  protected glass(x: number, y: number, w: number, h: number, r: number): Phaser.GameObjects.Graphics {
    const g = this.add.graphics(); jelly(g, x, y, w, h, r, tint().fill, LOOK.glass); markFrame(g, x, y, w, h, 6); return g;
  }
  /** A row of a gift window: a card of jelly with a rim of honey gold. */
  protected prize(x: number, y: number, w: number, h: number): Phaser.GameObjects.Graphics { const g = this.add.graphics(); card(g, x, y, w, h, 24, undefined, { edge: C.honey }); return g; }
  protected abstract openPause(): void;
  /** What the job button does. */ protected abstract onAct(): void;

  /** A row of a gift window for a card pack that was won. */
  /** What somebody of an adventure place gave. Already paid. */
  protected landGift(g: LandGift, title: string, line: string): void {
    const list: { key: string; text: string; size: number; frame?: number }[] = [...(g.hearts ? [{ key: heartKey(this), text: g.hearts === 1 ? tr('+1 Heart') : tr`+${g.hearts} Hearts`, size: 58 }] : []), ...(g.coins ? [{ key: iconKey('shop_coins_c'), text: `+${withCoin(g.coins)}`, size: 72 }] : []), ...(g.fruit ? [{ key: iconKey('fruit_common'), text: g.fruit > 1 ? tr`${g.fruit} Mochi fruits` : tr('A Mochi fruit'), size: 62 }] : []),
      ...(g.pack !== undefined ? [this.packRow(g.pack)] : []), ...(g.keepsake ? [{ key: iconKey('fruit_common'), text: tr`Keepsake: ${g.keepsake.name}`, size: 0 }] : []), ...(g.egg ? [{ key: landKey(`egg_${g.egg}`), text: game.state.biomes[landDef(g.egg).home]?.unlocked ? tr`${landDef(g.egg).egg}! Hatch it in ${biomeDef(landDef(g.egg).home).name}.` : tr`${landDef(g.egg).egg}! It waits in your bag for ${biomeDef(landDef(g.egg).home).name}.`, size: 80 }] : [])];
    const say = g.keepsake?.say ?? (g.egg ? tr`A Mochi of ${landDef(g.egg).name} sleeps inside. It will come to live with you in ${biomeDef(landDef(g.egg).home).name}.` : line), H = 390 + list.length * 94, p = this.window(600, H, g.keepsake ? tr('Best friends!') : title), calm = loadSettings().reduceMotion; sfx(this, 'mh_sfx_discover', 0.7);
    p.add(fitText(this.txt(0, -H / 2 + 134, say, 24, CSS.shadow).setOrigin(0.5), { w: 530, h: 100, wrap: true }));
    list.forEach((l, i) => {
      const y = -H / 2 + 244 + i * 94, b = this.prize(-250, y - 41, 500, 82);
      const im = this.add.image(-196, y, l.size ? l.key : heartKey(this), l.size ? l.frame : undefined), z = (l.size || 50) / Math.max(im.width, im.height); im.setScale(calm ? z : 0); p.add([b, im, fitText(this.txt(-136, y, l.text, 28).setOrigin(0, 0.5), { w: 366, h: 66, wrap: true })]); if (!calm) this.tweens.add({ targets: im, scale: z, delay: 160 + i * 150, duration: 320, ease: 'Back.Out' });
    });
    p.add(makeButton(this, 0, H / 2 - 72, 300, 86, tr('Lovely!'), () => { this.tap(); this.close(); }, true, 34)); this.audit('gift');
  }
  protected packRow(kind: number): { key: string; text: string; size: number; frame?: number } { const ok = this.textures.exists(packKey(kind)); return { key: ok ? packKey(kind) : advKey('gem'), frame: ok && packFrames(kind) > 1 ? 0 : undefined, text: tr`${aPack(kind)}. It waits in Mochi Cards.`, size: 78 }; }
  protected setup(title: string, lines: Line[]): void {
    if (!queueCardArt(this) && !this.load.isLoading()) this.load.start();
    this.modal = undefined; this.mover = undefined; this.play = undefined; this.bubble = undefined; this.low = false; this.card = undefined as unknown as Phaser.GameObjects.Container;
    this.stick = new Joystick(this);
    this.pause = makeButton(this, 0, 0, 132, 62, tr('Pause'), () => { this.tap(); this.openPause(); }, false, 24);
    this.act = makeButton(this, 0, 0, 300, 84, tr('Go'), () => { this.tap(); this.onAct(); }, true, 32); this.act.setVisible(false);
    this.buildCard(title, lines);
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this); this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this));
  }
  protected buildCard(title: string, lines: Line[]): void {
    this.card?.destroy(); this.rows = []; this.cardH = 62 + lines.length * 38;
    this.card = this.add.container(0, 0, [this.glass(0, 0, CW, this.cardH, 28), fitText(this.txt(CW / 2, 30, title, 27, CSS.hollow, FONT.display).setOrigin(0.5).setStroke(CSS.cream, HALO), { w: CW - 40 + HALO, h: 38 + HALO })]);
    lines.forEach((_, i) => { const mark = this.add.graphics({ x: 34, y: 70 + i * 38 }), text = this.txt(58 - HALO / 2, 70 + i * 38, '', 23).setOrigin(0, 0.5).setStroke(CSS.cream, HALO); this.card.add([mark, text]); this.rows.push({ mark, text, sig: '' }); });
    this.paintLines(lines); this.layout();
  }
  protected get rowCount(): number { return this.rows.length; }
  protected paintLines(lines: Line[]): void {
    lines.forEach((l, i) => {
      const r = this.rows[i], sig = l.text + l.done; if (!r || r.sig === sig) return;
      r.sig = sig; setFitted(r.text, l.text, { w: CW - 82 + HALO, h: 34 + HALO }); r.text.setColor(l.done ? '#4d7a45' : CSS.plum);
      r.mark.clear(); jellyDisc(r.mark, 0, 0, 13, l.done ? C.leaf : 0xffffff); if (l.done) r.mark.lineStyle(4, C.plum, 1).beginPath().moveTo(-6, 0).lineTo(-1, 6).lineTo(7, -6).strokePath();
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
    const b = this.bubble = this.add.container(0, 0, [this.board(-x / 2, -h / 2, x, h, 24, BUBBLE), t]); this.layout();
    this.tweens.add({ targets: b, alpha: 0, delay: 3800, duration: 300, onComplete: () => { b.destroy(); if (this.bubble === b) this.bubble = undefined; } });
  }

  // ---------------------------------------------------------------- windows
  protected window(w: number, h: number, title: string, low = false): Phaser.GameObjects.Container {
    this.modal?.destroy(); this.size = { w, h }; this.low = low; const dim = this.add.rectangle(0, 0, 10, 10, C.plumDeep, low ? 0.25 : 0.6).setOrigin(0).setInteractive();
    const panel = this.add.container(0, 0, [this.board(-w / 2, -h / 2, w, h, 40)]); if (title) panel.add(fitText(this.txt(0, -h / 2 + 52, title, 40, CSS.hollow, FONT.display).setOrigin(0.5), { w: w - 70, h: 58 }));
    this.modal = this.add.container(0, 0, [dim, panel]).setDepth(100); this.layout(); this.audit(title || 'window'); return panel;
  }
  /** A first-time card (data/tips.ts), if it was not read yet. `then` opens what it introduces. */
  protected tip(id: TipId, then?: () => void): boolean {
    const s = game.state; if (this.modal || this.mover || !tipDue(s, id)) return false;
    markTip(s, id); game.save(); const p = this.window(TIP_W, TIP_H, '');
    fillTip(this, p, id, { txt: (x, y, t, size, color, font) => this.txt(x, y, t, size, color, font), tap: this.tap, done: () => { this.close(); then?.(); }, skipAll: () => { stopTips(s); game.save(); this.close(); then?.(); } }); this.audit(`tip ${id}`); return true;
  }
  protected close(): void { this.modal?.destroy(); this.modal = undefined; this.play = undefined; this.low = false; }
  protected moveStick(): void {
    this.close(); this.stick.setVisible(false); this.mover = new StickMover(this, () => ({ w: this.scale.width, h: this.scale.height, inset: this.inset }), this.tap, () => this.endMove()); this.audit('move joystick');
  }
  protected endMove(): void { this.mover?.destroy(); this.mover = undefined; this.stick.setVisible(true); this.layout(); }

  /** The signpost: the places of this land with the way there, and what earns its eggs. */
  protected signPost(land: LandId, here: string, go: (area: string) => void, eggs: EggGoal[]): void {
    const L = landDef(land), places = land === 'isle' ? PLACES : [], n = places.length, H = 420 + n * 72 + eggs.length * 46, p = this.window(620, H, L.name), s = game.state, have = s.isle.hearts, top = -H / 2 + 128;
    places.forEach((pl, i) => {
      const y = top + i * 72, at = pl.id === here, open = pl.id === 'beach' || areaOpen(s, areaDef(pl.id)), calls = pl.id === 'beach' ? !storyDone(s) || !!askWaiting(s) || askReady(s) : open && landCalls(s, areaDef(pl.id)), g = this.add.graphics();
      card(g, -275, y - 31, 550, 62, 20, at ? C.leaf : undefined, open ? {} : { rim: 1.5, shine: 0.2 });   // a place that still sleeps: a thin rim and hardly a shine
      p.add([g, fitText(this.txt(calls ? -212 : -252, y, pl.name, 25).setOrigin(0, 0.5), { w: calls ? 280 : 320, h: 40 })]); if (calls) p.add(this.add.image(-240, y, advKey('bang')).setDisplaySize(26, 38));
      if (open && !at) p.add(makeButton(this, 196, y, 136, 52, tr('Go'), () => { this.tap(); go(pl.id); }, true, 24)); else p.add(fitText(this.txt(252, y, at ? tr('You are here') : `${Math.min(have, pl.hearts)}/${pl.hearts} ♥`, 23, at ? '#4d7a45' : CSS.shadow).setOrigin(1, 0.5), { w: 170, h: 36 }));
    });
    const y0 = top + n * 72 + 34, got = s.landEggs[land] ?? 0, egg = this.add.image(-226, y0 + 100, landKey(`egg_${land}`)); egg.setScale(118 / egg.height);
    p.add([fitText(this.txt(0, y0 - 24, tr`${L.egg}s found: ${got} of 4`, 27, CSS.hollow, FONT.display).setOrigin(0.5), { w: 540, h: 40 }), egg]);
    eggs.forEach((g, i) => { const y = y0 + 30 + i * 46, ok = g.have >= g.of, m = this.add.graphics(); jellyDisc(m, -138, y, 12, ok ? C.leaf : 0xffffff); p.add([m,fitText(this.txt(-114, y, g.text, 22, ok ? '#4d7a45' : CSS.plum).setOrigin(0, 0.5), { w: 290, h: 34 }), fitText(this.txt(272, y, `${Math.min(g.have, g.of)}/${g.of}`, 22, ok ? '#4d7a45' : CSS.shadow).setOrigin(1, 0.5), { w: 84, h: 34 })]); });
    p.add(fitText(this.txt(0, y0 + 30 + eggs.length * 46, tr('Each goal lays one egg with a Mochi that lives only here.'), 20, CSS.shadow).setOrigin(0.5), { w: 540, h: 32 })); p.add(makeButton(this, 0, H / 2 - 58, 240, 76, tr('Close'), () => { this.tap(); this.close(); }, true, 29)); this.audit('sign');
  }

  /** An arrow runs along a board: tap while it is over the nail. Three good hits; a miss costs nothing. */
  protected hammer(title: string, won: () => void): void {
    const p = this.window(600, 560, title), W = 460, g = this.add.graphics(), lamps = this.add.graphics(), hint = this.txt(0, -168, '', 24, CSS.shadow).setOrigin(0.5), speed = [0.62, 0.78, 0.95], wide = 0.1; let at = 0, dir = 1, hits = 0, nail = 0.5, shake = 0;
    const say = (s: string) => setFitted(hint, s, { w: 500, h: 60, wrap: true }), draw = () => {
      const dx = shake > 0 ? Math.sin(shake * 60) * 5 : 0, X = -W / 2 + W * nail + dx, M = -W / 2 + W * at;
      g.clear().fillStyle(0xc98d55, 1).fillRoundedRect(-W / 2 + dx, -62, W, 92, 16).lineStyle(4, C.plum, 1).strokeRoundedRect(-W / 2 + dx, -62, W, 92, 16).lineStyle(3, 0xa56f3e, 0.7); for (const y of [-38, -14, 10]) g.lineBetween(-W / 2 + 18 + dx, y, W / 2 - 18 + dx, y + 3);
      if (hits < 3) g.fillStyle(0x7fcf74, 0.75).fillRoundedRect(X - W * wide, -56, W * wide * 2, 80, 12).fillStyle(0x6b6178, 1).fillRect(X - 4, -46, 8, 34).fillRoundedRect(X - 16, -54, 32, 10, 4);
      g.fillStyle(C.plum, 1).fillTriangle(M - 17, -104, M + 17, -104, M, -72).fillStyle(0xffd65a, 1).fillTriangle(M - 10, -99, M + 10, -99, M, -81).lineStyle(4, C.plum, 0.6).lineBetween(M, -70, M, 26);
    };
    // the three lamps of the good hits: drops of jelly, painted anew only when a hit is made (the board above is painted every frame and stays plain)
    const light = () => { lamps.clear(); for (let i = 0; i < 3; i++) jellyDisc(lamps, -44 + i * 44, 68, 15, i < hits ? 0x7fcf74 : 0xffffff); };
    const hit = () => {
      if (hits >= 3) return;
      if (Math.abs(at - nail) > wide + 0.015) { sfx(this, 'mh_sfx_ui_tap', 0.4); say(tr('Almost! Try again.')); return; }
      hits++; light(); shake = 0.25; sfx(this, 'mh_k_plop', 0.9, 'sound', -300 + hits * 150); if (hits === 3) { say(tr('Good as new!')); won(); } else { say(tr('Bonk! Well hit.')); nail = 0.18 + Math.random() * 0.64; }
    };
    p.add([g, lamps, hint, makeButton(this, 0, 172, 320, 100, tr('Hit!'), hit, true, 40)]); say(tr('Tap Hit while the arrow is over the nail.')); draw(); light();
    this.play = dt => { if (hits < 3) { at += dir * dt * speed[hits]; if (at > 1) { at = 1; dir = -1; } if (at < 0) { at = 0; dir = 1; } } shake = Math.max(0, shake - dt); draw(); };
  }
}
