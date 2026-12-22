// Holographic cards (owner, 2026-12-21): from Rare up, every rarity shines in its own moving way. The light is worked out dot by dot in the size of the card art, 16 pictures that run round.
// Glitched and Glitched Encrypted have the glitched holo (Glitched since 2026-12-22; before that a plain mosaic, which is kept in case the owner wants the two to differ again).
import Phaser from 'phaser';
export const HOLO_W = 118, HOLO_H = 166;
const N = 16, COLS = 4;
type Kind = 'waves' | 'hearts' | 'rays' | 'mosaic' | 'embers' | 'bolts' | 'stars' | 'ripples' | 'code' | 'glitch';
const KIND: (Kind | null)[] = [null, null, 'waves', 'hearts', 'rays', 'glitch', 'embers', 'bolts', 'stars', 'ripples', 'code', 'glitch'];
export const isHolo = (tier: number) => !!KIND[tier];
export const glitchy = (tier: number) => tier === 5 || tier === 11;
const TAU = Math.PI * 2, wave = (x: number) => 0.5 + 0.5 * Math.cos(TAU * x), peak = (x: number, sharp: number) => wave(x) ** sharp;
const noise = (a: number, b: number) => { let h = Math.imul(a + 71, 374761393) ^ Math.imul(b + 13, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32; };
const HEART = ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000'], STAR = ['0001000', '0001000', '0011100', '1111111', '0011100', '0001000', '0001000'];
const stamp = (pic: string[], x: number, y: number) => pic[y]?.[x] === '1' ? 1 : 0;
const mod = (a: number, n: number) => ((a % n) + n) % n;
/** Light at a dot: [strength 0 to 1, place in the rainbow]. t runs from 0 to 1 and ends as it began. */
const LIGHT: Record<Kind, (x: number, y: number, t: number) => [number, number]> = {
  waves: (x, y, t) => { const d = (x + y * 0.55) / 105; return [peak(d - t, 5) * 0.75 + 0.1, d * 1.4]; },
  hearts: (x, y, t) => { const row = Math.floor(y / 13), u = x + (row % 2) * 8, h = stamp(HEART, mod(u, 16) - 4, mod(y, 13) - 3), d = (x - y * 0.7) / 90; return [h * (0.25 + 0.75 * peak(d - t, 2)) + peak(d - t, 9) * 0.35, d + 0.85]; },
  rays: (x, y, t) => { const dx = x - 59, dy = y - 78, a = Math.atan2(dy, dx) / TAU, r = Math.hypot(dx, dy); return [peak(a * 12 - t, 3) * Math.min(1, r / 40) * 0.75 + 0.06, 0.1 + 0.09 * wave(a * 12 + r / 60) + a]; },
  mosaic: (x, y, t) => { const c = Math.floor((x + y) / 14), q = Math.floor((x - y + 400) / 14), n = noise(c, q); return [0.08 + 0.7 * peak(n - t, 3), n + (x + y) / 400]; },
  embers: (x, y, t) => { const c = Math.floor(x / 8), n = noise(c, 3), v = mod(y / 166 + t * (n > 0.5 ? 2 : 1) + n, 1), near = Math.abs(mod(x, 8) - 4 - Math.round(1.6 * Math.sin(TAU * (y / 40 + n)))) < 1.6 ? 1 : 0; return [near * peak(v * 3, 10) + 0.4 * peak((y + 9 * Math.sin(TAU * x / 59)) / 83 + t, 6), 0.02 + 0.14 * wave(y / 80 + n)]; },
  bolts: (x, y, t) => { let s = 0; for (let i = 0; i < 4; i++) { const zz = 14 + i * 30 + 11 * (Math.abs(mod(y / 34 + i * 0.4, 1) - 0.5) * 4 - 1), d = Math.abs(x - zz), on = peak(t - noise(i, 9), 12) + 0.18; s += (d < 1.3 ? 1 : d < 3.5 ? 0.3 : 0) * on; } return [Math.min(1, s) + 0.18 * peak((x - y) / 120 - t, 6), 0.14 + 0.12 * wave(y / 90) + (x > 60 ? 0.35 : 0) * wave(t)]; },
  stars: (x, y, t) => { const c = Math.floor(x / 15), r = Math.floor(y / 15), n = noise(c, r), ox = 3 + Math.floor(n * 5), oy = 3 + Math.floor(noise(r, c + 5) * 5), s = n > 0.35 ? stamp(STAR, mod(x, 15) - ox, mod(y, 15) - oy) : 0, d = (x + y) / 140; return [s * (0.15 + 0.85 * peak(t - n * 3, 3)) + 0.3 * peak(d + t, 4), 0.5 + 0.35 * wave(d)]; },
  ripples: (x, y, t) => { const r = Math.hypot(x - 59, (y - 118) * 1.25); return [peak(r / 27 - t, 6) * Math.max(0.15, 1 - r / 150) * 0.85, 0.45 + r / 260]; },
  code: (x, y, t) => { const c = Math.floor(x / 7), r = Math.floor(y / 7), n = noise(c, 1), on = noise(c, r + 40) > 0.4 && mod(x, 7) > 1 && mod(y, 7) > 1 && (noise(c * 9 + mod(x, 7), r * 7 + mod(y, 7)) > 0.3) ? 1 : 0; return [on * peak((r / 24 - t) * 1 + n, 3) + 0.06, 0.33 + 0.18 * wave(n + r / 24)]; },
  glitch: (x, y, t) => {
    const f = Math.round(t * N), row = Math.floor(y / 9), n = noise(row, f), slip = n > 0.68 ? Math.round((noise(row, f + 50) - 0.5) * 60) : 0, u = x + slip, d = (u + y * 0.55) / 80;
    const block = noise(Math.floor(u / 11), row * 3 + f * 17) > 0.93 ? 0.8 : 0; return [Math.min(1, peak(d - t, 4) * 0.7 + block + (slip && y % 3 === 0 ? 0.45 : 0) + 0.08), slip ? (n > 0.84 ? 0.5 : 0.88) : d * 1.3 + t]; },
};
/** The moving light of a rarity as an animation; made the first time a card needs it. */
function holoKey(scene: Phaser.Scene, tier: number): string {
  const kind = KIND[tier]!, key = `mh_holo_${kind}`; if (scene.textures.exists(key) && scene.anims.exists(key)) return key;
  if (!scene.textures.exists(key)) {
    const tex = scene.textures.createCanvas(key, HOLO_W * COLS, HOLO_H * N / COLS)!, g = tex.getContext(), im = g.createImageData(HOLO_W, HOLO_H), px = im.data, col = [0, 0, 0];
    for (let f = 0; f < N; f++) {
      for (let y = 0, o = 0; y < HOLO_H; y++) for (let x = 0; x < HOLO_W; x++, o += 4) {
        const [s, h] = LIGHT[kind](x, y, f / N), a = Math.round(Math.min(1, s) * 8) / 8;   // few steps of light: it stays pixel art
        for (let i = 0; i < 3; i++) col[i] = 0.42 + 0.58 * Math.min(1, Math.max(0, Math.abs(mod(h + [0, 2 / 3, 1 / 3][i], 1) * 6 - 3) - 1));
        px[o] = col[0] * 255; px[o + 1] = col[1] * 255; px[o + 2] = col[2] * 255; px[o + 3] = a * 255;
      }
      const X = f % COLS * HOLO_W, Y = Math.floor(f / COLS) * HOLO_H; g.putImageData(im, X, Y); tex.add(`h${f}`, 0, X, Y, HOLO_W, HOLO_H);
    }
    tex.refresh(); tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
  }
  if (!scene.anims.exists(key)) scene.anims.create({ key, frames: Array.from({ length: N }, (_, f) => ({ key, frame: `h${f}` })), frameRate: kind === 'glitch' ? 9 : 10, repeat: -1 });
  return key;
}
/** A layer of light over the picture of a card, with its top left corner at x, y. */
export function holoLayer(scene: Phaser.Scene, tier: number, x: number, y: number, k: number, strength: number, still: boolean): Phaser.GameObjects.Sprite {
  const key = holoKey(scene, tier), s = scene.add.sprite(x, y, key, 'h3').setOrigin(0).setScale(k).setAlpha(strength).setBlendMode(Phaser.BlendModes.ADD); if (!still) s.play(key); return s;
}
/** The Mochi of a glitched holo card slips apart into a blue and a pink copy now and then. */
export function glitchPet(scene: Phaser.Scene, box: Phaser.GameObjects.Container, pet: Phaser.GameObjects.Sprite, k: number): void {
  const ghosts = [0x3df5ff, 0xff4fd8].map(c => scene.add.sprite(pet.x, pet.y, pet.texture.key, pet.frame.name).setOrigin(pet.originX, pet.originY).setScale(pet.scaleX).setTint(c).setTintMode(Phaser.TintModes.FILL).setAlpha(0.55).setVisible(false)); box.addAt(ghosts, box.getIndex(pet));
  const x0 = pet.x; let n = Math.floor(Math.random() * 20);
  const timer = scene.time.addEvent({ delay: 80, loop: true, callback: () => { const on = ++n % 24 < 6 && n % 24 !== 3, d = (2 + n * 7 % 5) * k; ghosts.forEach((g, i) => g.setTexture(pet.texture.key, pet.frame.name).setVisible(on).setX(x0 + (i ? d : -d))); pet.setX(on && n % 2 ? x0 + (n % 4 ? k : -k) * 1.5 : x0); } });
  pet.once(Phaser.GameObjects.Events.DESTROY, () => timer.remove());
}
