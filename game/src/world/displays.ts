// A card display on the map: a sign where it can be built, then a wooden case with three cards behind glass.
import Phaser from 'phaser';
import { cardOf } from '../data/cards.ts';
import { DISPLAY } from '../data/venues.ts';
import type { Shelf } from '../game/displays.ts';
import { C, CSS, FONT } from '../ui/theme.ts';
import { CARD_H, CARD_W, drawCard } from '../ui/cardArt.ts';
import { drawStand, trimOf } from '../ui/displayStand.ts';

const CW = 74, CH = CW * CARD_H / CARD_W, STEP = 84, BW = STEP * 3 + 22, BH = CH + 28, FLOOR = -26;
export class DisplayView extends Phaser.GameObjects.Container {
  readonly no: number; private readonly biome: string; private key = ''; private body2: Phaser.GameObjects.Container; private note: Phaser.GameObjects.Text;
  constructor(scene: Phaser.Scene, x: number, y: number, biome: string, no: number) {
    super(scene, x, y); this.biome = biome; this.no = no; scene.add.existing(this); this.body2 = scene.add.container(0, 0);
    const words = (at: number, s: string, size: number) => scene.add.text(0, at, s, { fontFamily: FONT.body, fontSize: `${size}px`, fontStyle: 'bold', color: CSS.plum, stroke: CSS.cream, strokeThickness: 6 }).setOrigin(0.5);
    this.note = words(60, '', 22).setColor('#bc7b50');
    this.add([scene.add.ellipse(0, -2, 236, 34, C.plumDeep, 0.2), this.body2, words(32, 'Card Display', 24), this.note]);
    this.setDepth(y).setInteractive({ useHandCursor: true, hitArea: new Phaser.Geom.Rectangle(-140, -190, 280, 270), hitAreaCallback: Phaser.Geom.Rectangle.Contains });
  }
  /** `art`: are the card pictures there yet? */
  refresh(stage: 'locked' | 'ready' | 'built', shelf: Shelf | null, art: boolean): void {
    const key = `${stage}:${art}:${shelf?.join()}`; if (key === this.key) return; this.key = key;
    this.note.setText(stage === 'locked' ? `Biome Lv ${DISPLAY.level}` : stage === 'ready' ? 'Ready to build!' : shelf!.every(x => !x) ? 'Tap to add cards' : '');
    const s = this.scene, b = this.body2, g = s.add.graphics(); b.removeAll(true); b.add(g);
    if (stage !== 'built') {   // two posts and a board with a card on it
      for (const x of [-46, 38]) g.fillStyle(C.plum, 1).fillRoundedRect(x - 2, -96, 14, 96, 4).fillStyle(0xb07a4c, 1).fillRoundedRect(x, -94, 10, 92, 3);
      g.fillStyle(C.plum, 1).fillRoundedRect(-68, -134, 136, 84, 12).fillStyle(0xc89262, 1).fillRoundedRect(-64, -130, 128, 76, 9).fillStyle(0xffffff, 0.2).fillRoundedRect(-58, -127, 116, 7, 3);
      for (const [x, a] of [[-24, 0.55], [0, 0.8], [24, 1]] as const) g.fillStyle(C.plum, a).fillRoundedRect(x - 15, -121, 30, 58, 5).fillStyle(stage === 'ready' ? trimOf(this.biome) : 0xcfc3c0, a).fillRoundedRect(x - 12, -118, 24, 52, 3);
      return;
    }
    for (const x of [-BW / 2 + 18, BW / 2 - 32]) g.fillStyle(C.plum, 1).fillRoundedRect(x - 3, FLOOR - 14, 20, 42, 5).fillStyle(0x8a5c3a, 1).fillRoundedRect(x, FLOOR - 12, 14, 37, 4);
    drawStand(g, this.biome, -BW / 2, FLOOR - BH, BW, BH, 14); const y = FLOOR - BH / 2;
    // a little roof with a scalloped edge
    g.fillStyle(C.plum, 1).fillRoundedRect(-BW / 2 - 12, FLOOR - BH - 22, BW + 24, 28, 10).fillStyle(trimOf(this.biome), 1).fillRoundedRect(-BW / 2 - 8, FLOOR - BH - 18, BW + 16, 20, 7).fillStyle(0xffffff, 0.3).fillRoundedRect(-BW / 2, FLOOR - BH - 15, BW, 5, 2);
    shelf!.forEach((id, i) => {
      const x = (i - 1) * STEP, card = id ? cardOf(id) : undefined;
      if (card && art) b.add(drawCard(s, card, CW, true).setPosition(x, y)); else g.fillStyle(C.cream, 0.18).fillRoundedRect(x - CW / 2, y - CH / 2, CW, CH, 5).lineStyle(2.5, C.cream, 0.75).strokeRoundedRect(x - CW / 2, y - CH / 2, CW, CH, 5);
    });
    // light on the glass
    const glass = s.add.graphics().fillStyle(0xffffff, 0.16).fillPoints([[-70, y - CH / 2], [-40, y - CH / 2], [-86, y + CH / 2], [-116, y + CH / 2]].map(([u, v]) => new Phaser.Math.Vector2(u, v)), true).fillPoints([[60, y - CH / 2], [72, y - CH / 2], [26, y + CH / 2], [14, y + CH / 2]].map(([u, v]) => new Phaser.Math.Vector2(u, v)), true); b.add(glass);
  }
}
