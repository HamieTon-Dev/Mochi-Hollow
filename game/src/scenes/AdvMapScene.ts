// The Adventure map: a wide sea under purple clouds. Drag it, pinch or scroll to zoom, tap an open place and choose the one Mochi that goes.
import Phaser from 'phaser';
import { queueKeys } from '../core/assets.ts';
import { CLOUD_SHAPES, paintCloud } from '../core/cloudArt.ts';
import { heldKeys } from '../core/keys.ts';
import { petFitScale, petOriginY, petReady, portraitKey } from '../core/pixelMochi.ts';
import { loadSettings, view } from '../core/settings.ts';
import { sfx } from '../core/sfx.ts';
import { biomeDef } from '../data/biomes.ts';
import { isleKey, PLACES } from '../data/isle.ts';
import { ISLE_KEYS } from '../data/shipped.ts';
import { speciesFor } from '../data/roster.ts';
import { leaders } from '../game/adventures.ts';
import { isleLines, isleOpen, nextPlace } from '../game/isle.ts';
import { game } from '../game/service.ts';
import { auditOverlaps, fitText, markFrame, setFitted } from '../ui/fit.ts';
import { heartKey } from '../ui/kitchenArt.ts';
import { C, CSS, FONT, makeButton, type Button } from '../ui/theme.ts';
import { tileKeys } from '../world/mapgen.ts';
import { CloudScene } from './CloudScene.ts';
import type { HudScene } from './HudScene.ts';
import { goHome, PURPLE, queueIsleArt } from './IsleScene.ts';

const W = 3600, H = 3000, ISLE = { x: 1040, y: 1500 }, FOREST = { x: 2400, y: 1400 }, TILES = 'tide_lagoon', GRASS = 'sprout_meadow', CARD = { w: 640, h: 560 };
export class AdvMapScene extends Phaser.Scene {
  private land!: Phaser.GameObjects.Layer; private ui!: Phaser.GameObjects.Layer; private front!: Phaser.Cameras.Scene2D.Camera;
  private title!: Phaser.GameObjects.Container; private back!: Button; private zoomers: Button[] = []; private card?: Phaser.GameObjects.Container; private clouds: { im: Phaser.GameObjects.Image; x: number; o: number }[] = [];
  private pick = 0; private leaving = false; private moved = 0; private pinch = 0; private slide = { x: 0, y: 0 }; private ready = false; private lastTick = 0; private zoom = 1; private saveNo = 0;
  constructor() { super('AdvMap'); }
  private get inset() { return (this.scene.get('Hud') as HudScene).edge; }
  private tap = () => sfx(this, 'mh_sfx_ui_tap', 0.5);
  private txt(x: number, y: number, s: string, size: number, color: string = CSS.plum, font: string = FONT.body) { return this.add.text(x, y, s, { fontFamily: font, fontSize: `${size * view.text}px`, fontStyle: 'bold', color, align: 'center' }).setOrigin(0.5); }
  private board(x: number, y: number, w: number, h: number, r: number): Phaser.GameObjects.Graphics { const g = this.add.graphics(); g.fillStyle(C.plum, 0.35).fillRoundedRect(x, y + 8, w, h, r).fillStyle(C.cream, 1).fillRoundedRect(x, y, w, h, r).lineStyle(5, C.plum, 1).strokeRoundedRect(x, y, w, h, r); markFrame(g, x, y, w, h, 6); return g; }

  preload(): void { this.ready = false; for (const t of [...tileKeys(TILES), ...tileKeys(GRASS)]) if (!this.textures.exists(t.key)) this.load.image(t.key, t.url); queueKeys(this, ISLE_KEYS); queueIsleArt(this); }
  create(): void {
    this.clouds = []; this.card = undefined; this.leaving = false; this.moved = 0; this.pinch = 0; this.slide = { x: 0, y: 0 }; this.saveNo = game.saveNo; const calm = loadSettings().reduceMotion;
    if (this.scene.isActive('Snow')) this.scene.sleep('Snow');   // it never snows on the islands
    this.land = this.add.layer(); this.ui = this.add.layer(); this.paint(calm);
    const cam = this.cameras.main; cam.setBounds(0, 0, W, H).setBackgroundColor('#58c4cf'); this.front = this.cameras.add(0, 0, this.scale.width, this.scale.height); this.front.ignore(this.land); cam.ignore(this.ui);
    this.title = this.add.container(0, 0, [this.board(-190, -36, 380, 72, 36), fitText(this.txt(0, 0, 'Adventure map', 34, CSS.hollow, FONT.display), { w: 330, h: 52 })]);
    this.back = makeButton(this, 0, 0, 132, 62, 'Home', () => { this.tap(); void this.leave(); }, false, 24);
    this.zoomers = ([['+', 1.25], ['–', 0.8]] as const).map(([l, k]) => makeButton(this, 0, 0, 72, 66, l, () => { this.tap(); this.setZoom(this.zoom * k); }, false, 36));
    this.ui.add([this.title, this.back, ...this.zoomers]);
    this.input.addPointer(1); this.input.on('pointerdown', () => { this.moved = 0; this.pinch = 0; }); this.input.on('pointermove', this.drag, this); this.input.on('pointerup', this.up, this); this.input.on('wheel', (_p: unknown, _o: unknown, _x: number, dy: number) => this.setZoom(this.zoom * (dy > 0 ? 0.88 : 1.14)));
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this); this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { this.ready = false; this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this); });
    this.zoom = 0; this.layout(); this.setZoom(Math.min(this.scale.width / 1110, this.scale.height / 1350)); cam.centerOn(ISLE.x, ISLE.y - 20); this.ready = true; this.audit(); void CloudScene.of(this).reveal();
  }
  private audit(): void { if (import.meta.env.DEV) this.time.delayedCall(350, () => { const hits = auditOverlaps(this); const mine = hits.filter(h => h.b !== 'screen edge'); if (mine.length) console.warn('[ui-overlap] adventure map:', mine.map(h => `${h.a} × ${h.b}`).join(' | ')); }); }

  // ---------------------------------------------------------------- the painted map
  /** An island: sand with a foam edge and grass in the middle, painted once. */
  private island(key: string, w: number, h: number, seed: number): string {
    if (this.textures.exists(key)) return key;
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d')!, pat = (k: string) => c.createPattern(this.textures.get(k).getSourceImage() as HTMLImageElement, 'repeat')!;
    const ring = (k: number, dy = 0) => { c.beginPath(); for (let i = 0; i <= 90; i++) { const a = i / 90 * Math.PI * 2, r = k * (1 + 0.07 * Math.sin(a * 3 + seed) + 0.045 * Math.sin(a * 5 + seed * 2) + 0.02 * Math.sin(a * 9)); const x = w / 2 + Math.cos(a) * w * 0.42 * r, y = h / 2 + dy + Math.sin(a) * h * 0.4 * r; if (i) c.lineTo(x, y); else c.moveTo(x, y); } c.closePath(); };
    for (const [k, f] of [[1.12, 'rgba(147,220,220,.75)'], [1.07, '#c8f2ec'], [1.035, '#fffdf4']] as const) { ring(k); c.fillStyle = f; c.fill(); }
    ring(1); c.fillStyle = pat(`mh_tile_${TILES}_base`); c.fill(); ring(1); c.strokeStyle = 'rgba(176,138,88,.4)'; c.lineWidth = 7; c.stroke(); ring(0.7, -h * 0.03); c.save(); c.shadowColor = 'rgba(90,120,60,.5)'; c.shadowBlur = 16; c.fillStyle = pat(`mh_tile_${GRASS}_base`); c.fill(); c.restore();
    this.textures.addCanvas(key, cv); return key;
  }
  private paint(calm: boolean): void {
    const L = this.land, rnd = new Phaser.Math.RandomDataGenerator(['adventure map']), put = (key: string, x: number, y: number, s: number, flip = false, oy = 0.9) => { const im = this.add.image(x, y, key).setOrigin(0.5, oy).setScale(s).setFlipX(flip); L.add(im); return im; };
    L.add(this.add.tileSprite(0, 0, W, H, `mh_tile_${TILES}_accent`).setOrigin(0));
    const foam = this.add.graphics().lineStyle(5, 0xffffff, 0.35); for (let i = 0; i < 90; i++) { const x = rnd.between(0, W), y = rnd.between(0, H); foam.beginPath(); foam.arc(x, y + 40, 44, -Math.PI * 0.75, -Math.PI * 0.25).strokePath(); } L.add(foam);
    L.add(this.add.image(ISLE.x, ISLE.y, this.island('mh_map_isle', 960, 740, 1)));
    const whole = game.state.isle.step > 2, { x, y } = ISLE;
    put(isleKey(whole ? 'pier' : 'pier_broken'), x - 40, y - 190, 0.62, false, 337 / 360);
    const things: [string, number, number, number, boolean?][] = [['mh_prop_coastal_palm', -330, -60, 0.72], ['mh_prop_coastal_palm', 320, -90, 0.8, true], [isleKey('hut'), 190, -30, 0.72], [isleKey('coco'), -40, -80, 1.05], ['mh_prop_coastal_palm', -170, 30, 0.8, true], [isleKey('hut'), -60, 130, 0.62], ['mh_prop_coastal_palm', 120, 170, 0.76], [isleKey('hut'), 260, 150, 0.6], ['mh_prop_coastal_palm', -300, 190, 0.78], ['mh_prop_coastal_palm', 20, 290, 0.7, true], ['mh_prop_coral_shell_cluster', -200, 230, 0.36], ['mh_prop_coral_shell_cluster', 330, 220, 0.34]];
    for (const [k, dx, dy, s, f] of things.sort((a, b) => a[2] - b[2])) put(k, x + dx, y + dy, s, !!f);
    const boat = put(isleKey('boat'), x + 330, y - 330, 0.9); if (!calm) this.tweens.add({ targets: boat, angle: { from: -3, to: 3 }, duration: 1900, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    // Mystical Forest shows only its tree tops through the clouds
    L.add(this.add.image(FOREST.x, FOREST.y, this.island('mh_map_forest', 900, 700, 4))); for (const [dx, dy, s] of [[-250, 40, 1], [-90, -60, 1.1], [80, 30, 1.05], [240, -20, 1], [0, 150, 1], [-170, 190, 0.95], [190, 170, 1]]) put('mh_prop_willow_tree', FOREST.x + dx, FOREST.y + dy, s).setTint(0xd6b8ff);
    // purple clouds over everything that is not open yet
    for (let k = 0; k < CLOUD_SHAPES; k++) paintCloud(this.textures, `cloud_purple_${k}`, k, PURPLE);
    let row = 0; for (let cy = -40; cy < H + 160; cy += 150, row++) for (let cx = -80 + (row % 2) * 130; cx < W + 240; cx += 262) {
      const px = cx + rnd.between(-26, 26), py = cy + rnd.between(-18, 18), d = Math.hypot((px - ISLE.x) / 760, (py - ISLE.y + 20) / 640); if (d < 1) continue;
      const f = Math.hypot((px - FOREST.x) / 330, (py - FOREST.y + 60) / 190), im = this.add.image(px, py, `cloud_purple_${rnd.between(0, CLOUD_SHAPES - 1)}`).setFlipX(rnd.frac() < 0.5).setScale(rnd.realInRange(1, 1.16)).setAlpha(f < 1 ? 0.5 : d < 1.12 ? 0.94 : 1); L.add(im); this.clouds.push({ im, x: px, o: rnd.realInRange(0, 6) });
    }
    const sign = (at: { x: number; y: number }, name: string, line: string, tone: string) => { const a = this.txt(at.x, at.y, name, 46 / view.text, tone, FONT.display).setStroke('#fff6e4', 12), b = this.txt(at.x, at.y + 46, line, 28 / view.text, CSS.plum).setStroke('#fff6e4', 9); L.add([a, b]); };
    sign({ x, y: y + 366 }, 'Paradise Island', 'Tap to visit', CSS.hollow); sign({ x: FOREST.x, y: FOREST.y + 20 }, 'Mystical Forest', 'Still asleep under the clouds', '#6b4aa8');
  }

  // ---------------------------------------------------------------- moving about
  private setZoom(z: number): void {
    const cam = this.cameras.main, m = { x: cam.scrollX + cam.width / 2, y: cam.scrollY + cam.height / 2 }; this.zoom = Phaser.Math.Clamp(z, Math.max(cam.width / W, cam.height / H, 0.4), 1.5); cam.setZoom(this.zoom); cam.centerOn(m.x, m.y);
  }
  private drag(p: Phaser.Input.Pointer): void {
    if (this.card || this.leaving || !p.isDown) return; const cam = this.cameras.main, [a, b] = [this.input.pointer1, this.input.pointer2];
    if (a.isDown && b.isDown) { const d = Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y); if (this.pinch) this.setZoom(this.zoom * d / this.pinch); this.pinch = d; this.moved = 99; return; }
    const dx = p.x - p.prevPosition.x, dy = p.y - p.prevPosition.y; this.moved += Math.abs(dx) + Math.abs(dy); cam.scrollX -= dx / this.zoom; cam.scrollY -= dy / this.zoom; this.slide = { x: -dx / this.zoom, y: -dy / this.zoom };
  }
  private up(p: Phaser.Input.Pointer): void {
    if (this.card || this.leaving || !this.ready || this.moved > 14 || this.pinch) return; if (this.input.hitTestPointer(p).length) return;
    const at = this.cameras.main.getWorldPoint(p.x, p.y); if (Math.hypot((at.x - ISLE.x) / 520, (at.y - ISLE.y) / 430) < 1) { this.tap(); this.open(); } else if (Math.hypot((at.x - FOREST.x) / 480, (at.y - FOREST.y) / 380) < 1) { this.tap(); this.toast('Mystical Forest opens in a later update.'); }
  }
  private note?: Phaser.GameObjects.Container;
  private toast(s: string): void {
    this.note?.destroy(); const t = fitText(this.txt(0, 0, s, 26), { w: Math.min(560, this.scale.width - 90), h: 70, wrap: true }), w = t.displayWidth + 54, h = t.displayHeight + 30, n = this.note = this.add.container(this.scale.width / 2, this.scale.height - this.inset.bottom - 130, [this.board(-w / 2, -h / 2, w, h, 24), t]); this.ui.add(n);
    this.tweens.add({ targets: n, alpha: 0, delay: 2600, duration: 300, onComplete: () => n.destroy() });
  }
  private layout(): void {
    const { width: SW, height: SH } = this.scale, e = this.inset, k = Math.min(view.ui, (SW - e.left - e.right - 24) / 560, 1.2); this.front.setSize(SW, SH); this.cameras.main.setSize(SW, SH);
    this.title.setScale(k).setPosition(e.left + 12 + 190 * k, e.top + 12 + 36 * k); this.back.setScale(k).setPosition(SW - e.right - 12 - 66 * k, e.top + 12 + 36 * k); this.zoomers.forEach((b, i) => b.setScale(k).setPosition(SW - e.right - 12 - 36 * k, SH - e.bottom - 40 * k - (1 - i) * 82 * k));
    if (this.zoom) this.setZoom(this.zoom); if (!this.card) return; const [dim, panel] = this.card.list as [Phaser.GameObjects.Rectangle, Phaser.GameObjects.Container]; dim.setSize(SW, SH); dim.input?.hitArea.setTo(0, 0, SW, SH); const h = panel.getData('h') as number;
    panel.setPosition(SW / 2, SH / 2).setScale(Math.min(view.ui, (SW - e.left - e.right - 16) / CARD.w, (SH - e.top - e.bottom - 16) / h));
  }
  update(time: number, delta: number): void {
    if (!this.ready) return; if (time - this.lastTick > 250) { this.lastTick = time; game.tick(); } if (!this.leaving && (game.saveNo !== this.saveNo || !isleOpen(game.state))) { void this.leave(); return; }
    if (!loadSettings().reduceMotion) for (const c of this.clouds) c.im.x = c.x + Math.sin(time / 2600 + c.o) * 12;
    if (this.card || this.leaving) return; const cam = this.cameras.main, k = heldKeys(), dt = delta / 1000; if (k.x || k.y) { cam.scrollX += k.x * 700 * dt / this.zoom; cam.scrollY += k.y * 700 * dt / this.zoom; } if (k.zoom) this.setZoom(this.zoom * (1 + k.zoom * dt));
    if (!this.input.activePointer.isDown && Math.hypot(this.slide.x, this.slide.y) > 0.4) { cam.scrollX += this.slide.x; cam.scrollY += this.slide.y; this.slide = { x: this.slide.x * 0.9, y: this.slide.y * 0.9 }; }
    cam.scrollX = cam.clampX(cam.scrollX); cam.scrollY = cam.clampY(cam.scrollY);
  }

  // ---------------------------------------------------------------- the card of a place
  private open(): void {
    const s = game.state, crew = leaders(s, game.biome).filter(m => petReady(this, speciesFor(m.biome, m.tier, m.index).art)); if (!crew.length) { this.toast('Hatch a Mochi here first.'); return; }
    const lines = isleLines(s), h = 640 + lines.length * 36, top = -h / 2, dim = this.add.rectangle(0, 0, 10, 10, C.plumDeep, 0.5).setOrigin(0).setInteractive(), p = this.add.container(0, 0, [this.board(-CARD.w / 2, top, CARD.w, h, 40)]).setData('h', h), next = nextPlace(s);
    p.add([fitText(this.txt(0, top + 54, 'Paradise Island', 42, CSS.hollow, FONT.display), { w: 440, h: 60 }), makeButton(this, 262, top + 50, 60, 56, '✕', () => { this.tap(); this.shut(); }, false, 26), this.add.image(-250, top + 122, heartKey(this)).setScale(4.4)]);
    p.add(fitText(this.txt(-222, top + 122, next ? `${s.isle.hearts} Island Hearts  ·  ${next.name} at ${next.hearts}` : `${s.isle.hearts} Island Hearts`, 24).setOrigin(0, 0.5), { w: 480, h: 36 }));
    lines.forEach((l, i) => { const y = top + 170 + i * 36, g = this.add.graphics().fillStyle(l.done ? C.leaf : C.honey, 1).fillCircle(-250, y, 9).lineStyle(3, C.plum, 1).strokeCircle(-250, y, 9); p.add([g, fitText(this.txt(-222, y, l.text, 23, l.done ? '#4d7a45' : CSS.plum).setOrigin(0, 0.5), { w: 480, h: 32 })]); });
    const y0 = top + 190 + lines.length * 36, name = this.txt(0, y0 + 214, '', 27); let pic: Phaser.GameObjects.Sprite | undefined; this.pick = Math.max(0, crew.findIndex(m => m.uid === s.isle.lead));
    const show = () => { const c = crew[this.pick], art = speciesFor(c.biome, c.tier, c.index).art; pic?.destroy(); pic = this.add.sprite(0, y0 + 184, portraitKey(art)).setOrigin(0.5, petOriginY(art)).setScale(petFitScale(art, 126, 2.2)); p.add(pic); setFitted(name, c.name, { w: 340, h: 38 }); };
    const turn = (d: number) => { this.tap(); this.pick = (this.pick + d + crew.length) % crew.length; show(); };
    p.add([fitText(this.txt(0, y0 + 26, 'Who goes along?', 26, CSS.shadow), { w: 420, h: 38 }), name]); if (crew.length > 1) p.add([makeButton(this, -222, y0 + 120, 74, 84, '‹', () => turn(-1), false, 40), makeButton(this, 222, y0 + 120, 74, 84, '›', () => turn(1), false, 40)]); show();
    p.add(makeButton(this, 0, h / 2 - 130, 340, 90, 'Visit', () => { this.tap(); void this.visit(crew[this.pick].uid); }, true, 36)); p.add(fitText(this.txt(0, h / 2 - 50, `${PLACES[0].name}: everything you do here stays.`, 20, CSS.shadow), { w: 520, h: 34 }));
    this.card = this.add.container(0, 0, [dim, p]); this.ui.add(this.card); this.layout(); this.audit();
  }
  private shut(): void { this.card?.destroy(); this.card = undefined; }
  handleBack(): boolean { if (this.card) this.shut(); else void this.leave(); return true; }
  private async visit(uid: string): Promise<void> {
    if (this.leaving) return; this.leaving = true; game.state.isle.lead = uid; game.save(); await CloudScene.of(this).cover('Paradise Island'); this.scene.launch('Isle'); this.scene.stop();
  }
  private async leave(): Promise<void> { if (this.leaving) return; this.leaving = true; await CloudScene.of(this).cover(biomeDef(game.biome).name); goHome(this); }
}
