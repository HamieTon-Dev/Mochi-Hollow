import Phaser from 'phaser';
import { game } from '../game/service.ts';
import { cookBonus, cooksFor, dishPrice, finishCook, hasNeeds, recipeOpen, sellFood, startCook, stock } from '../game/kitchen.ts';
import { CART, INGREDIENTS, itemName, recipesOf, type Recipe } from '../data/kitchen.ts';
import { bakeScore, dishSkill, GOLD, stirScore } from '../data/cooking.ts';
import { RARITIES } from '../data/rarity.ts';
import { speciesFor } from '../data/roster.ts';
import type { Mochi } from '../game/economy.ts';
import { num as fmt, withCoin } from './format.ts';
import { fitText, markFrame, setFitted } from './fit.ts';
import { iconKey } from './kitchenArt.ts';
import { C, CSS, FONT, makeButton } from './theme.ts';
import { idleKey, petFitScale, petOriginY, petReady, portraitKey, preparePixelArt, queuePixelPets } from '../core/pixelMochi.ts';

// The food cart window. game/kitchen.ts takes the ingredients and hands out the dish; this only plays the cooking.
export const KITCHEN_WINDOW_H = 1130;
export interface CookHost {
  txt(x: number, y: number, s: string, size?: number, color?: string, font?: string): Phaser.GameObjects.Text;
  tap(): void; chime(key: string): void; close(): void; toast(m: string): void; reduce: boolean; audit(where: string): void;
}

// cart pixels -> window units
const K = 2.25, X0 = -125.5 * K, Y0 = -497, cx = (x: number) => X0 + x * K, cy = (y: number) => Y0 + y * K;
const POT = { x: cx(220), y: cy(146) }, OVEN = { x: cx(46), y: cy(143) }, FEET = cy(165), HOME = cx(140), BY_POT = cx(172), BY_OVEN = cx(108);
const TURNS = 3, BAKE_MS = 5200;

export class CookWindow {
  private scene: Phaser.Scene;
  private p: Phaser.GameObjects.Container;
  private host: CookHost;
  private biome = game.biome;
  private cook?: Mochi;
  private pet?: Phaser.GameObjects.Sprite;
  private petScale = 1;
  private area!: Phaser.GameObjects.Container;
  private stage!: Phaser.GameObjects.Container;
  private fire!: Phaser.GameObjects.Image;
  private glow!: Phaser.GameObjects.Graphics;
  private counter!: Phaser.GameObjects.Image;
  private page = 0;
  private tick?: (dt: number) => void;
  private stirred = 0.5;
  private off: (() => void)[] = [];
  private cooking = false;

  constructor(scene: Phaser.Scene, panel: Phaser.GameObjects.Container, host: CookHost) {
    this.scene = scene; this.p = panel; this.host = host;
    panel.add(fitText(host.txt(0, -527, 'Mochi Food Cart', 42, CSS.hollow, FONT.display).setOrigin(0.5), { w: 420, h: 56 }));
    panel.add(makeButton(scene, 252, -527, 60, 54, '✕', () => { host.tap(); host.close(); }, false, 26));
    this.drawStage();
    this.area = scene.add.container(0, 0); panel.add(this.area);
    const list = cooksFor(game.state, this.biome), last = game.state.kitchen.lastCook;
    this.setCook(list.find(m => m.uid === last) ?? list[0]);
    const open = recipesOf(this.biome).filter(r => recipeOpen(game.state, r)).length;
    this.page = Math.max(0, Math.ceil(open / 3) - 1);
    this.menu();
    const beat = (_t: number, dt: number) => this.tick?.(Math.min(dt, 100));
    scene.events.on(Phaser.Scenes.Events.UPDATE, beat);
    panel.once(Phaser.GameObjects.Events.DESTROY, () => {
      scene.events.off(Phaser.Scenes.Events.UPDATE, beat); this.clean();
      const left = finishCook(game.state, 0);   // closed early: the dish is never lost
      if (left) { game.commit(); if (scene.sys.isActive()) host.toast(`${left.recipe.name} is in your bag`); }
    });
  }
  private get alive(): boolean { return this.p.active; }
  private clean(): void { this.off.forEach(f => f()); this.off = []; this.tick = undefined; }
  private clear(): Phaser.GameObjects.Container { this.clean(); this.area.removeAll(true); return this.area; }
  private text(x: number, y: number, s: string, size: number, color: string, w: number, h = size + 10, font: string = FONT.body, left = false): Phaser.GameObjects.Text {
    const t = fitText(this.host.txt(x, y, s, size, color, font).setOrigin(left ? 0 : 0.5, 0.5).setAlign(left ? 'left' : 'center'), { w, h, wrap: h > size * 1.9 });
    this.area.add(t); return t;
  }
  private icon(id: string, x: number, y: number, size: number, into: Phaser.GameObjects.Container = this.area): Phaser.GameObjects.Image {
    const im = this.scene.add.image(x, y, iconKey(id)).setScale(size / 64); into.add(im); return im;
  }
  private audit(where: string): void { this.scene.time.delayedCall(60, () => { if (this.alive) this.host.audit(where); }); }
  private wait(ms: number, fn: () => void): void { this.scene.time.delayedCall(ms, () => { if (this.alive) fn(); }); }

  // ------------------------------------------------------------ the cart and its cook
  private drawStage(): void {
    const s = this.scene, root = this.stage = s.add.container(0, 0), bg = s.add.graphics();
    bg.fillGradientStyle(0xbfe3ee, 0xbfe3ee, 0xf3f6df, 0xf3f6df, 1).fillRect(-284, -490, 568, 440);
    bg.fillStyle(0xa8d7c0, 1).fillEllipse(-150, -60, 268, 200).fillStyle(0x9ccf9f, 1).fillEllipse(140, -50, 288, 180).fillStyle(0xa6d077, 1).fillRect(-284, -60, 568, 140);
    bg.fillStyle(C.plumDeep, 0.2).fillEllipse(0, 62, 500, 34).lineStyle(5, C.plum, 1).strokeRect(-284, -490, 568, 570);
    const at = (key: string) => s.add.image(X0, Y0, iconKey(key)).setOrigin(0).setScale(K);
    this.fire = at('cart_open').setCrop(8, 98, 74, 78).setVisible(false);
    this.glow = s.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    this.counter = at('cart').setCrop(82, 157, 122, 30);   // drawn again in front of the Mochi
    root.add([bg, at('cart'), this.fire, this.glow, this.counter]);
    this.p.add(root);
    if (this.host.reduce) return;
    const e = s.time.addEvent({ delay: 900, loop: true, callback: () => { if (this.alive) this.puff(POT.x - 6, POT.y - 22, 0xffffff, 0.5); else e.remove(); } });
  }
  private puff(x: number, y: number, color: number, alpha: number): void {
    if (this.host.reduce) return;
    const o = this.scene.add.rectangle(x + Phaser.Math.Between(-12, 12), y, 9, 9, color, alpha); this.stage.add(o);
    this.scene.tweens.add({ targets: o, y: y - 54, scale: 2, alpha: 0, duration: 1300, onComplete: () => o.destroy() });
  }
  private setCook(m: Mochi | undefined): void {
    this.cook = m; this.pet?.destroy(); this.pet = undefined;
    if (!m) return;
    const art = speciesFor(this.biome, m.tier, m.index).art, show = () => {
      if (!this.alive || this.cook !== m || this.pet || !petReady(this.scene, art)) return;
      preparePixelArt(this.scene, [art]);
      const z = this.petScale = petFitScale(art, 132, 1.5);
      this.pet = this.scene.add.sprite(HOME, FEET, portraitKey(art)).setOrigin(0.5, petOriginY(art)).setScale(z);
      this.stage.add(this.pet); this.stage.bringToTop(this.counter);
      if (!this.host.reduce && this.scene.anims.exists(idleKey(art))) this.pet.play(idleKey(art));
    };
    if (petReady(this.scene, art)) { show(); return; }
    queuePixelPets(this.scene, [art]);
    this.scene.load.once(Phaser.Loader.Events.COMPLETE, show);
    if (!this.scene.load.isLoading()) this.scene.load.start();
  }
  private still(): void { if (this.pet) { this.scene.tweens.killTweensOf(this.pet); this.pet.setScale(this.petScale).setAngle(0).setY(FEET); } }
  private walk(x: number, then?: () => void): void {
    const pet = this.pet; this.still();
    if (!pet || this.host.reduce || Math.abs(pet.x - x) < 2) { pet?.setX(x); then?.(); return; }
    const n = Math.max(1, Math.round(Math.abs(pet.x - x) / 32));
    this.scene.tweens.add({ targets: pet, x, duration: 140 * n, onComplete: () => { if (this.alive) then?.(); } });
    this.scene.tweens.add({ targets: pet, y: FEET - 9, duration: 70, yoyo: true, repeat: n - 1 });
  }
  private hop(times = 1): void {
    const pet = this.pet, z = this.petScale; if (!pet || this.host.reduce) return;
    this.still();
    this.scene.tweens.add({ targets: pet, y: FEET - 20, scaleX: z * 0.95, scaleY: z * 1.07, duration: 150, ease: 'Quad.Out', yoyo: true, repeat: times - 1 });
  }

  // ------------------------------------------------------------ menu: cook, recipes, shelf
  private menu(): void {
    const s = game.state, a = this.clear(); this.cooking = false;
    this.fire.setVisible(false); this.glow.clear(); this.walk(HOME);
    const list = INGREDIENTS.filter(i => i.biome === this.biome), step = 560 / list.length;
    list.forEach((it, i) => { const x = -280 + step * i; this.icon(it.id, x + 24, 108, 42); this.text(x + 48, 108, fmt(stock(s, it.id)), 20, CSS.plum, step - 54, 28, FONT.body, true); });
    const cooks = cooksFor(s, this.biome), m = this.cook, at = cooks.findIndex(x => x.uid === m?.uid);
    const turn = (d: number) => { this.host.tap(); this.setCook(cooks[(at + d + cooks.length) % cooks.length]); this.menu(); };
    const arrows = [makeButton(this.scene, -252, 166, 60, 54, '‹', () => turn(-1), false, 30), makeButton(this.scene, 252, 166, 60, 54, '›', () => turn(1), false, 30)];
    arrows.forEach(b => b.setEnabled(cooks.length > 1)); a.add(arrows);
    this.text(0, 152, m ? `Cook: ${m.name}` : 'Hatch a Mochi first', 25, CSS.hollow, 420, 34, FONT.display);
    if (m) this.text(0, 183, `${RARITIES[m.tier].name}${cookBonus(m) ? ` · food sells for ${Math.round(cookBonus(m) * 100)}% more` : ''}`, 18, CSS.shadow, 420, 24);
    const all = recipesOf(this.biome), pages = Math.ceil(all.length / 3); this.page = Phaser.Math.Clamp(this.page, 0, pages - 1);
    all.slice(this.page * 3, this.page * 3 + 3).forEach((r, i) => this.card(r, 250 + i * 88));
    const dishes = Object.values(s.kitchen.foods).reduce((n, f) => n + f.length, 0);
    this.pager(pages, () => this.menu());
    a.add(makeButton(this.scene, 0, 519, 330, 60, `Sell food · ${fmt(dishes)} ready`, () => { this.host.tap(); this.page = 0; this.shelf(); }, false, 24));
    this.audit('kitchen menu');
  }
  private pager(pages: number, draw: () => void): void {
    const go = (d: number) => { this.host.tap(); this.page += d; draw(); };
    const prev = makeButton(this.scene, -232, 519, 100, 60, '‹', () => go(-1), false, 30), next = makeButton(this.scene, 232, 519, 100, 60, '›', () => go(1), false, 30);
    prev.setEnabled(this.page > 0); next.setEnabled(this.page < pages - 1); this.area.add([prev, next]);
  }
  private box(y: number, h: number, on: boolean): void {
    const g = this.scene.add.graphics();
    g.fillStyle(on ? 0xfffbef : C.creamDim, 1).fillRoundedRect(-282, y - h / 2, 564, h, 18).lineStyle(3, on ? C.honey : C.plum, on ? 1 : 0.35).strokeRoundedRect(-282, y - h / 2, 564, h, 18);
    markFrame(g, -282, y - h / 2, 564, h, 2); this.area.add(g);
  }
  private card(r: Recipe, y: number): void {
    const s = game.state, open = recipeOpen(s, r), can = open && !!this.cook && hasNeeds(s, r);
    this.box(y, 80, can);
    const pic = this.icon(r.id, -242, y, 66);
    if (!open) pic.setTint(0x6b5a70).setAlpha(0.55);
    this.text(-200, y - 19, open ? r.name : '???', 20, CSS.plum, open ? 198 : 320, 30, FONT.body, true);
    if (!open) { this.text(-200, y + 17, `Opens at biome level ${r.level}`, 19, CSS.shadow, 320, 26, FONT.body, true); return; }
    const ids = Object.entries(r.needs), w = Math.min(90, 330 / ids.length);
    ids.forEach(([id, n], i) => { const x = -200 + i * w; this.icon(id, x + 13, y + 18, 30); this.text(x + 31, y + 18, fmt(n), 18, stock(s, id) >= n ? CSS.mochi : '#a8434f', w - 34, 24, FONT.body, true); });
    this.text(66, y - 19, `Sells for ${withCoin(dishPrice(r, this.cook, 0))}`, 18, '#8a5a14', 132, 28);
    const b = makeButton(this.scene, 206, y, 136, 64, 'Cook', () => { this.host.tap(); this.start(r); }, true, 26);
    b.setEnabled(can); this.area.add(b);
  }
  private shelf(): void {
    const s = game.state, a = this.clear(), have = recipesOf(this.biome).filter(r => stock(s, r.id) > 0), per = 4, pages = Math.max(1, Math.ceil(have.length / per));
    this.page = Phaser.Math.Clamp(this.page, 0, pages - 1);
    this.text(0, 118, 'Sell food', 30, CSS.hollow, 500, 42, FONT.display);
    this.text(0, 155, have.length ? 'Sell it, or keep it for a bigger recipe.' : 'Nothing here yet. Cook something tasty!', 20, CSS.shadow, 540, 28);
    have.slice(this.page * per, this.page * per + per).forEach((r, i) => {
      const y = 214 + i * 74, f = s.kitchen.foods[r.id];
      this.box(y, 66, true); this.icon(r.id, -244, y, 56); this.text(-206, y, `${r.name} ×${f.length}`, 22, CSS.plum, 250, 30, FONT.body, true);
      a.add(makeButton(this.scene, 165, y, 216, 50, `Sell all · +${withCoin(f.reduce((n, x) => n + x, 0))}`, () => this.sell(r.id, undefined, () => this.shelf()), true, 20));
    });
    this.pager(pages, () => this.shelf());
    a.add(makeButton(this.scene, 0, 519, 330, 60, 'Back to recipes', () => { this.host.tap(); this.page = 0; this.menu(); }, false, 24));
    this.audit('kitchen shelf');
  }
  private sell(id: string, price: number | undefined, then: () => void): void {
    const c = sellFood(game.state, id, price); game.commit();
    this.host.chime('mh_k_coin'); this.host.toast(`+${withCoin(c)}`); then();
  }

  // ------------------------------------------------------------ cooking
  private start(r: Recipe): void {
    if (!this.cook || this.cooking) return;
    const res = startCook(game.state, r.id, this.cook.uid);
    if (!res.ok) { this.host.toast(res.why); this.menu(); return; }
    this.cooking = true; game.commit(); this.add(r);
  }
  private follow(move: (q: Phaser.Input.Pointer) => void, up: () => void): void {
    const inp = this.scene.input; inp.on('pointermove', move); inp.on('pointerup', up); inp.on('pointerupoutside', up);
    this.off.push(() => { inp.off('pointermove', move); inp.off('pointerup', up); inp.off('pointerupoutside', up); });
  }
  private heading(title: string, sub: string): Phaser.GameObjects.Text {
    this.text(0, 124, title, 32, CSS.hollow, 520, 44, FONT.display);
    return this.text(0, 166, sub, 24, CSS.plum, 540, 34);
  }
  /** 1. Everything goes in the pot: drag it, or just tap it. */
  private add(r: Recipe): void {
    const a = this.clear(), s = this.scene, ids = Object.entries(r.needs), gap = Math.min(160, 560 / ids.length); let left = ids.length;
    this.heading(r.name, 'Drag everything into the pot'); this.walk(BY_POT);
    const ring = s.add.graphics(); ring.lineStyle(6, C.honey, 1).strokeCircle(POT.x, POT.y, 50); a.add(ring);
    if (!this.host.reduce) s.tweens.add({ targets: ring, alpha: 0.25, duration: 520, yoyo: true, repeat: -1 });
    ids.forEach(([id, n], i) => {
      const x = (i - (ids.length - 1) / 2) * gap, y = 300, g = s.add.graphics();
      g.fillStyle(C.creamDim, 1).fillCircle(x, y, 56).lineStyle(3, C.plum, 0.5).strokeCircle(x, y, 56); a.add(g);
      this.text(x, y + 88, `${fmt(n)}\n${itemName(id)}`, 20, CSS.plum, gap - 8, 56);
      const im = this.icon(id, x, y, 92).setInteractive({ useHandCursor: true }); let from: { x: number; y: number } | null = null, moved = 0;
      const drop = () => {
        im.disableInteractive(); from = null; left--;
        const done = () => { im.destroy(); this.host.chime('mh_k_plop'); this.hop(); this.puff(POT.x, POT.y - 18, 0xfff0c0, 0.9); if (!left) { ring.destroy(); this.wait(350, () => this.stir(r)); } };
        if (this.host.reduce) { done(); return; }
        s.tweens.add({ targets: im, x: POT.x, duration: 340 });
        s.tweens.chain({ targets: im, tweens: [{ y: POT.y - 110, duration: 180, ease: 'Quad.Out' }, { y: POT.y, scale: 0.35, duration: 160, ease: 'Quad.In', onComplete: () => { if (this.alive) done(); } }] });
      };
      im.on('pointerdown', (q: Phaser.Input.Pointer) => { from = { x: q.x - im.x, y: q.y - im.y }; moved = 0; a.bringToTop(im); });
      this.follow(q => { if (!from) return; im.setPosition(q.x - from.x, q.y - from.y); moved = Math.max(moved, Math.hypot(im.x - x, im.y - y)); },
        () => { if (!from) return; if (moved < 12 || Phaser.Math.Distance.Between(im.x, im.y, POT.x, POT.y) < 130) drop(); else { from = null; s.tweens.add({ targets: im, x, y, duration: 200, ease: 'Back.Out' }); } });
    });
    this.audit('kitchen add');
  }
  /** 2. Stir the pot by drawing circles. Taps count too. */
  private stir(r: Recipe): void {
    const a = this.clear(), s = this.scene, pot = { x: 0, y: 290 }, bar = s.add.graphics();
    this.heading('Stir it up!', 'Draw circles with your finger');
    const bowl = s.add.image(0, 330, iconKey('bowl')).setScale(3.8), dip = s.add.ellipse(0, 0, 62, 20, 0xefd9ab);   // dip hides where the spoon goes into the batter
    const spoon = s.add.image(0, 0, iconKey('spoon')).setScale(3).setOrigin(0.26, 0.74).setCrop(0, 0, 64, 49), hit = s.add.zone(0, 310, 560, 270).setInteractive({ useHandCursor: true });
    a.add([bowl, spoon, dip, bar, hit]);
    let turn = 0, angle: number | null = null, at = 0, spun = 0, done = false; const t0 = s.time.now;
    const show = () => {
      const f = Math.min(1, turn / TURNS);
      const x = Math.cos(at) * 42, y = 316 + Math.sin(at) * 12 - x * 0.14; spoon.setPosition(x, y).setAngle(Math.cos(at) * 10); dip.setPosition(x, y + 4);
      if (!this.host.reduce) this.pet?.setAngle(Math.sin(at) * 7);
      bar.clear().fillStyle(C.plumDeep, 0.5).fillRoundedRect(-203, 487, 406, 26, 13).fillStyle(C.cream, 1).fillRoundedRect(-199, 491, 398, 18, 9);
      if (f > 0) bar.fillStyle(C.mint, 1).fillRoundedRect(-199, 491, Math.max(18, 398 * f), 18, 9);
    };
    const gain = (d: number) => {
      if (done) return;
      const before = Math.floor(turn * 2); turn += Math.abs(d) / (Math.PI * 2); at += d; show();
      if (Math.floor(turn * 2) > before) { this.puff(POT.x, POT.y - 20, 0xffffff, 0.8); this.host.chime('mh_k_plop'); }
      if (turn >= TURNS) { done = true; this.still(); this.stirred = stirScore((s.time.now - t0) / 1000); this.wait(350, () => this.bake(r)); }
    };
    show();
    const where = (q: Phaser.Input.Pointer) => { const m = this.p.getWorldTransformMatrix(); return Math.atan2(q.y - m.ty - pot.y, q.x - m.tx - pot.x); };
    hit.on('pointerdown', (q: Phaser.Input.Pointer) => { angle = where(q); spun = 0; });
    this.follow(q => { if (angle === null) return; const n = where(q), d = Phaser.Math.Clamp(Phaser.Math.Angle.Wrap(n - angle), -0.9, 0.9); angle = n; spun += Math.abs(d); gain(d); },
      () => {
        if (angle !== null && spun < 0.15) { const o = { v: 0 }; let was = 0; s.tweens.add({ targets: o, v: 1.6, duration: 220, onUpdate: () => { if (this.alive && !done) { gain(o.v - was); was = o.v; } } }); }
        angle = null;
      });
    this.audit('kitchen stir');
  }
  /** 3. Into the oven; take it out while the light is gold. It never burns. */
  private bake(r: Recipe): void {
    const a = this.clear(), s = this.scene, hint = this.heading('In the oven…', 'In it goes!');
    const g = s.add.graphics(), X = -240, W = 480, Y = 270; a.add(g);
    const btn = makeButton(s, 0, 400, 340, 96, 'Take it out!', () => out(), true, 34); btn.setEnabled(false); a.add(btn);
    let t = 0, going = false, done = false;
    const draw = () => {
      const f = Math.min(1, t / BAKE_MS), gold = f >= GOLD[0] && f <= GOLD[1];
      g.clear().fillStyle(C.plumDeep, 1).fillRoundedRect(X - 8, Y - 26, W + 16, 52, 26).fillStyle(0xf0dfbf, 1).fillRoundedRect(X, Y - 18, W, 36, 18);
      g.fillStyle(0xf3b34a, 0.45).fillRect(X + W * 0.42, Y - 18, W * 0.5, 36).fillStyle(C.honey, 1).fillRect(X + W * GOLD[0], Y - 18, W * (GOLD[1] - GOLD[0]), 36);
      g.fillStyle(gold ? 0xfff6c8 : C.cream, 1).lineStyle(5, C.plumDeep, 1).fillCircle(X + W * f, Y, 23).strokeCircle(X + W * f, Y, 23);
      this.glow.clear(); if (!going) return;
      const c = f < GOLD[0] ? 0xff8a3a : gold ? 0xffd84a : 0xd85a2a, k = 0.05 + 0.07 * Math.min(1, f / GOLD[0]) + (gold ? 0.03 : 0), rim = gold ? 78 : 66;
      for (let i = 1; i <= 8; i++) this.glow.fillStyle(c, k).fillEllipse(OVEN.x, OVEN.y, rim * 2 * i / 8, rim * 1.7 * i / 8);   // soft: brightest in the middle
    };
    const out = () => { if (done || !going) return; done = true; this.serve(r, dishSkill(this.stirred, bakeScore(Math.min(1, t / BAKE_MS)))); };
    draw(); this.fire.setVisible(true);
    this.walk(BY_OVEN, () => {
      this.hop(); this.wait(this.host.reduce ? 100 : 500, () => {
        this.fire.setVisible(false); this.host.chime('mh_sfx_place_decor'); going = true; btn.setEnabled(true);
        setFitted(hint, 'Take it out when the mark is in the gold', { w: 540, h: 34 });
        this.tick = dt => { t += dt; draw(); if (t >= BAKE_MS) out(); };
      });
    });
    this.audit('kitchen bake');
  }
  /** 4. Ding! The dish is in the bag and saved before the Mochi shows it off. */
  private serve(r: Recipe, skill: number): void {
    const res = finishCook(game.state, skill); if (!res) { this.menu(); return; }
    game.commit(); this.clear(); this.host.chime('mh_k_ding'); this.fire.setVisible(true); this.glow.clear();
    this.text(0, 290, 'Ding! It is ready!', 40, CSS.hollow, 520, 60, FONT.display);
    const dish = this.icon(r.id, OVEN.x, OVEN.y, 40, this.stage), end = () => { dish.destroy(); this.result(r, res.price, skill); };
    if (this.host.reduce) { dish.setPosition(HOME, FEET - 30).setScale(1.2); this.walk(HOME); this.wait(700, end); return; }
    this.wait(250, () => {
      this.walk(HOME, () => { this.fire.setVisible(false); this.hop(3); this.wait(1100, end); });
      this.scene.tweens.add({ targets: dish, x: HOME, y: cy(160), scale: 1.2, duration: 560, ease: 'Back.Out', onComplete: () => { if (dish.active) this.scene.tweens.add({ targets: dish, y: cy(104), scale: 1.6, duration: 300, ease: 'Back.Out' }); } });
      for (let i = 0; i < 8; i++) this.wait(600 + i * 100, () => this.puff(HOME + Phaser.Math.Between(-70, 70), cy(100), [0xffe28a, 0xffb6c9, 0xffffff][i % 3], 1));
    });
  }
  private result(r: Recipe, price: number, skill: number): void {
    const a = this.clear(), s = this.scene, stars = skill >= 0.9 ? 3 : skill >= 0.55 ? 2 : 1, extra = Math.round(skill * CART.skillBonus * 100), layer = this.area;
    this.p.bringToTop(layer);
    const g = s.add.graphics(), rays = s.add.graphics({ x: 0, y: -105 });
    g.fillStyle(C.plumDeep, 0.55).fillRoundedRect(-300, -KITCHEN_WINDOW_H / 2, 600, KITCHEN_WINDOW_H, 40).fillStyle(0xfffbef, 1).fillRoundedRect(-250, -330, 500, 670, 40).lineStyle(6, C.honey, 1).strokeRoundedRect(-250, -330, 500, 670, 40);
    g.setInteractive(new Phaser.Geom.Rectangle(-300, -KITCHEN_WINDOW_H / 2, 600, KITCHEN_WINDOW_H), Phaser.Geom.Rectangle.Contains);
    markFrame(g, -250, -330, 500, 670, 8);
    rays.fillStyle(C.honey, 0.28); for (let i = 0; i < 12; i++) rays.slice(0, 0, 138, i * Math.PI / 6, i * Math.PI / 6 + 0.26).fillPath();
    a.add([g, rays]);
    this.text(0, -284, `${this.cook?.name ?? 'Your Mochi'} made`, 24, CSS.shadow, 440, 34);
    this.text(0, -242, `${r.name}!`, 40, CSS.hollow, 450, 56, FONT.display);
    const pic = this.icon(r.id, 0, -105, 192);
    if (!this.host.reduce) { pic.setScale(1); s.tweens.add({ targets: pic, scale: 3, duration: 420, ease: 'Back.Out' }); s.tweens.add({ targets: rays, angle: 360, duration: 15000, repeat: -1 }); }
    this.text(0, 56, '★'.repeat(stars) + '☆'.repeat(3 - stars), 44, '#d99a2b', 300, 60);
    this.text(0, 102, ['Tasty!', 'Very tasty!', 'Perfect!'][stars - 1] + (extra ? ` Cooked so well it sells for ${extra}% more.` : ''), 20, CSS.shadow, 440, 30);
    this.text(0, 144, `Sells for ${withCoin(price)}`, 30, '#8a5a14', 440, 42);
    a.add([makeButton(s, 0, 212, 420, 76, `Sell it · earn ${withCoin(price)}`, () => this.sell(r.id, price, () => this.menu()), true, 30),
      makeButton(s, 0, 290, 420, 60, 'Keep it for a recipe', () => { this.host.tap(); this.menu(); }, false, 24)]);
    this.audit('kitchen result');
  }
}
