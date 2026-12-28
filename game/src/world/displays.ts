// A card display on the map: the storybook on its easel, with the player's cards in its eight frames. Its lanterns glow at night.
import { oval } from '../core/ovals.ts';
import { tr } from '../core/i18n.ts';
import Phaser from 'phaser';
import { cardOf } from '../data/cards.ts';
import { DISPLAY } from '../data/venues.ts';
import type { Shelf } from '../game/displays.ts';
import { C, CSS, FONT } from '../ui/theme.ts';
import { BOOK, BOOK_LIT, bookSprite, miniCard, slotAt } from '../ui/displayStand.ts';
import type { Lamp } from './sky.ts';
import { WORLD_SCALE } from './layout.ts';

/** Above the night shade, like the lit windows of the machines (world/views.ts). */
const LIT_DEPTH = 1.5e6 + 4, K = WORLD_SCALE;
export class DisplayView extends Phaser.GameObjects.Container {
  readonly no: number; private key = ''; private cards: Phaser.GameObjects.Container; private note: Phaser.GameObjects.Text; private book: Phaser.GameObjects.Sprite; private lit: Phaser.GameObjects.Sprite; private halo: Phaser.GameObjects.Image[];
  constructor(scene: Phaser.Scene, x: number, y: number, no: number, still: boolean) {
    super(scene, x, y); this.no = no; scene.add.existing(this); this.cards = scene.add.container(0, 0); this.book = bookSprite(scene, K, still);
    const words = (at: number, s: string, size: number) => scene.add.text(0, at, s, { fontFamily: FONT.body, fontSize: `${size}px`, fontStyle: 'bold', color: CSS.plum, stroke: CSS.cream, strokeThickness: 6 }).setOrigin(0.5);
    this.note = words(60, '', 22).setColor('#bc7b50');
    this.add([oval(scene, 0, -6, 250, 36, C.plumDeep, 0.2), this.book, this.cards, words(32, tr('Card Display'), 24), this.note]);
    this.setDepth(y).setInteractive({ useHandCursor: true, hitArea: new Phaser.Geom.Rectangle(-BOOK.half * K, (BOOK.top - BOOK.feet) * K, BOOK.half * 2 * K, (BOOK.feet - BOOK.top) * K + 78), hitAreaCallback: Phaser.Geom.Rectangle.Contains });
    // the candles themselves and their glow lie above the dark of the night
    this.lit = bookSprite(scene, K, true, BOOK_LIT).setPosition(x, y).setDepth(LIT_DEPTH).setVisible(false);
    this.halo = this.lanterns().flatMap(p => [[150, 0.5], [74, 0.55]].map(([d, a]) => scene.add.image(p.x, p.y, 'mh_soft_glow').setTint(0xffb648).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(d, d).setDepth(LIT_DEPTH - 1).setVisible(false).setData('a', a)));
    this.once(Phaser.GameObjects.Events.DESTROY, () => { this.lit.destroy(); this.halo.forEach(o => o.destroy()); });
  }
  private lanterns(): { x: number; y: number }[] { return BOOK.lanterns.map(p => ({ x: this.x + (p.x - BOOK.size / 2) * K, y: this.y + (p.y - BOOK.feet) * K })); }
  /** Every frame. dark: 0 by day, 1 at night. The candle light breathes a little. */
  shine(dark: number, time: number, still: boolean): void {
    const on = dark > 0.02 && this.visible; this.lit.setVisible(on).setAlpha(dark); if (on) this.lit.setFrame(this.book.frame.name);
    this.halo.forEach((o, i) => o.setVisible(on).setAlpha(dark * (o.getData('a') as number) * (still ? 1 : 0.88 + 0.12 * Math.sin(time / 260 + i * 1.7))));
  }
  /** Warm light on the ground and the pages at night. */
  lamps(): Lamp[] { return [...this.lanterns().map(p => ({ x: p.x, y: p.y + 20, r: 170, color: 0xffc27a, night: 0.75, sway: 0.08 })), { x: this.x, y: this.y - 150, r: 200, color: 0xffe2b0, night: 0.5 }]; }
  /** `art`: are the Mochi pictures there yet? */
  refresh(stage: 'locked' | 'ready' | 'built', shelf: Shelf | null, art: boolean): void {
    const key = `${stage}:${art}:${shelf?.join()}`; if (key === this.key) return; this.key = key;
    this.note.setText(stage === 'locked' ? tr`Town Lv ${DISPLAY.level}` : !shelf || shelf.every(x => !x) ? tr('Tap to add cards') : '');
    this.cards.removeAll(true); if (!art) return;
    shelf?.forEach((id, i) => { const card = id ? cardOf(id) : undefined, at = slotAt(i, K); if (card) this.cards.add(miniCard(this.scene, card, at.w, at.h).setPosition(at.x, at.y)); });
  }
}
