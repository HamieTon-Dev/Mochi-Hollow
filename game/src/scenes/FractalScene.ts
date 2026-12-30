// Fractal Meadow on screen: a small planet among the stars, seen like a town. Drag to look around, pinch or wheel to zoom.
// The hatchery stands in the middle, machines and homes around it, and the Mochi float between them. What is not built yet is only a soft light.
import Phaser from 'phaser';
import { heldKeys } from '../core/keys.ts';
import { music } from '../core/music.ts';
import { loadSettings } from '../core/settings.ts';
import { biomeDef } from '../data/biomes.ts';
import { FRACTAL, FRACTAL_DIR, FRACTAL_MACHINES, fracKey, PLACES, PLANTS, RESTS, TREES } from '../data/fractal.ts';
import { freePets, petReady, preparePixelArt, queuePixelPets } from '../core/pixelMochi.ts';
import { sfx, tapSfx } from '../core/sfx.ts';
import { fractalOpen, settleFractal } from '../game/fractal.ts';
import { crews, machineLevel } from '../game/fractalWork.ts';
import { DOORS, Houses, MachineView, workSpot, type Door } from '../world/fractalMachines.ts';
import { petMochi } from '../game/goals.ts';
import { AT_WORK, EGGS, Floater, FractalHatchery, fractalSpots, fracEgg, loadFracEggs, nightText, SHOWN } from '../world/fractalMochi.ts';
import { FRACTAL_SPECIES, fractalSpecies } from '../data/fractal.ts';
import { game } from '../game/service.ts';
import { CloudScene } from './CloudScene.ts';
import type { FractalHud } from './FractalHud.ts';
import type { HudScene } from './HudScene.ts';
import { goHome } from './IsleScene.ts';

const ART = ['basin', 'ground', 'space', 'far_0', 'far_1', 'pool', 'nest', 'star', ...Array.from({ length: 6 }, (_, i) => `tree_${i}`), ...Array.from({ length: 4 }, (_, i) => `plant_${i}`), ...FRACTAL_MACHINES.map(m => `m_${m.id}`), 'm_wings', 'b_home', 'b_egg_merchant', ...Object.values(DOORS).map(d => `b_${d.place}`)];
/** How far the middle of the screen may go from the planet's middle, the closest view, and the glow every light is made of. */
const REACH = 2300, MAX_ZOOM = 2.2, GLOW = fracKey('glow'), ADD = Phaser.BlendModes.ADD;
type Img = Phaser.GameObjects.Image;

export class FractalScene extends Phaser.Scene {
  ready = false; private leaving = false; private reduce = false; private lastTick = 0; private saveNo = 0;
  private sky!: Img; private stars: { im: Img; o: number; a: number }[] = []; private motes: { im: Img; x: number; y: number; v: number; o: number }[] = [];
  private drag = { down: false, vx: 0, vy: 0, pinch: 0, onHud: false }; private hatchery!: FractalHatchery; private machines: MachineView[] = []; private houses!: Houses; private pets: Floater[] = []; private waiting = false; private bubble?: Phaser.GameObjects.Text;
  constructor() { super('Fractal'); }
  private get hud(): FractalHud { return this.scene.get('FractalHud') as FractalHud; }

  preload(): void {
    this.ready = false; this.reduce = loadSettings().reduceMotion; this.saveNo = game.saveNo;
    for (const id of ART) if (!this.textures.exists(fracKey(id))) this.load.image(fracKey(id), `${FRACTAL_DIR}${id}.webp`);
    loadFracEggs(this);
  }

  create(): void {
    this.leaving = false; this.pets = []; this.waiting = false; this.bubble = undefined; this.lastTick = 0; this.stars = []; this.motes = []; this.drag = { down: false, vx: 0, vy: 0, pinch: 0, onHud: false };
    if (this.scene.isActive('Snow')) this.scene.sleep('Snow');   // there is no weather between the stars
    if (!this.textures.exists(GLOW)) {
      const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d')!, g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.55)'); g.addColorStop(0.6, 'rgba(255,255,255,.14)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); this.textures.addCanvas(GLOW, cv);
    }
    const rnd = new Phaser.Math.RandomDataGenerator(['fractal']), glow = (x: number, y: number, w: number, h: number, color: number, a: number, d: number) => this.add.image(x, y, GLOW).setDisplaySize(w, h).setTint(color).setBlendMode(ADD).setAlpha(a).setDepth(d);
    this.sky = this.add.image(0, 0, fracKey('space')).setDepth(-1e6);
    for (let i = 0; i < 90; i++) { const a = rnd.realInRange(0, Math.PI * 2), r = FRACTAL.radius + rnd.between(90, 1500), s = rnd.between(9, 26), al = rnd.realInRange(0.35, 0.9); this.stars.push({ im: glow(Math.cos(a) * r, Math.sin(a) * r, s, s, rnd.pick([0xffffff, 0xc9d4ff, 0xffd9f2, 0xbdf3ff]), al, -9e5), o: rnd.realInRange(0, 6.3), a: al }); }
    this.add.image(1650, -2060, fracKey('far_0')).setScale(1.5).setDepth(-8.9e5); this.add.image(-1830, 1880, fracKey('far_1')).setDepth(-8.9e5);
    this.add.image(0, 0, fracKey('ground')).setScale(2).setDepth(-8e5);
    // where something will stand one day, and under what stands already
    for (const p of PLACES) glow(p.x, p.y - 10, p.w * 1.7, p.w * 0.8, 0xa9b8ff, 0.2, -7e5);
    const stand = (key: string, x: number, y: number, k: number, foot: number) => this.add.image(x, y, fracKey(key)).setOrigin(0.5, foot).setScale(k).setDepth(y);
    TREES.forEach(([x, y], i) => { glow(x, y - 6, 300, 120, 0xb9a8f0, 0.22, -7e5); stand(`tree_${i % 6}`, x, y, 1, 422 / 430).setFlipX(i % 2 === 1); });
    for (const [x, y, k] of PLANTS) stand(`plant_${k}`, x, y, 0.55, 0.9);
    for (const r of RESTS) {
      glow(r.x, r.y - 14, r.w * 1.7, r.w * 0.75, 0xa8dcec, 0.26, -7e5); const im = stand(r.art, r.x, r.y, r.w / 230, 0.88);
      if (r.art === 'star' && !this.reduce) this.tweens.add({ targets: im, y: r.y - 14, duration: 2900, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    }
    if (!this.reduce) for (let i = 0; i < 22; i++) this.motes.push({ im: glow(0, 0, 16, 16, rnd.pick([0xcfe0ff, 0xf3d3ff, 0xc8fff0]), 0, 1e6), x: rnd.frac(), y: rnd.frac(), v: rnd.realInRange(0.006, 0.014), o: rnd.realInRange(0, 6.3) });

    this.hatchery = new FractalHatchery(this, () => { if (!this.hud.busy) this.hud.openHatchery(); });
    const h = <A extends unknown[]>(fn: (...a: A) => void) => (...a: A) => { if (!this.hud.busy) { tapSfx(this); fn(...a); } };
    this.machines = FRACTAL_MACHINES.map((_, no) => new MachineView(this, no, h(n => this.hud.openMachine(n)))); this.houses = new Houses(this, { home: h(i => this.hud.openHome(i)), merchant: h(() => this.hud.openMerchant()), door: h(d => this.hud.openDoor(d)) });
    settleFractal(game.state); this.sync();

    const cam = this.cameras.main; cam.setBackgroundColor('#0b0a22').setZoom(Math.max(1, this.minZoom())); cam.centerOn(0, 60); this.hold(); this.gestures();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.onResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.ready = false; this.scale.off(Phaser.Scale.Events.RESIZE, this.onResize, this);
      // its large pictures leave the memory of the phone, once nothing is drawn with them any more
      this.game.events.once(Phaser.Core.Events.POST_RENDER, () => { if (!this.sys.isActive()) for (const id of ART) if (this.textures.exists(fracKey(id))) this.textures.remove(fracKey(id)); if (this.sys.isActive()) return; freePets(this, FRACTAL_SPECIES.map(x => x.id)); for (let t = 0; t < EGGS.length; t++) if (this.textures.exists(fracEgg(t))) { this.anims.remove(fracEgg(t)); this.textures.remove(fracEgg(t)); } });
    });
    music.place(FRACTAL.id); this.scene.launch('FractalHud'); this.ready = true; void CloudScene.of(this).reveal();
  }

  // ---------------------------------------------------------------- who lives here
  /** Shows what the save says: the eggs, and the Mochi, the latest first. Pictures are painted beside the game and each Mochi appears when its own is done. */
  sync(): void {
    const s = game.state, all = crews(s.fractal), roles = new Map<string, string>(); this.hatchery.refresh(s); this.houses.refresh(s);
    all.forEach((ids, no) => { let side = 0; for (const id of ids) if (side < AT_WORK && !roles.has(id)) roles.set(id, `${no}:${side++}`); this.staff[no] = side; }); this.refreshMachines();
    Object.entries(s.fractal.mochi).filter(x => !roles.has(x[0])).sort((a, b) => b[1].first - a[1].first || (a[0] < b[0] ? 1 : -1)).slice(0, SHOWN).forEach(x => roles.set(x[0], 'free')); const want = this.wanted = [...roles.keys()];
    const miss = want.filter(id => !petReady(this, id));
    const free = fractalSpots(SHOWN), taken = new Set(this.pets.map(p => p.no)); for (const p of this.pets) if (roles.get(p.id) !== p.role) { taken.delete(p.no); p.destroy(); }
    this.pets = this.pets.filter(p => roles.get(p.id) === p.role); const ready = want.filter(id => !miss.includes(id)); preparePixelArt(this, ready);
    for (const id of ready) if (!this.pets.some(p => p.id === id)) { const role = roles.get(id)!; if (role !== 'free') { const [m, side] = role.split(':').map(Number); this.pets.push(new Floater(this, id, workSpot(m, side), -1, f => this.greet(f), role)); continue; } const no = free.findIndex((_, i) => !taken.has(i)); if (no < 0) break; taken.add(no); this.pets.push(new Floater(this, id, free[no], no, f => this.greet(f))); }
    if (miss.length && !this.waiting) { this.waiting = true; queuePixelPets(this, miss.slice(0, 4)); this.load.once(Phaser.Loader.Events.COMPLETE, () => { this.waiting = false; if (this.ready) this.sync(); }); if (!this.load.isLoading()) this.load.start(); }
  }
  /** The Mochi that can be seen, or are on their way. */
  shown(): string[] { return [...this.wanted]; }
  private wanted: string[] = [];
  /** How many Mochi can be seen at every machine. */
  private staff: number[] = [];
  private refreshMachines(): void { this.machines.forEach((m, no) => m.refresh(game.state, machineLevel(game.state.fractal, no) ? this.staff[no] ?? 0 : 0)); }
  /** A tap: it chimes and tells its name. */
  private greet(f: Floater): void {
    if (this.hud.busy) return; petMochi(game.state); sfx(this, 'mh_sfx_pet_affection', 0.5); this.bubble?.destroy();
    const t = this.bubble = nightText(this, f.x, f.y + 30, fractalSpecies(f.id)!.name, 24).setDepth(2e5); this.tweens.add({ targets: t, alpha: 0, delay: 1900, duration: 500, onComplete: () => t.destroy() });
  }

  // ---------------------------------------------------------------- looking around
  /** So far out that the whole planet can be seen. */
  private minZoom(): number { const c = this.cameras.main; return Math.min(c.width, c.height) / (FRACTAL.radius * 2 + 260); }
  private onResize(): void { const c = this.cameras.main; c.setZoom(Phaser.Math.Clamp(c.zoom, this.minZoom(), MAX_ZOOM)); }
  /** Keeps the planet in view: the nearer, the further one may go; seen whole, it stays in the middle. */
  private hold(): void {
    const c = this.cameras.main, lim = (half: number) => Math.max(0, REACH - half / c.zoom), x = c.scrollX + c.width / 2, y = c.scrollY + c.height / 2, X = lim(c.width / 2), Y = lim(c.height / 2);
    c.scrollX += Phaser.Math.Clamp(x, -X, X) - x; c.scrollY += Phaser.Math.Clamp(y, -Y, Y) - y;
  }
  overview(): void { const c = this.cameras.main, far = c.zoom < this.minZoom() * 1.1; this.drag.vx = this.drag.vy = 0; c.pan(0, far ? 60 : 0, 700, 'Sine.easeInOut'); c.zoomTo(far ? Math.max(1, this.minZoom()) : this.minZoom(), 700, 'Sine.easeInOut'); }
  private zoomAt(z: number, sx: number, sy: number): void {
    const c = this.cameras.main, a = c.getWorldPoint(sx, sy); c.setZoom(Phaser.Math.Clamp(z, this.minZoom(), MAX_ZOOM)); c.preRender(); const b = c.getWorldPoint(sx, sy); c.scrollX += a.x - b.x; c.scrollY += a.y - b.y;
  }
  private still(): void { const c = this.cameras.main; c.panEffect.reset(); c.zoomEffect.reset(); }
  private gestures(): void {
    const c = this.cameras.main, inp = this.input, d = this.drag;
    inp.on('pointerdown', (p: Phaser.Input.Pointer) => {
      d.onHud = !!this.hud?.hits?.(p); if (d.onHud) return; this.still(); d.down = true; d.vx = d.vy = 0;
      if (inp.pointer1.isDown && inp.pointer2.isDown) d.pinch = Phaser.Math.Distance.BetweenPoints(inp.pointer1.position, inp.pointer2.position);
    });
    inp.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (d.onHud || !d.down || !p.isDown) return; const a = inp.pointer1, b = inp.pointer2;
      if (a.isDown && b.isDown) { const n = Phaser.Math.Distance.BetweenPoints(a.position, b.position); if (d.pinch > 0) this.zoomAt(c.zoom * n / d.pinch, (a.x + b.x) / 2, (a.y + b.y) / 2); d.pinch = n; return; }
      d.vx = (p.position.x - p.prevPosition.x) / c.zoom; d.vy = (p.position.y - p.prevPosition.y) / c.zoom; c.scrollX -= d.vx; c.scrollY -= d.vy;
    });
    inp.on('pointerup', () => { if (!inp.pointer1.isDown && !inp.pointer2.isDown) { d.down = false; d.pinch = 0; } });
    inp.on('wheel', (p: Phaser.Input.Pointer, _o: unknown, _x: number, dy: number) => { this.still(); this.zoomAt(c.zoom * Math.pow(0.9985, dy), p.x, p.y); });
  }

  update(time: number, delta: number): void {
    if (!this.ready) return;
    if (time - this.lastTick > 250) { this.lastTick = time; const done = game.tick().finished.some(x => x.startsWith('fractal:')); if (settleFractal(game.state)) { game.commit(); game.save(); } if (done) this.sync(); this.hatchery.refresh(game.state); this.houses.refresh(game.state); this.refreshMachines(); if (!this.leaving && (game.saveNo !== this.saveNo || !fractalOpen(game.state))) { void this.leave(); return; } }   // another device's save took over
    const c = this.cameras.main, d = this.drag, key = heldKeys(), dt = Math.min(delta, 50) / 1000;
    if (!d.down && Math.abs(d.vx) + Math.abs(d.vy) > 0.05) { c.scrollX -= d.vx; c.scrollY -= d.vy; d.vx *= 0.9; d.vy *= 0.9; }
    if ((key.x || key.y || key.zoom) && !this.hud?.busy) { this.still(); c.scrollX += key.x * 1100 * dt / c.zoom; c.scrollY += key.y * 1100 * dt / c.zoom; if (key.zoom) this.zoomAt(c.zoom * (1 + key.zoom * 1.2 * dt), c.width / 2, c.height / 2); }
    this.hold();
    // the sky lies far behind: it fills the screen at every zoom and hardly moves
    const x = c.scrollX + c.width / 2, y = c.scrollY + c.height / 2; this.sky.setPosition(x * 0.97, y * 0.97).setScale(Math.max(c.width, c.height) * 1.25 / this.sky.width / c.zoom);
    if (this.reduce) return;
    this.hatchery.float(time / 1000); for (const m of this.machines) m.float(time / 1000); for (const f of this.pets) f.float(this, time);
    const t = time / 1000; for (const s of this.stars) s.im.setAlpha(s.a * (0.78 + 0.22 * Math.sin(t * 0.7 + s.o)));
    for (const m of this.motes) { m.y = (m.y - m.v * dt + 1) % 1; const w = c.width / c.zoom, h = c.height / c.zoom, k = Math.sin(Math.PI * m.y); m.im.setPosition(x + (m.x - 0.5 + 0.02 * Math.sin(t * 0.4 + m.o)) * w, y + (m.y - 0.5) * h).setAlpha(0.5 * k).setDisplaySize(16 / c.zoom, 16 / c.zoom); }
  }

  /** Back through the clouds to the town the player came from, and there to `door`, if one of the doors was taken. */
  async leave(door?: Door): Promise<void> {
    if (this.leaving) return; this.leaving = true; await CloudScene.of(this).cover(biomeDef(game.biome).name);
    (this.scene.get('Hud') as HudScene).toOpen = door; this.scene.stop('FractalHud'); goHome(this); music.place(game.biome);
  }
  handleBack(): boolean { if (this.hud?.busy) this.hud.shut(); else if (this.ready) void this.leave(); return true; }
}
