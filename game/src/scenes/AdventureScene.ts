// One adventure on screen: the village drawn from its number, the leader the player steers, the duplicates behind, and the things to do.
// It only shows and asks; what counts is noted in the save by game/adventures.ts, so closing the game never loses a step.
import Phaser from 'phaser';
import { queueKeys } from '../core/assets.ts';
import { petFitScale, PixelMochi, preparePixelArt, queuePixelPets } from '../core/pixelMochi.ts';
import { loadSettings } from '../core/settings.ts';
import { sfx } from '../core/sfx.ts';
import { TASKS, VISITORS, villageName, type TaskKind } from '../data/adventures.ts';
import { BIOMES, biomeDef, type BiomeDef } from '../data/biomes.ts';
import { ADV_KEYS } from '../data/shipped.ts';
import { speciesFor } from '../data/roster.ts';
import { LAND, makeVillage, mix, type AdvMap, type AdvTask } from '../game/advMap.ts';
import { allDone, bits, finishTrip, gather, gathered, leaveTrip, makeJob, taskDone } from '../game/adventures.ts';
import type { AdvTrip } from '../game/economy.ts';
import { hourAt } from '../game/daytime.ts';
import { game } from '../game/service.ts';
import { iconKey } from '../ui/kitchenArt.ts';
import { blobTexture, dropOtherGround, tileKeys } from '../world/mapgen.ts';
import type { NavGrid, Pt } from '../world/nav.ts';
import { SkyView, type Lamp } from '../world/sky.ts';
import { advKey, crispAdvArt, queueAdvArt } from '../world/visitors.ts';
import { snowed, snowGround } from '../world/winter.ts';
import { CloudScene } from './CloudScene.ts';
import type { AdventureHud } from './AdventureHud.ts';

const SPEED = 235, TOP = 1.6e6, FOOD = ['berry', 'wheat', 'honey', 'sugar', 'petal'], WATER = 'petal_creek', FOOT = 232 / 256;
type Img = Phaser.GameObjects.Image;
type Thing = { task: number; item: number; kind: TaskKind; x: number; y: number; obj: Img | PixelMochi; extra: Img[]; done: boolean; held: number; turn: number };

export class AdventureScene extends Phaser.Scene {
  trip!: AdvTrip; map!: AdvMap;
  private theme!: BiomeDef; private nav!: NavGrid;
  lead!: PixelMochi;
  private team: PixelMochi[] = []; private kids: PixelMochi[] = []; private folk: PixelMochi[] = []; private guest!: PixelMochi;
  private trail: Pt[] = []; private things: Thing[] = []; private houses: Img[] = []; private flags: (Img | null)[] = [];
  private bridge?: Img; private sky!: SkyView; private lamps: Lamp[] = []; private ring!: Phaser.GameObjects.Graphics; private arrow!: Phaser.GameObjects.Graphics;
  private reduce = false; private lastTick = 0; private lastPos = 0; private stepAt = 0; private over = false; private saveNo = 0; private leaving = false;
  /** The final job the leader stands next to, or -1. */
  job = -1;
  constructor() { super('Adventure'); }
  private get hud(): AdventureHud { return this.scene.get('AdvHud') as AdventureHud; }

  preload(): void {
    this.trip = game.state.adv.trip!; this.reduce = loadSettings().reduceMotion; this.map = makeVillage(this.trip.seed); this.saveNo = game.saveNo;
    // a village looks like the biome its visitor came to, or like any other place
    const r = mix(this.trip.seed ^ 0x7e3); this.theme = r % 10 < 4 ? biomeDef(this.trip.biome) : BIOMES[(r >>> 8) % BIOMES.length];
    for (const t of [...tileKeys(this.theme.tiles), ...tileKeys(WATER).filter(t => t.key.endsWith('accent'))]) if (!this.textures.exists(t.key)) this.load.image(t.key, t.url);
    queueKeys(this, [...new Set([...ADV_KEYS, ...this.theme.theme.trees, ...this.theme.theme.plants, ...this.theme.theme.logs])]); queueAdvArt(this); queuePixelPets(this, this.cast());
  }
  private leadArt(): string { const m = game.state.mochi[this.trip.lead]; return m ? speciesFor(m.biome, m.tier, m.index).art : VISITORS[this.trip.npc].art; }
  private crewArt(): string[] { return this.trip.crew.flatMap(u => { const m = game.state.mochi[u]; return m ? [speciesFor(m.biome, m.tier, m.index).art] : []; }); }
  private folkArt(i: number): string { return VISITORS[mix(this.trip.seed + i * 91) % VISITORS.length].art; }
  private cast(): string[] { return [...new Set([this.leadArt(), ...this.crewArt(), VISITORS[this.trip.npc].art, ...[0, 1, 2, 3].map(i => this.folkArt(i))])]; }

  create(): void {
    const m = this.map, { w: W, h: H } = LAND, tiles = this.theme.tiles, rnd = new Phaser.Math.RandomDataGenerator([String(this.trip.seed)]), t = (k: string) => `mh_tile_${tiles}_${k}`;
    this.team = []; this.kids = []; this.folk = []; this.things = []; this.houses = []; this.flags = []; this.lamps = []; this.trail = []; this.job = -1; this.over = this.leaving = false; this.bridge = undefined; this.lastTick = this.lastPos = this.stepAt = 0;
    preparePixelArt(this, this.cast()); crispAdvArt(this);
    this.sky = new SkyView(this, LAND, this.reduce);
    this.add.tileSprite(0, 0, W, H, t('base')).setOrigin(0).setDepth(-1e6);
    const blob = (k: string, n: number, s: number) => Array.from({ length: n }, (_, i) => blobTexture(this, `mh_blob_${tiles}_${k}_${i}`, t(k), s + i)), light = blob('light', 3, 0), path = blob('path', 3, 20);
    const stamp = (k: string, x: number, y: number, s: number, d: number, a = 1) => this.add.image(x, y, k).setScale(s).setDepth(d).setAlpha(a).setAngle(rnd.between(0, 359));
    for (let i = 0; i < 18; i++) stamp(rnd.pick(light), rnd.between(0, W), rnd.between(0, H), rnd.realInRange(1.2, 2.6), -9e5, 0.75);
    snowGround(this, W, H, rnd);
    const water = this.water(), wet = [...m.river.map(p => ({ ...p, k: 1 })), ...m.ponds.map(p => ({ x: p.x, y: p.y, k: (p.r + 14) / 118 }))];
    for (const p of wet) stamp(path[0], p.x, p.y, 1.12 * p.k, -8.3e5).setTint(0xf2e4c0);
    for (const p of wet) this.add.image(p.x, p.y, water).setScale(0.98 * p.k).setDepth(-8.2e5);
    const laid: Pt[] = [];
    for (const l of m.roads) for (const p of l) {
      if (laid.some(q => Math.hypot(q.x - p.x, q.y - p.y) < 34)) continue;
      laid.push(p); if (!m.bridge || Math.hypot(p.x - m.bridge.x, p.y - m.bridge.y) > 165) stamp(rnd.pick(path), p.x, p.y, rnd.realInRange(0.58, 0.68), -8e5, 0.95);
    }

    const prop = (key: string, x: number, y: number, s: number, flip = false) => this.add.image(x, y, snowed(this, key)).setOrigin(0.5, FOOT).setScale(s).setFlipX(flip).setDepth(y);
    const th = this.theme.theme, of = (a: string[], k: number) => a[Math.floor(k * a.length) % a.length];
    for (const p of m.props) {
      const key = p.kind === 'tree' ? of(th.trees, p.pick) : p.kind === 'plant' ? of(th.plants, p.pick) : p.kind === 'log' ? of(th.logs, p.pick) : p.kind === 'house' ? p.pick < 0.5 ? 'mh_prop_leaf_cottage' : 'mh_b2_prop_mushroom_cottage'
        : p.kind === 'kitchen' ? advKey('kitchen') : p.kind === 'well' ? 'mh_b2_prop_wishing_well' : p.kind === 'gate' ? advKey('gate') : p.kind === 'lamp' ? 'mh_prop_garden_lantern' : p.kind === 'lily' ? 'mh_prop_lily_pad_cluster' : 'mh_prop_cattail_reeds';
      const im = prop(key, p.x, p.y, p.scale, p.kind !== 'gate' && p.kind !== 'kitchen' && p.flip); if (p.kind === 'lily') im.setDepth(-8.1e5);
      if (p.kind === 'house') { this.houses.push(im); this.lamps.push({ x: p.x, y: p.y - 70, r: 250 }); }
      if (p.kind === 'kitchen') this.lamps.push({ x: p.x, y: p.y - 60, r: 240, color: 0xffb060 });
      if (p.kind === 'lamp') this.lamps.push({ x: p.x, y: p.y - 60, r: 150 });
    }
    const broken = !!m.cut && !this.trip.made[m.tasks.findIndex(x => x.kind === 'bridge')];
    if (m.bridge) this.bridge = this.add.image(m.bridge.x, m.bridge.y + 96, snowed(this, broken ? advKey('bridge_broken') : 'mh_prop_wooden_bridge')).setOrigin(0.5, FOOT).setScale(1.55).setDepth(-7e5);
    this.nav = broken ? m.cut! : m.nav;

    this.ring = this.add.graphics().setDepth(TOP); this.arrow = this.add.graphics().setDepth(TOP);
    this.arrow.fillStyle(0x4a3350, 1).fillTriangle(-19, -22, -19, 22, 25, 0).fillStyle(0xffd65a, 1).fillTriangle(-13, -13, -13, 13, 14, 0).setVisible(false);
    m.tasks.forEach((task, i) => this.layTask(task, i));

    // the team comes up the road from the gate, or stands where it was left
    const at = this.trip.pos ? this.nav.nearestOpen({ x: this.trip.pos[0], y: this.trip.pos[1] }) : m.start, art = this.leadArt();
    const way = this.trip.pos ? [m.start, ...this.nav.find(m.start, at), at] : [{ x: m.entry.x, y: H - 60 }, m.start];
    for (let i = 1; i < way.length; i++) for (let k = 0, [a, b] = [way[i - 1], way[i]], n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 8)); k < n; k++) this.trail.push({ x: a.x + (b.x - a.x) * k / n, y: a.y + (b.y - a.y) * k / n });
    const mochi = (p: Pt, id: string, h: number, max: number) => new PixelMochi(this, p.x, p.y, id, petFitScale(id, h, max), !this.reduce);
    this.lead = mochi(at, art, 96, 0.9);
    this.crewArt().forEach((id, i) => this.team.push(mochi(this.spotOf(i), id, 66, 0.62)));
    this.guest = mochi(m.nav.nearestOpen({ x: m.start.x + (m.start.x < W / 2 ? 130 : -130), y: m.start.y + 40 }), VISITORS[this.trip.npc].art, 92, 0.85);
    m.folk.forEach((p, i) => this.folk.push(mochi(p, this.folkArt(i % 4), 84, 0.78)));

    this.sky.setHour(hourAt(game.state.clock.simNow)); this.sky.setLamps(this.lamps);
    const cam = this.cameras.main; cam.setBounds(0, 0, W, H).setBackgroundColor(this.theme.theme.sky); this.zoom(); cam.startFollow(this.lead, false, 0.12, 0.12, 0, 40); cam.centerOn(at.x, at.y);
    this.scale.on(Phaser.Scale.Events.RESIZE, this.zoom, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, this.zoom, this));
    this.scene.launch('AdvHud');
    void CloudScene.of(this).reveal();
    if (!this.trip.pos) this.time.delayedCall(1300, () => { if (!this.over && !this.leaving) { this.guest.cheer(); this.hud.say(`${VISITORS[this.trip.npc].name}: ${TASKS[m.tasks[0].kind].ask}`); } });
  }
  private zoom(): void { const cam = this.cameras.main; cam.setZoom(Phaser.Math.Clamp(Math.min(cam.width, cam.height) / 800, Math.max(cam.width / LAND.w, cam.height / LAND.h, 0.8), 1.4)); }
  private firefly(): string {
    const key = 'mh_firefly'; if (this.textures.exists(key)) return key;
    const g = this.make.graphics({}, false); g.fillStyle(0xffffff, 0.95).fillEllipse(13, 13, 19, 13).fillEllipse(33, 13, 19, 13).lineStyle(2, 0x4a3350, 1).strokeEllipse(13, 13, 19, 13).strokeEllipse(33, 13, 19, 13);
    g.fillStyle(0x4a3350, 1).fillCircle(23, 25, 14).fillStyle(0xffd21a, 1).fillCircle(23, 27, 10.5).fillStyle(0xfff9c4, 1).fillCircle(20, 24, 4); g.generateTexture(key, 46, 42); g.destroy(); return key;
  }
  /** The river's ground, soft at the rim. */
  private water(): string {
    const key = `mh_blob_${WATER}_water`; if (this.textures.exists(key)) return key;
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!;
    g.fillStyle = g.createPattern(this.textures.get(`mh_tile_${WATER}_accent`).getSourceImage() as HTMLImageElement, 'repeat')!; g.fillRect(0, 0, 256, 256);
    const q = g.createRadialGradient(128, 128, 78, 128, 128, 124); q.addColorStop(0, '#000'); q.addColorStop(1, 'transparent');
    g.globalCompositeOperation = 'destination-in'; g.fillStyle = q; g.fillRect(0, 0, 256, 256); this.textures.addCanvas(key, c); return key;
  }

  // ---------------------------------------------------------------- things to do
  private layTask(task: AdvTask, i: number): void {
    const def = TASKS[task.kind], calm = this.reduce;
    task.items.forEach((p, k) => {
      const done = !!(this.trip.got[i] & (1 << k)), extra: Img[] = []; let obj: Thing['obj'];
      const bob = (o: Img, by: number, ms: number) => { if (!calm) this.tweens.add({ targets: o, y: o.y - by, duration: ms, yoyo: true, repeat: -1, ease: 'Sine.InOut' }); };
      const mark = (y: number) => { const b = this.add.image(p.x, p.y + y, advKey('bang')).setScale(1.1).setDepth(TOP - 10); bob(b, 10, 560); extra.push(b); };
      const glow = (color: number, r: number, a: number) => extra.push(this.add.image(p.x, p.y - 22, 'mh_soft_glow').setTint(color).setBlendMode(Phaser.BlendModes.ADD).setAlpha(a).setDisplaySize(r, r).setDepth(p.y - 1));
      if (def.how === 'touch') {
        glow(0xfff2b0, 130, 0.55); const key = task.kind === 'gems' ? advKey('gem') : task.kind === 'soup' ? iconKey(FOOD[k % FOOD.length]) : advKey('planks'), im = this.add.image(p.x, p.y, key).setOrigin(0.5, 0.86).setDepth(p.y);
        im.setScale((task.kind === 'soup' ? 66 : 84) / im.width); bob(im, 9, 640 + k * 40); obj = im;
      } else if (def.how === 'moving') {
        obj = this.add.image(p.x, p.y, 'mh_soft_glow').setTint(0xffe23a).setDisplaySize(104, 104).setDepth(TOP - 5); extra.push(this.add.image(p.x, p.y, this.firefly()).setDepth(TOP - 4));
      } else if (def.how === 'follow') {
        const id = VISITORS[this.trip.npc].art; obj = new PixelMochi(this, p.x, p.y, id, petFitScale(id, 58, 0.55), !calm); if (!done) mark(-92);
      } else {
        const lantern = task.kind === 'lanterns', garden = task.kind === 'garden', parcel = task.kind === 'parcels', key = lantern ? 'mh_prop_garden_lantern' : garden ? 'mh_prop_tulip_cluster' : 'mh_prop_picnic_basket';
        const im = this.add.image(parcel ? p.x + 74 : p.x, p.y + (parcel ? 6 : 0), snowed(this, key)).setOrigin(0.5, FOOT).setScale(lantern ? 0.68 : garden ? 0.56 : 0.32).setDepth(p.y); obj = im;
        if (parcel) im.setVisible(done); else if (!done) im.setTint(lantern ? 0x8d86a0 : 0xb9a878);
        if (!done) mark(lantern ? -150 : garden ? -112 : -96); else if (lantern) { this.lamps.push({ x: p.x, y: p.y - 62, r: 230 }); this.halo(p.x, p.y - 62); }
      }
      this.things.push({ task: i, item: k, kind: task.kind, x: p.x, y: p.y, obj, extra, done, held: 0, turn: k * 1.7 });
      if (!done) return;
      extra.forEach(o => o.destroy());
      if (def.how === 'touch' || def.how === 'moving') obj.destroy();
      if (def.how === 'follow') { if (this.trip.made[i]) this.settle(obj as PixelMochi, task, k); else this.kids.push(obj as PixelMochi); }
    });
    if (!task.goal) { this.flags.push(null); return; }
    const bridge = task.kind === 'bridge', f = this.add.image(bridge ? this.map.bridge!.x : task.goal.x, task.goal.y - (bridge ? 150 : 330), advKey('bang')).setScale(1.7).setDepth(TOP - 10).setVisible(false);
    if (!calm) this.tweens.add({ targets: f, y: f.y - 16, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    this.flags.push(f);
    if (task.kind === 'roof' && !this.trip.made[i]) this.houses[task.house]?.setTint(0xcbbfb4).setAngle(-3);
  }
  /** A little one stands at its door. */
  private settle(kid: PixelMochi, task: AdvTask, k: number): void { kid.setPosition(task.goal!.x - 60 + k * 44, task.goal!.y + 26 + (k % 2) * 22); kid.step(0, 0); }
  private near(x: number, y: number): number { return Math.hypot(this.lead.x - x, (this.lead.y - y) * 1.15); }
  private found(t: Thing): void {
    if (!gather(game.state, this.map, t.task, t.item)) return;
    t.done = true; t.extra.forEach(o => { this.tweens.killTweensOf(o); o.destroy(); }); const o = t.obj;
    if (t.kind === 'kids') { this.kids.push(o as PixelMochi); (o as PixelMochi).cheer(); this.pop('mh_fx_heart', o.x, o.y - 70); }
    else if (TASKS[t.kind].how === 'near') {
      const im = o as Img, s = im.scale; im.clearTint().setVisible(true); this.pop(t.kind === 'garden' ? 'mh_fx_petal' : 'mh_fx_sparkle', im.x, im.y - 60);
      if (t.kind === 'lanterns') { this.lamps.push({ x: t.x, y: t.y - 62, r: 230 }); this.sky.setLamps(this.lamps); this.halo(t.x, t.y - 62); }
      if (!this.reduce) this.tweens.add({ targets: im, scale: { from: s * 0.8, to: s }, duration: 260, ease: 'Back.Out' });
    } else { this.tweens.killTweensOf(o); this.pop('mh_fx_sparkle', o.x, o.y - 20); this.tweens.add({ targets: o, x: this.lead.x, y: this.lead.y - 90, scale: 0, duration: 260, ease: 'Quad.In', onComplete: () => o.destroy() }); }
    sfx(this, t.kind === 'gems' ? 'mh_k_coin' : t.kind === 'kids' ? 'mh_sfx_pet_affection' : 'mh_k_gather', 0.55); this.lead.cheer(); this.keep();
    if (gathered(this.trip, this.map, t.task) && this.map.tasks[t.task].goal) this.hud.say(`${TASKS[t.kind].make!}!`);
    this.after(t.task);
  }
  private halo(x: number, y: number): void { this.add.image(x, y, 'mh_soft_glow').setTint(0xffd98a).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.6).setDisplaySize(190, 190).setDepth(y + 80); }
  /** The final job of a task is finished (its little game was won, or the little ones are home). */
  finishJob(i: number): void {
    if (!makeJob(game.state, this.map, i)) return;
    const task = this.map.tasks[i], goal = task.goal!;
    if (task.kind === 'bridge') { this.nav = this.map.nav; this.bridge?.setTexture(snowed(this, 'mh_prop_wooden_bridge')); for (const d of [-90, 0, 90]) this.pop('mh_fx_sparkle', this.map.bridge!.x + d, this.map.bridge!.y - 20); }
    if (task.kind === 'roof') { const h = this.houses[task.house]; if (h) { h.clearTint().setAngle(0); this.pop('mh_fx_sparkle', h.x, h.y - 200); if (!this.reduce) this.tweens.add({ targets: h, scaleY: { from: h.scaleY * 0.9, to: h.scaleY }, duration: 320, ease: 'Back.Out' }); } }
    if (task.kind === 'kids') { const own = this.things.filter(t => t.task === i); own.forEach(t => { this.settle(t.obj as PixelMochi, task, t.item); (t.obj as PixelMochi).cheer(); this.pop('mh_fx_heart', t.obj.x, t.obj.y - 70); }); this.kids = this.kids.filter(k => !own.some(t => t.obj === k)); }
    if (task.kind === 'soup') for (const d of [-40, 40]) this.pop('mh_fx_heart', goal.x + d, goal.y - 160);
    this.lead.cheer(); this.keep(); this.after(i);
  }
  private after(i: number): void {
    if (!taskDone(this.trip, this.map, i)) return;
    sfx(this, 'mh_k_ding', 0.7); [...this.folk, this.guest].forEach(f => f.cheer());
    if (!allDone(this.trip, this.map) || this.over) return;
    this.over = true;
    // paid at once; the window only shows it
    const p = finishTrip(game.state); game.commit(); game.save();
    this.time.delayedCall(this.reduce ? 500 : 1300, () => { sfx(this, 'mh_sfx_discover', 0.7); [this.lead, ...this.team, ...this.folk, this.guest].forEach(f => f.cheer()); if (p) this.hud.awards(p); else void this.leave(); });
  }
  private pop(key: string, x: number, y: number): void {
    if (!this.textures.exists(key)) return;
    const s = this.add.sprite(x, y, key, 0).setDepth(TOP); if (this.anims.exists(`a_${key}`)) s.play(`a_${key}`);
    this.tweens.add({ targets: s, y: y - 44, alpha: { from: 1, to: 0 }, duration: 900, ease: 'Quad.Out', onComplete: () => s.destroy() });
  }
  private keep(): void { if (game.state.adv.trip !== this.trip) return; this.trip.pos = [Math.round(this.lead.x), Math.round(this.lead.y)]; game.save(); }
  /** What the card says about each task. */
  lines(): { text: string; done: boolean }[] {
    return this.map.tasks.map((t, i) => { const d = TASKS[t.kind], n = bits(this.trip.got[i]); return { done: taskDone(this.trip, this.map, i), text: n < t.items.length ? `${d.find} ${n}/${t.items.length}` : d.make ?? d.find }; });
  }
  get title(): string { return villageName(this.trip.village); }

  // ---------------------------------------------------------------- every frame
  private spotOf(i: number): Pt { const T = this.trail; return T[Math.max(0, T.length - 1 - (i + 1) * 7)] ?? { x: this.map.start.x, y: this.map.start.y }; }
  update(time: number, delta: number): void {
    if (time - this.lastTick > 250) { this.lastTick = time; game.tick(); this.sky.setHour(hourAt(game.state.clock.simNow)); }
    this.sky.update(time, this.cameras.main.worldView);
    if (this.leaving) return;
    if (game.saveNo !== this.saveNo || (!this.over && game.state.adv.trip !== this.trip)) { this.over = true; void this.leave(); return; }   // another device's save took over
    const dt = Math.min(delta, 50) / 1000, w = this.over ? { x: 0, y: 0 } : this.hud.way(), L = this.lead; let mx = 0, my = 0;
    if (w.x || w.y) {
      const s = SPEED * dt * Math.hypot(w.x, w.y), a = Math.atan2(w.y, w.x);
      // slide along whatever is in the way instead of stopping at it
      for (const turn of [0, 0.5, -0.5, 1, -1, 1.35, -1.35]) {
        const k = turn ? s * (Math.cos(turn) + 0.15) : s, x = L.x + Math.cos(a + turn) * k, y = L.y + Math.sin(a + turn) * k;
        if (this.nav.isOpen(x, y)) { mx = x - L.x; my = y - L.y; L.setPosition(x, y); break; }
      }
      const e = this.trail[this.trail.length - 1]; if (Math.hypot(e.x - L.x, e.y - L.y) >= 8) { this.trail.push({ x: L.x, y: L.y }); if (this.trail.length > 500) this.trail.splice(0, 250); }
      if (mx || my) this.steps(time);
    }
    L.step(mx, my);
    [...this.team, ...this.kids].forEach((f, i) => {
      const p = this.spotOf(i), d = Math.hypot(p.x - f.x, p.y - f.y); if (d < 3) { f.step(0, 0); return; }
      const k = Math.min(1, SPEED * (d > 140 ? 2.2 : 1.15) * dt / d); f.step(p.x - f.x, p.y - f.y); f.setPosition(f.x + (p.x - f.x) * k, f.y + (p.y - f.y) * k);
    });
    this.look(time, dt);
    if (time - this.lastPos > 3000) { this.lastPos = time; if (!this.over) this.trip.pos = [Math.round(L.x), Math.round(L.y)]; }
  }
  /** Water Mochi leave bubbles, the fiery rarities leave sparks. */
  private steps(time: number): void {
    if (this.reduce || time - this.stepAt < 260) return;
    this.stepAt = time; const m = game.state.mochi[this.trip.lead], { x, y } = this.lead, R = Phaser.Math.Between; if (!m) return;
    if (m.tier >= 5 && m.tier <= 8) { const g = this.add.image(x + R(-20, 20), y - 6, 'mh_soft_glow').setTint([0xb060ff, 0xff7a2a, 0xffe14a, 0xa0c8ff][m.tier - 5]).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(44, 44).setDepth(y - 2); this.tweens.add({ targets: g, y: g.y - 34, alpha: 0, scale: 0, duration: 620, onComplete: () => g.destroy() }); }
    else if (m.biome === 'tide_lagoon' || m.biome === 'petal_creek') { const b = this.add.circle(x + R(-24, 24), y - 8, R(4, 8), 0xd8f4ff, 0.7).setStrokeStyle(2, 0xffffff, 0.9).setDepth(y - 2); this.tweens.add({ targets: b, y: b.y - 40, alpha: 0, duration: 760, onComplete: () => b.destroy() }); }
  }
  private look(time: number, dt: number): void {
    const g = this.ring.clear(), cut = this.nav === this.map.cut; let bx = 0, by = 0, far = Infinity; this.job = -1;
    const aim = (x: number, y: number) => { const d = this.near(x, y); if (d < far) { far = d; bx = x; by = y; } };
    if (!this.over) {
      for (const t of this.things) {
        if (t.done) continue;
        const how = TASKS[t.kind].how; let { x, y } = t;
        if (how === 'moving') {
          const a = time / 1000 * (this.reduce ? 0.3 : 0.9) + t.turn; x += Math.sin(a) * 100; y += Math.sin(a * 1.7 + 1) * 62;
          (t.obj as Img).setPosition(x, y - 46).setAlpha(0.8 + 0.2 * Math.sin(time / 170 + t.turn)); t.extra[0].setPosition(x, y - 46);
        }
        if (!cut || t.kind === 'bridge') aim(x, y);   // what lies over the broken bridge is not pointed at yet
        const d = this.near(x, y);
        if (how === 'near') {
          if (d >= 112) { t.held = Math.max(0, t.held - dt * 2); continue; }
          t.held += dt; g.lineStyle(12, 0x4a3350, 0.35).strokeCircle(t.x, t.y - 34, 54).lineStyle(10, 0xffd65a, 1).beginPath().arc(t.x, t.y - 34, 54, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, t.held / 0.95)).strokePath();
          if (t.held >= 0.95) this.found(t);
        } else if (d < (how === 'moving' ? 84 : how === 'follow' ? 92 : 66)) this.found(t);
      }
      this.map.tasks.forEach((t, i) => {
        const ready = !this.over && !!t.goal && !this.trip.made[i] && gathered(this.trip, this.map, i); this.flags[i]?.setVisible(ready); if (!ready) return;
        aim(t.goal!.x, t.goal!.y); if (this.near(t.goal!.x, t.goal!.y) >= 125) return;
        if (TASKS[t.kind].game) this.job = i; else this.finishJob(i);
      });
    }
    const on = Number.isFinite(far) && far > 260; this.arrow.setVisible(on);
    if (on) { const a = Math.atan2(by - this.lead.y, bx - this.lead.x), r = 118 + (this.reduce ? 0 : 7 * Math.sin(time / 180)); this.arrow.setPosition(this.lead.x + Math.cos(a) * r, this.lead.y - 40 + Math.sin(a) * r * 0.85).setRotation(a); }
  }

  // ---------------------------------------------------------------- going home
  /** Back to the map. The adventure stays open unless it was finished or given up. */
  async leave(giveUp = false): Promise<void> {
    if (this.leaving) return;
    this.leaving = true;
    if (game.state.adv.trip === this.trip) { if (giveUp) { leaveTrip(game.state); game.commit(); game.save(); } else this.keep(); }
    await CloudScene.of(this).cover(biomeDef(game.biome).name);
    const s = this.scene, world = s.get('World'), hud = s.get('Hud'), tiles = biomeDef(game.biome).tiles;
    s.stop('AdvHud'); s.wake('World'); s.wake('Hud'); s.stop();
    this.game.events.once(Phaser.Core.Events.POST_RENDER, () => { dropOtherGround(world, tiles); hud.events.emit('adventure-over'); });
  }
}
