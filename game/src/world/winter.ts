// Winter looks for the whole world: snow painted onto any picture when it is first needed, roof lights, and the fest corner.
// Pure presentation. Nothing here ships as extra art: snowy pictures are made from the normal ones and kept under their own keys.
import { oval } from '../core/ovals.ts';
import Phaser from 'phaser';

const END = '~snow', DIR = 'assets/mochi_hollow/winter/', ABOVE_SKY = 1.5e6 + 5;
export const WINTER_ART = ['tree', 'presents', 'snowman', 'egg', 'egg_gold', 'side_fest'] as const;
export const festKey = (id: typeof WINTER_ART[number]) => `px_w_${id}`;
let on = false;
export const isSnowy = (): boolean => on;

export function queueWinterArt(scene: Phaser.Scene): void { for (const id of WINTER_ART) if (!scene.textures.exists(festKey(id))) scene.load.image(festKey(id), `${DIR}${id}.png`); }
export function crispWinterArt(scene: Phaser.Scene): void { for (const id of WINTER_ART) if (scene.textures.exists(festKey(id))) scene.textures.get(festKey(id)).setFilter(Phaser.Textures.FilterMode.NEAREST); }

/** Call before a world is built. Frees snowy pictures that this world cannot use. */
export function setSnowy(scene: Phaser.Scene, winter: boolean): void {
  on = winter;
  for (const k of scene.textures.getTextureKeys()) if (k.endsWith(END) && (!winter || !scene.textures.exists(k.slice(0, -END.length)))) { scene.anims.remove(`a_${k}`); scene.textures.remove(k); }
}

/** Smooth noise 0..1, the same for every frame of a picture so nothing flickers. */
const rough = (n: number) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
const wave = (x: number, seed: number) => { const i = Math.floor(x), f = x - i, e = f * f * (3 - 2 * f); return rough(i + seed) * (1 - e) + rough(i + 1 + seed) * e; };
const cloud = (x: number, y: number, seed: number) => { const j = Math.floor(y), f = y - j, e = f * f * (3 - 2 * f); return wave(x, seed + j * 57) * (1 - e) + wave(x, seed + (j + 1) * 57) * e; };
const LEAFY = /tree|fern|cluster|succulent|bush|shrub|pine|palm|coral|reed|kelp|mushroom|flower/;

/** The key of this picture with snow on top, or the picture itself outside winter. `clear`: a box in every frame that stays free of snow (x0, y0, x1, y1), for signs. */
export function snowed(scene: Phaser.Scene, key: string, clear?: readonly [number, number, number, number]): string {
  if (!on || key.endsWith(END) || !scene.textures.exists(key)) return key;
  const to = key + END;
  if (scene.textures.exists(to)) return to;
  const from = scene.textures.get(key), src = from.getSourceImage() as HTMLImageElement, W = src.width, H = src.height;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x2 = c.getContext('2d', { willReadFrequently: true })!; x2.drawImage(src, 0, 0);
  const img = x2.getImageData(0, 0, W, H), d = img.data, leafy = LEAFY.test(key), names = from.getFrameNames();
  const cells = names.length ? names.map(n => from.get(n)) : [from.get()];
  const seed = [...key].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 9973, 7);
  for (const f of cells) {
    const w = f.cutWidth, h = f.cutHeight, deep = h * (leafy ? 0.085 : 0.066);
    for (let x = 0; x < w; x++) {
      const cap = deep * (0.45 + 0.95 * wave(x / (w * 0.045), seed)); let run = 0, air = 99, capped = false;
      for (let y = 0; y < h; y++) {
        const i = ((f.cutY + y) * W + f.cutX + x) * 4;
        if (d[i + 3] < 110) { air++; if (air > 2) run = 0; continue; }
        if (run === 0 && air < h * 0.02) { air = 0; run = 999; continue; }   // a small hole is not open sky
        if (run === 0 && capped && y > h * 0.7) run = 999;   // not between wheel spokes
        air = 0; run++; capped = true;
        let a = 0, shade = 0;
        if (run <= cap) { a = 0.97; shade = run > cap - Math.max(1.2, deep * 0.22) ? 1 : 0; }
        else if (leafy && y < h * 0.8) {
          const light = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255, n = cloud(x / (w * 0.055), y / (h * 0.04), seed) + light * 0.35 - y / h * 0.28;
          if (n > 0.62) { a = Math.min(0.92, (n - 0.62) * 9); shade = n < 0.68 ? 1 : 0; }
        }
        if (!a || (clear && x >= clear[0] && x < clear[2] && y >= clear[1] && y < clear[3])) continue;
        const [r, g, b] = shade ? [196, 214, 238] : [247, 251, 255];
        d[i] += (r - d[i]) * a; d[i + 1] += (g - d[i + 1]) * a; d[i + 2] += (b - d[i + 2]) * a;
      }
    }
  }
  x2.putImageData(img, 0, 0);
  const tex = scene.textures.addCanvas(to, c)!;
  for (const n of names) { const f = from.get(n); tex.add(n, 0, f.cutX, f.cutY, f.cutWidth, f.cutHeight); }
  if (key.startsWith('px_')) tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
  return to;
}

// ------------------------------------------------------------------ lights
const COLORS = [0xff5a5a, 0xffd24a, 0x5ad47a, 0x62b4ff, 0xff8ad8], BULB = 'mh_w_bulb', SHINE = 'mh_soft_glow';
type Bulb = { im: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image; n: number; /** Lights on the tree shine stronger. */ strong: boolean };
const strings = new WeakMap<Phaser.Scene, Set<Bulb[]>>();
function bulbTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(BULB)) return;
  const t = scene.textures.createCanvas(BULB, 14, 14)!, c = t.getContext();
  c.fillStyle = '#4a3350'; c.beginPath(); c.arc(7, 7, 6.5, 0, 7); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(7, 7, 4.8, 0, 7); c.fill(); t.refresh();
}
/** Call once per world: the lights of a scene blink together, every second bulb at a time. */
export function startLights(scene: Phaser.Scene, still: boolean): void {
  strings.set(scene, new Set()); bulbTexture(scene); let beat = 0;
  if (!still) scene.time.addEvent({ delay: 620, loop: true, callback: () => { beat++; for (const s of strings.get(scene) ?? []) for (const b of s) shine(b, beat); } });
}
const shine = (b: Bulb, beat: number) => { const lit = (b.n + beat) % 2 === 0; b.im.setAlpha(lit ? 1 : 0.72); b.glow.setAlpha(b.strong ? (lit ? 1 : 0.42) : lit ? 0.62 : 0.12); };
function bulbs(scene: Phaser.Scene, into: Phaser.GameObjects.Container, at: { x: number; y: number }[], size: number, strong = false): Phaser.GameObjects.GameObject[] {
  const list: Bulb[] = at.map((p, n) => {
    const color = COLORS[n % COLORS.length], im = scene.add.image(p.x, p.y, BULB).setTint(color).setScale(size);
    // the glow lies above the night, so lights shine in the dark
    const glow = scene.add.image(into.x + p.x, into.y + p.y, SHINE).setTint(color).setBlendMode(Phaser.BlendModes.ADD).setDepth(ABOVE_SKY).setDisplaySize((strong ? 72 : 46) * size, (strong ? 72 : 46) * size);
    into.add(im); const b = { im, glow, n, strong }; shine(b, 0); return b;
  });
  strings.get(scene)?.add(list);
  if (list[0]) list[0].im.once(Phaser.GameObjects.Events.DESTROY, () => { strings.get(scene)?.delete(list); list.forEach(b => b.glow.destroy()); });
  return list.map(b => b.im);
}

/** Height of the topmost solid pixel per column, for hanging things along a roof. */
const lines = new Map<string, number[]>();
function roof(scene: Phaser.Scene, key: string): number[] {
  const hit = lines.get(key); if (hit) return hit;
  const f = scene.textures.getFrame(key, scene.textures.get(key).getFrameNames()[0]), c = document.createElement('canvas'); c.width = f.cutWidth; c.height = f.cutHeight;
  const x2 = c.getContext('2d', { willReadFrequently: true })!; x2.drawImage(f.source.image as HTMLImageElement, f.cutX, f.cutY, c.width, c.height, 0, 0, c.width, c.height);
  const d = x2.getImageData(0, 0, c.width, c.height).data, out: number[] = [];
  for (let x = 0; x < c.width; x++) { let y = 0; while (y < c.height && d[(y * c.width + x) * 4 + 3] < 128) y++; out.push(y); }
  lines.set(key, out); return out;
}
/** A garland with blinking bulbs along the roof of a building. `im` must be inside `into`. Returns what to destroy when the building changes. */
export function roofLights(scene: Phaser.Scene, into: Phaser.GameObjects.Container, im: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite, key: string): Phaser.GameObjects.GameObject[] {
  if (!on || !scene.textures.exists(key)) return [];
  const top = roof(scene, key), w = top.length, h = im.height, s = im.scaleX, solid = top.map((y, x) => [x, y]).filter(p => p[1] < h * 0.62).map(p => p[0]);
  if (solid.length < 20) return [];
  const a = solid[0], z = solid[solid.length - 1], span = z - a, x0 = a + span * 0.07, x1 = z - span * 0.07;
  // the string sags between hooks and keeps clear of chimneys: each point hangs from the median roof height around it
  const high = (x: number) => { const r = Math.round(span * 0.07), v = top.slice(Math.max(0, Math.round(x) - r), Math.round(x) + r + 1).filter(y => y < h).sort((p, q) => p - q); return v[v.length >> 1] ?? h * 0.3; };
  const hooks = 5, sag = h * 0.035, drop = h * 0.085, at = (u: number) => { const k = u * (hooks - 1), i = Math.min(hooks - 2, Math.floor(k)), f = k - i, X = (n: number) => x0 + (x1 - x0) * n / (hooks - 1); return { x: (X(k) - w * im.originX) * s + im.x, y: (high(X(i)) * (1 - f) + high(X(i + 1)) * f + drop + Math.sin(f * Math.PI) * sag - h * im.originY) * s + im.y }; };
  const g = scene.add.graphics(), pts = Array.from({ length: 41 }, (_, i) => at(i / 40));
  for (const [col, wide] of [[0x2f5a3c, 8], [0x4f8f58, 4.5]] as const) { g.lineStyle(wide, col, 1).beginPath(); pts.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.strokePath(); }
  into.add(g);
  const n = Math.max(6, Math.round((x1 - x0) * s / 24));
  return [g, ...bulbs(scene, into, Array.from({ length: n }, (_, i) => { const p = at((i + 0.5) / n); return { x: p.x, y: p.y + 5 }; }), 1)];
}

// ------------------------------------------------------------------ ground and the fest corner
/** Frosted grass that the paths lie on top of, so the walks stay clear. */
export function snowGround(scene: Phaser.Scene, w: number, h: number, rnd: Phaser.Math.RandomDataGenerator): void {
  if (!on) return;
  scene.add.rectangle(0, 0, w, h, 0xf4f9ff, 0.62).setOrigin(0).setDepth(-8.6e5);
  for (let i = 0; i < Math.round(w * h / 190000); i++) scene.add.image(rnd.between(0, w), rnd.between(0, h), SHINE).setTint(0xffffff).setAlpha(0.75).setDepth(-8.5e5).setDisplaySize(rnd.between(260, 620), rnd.between(160, 340));
}
/** Snow heaped against the foot of something that stands outside. */
export function drifts(scene: Phaser.Scene, x: number, y: number, half: number): void {
  if (!on) return;
  const g = scene.add.graphics({ x, y: y - half * 0.16 }).setDepth(y - 400), lumps = [[-0.92, -0.06, 0.62], [-0.62, 0.08, 0.6], [0.95, -0.04, 0.58], [0.62, 0.1, 0.52]] as const;
  g.fillStyle(0xbfd3ee, 0.85); for (const [dx, dy, w] of lumps) g.fillEllipse(dx * half, dy * half + 5, half * w * 1.06, half * w * 0.44);
  g.fillStyle(0xf8fbff, 1); for (const [dx, dy, w] of lumps) g.fillEllipse(dx * half, dy * half, half * w, half * w * 0.4);
}
/** The Christmas tree with presents and a snowman. Tap it to open the fest window. */
export class FestCorner extends Phaser.GameObjects.Container {
  constructor(scene: Phaser.Scene, x: number, y: number, still: boolean) {
    super(scene, x, y);
    scene.add.existing(this);
    const K = 1.2, at = (id: 'tree' | 'presents' | 'snowman', dx: number, dy: number, k: number, oy: number) => scene.add.image(dx, dy, festKey(id)).setOrigin(0.5, oy).setScale(k);
    this.add([oval(scene, 0, -6, 300, 64, 0x4a3350, 0.18), at('tree', 0, 0, K, 250 / 256), at('snowman', -128, 8, 0.75, 113 / 128), at('presents', 124, 14, 0.75, 115 / 128)]);
    const spots = [[0.3, 0.1], [0.42, 0.16], [0.54, 0.22], [0.66, 0.28]].flatMap(([v, half], row) => Array.from({ length: row + 3 }, (_, i) => { const f = row + 2 ? i / (row + 2) : 0.5; return { x: (f * 2 - 1) * half * 256 * K, y: (v - 250 / 256 + Math.sin(f * Math.PI) * 0.045) * 256 * K }; }));
    bulbs(scene, this, spots, 0.95, true);
    // the star: a wide soft halo, a bright heart and slow rays, day and night
    const star = (size: number, color: number, alpha: number) => scene.add.image(x - 1, y - 225 * K, SHINE).setTint(color).setBlendMode(Phaser.BlendModes.ADD).setDepth(ABOVE_SKY).setDisplaySize(size, size).setAlpha(alpha);
    const halo = star(210, 0xffc84a, 0.6), heart = star(74, 0xfff0b0, 0.9), rays = [0, 90].map(a => star(1, 0xffe9a0, 0.55).setDisplaySize(150, 9).setAngle(a));
    if (!still) {
      scene.tweens.add({ targets: halo, alpha: 0.85, scale: halo.scaleX * 1.14, duration: 1900, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      scene.tweens.add({ targets: rays, alpha: 0.95, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    }
    this.once(Phaser.GameObjects.Events.DESTROY, () => [halo, heart, ...rays].forEach(o => o.destroy()));
    this.setDepth(y).setInteractive({ useHandCursor: true, hitArea: new Phaser.Geom.Rectangle(-170, -295, 340, 320), hitAreaCallback: Phaser.Geom.Rectangle.Contains });
  }
}
