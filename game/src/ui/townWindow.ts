// "Expand Sprout Meadow": the button under the coins line (owner's place and moves, 2026-12-21) and its window: the town now, an arrow, the larger town with its concert stage, and both prices.
import Phaser from 'phaser';
import { biomeDef } from '../data/biomes.ts';
import { CONCERT, LARGE } from '../data/venues.ts';
import { placesOf } from '../data/places.ts';
import { TOWN } from '../game/town.ts';
import { worldPoint } from '../world/layout.ts';
import { drawTownSign } from '../world/townSign.ts';
import { fitText, markFrame, setFitted } from './fit.ts';
import { withCoin } from './format.ts';
import { C, CSS, FONT, makeButton } from './theme.ts';

const PICS = ['small', 'large'] as const, picKey = (biome: string, pic: typeof PICS[number]) => `mh_town_${biome}_${pic}`;
/** Loads both pictures of a biome; true while something still has to come. */
export function queueTownPics(scene: Phaser.Scene, biome: string): boolean {
  const need = PICS.filter(p => !scene.textures.exists(picKey(biome, p))); for (const p of need) scene.load.image(picKey(biome, p), `assets/mochi_hollow/world/town/${biome}_${p}.webp`); return need.length > 0;
}
/** Stand-in for the concert stage until its design is chosen: a stage with curtains, lights and stars. `k` 1 is 200 wide. */
export function drawStage(g: Phaser.GameObjects.Graphics, x: number, y: number, k: number): void {
  const R = (c: number, l: number, t: number, w: number, h: number, r = 0) => g.fillStyle(c, 1).fillRoundedRect(x + l * k, y + t * k, w * k, h * k, r * k), T = (c: number, a: number, ...p: number[]) => g.fillStyle(c, a).fillTriangle(x + p[0] * k, y + p[1] * k, x + p[2] * k, y + p[3] * k, x + p[4] * k, y + p[5] * k);
  R(C.plum, -100, -112, 200, 128, 12); R(0x4a3a6e, -94, -106, 188, 100, 8);
  for (const [a, c] of [[-60, 0xff9ec4], [-20, 0xffe071], [20, 0x8fd0ff], [60, 0xc6a4ff]] as const) { T(c, 0.45, a, -98, a - 24, -8, a + 24, -8); g.fillStyle(c, 1).fillCircle(x + a * k, y - 98 * k, 6 * k); }
  for (const d of [-1, 1]) { R(0xe98a9b, d > 0 ? 66 : -94, -106, 28, 100, 6); R(0xf7b3bf, d > 0 ? 76 : -84, -106, 7, 100, 3); }
  R(0xf7b3bf, -94, -112, 188, 16, 8); R(0xc89262, -96, -8, 192, 20, 6); R(0xe0b184, -96, -8, 192, 6, 3);
  g.fillStyle(0xfff5df, 1); for (const [sx, sy] of [[-40, -76], [0, -84], [42, -72]]) g.fillCircle(x + sx * k, y + sy * k, 3 * k);
  R(C.plum, -2, -42, 4, 34, 1); g.fillStyle(0xfff5df, 1).fillCircle(x, y - 44 * k, 6 * k);   // the microphone
}

export const EXPAND_W = 470, EXPAND_H = 54;
const between = () => Phaser.Math.Between(19_000, 29_000);
/** Glows like the buttons at the edge; after 19 to 29 seconds a slight shake, after 19 to 29 more a bounce, and so on. */
export class ExpandButton extends Phaser.GameObjects.Container {
  private halo: Phaser.GameObjects.Graphics; private face: ReturnType<typeof makeButton>; private town = ''; private nextGlow = 0; private nextMove = 0; private bouncy = false; private art: Phaser.GameObjects.Graphics;
  constructor(scene: Phaser.Scene, y: number, tap: () => void) {
    super(scene, 0, y); const g = this.halo = scene.add.graphics().setAlpha(0), w = EXPAND_W, h = EXPAND_H;
    for (let i = 4; i >= 1; i--) g.fillStyle(0xffd257, 0.3).fillRoundedRect(-w / 2 - 3 * i, -h / 2 - 3 * i, w + 6 * i, h + 6 * i, h / 2 + 3 * i);
    this.face = makeButton(scene, 0, 0, w, h, '', tap, true, 25); this.art = scene.add.graphics(); drawTownSign(this.art, -w / 2 + 48, 21, 0.31); this.face.add(this.art); this.add([g, this.face]);
  }
  show(biome: string): void { if (this.town !== biome) { this.town = biome; this.face.setLabel(`Expand ${biomeDef(biome).name}`); } }
  live(time: number, calm: boolean): void {
    if (!this.visible) { this.nextGlow = this.nextMove = 0; return; }
    if (!this.nextMove) { this.nextGlow = time + 400; this.nextMove = time + between(); this.bouncy = false; }
    if (time >= this.nextGlow) { this.nextGlow = time + 6500; this.scene.tweens.add({ targets: this.halo, alpha: { from: 0, to: 1 }, duration: 650, hold: 1300, yoyo: true, ease: 'Sine.InOut' }); }
    if (time < this.nextMove) return; this.nextMove = time + between(); const hop = this.bouncy; this.bouncy = !hop; if (calm) return;
    this.scene.tweens.chain({ targets: this.face, tweens: hop ? ([[1.05, 0.88], [0.97, 1.1], [1.03, 0.94], [0.99, 1.04], [1, 1]] as const).map(([scaleX, scaleY]) => ({ scaleX, scaleY, duration: 130, ease: 'Sine.InOut' })) : [1.6, -1.6, 1.2, -1.2, 0.6, 0].map(angle => ({ angle, duration: 90, ease: 'Sine.InOut' })) });
  }
}

export const TOWN_W = 680, TOWN_H = 900;
type Host = { txt(x: number, y: number, s: string, size: number, color?: string, font?: string): Phaser.GameObjects.Text; tap(): void; close(): void; level: number; ready: boolean; coins(): number; can(pay: 'coins' | 'crystals'): boolean; buy(pay: 'coins' | 'crystals'): void; still: boolean };
export function fillTown(scene: Phaser.Scene, p: Phaser.GameObjects.Container, biome: string, host: Host): void {
  const top = -TOWN_H / 2, name = biomeDef(biome).name, H = 280, w0 = H * 2160 / 3840, w1 = H * LARGE.w / LARGE.h, y = top + 262, x0 = -TOWN_W / 2 + 34, x1 = TOWN_W / 2 - 34 - w1, words = (x: number, at: number, s: string, size: number, box: { w: number; h: number; wrap?: boolean }, color: string = CSS.plum, font?: string) => { const t = fitText(host.txt(x, at, s, size, color, font).setOrigin(0.5), box); p.add(t); return t; };
  words(0, top + 50, `Expand ${name}`, 38, { w: 500, h: 56 }, CSS.hollow, FONT.display);
  p.add(makeButton(scene, TOWN_W / 2 - 50, top + 48, 60, 56, '✕', () => { host.tap(); host.close(); }, false, 26));
  // ---- the town now, an arrow, the larger town
  for (const [i, x, w] of [[0, x0, w0], [1, x1, w1]] as const) { p.add(scene.add.image(x, y - H / 2, picKey(biome, PICS[i])).setOrigin(0).setDisplaySize(w, H)); const g = scene.add.graphics().lineStyle(5, C.plum, 1).strokeRoundedRect(x - 2, y - H / 2 - 2, w + 4, H + 4, 10); markFrame(g, x - 2, y - H / 2 - 2, w + 4, H + 4, 4); p.add(g); }
  const a = scene.add.graphics(), ax = (x0 + w0 + x1) / 2; a.fillStyle(C.plum, 1).fillRoundedRect(-20, -9, 22, 18, 4).fillTriangle(-2, -22, -2, 22, 23, 0).fillStyle(C.honey, 1).fillRoundedRect(-16, -5, 20, 10, 2).fillTriangle(2, -14, 2, 14, 17, 0); a.setPosition(ax, y); p.add(a);
  if (!host.still) scene.tweens.add({ targets: a, x: ax + 5, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  const c = placesOf(biome, true).concert!, q = worldPoint(LARGE, c.u, c.v), k = w1 / LARGE.w, stage = scene.add.graphics(), ring = scene.add.graphics();
  ring.lineStyle(4, C.honey, 1).strokeRoundedRect(-CONCERT.w * k / 2 - 6, -CONCERT.h * k / 2 - 8, CONCERT.w * k + 12, CONCERT.h * k + 16, 12); ring.setPosition(x1 + q.x * k, y - H / 2 + q.y * k); drawStage(stage, ring.x, ring.y + 18, CONCERT.w * k / 200); p.add([ring, stage]);
  if (!host.still) scene.tweens.add({ targets: ring, alpha: 0.25, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  words(x0 + w0 / 2, y + H / 2 + 24, 'Your town now', 20, { w: w0 + 20, h: 28 }); words(x1 + w1 / 2, y + H / 2 + 24, 'Larger town with concert stage', 20, { w: w1, h: 28 });
  // ---- what it brings
  const by = top + 462, bh = 214, g = scene.add.graphics().fillStyle(0xfff5df, 1).fillRoundedRect(-TOWN_W / 2 + 30, by, TOWN_W - 60, bh, 22).lineStyle(3, C.plum, 0.5).strokeRoundedRect(-TOWN_W / 2 + 30, by, TOWN_W - 60, bh, 22); p.add(g); markFrame(g, -TOWN_W / 2 + 30, by, TOWN_W - 60, bh, 6);
  const big = scene.add.graphics(); drawStage(big, -210, by + 128, 0.84); p.add(big);
  words(100, by + 34, 'Room for a Concert Stage', 25, { w: 390, h: 34 }, CSS.hollow, FONT.display);
  words(100, by + 91, 'A band comes to play, the lights go on, and your Mochi gather to cheer, dance and sing along.', 20, { w: 390, h: 76, wrap: true });
  words(100, by + 168, 'Also: much more room for your Mochi, two card displays and more places for decorations.', 19, { w: 390, h: 62, wrap: true }, CSS.shadow);
  // ---- the two prices
  const say = words(0, top + 706, '', 20, { w: TOWN_W - 80, h: 30 }), row = scene.add.container(0, top + 768), foot = words(0, top + 838, '', 19, { w: TOWN_W - 80, h: 54, wrap: true }, CSS.shadow); p.add(row);
  let sure = false, shown = '';
  const draw = () => {
    const label = withCoin(host.coins()), key = `${sure}:${label}:${host.can('coins')}:${host.can('crystals')}`; if (key === shown) return; shown = key; row.removeAll(true);
    const put = (x: number, words: string, on: boolean, fn: () => void, main = true) => { const b = makeButton(scene, x, 0, 296, 74, words, () => { host.tap(); fn(); }, main, 25); if (!on) b.setEnabled(false); row.add(b); };
    if (sure) { setFitted(say, `Spend ${TOWN.crystals.toLocaleString('en-US')} Crystals to expand ${name}?`, { w: TOWN_W - 80, h: 30 }); put(-156, `Yes, spend ${TOWN.crystals.toLocaleString('en-US')} ◆`, host.can('crystals'), () => host.buy('crystals')); put(156, 'Cancel', true, () => { sure = false; draw(); }, false); return; }
    setFitted(say, host.ready ? 'Choose how to pay. Everything you built comes along.' : `Opens at biome level ${TOWN.level}. ${name} is level ${host.level}.`, { w: TOWN_W - 80, h: 30 });
    put(-156, label, host.ready && host.can('coins'), () => host.buy('coins')); put(156, `${TOWN.crystals.toLocaleString('en-US')} ◆`, host.ready && host.can('crystals'), () => { sure = true; draw(); });
    setFitted(foot, 'The coin price is what your Mochi earn in a day and a half.', { w: TOWN_W - 80, h: 54, wrap: true });
  };
  draw(); const clock = scene.time.addEvent({ delay: 1000, loop: true, callback: draw }); p.once(Phaser.GameObjects.Events.DESTROY, () => clock.remove());
}
