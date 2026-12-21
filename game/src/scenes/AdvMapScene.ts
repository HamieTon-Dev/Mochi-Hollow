// The Adventure map: a wide sea under purple clouds. Drag it, pinch or scroll to zoom, tap an open place and choose the one Mochi that goes.
import { markTip, stopTips, tipDue } from '../game/tips.ts';
import { fillTip, TIP_H, TIP_W } from '../ui/firstTip.ts';
import Phaser from 'phaser';
import { queueKeys } from '../core/assets.ts';
import { CLOUD_SHAPES, paintCloud } from '../core/cloudArt.ts';
import { heldKeys } from '../core/keys.ts';
import { petFitScale, petOriginY, petReady, portraitKey } from '../core/pixelMochi.ts';
import { loadSettings, view } from '../core/settings.ts';
import { sfx } from '../core/sfx.ts';
import { biomeDef } from '../data/biomes.ts';
import { isleKey, PLACES } from '../data/isle.ts';
import { advKey, queueAdvArt } from '../world/visitors.ts';
import { ISLE_KEYS } from '../data/shipped.ts';
import { speciesFor } from '../data/roster.ts';
import { leaders } from '../game/adventures.ts';
import { areasOf, landDef, landKey, LANDS, type Area, type LandId } from '../data/lands.ts';
import { askReady, askWaiting, isleLines, isleOpen, storyDone } from '../game/isle.ts';
import { areaOpen, eggGoals, landCalls, landLines, landOpen, nextLand } from '../game/lands.ts';
import { game } from '../game/service.ts';
import { auditOverlaps, fitText, markFrame, setFitted } from '../ui/fit.ts';
import { heartKey } from '../ui/kitchenArt.ts';
import { C, CSS, FONT, makeButton, type Button } from '../ui/theme.ts';
import { tileKeys } from '../world/mapgen.ts';
import { CloudScene } from './CloudScene.ts';
import type { HudScene } from './HudScene.ts';
import { goHome, PURPLE, queueIsleArt } from './IsleScene.ts';
import { crispLandArt, queueLandArt, tinted } from './LandScene.ts';

/** What stands on every land of the map: picture, place from the middle, size, mirrored. */
type Thing = [string, number, number, number, boolean?];
const SCENERY: Record<Exclude<LandId, 'isle'>, { shore: string; grass: string; things: Thing[] }> = {
  forest: { shore: '#b7a6cf', grass: '#7ea88f', things: [['willow', -260, -40, 0.95], ['treehouse', 150, -70, 0.95], ['shroom', -60, -110, 0.8], ['spring', -40, 80, 0.8], ['shroom', 290, 90, 0.7, true], ['willow', -270, 190, 0.8, true], ['starlamp', 110, 160, 0.8], ['hootle', 20, 200, 1], ['shroom', 210, 230, 0.6]] },
  frost: { shore: '#cfe0f2', grass: '#f2f8ff', things: [['pine', -290, -30, 0.9], ['pine', -170, -110, 0.8], ['igloo', 60, -50, 0.95], ['pine', 270, -60, 0.95], ['pine', 310, 110, 0.8], ['sled', -160, 120, 0.8], ['pine', -300, 190, 0.8], ['marina', 40, 150, 1], ['pine', 180, 220, 0.75]] },
  candy: { shore: '#fff0d8', grass: '#f7cfe0', things: [['lolly', -280, -40, 0.85], ['candyhouse', 40, -60, 1], ['lolly', 260, -70, 0.85, true], ['taffy', -170, 70, 0.8], ['lolly', 300, 120, 0.75], ['bonbon', 80, 130, 1], ['taffy', -280, 210, 0.7], ['lolly', 180, 230, 0.7]] },
  sky: { shore: '#ffe9d6', grass: '#eef3ff', things: [['cloudbush', -280, -40, 0.8], ['castle', 40, -60, 1], ['cloudbush', 280, -50, 0.85, true], ['cloudhouse', -190, 110, 0.75], ['starlamp', 90, 100, 0.8], ['nimbus', 0, 170, 1], ['cloudbush', 260, 180, 0.8], ['cloudbush', -260, 230, 0.7, true]] },
  deep: { shore: '#e4d6b0', grass: '#7fb6d4', things: [['coral', -290, -30, 0.85], ['shellhouse', 90, -60, 0.95], ['coral', 290, -20, 0.8, true], ['clam', -140, 50, 0.8], ['bubbles', -210, -90, 0.8], ['chest', 230, 130, 0.75], ['shelly', 20, 150, 1], ['coral', -270, 200, 0.75, true], ['coral', 130, 240, 0.65]] },
};
const W = 3600, H = 3000, ISLE = { x: 1040, y: 1500 }, TILES = 'tide_lagoon', GRASS = 'sprout_meadow', CARD = { w: 640, h: 560 };
export class AdvMapScene extends Phaser.Scene {
  private land!: Phaser.GameObjects.Layer; private ui!: Phaser.GameObjects.Layer; private front!: Phaser.Cameras.Scene2D.Camera;
  private title!: Phaser.GameObjects.Container; private back!: Button; private zoomers: Button[] = []; private card?: Phaser.GameObjects.Container; private clouds: { im: Phaser.GameObjects.Image; x: number; o: number }[] = [];
  private pick = 0; private marks: Phaser.GameObjects.Image[] = []; private leaving = false; private moved = 0; private pinch = 0; private slide = { x: 0, y: 0 }; private ready = false; private lastTick = 0; private zoom = 1; private saveNo = 0;
  constructor() { super('AdvMap'); }
  private get inset() { return (this.scene.get('Hud') as HudScene).edge; }
  private tap = () => sfx(this, 'mh_sfx_ui_tap', 0.5);
  private txt(x: number, y: number, s: string, size: number, color: string = CSS.plum, font: string = FONT.body) { return this.add.text(x, y, s, { fontFamily: font, fontSize: `${size * view.text}px`, fontStyle: 'bold', color, align: 'center' }).setOrigin(0.5); }
  private board(x: number, y: number, w: number, h: number, r: number): Phaser.GameObjects.Graphics { const g = this.add.graphics(); g.fillStyle(C.plum, 0.35).fillRoundedRect(x, y + 8, w, h, r).fillStyle(C.cream, 1).fillRoundedRect(x, y, w, h, r).lineStyle(5, C.plum, 1).strokeRoundedRect(x, y, w, h, r); markFrame(g, x, y, w, h, 6); return g; }

  preload(): void { this.ready = false; for (const t of [...tileKeys(TILES), ...tileKeys(GRASS)]) if (!this.textures.exists(t.key)) this.load.image(t.key, t.url); queueKeys(this, ISLE_KEYS); queueIsleArt(this); queueAdvArt(this); queueLandArt(this, [...new Set(Object.values(SCENERY).flatMap(l => l.things.map(t => t[0]))), ...LANDS.map(l => `egg_${l.id}`)]); }
  create(): void {
    this.clouds = []; this.marks = []; this.card = undefined; this.leaving = false; this.moved = 0; this.pinch = 0; this.slide = { x: 0, y: 0 }; this.saveNo = game.saveNo; const calm = loadSettings().reduceMotion;
    if (this.scene.isActive('Snow')) this.scene.sleep('Snow');   // it never snows on the islands
    this.land = this.add.layer(); this.ui = this.add.layer(); this.paint(calm);
    const cam = this.cameras.main; cam.setBounds(0, 0, W, H).setBackgroundColor('#58c4cf'); this.front = this.cameras.add(0, 0, this.scale.width, this.scale.height); this.front.ignore(this.land); cam.ignore(this.ui);
    this.title = this.add.container(0, 0, [this.board(-190, -36, 380, 72, 36), fitText(this.txt(0, 0, 'Adventure map', 34, CSS.hollow, FONT.display), { w: 330, h: 52 })]);
    this.back = makeButton(this, 0, 0, 132, 62, 'Home', () => { this.tap(); void this.leave(); }, false, 24);
    this.zoomers = ([['+', 1.25], ['–', 0.8]] as const).map(([l, k]) => makeButton(this, 0, 0, 72, 66, l, () => { this.tap(); this.setZoom(this.zoom * k); }, false, 36));
    this.ui.add([this.title, this.back, ...this.zoomers]);
    this.input.addPointer(1); this.input.on('pointerdown', () => { this.moved = 0; this.pinch = 0; }); this.input.on('pointermove', this.drag, this); this.input.on('pointerup', this.up, this); this.input.on('wheel', (_p: unknown, _o: unknown, _x: number, dy: number) => this.setZoom(this.zoom * (dy > 0 ? 0.88 : 1.14)));
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this); this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { this.ready = false; this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this); });
    this.zoom = 0; this.layout(); this.setZoom(Math.min(this.scale.width / 1110, this.scale.height / 1350)); cam.centerOn(ISLE.x, ISLE.y - 20); this.ready = true; this.audit(); void CloudScene.of(this).reveal().then(() => { if (this.sys.isActive()) this.tip(); });
  }
  private audit(): void { if (import.meta.env.DEV) this.time.delayedCall(350, () => { const hits = auditOverlaps(this); const mine = hits.filter(h => h.b !== 'screen edge'); if (mine.length) console.warn('[ui-overlap] adventure map:', mine.map(h => `${h.a} × ${h.b}`).join(' | ')); }); }

  // ---------------------------------------------------------------- the painted map
  /** An island: sand with a foam edge and grass in the middle, painted once. */
  private island(key: string, w: number, h: number, seed: number, shore = `mh_tile_${TILES}_base`, grass = `mh_tile_${GRASS}_base`): string {
    if (this.textures.exists(key)) return key;
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d')!, pat = (k: string) => c.createPattern(this.textures.get(k).getSourceImage() as HTMLImageElement, 'repeat')!;
    const ring = (k: number, dy = 0) => { c.beginPath(); for (let i = 0; i <= 90; i++) { const a = i / 90 * Math.PI * 2, r = k * (1 + 0.07 * Math.sin(a * 3 + seed) + 0.045 * Math.sin(a * 5 + seed * 2) + 0.02 * Math.sin(a * 9)); const x = w / 2 + Math.cos(a) * w * 0.42 * r, y = h / 2 + dy + Math.sin(a) * h * 0.4 * r; if (i) c.lineTo(x, y); else c.moveTo(x, y); } c.closePath(); };
    for (const [k, f] of [[1.12, 'rgba(147,220,220,.75)'], [1.07, '#c8f2ec'], [1.035, '#fffdf4']] as const) { ring(k); c.fillStyle = f; c.fill(); }
    ring(1); c.fillStyle = pat(shore); c.fill(); ring(1); c.strokeStyle = 'rgba(176,138,88,.4)'; c.lineWidth = 7; c.stroke(); ring(0.7, -h * 0.03); c.save(); c.shadowColor = 'rgba(90,120,60,.5)'; c.shadowBlur = 16; c.fillStyle = pat(grass); c.fill(); c.restore();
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
    // the five other lands: open ones in the sun, the rest asleep under half see-through clouds
    crispLandArt(this, LANDS.map(l => `egg_${l.id}`));
    for (const [i, l] of LANDS.entries()) if (l.id !== 'isle') {
      const look = SCENERY[l.id], tile = `mh_tile_${TILES}_base`, awake = landOpen(game.state, l.id), at = l.map;
      L.add(this.add.image(at.x, at.y, this.island(`mh_map_${l.id}`, 940, 740, i * 1.7 + 1, tinted(this, tile, look.shore), tinted(this, tile, look.grass))).setTint(awake ? 0xffffff : 0xcdb4ee));
      for (const [k, dx, dy, sc, f] of [...look.things].sort((p, q) => p[2] - q[2])) { const im = put(landKey(k), at.x + dx, at.y + dy, 1, !!f); im.setScale((im.width >= 200 ? 0.72 : 0.9) * sc); if (!awake) im.setTint(0xcdb4ee); }
    }
    // purple clouds over everything that is not open yet
    for (let k = 0; k < CLOUD_SHAPES; k++) paintCloud(this.textures, `cloud_purple_${k}`, k, PURPLE);
    let row = 0; for (let cy = -40; cy < H + 160; cy += 150, row++) for (let cx = -80 + (row % 2) * 130; cx < W + 240; cx += 262) {
      const px = cx + rnd.between(-26, 26), py = cy + rnd.between(-18, 18), near = LANDS.filter(l => landOpen(game.state, l.id)).map(l => l.id === 'isle' ? Math.hypot((px - ISLE.x) / 760, (py - ISLE.y + 20) / 640) : Math.hypot((px - l.map.x) / 640, (py - l.map.y) / 520)), d = Math.min(...near); if (d < 1) continue;
      const f = Math.min(...LANDS.filter(l => !landOpen(game.state, l.id)).map(l => Math.hypot((px - l.map.x) / 350, (py - l.map.y + 40) / 230))), im = this.add.image(px, py, `cloud_purple_${rnd.between(0, CLOUD_SHAPES - 1)}`).setFlipX(rnd.frac() < 0.5).setScale(rnd.realInRange(1, 1.16)).setAlpha(f < 1 ? 0.5 : d < 1.12 ? 0.94 : 1); L.add(im); this.clouds.push({ im, x: px, o: rnd.realInRange(0, 6) });
    }
    const sign = (at: { x: number; y: number }, name: string, line: string, tone: string) => { const a = this.txt(at.x, at.y, name, 46 / view.text, tone, FONT.display).setStroke('#fff6e4', 12), b = this.txt(at.x, at.y + 46, line, 28 / view.text, CSS.plum).setStroke('#fff6e4', 9); L.add([a, b]); };
    for (const l of LANDS) {
      const awake = landOpen(game.state, l.id); sign({ x: l.map.x, y: l.map.y + (l.id === 'isle' ? 366 : awake ? 340 : 10) }, l.name, awake ? 'Tap to visit' : `Opens at ${l.hearts} Hearts`, awake ? CSS.hollow : '#6b4aa8');
      if (awake && this.calls(l.id)) { const m = this.add.image(l.map.x, l.map.y - 330, advKey('bang')).setDisplaySize(64, 92); L.add(m); this.marks.push(m); if (!calm) this.tweens.add({ targets: m, y: m.y - 16, duration: 620, yoyo: true, repeat: -1, ease: 'Sine.InOut' }); }
    }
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
    const at = this.cameras.main.getWorldPoint(p.x, p.y); for (const l of LANDS) if (Math.hypot((at.x - l.map.x) / 510, (at.y - l.map.y) / 430) < 1) { this.tap(); if (landOpen(game.state, l.id)) this.open(l.id); else this.toast(`${l.name} opens at ${l.hearts} Hearts. You have ${game.state.isle.hearts}.`); return; }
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
  /** The places of a land the player may enter. The Beach is the first one of Paradise Island. */
  private placesOf(id: LandId): { id: string; name: string; area: Area | null; open: boolean; hearts: number; calls: boolean }[] {
    const s = game.state, beach = { id: 'beach', name: PLACES[0].name, area: null, open: true, hearts: 0, calls: !storyDone(s) || !!askWaiting(s) || askReady(s) };
    return [...(id === 'isle' ? [beach] : []), ...areasOf(id).map(a => ({ id: a.id, name: a.name, area: a, open: areaOpen(s, a), hearts: a.hearts ?? landDef(id).hearts, calls: landCalls(s, a) }))];
  }
  /** Is there something new to do in this land? */
  private calls(id: LandId): boolean { return this.placesOf(id).some(p => p.open && p.calls); }
  private go = 0;
  private open(id: LandId): void {
    const s = game.state, crew = leaders(s, game.biome).filter(m => petReady(this, speciesFor(m.biome, m.tier, m.index).art)); if (!crew.length) { this.toast('Hatch a Mochi here first.'); return; }
    const land = landDef(id), places = this.placesOf(id), many = places.length > 1, rows = 3, h = 610 + rows * 36 + (many ? 78 : 0), top = -h / 2, dim = this.add.rectangle(0, 0, 10, 10, C.plumDeep, 0.5).setOrigin(0).setInteractive(), p = this.add.container(0, 0, [this.board(-CARD.w / 2, top, CARD.w, h, 40)]).setData('h', h), next = nextLand(s), nearer = places.find(x => !x.open);
    p.add([fitText(this.txt(0, top + 54, land.name, 42, CSS.hollow, FONT.display), { w: 440, h: 60 }), makeButton(this, 262, top + 50, 60, 56, '✕', () => { this.tap(); this.shut(); }, false, 26), this.add.image(-250, top + 122, heartKey(this)).setScale(4.4)]);
    const coming = nearer ? `${nearer.name} at ${nearer.hearts}` : next ? `${next.name} at ${next.hearts}` : ''; p.add(fitText(this.txt(-222, top + 122, coming ? `${s.isle.hearts} Hearts  ·  ${coming}` : `${s.isle.hearts} Hearts`, 24).setOrigin(0, 0.5), { w: 480, h: 36 }));
    // which place: ‹ Beach ›. A place that still sleeps can be looked at, not visited
    const y1 = top + 160, info = this.add.container(0, 0); let visit: Button; p.add(info); this.go = Math.max(0, places.findIndex(x => x.open && x.calls)); let place: Phaser.GameObjects.Text | undefined, count: Phaser.GameObjects.Text | undefined;
    const said = () => {
      const a = places[this.go], y2 = y1 + (many ? 78 : 0), lines = !a.open ? [{ text: `Sleeps until you have ${a.hearts} Hearts`, done: false }, { text: 'Help in the open places to earn Hearts', done: false }] : a.area ? landLines(s, a.area) : isleLines(s), eggs = eggGoals(s, id), got = eggs.filter(g => g.have >= g.of).length; info.removeAll(true);
      [...lines.slice(0, rows - 1), { text: `${land.egg}s found: ${got} of ${eggs.length}`, done: got >= eggs.length }].forEach((l, i) => { const y = y2 + 14 + i * 36, g = this.add.graphics().fillStyle(l.done ? C.leaf : C.honey, 1).fillCircle(-250, y, 9).lineStyle(3, C.plum, 1).strokeCircle(-250, y, 9); info.add([g, fitText(this.txt(-222, y, l.text, 23, l.done ? '#4d7a45' : CSS.plum).setOrigin(0, 0.5), { w: 480, h: 32 })]); });
      if (place) { setFitted(place, a.name, { w: 330, h: 40 }); setFitted(count!, `${this.go + 1} of ${places.length}${a.open && a.calls ? '  ·  something new' : ''}`, { w: 330, h: 26 }); } visit?.setEnabled(a.open);
    };
    if (many) { place = this.txt(0, y1 + 22, '', 29, CSS.hollow, FONT.display); count = this.txt(0, y1 + 50, '', 18, CSS.shadow); const step = (d: number) => { this.tap(); this.go = (this.go + d + places.length) % places.length; said(); }; p.add([place, count, makeButton(this, -222, y1 + 30, 74, 62, '‹', () => step(-1), false, 36), makeButton(this, 222, y1 + 30, 74, 62, '›', () => step(1), false, 36)]); }
    const y0 = y1 + (many ? 78 : 0) + rows * 36, name = this.txt(0, y0 + 214, '', 27); let pic: Phaser.GameObjects.Sprite | undefined; this.pick = Math.max(0, crew.findIndex(m => m.uid === s.isle.lead));
    const show = () => { const c = crew[this.pick], art = speciesFor(c.biome, c.tier, c.index).art; pic?.destroy(); pic = this.add.sprite(0, y0 + 184, portraitKey(art)).setOrigin(0.5, petOriginY(art)).setScale(petFitScale(art, 126, 2.2)); p.add(pic); setFitted(name, c.name, { w: 340, h: 38 }); };
    const turn = (d: number) => { this.tap(); this.pick = (this.pick + d + crew.length) % crew.length; show(); };
    p.add([fitText(this.txt(0, y0 + 26, 'Who goes along?', 26, CSS.shadow), { w: 420, h: 38 }), name]); if (crew.length > 1) p.add([makeButton(this, -222, y0 + 120, 74, 84, '‹', () => turn(-1), false, 40), makeButton(this, 222, y0 + 120, 74, 84, '›', () => turn(1), false, 40)]); show();
    visit = makeButton(this, 0, h / 2 - 130, 340, 90, 'Visit', () => { this.tap(); void this.visit(crew[this.pick].uid, places[this.go].area); }, true, 36); p.add(visit); p.add(fitText(this.txt(0, h / 2 - 50, 'Everything you do here stays.', 20, CSS.shadow), { w: 520, h: 34 })); said();
    this.card = this.add.container(0, 0, [dim, p]); this.ui.add(this.card); this.layout(); this.audit();
  }
  private shut(): void { this.card?.destroy(); this.card = undefined; }
  /** The first time on this map: what it is (data/tips.ts). */
  private tip(): void {
    const s = game.state; if (this.card || this.leaving || !tipDue(s, 'advmap')) return;
    markTip(s, 'advmap'); game.save(); const dim = this.add.rectangle(0, 0, 10, 10, C.plumDeep, 0.5).setOrigin(0).setInteractive(), p = this.add.container(0, 0, [this.board(-TIP_W / 2, -TIP_H / 2, TIP_W, TIP_H, 40)]).setData('h', TIP_H);
    fillTip(this, p, 'advmap', { txt: (x, y, t, size, color, font) => this.txt(x, y, t, size, color, font), tap: () => this.tap(), done: () => this.shut(), skipAll: () => { stopTips(s); game.save(); this.shut(); } });
    this.card = this.add.container(0, 0, [dim, p]); this.ui.add(this.card); this.layout(); this.audit();
  }
  handleBack(): boolean { if (this.card) this.shut(); else void this.leave(); return true; }
  private async visit(uid: string, area: Area | null): Promise<void> {
    if (this.leaving) return; this.leaving = true; game.state.isle.lead = uid; game.save(); await CloudScene.of(this).cover(area ? area.name : 'Paradise Island'); if (area) this.scene.launch('Land', { area: area.id }); else this.scene.launch('Isle'); this.scene.stop();
  }
  private async leave(): Promise<void> { if (this.leaving) return; this.leaving = true; await CloudScene.of(this).cover(biomeDef(game.biome).name); goHome(this); }
}
