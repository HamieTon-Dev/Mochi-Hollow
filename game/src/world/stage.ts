// The concert stage of a larger town: one painted stage per biome (owner's picks, 2026-12-21; art: work/raw/concert_stage). It stands at the back of the concert area, so the ground in front stays free for the crowd.
import { oval } from '../core/ovals.ts';
import { tr } from '../core/i18n.ts';
import Phaser from 'phaser';
import { CONCERT } from '../data/venues.ts';
import { CSS, FONT } from '../ui/theme.ts';
import { WORLD_SCALE } from './layout.ts';

export const STAGE_NAMES: Record<string, string> = { sprout_meadow: 'Flower Bandstand', petal_creek: 'Lily Pad Stage', honey_orchard: 'Honey Hive Stage', tide_lagoon: 'Seashell Stage', starlight_grotto: 'Crescent Moon Stage' };
export const stageKey = (biome: string) => `mh_stage_${biome}`;
/** Asks for the picture; true when it still has to load. */
export function queueStage(scene: Phaser.Scene, biome: string): boolean {
  if (!STAGE_NAMES[biome] || scene.textures.exists(stageKey(biome))) return false; scene.load.image(stageKey(biome), `assets/mochi_hollow/world/stage/${biome}.png`); return true;
}
/** How far below the middle of the concert area the stage stands, and how far half of it reaches to the sides. */
export const STAGE = { feet: CONCERT.h / 2 - 80, half: 370, scale: WORLD_SCALE, /** Ground kept free around the picture: to the sides a whole Mochi wide, so no ear or tail reaches behind a speaker (owner, 2026-12-21: "widen the not allowed zone of speakers so that nothing from Mochis clip on it"); in front only a little, because a Mochi there is drawn on top of the stage. */ keep: { side: 84, front: 0, back: 24 } };
export class StageView extends Phaser.GameObjects.Container {
  readonly pic: Phaser.GameObjects.Image;
  /** x, y: the middle of the concert area. */
  constructor(scene: Phaser.Scene, x: number, y: number, biome: string) {
    super(scene, x, y + STAGE.feet); scene.add.existing(this); scene.textures.get(stageKey(biome)).setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.pic = scene.add.image(0, 0, stageKey(biome)).setOrigin(0.5, 1).setScale(STAGE.scale);
    this.add([oval(scene, 0, -14, this.pic.displayWidth * 0.94, 60, 0x4a2e4a, 0.18), this.pic, scene.add.text(0, 30, tr('Concert Stage'), { fontFamily: FONT.body, fontSize: '24px', fontStyle: 'bold', color: CSS.plum, stroke: CSS.cream, strokeThickness: 6 }).setOrigin(0.5)]);
    this.setDepth(this.y - 40);
  }
  /** During a concert the crowd comes right up to the stage and is drawn in front of it, never behind (owner, 2026-12-21); otherwise the
   * stage hides what stands behind it. */
  front(crowd: boolean): void { this.setDepth(crowd ? this.y - this.pic.displayHeight - 60 : this.y - 40); }
}
