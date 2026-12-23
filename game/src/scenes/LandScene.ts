// Any place of Adventure Mode after the Beach, drawn from its description in data/lands.ts: ground, water, houses, people, things to find and what stays for good.
// It shows and asks; what counts is noted in the save by game/lands.ts.
import { tr } from '../core/i18n.ts';
import Phaser from 'phaser';
import { queueKeys } from '../core/assets.ts';
import { petFitScale, PixelMochi, preparePixelArt, queuePixelPets } from '../core/pixelMochi.ts';
import { loadSettings } from '../core/settings.ts';
import { sfx } from '../core/sfx.ts';
import { biomeDef } from '../data/biomes.ts';
import type { Spot } from '../data/isle.ts';
import { areaDef, artOf, everyone, landKey, sidesOf, type Area } from '../data/lands.ts';
import { LAND_KEYS } from '../data/shipped.ts';
import { speciesFor } from '../data/roster.ts';
import { leaders } from '../game/adventures.ts';
import { mix, rng } from '../game/advMap.ts';
import { hourAt } from '../game/daytime.ts';
import { againFinds, againOf, againOpen, againPick, againReady, againStep, againWho, areaOpen, landFinds, landKept, landNav, landPick, landState, landStep, sideFinds, sidePick, sideState, sideStep, nestEggs, nestLive, neighbors, nestBag, nestHatched, nestSeconds, pickNestEgg, spots, wishOf, wishReady, wishWaiting, type Finds } from '../game/lands.ts';
import { game } from '../game/service.ts';
import { blobTexture, dropOtherGround, tileKeys } from '../world/mapgen.ts';
import type { NavGrid, Pt } from '../world/nav.ts';
import { SkyView, type Lamp } from '../world/sky.ts';
import { advKey, crispAdvArt, queueAdvArt } from '../world/visitors.ts';
import { FONT } from '../ui/theme.ts';
import { CloudScene } from './CloudScene.ts';
import { goHome, queueIsleArt } from './IsleScene.ts';
import type { LandHud } from './LandHud.ts';

export const LANDS_DIR = 'assets/mochi_hollow/world/lands/';
const SPEED = 240, TOP = 1.6e6, FOOT = 0.93, SRC = 'tide_lagoon';
export type LandAct = { do: 'talk'; who: number } | { do: 'play' } | { do: 'nest' } | { do: 'sign' } | null;
type Img = Phaser.GameObjects.Image;
type Thing = { i: number; at: Spot; obj: Img; extra: Img[]; held: number; kind: 'find' | 'tend' | 'wish' | 'egg'; /** It belongs to the story of one of the others who live here. */ side?: number; /** It belongs to an errand that is done again. */ again?: boolean };
export const queueLandArt = (s: Phaser.Scene, ids: readonly string[]): void => { for (const id of ids) if (!id.startsWith('mh_') && id !== 'hut' && id !== 'boat' && !s.textures.exists(landKey(id))) s.load.image(landKey(id), `${LANDS_DIR}${id}.png`); };
export const crispLandArt = (s: Phaser.Scene, ids: readonly string[]): void => { for (const id of ids) if (s.textures.exists(landKey(id)) && !id.startsWith('mh_')) s.textures.get(landKey(id)).setFilter(Phaser.Textures.FilterMode.NEAREST); };
/** A ground texture in any colour, painted from the sand's own ripples. */
export function tinted(s: Phaser.Scene, key: string, color: string): string {
  if (s.textures.exists(key)) return key;
  const src = s.textures.get(`mh_tile_${SRC}_base`).getSourceImage() as HTMLImageElement, cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height; const c = cv.getContext('2d')!; c.drawImage(src, 0, 0);
  const d = c.getImageData(0, 0, cv.width, cv.height), p = d.data, col = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16)); let mid = 0; for (let i = 0; i < p.length; i += 4) mid += p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11; mid /= p.length / 4;
  for (let i = 0; i < p.length; i += 4) { const k = 1 + ((p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11) / mid - 1) * 0.8; for (let j = 0; j < 3; j++) p[i + j] = Math.min(255, col[j] * k); }
  c.putImageData(d, 0, 0); s.textures.addCanvas(key, cv); return key;
}

export class LandScene extends Phaser.Scene {
  ready = false; act: LandAct = null; leadId = ''; area!: Area; /** An egg lies in the nest: seconds left, seconds in all. */ warming: { left: number; all: number; im: Img } | null = null;
  private nav!: NavGrid; private lead!: PixelMochi; private folk: { m: PixelMochi; home: Spot; next: number }[] = []; private things: Thing[] = []; private what = '';
  private bangs: Img[] = []; private bigs = new Set<number>(); private kept = new Set<string>(); private sky!: SkyView; private lamps: Lamp[] = []; private bits: { im: Img; vx: number; vy: number; o: number }[] = []; private glints: { im: Img; o: number }[] = [];
  private ring!: Phaser.GameObjects.Graphics; private arrow!: Phaser.GameObjects.Graphics; private reduce = false; private lastTick = 0; private saveNo = 0; private leaving = false; private flying = 0;
  constructor() { super('Land'); }
  private get hud(): LandHud { return this.scene.get('LandHud') as LandHud; }
  private get s() { return game.state; }

  init(d: { area?: string }): void { this.area = areaDef(d.area ?? this.area?.id ?? 'village'); }
  preload(): void {
    this.ready = false; this.reduce = loadSettings().reduceMotion; this.saveNo = game.saveNo; const s = this.s;
    if (!s.isle.lead || !s.mochi[s.isle.lead]) s.isle.lead = (leaders(s, game.biome)[0] ?? Object.values(s.mochi)[0])?.uid ?? null;
    this.leadId = s.isle.lead ?? ''; dropOtherGround(this, SRC, biomeDef(game.biome).tiles);   // the ground of home stays: the sleeping map of the biome still holds it, and "Go home" wakes that map as it is
    for (const t of tileKeys(SRC)) if (!this.textures.exists(t.key)) this.load.image(t.key, t.url);
    queueKeys(this, LAND_KEYS); queueAdvArt(this); queueIsleArt(this); queueLandArt(this, artOf(this.area)); queuePixelPets(this, this.cast());
  }
  leadArt(): string { const m = this.s.mochi[this.leadId]; return m ? speciesFor(m.biome, m.tier, m.index).art : this.area.folk[0]; }
  private neighborArt(i: number): string { return ['boilercrab', 'cherry_pufflet', 'capybay', 'beaniewhale'][mix(i * 97 + 3) % 4]; }
  private cast(): string[] { return [...new Set([this.leadArt(), ...this.area.folk, ...(this.area.nest ? [0, 1, 2, 3].map(i => ['boilercrab', 'cherry_pufflet', 'capybay', 'beaniewhale'][i]) : [])])]; }

  create(): void {
    const a = this.area, { w: W, h: H } = a, r = rng(mix(a.id.length * 101 + a.id.charCodeAt(1))), L = landState(this.s, a.id), rnd = new Phaser.Math.RandomDataGenerator([a.id]);
    this.folk = []; this.things = []; this.what = ''; this.lamps = []; this.bits = []; this.glints = []; this.bangs = []; this.bigs.clear(); this.kept.clear(); this.act = null; this.warming = null; this.leaving = false; this.lastTick = 0; this.flying = 0;
    if (this.scene.isActive('Snow')) this.scene.sleep('Snow');
    preparePixelArt(this, this.cast()); crispAdvArt(this); crispLandArt(this, artOf(a)); this.sky = new SkyView(this, { w: W, h: H }, this.reduce);

    // ---- ground: base, soft light patches, trodden paths between the people, the houses and the sign
    const [base, light, path] = ['base', 'light', 'path'].map((k, i) => tinted(this, `mh_tile_land_${a.id}_${k}`, a.ground[i])); this.add.tileSprite(0, 0, W, H, base).setOrigin(0).setDepth(-1e6);
    const blobs = (k: string, key: string, s: number) => [0, 1, 2].map(i => blobTexture(this, `mh_blob_land_${a.id}_${k}_${i}`, key, s + i)), soft = blobs('light', light, 0), trod = blobs('path', path, 20);
    const stamp = (k: string, x: number, y: number, s: number, d: number, al: number) => this.add.image(x, y, k).setScale(s).setDepth(d).setAlpha(al).setAngle(rnd.between(0, 359));
    for (let i = 0; i < 26; i++) stamp(rnd.pick(soft), rnd.between(0, W), rnd.between(300, H), rnd.realInRange(1.1, 2.5), -9e5, 0.75);
    const paths = landNav(a, 99), walk = (to: Pt) => { const pts = [{ ...a.start }, ...paths.find(a.start, paths.nearestOpen(to))]; for (let i = 1; i < pts.length; i++) { const [p, q] = [pts[i - 1], pts[i]], n = Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / 50); for (let k = 0; k <= n; k++) stamp(rnd.pick(trod), p.x + (q.x - p.x) * k / n + rnd.between(-10, 10), p.y + (q.y - p.y) * k / n + rnd.between(-8, 8), rnd.realInRange(0.6, 0.74), -8e5, 0.42); } };
    for (const p of [a.sign, a.gameAt, ...a.people.map(p => ({ x: p.at.x, y: p.at.y + 90 })), ...(a.nest ? [a.nest] : []), ...sidesOf(a).map(x => ({ x: x.person.at.x, y: x.person.at.y + 90 }))]) walk(p);
    this.water();

    // ---- the edge: big trees in rows, denser at the back
    const put = (key: string, x: number, y: number, s: number, flip = false) => { const im = this.add.image(x, y, landKey(key)).setOrigin(0.5, FOOT).setFlipX(flip).setDepth(y), big = im.width >= 200 ? 1 : 1.5; return im.setScale(key.startsWith('mh_') ? s : s * big * (key === 'jungletree' ? 1 : 0.95)); };
    const edge: [number, number][] = []; for (let x = 40; x < W; x += 190) { edge.push([x + r() * 70, 330 + r() * 50], [x - 60 + r() * 70, 400 + r() * 40]); if (Math.abs(x - a.sign.x) > 260) edge.push([x + r() * 60, H - 4 + r() * 30]); } for (let y = 520; y < H; y += 180) edge.push([20 + r() * 50, y + r() * 60], [W - 20 - r() * 50, y + r() * 60]);
    for (const [x, y] of edge) { const [k, s] = a.trees[Math.floor(r() * a.trees.length)]; put(k, x, y, s * (0.92 + r() * 0.16), r() < 0.5); }
    const busy = a.steps.flatMap((_, i) => a.steps[i].n && ['find', 'tend'].includes(a.steps[i].do) ? spots(a, i + 1, a.steps[i].n!) : []);
    for (const p of spots(a, 9000, 18, 170, busy)) { const [k, s] = a.plants[Math.floor(r() * a.plants.length)]; put(k, p.x, p.y, s * (0.9 + r() * 0.25), r() < 0.5); }
    put('mh_prop_blank_signpost', a.sign.x, a.sign.y, 0.72);

    this.nav = landNav(a, L.step); this.dress(false);

    // ---- people
    const at = L.pos ? this.nav.nearestOpen({ x: L.pos[0], y: L.pos[1] }) : this.nav.nearestOpen(a.start), mochi = (p: Pt, id: string, h: number, max: number) => new PixelMochi(this, p.x, p.y, id, petFitScale(id, h, max), !this.reduce);
    this.lead = mochi(at, this.leadArt(), 96, 0.9); spots(a, 777, a.folk.length, 420, busy).forEach((p, i) => this.folk.push({ m: mochi(p, a.folk[i], 80, 0.76), home: { ...p }, next: 2500 + i * 1700 }));
    for (let i = 0; i < Math.min(12, neighbors(this.s, a)); i++) this.neighbor(i, false);
    everyone(a).forEach((p, i) => {
      const c = p.at; this.add.ellipse(c.x, c.y - 3, 116, 28, 0x3e3242, 0.22).setDepth(c.y - 1);
      const im = this.add.image(c.x, c.y, landKey(p.id)).setOrigin(0.5, 0.92).setScale(1.42).setDepth(c.y); if (!this.reduce) this.tweens.add({ targets: im, scaleY: 1.36, scaleX: 1.45, duration: 900 + i * 90, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      this.add.text(c.x, c.y + 24, p.name, { fontFamily: FONT.body, fontSize: '26px', fontStyle: 'bold', color: '#4a3350', stroke: '#fff6e4', strokeThickness: 7 }).setOrigin(0.5).setDepth(TOP - 20);
      const b = this.add.image(c.x, c.y - 184, advKey('bang')).setScale(1.5).setDepth(TOP - 10).setVisible(false); if (!this.reduce) this.tweens.add({ targets: b, y: b.y - 16, duration: 560, yoyo: true, repeat: -1, ease: 'Sine.InOut' }); this.bangs.push(b);
    });
    this.ring = this.add.graphics().setDepth(TOP); this.arrow = this.add.graphics().setDepth(TOP);
    this.arrow.fillStyle(0x4a3350, 1).fillTriangle(-19, -22, -19, 22, 25, 0).fillStyle(0xffd65a, 1).fillTriangle(-13, -13, -13, 13, 14, 0).setVisible(false);
    this.lay(); this.weather(); this.sky.setHour(hourAt(this.s.clock.simNow));
    const cam = this.cameras.main; cam.setBounds(0, 0, W, H).setBackgroundColor(a.ground[0]); this.zoom(); cam.startFollow(this.lead, false, 0.12, 0.12, 0, 40); cam.centerOn(at.x, at.y);
    this.scale.on(Phaser.Scale.Events.RESIZE, this.zoom, this); this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { this.ready = false; this.scale.off(Phaser.Scale.Events.RESIZE, this.zoom, this); });
    this.scene.launch('LandHud'); this.ready = true; void CloudScene.of(this).reveal();
  }
  private zoom(): void { const cam = this.cameras.main, a = this.area; cam.setZoom(Phaser.Math.Clamp(Math.min(cam.width, cam.height) / 800, Math.max(cam.width / a.w, cam.height / a.h, 0.8), 1.4)); }

  /** Ponds with a soft bank, ripples, and a glint that wanders. */
  private water(): void {
    const a = this.area, wave = 'mh_isle_wave'; if (!this.textures.exists(wave)) { const g = this.make.graphics({}, false); g.lineStyle(6, 0xffffff, 1).beginPath(); g.arc(40, 60, 48, -Math.PI * 0.8, -Math.PI * 0.2).strokePath(); g.generateTexture(wave, 80, 40); g.destroy(); }
    a.pools.forEach(([x, y, rx, ry, color], n) => {
      const g = this.add.graphics().setDepth(-7e5 + n), c = Phaser.Display.Color.HexStringToColor(color), deep = c.clone().darken(12).color, pts = (k: number, dy = 0) => Array.from({ length: 56 }, (_, i) => { const t = i / 56 * Math.PI * 2, w = 1 + 0.045 * Math.sin(t * 3 + n) + 0.03 * Math.sin(t * 5 + n * 2); return new Phaser.Math.Vector2(x + Math.cos(t) * rx * k * w, y + dy + Math.sin(t) * ry * k * w); });
      g.fillStyle(0x5a4636, 0.16).fillPoints(pts(1.1, 6), true).fillStyle(0xfff6dc, 0.75).fillPoints(pts(1.06), true).fillStyle(c.clone().lighten(18).color, 1).fillPoints(pts(1), true).fillStyle(c.color, 1).fillPoints(pts(0.93, 4), true).fillStyle(deep, 0.55).fillPoints(pts(0.62, 10), true).fillStyle(0xffffff, 0.22).fillEllipse(x - rx * 0.35, y - ry * 0.45, rx * 0.6, ry * 0.22);
      const k = Math.max(3, Math.round(rx * ry / 9000)), rd = rng(mix(n * 31 + 5)); for (let i = 0; i < k; i++) { const t = rd() * 6.28, q = Math.sqrt(rd()) * 0.75; this.glints.push({ im: this.add.image(x + Math.cos(t) * rx * q, y + Math.sin(t) * ry * q, wave).setScale(0.55 + rd() * 0.3).setAlpha(0.35).setDepth(-6.9e5), o: rd() * 6 }); }
    });
  }
  /** Snow, spores, bubbles, stars, petals or steam: a few small things that drift through the picture. */
  private weather(): void {
    const k = this.area.sky; if (!k || this.reduce) return; const key = `mh_land_bit_${k}`;
    if (!this.textures.exists(key)) {
      const g = this.make.graphics({}, false); if (k === 'bubbles') g.fillStyle(0xffffff, 0.25).fillCircle(16, 16, 13).lineStyle(3, 0xffffff, 0.9).strokeCircle(16, 16, 13).fillStyle(0xffffff, 1).fillCircle(11, 11, 3); else if (k === 'petals') g.fillStyle(0xffb6cc, 1).fillEllipse(16, 16, 22, 13).fillStyle(0xffffff, 0.5).fillEllipse(13, 14, 9, 4);
      else if (k === 'stars') g.fillStyle(0xffe58a, 1).fillPoints(Array.from({ length: 10 }, (_, i) => new Phaser.Math.Vector2(16 + Math.sin(i * Math.PI / 5) * (i % 2 ? 5 : 13), 16 - Math.cos(i * Math.PI / 5) * (i % 2 ? 5 : 13))), true); else for (let i = 5; i > 0; i--) g.fillStyle(k === 'spores' ? 0xd8ffc0 : 0xffffff, k === 'steam' ? 0.1 : i === 1 ? 1 : 0.22).fillCircle(16, 16, i * 3);
      g.generateTexture(key, 32, 32); g.destroy();
    }
    const n = k === 'snow' ? 70 : k === 'steam' ? 18 : 30; for (let i = 0; i < n; i++) { const z = Math.random(), im = this.add.image(Math.random() * 2000, Math.random() * 1500, key).setDepth(TOP - 30).setScale((k === 'steam' ? 3 : 0.45) + z * (k === 'steam' ? 3 : 0.5)).setAlpha(k === 'steam' ? 0.5 : 0.55 + z * 0.4); this.bits.push({ im, vx: k === 'snow' ? -14 : k === 'petals' ? -26 : 8, vy: k === 'snow' ? 40 + z * 45 : k === 'petals' ? 26 + z * 18 : k === 'stars' ? 14 + z * 12 : -(16 + z * 30), o: Math.random() * 6 }); }
  }

  /** Shows what the story has built so far. */
  private dress(fresh: boolean): void {
    const a = this.area, step = landState(this.s, a.id).step;
    a.bigs.forEach((b, i) => {
      if ((b.from ?? 0) > step || this.bigs.has(i)) return; this.bigs.add(i);
      const im = this.add.image(b.x, b.y, landKey(b.key)).setOrigin(0.5, FOOT).setScale(b.s * (landKey(b.key).startsWith('mh_isle') ? 1 : 1)).setDepth(b.r ? b.y : b.key === 'boat' ? -6e5 + b.y : b.y); if (b.lamp) this.lamps.push({ x: b.x, y: b.y - im.displayHeight * 0.3, r: b.lamp, color: 0xffc070 });
      if (fresh) { this.pop('mh_fx_sparkle', b.x, b.y - 60); if (!this.reduce) this.tweens.add({ targets: im, scale: { from: 0, to: im.scale }, duration: 520, ease: 'Back.Out' }); const back = this.nav; this.nav = landNav(a, step); if (this.lead && !this.nav.isOpen(this.lead.x, this.lead.y)) { const p = this.nav.nearestOpen(this.lead); this.lead.setPosition(p.x, p.y); } else if (!this.lead) this.nav = back; }
    });
    for (const k of landKept(this.s, a)) {
      const id = `${k.key}${k.at.x},${k.at.y}`; if (this.kept.has(id)) continue; this.kept.add(id);
      const lamp = k.key.includes('lantern') || k.key === 'starlamp', im = this.add.image(k.at.x, k.at.y, landKey(k.key)).setOrigin(0.5, FOOT).setDepth(k.at.y), size = lamp ? k.key === 'starlamp' ? 150 : 108 : k.key === 'spring' ? 170 : k.key.startsWith('mh_') ? 100 : 128; im.setScale(size / im.height);
      if (lamp || k.key === 'shroom') this.lamps.push({ x: k.at.x, y: k.at.y - 60, r: lamp ? 210 : 150 }); if (fresh && !this.reduce) this.tweens.add({ targets: im, scale: { from: 0, to: im.scale }, duration: 420, ease: 'Back.Out' });
    }
    this.sky.setLamps(this.lamps);
  }
  private neighbor(i: number, fresh: boolean, at?: Pt): void {
    const home = spots(this.area, 3000 + i, 1)[0] ?? this.area.start, id = this.neighborArt(i), p = at ?? home, m = new PixelMochi(this, p.x, p.y, id, petFitScale(id, 58, 0.56), !this.reduce); this.folk.push({ m, home, next: this.time.now + (fresh ? 1200 : 3000 + i * 800) }); if (fresh) m.cheer();
  }
  /** Lays an egg from the bag into the nest. It hatches in a few seconds, and you may walk on meanwhile. */
  warm(): void {
    const n = this.area.nest; if (!n || this.warming || nestBag(this.s, this.area) <= 0) return; const all = nestSeconds(this.s, this.area), im = this.add.image(n.x, n.y - 128, 'px_egg_0003').setOrigin(0.5, 0.88).setScale(0.72).setDepth(n.y + 2); sfx(this, 'mh_k_plop', 0.6); this.lead.cheer();
    if (!this.reduce) this.tweens.add({ targets: im, angle: { from: -9, to: 9 }, duration: 260, yoyo: true, repeat: -1, ease: 'Sine.InOut' }); this.warming = { left: all, all, im };
  }
  private heat(dt: number, g: Phaser.GameObjects.Graphics): void {
    const w = this.warming; if (!w) return; w.left -= dt; const c = { x: w.im.x, y: w.im.y - 34 }; g.lineStyle(12, 0x4a3350, 0.35).strokeCircle(c.x, c.y, 62).lineStyle(10, 0xff9a7c, 1).beginPath().arc(c.x, c.y, 62, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, 1 - w.left / w.all)).strokePath(); if (w.left > 0) return;
    this.warming = null; this.tweens.killTweensOf(w.im); w.im.destroy(); if (nestHatched(this.s, this.area)) { game.save(); sfx(this, 'mh_sfx_discover', 0.5); this.hatched(neighbors(this.s, this.area)); }
  }
  /** An egg hatched in the nest. */
  private hatched(n: number): void { if (n <= 12) this.neighbor(n - 1, true, { x: this.area.nest!.x - 60, y: this.area.nest!.y + 30 }); this.pop('mh_fx_heart', this.area.nest!.x, this.area.nest!.y - 90); this.changed(); }

  // ---------------------------------------------------------------- things to find
  private lay(): void {
    const s = this.s, a = this.area, f0 = landFinds(s, a), f = f0, e = nestEggs(s, a), L = landState(s, a.id), others = sideFinds(s, a), re = againFinds(s, a), R = againOf(s, a), sig = `${f ? `${f.what}${f.item}${L.step}${L.wish?.day ?? ''}` : ''}|${e ? Math.floor(L.pop / 4) : ''}|${others.map(x => `${x.side}.${sideState(s, a, x.side).step}`).join()}|${R ? `${R.who}.${R.k}.${R.step}` : ''}`; if (sig === this.what) return;
    this.what = sig; for (const t of this.things) this.wipe(t); this.things = [];
    const glow = (p: Pt) => this.add.image(p.x, p.y - 26, 'mh_soft_glow').setTint(0xfff2b0).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.6).setDisplaySize(150, 150).setDepth(p.y - 1), bang = (p: Pt, blue = false) => { const b = this.add.image(p.x, p.y - 112, advKey(blue ? 'bang_blue' : 'bang')).setScale(1.1).setDepth(TOP - 10); if (!this.reduce) this.tweens.add({ targets: b, y: b.y - 10, duration: 560, yoyo: true, repeat: -1, ease: 'Sine.InOut' }); return b; };
    const all: (Finds & { side?: number; again?: boolean })[] = [...(f0 ? [f0] : []), ...others, ...(re ? [{ ...re, again: true }] : [])];
    for (const f of all) f.at.forEach((p, i) => {
      if (f.got & (1 << i)) return; const tend = f.what === 'tend', im = this.add.image(p.x, p.y, landKey(f.item)).setOrigin(0.5, 0.9).setDepth(p.y); im.setScale((tend ? 72 : 74) / im.height);
      if (tend) im.setTint(0xb8a8c4).setAlpha(f.again ? 0 : 0.8); /* done again: what was tended stands there already and only wants care */ else if (!this.reduce) this.tweens.add({ targets: im, y: p.y - 10, duration: 640 + i * 40, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      this.things.push({ i, at: p, obj: im, extra: tend ? [bang(p, f.again)] : [glow(p)], held: 0, kind: f.what, side: f.side, again: f.again });
    });
    if (e) e.at.forEach((p, i) => { if (e.got & (1 << i)) return; const im = this.add.image(p.x, p.y, 'px_egg_0003').setOrigin(0.5, 0.88).setScale(0.62).setDepth(p.y); im.texture.setFilter(Phaser.Textures.FilterMode.NEAREST); if (!this.reduce) this.tweens.add({ targets: im, angle: { from: -6, to: 6 }, duration: 520 + i * 60, yoyo: true, repeat: -1, ease: 'Sine.InOut' }); this.things.push({ i, at: p, obj: im, extra: [glow(p)], held: 0, kind: 'egg' }); });
  }
  private wipe(t: Thing): void { for (const o of [t.obj, ...t.extra]) { this.tweens.killTweensOf(o); o.destroy(); } }
  private found(t: Thing): void {
    if (t.kind === 'egg' ? !pickNestEgg(this.s, this.area, t.i) : t.again ? !againPick(this.s, this.area, t.i) : t.side !== undefined ? !sidePick(this.s, this.area, t.side, t.i) : !landPick(this.s, this.area, t.i)) return;
    this.things = this.things.filter(x => x !== t); t.extra.forEach(o => { this.tweens.killTweensOf(o); o.destroy(); }); this.tweens.killTweensOf(t.obj); const o = t.obj; this.pop('mh_fx_sparkle', o.x, o.y - 30);
    if (t.kind === 'tend') o.destroy(); else { this.flying++; this.tweens.add({ targets: o, x: this.lead.x, y: this.lead.y - 90, scale: 0, duration: 260, ease: 'Quad.In', onComplete: () => { o.destroy(); this.flying--; } }); }
    sfx(this, t.kind === 'tend' ? 'mh_k_ding' : 'mh_k_gather', 0.55); this.lead.cheer(); this.keep(); this.changed();
  }
  private pop(key: string, x: number, y: number): void {
    if (!this.textures.exists(key)) return;
    const s = this.add.sprite(x, y, key, 0).setDepth(TOP); if (this.anims.exists(`a_${key}`)) s.play(`a_${key}`); this.tweens.add({ targets: s, y: y - 44, alpha: { from: 1, to: 0 }, duration: 900, ease: 'Quad.Out', onComplete: () => s.destroy() });
  }
  /** Something in the save changed: show it. */
  changed(): void {
    const before = this.bigs.size; this.lay(); this.dress(true); if (this.bigs.size > before) { for (const f of this.folk) f.m.cheer(); sfx(this, 'mh_sfx_discover', 0.6); }
  }
  heart(who: number): void { const p = everyone(this.area)[who].at; this.pop('mh_fx_heart', p.x, p.y - 150); this.lead.cheer(); }
  private keep(): void { landState(this.s, this.area.id).pos = [Math.round(this.lead.x), Math.round(this.lead.y)]; game.save(); }

  // ---------------------------------------------------------------- every frame
  private near(p: Pt): number { return Math.hypot(this.lead.x - p.x, (this.lead.y - p.y) * 1.15); }
  update(time: number, delta: number): void {
    if (!this.ready) return;
    if (time - this.lastTick > 250) { this.lastTick = time; game.tick(); this.sky.setHour(hourAt(this.s.clock.simNow)); if (!this.leaving && game.saveNo === this.saveNo) this.lay(); }
    const v = this.cameras.main.worldView, dt = Math.min(delta, 50) / 1000; this.sky.update(time, v);
    if (!this.reduce) {
      const t = time / 1000; for (const g of this.glints) g.im.setAlpha(0.15 + 0.3 * Math.max(0, Math.sin(t * 0.9 + g.o)));
      for (const b of this.bits) { const m = b.im; m.x += (b.vx + Math.sin(t + b.o) * 14) * dt; m.y += b.vy * dt; if (this.area.sky === 'petals') m.rotation = t + b.o; if (m.x < v.x - 60) m.x = v.right + 50; else if (m.x > v.right + 60) m.x = v.x - 50; if (m.y < v.y - 60) m.y = v.bottom + 50; else if (m.y > v.bottom + 60) m.y = v.y - 50; }
    }
    if (this.leaving) return;
    if (game.saveNo !== this.saveNo || !areaOpen(this.s, this.area)) { void this.leave(); return; }
    const w = this.hud.way(), L = this.lead; let mx = 0, my = 0;
    if (w.x || w.y) {
      const s = SPEED * dt * Math.hypot(w.x, w.y), a = Math.atan2(w.y, w.x);
      for (const turn of [0, 0.5, -0.5, 1, -1, 1.35, -1.35]) { const k = turn ? s * (Math.cos(turn) + 0.15) : s, x = L.x + Math.cos(a + turn) * k, y = L.y + Math.sin(a + turn) * k; if (this.nav.isOpen(x, y)) { mx = x - L.x; my = y - L.y; L.setPosition(x, y); break; } }
    }
    L.step(mx, my);
    for (const f of this.folk) if (!this.reduce && time > f.next && !f.m.isWalking) { f.next = time + Phaser.Math.Between(4000, 9000); const to = { x: f.home.x + Phaser.Math.Between(-170, 170), y: f.home.y + Phaser.Math.Between(-90, 90) }; if (this.nav.isOpen(to.x, to.y)) void f.m.walkPath(this.nav.find({ x: f.m.x, y: f.m.y }, to), 62); }
    this.look(time, dt); this.heat(dt, this.ring);
  }
  private look(time: number, dt: number): void {
    const g = this.ring.clear(), s = this.s, a = this.area, st = landStep(s, a), wait = wishWaiting(s, a), wish = wishOf(s, a), ready = wishReady(s, a); let best: Pt | null = null, far = Infinity; const aim = (p: Pt) => { const d = this.near(p); if (d < far) { far = d; best = p; } };
    for (const t of [...this.things]) {
      const d = this.near(t.at); if (t.kind !== 'egg' || st?.do === 'nest') aim(t.at);
      if (t.kind !== 'tend') { if (d < 72) this.found(t); continue; }
      if (d >= 118) { t.held = Math.max(0, t.held - dt * 2); continue; }
      t.held += dt; g.lineStyle(12, 0x4a3350, 0.35).strokeCircle(t.at.x, t.at.y - 30, 58).lineStyle(10, 0xffd65a, 1).beginPath().arc(t.at.x, t.at.y - 30, 58, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, t.held / 0.9)).strokePath(); if (t.held >= 0.9) this.found(t);
    }
    // blue: their story is told and they would ask again, or what was done again for them is ready to be told (owner, 2026-12-21)
    const R = againOf(s, a), rw = againWho(s, a), rx = againStep(s, a), told = againReady(s, a), mark = (i: number, calls: boolean, blue: boolean) => { const b = this.bangs[i], key = advKey(blue && !calls ? 'bang_blue' : 'bang'); if (b.texture.key !== key) b.setTexture(key); b.setVisible(calls || blue); };
    a.people.forEach((p, i) => { const calls = (st?.do === 'talk' && st.who === i) || wait?.who === i || (ready && wish?.who === i), blue = R ? rw === i && told : againOpen(s, a, i); mark(i, calls, blue); if (calls || (blue && R)) aim({ x: p.at.x, y: p.at.y + 40 }); });
    // the others call when their own story wants a word or a game; the arrow only leads to those whose story was begun
    sidesOf(a).forEach((x, n) => { const i = a.people.length + n, sst = sideStep(s, a, n), calls = sst?.do === 'talk' || sst?.do === 'play', blue = R ? rw === i && (told || rx?.st.do === 'play') : againOpen(s, a, i); mark(i, calls, blue); if ((calls && sideState(s, a, n).step > 0) || (blue && R)) aim({ x: x.person.at.x, y: x.person.at.y + 40 }); });
    if (R && rx?.st.do === 'play' && rw < a.people.length) aim(a.gameAt);
    if (st?.do === 'play' || (wish?.do === 'play' && !ready && !landState(s, a.id).wish!.done)) aim(a.gameAt);
    if (a.nest && this.hud.eggsInHand > 0) aim(a.nest);
    if (!best) sidesOf(a).forEach((x, n) => { if (sideStep(s, a, n)?.do === 'talk') aim({ x: x.person.at.x, y: x.person.at.y + 40 }); });   // nothing else to do: somebody new would like a word
    // whatever is closest and within reach; people are tall, so standing below their name counts too
    const near: { d: number; far: number; act: LandAct }[] = [...everyone(a).map((p, who) => ({ d: this.near({ x: p.at.x, y: p.at.y + 30 }), far: 160, act: { do: 'talk', who } as LandAct })), { d: this.near({ x: a.gameAt.x, y: a.gameAt.y + 20 }), far: 165, act: { do: 'play' } }, { d: this.near({ x: a.sign.x, y: a.sign.y + 10 }), far: 130, act: { do: 'sign' } }];
    if (a.nest && nestLive(s, a)) near.push({ d: this.near(a.nest), far: 165, act: { do: 'nest' } });
    this.act = near.filter(x => x.d < x.far).sort((x, y) => x.d - y.d)[0]?.act ?? null;
    const to = best as Pt | null, on = !!to && far > 260; this.arrow.setVisible(on);
    if (on) { const q = Math.atan2(to!.y - this.lead.y, to!.x - this.lead.x), r = 118 + (this.reduce ? 0 : 7 * Math.sin(time / 180)); this.arrow.setPosition(this.lead.x + Math.cos(q) * r, this.lead.y - 40 + Math.sin(q) * r * 0.85).setRotation(q); }
  }

  // ---------------------------------------------------------------- going away
  /** Home, to the Adventure map, or to another place of the island. */
  async leave(to: 'home' | 'map' | { area: string } = 'home'): Promise<void> {
    if (this.leaving) return;
    this.leaving = true; if (game.saveNo === this.saveNo) this.keep(); else to = 'home';
    const beach = typeof to === 'object' && to.area === 'beach';
    await CloudScene.of(this).cover(to === 'map' ? tr('Adventure map') : to === 'home' ? biomeDef(game.biome).name : beach ? tr('Beach') : areaDef(to.area).name);
    const s = this.scene; s.stop('LandHud'); if (to === 'home') { goHome(this); return; }
    if (to === 'map') { s.launch('AdvMap'); s.stop(); return; }
    if (beach) { s.launch('Isle'); s.stop(); return; }
    s.restart({ area: to.area });
  }
}
