// Fractal Meadow's life: the hatchery with its eggs, and the Mochi that float over the planet (the owner's pick: Dream float, and nothing wilder).
import { tr } from '../core/i18n.ts';
import Phaser from 'phaser';
import { idleKey, petOriginY, portraitKey } from '../core/pixelMochi.ts';
import { loadSettings, view } from '../core/settings.ts';
import { FRACTAL_DIR, FRACTAL_RARITIES, fracKey, fractalSpecies, PLACES, RESTS, TREES } from '../data/fractal.ts';
import { fractalReady } from '../game/fractal.ts';
import type { GameState } from '../game/economy.ts';
import { FONT } from '../ui/theme.ts';

export const fracEgg = (tier: number): string => fracKey(`egg_${tier}`);
export const fracColor = (tier: number): number => Phaser.Display.Color.HexStringToColor(FRACTAL_RARITIES[tier].color).color;
export const EGG_CELL = { frameWidth: 152, frameHeight: 128 } as const;
export function loadFracEggs(scene: Phaser.Scene): void { FRACTAL_RARITIES.forEach((_, t) => { if (!scene.textures.exists(fracEgg(t))) scene.load.spritesheet(fracEgg(t), `${FRACTAL_DIR}egg_${t}.webp`, EGG_CELL); }); }
/** One of the five eggs, standing on x, y. Its light moves unless motion is reduced. */
export function fracEggPic(scene: Phaser.Scene, x: number, y: number, tier: number): Phaser.GameObjects.Sprite {
  const k = fracEgg(tier); if (!scene.anims.exists(k)) scene.anims.create({ key: k, frames: scene.anims.generateFrameNumbers(k, { start: 0, end: 15 }), frameRate: 9, repeat: -1 });
  const e = scene.add.sprite(x, y, k, 0).setOrigin(0.5, 114 / 128); if (!loadSettings().reduceMotion) e.play({ key: k, startFrame: (Math.abs(Math.round(x)) + tier * 5) % 16 }); return e;
}
export const nightText = (scene: Phaser.Scene, x: number, y: number, s: string, size: number, color = '#f7f2ff'): Phaser.GameObjects.Text =>
  scene.add.text(x, y, s, { fontFamily: FONT.body, fontSize: `${size * view.text}px`, fontStyle: 'bold', color, stroke: '#1a1240', strokeThickness: 6, align: 'center' }).setOrigin(0.5);

/** Where eggs float over the basin, for up to six nests: x, y of the foot. The first two are there from the start. */
const NESTS = [[-66, -104], [66, -104], [0, -176], [-128, -186], [128, -186], [0, -48]] as const;
export class FractalHatchery {
  private readonly scene: Phaser.Scene; private readonly at: { x: number; y: number }; private eggs: { o: Phaser.GameObjects.Sprite; y: number; k: number }[] = []; private sig = ''; private readonly name: Phaser.GameObjects.Text; private readonly ready: Phaser.GameObjects.Text;
  constructor(scene: Phaser.Scene, tap: () => void) {
    const p = PLACES.find(q => q.id === 'hatchery')!; this.scene = scene; this.at = p;
    scene.add.image(p.x, p.y, fracKey('basin')).setOrigin(0.5, 0.88).setScale(p.w / 250).setDepth(p.y);
    this.name = nightText(scene, p.x, p.y + 40, '', 26).setDepth(1e5); this.ready = nightText(scene, p.x, p.y + 73, '', 24, '#ffe9a8').setDepth(1e5);
    scene.add.zone(p.x, p.y - 110, p.w + 20, 330).setDepth(1e5).setInteractive({ useHandCursor: true }).on('pointerup', (q: Phaser.Input.Pointer) => { if (q.getDistance() < 14) tap(); });
  }
  refresh(s: GameState): void {
    const f = s.fractal, n = fractalReady(s), sig = `${f.level}:${!!f.timer}:${n}:${f.slots.map(x => x?.id ?? '-').join()}`; if (sig === this.sig) return; this.sig = sig;
    for (const e of this.eggs) e.o.destroy(); this.eggs = [];
    f.slots.forEach((x, i) => { const sp = x && fractalSpecies(x.id); if (!sp) return; const [dx, dy] = NESTS[i % NESTS.length], y = this.at.y + dy; this.eggs.push({ o: fracEggPic(this.scene, this.at.x + dx, y, sp.tier).setDepth(this.at.y + 200 + dy).setScale(0.95), y, k: i * 1.7 }); });
    this.name.setText(f.timer ? tr('Hatchery · upgrading') : tr`Hatchery · Lv ${f.level}`); this.ready.setText(n ? tr`${n} ready to hatch!` : '');
  }
  float(t: number): void { for (const e of this.eggs) e.o.y = e.y - 5 * Math.sin(t * 0.9 + e.k); }
}

/** How many float about at once: enough to feel alive, few enough for a small phone. */
export const SHOWN = 24;
type Spot = { x: number; y: number };
const clear = (x: number, y: number): boolean => PLACES.every(p => Math.abs(x - p.x) > p.w / 2 + 75 || y < p.y - p.w - 40 || y > p.y + 190)
  && RESTS.every(p => Math.abs(x - p.x) > p.w / 2 + 60 || y < p.y - p.w || y > p.y + 120) && TREES.every(([a, b]) => Math.abs(x - a) > 190 || y < b - 420 || y > b + 90);
/** Places for `n` Mochi: the first near the hatchery, the next further out, none on a building's place. Always the same ones. */
export function fractalSpots(n: number): Spot[] {
  const rnd = new Phaser.Math.RandomDataGenerator(['fractal mochi']), out: Spot[] = [];
  for (let tries = 0; out.length < n && tries < 20000; tries++) {
    const i = out.length, a = rnd.realInRange(0, Math.PI * 2), r = rnd.realInRange(230, 420 + i * 58 + tries * 0.05), x = Math.cos(a) * r, y = 40 + Math.sin(a) * r; if (Math.hypot(x, y) > 1750) continue;
    if (clear(x, y) && out.every(o => Math.hypot(o.x - x, o.y - y) > 190)) out.push({ x: Math.round(x), y: Math.round(y) });
  }
  return out;
}
export class Floater {
  readonly id: string; /** Its place among fractalSpots. */ readonly no: number; private readonly home: Spot; private readonly box: Phaser.GameObjects.Container; private readonly pet: Phaser.GameObjects.Sprite; private readonly light: Phaser.GameObjects.Image; private readonly k: number; private next: number; private going?: Phaser.Tweens.Tween; private readonly reduce: boolean;
  constructor(scene: Phaser.Scene, id: string, home: Spot, no: number, tap: (f: Floater) => void) {
    const sp = fractalSpecies(id)!; this.id = id; this.no = no; this.home = home; this.k = no * 2.399; this.reduce = loadSettings().reduceMotion; this.next = scene.time.now + 3000 + (no * 3571) % 14000;
    this.light = scene.add.image(0, 0, fracKey('glow')).setDisplaySize(130, 30).setTint(fracColor(sp.tier)).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.5);
    this.pet = scene.add.sprite(0, -16, portraitKey(id)).setOrigin(0.5, petOriginY(id)).setScale(1.1); if (!this.reduce && scene.anims.exists(idleKey(id))) this.pet.play({ key: idleKey(id), startFrame: no * 5 % 16 });
    const hit = scene.add.zone(0, -70, 120, 130).setInteractive({ useHandCursor: true }).on('pointerup', (q: Phaser.Input.Pointer) => { if (q.getDistance() < 14) tap(this); });
    this.box = scene.add.container(home.x, home.y, [this.light, this.pet, hit]).setDepth(home.y); if (!this.reduce) { this.box.setAlpha(0); scene.tweens.add({ targets: this.box, alpha: 1, duration: 900 }); }
  }
  get x(): number { return this.box.x; } get y(): number { return this.box.y; }
  /** Rises a little and sinks, leaning softly; now and then it drifts a few steps. */
  float(scene: Phaser.Scene, time: number): void {
    if (this.reduce) return; const w = Math.sin(time / 1000 * 1.15 + this.k); this.pet.setY(-18 - 9 * w).setAngle(2.5 * Math.cos(time / 1000 * 1.15 + this.k)); this.light.setAlpha(0.42 + 0.14 * w).setDisplaySize(130 - 14 * w, 30 - 3 * w);
    this.box.setDepth(this.box.y); if (time < this.next || this.going) return;
    for (let i = 0; i < 8; i++) {
      const a = Math.random() * Math.PI * 2, r = 40 + Math.random() * 90, x = this.home.x + Math.cos(a) * r, y = this.home.y + Math.sin(a) * r * 0.7; if (!clear(x, y)) continue;
      const far = Math.hypot(x - this.box.x, y - this.box.y), front = fractalSpecies(this.id)!; if (Math.abs(x - this.box.x) > 25) this.pet.setFlipX(front.left ? x > this.box.x : x < this.box.x);
      this.going = scene.tweens.add({ targets: this.box, x, y, duration: far / 24 * 1000, ease: 'Sine.InOut', onComplete: () => { this.going = undefined; this.next = scene.time.now + 9000 + Math.random() * 14000; } }); break;
    }
  }
  destroy(): void { this.going?.stop(); this.box.destroy(); }
}
