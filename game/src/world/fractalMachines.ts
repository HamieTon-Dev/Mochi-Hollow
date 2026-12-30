// What stands on the planet of Fractal Meadow: the eight machines with their moving light, the homes, the Egg Merchant and the three ways into the town's own shops.
// The pictures are still; only light moves, slowly (owner, 2026-12-26: "very easy and peaceful on the eyes"). Pictures: work/fractal/machines.py.
import Phaser from 'phaser';
import { tr } from '../core/i18n.ts';
import { loadSettings } from '../core/settings.ts';
import { FRACTAL_HOLIDAY, FRACTAL_MACHINES, FRACTAL_RARITIES, fracKey, PLACES } from '../data/fractal.ts';
import { ARCADE } from '../data/machines.ts';
import { fest, type GameState } from '../game/economy.ts';
import { fractalFound, machineOpen } from '../game/fractal.ts';
import { timer } from '../ui/format.ts';
import { fracColor, fracEggPic, nightText } from './fractalMochi.ts';

/** The machine pictures are 320 x 340, the foot on line 306. */
const K = 1.12, CU = 160, FOOT = 306, ADD = Phaser.BlendModes.ADD, TAU = Math.PI * 2;
type Img = Phaser.GameObjects.Image; type G = Phaser.GameObjects.Graphics;
/** Where a mote of light is at time t (seconds): picture x and y, brightness, size. */
type Path = (t: number, i: number) => [number, number, number, number];
const loop = (t: number, sec: number, i: number, n: number): number => (t / sec + i / n) % 1, rise = (q: number): number => Math.sin(Math.PI * q);
const orbit = (u: number, v: number, ru: number, rv: number, sec: number, n: number): Path => (t, i) => { const a = TAU * loop(t, sec, i, n), s = Math.sin(a); return [u + ru * Math.cos(a), v + rv * s, 0.55 + 0.4 * s, 22 + 5 * s]; };
const LIGHT: { n: number; path: Path; draw?: (g: G, t: number, at: (u: number, v: number) => [number, number], color: number) => void }[] = [
  { n: 6, path: (t, i) => { const q = loop(t, 9, i, 6), a = i * 2.4; return [CU + Math.cos(a) * 118 * (1 - q), 160 - 100 * (1 - q) * Math.abs(Math.sin(a)) + 10 * q, 0.9 * rise(q), 16]; } },   // starlight gathers in the crystal
  { n: 3, path: orbit(CU, 150, 92, 92, 24, 3), draw: (g, t, at, c) => { const a0 = t * 0.12, p = Array.from({ length: 9 }, (_, i) => at(CU + 80 * Math.cos(a0 + i * TAU / 9), 150 + 80 * Math.sin(a0 + i * TAU / 9))); for (const k of [2, 4]) { g.lineStyle(k === 4 ? 2 : 1.5, c, k === 4 ? 0.55 : 0.35); p.forEach(([x, y], i) => { const [X, Y] = p[(i + k) % 9]; g.lineBetween(x, y, X, Y); }); } } },
  { n: 3, path: (t, i) => { const q = loop(t, 11, i, 3); return [330 - 78 * q, 20 + 108 * q * q, 0.95 * rise(Math.min(1, q * 1.02)), 34 - 14 * q]; } },   // little comets drift into its mouth
  { n: 4, path: (t, i) => { const q = loop(t, 8, i, 4); return [CU + 7 * Math.sin(i * 2 + q * 6), 250 - 180 * q, 0.8 * rise(q), 15]; }, draw: (g, t, at, c) => { for (const [v, r, wait] of [[250, 76, 0], [178, 51, 0.6], [118, 30, 1.2]]) for (let i = 0; i < 2; i++) { const q = ((t - wait) / 5 + i / 2 + 9) % 1, [x, y] = at(CU, v); g.lineStyle(2, c, 0.6 * rise(q)).strokeEllipse(x, y, r * 2 * q * K, r * 0.5 * q * K); } } },
  { n: 0, path: orbit(0, 0, 0, 0, 1, 1) },
  { n: 3, path: orbit(CU, 176, 104, 24, 14, 3) },
  { n: 1, path: orbit(188, 112, 48, 15, 10, 1) },
  { n: 4, path: (t, i) => { const q = loop(t, 10, i, 4); return [CU + 62 * Math.sin(i * 2.1 + q * 1.4), 60 - 50 * q, 0.75 * rise(q), 18]; } },   // memories float up from the cube
];
/** The moving lines of a machine, standing still: for its picture in a window. */
export const stillLight = (no: number, g: G, x: number, y: number, k: number): void => { if (no === 1) LIGHT[1].draw!(g.setBlendMode(ADD), 0, (u, v) => [x + (u - CU) * k, y + (v - 170) * k], FRACTAL_MACHINES[1].light); };
export class MachineView {
  private readonly scene: Phaser.Scene; private readonly no: number; private readonly at: { x: number; y: number }; private readonly pic: Img; private readonly wings?: Img; private readonly motes: Img[] = []; private readonly flow: Img[] = []; private readonly g?: G; private readonly name: Phaser.GameObjects.Text; private readonly note: Phaser.GameObjects.Text; private readonly hit: Phaser.GameObjects.Zone;
  private level = -1; private works = 0; private sig = '';
  constructor(scene: Phaser.Scene, no: number, tap: (no: number) => void) {
    const m = FRACTAL_MACHINES[no], p = PLACES.find(q => q.id === m.id)!, glow = (d: number) => scene.add.image(0, 0, fracKey('glow')).setTint(m.light).setBlendMode(ADD).setDepth(d).setVisible(false); this.scene = scene; this.no = no; this.at = p;
    this.pic = scene.add.image(p.x, p.y, fracKey(`m_${m.id}`)).setOrigin(0.5, FOOT / 340).setScale(K).setDepth(p.y); if (m.id === 'quantum_mill') this.wings = scene.add.image(p.x, p.y + (128 - FOOT) * K, fracKey('m_wings')).setScale(K).setDepth(p.y + 0.1);
    if (!loadSettings().reduceMotion) { for (let i = 0; i < LIGHT[no].n; i++) this.motes.push(glow(p.y + 0.3)); for (let i = 0; i < 4; i++) this.flow.push(glow(p.y + 20)); }
    if (LIGHT[no].draw) this.g = scene.add.graphics().setDepth(p.y + 0.2).setBlendMode(ADD);
    this.name = nightText(scene, p.x, p.y + 52, '', 24).setDepth(1e5); this.note = nightText(scene, p.x, p.y + 82, '', 21, '#ffe9a8').setDepth(1e5);
    this.hit = scene.add.zone(p.x, p.y - 120, 270, 380).setDepth(1e5).setInteractive({ useHandCursor: true }).on('pointerup', (q: Phaser.Input.Pointer) => { if (q.getDistance() < 14) tap(no); });
  }
  /** Built: whole. Can be built: a faint outline. Later: nothing but the soft light on the ground. */
  refresh(s: GameState, works: number): void {
    const m = FRACTAL_MACHINES[this.no], x = s.fractal.machines[m.id], level = x?.level ?? 0, open = machineOpen(s, this.no), left = x?.timer ? timer(Math.max(0, x.timer.endsAt - s.clock.simNow)) : '', sig = `${level}${open}${left}${works}`; if (sig === this.sig) return; this.sig = sig; this.level = level; this.works = works;
    const on = open || level > 0, a = level ? 1 : x?.timer ? 0.5 : 0.28; this.pic.setVisible(on).setAlpha(a); this.wings?.setVisible(on).setAlpha(a); this.name.setVisible(on).setText(level ? tr`${m.name} · Lv ${level}` : m.name); this.note.setVisible(on).setText(left || (level ? '' : tr('Ready to build'))); if (this.hit.input) this.hit.input.enabled = on;
    if (!level) { for (const q of [...this.motes, ...this.flow]) q.setVisible(false); this.g?.clear(); } else if (loadSettings().reduceMotion) this.light(0);
  }
  private light(t: number): void { if (this.g) { this.g.clear(); LIGHT[this.no].draw!(this.g, t, (u, v) => [this.at.x + (u - CU) * K, this.at.y + (v - FOOT) * K], FRACTAL_MACHINES[this.no].light); } }
  float(t: number): void {
    if (this.level < 1) return; const v = this.scene.cameras.main.worldView, { x, y } = this.at; if (x < v.x - 330 || x > v.right + 330 || y < v.y - 120 || y > v.bottom + 420) return;
    this.wings?.setRotation(t * 0.3); this.light(t); this.motes.forEach((m, i) => { const [a, b, k, z] = LIGHT[this.no].path(t, i); m.setVisible(true).setPosition(x + (a - CU) * K, y + (b - FOOT) * K).setAlpha(k).setDisplaySize(z * 1.6, z * 1.6); });
    // the Mochi beside it lend it their light
    this.flow.forEach((m, i) => { const side = i % 2; if (side >= this.works) { m.setVisible(false); return; } const q = loop(t, 5, i, 4), d = side ? 1 : -1; m.setVisible(true).setPosition(x + d * (WORK_X - 20) * (1 - q), y - 78 - 60 * Math.sin(Math.PI * q / 2) - 14 * rise(q)).setAlpha(0.7 * rise(q)).setDisplaySize(20, 20); });
  }
}
/** The Mochi that can be seen at a machine float to its left and right. */
export const WORK_X = 172;
export const workSpot = (no: number, side: number): { x: number; y: number } => { const p = PLACES.find(q => q.id === FRACTAL_MACHINES[no].id)!; return { x: p.x + (side ? WORK_X : -WORK_X), y: p.y - 4 }; };

/** Six homes: one for each rarity and one for the holiday Mochi. A home appears with the first Mochi that lives in it. */
export const HOMES = PLACES.filter(p => p.id === 'home').map((p, i) => ({ ...p, tier: i < 5 ? i : 0, winter: i === 5 }));
export const homeName = (i: number): string => HOMES[i].winter ? tr('Holiday home') : tr`${FRACTAL_RARITIES[HOMES[i].tier].name} home`;
export const homeFound = (s: GameState, i: number): number => HOMES[i].winter ? FRACTAL_HOLIDAY.reduce((n, _, t) => n + fractalFound(s, t, true), 0) : fractalFound(s, HOMES[i].tier);
export type Door = 'cart' | 'arcade' | 'decorShop';
export const DOORS: Record<Door, { place: string; name: string }> = { cart: { place: 'food_cart', name: tr('Food cart') }, arcade: { place: 'mochi_arcade', name: ARCADE.name }, decorShop: { place: 'decoration_hut', name: tr('Decoration shop') } };
export class Houses {
  private readonly homes: { all: (Img | Phaser.GameObjects.Text | Phaser.GameObjects.Zone)[]; i: number }[] = []; private readonly eggs: { o: Phaser.GameObjects.Sprite; y: number }[] = []; private winter: boolean | null = null; private readonly scene: Phaser.Scene;
  constructor(scene: Phaser.Scene, on: { home: (i: number) => void; merchant: () => void; door: (d: Door) => void }) {
    this.scene = scene; const zone = (x: number, y: number, w: number, h: number, fn: () => void) => scene.add.zone(x, y, w, h).setDepth(1e5).setInteractive({ useHandCursor: true }).on('pointerup', (q: Phaser.Input.Pointer) => { if (q.getDistance() < 14) fn(); });
    const house = (key: string, x: number, y: number, foot: number, k: number) => scene.add.image(x, y, fracKey(key)).setOrigin(0.5, foot).setScale(k).setDepth(y);
    HOMES.forEach((p, i) => { const c = Phaser.Display.Color.IntegerToColor(fracColor(p.winter ? 5 : p.tier)), pale = Phaser.Display.Color.GetColor(150 + c.red * 0.41, 150 + c.green * 0.41, 150 + c.blue * 0.41);
      this.homes.push({ i, all: [house('b_home', p.x, p.y, 252 / 289, 1.12).setTint(pale), scene.add.image(p.x + 20, p.y - 52, fracKey('glow')).setDisplaySize(150, 130).setTint(c.color).setBlendMode(ADD).setAlpha(0.3).setDepth(p.y + 0.1), nightText(scene, p.x, p.y + 40, homeName(i), 24).setDepth(1e5), zone(p.x, p.y - 90, 270, 290, () => on.home(i))] }); });
    const m = PLACES.find(p => p.id === 'egg_merchant')!; house('b_egg_merchant', m.x, m.y, 258 / 296, 1.12); nightText(scene, m.x, m.y + 40, tr('Egg Merchant'), 24).setDepth(1e5); zone(m.x, m.y - 90, 280, 290, on.merchant);
    for (const d of Object.keys(DOORS) as Door[]) { const p = PLACES.find(q => q.id === DOORS[d].place)!, [foot, k] = d === 'cart' ? [269 / 306, 1.2] : d === 'arcade' ? [257 / 294, 1.4] : [271 / 308, 1.25]; house(`b_${p.id}`, p.x, p.y, foot, k); nightText(scene, p.x, p.y + 40, DOORS[d].name, 24).setDepth(1e5); zone(p.x, p.y - 100, p.w, 310, () => on.door(d)); }
  }
  refresh(s: GameState): void {
    for (const h of this.homes) { const on = homeFound(s, h.i) > 0; for (const o of h.all) { if (o instanceof Phaser.GameObjects.Zone) { if (o.input) o.input.enabled = on; } else o.setVisible(on); } }
    const winter = fest(s) !== null; if (winter === this.winter) return; this.winter = winter; for (const e of this.eggs) e.o.destroy(); this.eggs.length = 0;   // its basket shows what it sells
    const m = PLACES.find(p => p.id === 'egg_merchant')!; [0, 4, 2].forEach((t, i) => { const y = m.y - 88 + (i === 2 ? 6 : 0); this.eggs.push({ o: fracEggPic(this.scene, m.x + [-56, 56, 0][i], y, t + (winter ? 5 : 0)).setScale(0.66).setDepth(m.y + 1 + i), y }); });
  }
}
