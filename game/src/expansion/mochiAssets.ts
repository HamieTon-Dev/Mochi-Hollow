import Phaser from 'phaser';
import { playable } from '../core/sound.ts';

// Resolve this URL relative to the deployed app, including Capacitor's web root.
export const EXPANSION_ROOT = './assets/mochi_expansion/';
export type ExpansionAsset = {
  key: string;
  path: string;
  type: 'image' | 'spritesheet' | 'audio';
  group: string;
  frameConfig?: { frameWidth: number; frameHeight: number };
  width?: number;
  height?: number;
  frameCount?: number;
};
export type ExpansionAnimation = {
  key: string; texture: string; start: number; end: number;
  frameRate: number; repeat: number;
};
export type PetAsset = {
  texture: string; pivot: [number, number]; clips: Record<string, string>;
  name?: string; speciesId?: string; stage?: string; facing?: string;
  sourceQuality?: string;
};
export type MapDecoration = { key: string; x: number; y: number; depth: number; scale: number; };
export type NestSlot = {
  id: string; x: number; y: number; nestKey: string;
  eggCenterOffset: [number, number]; unlockCapacity: number; scale: number;
};
export type ExpansionMap = {
  id: string; name: string; background: string; size: [number, number];
  walkPolygon: [number, number][];

  decorations: MapDecoration[]; spawnPoints: [number, number][];
  slots?: NestSlot[];
};
export function preloadExpansionManifests(scene: Phaser.Scene, root = EXPANSION_ROOT): void {
  for (const name of ['assets']) {   // the game uses only the asset list; the pack's other manifests stay in the dev library
    const key = 'mh_manifest_' + name;
    if (!scene.cache.json.exists(key)) scene.load.json(key, root + 'data/' + name + '.json');
  }
}

// Invoke in your next scene's preload() after preloading manifests. Never load all
// 192 concepts, all growth forms and all hatching sheets at once on Android.
export function queueExpansionAssets(
  scene: Phaser.Scene, assetList: ExpansionAsset[], groups: readonly string[],
  root = EXPANSION_ROOT, exactKeys: readonly string[] = []
): void {
  const wantedGroups = new Set(groups), wantedKeys = new Set(exactKeys);
  for (const asset of assetList) {
    if (!wantedGroups.has(asset.group) && !wantedKeys.has(asset.key)) continue;
    const url = root + asset.path;
    if (asset.type === 'audio') {
      if (!scene.cache.audio.exists(asset.key)) scene.load.audio(asset.key, [playable(url)]);
    } else if (!scene.textures.exists(asset.key)) {
      if (asset.type === 'spritesheet' && asset.frameConfig)
        scene.load.spritesheet(asset.key, url, asset.frameConfig);
      else if (asset.type === 'image') scene.load.image(asset.key, url);
    }
  }
}
export function registerExpansionAnimations(scene: Phaser.Scene, list: ExpansionAnimation[]): void {
  for (const anim of list) {
    if (!scene.textures.exists(anim.texture) || scene.anims.exists(anim.key)) continue;
    scene.anims.create({
      key: anim.key,
      frames: scene.anims.generateFrameNumbers(anim.texture, { start: anim.start, end: anim.end }),
      frameRate: anim.frameRate,
      repeat: anim.repeat
    });
  }
}
export function registerHatchAnimation(scene: Phaser.Scene, hatch: {
  key: string; frames: {key: string; frame: number}[]; frameRate: number; repeat: number;
}): void {
  if (scene.anims.exists(hatch.key)) return;
  if (!hatch.frames.every(frame => scene.textures.exists(frame.key))) throw new Error('Load the selected egg family hatch group before registering.');
  scene.anims.create({key: hatch.key, frames: hatch.frames, frameRate: hatch.frameRate, repeat: hatch.repeat});
}

export function drawHabitat(scene: Phaser.Scene, map: ExpansionMap): void {
  scene.add.image(0, 0, map.background).setOrigin(0, 0).setDisplaySize(...map.size).setDepth(-10000);
  for (const p of map.decorations) {
    scene.add.image(p.x, p.y, p.key).setOrigin(0.5, 232 / 256).setScale(p.scale).setDepth(p.depth);
  }
}
export function spawnMochi(scene: Phaser.Scene, x: number, y: number, form: PetAsset, displayScale = 1): Phaser.GameObjects.Sprite {
  return scene.add.sprite(x, y, form.texture, 0).setOrigin(...form.pivot).setScale(displayScale)
    .setDepth(y).play(form.clips.idle);
}
export function playMochiClip(sprite: Phaser.GameObjects.Sprite, form: PetAsset, clip: string): void {
  if (sprite.texture.key !== form.texture) sprite.setTexture(form.texture);
  sprite.setOrigin(...form.pivot).play(form.clips[clip] ?? form.clips.idle, true);
}
export function moveMochi(
  scene: Phaser.Scene, sprite: Phaser.GameObjects.Sprite, currentForm: PetAsset,
  x: number, y: number, directionForms: Partial<Record<'south'|'north'|'east'|'west', PetAsset>> = {},
  speed = 70
): Phaser.Tweens.Tween {
  // Caller must route around obstacles and stay inside the map walk polygon.
  const dx = x - sprite.x, dy = y - sprite.y;
  const dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'west' : 'east') : (dy < 0 ? 'north' : 'south');
  const form = directionForms[dir] ?? currentForm;
  playMochiClip(sprite, form, 'walk');
  return scene.tweens.add({
    targets: sprite, x, y, duration: Math.max(60, Math.hypot(dx,dy)*1000/Math.max(speed,1)),
    ease: 'Linear',
    onUpdate: () => sprite.setDepth(sprite.y),
    onComplete: () => { sprite.setDepth(sprite.y); playMochiClip(sprite, form, 'idle'); }
  });
}
