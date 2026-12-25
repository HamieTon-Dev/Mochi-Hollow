// Sunrise, day, sunset and moonlit night, drawn over the world and under the HUD.
// One multiply layer colours the light. Lamps and moonlight brighten what is under them (picture + picture x light),
// so lit things keep their own colours instead of getting a haze; the low sun is a plain glow.
import Phaser from 'phaser';
import { skyAt } from '../game/daytime.ts';

export type Lamp = { x: number; y: number; r: number; color?: number; /** How bright in daylight and at night (0..1), and how far the light softly swells and fades. Without them: night only. */ day?: number; night?: number; sway?: number; /** Once every so many seconds (random between the two) it swells clearly brighter, sinks softer, and settles. */ pulse?: [number, number] };
/** One swell: up to +1, down to -0.6, back to 0, for f from 0 to 1. */
const swell = (f: number) => f < 0.5 ? Math.sin(f * 2 * Math.PI) ** 2 : -0.6 * Math.sin((f - 0.5) * 2 * Math.PI) ** 2;
const SWELL_MS = 5000;
const DEPTH = 1.5e6, GLOW = 'mh_soft_glow', SIZE = 256, WARM = 0xffb840;
const rgb = (c: readonly number[]) => c.reduce((a, v) => a * 256 + Math.round(Math.min(1, v) * 255), 0);

/** Custom blend: result = picture x (1 + light). Falls back to a plain glow without WebGL. */
export function brighten(scene: Phaser.Scene): number {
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
  private list: Lamp[] = [];
  /** Start of the swell of each pulsing lamp, by place: the list is rebuilt often. */
  private swells = new Map<string, number>();
  private surge(l: Lamp, time: number): number {
    if (!l.pulse || this.still) return 0;
    const id = `${l.x},${l.y}`, wait = () => Phaser.Math.Between(l.pulse![0] * 1000, l.pulse![1] * 1000); let at = this.swells.get(id);
    if (at === undefined) this.swells.set(id, at = time + wait() / 2);
    if (time < at) return 0;
    if (time > at + SWELL_MS) { this.swells.set(id, Math.max(time, at + wait())); return 0; }
    return swell((time - at) / SWELL_MS);
  }
  private now = skyAt(12);
  private evening = false;
  private scene: Phaser.Scene;
  private still: boolean;

  constructor(scene: Phaser.Scene, size: { w: number; h: number }, still: boolean) {
    this.scene = scene; this.still = still;
    glowTexture(scene);
    this.shade = scene.add.rectangle(0, 0, size.w, size.h, 0xffffff).setOrigin(0).setDepth(DEPTH).setBlendMode(Phaser.BlendModes.MULTIPLY).setVisible(false);
    this.sun = this.glow(0xff9a4a); this.moon = this.glow(0xb4ccff).setBlendMode(brighten(scene));
  }
  private glow(color: number): Phaser.GameObjects.Image {
    return this.scene.add.image(0, 0, GLOW).setTint(color).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH + 1).setVisible(false);
  }

  /** Each lamp is a wide glow with a bright middle. */
  setLamps(lamps: Lamp[]): void {
    const list = this.list = lamps.flatMap(l => [l, { ...l, r: l.r * 0.62 }]);
    while (this.lamps.length < list.length) this.lamps.push(this.glow(WARM).setBlendMode(brighten(this.scene)));
    while (this.lamps.length > list.length) this.lamps.pop()!.destroy();
    list.forEach((l, i) => this.lamps[i].setPosition(l.x, l.y).setDisplaySize(l.r * 2, l.r * 2).setTint(l.color ?? WARM));
  }

  /** How dark it is: 0 by day, 1 at night. */
  get dark(): number { return this.now.lamps; }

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
      const up = this.surge(this.list[i], time);
      if (this.list[i].pulse) l.setDisplaySize(this.list[i].r * (2 + up * 0.9), this.list[i].r * (2 + up * 0.9));
      const r = l.displayWidth / 2, { day = 0, night = 1, sway = 0.06 } = this.list[i], on = day + (night - day) * lamps, n = (i >> 1) * 2.1;
      // two slow waves that never quite meet: sometimes a little brighter, sometimes a little dimmer
      const breath = 1 - sway + (Math.sin(t * 1.3 + n) * 0.6 + Math.sin(t * 0.47 + n * 1.7) * 0.4) * sway;
      l.setVisible(on > 0.01 && l.x + r > view.x && l.x - r < view.right && l.y + r > view.y && l.y - r < view.bottom).setAlpha(Math.min(1, on * breath * (1 + up * (up > 0 ? 1.1 : 0.9))));
    });
  }
}
