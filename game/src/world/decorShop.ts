// The Decoration shop on the map (the owner's design, 2026-12-22): its hut, the Decorator who sells there, and the decorations bought from him.
// Pure presentation: the rules are in game/decorShop.ts, the drawings and their frames in data/decorShop.ts (made by tools/make_decor_shop.py).
import { oval } from '../core/ovals.ts';
import { tr } from '../core/i18n.ts';
import { hourAt } from '../game/daytime.ts';
import { HUT_COUNTER, HUT_STAND, shopSide } from '../game/goals.ts';
import { game } from '../game/service.ts';
import Phaser from 'phaser';
import { DECORATOR_ART, SHOP_CELL, SHOP_DECOR, shopDecor, type ShopDecor } from '../data/decorShop.ts';
import { CSS, FONT } from '../ui/theme.ts';
import { WORLD_SCALE } from './layout.ts';
import type { Pt } from './nav.ts';
import type { Lamp } from './sky.ts';

const DIR = 'assets/mochi_hollow/world/';
export const DECORATOR_KEY = 'mh_ds_decorator';
export const shopSheet = (biome: string) => `mh_ds_${biome}`, hutKey = (biome: string) => `mh_ds_hut_${biome}`, stripKey = (id: string, day = false) => `mh_dsa_${id}${day ? '_day' : ''}`;

/** Asks for the shop's pictures of one biome, and for the strips of the animated decorations named. True when something was asked for and still has to come. */
export function queueDecorShop(scene: Phaser.Scene, biome: string, ids: readonly string[] = []): boolean {
  if (!SHOP_DECOR[biome]) return false;
  let asked = false;
  const sheet = (key: string, file: string, size: number) => { if (!scene.textures.exists(key)) { scene.load.spritesheet(key, DIR + file, { frameWidth: size, frameHeight: size }); asked = true; } };
  sheet(shopSheet(biome), `decor_shop/${biome}.png`, SHOP_CELL); sheet(DECORATOR_KEY, 'decor_shop/decorator_128px.png', 128);
  if (!scene.textures.exists(hutKey(biome))) { scene.load.image(hutKey(biome), `${DIR}decor_shop/hut_${biome}.png`); asked = true; }
  for (const id of ids) { const d = shopDecor(id); if (!d?.anim || d.biome !== biome) continue; sheet(stripKey(id), `decor_anim/${id}.png`, SHOP_CELL); if (d.anim.dayN) sheet(stripKey(id, true), `decor_anim/${id}_day.png`, SHOP_CELL); }
  return asked;
}
/** Pixel drawings stay crisp. */
export function crispDecorShop(scene: Phaser.Scene): void { for (const k of scene.textures.getTextureKeys()) if (k.startsWith('mh_ds')) scene.textures.get(k).setFilter(Phaser.Textures.FilterMode.NEAREST); }
/** Another biome's shop pictures go: only one town's are ever in memory. */
export function dropOtherDecorShop(scene: Phaser.Scene, biome: string): void {
  for (const k of scene.textures.getTextureKeys()) {
    if (!k.startsWith('mh_ds') || k === DECORATOR_KEY || k === shopSheet(biome) || k === hutKey(biome)) continue;
    if (k.startsWith('mh_dsa_') && shopDecor(k.slice(7).replace(/_day$/, ''))?.biome === biome) continue;
    scene.textures.remove(k);
  }
}
/** Is everything there to draw this decoration? */
export const shopArtReady = (scene: Phaser.Scene, d: ShopDecor & { biome: string }): boolean => scene.textures.exists(shopSheet(d.biome)) && (!d.anim || (scene.textures.exists(stripKey(d.id)) && (!d.anim.dayN || scene.textures.exists(stripKey(d.id, true)))));

/** How large the 80 px drawing of a decoration stands on the map, and the hut's 128 px drawing. */
export const SHOP_DECOR_SCALE = 2 * WORLD_SCALE, HUT_SCALE = 2.2 * WORLD_SCALE, DECORATOR_SCALE = 0.95;
const INK = 0x4a3550;

/** One decoration from the shop, standing somewhere: on the map, or in a window. It moves, glows at night or shows the time, as its drawing asks. */
export class ShopDecorView {
  readonly im: Phaser.GameObjects.Sprite;
  private over?: Phaser.GameObjects.Sprite; private hands?: Phaser.GameObjects.Graphics;
  private shown = ''; private next = 0; private begun = -1; private readonly phase = Math.random() * 40;
  private readonly x: number; private readonly y: number; private readonly k: number; private readonly still: boolean;
  readonly def: ShopDecor & { biome: string };
  constructor(scene: Phaser.Scene, x: number, y: number, def: ShopDecor & { biome: string }, still: boolean, k = SHOP_DECOR_SCALE) {
    this.def = def; this.x = x; this.y = y; this.k = k; this.still = still;
    const a = def.anim, strip = a && scene.textures.exists(stripKey(def.id));
    this.im = scene.add.sprite(x, y, strip ? stripKey(def.id) : shopSheet(def.biome), strip ? a.rest : def.cell).setOrigin(0.5, def.base).setScale(k);
    if (strip && a.cycle && !still) this.over = scene.add.sprite(x, y, stripKey(def.id), a.rest).setOrigin(0.5, def.base).setScale(k).setAlpha(0);
    if (a?.kind === 'clock') { this.hands = scene.add.graphics({ x, y: y + (41 - def.base * SHOP_CELL) * k }); if (strip) this.im.setFrame(a.seq[0]); }
  }
  /** Everything it is made of, back to front. */
  get parts(): Phaser.GameObjects.GameObject[] { return [this.im, ...(this.over ? [this.over] : []), ...(this.hands ? [this.hands] : [])]; }
  /** How much ground it takes, to each side. */
  get half(): number { return Math.max(36, this.def.w * this.k * 0.4); }
  setDepth(d: number): this { this.im.setDepth(d); this.over?.setDepth(d + 0.1); this.hands?.setDepth(d + 0.2); return this; }
  /** What shines at night. */
  lamps(): Lamp[] { const a = this.def.anim; return a && (a.kind === 'glow' || a.kind === 'both') ? [{ x: this.x, y: this.y - this.def.h * this.k * 0.55, r: a.lamp ?? 170 }] : []; }
  private frame(i: number, day = false): void {
    const key = `${day}${i}`; if (key === this.shown) return; this.shown = key;
    if (day) this.im.setTexture(stripKey(this.def.id, true), i); else if (this.im.texture.key !== stripKey(this.def.id)) this.im.setTexture(stripKey(this.def.id), i); else this.im.setFrame(i);
  }
  /** `dark`: 0 by day to 1 at night. */
  tick(time: number, dark: number): void {
    const a = this.def.anim; if (!a || !this.im.visible) return;
    if (a.kind === 'clock') { this.clock(); return; }
    if (this.im.texture.key === shopSheet(this.def.biome)) return;   // its strip is not here
    const night = dark > 0.45, day = !night && !!a.dayN;
    if (this.still || (a.kind === 'glow' && !night)) { this.frame(this.still && night && a.kind !== 'move' ? a.seq[Math.floor(a.seq.length / 2)] : a.rest, day); this.over?.setAlpha(0); return; }
    if (a.cycle) {   // one slow round, every frame fading into the next: no jump is ever seen
      const at = (time / 1000 + this.phase) % a.cycle / a.cycle * a.seq.length, i = Math.floor(at) % a.seq.length;
      this.frame(a.seq[i]); this.over?.setFrame(a.seq[(i + 1) % a.seq.length]).setAlpha(at - Math.floor(at)); return;
    }
    if (a.every) {   // plays once, then rests a while
      if (!this.next) this.next = time + Phaser.Math.FloatBetween(0.1, 1) * a.every[0] * 1000;
      if (time < this.next) { this.frame(a.rest, day); return; }
      if (this.begun < 0) this.begun = time;
      const i = Math.floor((time - this.begun) / 1000 * a.fps);
      if (i >= a.seq.length) { this.begun = -1; this.next = time + Phaser.Math.FloatBetween(a.every[0], a.every[1]) * 1000; this.frame(a.rest, day); return; }
      this.frame(a.seq[i], day); return;
    }
    this.frame(a.seq[Math.floor((time / 1000 + this.phase) * a.fps) % a.seq.length], day);
  }
  /** The Daisy Clock shows the time of the game's clock, like the clock at the top of the screen and the sky: the player's own time.
   *  Until 2026-12-22 it read the device's clock by itself, and the two clocks on the screen told different times whenever the game's clock ran ahead of the device's
   *  (the owner saw it in a test copy after time skips; in a released game it happens after a phone's clock was set forward and back, because the game's clock never goes back). */
  private clock(): void {
    const at = Math.floor(hourAt(game.state.clock.simNow) * 60 + 1e-6) % 720, min = at % 60, key = `c${at}`; if (key === this.shown || !this.hands) return; this.shown = key;
    const g = this.hands.clear(), k = this.k, hand = (turn: number, len: number) => { const r = turn * Math.PI * 2 - Math.PI / 2; g.lineBetween(0, 0, Math.cos(r) * len * k, Math.sin(r) * len * k * 0.76); };
    g.lineStyle(k * 1.6, INK, 1); hand(at / 720, 10); g.lineStyle(k, INK, 1); hand(min / 60, 17); g.fillStyle(INK, 1).fillCircle(0, 0, k * 1.2);
  }
  destroy(): void { for (const o of this.parts) o.destroy(); }
}

// ------------------------------------------------------------------ the Decorator
type Step = { f: number; ms: number };
const A = DECORATOR_ART.clips, on = (frames: readonly number[], ms: number): Step[] => frames.map(f => ({ f, ms }));
export type DecoratorAct = 'wave' | 'look' | 'tape' | 'smile' | 'paint';
/** His little acts (the owner's, 2026-12-22). look: he glances to one side, then the other. tape: he looks around, takes a look at the roll of tape at his apron,
 * lifts it and flips it around, and gives a happy smile. paint: he pulls out a little birdhouse and paints it with long strokes, looking down at it. */
const ACTS: Record<DecoratorAct, () => Step[]> = {
  wave: () => on(A.wave, 125),
  look: () => { const [l0, l1, r0, r1] = A.look, [a, b] = Math.random() < 0.5 ? [[l0, l1], [r0, r1]] : [[r0, r1], [l0, l1]]; return [{ f: a[0], ms: 110 }, { f: a[1], ms: 700 }, { f: a[0], ms: 110 }, { f: 0, ms: 260 }, { f: b[0], ms: 110 }, { f: b[1], ms: 700 }, { f: b[0], ms: 110 }, { f: 0, ms: 300 }]; },
  smile: () => { const [a, b, c] = A.smile; return [{ f: a, ms: 100 }, { f: b, ms: 100 }, { f: c, ms: 1300 }, { f: b, ms: 100 }, { f: a, ms: 100 }]; },
  tape: () => [...ACTS.look(), ...on([0, 1, 2, 3, 4, 5, 6, 7, 8, 7, 6, 5, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].map(i => A.tape[i]), 135), ...ACTS.smile()],
  paint: () => [...on(A.take, 125), ...on(A.reach, 125), ...Array.from({ length: Phaser.Math.Between(2, 3) }).flatMap(() => on(A.stroke, 140)), ...on(A.leave, 125), ...on([...A.take].reverse(), 125)],
};
/** Plays the Decorator's frames on a sprite: he breathes and blinks, stands idle for a random while, and now and then does one of his acts. */
export class DecoratorActor {
  private steps: Step[] = []; private left = 0; private clock = 0; private nextAct: number; private nextBlink = 2200; private walked = 0;
  private readonly sprite: Phaser.GameObjects.Sprite; private readonly still: boolean;
  constructor(sprite: Phaser.GameObjects.Sprite, still: boolean) { this.sprite = sprite; this.still = still; this.nextAct = Phaser.Math.Between(2500, 7000); }
  /** Does this act now, whatever he was doing. */
  play(act: DecoratorAct): void { if (this.still) return; this.steps = ACTS[act](); this.left = 0; this.rest(); }
  private rest(): void { this.nextAct = this.clock + this.steps.reduce((n, s) => n + s.ms, 0) + Phaser.Math.Between(5000, 16_000); }
  walk(delta: number): void { this.walked += delta; this.sprite.setFrame(A.walk[Math.floor(this.walked / 100) % A.walk.length]); this.steps = []; this.left = 0; }
  idle(delta: number): void {
    if (this.still) { this.sprite.setFrame(0); return; }
    this.clock += Math.min(delta, 400); this.left -= Math.min(delta, 400);
    while (this.left <= 0) {
      if (!this.steps.length) this.plan();
      const s = this.steps.shift()!; this.sprite.setFrame(s.f); this.left += s.ms;
    }
  }
  private plan(): void {
    if (this.clock >= this.nextAct) { const r = Math.random(); this.steps = ACTS[r < 0.3 ? 'wave' : r < 0.58 ? 'paint' : r < 0.82 ? 'tape' : 'look'](); this.rest(); return; }
    this.steps = on(A.idle, 125);
    if (this.clock >= this.nextBlink) { this.steps.push(...on(A.blink, 90)); this.nextBlink = this.clock + Phaser.Math.Between(3000, 7000); }
  }
}
/** The Decorator on the map: he walks in on a road, stands at his shop, and walks home when everything is sold out. */
export class DecoratorView extends Phaser.GameObjects.Container {
  readonly actor: DecoratorActor;
  private readonly sprite: Phaser.GameObjects.Sprite; private path: Pt[] = []; private pace = 100; private wait = 0;
  /** home: not on the map. */
  where: 'home' | 'coming' | 'shop' | 'leaving' = 'home';
  constructor(scene: Phaser.Scene, still: boolean) {
    super(scene, 0, 0); scene.add.existing(this);
    this.sprite = scene.add.sprite(0, 0, DECORATOR_KEY, 0).setOrigin(0.5, DECORATOR_ART.feet / 128).setScale(DECORATOR_SCALE);
    this.add([oval(scene, 0, -2, 78, 20, 0x3e3242, 0.22), this.sprite]); this.actor = new DecoratorActor(this.sprite, still);
    this.setVisible(false).setInteractive({ useHandCursor: true, hitArea: new Phaser.Geom.Rectangle(-48, -108, 96, 122), hitAreaCallback: Phaser.Geom.Rectangle.Contains });
  }
  /** He stands at the shop, as if he had been there for long. */
  stand(at: Pt): void { this.path = []; this.wait = 0; this.setPosition(at.x, at.y).setDepth(at.y).setVisible(true); this.sprite.setFlipX(false); this.where = 'shop'; }
  /** He comes in along `way`, from its first point to its last. */
  come(way: Pt[], pace: number): void { this.setPosition(way[0].x, way[0].y).setDepth(way[0].y).setVisible(true); this.path = way.slice(1); this.pace = pace; this.wait = 0; this.where = 'coming'; }
  /** A happy smile for the last sale, then he walks out along `way`. */
  leave(way: Pt[], pace: number): void { if (this.where === 'home') return; this.path = way; this.pace = pace; this.where = 'leaving'; this.wait = 1900; this.actor.play('smile'); }
  tick(delta: number): void {
    if (this.where === 'home') return;
    if (this.wait > 0) { this.wait -= delta; this.actor.idle(delta); return; }
    if (!this.path.length) { if (this.where === 'shop') this.actor.idle(delta); return; }
    let go = this.pace * Math.min(delta, 100) / 1000;
    while (go > 0 && this.path.length) {
      const p = this.path[0], d = Math.hypot(p.x - this.x, p.y - this.y);
      if (Math.abs(p.x - this.x) > 1) this.sprite.setFlipX(p.x < this.x);   // drawn looking to the right
      if (d <= go) { this.setPosition(p.x, p.y); go -= d; this.path.shift(); } else { this.x += (p.x - this.x) / d * go; this.y += (p.y - this.y) / d * go; go = 0; }
    }
    this.setDepth(this.y); this.actor.walk(delta);
    if (this.path.length) return;
    if (this.where === 'leaving') { this.where = 'home'; this.setVisible(false); } else { this.where = 'shop'; this.sprite.setFlipX(false); this.actor.play('wave'); }
  }
}

// ------------------------------------------------------------------ the hut
/** A wooden "SOLD OUT" sign on two ropes: drops in, then sways in the wind. */
export function soldOutSign(s: Phaser.Scene, x: number, y: number, drop: boolean, reduceMotion: boolean): Phaser.GameObjects.Container {
  const g = s.add.graphics(), W = 124, H = 54, top = 16, words = s.add.text(0, top + H / 2 - 1, tr('SOLD OUT'), { fontFamily: FONT.display, fontSize: '23px', fontStyle: 'bold', color: '#fff5df', stroke: '#5a3a2c', strokeThickness: 4 }).setOrigin(0.5);
  g.lineStyle(4, 0x8a6a45, 1).lineBetween(-44, -6, -44, top + 4).lineBetween(44, -6, 44, top + 4);
  g.fillStyle(0x5a3a2c, 1).fillRoundedRect(-W / 2, top, W, H, 8).fillStyle(0xb07a4c, 1).fillRoundedRect(-W / 2 + 4, top + 4, W - 8, H - 8, 6);
  g.lineStyle(2, 0x93613a, 1).lineBetween(-W / 2 + 8, top + 19, W / 2 - 8, top + 19).lineBetween(-W / 2 + 8, top + 36, W / 2 - 8, top + 36);
  g.fillStyle(0xffd24a, 1).fillCircle(-44, top + 8, 3).fillCircle(44, top + 8, 3);
  const sign = s.add.container(x, y, [g, words]);
  if (reduceMotion) return sign;
  const sway = () => { if (sign.active) s.tweens.add({ targets: sign, angle: { from: -3.5, to: 3.5 }, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.InOut' }); };
  if (!drop) { sway(); return sign; }
  sign.setScale(1, 0); s.tweens.add({ targets: sign, scaleY: 1, duration: 700, ease: 'Bounce.Out' });
  s.tweens.chain({ targets: sign, tweens: [{ angle: 13, duration: 260, ease: 'Sine.Out' }, { angle: -10, duration: 420, ease: 'Sine.InOut' }, { angle: 7, duration: 420, ease: 'Sine.InOut' }, { angle: -3.5, duration: 480, ease: 'Sine.InOut' }], onComplete: sway });
  return sign;
}
const label = (scene: Phaser.Scene, y: number, text: string, size: number) => scene.add.text(0, y, text, { fontFamily: FONT.body, fontSize: `${size}px`, fontStyle: 'bold', color: CSS.plum, stroke: CSS.cream, strokeThickness: 6 }).setOrigin(0.5);
/** The Decoration shop: its hut, its name on the ground, a line about what waits there, and the sign when all three places are sold out. */
export class DecorHutView extends Phaser.GameObjects.Container {
  private note: Phaser.GameObjects.Text; private sign?: Phaser.GameObjects.Container; private said = '';
  private readonly tall: number; private readonly biome: string;
  constructor(scene: Phaser.Scene, x: number, y: number, biome: string) {
    super(scene, x, y); scene.add.existing(this); this.biome = biome;
    const art = SHOP_DECOR[biome].hut, k = HUT_SCALE, w = art.w * k, h = this.tall = art.h * k;
    this.note = label(scene, 62, '', 22).setColor('#bc7b50');
    // No shadow is drawn on the ground under the hut (owner, 2026-12-23: "the shadow under decoration shop needs to go", it made the shop look fake). Every hut stands on a base of its own.
    this.add([scene.add.image(0, 0, hutKey(biome)).setOrigin(0.5, art.base).setScale(k), label(scene, 34, tr('Decoration shop'), 24), this.note]);
    this.setDepth(y).setInteractive({ useHandCursor: true, hitArea: new Phaser.Geom.Rectangle(-w / 2, -h, w, h + 80), hitAreaCallback: Phaser.Geom.Rectangle.Contains });
  }
  /** The ground the hut takes, to each side. */
  static readonly half = 125;
  /** Where the Decorator stands: in front of one of the hut's front corners (game/goals.ts shopSide: the counter's corner if nothing is in the way there, else the other one). */
  get stand(): Pt { return { x: this.x + shopSide(this.biome) * HUT_STAND.x, y: this.y + HUT_STAND.y }; }
  lamps(): Lamp[] { return [{ x: this.x + 6, y: this.y - this.tall * 0.4, r: 210 }, { x: this.x + (HUT_COUNTER[this.biome] ?? 1) * 52, y: this.y - this.tall * 0.3, r: 115 }]; }
  /** `gone`: all three places are sold out. `drop`: it happened just now. */
  refresh(gone: boolean, note: string, drop: boolean, reduceMotion: boolean): void {
    if (gone !== !!this.sign) { this.sign?.destroy(); this.sign = undefined; if (gone) { this.sign = soldOutSign(this.scene, 8, -this.tall * 0.5, drop, reduceMotion); this.add(this.sign); } }
    if (note !== this.said) { this.said = note; this.note.setText(note); }
  }
}
