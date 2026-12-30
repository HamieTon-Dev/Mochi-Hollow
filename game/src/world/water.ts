// Moving water and steam for the hot spring and the cat fountain. Pictures come from tools/make_water.py: a still one, and 24 frames that lie exactly on top.
import Phaser from 'phaser';
import { snowed } from './winter.ts';

const DIR = 'assets/mochi_hollow/world/water/', FOOT = 232, N = 24;
/** x, y: where the frames lie on the 256 px picture. */
const WATER: Record<string, { file: string; x: number; y: number; w: number; h: number }> = {
  mh_b2_prop_hot_spring_pool: { file: 'hot_spring_pool', x: 66, y: 40, w: 134, h: 160 },
  mh_b2_prop_cat_fountain: { file: 'cat_fountain', x: 38, y: 88, w: 96, h: 92 },
};
const still = (f: string) => `mh_${f}_still`, flow = (f: string) => `mh_${f}_water`;

export function queueWater(scene: Phaser.Scene): void {
  for (const { file, w, h } of Object.values(WATER)) {
    if (!scene.textures.exists(still(file))) scene.load.image(still(file), `${DIR}${file}_still.png`);
    if (!scene.textures.exists(flow(file))) scene.load.spritesheet(flow(file), `${DIR}${file}_water.png`, { frameWidth: w, frameHeight: h });
  }
}
/** Gives a placed picture its moving water, or returns null if it has none. The result has the same place and scale as the picture, and goes with it. */
export function addWater(scene: Phaser.Scene, im: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite, key: string, calm: boolean): Phaser.GameObjects.Sprite | null {
  const d = WATER[key]; if (!d || !scene.textures.exists(still(d.file)) || !scene.textures.exists(flow(d.file))) return null;
  const anim = `a_${flow(d.file)}`;
  if (!scene.anims.exists(anim)) scene.anims.create({ key: anim, frames: scene.anims.generateFrameNumbers(flow(d.file), { start: 0, end: N - 1 }), frameRate: 12, repeat: -1 });
  im.setTexture(snowed(scene, still(d.file)));
  const s = scene.add.sprite(im.x, im.y, flow(d.file), 0).setOrigin((128 - d.x) / d.w, (FOOT - d.y) / d.h).setScale(im.scaleX).setDepth(im.depth + 0.5);
  if (!calm) s.play({ key: anim, startFrame: Phaser.Math.Between(0, N - 1) });
  im.once(Phaser.GameObjects.Events.DESTROY, () => s.destroy());
  return s;
}
