// The card display: a giant storybook on an easel with eight card frames and two lanterns (owner's choice, 2026-12-21; art: work/raw/card_display). The same picture on the map and in its window.
import Phaser from 'phaser';
import type { Card } from '../data/cards.ts';
import { RARITIES } from '../data/rarity.ts';
import { PIXEL_EGGS, portraitKey } from '../core/pixelMochi.ts';

const DIR = 'assets/mochi_hollow/world/cards/';
export const BOOK_KEY = 'mh_c_display_book', BOOK_LIT = `${BOOK_KEY}_lit`, BOOK_ANIM = 'a_mh_c_display_book';
/** The picture: 256 px frames; where its feet stand; the eight frames on its pages (left, top, width, height); the middles of the two lanterns. */
export const BOOK = { size: 256, frames: 9, feet: 238, top: 11, half: 122,
  slots: [59, 107].flatMap(y => [55, 91, 141, 176].map((x, i) => ({ x, y: y - 1, w: i % 2 ? 27 : 29, h: 39 }))), lanterns: [{ x: 28, y: 138 }, { x: 229, y: 138 }] };
/** Asks for the pictures; true when something still has to load. */
export function queueDisplayArt(scene: Phaser.Scene): boolean {
  const need = [BOOK_KEY, BOOK_LIT].filter(k => !scene.textures.exists(k)); for (const k of need) scene.load.spritesheet(k, `${DIR}${k.slice(5)}.png`, { frameWidth: BOOK.size, frameHeight: BOOK.size }); return need.length > 0;
}
/** The book, `k` times its size, standing on (0, 0). The ribbon sways and the candles flicker unless `still`. */
export function bookSprite(scene: Phaser.Scene, k: number, still: boolean, key = BOOK_KEY): Phaser.GameObjects.Sprite {
  scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
  if (!scene.anims.exists(BOOK_ANIM)) scene.anims.create({ key: BOOK_ANIM, frames: scene.anims.generateFrameNumbers(BOOK_KEY, { start: 0, end: BOOK.frames - 1 }), frameRate: 6, repeat: -1 });
  const s = scene.add.sprite(0, 0, key, 0).setOrigin(0.5, BOOK.feet / BOOK.size).setScale(k); if (!still && key === BOOK_KEY) s.play(BOOK_ANIM); return s;
}
/** Middle and size of a frame, for a book `k` times its size standing on (0, 0). */
export const slotAt = (i: number, k: number) => { const s = BOOK.slots[i]; return { x: (s.x + s.w / 2 - BOOK.size / 2) * k, y: (s.y + s.h / 2 - BOOK.feet) * k, w: s.w * k, h: s.h * k }; };
/** A card as it shows from far away: its Mochi (or the egg of the Star Egg card) on the colour of its rarity, in a white border. */
export function miniCard(scene: Phaser.Scene, card: Card, w: number, h: number): Phaser.GameObjects.Container {
  const c = Phaser.Display.Color.HexStringToColor(RARITIES[card.tier].color), mix = (v: number) => Math.round(v + (255 - v) * 0.62), fill = Phaser.Display.Color.GetColor(mix(c.red), mix(c.green), mix(c.blue));
  const box = scene.add.container(0, 0), e = Math.max(1.5, w * 0.07); box.add(scene.add.graphics().fillStyle(0xffffff, 1).fillRoundedRect(-w / 2, -h / 2, w, h, e * 1.6).fillStyle(fill, 1).fillRoundedRect(-w / 2 + e, -h / 2 + e, w - 2 * e, h - 2 * e, e));
  // the egg stands 21..107 across and 6..114 down in its 128 px picture: a little smaller than a Mochi, so it keeps its shape in the frame
  const egg = card.prize === 'egg', key = egg ? PIXEL_EGGS.glitched_encrypted.key : card.art ? portraitKey(card.art) : '';
  if (key && scene.textures.exists(key)) { const f = scene.textures.getFrame(key), z = Math.min((w - 2 * e) / (f.width * (egg ? 0.86 : 0.74)), (h - 2 * e) / (f.height * (egg ? 0.98 : 0.8))); box.add(scene.add.image(0, egg ? 4 * z : h * 0.04, key).setScale(z)); }
  return box;
}
