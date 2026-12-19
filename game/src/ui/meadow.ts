import Phaser from 'phaser';
import { C, DESIGN_W } from './theme';

// The painted opening scene: the start-screen illustration rebuilt in layers so it fills any screen and
// moves. Looks only: it decides nothing. Art is made by tools/store_art/layers.py from art/mochi_hollow_intro.png.
const ROOT = 'assets/startup/title/';
const ART = ['sky', 'hills', 'lawn', 'cloudA', 'cloudB', 'branchL', 'branchR', 'flowersL', 'flowersR', 'nest_back', 'nest_front',
  'egg1', 'egg2', 'egg3', 'sprout', 'bubble', 'honey', 'bunny', 'mushroom', 'star', 'turtle', 'fox'] as const;
type Art = typeof ART[number];
const key = (a: Art) => `title_${a}`;
export function queueMeadow(scene: Phaser.Scene): void {
  for (const a of ART) if (!scene.textures.exists(key(a))) scene.load.image(key(a), `${ROOT}${a}.webp`);
}

/** One painting pixel on the 720-wide design frame. */
const K = DESIGN_W / 941;
const HORIZON = 592;
type Img = Phaser.GameObjects.Image;
type Friend = { box: Phaser.GameObjects.Container; img: Img; shadow?: Phaser.GameObjects.Ellipse; x: number; y: number; hero: boolean; busy: boolean };
/** Where everyone stands: feet position on the design frame and size against the painting. `edge` follows the screen's side. */
const CAST: { art: Art; x: number; y: number; k: number; hero?: boolean; edge?: -1 | 1; float?: boolean; shadow?: number }[] = [
  { art: 'star', x: 500, y: 652, k: 0.86, float: true },
  { art: 'mushroom', x: 212, y: 688, k: 0.92, shadow: 0.86 },
  { art: 'turtle', x: 612, y: 696, k: 0.94, shadow: 0.9 },
  { art: 'bunny', x: 94, y: 826, k: 1, edge: -1 },
  { art: 'fox', x: 626, y: 800, k: 1, edge: 1, shadow: 0.86 },
  { art: 'sprout', x: 360, y: 878, k: 1.08, hero: true },
  { art: 'bubble', x: 142, y: 970, k: 1, hero: true, shadow: 0.6 },
  { art: 'honey', x: 580, y: 976, k: 1, hero: true, shadow: 0.6 },
];
const NEST = { x: 360 - 738 * K / 2 + 6, y: 812 };
const EGGS: { art: Art; bx: number; by: number; w: number; h: number }[] = [
  { art: 'egg2', bx: 281, by: 16, w: 153, h: 165 }, { art: 'egg1', bx: 158, by: 50, w: 168, h: 148 }, { art: 'egg3', bx: 387, by: 47, w: 163, h: 153 }];

export class Meadow {
  /** Everything that follows the 720x1280 frame. */
  readonly stage: Phaser.GameObjects.Container;
  private back: Phaser.GameObjects.Container;
  private front: Phaser.GameObjects.Container;
  private sky: Img; private hills: Img; private lawn: Img;
  private bL: Img; private bR: Img; private fL: Img; private fR: Img;
  private clouds: { img: Img; v: number; y: number }[] = [];
  private friends: Friend[] = [];
  private eggs: Img[] = [];
  private timers: Phaser.Time.TimerEvent[] = [];
  private s: Phaser.Scene; private motion: boolean; private onCuddle: (x: number, y: number) => void;

  constructor(s: Phaser.Scene, motion: boolean, onCuddle: (x: number, y: number) => void) {
    this.s = s; this.motion = motion; this.onCuddle = onCuddle;
    const im = (a: Art) => s.add.image(0, 0, key(a));
    this.back = s.add.container(0, 0);
    this.sky = im('sky').setOrigin(0); this.hills = im('hills').setOrigin(0.5, 1); this.lawn = im('lawn').setOrigin(0.5, 0);
    this.back.add(this.sky);
    for (const [a, x, y, v] of [['cloudA', 0.16, 250, 5], ['cloudB', 0.8, 372, 8]] as const) {
      const img = im(a).setX(x * s.scale.width); this.clouds.push({ img, v, y }); this.back.add(img);
    }
    this.back.add([this.hills, this.lawn]);

    this.stage = s.add.container(0, 0);
    for (const c of CAST.filter(c => !c.hero)) this.friend(c);
    const nb = im('nest_back').setOrigin(0).setScale(K).setPosition(NEST.x, NEST.y);
    // Sproutbun leaps from behind the nest, the other two land beside it
    this.stage.add(s.add.ellipse(360, 1046, 590, 44, C.plumDeep, 0.16));
    this.friend(CAST.find(c => c.art === 'sprout')!);
    this.stage.add(nb);
    for (const e of EGGS) {
      const g = im(e.art).setOrigin(0.5, 0.96).setScale(K).setPosition(NEST.x + (e.bx + e.w / 2) * K, NEST.y + (e.by + e.h * 0.96) * K);
      g.setInteractive({ useHandCursor: true }).on('pointerup', () => this.wiggle(g));
      this.eggs.push(g); this.stage.add(g);
    }
    this.stage.add(im('nest_front').setOrigin(0).setScale(K).setPosition(NEST.x, NEST.y));
    for (const c of CAST.filter(c => c.hero && c.art !== 'sprout')) this.friend(c);

    this.front = s.add.container(0, 0);
    this.fL = im('flowersL').setOrigin(0, 1); this.fR = im('flowersR').setOrigin(1, 1);
    this.bL = im('branchL').setOrigin(0, 0); this.bR = im('branchR').setOrigin(1, 0);
    this.front.add([this.fL, this.fR, this.bL, this.bR]);
    this.layout();
    if (motion) {
      s.tweens.add({ targets: this.bL, angle: 1.1, duration: 3600, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      s.tweens.add({ targets: this.bR, angle: -1.1, duration: 4100, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      s.tweens.add({ targets: [this.fL, this.fR], angle: { from: -0.8, to: 0.8 }, duration: 2300, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    }
  }

  private friend(c: typeof CAST[number]): void {
    const k = K * c.k; const img = this.s.add.image(0, 0, key(c.art)).setOrigin(0.5, 1).setScale(k);
    const box = this.s.add.container(c.x, c.y); const f: Friend = { box, img, x: c.x, y: c.y, hero: !!c.hero, busy: false };
    if (c.shadow) { f.shadow = this.s.add.ellipse(c.x, c.y - 3, img.displayWidth * c.shadow, 24, C.plumDeep, 0.18); this.stage.add(f.shadow); }
    box.add(img); this.stage.add(box); this.friends.push(f);
    img.setInteractive({ useHandCursor: true, pixelPerfect: false }).on('pointerup', () => { if (box.alpha < 1) return; this.hop(f, 1); this.onCuddle(box.x, box.y - img.displayHeight); });
    if (!this.motion) return;
    if (c.float) this.s.tweens.add({ targets: img, y: -16, angle: 5, duration: 1900, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    else this.s.tweens.add({ targets: img, scaleY: k * 1.022, scaleX: k * 0.992, duration: 1200 + c.x, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  }

  /** Place every layer for the current screen. `o` is the design frame's corner. */
  layout(): void {
    const { width: w, height: h } = this.s.scale; const ox = Math.round((w - DESIGN_W) / 2); const oy = Math.max(0, Math.round((h - 1280) / 2)), z = Math.min(1, h / 1280);
    const hz = oy + HORIZON * z; const wide = Math.max(1, w / DESIGN_W); const trim = Math.min(wide, 1.35);
    this.stage.setPosition(Math.round((w - DESIGN_W * z) / 2), oy).setScale(z);
    this.sky.setDisplaySize(w, hz + 60);
    this.hills.setScale(K * wide).setPosition(w / 2, hz + 44);
    this.lawn.setPosition(w / 2, hz).setDisplaySize(w + 4, Math.max(900 * K, h - hz + 4));
    for (const c of this.clouds) c.img.y = oy + c.y * z;
    // a little past the edge, so swaying never shows where the picture ends
    this.bL.setScale(K * trim).setPosition(-12, -10); this.bR.setScale(K * trim).setPosition(w + 12, -10);
    this.fL.setScale(1.06 * trim).setPosition(-4, h - Math.max(60, oy * 0.6)); this.fR.setScale(1.06 * trim).setPosition(w + 4, h - Math.max(40, oy * 0.45));
    CAST.forEach(c => {
      if (!c.edge) return; const f = this.friends.find(f => f.img.texture.key === key(c.art))!;
      // the rabbit's rock is cut by the picture's side: keep it on the screen's edge
      f.x = c.edge < 0 ? -this.stage.x / z + f.img.displayWidth / 2 - 4 : c.x + Math.min(ox * 0.5, 160); f.box.x = f.x; if (f.shadow) f.shadow.x = f.x;
    });
  }

  update(dt: number): void {
    if (!this.motion) return; const w = this.s.scale.width;
    for (const c of this.clouds) { c.img.x += c.v * dt / 1000; if (c.img.x > w + 170) c.img.x = -170; }
  }

  wiggle(egg: Img = Phaser.Utils.Array.GetRandom(this.eggs)): void {
    if (this.s.tweens.isTweening(egg)) return;
    this.s.tweens.add({ targets: egg, angle: { from: -4.5, to: 4.5 }, duration: 85, yoyo: true, repeat: 3, onComplete: () => egg.setAngle(0) });
  }

  private hop(f: Friend, size: number): void {
    if (f.busy) return; f.busy = true; const up = (f.hero ? 46 : 20) * size; const done = () => { f.busy = false; f.box.setPosition(f.x, f.y).setScale(1); };
    this.s.tweens.chain({ targets: f.box, onComplete: done, tweens: [
      { scaleX: 1.06, scaleY: 0.92, duration: 110, ease: 'Sine.Out' },
      { y: f.y - up, scaleX: 0.97, scaleY: 1.05, duration: 230, ease: 'Quad.Out' },
      { y: f.y, scaleX: 1, scaleY: 1, duration: 210, ease: 'Quad.In' },
      { scaleX: 1.05, scaleY: 0.94, duration: 90, ease: 'Sine.Out' }, { scaleX: 1, scaleY: 1, duration: 130, ease: 'Sine.InOut' }] });
    if (f.shadow) this.s.tweens.add({ targets: f.shadow, scaleX: 0.78, delay: 110, duration: 230, yoyo: true });
  }

  /** Hide the cast so the opening can bring them in. */
  hideCast(): void { for (const f of this.friends) { f.box.setAlpha(0); f.shadow?.setAlpha(0); } }
  /** Opening: the eggs shake, the three friends leap out of the nest, the rest pop up around the meadow. */
  async popOut(wait: (ms: number) => Promise<void>, pop: (x: number, y: number) => void): Promise<void> {
    for (const e of [this.eggs[1], this.eggs[2], this.eggs[0]]) { this.wiggle(e); await wait(170); }
    await wait(330);
    for (const f of this.friends.filter(f => f.hero)) {
      const from = { x: 360 + (f.x - 360) * 0.35, y: 905 }; f.busy = true; f.box.setPosition(from.x, from.y).setScale(0.25).setAlpha(1); pop(from.x, from.y - 60);
      const top = Math.min(f.y - 150, 740);
      this.s.tweens.add({ targets: f.box, x: f.x, scale: 1, duration: 520, ease: 'Sine.Out' });
      this.s.tweens.chain({ targets: f.box, onComplete: () => { f.busy = false; }, tweens: [{ y: top, duration: 270, ease: 'Quad.Out' }, { y: f.y, duration: 250, ease: 'Quad.In' },
        { scaleX: 1.08, scaleY: 0.9, duration: 90 }, { scaleX: 1, scaleY: 1, duration: 150 }] });
      if (f.shadow) this.s.tweens.add({ targets: f.shadow, alpha: 1, delay: 380, duration: 160 });
      await wait(230);
    }
    for (const f of this.friends.filter(f => !f.hero)) {
      f.box.setAlpha(1).setScale(0.6); this.s.tweens.add({ targets: f.box, scale: 1, duration: 300, ease: 'Back.Out' });
      if (f.shadow) this.s.tweens.add({ targets: f.shadow, alpha: 1, duration: 200 }); await wait(90);
    }
  }
  /** Everyone in place at once (no opening, or it was skipped). */
  settle(): void {
    for (const f of this.friends) { this.s.tweens.killTweensOf(f.box); f.busy = false; f.box.setPosition(f.x, f.y).setScale(1).setAlpha(1); if (f.shadow) { this.s.tweens.killTweensOf(f.shadow); f.shadow.setAlpha(1).setScale(1); } }
  }
  /** Small signs of life, never all at once. */
  live(): void {
    if (!this.motion || this.timers.length) return; let turn = 0; const heroes = this.friends.filter(f => f.hero); const rest = this.friends.filter(f => !f.hero && f.img.texture.key !== key('bunny'));
    this.timers.push(this.s.time.addEvent({ delay: 1500, loop: true, callback: () => this.hop(heroes[turn++ % heroes.length], 0.8) }),
      this.s.time.addEvent({ delay: 3300, loop: true, callback: () => this.wiggle() }),
      this.s.time.addEvent({ delay: 4700, loop: true, callback: () => this.hop(Phaser.Utils.Array.GetRandom(rest), 0.8) }));
  }
}
