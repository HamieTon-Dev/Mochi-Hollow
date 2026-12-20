// Small living things on the map: lantern light that breathes, bees at the hive, bubbles at the laundry. Pure presentation.
import Phaser from 'phaser';
import type { Lamp } from './sky.ts';

/** Where light comes from, in pixels of the 256 px picture measured from its foot. `day`: how much of it shows in daylight, `night`: at night. */
type Light = { x: number; y: number; r: number; day: number; night: number; sway: number; color?: number };
const LIGHTS: Record<string, Light> = {
  mh_prop_garden_lantern: { x: -3, y: -102, r: 250, day: 0.2, night: 1, sway: 0.24 },
  mh_b2_prop_firefly_lantern: { x: 49, y: -105, r: 250, day: 0.2, night: 1, sway: 0.24 },
  mh_b2_prop_hot_spring_pool: { x: 63, y: -112, r: 110, day: 0.2, night: 1, sway: 0.24 },
  // cozy and warm, never bright
  mh_prop_glow_mushroom_cluster: { x: 0, y: -108, r: 215, day: 0.07, night: 0.58, sway: 0.3, color: 0xffb066 },
  mh_prop_glow_mushroom_tree: { x: 0, y: -108, r: 215, day: 0.07, night: 0.58, sway: 0.3, color: 0xffb066 },
  px_st_lanterns: { x: 0, y: -78, r: 130, day: 0.2, night: 0.9, sway: 0.24 },
};
/** The light of a picture standing at (x, y) at this scale; null if it has none. */
export function lightOf(key: string, x: number, y: number, scale: number, flip = false): Lamp | null {
  const l = LIGHTS[key.replace(/~snow$/, '')]; if (!l) return null;
  return { x: x + l.x * scale * (flip ? -1 : 1), y: y + l.y * scale, r: Math.max(60, l.r * scale), day: l.day, night: l.night, sway: l.sway, color: l.color };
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
