// The case of a card display, in the colours of its biome: the same drawing on the map and in the window.
import type Phaser from 'phaser';
import { C } from './theme.ts';
/** Wood, inside, trim. */
const LOOK: Record<string, [number, number, number]> = { sprout_meadow: [0xb07a4c, 0x5f8a56, 0xa9cf84], petal_creek: [0xa8705c, 0xa55f86, 0xf6b9cf], honey_orchard: [0xa9683a, 0xb37a2c, 0xf5c65b], tide_lagoon: [0x9a7a5c, 0x3f8196, 0x8fdbe0], starlight_grotto: [0x6d5a94, 0x43386f, 0xb9a3f0] };
export const trimOf = (biome: string): number => (LOOK[biome] ?? LOOK.sprout_meadow)[2];
export function drawStand(g: Phaser.GameObjects.Graphics, biome: string, x: number, y: number, w: number, h: number, r: number): void {
  const [wood, inside, trim] = LOOK[biome] ?? LOOK.sprout_meadow, e = r * 0.5;
  g.fillStyle(C.plum, 1).fillRoundedRect(x - 4, y - 4, w + 8, h + 8, r + 3).fillStyle(wood, 1).fillRoundedRect(x, y, w, h, r).fillStyle(0xffffff, 0.22).fillRoundedRect(x + 4, y + 3, w - 8, e * 0.6, e * 0.3);
  g.fillStyle(trim, 1).fillRoundedRect(x + e * 0.7, y + e * 0.7, w - e * 1.4, h - e * 1.4, r * 0.7).fillStyle(inside, 1).fillRoundedRect(x + e, y + e, w - e * 2, h - e * 2, r * 0.6);
}
