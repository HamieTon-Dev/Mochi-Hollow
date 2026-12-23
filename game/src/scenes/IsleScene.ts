// Paradise Island on screen: the Beach, the Mochi the player steers, Captain Coco and the neighbors.
// It shows and asks; what counts is noted in the save by game/isle.ts, and the beach is drawn from that save, so every change stays.
import { tr } from '../core/i18n.ts';
import Phaser from 'phaser';
import { queueKeys } from '../core/assets.ts';
import { petFitScale, PixelMochi, preparePixelArt, queuePixelPets } from '../core/pixelMochi.ts';
import { loadSettings } from '../core/settings.ts';
import { sfx } from '../core/sfx.ts';
import { biomeDef } from '../data/biomes.ts';
import { BEACH, ISLE_ART, isleKey, shoreY, type Spot } from '../data/isle.ts';
import { areaDef, artOf, BEACH_AREA, landKey, sidesOf } from '../data/lands.ts';
import { ISLE_KEYS } from '../data/shipped.ts';
import { speciesFor } from '../data/roster.ts';
import { leaders } from '../game/adventures.ts';
import { beachNav } from '../game/beach.ts';
import { hourAt } from '../game/daytime.ts';
import { againNow, againOpen, againReady, againStep, askReady, askWaiting, canFish, did, finds, isleOpen, mendPier, pickUp, stepOf } from '../game/isle.ts';
import * as L from '../game/lands.ts';
import { game } from '../game/service.ts';
import { blobTexture, dropOtherGround, tileKeys } from '../world/mapgen.ts';
import type { NavGrid, Pt } from '../world/nav.ts';
import { SkyView, type Lamp } from '../world/sky.ts';
import { advKey, crispAdvArt, queueAdvArt } from '../world/visitors.ts';
import { CLOUD_SHAPES, paintCloud } from '../core/cloudArt.ts';
import { FONT } from '../ui/theme.ts';
import { CloudScene } from './CloudScene.ts';
import type { IsleHud } from './IsleHud.ts';

export const ISLE_DIR = 'assets/mochi_hollow/world/isle/', PURPLE = { hi: '#e6d4fa', mid: '#c3a4ea', low: '#8f6fc4' };
const SPEED = 235, TOP = 1.6e6, TILES = 'tide_lagoon', FOOT = 232 / 256, FOLK = ['boilercrab', 'cherry_pufflet', 'capybay', 'beaniewhale'];
export type Act = 'talk' | 'mend' | 'fish' | 'sign' | null;
type Img = Phaser.GameObjects.Image;
/** side, again: it lies there for one of the three others (their place among them), or for what is done again for one of them. */
type Thing = { i: number; at: Spot; obj: Img; extra: Img[]; held: number; log?: boolean; side?: number; again?: boolean };
const B = BEACH_AREA;
export const queueIsleArt = (s: Phaser.Scene): void => { for (const id of ISLE_ART) if (!s.textures.exists(isleKey(id))) s.load.image(isleKey(id), `${ISLE_DIR}${id}.png`); };
export const crispIsleArt = (s: Phaser.Scene): void => { for (const id of ISLE_ART) if (id === 'coco' || id.startsWith('fish_')) s.textures.get(isleKey(id)).setFilter(Phaser.Textures.FilterMode.NEAREST); };

export class IsleScene extends Phaser.Scene {
  ready = false; act: Act = null; leadId = ''; /** Whom 'talk' means: one of the three others, or -1 for Captain Coco. */ who = -1; private bangs: Img[] = [];
  private nav!: NavGrid; private lead!: PixelMochi; private folk: { m: PixelMochi; home: Spot; next: number }[] = []; private things: Thing[] = []; private what = '';
  private coco!: Img; private bang!: Img; private pier!: Img; private sky!: SkyView; private lamps: Lamp[] = []; private boats: Img[] = []; private foam: Img[] = []; private waves: { im: Img; o: number }[] = [];
  private ring!: Phaser.GameObjects.Graphics; private arrow!: Phaser.GameObjects.Graphics;
  private reduce = false; private lastTick = 0; private lastPos = 0; private saveNo = 0; private leaving = false; private harbor = false;
  constructor() { super('Isle'); }
  private get hud(): IsleHud { return this.scene.get('IsleHud') as IsleHud; }
  private get s() { return game.state; }

  preload(): void {
    this.ready = false; this.reduce = loadSettings().reduceMotion; this.saveNo = game.saveNo; const s = this.s;
    // the chosen Mochi, or the best one at home when it is gone
    if (!s.isle.lead || !s.mochi[s.isle.lead]) s.isle.lead = (leaders(s, game.biome)[0] ?? Object.values(s.mochi)[0])?.uid ?? null;
    this.leadId = s.isle.lead ?? '';
    for (const t of tileKeys(TILES)) if (!this.textures.exists(t.key)) this.load.image(t.key, t.url);
    queueKeys(this, ISLE_KEYS); queueAdvArt(this); queueIsleArt(this); for (const id of artOf(B)) if (!this.textures.exists(landKey(id))) this.load.image(landKey(id), `assets/mochi_hollow/world/lands/${id}.png`); if (!this.textures.exists(landKey('egg_isle'))) this.load.image(landKey('egg_isle'), 'assets/mochi_hollow/world/lands/egg_isle.png'); queuePixelPets(this, this.cast());
  }
  leadArt(): string { const m = this.s.mochi[this.leadId]; return m ? speciesFor(m.biome, m.tier, m.index).art : FOLK[0]; }
  private cast(): string[] { return [...new Set([this.leadArt(), ...FOLK])]; }

  create(): void {
    const { w: W, h: H } = BEACH, rnd = new Phaser.Math.RandomDataGenerator(['paradise']), t = (k: string) => `mh_tile_${TILES}_${k}`;
    this.folk = []; this.things = []; this.bangs = []; this.who = -1; this.what = ''; this.lamps = []; this.boats = []; this.foam = []; this.waves = []; this.act = null; this.leaving = false; this.lastTick = this.lastPos = 0; this.harbor = false;
    if (this.scene.isActive('Snow')) this.scene.sleep('Snow');   // it never snows on the islands
    preparePixelArt(this, this.cast()); crispAdvArt(this); crispIsleArt(this); for (const id of artOf(B)) if (this.textures.exists(landKey(id))) this.textures.get(landKey(id)).setFilter(Phaser.Textures.FilterMode.NEAREST); this.sky = new SkyView(this, { w: W, h: H }, this.reduce);
    this.add.tileSprite(0, 0, W, H, t('base')).setOrigin(0).setDepth(-1e6);
    const blob = (k: string, n: number, s: number) => Array.from({ length: n }, (_, i) => blobTexture(this, `mh_blob_${TILES}_${k}_${i}`, t(k), s + i)), light = blob('light', 3, 0), path = blob('path', 3, 20);
    const stamp = (k: string, x: number, y: number, s: number, d: number, a: number) => this.add.image(x, y, k).setScale(s).setDepth(d).setAlpha(a).setAngle(rnd.between(0, 359));
    for (let i = 0; i < 20; i++) stamp(rnd.pick(light), rnd.between(0, W), rnd.between(900, H), rnd.realInRange(1.1, 2.4), -9e5, 0.75);
    // trodden sand: pier, Captain Coco, hut, and down to the signpost
    const walk = (pts: Pt[]) => { for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 48); for (let k = 0; k <= n; k++) stamp(rnd.pick(path), a.x + (b.x - a.x) * k / n + rnd.between(-10, 10), a.y + (b.y - a.y) * k / n + rnd.between(-8, 8), rnd.realInRange(0.6, 0.72), -8e5, 0.42); } };
    walk([{ x: 1180, y: 1060 }, { x: 1200, y: 1300 }, { x: 1180, y: 1600 }, BEACH.sign]); walk([{ x: 1200, y: 1260 }, { x: BEACH.coco.x, y: 1180 }, { x: BEACH.hut.x, y: BEACH.hut.y + 60 }]);
    this.sea();

    const prop = (key: string, x: number, y: number, s: number, flip = false, oy = FOOT) => this.add.image(x, y, key).setOrigin(0.5, oy).setScale(s).setFlipX(flip).setDepth(y);
    BEACH.palms.forEach((p, i) => prop('mh_prop_coastal_palm', p.x, p.y, p.s, i % 2 === 1));
    prop(isleKey('hut'), BEACH.hut.x, BEACH.hut.y, 1.55, false, 0.92); this.lamps.push({ x: BEACH.hut.x, y: BEACH.hut.y - 90, r: 280, color: 0xffc070 });
    for (const [k, x, y, s] of [['mh_prop_coral_shell_cluster', 420, 1420, 0.5], ['mh_prop_pebble_cluster', 1010, 1130, 0.5], ['mh_b2_prop_mint_succulents', 1700, 1330, 0.5], ['mh_b2_prop_mint_succulents', 520, 1370, 0.5], ['mh_prop_coral_shell_cluster', 1760, 1760, 0.45], ['mh_prop_pebble_cluster', 2060, 1260, 0.55], ['mh_b2_prop_mint_succulents', 1040, 2030, 0.45], ['mh_prop_pebble_cluster', 170, 1400, 0.5], ['mh_prop_coral_shell_cluster', 2260, 1980, 0.5]] as const) prop(k, x, y, s);
    prop('mh_prop_blank_signpost', BEACH.sign.x, BEACH.sign.y, 0.72);
    // the way on is still under purple clouds
    for (let k = 0; k < CLOUD_SHAPES; k++) paintCloud(this.textures, `cloud_purple_${k}`, k, PURPLE);
    for (let i = 0; i < 8; i++) { const c = this.add.image(i * 345, H + 66 + (i % 2) * 22, `cloud_purple_${i % CLOUD_SHAPES}`).setDepth(H + 100).setFlipX(i % 3 === 0); if (!this.reduce) this.tweens.add({ targets: c, x: c.x + 24, duration: 3600 + i * 300, yoyo: true, repeat: -1, ease: 'Sine.InOut' }); }

    this.pier = this.add.image(BEACH.pier.x + 14, BEACH.pier.y + 24, isleKey('pier')).setOrigin(0.5, 337 / 360).setScale(BEACH.pier.scale).setDepth(-7e5);
    this.nav = beachNav(did(this.s, 'mend')); this.dress(false);

    // people
    const at = this.s.isle.pos ? this.nav.nearestOpen({ x: this.s.isle.pos[0], y: this.s.isle.pos[1] }) : { ...BEACH.start }, mochi = (p: Pt, id: string, h: number, max: number) => new PixelMochi(this, p.x, p.y, id, petFitScale(id, h, max), !this.reduce);
    this.lead = mochi(at, this.leadArt(), 96, 0.9); BEACH.folk.forEach((p, i) => this.folk.push({ m: mochi(p, FOLK[i], 80, 0.76), home: { ...p }, next: 2500 + i * 1700 }));
    const c = BEACH.coco; this.add.ellipse(c.x, c.y - 3, 116, 28, 0x3e3242, 0.22).setDepth(c.y - 1);
    this.coco = this.add.image(c.x, c.y, isleKey('coco')).setOrigin(0.5, 115 / 128).setScale(1.5).setDepth(c.y); if (!this.reduce) this.tweens.add({ targets: this.coco, scaleY: 1.44, scaleX: 1.53, duration: 950, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    this.add.text(c.x, c.y + 24, 'Captain Coco', { fontFamily: FONT.body, fontSize: '26px', fontStyle: 'bold', color: '#4a3350', stroke: '#fff6e4', strokeThickness: 7 }).setOrigin(0.5).setDepth(TOP - 20);
    this.bang = this.add.image(c.x, c.y - 196, advKey('bang')).setScale(1.5).setDepth(TOP - 10); if (!this.reduce) this.tweens.add({ targets: this.bang, y: c.y - 212, duration: 560, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    // the three others who live here: each a little story and a game of their own
    sidesOf(B).forEach((x, i) => {
      const p = x.person.at; this.add.ellipse(p.x, p.y - 3, 116, 28, 0x3e3242, 0.22).setDepth(p.y - 1);
      const im = this.add.image(p.x, p.y, landKey(x.person.id)).setOrigin(0.5, 0.92).setScale(1.42).setDepth(p.y); if (!this.reduce) this.tweens.add({ targets: im, scaleY: 1.36, scaleX: 1.45, duration: 900 + i * 90, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      this.add.text(p.x, p.y + 24, x.person.name, { fontFamily: FONT.body, fontSize: '26px', fontStyle: 'bold', color: '#4a3350', stroke: '#fff6e4', strokeThickness: 7 }).setOrigin(0.5).setDepth(TOP - 20);
      const b = this.add.image(p.x, p.y - 184, advKey('bang')).setScale(1.5).setDepth(TOP - 10).setVisible(false); if (!this.reduce) this.tweens.add({ targets: b, y: b.y - 16, duration: 560, yoyo: true, repeat: -1, ease: 'Sine.InOut' }); this.bangs.push(b);
    });

    this.ring = this.add.graphics().setDepth(TOP); this.arrow = this.add.graphics().setDepth(TOP);
    this.arrow.fillStyle(0x4a3350, 1).fillTriangle(-19, -22, -19, 22, 25, 0).fillStyle(0xffd65a, 1).fillTriangle(-13, -13, -13, 13, 14, 0).setVisible(false);
    this.lay(); this.sky.setHour(hourAt(this.s.clock.simNow));
    const cam = this.cameras.main; cam.setBounds(0, 0, W, H).setBackgroundColor('#58c4cf'); this.zoom(); cam.startFollow(this.lead, false, 0.12, 0.12, 0, 40); cam.centerOn(at.x, at.y);
    this.scale.on(Phaser.Scale.Events.RESIZE, this.zoom, this); this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { this.ready = false; this.scale.off(Phaser.Scale.Events.RESIZE, this.zoom, this); });
    this.scene.launch('IsleHud'); this.ready = true; void CloudScene.of(this).reveal();
  }
  private zoom(): void { const cam = this.cameras.main; cam.setZoom(Phaser.Math.Clamp(Math.min(cam.width, cam.height) / 800, Math.max(cam.width / BEACH.w, cam.height / BEACH.h, 0.8), 1.4)); }

  // ---------------------------------------------------------------- the sea
  private sea(): void {
    const { w: W } = BEACH, TOPY = 760, SH = 260, src = this.textures.get(`mh_tile_${TILES}_accent`).getSourceImage() as HTMLImageElement, half = W / 2;
    this.add.tileSprite(0, 0, W, TOPY, `mh_tile_${TILES}_accent`).setOrigin(0).setDepth(-8.6e5);
    // the water's edge in two pictures: wet sand, foam, shallow and deep water; and a line of foam that comes and goes
    for (let n = 0; n < 2; n++) {
      const key = `mh_isle_shore_${n}`, wash = `mh_isle_foam_${n}`, line = (c: CanvasRenderingContext2D, d: number, close: boolean) => { c.beginPath(); if (close) c.moveTo(-10, -10); for (let x = -10; x <= half + 10; x += 10) { const y = shoreY(x + n * half) - TOPY + d; if (x === -10 && !close) c.moveTo(x, y); else c.lineTo(x, y); } if (close) { c.lineTo(half + 10, -10); c.closePath(); } };
      if (!this.textures.exists(key)) {
        const cv = document.createElement('canvas'); cv.width = half; cv.height = SH; const c = cv.getContext('2d')!, layers: [number, string | CanvasPattern][] = [[52, 'rgba(176,138,88,.28)'], [36, 'rgba(176,138,88,.32)'], [16, '#fffdf4'], [4, '#c8f2ec'], [-22, '#93dcdc']];
        for (const [d, f] of layers) { line(c, d, true); c.fillStyle = f; c.fill(); }
        c.save(); line(c, -46, true); c.clip(); const p = c.createPattern(src, 'repeat')!; p.setTransform(new DOMMatrix().translate(-(n * half) % src.width, -TOPY % src.height)); c.fillStyle = p; c.fillRect(0, 0, half, SH); c.restore(); this.textures.addCanvas(key, cv);
        const fv = document.createElement('canvas'); fv.width = half; fv.height = SH; const f = fv.getContext('2d')!; f.lineCap = 'round'; line(f, 0, false); f.strokeStyle = 'rgba(255,255,255,.55)'; f.lineWidth = 22; f.stroke(); line(f, 6, false); f.strokeStyle = '#ffffff'; f.lineWidth = 7; f.stroke(); this.textures.addCanvas(wash, fv);
      }
      this.add.image(n * half, TOPY, key).setOrigin(0).setDepth(-8.5e5); const im = this.add.image(n * half, TOPY, wash).setOrigin(0).setDepth(-8.4e5).setAlpha(0.8); this.foam.push(im);
    }
    const wave = 'mh_isle_wave'; if (!this.textures.exists(wave)) { const g = this.make.graphics({}, false); g.lineStyle(6, 0xffffff, 1).beginPath(); g.arc(40, 60, 48, -Math.PI * 0.8, -Math.PI * 0.2).strokePath(); g.generateTexture(wave, 80, 40); g.destroy(); }
    const rnd = new Phaser.Math.RandomDataGenerator(['waves']); for (let i = 0; i < 46; i++) { const x = rnd.between(0, W), y = rnd.between(20, 780); this.waves.push({ im: this.add.image(x, y, wave).setScale(rnd.realInRange(0.6, 1.1)).setAlpha(0.4).setDepth(-8.3e5), o: rnd.realInRange(0, 6) }); }
  }
  /** Shows what has been mended so far: the pier, and later the harbor with its boats and lanterns. */
  private dress(fresh: boolean): void {
    const whole = did(this.s, 'mend'); this.pier.setTexture(isleKey(whole ? 'pier' : 'pier_broken'));
    if (!this.lamps.some(l => l.y === 868)) this.lamps.push({ x: 1048, y: 868, r: 170 });
    if (did(this.s, 'cargo') && !stepOf(this.s) && !this.harbor) {
      this.harbor = true; const glow = (x: number, y: number) => { const im = this.add.image(x, y, 'mh_b2_prop_firefly_lantern').setOrigin(0.5, FOOT).setScale(0.42).setDepth(y); this.lamps.push({ x, y: y - 50, r: 210 }); if (fresh && !this.reduce) this.tweens.add({ targets: im, scale: { from: 0, to: 0.42 }, delay: x % 7 * 90, duration: 380, ease: 'Back.Out' }); };
      for (const [x, y] of [[960, 1090], [1360, 1040], [700, 1080], [1640, 1100], [960, 1420], [1400, 1560], [960, 1760], [1400, 1880]]) glow(x, y);
      for (const [x, y, f] of [[820, 640, 0], [1560, 560, 1], [420, 420, 0], [2020, 330, 1]] as const) { const b = this.boat(x, y, 1.45, !!f); if (fresh && !this.reduce) this.tweens.add({ targets: b, x: { from: f ? 2560 : -160, to: x }, duration: 3800, ease: 'Sine.Out' }); }
    } else if (!this.harbor && !this.boats.length) this.boat(2060, 300, 1.1, true);   // one waits far out until it can land
    this.sky.setLamps(this.lamps);
  }
  private boat(x: number, y: number, s: number, flip: boolean): Img { const b = this.add.image(x, y, isleKey('boat')).setOrigin(0.5, 0.9).setScale(s).setFlipX(flip).setDepth(-6e5 + y); this.boats.push(b); return b; }

  // ---------------------------------------------------------------- things to find
  /** Lays out what the story, or the favor of the day, asks for now. */
  private lay(): void {
    const s = this.s, f = finds(s), R = againNow(s), others = L.sideFinds(s, B), re = L.againFinds(s, B), R2 = L.againOf(s, B);
    const sig = `${f ? `${f.what}${s.isle.step}${s.isle.ask?.day ?? ''}${R ? `r${R.k}.${R.step}` : ''}` : ''}|${others.map(x => `${x.side}.${L.sideState(s, B, x.side).step}`).join()}|${R2 ? `${R2.who}.${R2.k}.${R2.step}` : ''}`; if (sig === this.what) return;
    this.what = sig; for (const t of this.things) this.wipe(t); this.things = [];
    // what the three others ask for: it is walked up to, like shells
    for (const x of [...others, ...(re ? [{ ...re, side: undefined, again: true }] : [])]) x.at.forEach((p, i) => {
      if (x.got & (1 << i)) return; const im = this.add.image(p.x, p.y, landKey(x.item)).setOrigin(0.5, 0.9).setDepth(p.y); im.setScale(74 / im.height); if (!this.reduce) this.tweens.add({ targets: im, y: p.y - 10, duration: 640 + i * 40, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      this.things.push({ i, at: p, obj: im, extra: [this.add.image(p.x, p.y - 26, 'mh_soft_glow').setTint(0xfff2b0).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.6).setDisplaySize(150, 150).setDepth(p.y - 1)], held: 0, side: x.side, again: 'again' in x });
    });
    if (f) f.at.forEach((p, i) => {
      if (f.got & (1 << i)) return;
      const log = f.what === 'logs', key = f.what === 'planks' ? advKey('planks') : log ? 'mh_prop_mossy_log' : f.what === 'cargo' ? 'mh_b2_prop_supply_crate' : 'mh_prop_coral_shell_cluster', extra: Img[] = [];
      extra.push(this.add.image(p.x, p.y - 24, 'mh_soft_glow').setTint(0xfff2b0).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.6).setDisplaySize(150, 150).setDepth(p.y - 1));
      const im = this.add.image(p.x, p.y, key).setOrigin(0.5, 0.86).setDepth(p.y); im.setScale((f.what === 'planks' ? 88 : log ? 170 : f.what === 'cargo' ? 124 : 78) / im.width); if (log) im.setTint(0xf0dcc0);
      if (!log && !this.reduce) this.tweens.add({ targets: im, y: p.y - 9, duration: 640 + i * 40, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      if (log) { const b = this.add.image(p.x, p.y - 118, advKey('bang')).setScale(1.1).setDepth(TOP - 10); if (!this.reduce) this.tweens.add({ targets: b, y: b.y - 10, duration: 560, yoyo: true, repeat: -1, ease: 'Sine.InOut' }); extra.push(b); }
      this.things.push({ i, at: p, obj: im, extra, held: 0, log });
    });
  }
  private wipe(t: Thing): void { for (const o of [t.obj, ...t.extra]) { this.tweens.killTweensOf(o); o.destroy(); } }
  private found(t: Thing): void {
    const log = !!t.log, theirs = t.again || t.side !== undefined; if (theirs ? !(t.again ? L.againPick(this.s, B, t.i) : L.sidePick(this.s, B, t.side!, t.i)) : !pickUp(this.s, t.i)) return;
    this.things = this.things.filter(x => x !== t); t.extra.forEach(o => { this.tweens.killTweensOf(o); o.destroy(); }); this.tweens.killTweensOf(t.obj); const o = t.obj; this.pop('mh_fx_sparkle', o.x, o.y - 30);
    // driftwood rolls back into the sea, everything else hops to the Mochi
    if (log) this.tweens.add({ targets: o, y: shoreY(o.x) - 90, angle: 200, alpha: 0, duration: 800, ease: 'Sine.In', onComplete: () => o.destroy() }); else this.tweens.add({ targets: o, x: this.lead.x, y: this.lead.y - 90, scale: 0, duration: 260, ease: 'Quad.In', onComplete: () => o.destroy() });
    sfx(this, log ? 'mh_k_plop' : 'mh_k_gather', 0.6); this.lead.cheer(); this.keep(); this.changed();
  }
  private pop(key: string, x: number, y: number): void {
    if (!this.textures.exists(key)) return;
    const s = this.add.sprite(x, y, key, 0).setDepth(TOP); if (this.anims.exists(`a_${key}`)) s.play(`a_${key}`); this.tweens.add({ targets: s, y: y - 44, alpha: { from: 1, to: 0 }, duration: 900, ease: 'Quad.Out', onComplete: () => s.destroy() });
  }
  /** Something in the save changed: show it. */
  changed(): void {
    this.lay(); const h = this.harbor; this.dress(true); const w = stepOf(this.s)?.do;
    if (!h && this.harbor) { for (const f of this.folk) f.m.cheer(); this.pop('mh_fx_heart', this.coco.x, this.coco.y - 150); }
    const none = !this.things.some(t => !t.again && t.side === undefined);   // nothing of Captain Coco's lies about any more
    if (none && (w === 'mend' || w === 'fish') && this.s.isle.got === 0) this.hud.say(w === 'mend' ? tr('All the planks! Now to the pier.') : tr('The water is clear. Time to fish from the pier!')); else if (w === 'talk' && none && this.s.isle.step > 1 && !this.reduce) this.pop('mh_fx_heart', this.coco.x, this.coco.y - 170);
  }
  /** The nails are in. */
  mended(): void {
    if (!mendPier(this.s)) return; game.save(); this.nav = beachNav(true); this.dress(true); for (const [x, y] of [[0, -60], [-60, -220], [50, -380], [0, -520]]) this.pop('mh_fx_sparkle', BEACH.pier.x + x, BEACH.pier.y + y);
    sfx(this, 'mh_sfx_discover', 0.6); this.lead.cheer(); for (const f of this.folk) f.m.cheer(); if (!this.reduce) this.tweens.add({ targets: this.pier, scaleY: { from: BEACH.pier.scale * 0.96, to: BEACH.pier.scale }, duration: 380, ease: 'Back.Out' }); this.hud.say(tr('The pier stands again! Tell Captain Coco.'));
  }
  /** A heart over one of the three others. */
  heart(n: number): void { const p = sidesOf(B)[n].person.at; this.pop('mh_fx_heart', p.x, p.y - 150); this.lead.cheer(); }
  private keep(): void { this.s.isle.pos = [Math.round(this.lead.x), Math.round(this.lead.y)]; game.save(); }

  // ---------------------------------------------------------------- every frame
  private near(p: Pt): number { return Math.hypot(this.lead.x - p.x, (this.lead.y - p.y) * 1.15); }
  update(time: number, delta: number): void {
    if (!this.ready) return;
    if (time - this.lastTick > 250) { this.lastTick = time; game.tick(); this.sky.setHour(hourAt(this.s.clock.simNow)); if (!this.leaving && game.saveNo === this.saveNo) this.lay(); }
    this.sky.update(time, this.cameras.main.worldView);
    if (!this.reduce) {
      const v = time / 1000; this.foam.forEach(f => f.setY(766 + Math.sin(v * 0.9) * 15).setAlpha(0.55 + 0.35 * Math.sin(v * 0.9))); this.waves.forEach(w => { w.im.setAlpha(0.18 + 0.3 * Math.max(0, Math.sin(v * 0.8 + w.o))); w.im.x += delta * 0.006; if (w.im.x > BEACH.w + 40) w.im.x = -40; });
      this.boats.forEach((b, i) => b.setAngle(Math.sin(v * 1.1 + i * 2) * 3).setOrigin(0.5, 0.9 + Math.sin(v * 1.4 + i) * 0.012));
    }
    if (this.leaving) return;
    if (game.saveNo !== this.saveNo || !isleOpen(this.s)) { void this.leave(); return; }   // another device's save took over
    const dt = Math.min(delta, 50) / 1000, w = this.hud.way(), L = this.lead; let mx = 0, my = 0;
    if (w.x || w.y) {
      const s = SPEED * dt * Math.hypot(w.x, w.y), a = Math.atan2(w.y, w.x);
      // slide along whatever is in the way instead of stopping at it
      for (const turn of [0, 0.5, -0.5, 1, -1, 1.35, -1.35]) { const k = turn ? s * (Math.cos(turn) + 0.15) : s, x = L.x + Math.cos(a + turn) * k, y = L.y + Math.sin(a + turn) * k; if (this.nav.isOpen(x, y)) { mx = x - L.x; my = y - L.y; L.setPosition(x, y); break; } }
    }
    L.step(mx, my);
    for (const f of this.folk) if (!this.reduce && time > f.next && !f.m.isWalking) { f.next = time + Phaser.Math.Between(4000, 9000); const to = { x: f.home.x + Phaser.Math.Between(-170, 170), y: f.home.y + Phaser.Math.Between(-90, 90) }; if (this.nav.isOpen(to.x, to.y)) void f.m.walkPath(this.nav.find({ x: f.m.x, y: f.m.y }, to), 62); }
    this.look(time, dt);
    if (time - this.lastPos > 3000) { this.lastPos = time; this.s.isle.pos = [Math.round(L.x), Math.round(L.y)]; }
  }
  private look(time: number, dt: number): void {
    const g = this.ring.clear(), s = this.s, now = stepOf(s)?.do; let best: Pt | null = null, far = Infinity; const aim = (p: Pt) => { const d = this.near(p); if (d < far) { far = d; best = p; } };
    for (const t of [...this.things]) {
      const d = this.near(t.at); aim(t.at);
      if (!t.log) { if (d < 70) this.found(t); continue; }
      if (d >= 118) { t.held = Math.max(0, t.held - dt * 2); continue; }
      t.held += dt; g.lineStyle(12, 0x4a3350, 0.35).strokeCircle(t.at.x, t.at.y - 30, 58).lineStyle(10, 0xffd65a, 1).beginPath().arc(t.at.x, t.at.y - 30, 58, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, t.held / 0.95)).strokePath(); if (t.held >= 0.95) this.found(t);
    }
    const calls = now === 'talk' || !!askWaiting(s) || askReady(s), foot = { x: BEACH.pier.x, y: BEACH.pier.y + 70 }, sign = { x: BEACH.sign.x, y: BEACH.sign.y + 10 }; 
    // blue: the story is told and he would ask again, or what was done again is ready to be told (owner, 2026-12-21)
    const told = againReady(s), blue = !calls && (againOpen(s) || told), key = advKey(blue ? 'bang_blue' : 'bang'); if (this.bang.texture.key !== key) this.bang.setTexture(key); this.bang.setVisible(calls || blue); if (calls || told) aim({ x: BEACH.coco.x, y: BEACH.coco.y + 40 }); if (againStep(s)?.do === 'fish') aim(BEACH.end);
    if (now === 'mend') aim(foot); if (now === 'fish' || (s.isle.ask?.kind === 'fish' && !s.isle.ask.done && !askReady(s) && !calls)) aim(BEACH.end);
    // the three others call when their own story wants a word or a game; blue when they would ask again. The arrow leads only to those whose story was begun.
    const R2 = L.againOf(s, B), rw = L.againWho(s, B), rx = L.againStep(s, B), told2 = L.againReady(s, B);
    sidesOf(B).forEach((x, n) => {
      const sst = L.sideStep(s, B, n), c = sst?.do === 'talk' || sst?.do === 'play', bl = R2 ? rw === n && (told2 || rx?.st.do === 'play') : L.againOpen(s, B, n), b = this.bangs[n], k = advKey(bl && !c ? 'bang_blue' : 'bang');
      if (b.texture.key !== k) b.setTexture(k); b.setVisible(c || bl); if ((c && L.sideState(s, B, n).step > 0) || (bl && R2)) aim({ x: x.person.at.x, y: x.person.at.y + 40 });
    });
    if (!best) sidesOf(B).forEach((x, n) => { if (L.sideStep(s, B, n)?.do === 'talk') aim({ x: x.person.at.x, y: x.person.at.y + 40 }); });   // nothing else to do: somebody new would like a word
    this.who = sidesOf(B).findIndex(x => this.near({ x: x.person.at.x, y: x.person.at.y + 40 }) < 150);
    this.act = this.who >= 0 || this.near(BEACH.coco) < 150 ? 'talk' : now === 'mend' && this.near(foot) < 150 ? 'mend' : canFish(s) && this.near(BEACH.end) < 130 ? 'fish' : this.near(sign) < 130 ? 'sign' : null;
    const to = best as Pt | null, on = !!to && far > 260; this.arrow.setVisible(on);
    if (on) { const a = Math.atan2(to!.y - this.lead.y, to!.x - this.lead.x), r = 118 + (this.reduce ? 0 : 7 * Math.sin(time / 180)); this.arrow.setPosition(this.lead.x + Math.cos(a) * r, this.lead.y - 40 + Math.sin(a) * r * 0.85).setRotation(a); }
  }

  // ---------------------------------------------------------------- going home
  /** Back to the map of the biomes, or to the Adventure map. */
  async leave(to: boolean | { area: string } = false): Promise<void> {
    if (this.leaving) return;
    let toMap = to; this.leaving = true; if (game.saveNo === this.saveNo) this.keep(); else toMap = false; const area = typeof toMap === 'object' ? toMap.area : null;
    await CloudScene.of(this).cover(area ? areaDef(area).name : toMap ? tr('Adventure map') : biomeDef(game.biome).name);
    const s = this.scene; s.stop('IsleHud'); if (area) { s.launch('Land', { area }); s.stop(); return; } if (toMap) { s.launch('AdvMap'); s.stop(); return; }
    goHome(this);
  }
}
/** The map of the biomes wakes up again behind the clouds. */
export function goHome(from: Phaser.Scene): void {
  const s = from.scene, world = s.get('World'), hud = s.get('Hud'), tiles = biomeDef(game.biome).tiles; s.wake('World'); if (s.isSleeping('Snow')) s.wake('Snow'); s.wake('Hud'); s.stop();
  from.game.events.once(Phaser.Core.Events.POST_RENDER, () => { dropOtherGround(world, tiles); hud.events.emit('adventure-over'); });
}
