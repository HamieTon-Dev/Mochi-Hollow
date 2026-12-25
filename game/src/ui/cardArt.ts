// The look of the trading cards: pictures, and one card drawn at any size. The book and the pack game both use it, so another card design only changes this file and tools/make_card_art.py.
import Phaser from 'phaser';
import { BIOMES } from '../data/biomes.ts';
import { RARITIES } from '../data/rarity.ts';
import { STAR_ZONE, type Card } from '../data/cards.ts';
import { cutEgg } from './hatchShow.ts';
import { EGG_KINDS, FAMILY_NAMES, familyOfEgg } from '../data/families.ts';
import { idleKey, petFitScale, petOriginY, petReady, PIXEL_EGGS, portraitKey } from '../core/pixelMochi.ts';
import { loadSettings, view } from '../core/settings.ts';
import { queueSymbols, raritySymbol, zoneSymbol } from './symbols.ts';
import { glitchPet, glitchy, holoLayer, isHolo } from './cardHolo.ts';
import { fitText, type Box } from './fit.ts';
import { C, CSS, FONT } from './theme.ts';

const DIR = 'assets/mochi_hollow/world/cards/', two = (t: number) => String(t).padStart(2, '0');
/** Rarities whose pack flickers like a glitched Mochi: 12 pictures. */
const LIVELY = [5, 11];
export const packKey = (tier: number) => `mh_c_pack_${two(tier)}`;
export const packFrames = (tier: number) => LIVELY.includes(tier) ? 12 : 1;
export const PACK_MS = 95;
const frameKey = (tier: number) => `mh_c_frame_${two(tier)}`, sceneKey = (biome: string) => `mh_c_scene_${biome}`;
export const BACK_KEY = 'mh_c_back';
export const SIGN_KEY = 'mh_c_sign';
const KEYS = [BACK_KEY, SIGN_KEY, `${SIGN_KEY}_a`, `${SIGN_KEY}_b`, ...Array.from({ length: EGG_KINDS }, (_, k) => packKey(k)), ...RARITIES.map((_, t) => frameKey(t)), ...BIOMES.map(b => sceneKey(b.id))];
/** Asks for the card pictures and sounds. True when they are all there already. */
export function queueCardArt(scene: Phaser.Scene): boolean {
  const missing = KEYS.filter(k => !scene.textures.exists(k)); if (!queueSymbols(scene)) missing.push('');
  for (const k of missing.filter(Boolean)) {
    const file = k.slice(5), tier = file.startsWith('pack_') ? Number(file.slice(5)) : -1;
    if (tier >= 0 && packFrames(tier) > 1) scene.load.spritesheet(k, `${DIR}${file}_4x3.png`, { frameWidth: 96, frameHeight: 128 }); else scene.load.image(k, `${DIR}${file}.png`);
  }
  for (const s of ['crinkle', 'rip', 'flip']) if (!scene.cache.audio.exists(`mh_c_${s}`)) scene.load.audio(`mh_c_${s}`, `${DIR}${s}.wav`);
  if (!missing.length) for (const k of KEYS) scene.textures.get(k).setFilter(Phaser.Textures.FilterMode.NEAREST);
  return !missing.length;
}
/** A pack; the glitched ones flicker. */
export function packPic(scene: Phaser.Scene, tier: number, still: boolean): Phaser.GameObjects.Sprite {
  const key = packKey(tier), im = scene.add.sprite(0, 0, key, 0);
  if (packFrames(tier) > 1 && !still) { if (!scene.anims.exists(key)) scene.anims.create({ key, frames: scene.anims.generateFrameNumbers(key, { start: 0, end: 11 }), frameRate: 1000 / PACK_MS, repeat: -1 }); im.play(key); }
  return im;
}
/** Colour of a rarity, or of a family from 12 on. */
export const hexOf = (kind: number) => { const f = familyOfEgg(kind); return Phaser.Display.Color.HexStringToColor(f ? FAMILY_NAMES[f].color : RARITIES[kind].color).color; };

/** Card pixels: the whole card, the picture inside the frame, where the Mochi stands and how tall it is, the name plate. */
export const CARD_W = 128, CARD_H = 176;
const SCENE = { x: 5, y: 5, w: 118, h: 166 }, FEET = 138, TALL = 96, WIDE = 108, PLATE = { x: 9, y: 143, w: 110, h: 25 };
const SYM = { x: 14, y: 161 }, SIZE_SYM = 16;
/** How far below its top edge the name plate of a card `w` wide begins: a label laid over a card stays above it, off the name. */
export const plateTop = (w: number): number => PLATE.y * w / CARD_W;
/** The round gem in the top left corner of every frame: the symbol of the biome sits on it (owner, 2026-12-21). */
const GEM = { x: 15, y: 11 };
const spans = new Map<string, [number, number]>();
/** How far the middle of a drawn Mochi lies from the middle of its picture, and how wide it is. */
function span(scene: Phaser.Scene, key: string): [number, number] {
  const hit = spans.get(key); if (hit) return hit; const f = scene.textures.getFrame(key), w = f.cutWidth, h = f.cutHeight, c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(f.source.image as CanvasImageSource, f.cutX, f.cutY, w, h, 0, 0, w, h); const px = g.getImageData(0, 0, w, h).data; let a = w, b = 0;
  for (let i = 3; i < px.length; i += 4) if (px[i] > 60) { const x = (i >> 2) % w; if (x < a) a = x; if (x > b) b = x; }
  const out: [number, number] = b > a ? [(a + b + 1) / 2 - w / 2, b - a + 1] : [0, w]; spans.set(key, out); return out;
}
/** The crack over the egg of the Star Egg card: cut once from the egg's own pixels and kept. */
let starCrack: string | undefined;
/** The egg on the Star Egg card (owner, 2026-12-22): it wiggles, waits, cracks, wiggles, stands still for 5 seconds, wiggles twice, stands still for 5 seconds, and starts again. It never hatches. */
function prizeEgg(scene: Phaser.Scene, box: Phaser.GameObjects.Container, x: number, y: number, k: number, known: boolean, moves: boolean): void {
  const key = PIXEL_EGGS.glitched_encrypted.key; if (!scene.textures.exists(key)) return;
  const z = 0.84 * k, pic = (t: string) => scene.add.image(0, 0, t).setOrigin(0.5, 114 / 128).setScale(z), egg = pic(key), root = scene.add.container(x, y, [egg]); box.add(root);
  if (!known) { egg.setTint(C.plum).setTintMode(Phaser.TintModes.FILL).setAlpha(0.5); return; }
  if (!starCrack || !scene.textures.exists(starCrack)) starCrack = cutEgg(scene, key).crack[1];
  const crack = pic(starCrack).setAlpha(0); root.add(crack); if (!moves) { crack.setAlpha(1); return; }
  let gone = false; const timers: Phaser.Time.TimerEvent[] = []; root.once('destroy', () => { gone = true; timers.forEach(t => t.remove()); scene.tweens.killTweensOf([root, crack]); });
  const wait = (ms: number) => new Promise<void>(r => timers.push(scene.time.delayedCall(ms, () => { if (!gone) r(); })));
  const wiggle = (a = 7) => new Promise<void>(r => scene.tweens.add({ targets: root, angle: { from: -a, to: a }, duration: 85, yoyo: true, repeat: 2, ease: 'Sine.InOut', onComplete: () => { if (!gone) { root.setAngle(0); r(); } } }));
  void (async () => {
    while (!gone) {
      crack.setAlpha(0); await wait(700); await wiggle(); await wait(900);
      crack.setAlpha(1); scene.tweens.add({ targets: root, scaleX: { from: 1.08, to: 1 }, scaleY: { from: 0.93, to: 1 }, duration: 180, ease: 'Quad.Out' }); await wait(450);
      await wiggle(9); await wait(5000); await wiggle(); await wait(260); await wiggle(); await wait(5000);
      await new Promise<void>(r => scene.tweens.add({ targets: crack, alpha: 0, duration: 500, onComplete: () => { if (!gone) r(); } }));
    }
  })();
}
/** The star that stands where the biome symbol does on a prize card: the highest rarity. */
function starSymbol(scene: Phaser.Scene, size: number): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics(), pts = (r: number) => Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.46 : r; return new Phaser.Math.Vector2(Math.cos(a) * q, Math.sin(a) * q); });
  g.fillStyle(0xffffff, 1).fillPoints(pts(size * 0.66), true).fillStyle(0x4a2e4a, 1).fillPoints(pts(size * 0.56), true).fillStyle(0xffd84a, 1).fillPoints(pts(size * 0.45), true); return g;
}
/** Draws a card, `w` wide, around its own middle. known false: not found yet, only its shape shows. live: the Mochi moves. */
export function drawCard(scene: Phaser.Scene, card: Card, w: number, known: boolean, live = false): Phaser.GameObjects.Container {
  const k = w / CARD_W, box = scene.add.container(0, 0), X = (x: number) => (x - CARD_W / 2) * k, Y = (y: number) => (y - CARD_H / 2) * k, art = card.art;
  const back = scene.add.image(X(0), Y(0), sceneKey(card.biome === STAR_ZONE ? BIOMES[BIOMES.length - 1].id : card.biome)).setOrigin(0).setScale(k).setCrop(SCENE.x, SCENE.y, SCENE.w, SCENE.h); box.add(back);
  const still = loadSettings().reduceMotion, holo = (a: number) => box.add(holoLayer(scene, card.tier, X(SCENE.x), Y(SCENE.y), k, a, still)); if (known && isHolo(card.tier)) { back.setTint(0xc4bad6); holo(0.9); }   // a deeper picture, so the light shows on bright scenes too
  if (!known) { back.setTint(0xcdbfd2); box.add(scene.add.rectangle(X(SCENE.x), Y(SCENE.y), SCENE.w * k, SCENE.h * k, 0xe9ddea, 0.72).setOrigin(0)); }
  if (card.prize === 'egg') { if (known) box.add(scene.add.ellipse(0, Y(FEET) - k, TALL * 0.62 * k, 9 * k, C.plumDeep, 0.28)); prizeEgg(scene, box, X(CARD_W / 2), Y(FEET), k, known, !still); if (known) holo(0.28); }
  else if (art && scene.textures.exists(portraitKey(art))) {
    const [mx, mw] = span(scene, portraitKey(art)), z = Math.min(petFitScale(art, TALL * k, 2.4), WIDE * k / mw), pet = scene.add.sprite(X(CARD_W / 2) - mx * z, Y(FEET), portraitKey(art)).setOrigin(0.5, petOriginY(art)).setScale(z);
    if (known) box.add(scene.add.ellipse(0, Y(FEET) - k, TALL * 0.62 * k, 9 * k, C.plumDeep, 0.28)); else pet.setTint(C.plum).setTintMode(Phaser.TintModes.FILL).setAlpha(0.5);
    if (known && live && petReady(scene, art) && scene.anims.exists(idleKey(art))) pet.play(idleKey(art));
    box.add(pet); if (known && glitchy(card.tier) && !still) glitchPet(scene, box, pet, k);
    if (known && isHolo(card.tier)) holo(0.28);   // a breath of it over the Mochi too
  }
  box.add(scene.add.graphics().fillStyle(0xfffaee, 0.95).fillRoundedRect(X(PLATE.x), Y(PLATE.y), PLATE.w * k, PLATE.h * k, 5 * k).lineStyle(Math.max(1.5, k), 0x4a2e4a, 1).strokeRoundedRect(X(PLATE.x), Y(PLATE.y), PLATE.w * k, PLATE.h * k, 5 * k));
  box.add(scene.add.image(0, 0, frameKey(card.tier)).setScale(k));
  const text = (y: number, s: string, size: number, color: string, b: Box, font: string) => box.add(fitText(scene.add.text(0, Y(y), s, { fontFamily: font, fontSize: `${size * view.text}px`, color, fontStyle: 'bold' }).setOrigin(0.5), b));
  // rarity bottom left, biome on the gem at the top left (owner, 2026-12-21), both with a white border
  for (const [im, x] of [[raritySymbol(scene, card.tier, SIZE_SYM * k, !live && !known, true), SYM.x], [card.biome === STAR_ZONE ? starSymbol(scene, SIZE_SYM * k) : zoneSymbol(scene, card.biome, SIZE_SYM * k, true), -1]] as const) if (im) box.add(im.setPosition(X(x < 0 ? GEM.x : x), Y(x < 0 ? GEM.y : SYM.y)));
  const big = k >= 1.7, pw = (PLATE.w - 38) * k, mid = PLATE.y + PLATE.h / 2, name = known ? card.name : '???';
  if (big) { text(mid - 5, name, 10.5 * k, CSS.plum, { w: pw, h: 13 * k }, FONT.display); text(mid + 6, `${RARITIES[card.tier].name} · ${card.no}/${card.of}`, 7 * k, CSS.shadow, { w: pw, h: 10 * k }, FONT.body); }
  else text(mid, name, 15 * Math.max(1, k), CSS.plum, { w: pw, h: PLATE.h * k - 1, wrap: true }, FONT.body);
  return box;
}
export const cardBack = (scene: Phaser.Scene, w: number): Phaser.GameObjects.Image => scene.add.image(0, 0, BACK_KEY).setScale(w / CARD_W);
/** A round-cornered little label with a text in it. */
export function pill(scene: Phaser.Scene, x: number, y: number, s: string, size: number, fill: number, color: string = CSS.plum, max = 200): Phaser.GameObjects.Container {
  const t = fitText(scene.add.text(0, 0, s, { fontFamily: FONT.body, fontSize: `${size * view.text}px`, color, fontStyle: 'bold' }).setOrigin(0.5), { w: max, h: size * 1.8 }), w = t.width + size * 1.1, h = size * 1.55;
  return scene.add.container(x, y, [scene.add.graphics().fillStyle(fill, 1).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2).lineStyle(3, C.plum, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, h / 2), t]);
}
