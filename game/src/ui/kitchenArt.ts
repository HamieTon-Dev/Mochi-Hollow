import Phaser from 'phaser';
import { BIOMES } from '../data/biomes.ts';
import { INGREDIENTS, RECIPES } from '../data/kitchen.ts';

// Pictures and small sounds of the food cart update, loaded with the map.
const DIR = 'assets/mochi_hollow/world/kitchen/';
/** Every biome has its own food cart, drawn on the same shape. Sprout Meadow's has no suffix. */
export const cartArt = (part: 'cart' | 'cart_open' | 'cart_bare', biome: string) => biome === 'sprout_meadow' ? part : `${part}_${biome}`;
const CARTS = BIOMES.flatMap(b => (['cart', 'cart_open', 'cart_bare'] as const).map(p => cartArt(p, b.id)));
const EXTRA = [...CARTS, ...CARTS.filter(c => /^cart(?!_open|_bare)/.test(c)).map(c => `side_${c}`), 'side_eggs', 'side_hatchery', 'side_arcade', 'side_capsule', 'side_mart', 'side_claw', 'side_pusher', 'side_build', ...[...'abcdef'].map(c => `shop_crystals_${c}`), ...[...'abc'].map(c => `shop_coins_${c}`), 'shop_eggs_gold', 'shop_eggs_winter', 'cart_eggs', 'pot', 'lid', 'spoon', 'bowl', 'backpack', 'fruit_common', 'fruit_gold', 'fruit_glitched'];
const SOUNDS = ['ding', 'plop', 'coin', 'gather', 'page', 'crack'];
const KEYS = [...INGREDIENTS.map(i => i.id), ...RECIPES.map(r => r.id), ...EXTRA];
export const iconKey = (id: string) => `px_k_${id}`;
export function queueKitchenArt(scene: Phaser.Scene): void {
  for (const id of KEYS) if (!scene.textures.exists(iconKey(id))) scene.load.image(iconKey(id), `${DIR}${id}.png`);
  for (const s of SOUNDS) if (!scene.cache.audio.exists(`mh_k_${s}`)) scene.load.audio(`mh_k_${s}`, `${DIR}${s}.wav`);
}
export function crispKitchenArt(scene: Phaser.Scene): void {
  for (const id of KEYS) if (scene.textures.exists(iconKey(id))) scene.textures.get(iconKey(id)).setFilter(Phaser.Textures.FilterMode.NEAREST);
}

// ---- the cart's life: smoke from the chimney and a warm oven. Used on the map and in the cooking window.
/** Places on the 256 px cart picture. */
export const CART_SPOT = { chimney: { x: 70, y: 22 }, oven: { x: 46, y: 143 } } as const;
/** A chunky pixel shape as a texture: each letter picks a colour. */
function pixelShape(scene: Phaser.Scene, key: string, rows: readonly string[], colors: Record<string, string>): string {
  if (!scene.textures.exists(key)) {
    const tex = scene.textures.createCanvas(key, rows[0].length, rows.length)!;
    rows.forEach((r, y) => [...r].forEach((c, x) => { if (colors[c]) { tex.context.fillStyle = colors[c]; tex.context.fillRect(x, y, 1, 1); } }));
    tex.refresh(); tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
  }
  return key;
}
const SMOKE = { '#': '#ffffff', o: '#e4dde6', x: '#b9aebf' };
const CLOUDS = [['...###...', '.#######.', '#########', '########o', 'o######oo', '.ooo#ooox', '..xxoxx..'], ['..###...', '.######.', '########', 'o#####oo', '.oooooox', '..xxxx..'], ['..##..', '.####.', '######', 'o###oo', '.oxxx.']];
export const heartKey = (scene: Phaser.Scene) => pixelShape(scene, 'mh_px_heart', ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'], { '#': '#f0708c' });
export const starKey = (scene: Phaser.Scene) => pixelShape(scene, 'mh_px_star', ['...#...', '...#...', '..###..', '#######', '..###..', '...#...', '...#...'], { '#': '#ffd65a' });
/** One puff that leaves the chimney small, swells, drifts with the wind and fades. `px` = screen size of one cart pixel; `low` = blow sideways, for a picture with little sky. */
export function smokePuff(scene: Phaser.Scene, into: Phaser.GameObjects.Container, x: number, y: number, px: number, low = false): void {
  const n = Phaser.Math.Between(0, CLOUDS.length - 1), im = scene.add.image(x + Phaser.Math.Between(-2, 2) * px, y, pixelShape(scene, `mh_px_smoke${n}`, CLOUDS[n], SMOKE)).setScale(px * 0.8).setAlpha(0);
  into.add(im);
  const ms = Phaser.Math.Between(2300, 3100), drift = (low ? Phaser.Math.Between(26, 50) : Phaser.Math.Between(8, 20)) * px;
  scene.tweens.add({ targets: im, y: y - (low ? Phaser.Math.Between(11, 14) : Phaser.Math.Between(34, 48)) * px, scale: px * (low ? Phaser.Math.FloatBetween(1.2, 1.5) : Phaser.Math.FloatBetween(1.9, 2.6)), duration: ms, ease: 'Sine.Out' });
  scene.tweens.add({ targets: im, x: im.x + drift, duration: ms, ease: 'Sine.In' });
  scene.tweens.chain({ targets: im, tweens: [{ alpha: 0.95, duration: 220 }, { alpha: 0, delay: ms * 0.3, duration: ms * 0.7 - 220, ease: 'Sine.In', onComplete: () => im.destroy() }] });
}
/** Soft round glow, brightest in the middle. For a graphics object with additive blending. */
export function softGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, rx: number, ry: number, color: number, strength: number): void {
  for (let i = 1; i <= 8; i++) g.fillStyle(color, strength).fillEllipse(x, y, rx * 2 * i / 8, ry * 2 * i / 8);
}
