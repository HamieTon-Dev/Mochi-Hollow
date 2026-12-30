// The egg cracks open (owner, 2026-12-21): it wobbles, three cracks run over the shell, light shines out, the top flies off,
// the Mochi peeks over the rim and leaps out. Works for every egg picture: cracks, shell halves and shards are cut from the egg's own pixels.
// Only looks: the Mochi already lives with the player before this starts.
import Phaser from 'phaser';
import { loadSettings } from '../core/settings.ts';
import { eggPic } from '../world/views.ts';

export type HatchHost = { box: Phaser.GameObjects.Container; sound: (key: string, volume: number, tune?: number) => void; color: number; /** Everything the reveal needs is loaded. */ ready: () => boolean;
  /** The Mochi's picture; `z` is its size on screen. */ pet: () => { img: Phaser.GameObjects.Sprite; z: number }; /** The Mochi is out: show its name. */ done: () => void };
const FOOT = -40, SIZE = 1.6, INK = '#4a2038', RIM = '#fff6e2', INSIDE = '#d9b9a4';
const STEPS = 3;

type Cut = { crack: string[]; top: string; low: string; back: string; bits: string[]; w: number; h: number; mid: number };
let made = 0;
/** Small steady random numbers, so an egg always cracks in the same nice places. */
const dice = (seed: number) => () => { seed = Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0; const x = seed ^ (seed >>> 13); return (x >>> 0) / 2 ** 32; };

/** Cuts an egg picture into its parts. The caller removes the textures when the show is over. */
export function cutEgg(scene: Phaser.Scene, key: string): Cut {
  const f = scene.textures.getFrame(key), w = f.cutWidth, h = f.cutHeight, name = `hatch_${++made}`, rnd = dice(9173);
  const sheet = (k: string) => { const t = scene.textures.createCanvas(`${name}_${k}`, w, h)!; t.setFilter(Phaser.Textures.FilterMode.NEAREST); return t; };
  const src = document.createElement('canvas'); src.width = w; src.height = h; const sc = src.getContext('2d', { willReadFrequently: true })!; sc.imageSmoothingEnabled = false;
  sc.drawImage(f.source.image as CanvasImageSource, f.cutX, f.cutY, w, h, 0, 0, w, h);
  const px = sc.getImageData(0, 0, w, h).data, on = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && px[(Math.floor(y) * w + Math.floor(x)) * 4 + 3] > 120;
  // the shell itself, without wings, halo or ring: an egg shape standing on the lowest pixels
  let floor = 0; for (let y = 0; y < h; y++) for (let x = Math.floor(w * 0.35); x < w * 0.65; x++) if (on(x, y)) floor = Math.max(floor, y);
  const k = h / 128, ry = 50 * k, cy = floor - ry + 1, cx = w / 2, half = (y: number) => { const t = (y - cy) / ry; return Math.abs(t) >= 1 ? 0 : 40 * k * Math.sqrt(1 - t * t) * (1 + 0.1 * t); };
  const shell = (x: number, y: number) => on(x, y) && Math.abs(x - cx) < half(y) - 0.5;
  // the zigzag on which the shell breaks
  const mid = Math.round(cy - 4 * k), zig: number[] = [], pts: [number, number][] = []; for (let x = cx - 42 * k, up = false; x <= cx + 44 * k; x += (5 + rnd() * 4) * k, up = !up) pts.push([x, mid + (up ? -1 : 1) * (3 + rnd() * 4) * k]);
  for (let x = 0; x < w; x++) { let i = 1; while (i < pts.length - 1 && pts[i][0] < x) i++; const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], t = Math.min(1, Math.max(0, (x - x0) / (x1 - x0))); zig.push(Math.round(y0 + (y1 - y0) * t)); }
  // cracks: each step adds more, the last one runs all the way round
  const crack: string[] = [], line = new Set<number>(), walk = (x: number, y: number, dx: number, dy: number, n: number) => { for (let i = 0; i < n; i++) { if (shell(x, y)) line.add(Math.floor(y) * w + Math.floor(x)); x += dx + (rnd() - 0.5) * 1.8; y += dy + (rnd() - 0.5) * 1.4; } };
  for (let s = 0; s < STEPS; s++) {
    const reach = (s + 1) / STEPS * 42 * k; for (let x = Math.ceil(cx - reach); x <= cx + reach; x++) { const a = zig[x] ?? mid, b = zig[x + 1] ?? a; for (let y = Math.min(a, b); y <= Math.max(a, b); y++) if (shell(x, y)) line.add(y * w + x); }
    for (let i = 0; i < 2 + s * 2; i++) { const side = i % 2 ? 1 : -1, x = Math.round(cx + side * rnd() * reach * 0.85), down = i % 4 < 2 ? -1 : 1; walk(x, zig[x] ?? mid, side * 0.35, down * 0.9, Math.round((7 + s * 5 + rnd() * 7) * k)); }
    const t = sheet(`c${s}`), g = t.getContext();
    for (const p of line) { const x = p % w, y = Math.floor(p / w); g.fillStyle = RIM; if (!line.has(p + w) && shell(x, y + 1)) { g.globalAlpha = 0.75; g.fillRect(x, y + 1, 1, 1); g.globalAlpha = 1; } }
    for (const p of line) { g.fillStyle = INK; g.fillRect(p % w, Math.floor(p / w), 1, 1); }
    t.refresh(); crack.push(t.key);
  }
  // two halves with a pale rim, and the inside of the shell behind the Mochi
  const part = (kind: 'top' | 'low'): string => {
    const t = sheet(kind), g = t.getContext(); g.imageSmoothingEnabled = false;
    for (let x = 0; x < w; x++) { const y = zig[x]; if (kind === 'top') g.drawImage(src, x, 0, 1, y, x, 0, 1, y); else g.drawImage(src, x, y, 1, h - y, x, y, 1, h - y); }
    for (let x = 0; x < w; x++) for (let i = 0; i < 3; i++) { const y = kind === 'top' ? zig[x] - 1 - i : zig[x] + i; if (shell(x, y)) { g.fillStyle = i === 0 ? INK : RIM; g.fillRect(x, y, 1, 1); } }
    t.refresh(); return t.key;
  };
  const back = sheet('back'), bg = back.getContext(); for (let y = mid - Math.round(5 * k); y < mid + 9 * k; y++) { const r = half(mid) * Math.sqrt(Math.max(0, 1 - ((y - mid - 2 * k) / (7.5 * k)) ** 2)); bg.fillStyle = INK; bg.fillRect(Math.round(cx - r), y, Math.round(r * 2), 1); bg.fillStyle = INSIDE; if (r > 3) bg.fillRect(Math.round(cx - r) + 2, y, Math.round(r * 2) - 4, 1); } back.refresh();
  // little shards from along the break
  const bits = Array.from({ length: 9 }, (_, i) => {
    const s = Math.round((7 + rnd() * 6) * k), t = scene.textures.createCanvas(`${name}_b${i}`, s, s)!, g = t.getContext(); t.setFilter(Phaser.Textures.FilterMode.NEAREST);
    const x0 = Math.round(cx + (i / 8 - 0.5) * 56 * k), y0 = mid - Math.round((6 + rnd() * 16) * k), lean = rnd() * 0.6;
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const l = y * lean, r = s - (s - y) * (1 - lean) * 0.6; if (x < l || x > r - 1 || !shell(x0 + x, y0 + y)) continue; const p = ((y0 + y) * w + x0 + x) * 4, edge = x - 1 < l || x + 1 > r - 1 || y === s - 1 || y === 0; g.fillStyle = edge ? INK : `rgb(${px[p]},${px[p + 1]},${px[p + 2]})`; g.fillRect(x, y, 1, 1); }
    t.refresh(); return t.key;
  });
  return { crack, top: part('top'), low: part('low'), back: back.key, bits, w, h, mid };
}

export class HatchShow {
  private over = false; private parts: Phaser.GameObjects.GameObject[] = []; private cut?: Cut; private root: Phaser.GameObjects.Container; private egg: Phaser.GameObjects.Sprite; private tweens: Phaser.Tweens.Tween[] = []; private timers: Phaser.Time.TimerEvent[] = []; private halves: Phaser.GameObjects.Image[] = [];

  private scene: Phaser.Scene; private host: HatchHost;
  constructor(scene: Phaser.Scene, key: string, host: HatchHost) {
    this.scene = scene; this.host = host;
    this.root = scene.add.container(0, FOOT); this.egg = eggPic(scene, 0, 0, key).setScale(SIZE); this.egg.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
    host.box.add(this.root.add(this.egg)); this.parts.push(this.root);
    host.box.once('destroy', () => this.clean());
    if (loadSettings().reduceMotion) { this.wait(350, () => this.finish()); return; }
    this.cut = cutEgg(scene, key); void this.play();
  }
  private wait(ms: number, fn?: () => void): Promise<void> { return new Promise(r => this.timers.push(this.scene.time.delayedCall(ms, () => { if (this.over) return; fn?.(); r(); }))); }
  private tween(o: Phaser.Types.Tweens.TweenBuilderConfig): Promise<void> { return new Promise(r => this.tweens.push(this.scene.tweens.add({ ...o, onComplete: () => { if (!this.over) r(); } }))); }
  private at(key: string, y = 0): Phaser.GameObjects.Image { return this.scene.add.image(0, y, key).setOrigin(0.5, 114 / 128).setScale(SIZE); }

  private async play(): Promise<void> {
    const { root } = this, c = this.cut!, s = this.scene, midY = (c.mid - 114 / 128 * c.h) * SIZE;
    const light = s.add.image(0, midY, 'mh_soft_glow').setTint(0xfff0b0).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(230, 230).setAlpha(0); root.add(light);
    await this.wait(260);
    let crack: Phaser.GameObjects.Image | undefined;
    for (let i = 0; i < STEPS; i++) {
      const a = 5 + i * 3.5; await this.tween({ targets: root, angle: { from: -a, to: a }, duration: 78 - i * 10, yoyo: true, repeat: 1 + i, ease: 'Sine.InOut' });
      root.setAngle(0); crack?.destroy(); crack = this.at(c.crack[i]); root.add(crack); this.host.sound('mh_k_crack', 0.55 + i * 0.15, i * 120);
      light.setAlpha(i * 0.22); this.chips(2 + i * 2, midY, 0.5);
      void this.tween({ targets: root, scaleX: { from: 1.07, to: 1 }, scaleY: { from: 0.94, to: 1 }, duration: 170, ease: 'Quad.Out' });
      await this.wait(i === STEPS - 1 ? 200 : 330);
    }
    // light builds up inside, the egg holds its breath
    void this.tween({ targets: light, alpha: 0.95, duration: 380 }); void this.tween({ targets: root, x: { from: -3, to: 3 }, duration: 38, yoyo: true, repeat: 5 });
    await this.tween({ targets: root, scaleX: 1.12, scaleY: 0.88, duration: 380, ease: 'Quad.In' });
    while (!this.host.ready()) await this.wait(60);
    root.setScale(1).setX(0).setAngle(0); this.egg.setVisible(false); crack?.destroy(); this.open(midY); this.host.sound('mh_k_crack', 1, -250); this.host.sound('mh_sfx_pet_affection', 0.7);
    // the Mochi peeks over the rim, then leaps out
    const { img, z } = this.host.pet(), back = this.at(c.back), low = this.at(c.low), rim = midY + 6, small = z * 0.54, tall = img.frame.height * small, cut = 0.7, peek = rim + 15 + (img.originY - cut) * tall;   // peek: the cut edge lies well inside the shell
    this.root.add([back, img, low]); this.halves.push(back, low); img.setScale(small).setPosition(0, peek + 34).setCrop(0, 0, img.frame.width, img.frame.height * cut);
    this.parts.push(img);
    await this.tween({ targets: img, y: peek, duration: 330, ease: 'Back.Out' });
    void this.tween({ targets: [low, back], angle: { from: -3, to: 3 }, duration: 90, yoyo: true, repeat: 2 }); await this.wait(430);
    await this.tween({ targets: img, y: peek + 12, scaleY: small * 0.86, duration: 130, ease: 'Quad.Out' });
    img.setCrop(); this.leave(low, back); this.finish();
  }
  /** The top of the shell flies off, shards and a ring of light go with it. */
  private open(midY: number): void {
    const s = this.scene, c = this.cut!, top = this.at(c.top), ring = s.add.circle(0, midY, 60).setStrokeStyle(10, this.host.color, 0.9), rays = s.add.graphics().setBlendMode(Phaser.BlendModes.ADD).setPosition(0, midY);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; rays.fillStyle(i % 2 ? 0xfff6cc : this.host.color, 0.4).fillTriangle(0, 0, Math.cos(a - 0.11) * 250, Math.sin(a - 0.11) * 250, Math.cos(a + 0.11) * 250, Math.sin(a + 0.11) * 250); }
    this.root.addAt(rays, 0); this.root.add([ring, top]);
    void this.tween({ targets: rays, angle: 40, alpha: { from: 1, to: 0 }, scale: { from: 0.5, to: 1.15 }, duration: 900, ease: 'Quad.Out' }); void this.tween({ targets: ring, scale: 3.4, alpha: 0, duration: 520, ease: 'Quad.Out' });
    void this.tween({ targets: top, x: 118, angle: 128, duration: 760, ease: 'Sine.Out' }); void this.tween({ targets: top, y: -150, duration: 330, ease: 'Quad.Out' }).then(() => this.tween({ targets: top, y: 60, alpha: { from: 1, to: 0 }, duration: 430, ease: 'Quad.In' }));
    this.chips(9, midY, 1);
  }
  private chips(n: number, y: number, force: number): void {
    for (let i = 0; i < n; i++) {
      const b = this.scene.add.image((i / Math.max(1, n - 1) - 0.5) * 90, y - 8, this.cut!.bits[i % this.cut!.bits.length]).setScale(SIZE * (force < 1 ? 0.6 : 1)), side = b.x / 45 + (Math.random() - 0.5) * 0.8, up = (60 + Math.random() * 90) * force; this.root.add(b);
      void this.tween({ targets: b, x: b.x + side * 110 * force, angle: side * 300, duration: 700 }); void this.tween({ targets: b, y: b.y - up, duration: 240, ease: 'Quad.Out' }).then(() => this.tween({ targets: b, y: 14, alpha: { from: 1, to: 0 }, duration: 440, ease: 'Quad.In' }));
    }
  }
  private leave(...shell: Phaser.GameObjects.Image[]): void { for (const o of shell) if (o.active) this.scene.tweens.add({ targets: o, y: o.y + 46, scaleY: SIZE * 0.7, alpha: 0, duration: 420, ease: 'Quad.In' }); }

  /** A tap: straight to the Mochi. */
  skip(): void { if (!this.over && this.host.ready()) this.finish(); }
  private finish(): void {
    if (this.over) return;
    if (!this.host.ready()) { this.wait(60, () => this.finish()); return; }
    this.over = true; this.timers.forEach(t => t.remove()); this.tweens.forEach(t => t.stop());
    const shown = this.parts[1] as Phaser.GameObjects.Sprite | undefined, flying = this.root; if (shown) { flying.remove(shown); shown.destroy(); }
    this.egg.setVisible(false); this.host.done();
    if (this.halves.length) { this.host.box.moveTo(flying, this.host.box.length - 1); flying.list.filter(o => !this.halves.includes(o as Phaser.GameObjects.Image)).forEach(o => this.scene.tweens.add({ targets: o, alpha: 0, duration: 260 })); this.leave(...this.halves); this.scene.time.delayedCall(480, () => this.clean()); } else this.clean();
  }
  private clean(): void {
    this.over = true; this.timers.forEach(t => t.remove()); this.tweens.forEach(t => t.stop()); if (this.root.active) this.root.destroy();
    const c = this.cut; this.cut = undefined; if (c) for (const k of [...c.crack, c.top, c.low, c.back, ...c.bits]) if (this.scene.textures.exists(k)) this.scene.textures.remove(k);
  }
}
