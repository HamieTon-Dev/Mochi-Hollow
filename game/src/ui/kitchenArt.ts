import Phaser from 'phaser';
import { INGREDIENTS, RECIPES } from '../data/kitchen.ts';

// Pictures and small sounds of the food cart update, loaded with the map.
const DIR = 'assets/mochi_hollow/world/kitchen/';
const EXTRA = ['cart', 'cart_open', 'spoon', 'bowl', 'backpack', 'fruit_common', 'fruit_gold', 'fruit_glitched'];
const SOUNDS = ['ding', 'plop', 'coin', 'gather'];
const KEYS = [...INGREDIENTS.map(i => i.id), ...RECIPES.map(r => r.id), ...EXTRA];
export const iconKey = (id: string) => `px_k_${id}`;
export function queueKitchenArt(scene: Phaser.Scene): void {
  for (const id of KEYS) if (!scene.textures.exists(iconKey(id))) scene.load.image(iconKey(id), `${DIR}${id}.png`);
  for (const s of SOUNDS) if (!scene.cache.audio.exists(`mh_k_${s}`)) scene.load.audio(`mh_k_${s}`, `${DIR}${s}.wav`);
}
export function crispKitchenArt(scene: Phaser.Scene): void {
  for (const id of KEYS) if (scene.textures.exists(iconKey(id))) scene.textures.get(iconKey(id)).setFilter(Phaser.Textures.FilterMode.NEAREST);
}
