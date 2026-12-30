// Small living things on the map: lantern light that breathes, bees at the hive, bubbles at the laundry. Pure presentation.
import Phaser from 'phaser';
import type { Lamp } from './sky.ts';

/** Where light comes from, in pixels of the 256 px picture measured from its foot. `day`: how much of it shows in daylight, `night`: at night. */
type Light = { x: number; y: number; r: number; day: number; night: number; sway: number; color?: number; pulse?: [number, number] };
/** Every lantern: softer by day, and each on its own swells brighter, then softer, every 8 to 12 seconds. */
const LANTERN = { day: 0.22, night: 0.7, sway: 0.08, pulse: [8, 12] as [number, number] }, GROVE = { x: 0, y: -108, r: 215, day: 0.07, night: 0.58, sway: 0.3, color: 0xffb066 };
/** Small lanterns painted into a 168 px station picture: places from its top left corner, `foot` is its ground line. */
const small = (foot: number, ...at: [number, number][]): Light[] => at.map(([x, y]) => ({ x: x - 84, y: y - foot * 168, r: 46, ...LANTERN }));
const LIGHTS: Record<string, Light[]> = {
  mh_prop_garden_lantern: [{ x: -3, y: -102, r: 250, ...LANTERN }],
  mh_b2_prop_firefly_lantern: [{ x: 49, y: -105, r: 250, ...LANTERN }],
  mh_b2_prop_hot_spring_pool: [{ x: 63, y: -112, r: 110, ...LANTERN }],
  // cozy and warm, never bright
  mh_prop_glow_mushroom_cluster: [GROVE], mh_prop_glow_mushroom_tree: [GROVE],
  px_st_lanterns: small(0.85, [58, 57], [82, 45], [108, 47], [130, 55]),
  px_st_wheat_grand: small(0.83, [21, 75], [145, 75], [83, 109]), px_st_sugar_grand: small(0.8, [22, 73], [148, 69], [85, 102]),
  px_st_rice_grand: small(0.86, [71, 25], [37, 49], [133, 50]), px_st_peach_grand: small(0.83, [75, 76], [148, 78], [90, 100]),
  px_st_corn_grand: small(0.83, [26, 68], [147, 68], [85, 100]), px_st_apple_grand: small(0.83, [67, 84], [107, 84]),
  px_st_pineapple_grand: small(0.8, [30, 58], [142, 58], [82, 32]), px_st_mango_grand: small(0.82, [39, 85], [79, 72], [106, 86], [127, 69], [137, 85]),
  px_st_moonmelon_grand: small(0.8, [13, 90], [155, 90]), px_st_gems: small(0.8, [119, 69]), px_st_comets: small(0.82, [35, 107], [137, 100]),
};
/** The lights of a picture standing at (x, y) at this scale. */
export function lightsOf(key: string, x: number, y: number, scale: number, flip = false): Lamp[] {
  return (LIGHTS[key.replace(/~snow$/, '')] ?? []).map(l => ({ ...l, x: x + l.x * scale * (flip ? -1 : 1), y: y + l.y * scale, r: Math.max(60, l.r * scale) }));
}

const BEE = 'mh_bee', BUBBLE = 'mh_bubble_px';
/** Tiny pictures drawn once, pixel by pixel. */
function sheet(scene: Phaser.Scene, key: string, frames: string[][], colors: Record<string, string>): void {
  if (scene.textures.exists(key)) return;
  const w = frames[0][0].length, h = frames[0].length, t = scene.textures.createCanvas(key, w * frames.length, h)!, c = t.getContext();
  frames.forEach((f, n) => { f.forEach((line, y) => [...line].forEach((ch, x) => { if (colors[ch]) { c.fillStyle = colors[ch]; c.fillRect(n * w + x, y, 1, 1); } })); t.add(n, 0, n * w, 0, w, h); });
  t.refresh(); t.setFilter(Phaser.Textures.FilterMode.NEAREST);
}
const BODY = ['..kkkkkk..', '.kyykyykk.', 'kyyykyykwk', 'kyyykyykyk', '.kyykyykk.', '..kkkkkk..'];
const BEES = [['...ww.ww..', '..wwwwww..', '...wwww...', ...BODY], ['..........', '..........', '.wwwwwwww.', ...BODY]];
const BUBBLES = [['...bbbb...', '.bbffffbb.', '.bfwwfffb.', 'bfwwfffffb', 'bfwffffffb', 'bffffffffb', 'bffffffpfb', '.bffffppb.', '.bbffffbb.', '...bbbb...'], ['b...b...b.', '..........', '..........', 'b........b', '..........', '..........', 'b........b', '..........', '..........', '.b...b...b']];

/** An invisible holder for effects inside a building: removing it stops everything in it. */
function holder(scene: Phaser.Scene, into: Phaser.GameObjects.Container, x: number, y: number): { box: Phaser.GameObjects.Container; seen: () => boolean } {
  const box = scene.add.container(x, y); into.add(box);
  return { box, seen: () => box.active && into.visible && scene.cameras.main.worldView.contains(into.x + x, into.y + y) };
}
/** Now and then a few bees leave the hive, swirl around it and fly home. `size`: width of the hive on the map. */
export function bees(scene: Phaser.Scene, into: Phaser.GameObjects.Container, x: number, y: number, size: number): Phaser.GameObjects.GameObject {
  sheet(scene, BEE, BEES, { k: '#4a3350', y: '#ffcf4a', w: '#f4fbff' });
  const { box, seen } = holder(scene, into, x, y), R = Phaser.Math;
  const swarm = () => {
    if (!box.active) return;
    if (seen()) for (let i = 0, n = R.Between(2, 4); i < n; i++) {
      const bee = scene.add.image(0, 0, BEE, 0).setScale(1.5).setVisible(false), turn = R.FloatBetween(2, 3.4) * (i % 2 ? -1 : 1), start = R.FloatBetween(0, Math.PI * 2), wide = size * R.FloatBetween(0.5, 0.78), high = wide * R.FloatBetween(0.4, 0.62), lift = -size * R.FloatBetween(0, 0.22); box.add(bee);
      const fly = { t: 0 };
      scene.tweens.add({ targets: fly, t: 1, duration: R.Between(5200, 8200), delay: i * 260, onUpdate: () => {
        if (!bee.active) return;
        const f = fly.t, out = Math.min(1, f * 5, (1 - f) * 5), o = out * out * (3 - 2 * out), a = start + f * turn * Math.PI * 2, was = bee.x;
        bee.setPosition((Math.cos(a) * wide + Math.sin(f * 37 + i) * 5) * o, (Math.sin(a) * high + lift + Math.sin(f * 61 + i * 2) * 5) * o).setVisible(f > 0).setFrame(Math.floor(f * 150) % 2);
        if (Math.abs(bee.x - was) > 0.15) bee.setFlipX(bee.x < was);
      }, onComplete: () => bee.destroy() });
    }
    next = scene.time.delayedCall(R.Between(9000, 18000), swarm);
  };
  let next = scene.time.delayedCall(R.Between(800, 5000), swarm);
  box.once(Phaser.GameObjects.Events.DESTROY, () => next.remove());
  return box;
}
/** Soap bubbles rise out of the tub, sway and pop. `half`: half the width of the foam. */
export function bubbles(scene: Phaser.Scene, into: Phaser.GameObjects.Container, x: number, y: number, half: number): Phaser.GameObjects.GameObject {
  sheet(scene, BUBBLE, BUBBLES, { b: '#5fa8e0', w: '#ffffff', p: '#f2a6d8', f: '#c4e6fbb0' });
  const { box, seen } = holder(scene, into, x, y), R = Phaser.Math;
  const blow = scene.time.addEvent({ delay: 270, loop: true, callback: () => {
    if (!seen() || R.Between(0, 9) < 1) return;
    const size = R.FloatBetween(0.9, 2.5), from = R.FloatBetween(-half, half), b = scene.add.image(from, 0, BUBBLE, 0).setScale(0.3).setAlpha(0.95), sway = R.FloatBetween(5, 13), phase = R.FloatBetween(0, 6), rise = R.Between(70, 165), go = { t: 0 }; box.add(b);
    scene.tweens.add({ targets: go, t: 1, duration: rise * 22, onUpdate: () => { if (b.active) b.setPosition(from + Math.sin(go.t * 7 + phase) * sway * go.t, -rise * go.t).setScale(size * Math.min(1, 0.3 + go.t * 3)); },
      onComplete: () => { if (!b.active) return; b.setFrame(1); scene.time.delayedCall(110, () => b.destroy()); } });
  } });
  box.once(Phaser.GameObjects.Events.DESTROY, () => blow.remove());
  return box;
}
