// Sunrise, day, sunset and moonlit night, drawn over the world and under the HUD.
// One multiply layer colours the light. Lamps and moonlight brighten what is under them (picture + picture x light),
// so lit things keep their own colours instead of getting a haze; the low sun and fireflies are plain glows.
import Phaser from 'phaser';
import { skyAt } from '../game/daytime.ts';

export type Lamp = { x: number; y: number; r: number; color?: number };
const DEPTH = 1.5e6, GLOW = 'mh_soft_glow', SIZE = 256, WARM = 0xffb840, FIREFLIES = 16;
const rgb = (c: readonly number[]) => c.reduce((a, v) => a * 256 + Math.round(Math.min(1, v) * 255), 0);

/** Custom blend: result = picture x (1 + light). Falls back to a plain glow without WebGL. */
function brighten(scene: Phaser.Scene): number {
  const r = scene.game.renderer, reg = scene.game.registry, have = reg.get('blend_brighten') as number | undefined;
  if (have !== undefined) return have;
  const id = r instanceof Phaser.Renderer.WebGL.WebGLRenderer ? r.addBlendMode([r.gl.DST_COLOR, r.gl.ONE], r.gl.FUNC_ADD) : Phaser.BlendModes.ADD;
  reg.set('blend_brighten', id);
  return id;
}

function glowTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(GLOW)) return;
  const tex = scene.textures.createCanvas(GLOW, SIZE, SIZE)!, c = tex.getContext(), m = SIZE / 2;
  const g = c.createRadialGradient(m, m, 0, m, m, m);
  for (let i = 0; i <= 10; i++) { const d = i / 10; g.addColorStop(d, `rgba(255,255,255,${((1 - d) ** 2).toFixed(3)})`); }
  c.fillStyle = g; c.fillRect(0, 0, SIZE, SIZE); tex.refresh();
}

export class SkyView {
  private shade: Phaser.GameObjects.Rectangle;
  private sun: Phaser.GameObjects.Image;
  private moon: Phaser.GameObjects.Image;
  private lamps: Phaser.GameObjects.Image[] = [];
  private flies: { im: Phaser.GameObjects.Image; u: number; v: number; phase: number }[] = [];
  private now = skyAt(12);
  private evening = false;
  private scene: Phaser.Scene;
  private still: boolean;

  constructor(scene: Phaser.Scene, size: { w: number; h: number }, still: boolean) {
    this.scene = scene; this.still = still;
    glowTexture(scene);
    this.shade = scene.add.rectangle(0, 0, size.w, size.h, 0xffffff).setOrigin(0).setDepth(DEPTH).setBlendMode(Phaser.BlendModes.MULTIPLY).setVisible(false);
    this.sun = this.glow(0xff9a4a); this.moon = this.glow(0xb4ccff).setBlendMode(brighten(scene));
    for (let i = 0; i < FIREFLIES; i++) this.flies.push({ im: this.glow(0xf6ff9a).setDisplaySize(26, 26), u: (i * 0.618) % 1, v: (i * 0.377 + 0.1) % 1, phase: i * 1.7 });
  }
  private glow(color: number): Phaser.GameObjects.Image {
    return this.scene.add.image(0, 0, GLOW).setTint(color).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH + 1).setVisible(false);
  }

  /** Each lamp is a wide glow with a bright middle. */
  setLamps(lamps: Lamp[]): void {
    const list = lamps.flatMap(l => [l, { ...l, r: l.r * 0.62 }]);
    while (this.lamps.length < list.length) this.lamps.push(this.glow(WARM).setBlendMode(brighten(this.scene)));
    while (this.lamps.length > list.length) this.lamps.pop()!.destroy();
    list.forEach((l, i) => this.lamps[i].setPosition(l.x, l.y).setDisplaySize(l.r * 2, l.r * 2).setTint(l.color ?? WARM));
  }

  setHour(hour: number): void {
    const s = this.now = skyAt(hour);
    this.evening = hour > 12;
    const color = rgb(s.light);
    this.shade.setFillStyle(color).setVisible(color !== 0xffffff);
  }

  /** Every frame: keep the sun and moon light fixed to the screen, and let lamps breathe. */
  update(time: number, view: Phaser.Geom.Rectangle): void {
    const { lamps, sun, moon } = this.now, t = this.still ? 0 : time / 1000, big = Math.max(view.width, view.height);
    this.sun.setVisible(sun > 0.01).setAlpha(sun * 0.5).setDisplaySize(big * 1.7, big * 1.7).setPosition(this.evening ? view.x : view.right, view.y + view.height * 0.05);
    this.moon.setVisible(moon > 0.01).setAlpha(moon * 0.75).setDisplaySize(big * 1.3, big * 1.1).setPosition(view.x + view.width * 0.68, view.y + view.height * 0.12);
    this.lamps.forEach((l, i) => {
      const r = l.displayWidth / 2;
      l.setVisible(lamps > 0.01 && l.x + r > view.x && l.x - r < view.right && l.y + r > view.y && l.y - r < view.bottom).setAlpha(lamps * (0.94 + Math.sin(t * 1.3 + (i >> 1) * 2.1) * 0.06));
    });
    for (const f of this.flies) {
      const a = moon * (0.5 + 0.5 * Math.sin(t * 1.1 + f.phase));
      f.im.setVisible(a > 0.02).setAlpha(a * 0.9).setPosition(view.x + view.width * f.u + Math.sin(t * 0.37 + f.phase) * 46, view.y + view.height * f.v + Math.cos(t * 0.29 + f.phase * 2) * 34);
    }
  }
}
