// Falling snow between the world and the buttons. Screen-sized, so zooming the map never changes it. It takes no taps.
import Phaser from 'phaser';
import { loadSettings } from '../core/settings.ts';
import { isLight } from '../core/speed.ts';

type Flake = { im: Phaser.GameObjects.Image; near: number; sway: number; fall: number };
const KEY = 'mh_w_flake';
export class SnowScene extends Phaser.Scene {
  private flakes: Flake[] = [];
  private last = { x: 0, y: 0 }; private light = false;
  constructor() { super('Snow'); }
  create(): void {
    if (!this.textures.exists(KEY)) {
      const t = this.textures.createCanvas(KEY, 32, 32)!, c = t.getContext(), g = c.createRadialGradient(16, 16, 2, 16, 16, 15);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,1)'); g.addColorStop(0.68, 'rgba(150,180,224,.75)'); g.addColorStop(1, 'rgba(150,180,224,0)'); c.fillStyle = g; c.fillRect(0, 0, 32, 32); t.refresh();
    }
    this.flakes = []; this.fill();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.fill, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, this.fill, this));
  }
  /** Light snow: about one flake per 100 px square. The blue rim keeps it visible on pale ground. */
  private fill(): void {
    const { width: W, height: H } = this.scale, want = Math.round(Phaser.Math.Clamp(W * H / 9500, 60, 200) * (loadSettings().reduceMotion || (this.light = isLight()) ? 0.4 : 1));
    while (this.flakes.length > want) this.flakes.pop()!.im.destroy();
    while (this.flakes.length < want) {
      const near = Math.random() ** 1.6;
      this.flakes.push({ near, sway: Math.random() * 7, fall: 34 + near * 62, im: this.add.image(Math.random() * W, Math.random() * H, KEY).setScale(0.26 + near * 0.46).setAlpha(0.7 + near * 0.3) });
    }
  }
  update(time: number, dt: number): void {
    const { width: W, height: H } = this.scale, calm = loadSettingsCalm(), s = Math.min(dt, 60) / 1000, cam = this.scene.get('World')?.cameras?.main;
    if (this.light !== isLight()) { this.light = isLight(); this.fill(); }
    let mx = 0, my = 0;
    // where the map really is: at its edge the finger may pull further than the map goes, and the snow must not follow it there
    if (cam) { const at = { x: cam.useBounds ? cam.clampX(cam.scrollX) : cam.scrollX, y: cam.useBounds ? cam.clampY(cam.scrollY) : cam.scrollY }; mx = (at.x - this.last.x) * cam.zoom; my = (at.y - this.last.y) * cam.zoom; this.last = at; if (Math.abs(mx) + Math.abs(my) > 300) mx = my = 0; }
    for (const f of this.flakes) {
      const part = 0.35 + f.near * 0.5, x = f.im.x - mx * part + Math.sin(time / 1400 + f.sway) * (6 + f.near * 12) * s, y = f.im.y - my * part + f.fall * (calm ? 0.4 : 1) * s;
      f.im.setPosition(((x % W) + W) % W, ((y % H) + H) % H);
    }
  }
}
let calm = false, asked = 0;
/** The setting is read once a second, not every frame. */
function loadSettingsCalm(): boolean { const now = performance.now(); if (now - asked > 1000) { asked = now; calm = loadSettings().reduceMotion; } return calm; }
