// Travel transition: a bank of painted clouds rises over the old biome, hides the
// world swap, then drifts apart to show the new one. Lives above World and Hud and
// is independent of both, so World may stop/restart underneath it.
//
// Use from any scene:   const clouds = CloudScene.of(this);
//                       await clouds.cover('Pebble Creek');  ...swap...  await clouds.reveal();
//
// There are no tweens: everything is a pure function of two numbers (k = covered,
// r = revealed) advanced in update(), so nothing can leak or be left half-finished.
import Phaser from 'phaser';
import { loadSettings } from '../core/settings.ts';
import { fitText } from '../ui/fit.ts';
import { C, CSS, FONT } from '../ui/theme.ts';

const COVER_MS = 800, REVEAL_MS = 1000, REDUCED_MS = 350;
const HOLD_MS = 450;          // shortest fully covered time, so the name can be read
const GRACE_MS = 2500;        // real-time fallback when frames are not running (hidden tab)
const WATCHDOG_MS = 45_000;   // nobody called reveal(): lift anyway
const TEX_W = 512, TEX_H = 360, SHAPES = 2;

type Tone = { hi: string; mid: string; low: string };
const TONES: Tone[] = [
  { hi: '#f6ecfa', mid: '#e2d2ec', low: '#bfa7cd' },   // lilac, furthest
  { hi: '#fff3f1', mid: '#fbdcdf', low: '#dcb0c2' },   // pink
  { hi: '#fffdf6', mid: '#fff0da', low: '#e6c6c4' },   // cream, nearest
];
const texKey = (tone: number, shape: number) => `cloud_travel_${tone}_${shape}`;
const clamp01 = Phaser.Math.Clamp;
const easeOut = Phaser.Math.Easing.Cubic.Out, easeInOut = Phaser.Math.Easing.Sine.InOut;

/** One cloud: where it rests while covering, and how it enters and leaves. */
type Puff = { img: Phaser.GameObjects.Image; x: number; y: number; scale: number; delay: number; side: number; far: number; speed: number; phase: number };

export class CloudScene extends Phaser.Scene {
  private puffs: Puff[] = [];
  private backing!: Phaser.GameObjects.Rectangle;   // insurance behind the settled bank; the whole effect when motion is reduced
  private blocker!: Phaser.GameObjects.Zone;
  private sign!: Phaser.GameObjects.Container;
  private signCloud!: Phaser.GameObjects.Image;
  private small!: Phaser.GameObjects.Text;
  private name!: Phaser.GameObjects.Text;
  private title = '';
  private unit = 1;
  private reduce = false;
  private k = 0;
  private r = 0;
  private t = 0;
  private held = 0;
  private mode: 'idle' | 'cover' | 'covered' | 'reveal' = 'idle';
  private covering: Promise<void> | null = null;
  private revealing: Promise<void> | null = null;
  private onCovered: (() => void) | null = null;
  private onRevealed: (() => void) | null = null;
  private fallback = 0;

  constructor() { super('Clouds'); }

  static of(scene: Phaser.Scene): CloudScene { return scene.scene.get('Clouds') as CloudScene; }

  /** True from the first rising cloud until the last one has gone. */
  get busy(): boolean { return this.mode !== 'idle'; }

  /** Clouds rise from below until the whole screen is hidden. Always resolves. */
  cover(title: string): Promise<void> {
    this.title = title;
    if (this.mode === 'cover' || this.mode === 'covered') { this.layout(); return this.covering ?? Promise.resolve(); }
    // interrupted mid-reveal: the same clouds close again (update() runs r back to 0)
    this.settleReveal();
    const scenes = this.game.scene;
    if (this.mode === 'idle') {
      this.k = this.r = 0;
      this.reduce = loadSettings().reduceMotion;
      if (scenes.isSleeping(this)) this.sys.wake(); else scenes.start('Clouds');
    }
    scenes.bringToTop('Clouds');
    this.mode = 'cover'; this.held = 0;
    this.layout();
    this.covering = new Promise<void>(res => { this.onCovered = res; });
    this.arm(COVER_MS + GRACE_MS, () => this.finishCover());
    return this.covering;
  }

  /** Clouds drift apart and the scene goes to sleep. Harmless when nothing is covered. Always resolves. */
  reveal(): Promise<void> {
    if (this.mode === 'idle') return Promise.resolve();
    this.revealing ??= new Promise<void>(res => { this.onRevealed = res; });
    const out = this.revealing;
    if (this.mode === 'covered') this.beginReveal();   // mid-cover: finishCover() starts it
    return out;
  }

  create(): void {
    this.paint();
    this.puffs = [];
    this.backing = this.add.rectangle(0, 0, 10, 10, 0xf7dfe2).setOrigin(0).setDepth(-1);
    this.signCloud = this.add.image(0, 0, texKey(2, 0));
    this.small = this.add.text(0, 0, 'Drifting to', { fontFamily: FONT.body, fontSize: '26px', color: CSS.shadow, fontStyle: 'bold' }).setOrigin(0.5);
    this.name = this.add.text(0, 0, '', { fontFamily: FONT.display, fontSize: '52px', color: CSS.plum, fontStyle: 'bold', align: 'center' }).setOrigin(0.5);
    this.sign = this.add.container(0, 0, [this.signCloud, this.small, this.name]).setDepth(1000);
    this.blocker = this.add.zone(0, 0, 10, 10).setOrigin(0).setInteractive();
    this.blocker.setDepth(2000);
    this.scale.on(Phaser.Scale.Events.RESIZE, this.onResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.onResize, this);
      window.clearTimeout(this.fallback);
      this.mode = 'idle'; this.settleCover(); this.settleReveal();
    });
  }

  update(_time: number, delta: number): void {
    if (this.mode === 'idle') return;
    const dt = Math.min(delta, 50);   // one slow frame after the world loads must not skip the reveal
    this.t += dt / 1000;
    if (this.mode === 'cover') {
      this.k = Math.min(1, this.k + dt / (this.reduce ? REDUCED_MS : COVER_MS));
      this.r = Math.max(0, this.r - dt / (this.reduce ? REDUCED_MS : COVER_MS));
      if (this.k >= 1 && this.r <= 0) { this.pose(); this.finishCover(); return; }
    } else if (this.mode === 'covered') {
      this.held += dt;
    } else if (this.held < HOLD_MS) {
      this.held += dt;
    } else {
      this.r = Math.min(1, this.r + dt / (this.reduce ? REDUCED_MS : REVEAL_MS));
      if (this.r >= 1) { this.finishReveal(); return; }
    }
    this.pose();
  }

  // ---------------------------------------------------------------- state
  private arm(ms: number, fn: () => void): void {
    window.clearTimeout(this.fallback);
    this.fallback = window.setTimeout(fn, ms);
  }
  private settleCover(): void { const f = this.onCovered; this.onCovered = this.covering = null; f?.(); }
  private settleReveal(): void { const f = this.onRevealed; this.onRevealed = this.revealing = null; f?.(); }

  private finishCover(): void {
    if (this.mode !== 'cover') return;
    this.k = 1; this.r = 0; this.mode = 'covered';
    this.pose();
    this.arm(WATCHDOG_MS, () => void this.reveal());
    this.settleCover();
    if (this.revealing) this.beginReveal();
  }
  private beginReveal(): void {
    this.mode = 'reveal';
    this.arm(HOLD_MS + REVEAL_MS + GRACE_MS, () => this.finishReveal());
  }
  private finishReveal(): void {
    if (this.mode !== 'reveal') return;
    window.clearTimeout(this.fallback);
    this.mode = 'idle'; this.k = this.r = 0;
    this.sys.sleep();
    this.settleReveal();
  }

  // ---------------------------------------------------------------- layout
  private onResize(): void { if (this.mode !== 'idle') this.layout(); }

  /** Resting places for the current screen. Reuses cloud images; only grows the pool when needed. */
  private layout(): void {
    const { width: W, height: H } = this.scale;
    this.backing.setSize(W, H);
    this.blocker.setSize(W, H);
    if (this.blocker.input) (this.blocker.input.hitArea as Phaser.Geom.Rectangle).setSize(W, H);

    // Bigger clouds on bigger screens keep the count (and phone cost) flat.
    const u = this.unit = Math.max(1, W / 1500, H / 1500);
    const dx = 250 * u, dy = 165 * u;   // well inside a cloud's solid middle, so rows and columns always overlap
    const cols = Math.ceil(W / dx) + 2, rows = Math.ceil(H / dy) + 2;
    const rnd = new Phaser.Math.RandomDataGenerator(['mochi-clouds']);
    let n = 0;
    if (!this.reduce) for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const tone = j % TONES.length;
      const x = W / 2 + (i - (cols - 1) / 2 + (j % 2 ? 0.25 : -0.25)) * dx + rnd.between(-16, 16) * u;
      const y = H / 2 + (j - (rows - 1) / 2) * dy + rnd.between(-12, 12) * u;
      const key = texKey(tone, (i + j) % SHAPES);
      const img = this.puffs[n]?.img ?? this.add.image(0, 0, key);
      const far = (x - W / 2) / (W / 2);
      img.setTexture(key).setFlipX(rnd.frac() < 0.5).setVisible(true).setDepth(j + rnd.frac() * 0.5);
      this.puffs[n++] = {
        img, x, y, scale: u * rnd.realInRange(1, 1.1), far: Math.abs(far), side: far < 0 ? -1 : 1,
        delay: (j / rows) * 0.22 + rnd.frac() * 0.08, speed: 0.85 + tone * 0.2 + rnd.frac() * 0.15, phase: rnd.frac() * Math.PI * 2,
      };
    }
    for (const p of this.puffs.splice(n)) p.img.destroy();

    // Destination: text sits in the flat middle of its own cloud and is fitted to it.
    const s = Math.min(1.75 * Math.min(u, 1.25), (W * 0.98) / TEX_W);
    this.signCloud.setScale(s).setVisible(!this.reduce);
    const bw = TEX_W * 0.62 * s;
    fitText(this.small, { w: bw * 0.8, h: 34 * s, min: 12 });
    this.name.setText(this.title); fitText(this.name, { w: bw, h: 78 * s, wrap: true, min: 14 });
    const gap = 6, top = -(this.small.height + gap + this.name.height) / 2;   // the pair is stacked and centred together
    this.small.setY(top + this.small.height / 2);
    this.name.setY(top + this.small.height + gap + this.name.height / 2);
    this.pose();
  }

  private pose(): void {
    const { width: W, height: H } = this.scale, { k, r, t, unit: u } = this;
    const settled = k >= 1 && r <= 0;
    const signIn = clamp01((k - 0.6) / 0.4, 0, 1) * (1 - clamp01(r / 0.35, 0, 1));
    this.backing.setVisible(this.reduce || settled).setAlpha(this.reduce ? k * (1 - r) : 1);
    this.blocker.input!.enabled = r < 0.6;   // the new map is already visible: hand control back
    const bob = this.reduce ? 0 : Math.sin(t * 1.5) * 5;
    this.sign.setPosition(W / 2, H / 2 + bob + (this.reduce ? 0 : (1 - easeOut(k)) * H * 0.7 - easeInOut(r) * H * 0.2)).setAlpha(signIn);
    for (const p of this.puffs) {
      const rise = easeInOut(clamp01((k - p.delay) / 0.7, 0, 1));
      // Parting: the middle opens first, outer clouds are pushed ahead of it, nearer layers move faster.
      const part = r <= 0 ? 0 : Math.pow(clamp01((r - 0.12 * p.far) / 0.88, 0, 1), 1.7);
      const travel = (W / 2 + TEX_W * 0.75 * p.scale) * p.speed * 1.2;
      p.img.setPosition(
        p.x + Math.sin(t * 0.9 + p.phase) * 7 * u + p.side * part * travel,
        p.y + Math.sin(t * 1.4 + p.phase * 2) * 5 * u + (1 - rise) * (H + TEX_H * p.scale) - part * H * 0.35 * p.speed,
      ).setScale(p.scale * (1 + part * 0.25)).setAlpha(1 - clamp01((r - 0.7) / 0.3, 0, 1));
    }
  }

  // ---------------------------------------------------------------- painting
  /** Paint the six cloud textures once; they live in the game's texture cache. */
  private paint(): void {
    // lumps as [x, y, radius]; together they leave a solid middle of at least 300x200
    const shapes: [number, number, number][][] = [
      [[96, 206, 68], [168, 138, 80], [270, 112, 92], [364, 146, 78], [424, 210, 66], [336, 248, 80], [244, 262, 80], [156, 248, 76], [256, 190, 110]],
      [[88, 220, 62], [146, 158, 74], [226, 116, 86], [324, 122, 86], [402, 176, 76], [434, 228, 56], [350, 254, 76], [256, 260, 84], [164, 252, 74], [262, 186, 112]],
    ];
    const plum = (a: number) => `rgba(${C.plum >> 16},${(C.plum >> 8) & 255},${C.plum & 255},${a})`;
    TONES.forEach((tone, ti) => shapes.forEach((lumps, si) => {
      const key = texKey(ti, si);
      if (this.textures.exists(key)) return;
      const tex = this.textures.createCanvas(key, TEX_W, TEX_H)!, c = tex.context;
      const silhouette = (grow: number) => {
        c.beginPath();
        for (const [x, y, rad] of lumps) { c.moveTo(x + rad + grow, y); c.arc(x, y, rad + grow, 0, Math.PI * 2); }
        c.fill();
      };
      // soft plum halo and outline
      c.save(); c.shadowColor = plum(0.4); c.shadowBlur = 16; c.shadowOffsetY = 4; c.fillStyle = plum(0.5); silhouette(1); c.restore();
      c.fillStyle = tone.low; silhouette(-1);
      // painted lumps, back to front: light from the upper left, shade low on each
      c.globalCompositeOperation = 'source-atop';
      for (const [x, y, rad] of lumps) {
        const g = c.createRadialGradient(x - rad * 0.3, y - rad * 0.42, rad * 0.1, x, y, rad);
        g.addColorStop(0, tone.hi); g.addColorStop(0.55, tone.mid); g.addColorStop(0.9, tone.mid); g.addColorStop(1, tone.low);
        c.globalAlpha = 0.92; c.fillStyle = g;
        c.beginPath(); c.arc(x, y, rad - 2, 0, Math.PI * 2); c.fill();
      }
      c.globalAlpha = 1;
      // melt the middle together so it reads as one body, then shade the belly
      const mid = c.createRadialGradient(TEX_W / 2, 186, 20, TEX_W / 2, 186, 185);
      mid.addColorStop(0, tone.hi); mid.addColorStop(0.55, tone.hi); mid.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = mid; c.fillRect(0, 0, TEX_W, TEX_H);
      const belly = c.createLinearGradient(0, 210, 0, 345);
      belly.addColorStop(0, plum(0)); belly.addColorStop(1, plum(0.24));
      c.fillStyle = belly; c.fillRect(0, 0, TEX_W, TEX_H);
      c.globalCompositeOperation = 'source-over';
      tex.refresh();
    }));
  }
}
