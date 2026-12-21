// The little symbols of the cards and the books (owner, 2026-12-21): one for every rarity, one for every biome. A rarity is never told by its colour alone.
// Legendary, Glitched, Celestial, Encrypted and Glitched Encrypted are shiny: a light runs over them. The sheet is drawn by tools/make_card_symbols.py.
import Phaser from 'phaser';
import { loadSettings } from '../core/settings.ts';

const PLAIN = 'mh_c_symbols', KEY = PLAIN, FILE = 'assets/mochi_hollow/world/cards/symbols.png', SIZE = 16, ACROSS = 8;
/** The same symbols with a white border of 2 around them, for the cards (owner, 2026-12-21). */
const CARD_KEY = 'mh_c_symbols_card', CARD_FILE = 'assets/mochi_hollow/world/cards/symbols_card.png', EDGE = 2;
/** The rows of the sheet after the 12 rarities. Order of the sheet: only append. */
const ZONES = ['sprout_meadow', 'petal_creek', 'honey_orchard', 'tide_lagoon', 'starlight_grotto'];
const SHINY = new Set([4, 5, 8, 10, 11]);
/** Asks for the sheet. True when it is there already. */
export function queueSymbols(scene: Phaser.Scene): boolean {
  let all = true; for (const [k, f, s] of [[KEY, FILE, SIZE], [CARD_KEY, CARD_FILE, SIZE + 2 * EDGE]] as const) if (!scene.textures.exists(k)) { scene.load.spritesheet(k, f, { frameWidth: s, frameHeight: s }); all = false; }
  return all;
}
function make(scene: Phaser.Scene, row: number, size: number, shine: boolean, edge = false): Phaser.GameObjects.Sprite | null {
  const KEY = edge ? CARD_KEY : PLAIN; if (!scene.textures.exists(KEY)) return null;
  scene.textures.get(KEY).setFilter(Phaser.Textures.FilterMode.NEAREST);
  const im = scene.add.sprite(0, 0, KEY, row * ACROSS).setScale(size / SIZE), k = `${KEY}_${row}`;
  if (shine && !loadSettings().reduceMotion) {
    if (!scene.anims.exists(k)) scene.anims.create({ key: k, frames: scene.anims.generateFrameNumbers(KEY, { start: row * ACROSS, end: row * ACROSS + ACROSS - 1 }), frameRate: 11, repeat: -1, repeatDelay: 1700 });
    im.play({ key: k, delay: (row * 230) % 900 });
  }
  return im;
}
/** The symbol of a rarity, `size` wide, around its middle. still: a shiny one does not move. edge: with the white border of the cards around it, which makes it a quarter wider. */
export const raritySymbol = (scene: Phaser.Scene, tier: number, size: number, still = false, edge = false) => make(scene, tier, size, SHINY.has(tier) && !still, edge);
/** The symbol of a biome; null for a chapter that is no biome. */
export const zoneSymbol = (scene: Phaser.Scene, biome: string, size: number, edge = false) => ZONES.includes(biome) ? make(scene, 12 + ZONES.indexOf(biome), size, false, edge) : null;
