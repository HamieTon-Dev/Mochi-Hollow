// One thing in a trade, as a tile: a Mochi with its name and rarity, or a card. Used by the trade part of the Friends page.
import { tr } from '../core/i18n.ts';
import Phaser from 'phaser';
import { petFitScale, petOriginY, portraitKey } from '../core/pixelMochi.ts';
import { cardOf } from '../data/cards.ts';
import { RARITIES } from '../data/rarity.ts';
import { mochiExists, speciesFor } from '../data/roster.ts';
import type { TradeItem } from '../game/friendsCore.ts';
import { drawCard } from './cardArt.ts';
import { fitText } from './fit.ts';
import { C, card, CSS } from './theme.ts';

/** Four tiles fill a row of the Friends page. */
export const TILE = { w: 140, h: 176, dx: 152, cols: 4 };
type Txt = (x: number, y: number, s: string, size: number, color?: string) => Phaser.GameObjects.Text;
/** What a tile shows. add: the empty place that opens the list to choose from. unknown: something this version of the game has never heard of. */
export type TileThing = { k: 'm'; art: string; name: string; tier: number } | { k: 'c'; id: string } | { k: 'add' } | { k: 'unknown' };
/** A thing of a trade as the server names it, for a tile. */
export function thingOf(x: TradeItem): TileThing {
  if (x.k === 'c') return cardOf(x.id) ? { k: 'c', id: x.id } : { k: 'unknown' };
  if (!mochiExists(x.b, x.t, x.i)) return { k: 'unknown' };
  const sp = speciesFor(x.b, x.t, x.i); return { k: 'm', art: sp.art, name: sp.name, tier: x.t };
}
/** The small line under it. */
export const thingLine = (t: TileThing): string => t.k === 'm' ? RARITIES[t.tier].name : t.k === 'c' ? tr`${RARITIES[cardOf(t.id)!.tier].name} card` : t.k === 'add' ? tr('Add') : tr('Unknown');
/** The Mochi whose front picture the tile needs. */
export const tileArt = (t: TileThing): string | undefined => t.k === 'm' ? t.art : t.k === 'c' ? cardOf(t.id)?.art ?? undefined : undefined;
/** `out`: a small cross in the corner, for a chosen thing that a tap takes out again. */
export function tradeTile(scene: Phaser.Scene, txt: Txt, x: number, y: number, thing: TileThing, line: string, tap?: () => void, out = false): Phaser.GameObjects.GameObject[] {
  const { w, h } = TILE, add = thing.k === 'add', g = scene.add.graphics({ x, y }), made: Phaser.GameObjects.GameObject[] = [g];
  if (add) card(g, -w / 2, -h / 2, w, h, 22, undefined, { body: 0.5, shine: 0, rim: 1.5 }); else card(g, -w / 2, -h / 2, w, h, 22, undefined, { edge: C.honey });
  if (thing.k === 'm') {
    const key = portraitKey(thing.art);
    if (scene.textures.exists(key)) made.push(scene.add.sprite(x, y + 22, key).setOrigin(0.5, petOriginY(thing.art)).setScale(petFitScale(thing.art, 84, 1.5)));
    made.push(fitText(txt(x, y + 44, thing.name, 19).setOrigin(0.5), { w: w - 14, h: 24 }));
  } else if (thing.k === 'c') made.push(drawCard(scene, cardOf(thing.id)!, 94, true).setPosition(x, y - 15));
  else made.push(txt(x, y - 12, add ? '+' : '?', 64, CSS.shadow).setOrigin(0.5));
  made.push(fitText(txt(x, y + 70, line, 16, CSS.shadow).setOrigin(0.5), { w: w - 14, h: 20 }));
  if (out) { const cx = w / 2 - 20, cy = -h / 2 + 20; made.push(scene.add.graphics({ x, y }).fillStyle(C.cream, 1).fillCircle(cx, cy, 13).lineStyle(3, C.plum, 1).strokeCircle(cx, cy, 13).lineStyle(4, C.plum, 1).lineBetween(cx - 5, cy - 5, cx + 5, cy + 5).lineBetween(cx + 5, cy - 5, cx - 5, cy + 5)); }
  if (tap) made.push(scene.add.zone(x, y, w, h).setInteractive({ useHandCursor: true }).on('pointerup', tap));
  return made;
}
