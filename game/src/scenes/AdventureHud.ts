// Over an adventure: the task card, Pause, the joystick, the button of a final job with its little game, and the awards.
import Phaser from 'phaser';
import { sfx } from '../core/sfx.ts';
import { loadSettings } from '../core/settings.ts';
import { TASKS } from '../data/adventures.ts';
import { RARITIES } from '../data/rarity.ts';
import { EGG_BY_TIER, PIXEL_EGGS } from '../core/pixelMochi.ts';
import type { AdvPrize } from '../game/adventures.ts';
import { fitText, setFitted } from '../ui/fit.ts';
import { withCoin } from '../ui/format.ts';
import { iconKey } from '../ui/kitchenArt.ts';
import { advKey } from '../world/visitors.ts';
import { C, CSS, makeButton } from '../ui/theme.ts';
import type { AdventureScene } from './AdventureScene.ts';
import { WalkHud } from './WalkHud.ts';

const TAU = Math.PI * 2;
export class AdventureHud extends WalkHud {
  /** Which task the little game belongs to. */
  private gameOf = -1;
  /** Set while the awards are shown: leaves for the map. */
  private home?: () => void;
  constructor() { super('AdvHud'); }
  private get adv(): AdventureScene { return this.scene.get('Adventure') as AdventureScene; }

  create(): void { this.home = undefined; this.gameOf = -1; this.setup(this.adv.title, this.adv.lines()); this.audit('adventure'); }
  protected onAct(): void { this.startGame(this.adv.job); }
  update(_t: number, delta: number): void {
    const a = this.adv; if (!a.map || !a.sys.isActive()) return;
    this.paintLines(a.lines()); this.showAct(a.job >= 0 ? TASKS[a.map.tasks[a.job].kind].make! : null);
    this.play?.(Math.min(delta, 50) / 1000);
  }

  // ---------------------------------------------------------------- windows
  protected close(): void { super.close(); this.gameOf = -1; }
  /** Android Back and Esc: closes one thing at a time. */
  handleBack(): boolean { if (this.home) this.home(); else if (this.mover) this.endMove(); else if (this.modal) this.close(); else this.openPause(); return true; }
  protected openPause(): void {
    if (this.home) return;
    const p = this.window(560, 560, 'Paused'), go = (y: number, label: string, fn: () => void, main = false) => p.add(makeButton(this, 0, y, 430, 78, label, () => { this.tap(); fn(); }, main, 28));
    go(-150, 'Keep going', () => this.close(), true);
    go(-56, 'Move the joystick', () => this.moveStick());
    go(38, 'Go home, finish later', () => { this.close(); void this.adv.leave(); }); go(132, 'Give up this adventure', () => this.askGiveUp());
    p.add(fitText(this.txt(0, 222, 'Your steps are kept, also when you close the game.', 20, CSS.shadow).setOrigin(0.5), { w: 480, h: 50, wrap: true }));
  }
  private askGiveUp(): void {
    const p = this.window(540, 340, 'Give up?');
    p.add([fitText(this.txt(0, -40, 'The village will find other help. You get no awards.', 25).setOrigin(0.5), { w: 460, h: 80, wrap: true }),
      makeButton(this, -122, 90, 220, 76, 'Give up', () => { this.tap(); this.close(); void this.adv.leave(true); }, false, 27), makeButton(this, 122, 90, 220, 76, 'Keep going', () => { this.tap(); this.close(); }, true, 27)]);
  }

  // ---------------------------------------------------------------- the little games
  private startGame(i: number): void {
    const t = this.adv.map.tasks[i]; if (!t || this.modal) return;
    if (TASKS[t.kind].game === 'stir') this.stir(t.items.length); else this.hammer(TASKS[t.kind].make!, () => this.won());
    this.gameOf = i;
  }
  private won(): void { const i = this.gameOf; sfx(this, 'mh_k_ding', 0.8); this.time.delayedCall(700, () => { if (this.gameOf !== i || i < 0) return; this.close(); this.adv.finishJob(i); }); }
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
    const list: { key: string; text: string; size: number; frame?: number }[] = [{ key: iconKey('shop_coins_c'), text: `+${withCoin(p.coins)}`, size: 74 }, { key: iconKey('fruit_common'), text: p.fruit > 1 ? `${p.fruit} Mochi fruits` : 'A Mochi fruit', size: 64 },
      { key: PIXEL_EGGS[EGG_BY_TIER[p.egg]].key, text: p.egg ? `${RARITIES[p.egg].name} egg` : 'A mystery egg', size: 82 }, ...(p.pack !== undefined ? [this.packRow(p.pack)] : [])];
    const H = 324 + list.length * 96, box = this.window(600, H, 'Thank you!'), calm = loadSettings().reduceMotion;
    this.home = () => { this.home = undefined; this.tap(); this.close(); void this.adv.leave(); };
    box.add(fitText(this.txt(0, -H / 2 + 104, `${this.adv.title} is happy again.`, 25, CSS.shadow).setOrigin(0.5), { w: 520, h: 44 }));
    list.forEach((l, i) => {
      const y = -H / 2 + 186 + i * 96, g = this.add.graphics(); g.fillStyle(0xffffff, 0.75).fillRoundedRect(-250, y - 42, 500, 84, 24).lineStyle(3, C.honey, 1).strokeRoundedRect(-250, y - 42, 500, 84, 24);
      const im = this.add.image(-196, y, this.textures.exists(l.key) ? l.key : advKey('gem'), l.frame), s = l.size / Math.max(im.width, im.height); im.setScale(calm ? s : 0);
      box.add([g, im, fitText(this.txt(-136, y, l.text, 28).setOrigin(0, 0.5), { w: 366, h: 60, wrap: true })]); if (!calm) this.tweens.add({ targets: im, scale: s, delay: 180 + i * 160, duration: 320, ease: 'Back.Out' });
    });
    box.add(makeButton(this, 0, H / 2 - 78, 320, 88, 'Go home', () => this.home?.(), true, 34));
  }
}
