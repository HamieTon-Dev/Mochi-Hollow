import { ovalRing } from '../core/ovals.ts';
import Phaser from 'phaser';
import { PixelMochi } from '../core/pixelMochi.ts';
import type { Activity } from '../game/economy.ts';
import { seenActivityAt, strolling, tastes, type Desire } from '../game/daytime.ts';
import type { JobAction } from '../data/workstations.ts';
import type { NavGrid, Pt } from './nav.ts';
import { Reader } from './readerGecko.ts';

// The VISUAL side of a Mochi. The economy decides what a Mochi is doing
// (its seeded rhythm; naps last longer at night, see game/daytime.ts) and pays for work by time; this agent only
// walks there and acts it out. Rewards never wait on animations.

export type Seat = { x: number; y: number; depth?: number; action?: JobAction; motion?: 'scrub' | 'hammer' | 'tug'; fx?: string; stationId?: string; /** On or in a prop (pool, bed): walk up to it, then hop in. */ inside?: boolean };
export type AgentWorld = {
  nav: NavGrid;
  simNow(): number;
  /** Where this Mochi should be for the activity, or null to wander near home. */
  seatFor(agent: MochiAgent, act: Activity): Seat | null;
  wanderPoint(near: Pt): Pt;
  /** Where a strolling Mochi goes next: what this Mochi itself feels like. `last`: where it has just been. */
  sight(agent: MochiAgent, last?: Sight): Sight;
  fx(key: string, x: number, y: number, opts?: { scale?: number; rise?: number; depth?: number; tint?: number }): void;
  /** ReaderGecko: is he one of the builders of something right now? */
  builds(agent: MochiAgent): boolean;
  /** ReaderGecko: where he sits down to read next. */
  readSpot(agent: MochiAgent, last?: Sight): Sight;
  reduceMotion: boolean;
};

/** `look`: what it turns to once it stands there. `id`: which decoration. `who`: the friend it visits. */
export type Sight = Pt & { kind: Desire; look?: Pt; id?: string; who?: MochiAgent };
/** How long a strolling Mochi stays where it went, in seconds. A calm one stays up to half as long again. Nothing has to move the whole time (owner). */
const STAY: Record<Desire, [number, number]> = { decor: [12, 26], eggs: [10, 22], friend: [12, 28], spot: [24, 48], roam: [6, 14] };
export type AgentInfo = { uid: string; seed: number; art: string; tier: number; ghost?: boolean; /** ReaderGecko: he reads, and builds only when no other Mochi can. */ reader?: boolean };
/** How long ReaderGecko stays with his book at one place, in seconds. */
const READS: [number, number] = [120, 300];

const FX_FOR: Record<JobAction, string> = {
  harvest: 'mh_fx_leaf', gather: 'mh_fx_nectar', garden: 'mh_fx_petal', craft: 'mh_fx_sparkle', bake: 'mh_fx_sparkle',
  fish: 'mh_fx_bubble', mine: 'mh_fx_sparkle', refine: 'mh_fx_glow', stargaze: 'mh_fx_sparkle',
};

export class MochiAgent {
  readonly view: PixelMochi;
  activity: Activity | 'travel' | 'wander' = 'wander';
  private target: Activity | 'stroll' | 'read' | null = null;
  private book?: Reader;
  private seat: Seat | null = null;
  private nextThink = 0;
  /** Each stroll has its own number, so an older one can never walk on beside a newer one. */
  private strollRun = 0;
  /** What it feels like on its stroll, and whether it has settled down at its own spot. */
  private mood: Desire | null = null;
  private settled = false;
  private poseTimer?: Phaser.Time.TimerEvent;
  private rand: Phaser.Math.RandomDataGenerator;
  ring?: Phaser.GameObjects.Image;

  readonly scene: Phaser.Scene;
  readonly world: AgentWorld;
  info: AgentInfo;
  constructor(scene: Phaser.Scene, world: AgentWorld, info: AgentInfo, at: Pt, scale: number, tierColor: number) {
    this.scene = scene; this.world = world; this.info = info;
    this.rand = new Phaser.Math.RandomDataGenerator([info.uid]);
    this.view = new PixelMochi(scene, at.x, at.y, info.art, scale, !world.reduceMotion);
    if (info.reader) this.book = new Reader(scene, this.view.sprite, () => this.rand.frac(), world.reduceMotion);
    // rarity ring under the feet: readable at a distance even with placeholder art
    this.ring = ovalRing(scene, 0, -2, scale, tierColor, 0.9);
    this.view.addAt(this.ring, 0);
    // Phaser measures a sized container's tap area from its top-left corner, not from the feet
    this.view.setInteractive({ useHandCursor: true, hitArea: new Phaser.Geom.Rectangle(this.view.displayOriginX - 40 * scale, this.view.displayOriginY - 110 * scale, 80 * scale, 115 * scale), hitAreaCallback: Phaser.Geom.Rectangle.Contains });
    // stagger first decisions so a crowd never moves in unison
    this.nextThink = scene.time.now + this.rand.between(200, 4000);
  }

  get x() { return this.view.x; }
  get y() { return this.view.y; }

  /** Called every frame by the world; decisions happen at most once a second. */
  update(now: number): void {
    if (this.called || now < this.nextThink) return;
    this.nextThink = now + 1000 + this.rand.between(0, 400);
    if (this.book) { const want = this.world.builds(this) ? 'work' : 'read'; if (want !== this.target) void (want === 'read' ? this.read() : this.go('work')); return; }
    const t = this.world.simNow(), want = strolling(this.info.seed, t) ? 'stroll' : seenActivityAt(this.info.seed, t).act;
    if (want !== this.target) void (want === 'stroll' ? this.stroll() : this.go(want));
  }
  /** Out exploring the town (owner, 2026-12-22). Its work is paid as always: rewards never depend on where a Mochi stands. */
  get strolls(): boolean { return this.target === 'stroll'; }
  /** ReaderGecko sits with his book. */
  get reads(): boolean { return this.target === 'read' && this.settled; }
  /** ReaderGecko is out for his book (walking to a place, or reading there), not building. */
  get outReading(): boolean { return this.target === 'read'; }
  /** What it feels like on its stroll: null while it makes up its mind, or when it is not out. */
  get strollMood(): Desire | null { return this.target === 'stroll' ? this.mood : null; }
  /** A friend has come to stand beside it: it turns to them, unless it is busy or has sat down. */
  greet(from: Pt): void { if (this.target === 'stroll' && this.activity === 'wander' && !this.settled) this.lookAt(from); }
  private lookAt(p: Pt): void { const dx = p.x - this.view.x, dy = p.y - this.view.y; this.view.face(Math.abs(dx) > Math.abs(dy) * 1.2 ? dx > 0 ? 'east' : 'west' : dy > 0 ? 'south' : 'north'); }

  /** The concert calls this Mochi to a place in the crowd; null sends it back to its day. Nothing of its work waits for that: rewards never depend on where a Mochi stands. */
  call(p: { x: number; y: number } | null): void {
    if (!p) { if (this.called) { this.called = null; this.atShow = false; this.view.sprite.y = 0; this.view.sprite.angle = 0; this.replan(); } return; }
    this.called = p; this.atShow = false; this.target = null; this.endPose(); this.view.stop();
    this.scene.time.delayedCall(this.rand.between(0, 5000), async () => {
      if (this.called !== p || !this.view.active) return;
      if (this.book?.down) { await this.book.stand(); if (this.called !== p || !this.view.active) return; }
      this.activity = 'travel';
      const path = this.world.nav.find({ x: this.view.x, y: this.view.y }, p), far = path.reduce((a, q, i) => a + Math.hypot(q.x - (i ? path[i - 1].x : this.view.x), q.y - (i ? path[i - 1].y : this.view.y)), 0);
      const ok = await this.view.walkPath(path, Math.min(260, Math.max(95, far / 14)));   // nobody misses the first song
      if (ok && this.called === p && this.view.active) { this.activity = 'wander'; this.atShow = true; this.view.face('north'); }
    });
  }
  private called: { x: number; y: number } | null = null;
  /** Standing in the crowd. */
  atShow = false;

  /** Force a re-plan (e.g. home station changed). */
  replan(): void { if (this.target === 'stroll' || this.target === 'read') return; this.target = null; this.nextThink = 0; }   // a stroll needs no station, and neither does a book: they go on

  private async go(act: Activity): Promise<void> {
    this.target = act;
    this.endPose();
    this.view.stop();
    if (this.book?.down) { await this.book.stand(); if (this.target !== act || !this.view.active) return; this.settled = false; this.view.face('south'); }
    const seat = this.world.seatFor(this, act);
    this.seat = seat;
    // small hesitation: each Mochi "decides" at its own moment
    await new Promise(r => this.scene.time.delayedCall(this.rand.between(0, 2500), r));
    if (this.target !== act || !this.view.active) return;
    this.activity = 'travel';
    const dest = seat ?? this.world.wanderPoint({ x: this.view.x, y: this.view.y });
    const path = this.world.nav.find({ x: this.view.x, y: this.view.y }, dest);
    if (seat?.inside) path.push({ x: seat.x, y: seat.y });
    const far = path.reduce((a, p, i) => a + Math.hypot(p.x - (i ? path[i - 1].x : this.view.x), p.y - (i ? path[i - 1].y : this.view.y)), 0);
    const speed = (62 + this.rand.between(-10, 14)) * Math.min(1.8, Math.max(1, far / 800));   // the wide maps: a long way is walked faster
    const ok = await this.view.walkPath(path, this.world.reduceMotion ? speed * 0.7 : speed);
    if (!ok || this.target !== act) return;
    this.activity = seat ? act : 'wander';
    if (seat) this.pose(act, seat); else this.idleWander(act);
  }

  private wait(ms: number): Promise<void> { return new Promise(r => this.scene.time.delayedCall(ms, r)); }
  /** A way there that is not a ruler line: a longer walk bends a little to one side. `second` begins at the bend. */
  private way(to: Pt): { first: Pt[]; second: Pt[] } {
    const v = this.view, from = { x: v.x, y: v.y }, nav = this.world.nav, dx = to.x - from.x, dy = to.y - from.y, d = Math.hypot(dx, dy);
    if (d > 320) {
      const k = this.rand.realInRange(0.35, 0.65), bend = this.rand.pick([-1, 1]) * Math.min(150, d * this.rand.realInRange(0.07, 0.16));
      const via = { x: from.x + dx * k - dy / d * bend, y: from.y + dy * k + dx / d * bend };
      if (nav.isOpen(via.x, via.y)) return { first: nav.find(from, via), second: nav.find(via, to) };
    }
    return { first: nav.find(from, to), second: [] };
  }
  /** A stroll (owner, 2026-12-22): this Mochi follows what it feels like. It walks to a place it fancies, stays there a good while,
   *  then feels like something else. Hearts at a decoration. It is seen only: its work is paid as always. */
  private async stroll(): Promise<void> {
    const run = ++this.strollRun, v = this.view, calm = tastes(this.info.seed).calm;
    const mine = () => this.target === 'stroll' && this.strollRun === run && v.active;
    this.target = 'stroll'; this.seat = null; this.mood = null; this.settled = false; this.endPose(); v.stop(); v.clearPose();
    await this.wait(this.rand.between(0, 2500));
    let last: Sight | undefined;
    while (mine()) {
      const to = this.world.sight(this, last), { first, second } = this.way(to), path = [...first, ...second];
      last = to; this.mood = to.kind;
      const far = path.reduce((a, p, i) => a + Math.hypot(p.x - (i ? path[i - 1].x : v.x), p.y - (i ? path[i - 1].y : v.y)), 0);
      const speed = (56 - 12 * calm + this.rand.between(-4, 4)) * Math.min(1.6, Math.max(1, far / 1100)) * (this.world.reduceMotion ? 0.7 : 1);   // an easy pace; a long way a little faster
      this.activity = 'travel';
      let ok = await v.walkPath(first, speed);
      if (ok && mine() && second.length) {
        if (this.rand.frac() < 0.45) {   // it stops on the way and looks about
          this.activity = 'wander'; v.face(this.rand.pick(['south', 'east', 'west'] as const));
          await this.wait(this.rand.between(1200, 3000)); if (!mine()) return;
          this.activity = 'travel';
        }
        ok = await v.walkPath(second, speed);
      }
      if (!mine()) return;
      this.activity = 'wander';
      if (!ok) { await this.wait(2500); continue; }
      await this.chill(to, mine, calm);
    }
  }
  /** ReaderGecko's day (owner, 2026-12-22): he walks to a decoration with water or a wind chime, sits down beside it, never on it, and reads a good long while.
   *  His eyes follow the lines and he turns the pages (world/readerGecko.ts). Then he gets up and goes on to another such place. */
  private async read(): Promise<void> {
    const run = ++this.strollRun, v = this.view, book = this.book!;
    const mine = () => this.target === 'read' && this.strollRun === run && v.active;
    this.target = 'read'; this.seat = null; this.mood = null; this.endPose(); v.stop();
    if (book.down) { await book.stand(); if (!mine()) return; v.face('south'); }
    this.settled = false; v.clearPose();
    await this.wait(this.rand.between(0, 2500));
    let last: Sight | undefined;
    while (mine()) {
      const to = this.world.readSpot(this, last), { first, second } = this.way(to); last = to;
      this.activity = 'travel';
      const ok = await v.walkPath([...first, ...second], (50 + this.rand.between(-4, 4)) * (this.world.reduceMotion ? 0.7 : 1));
      if (!mine()) return;
      this.activity = 'wander';
      if (!ok) { await this.wait(2500); continue; }
      if (to.look) v.face(to.look.x < v.x ? 'west' : 'east');   // he sits turned to the water or the chime
      v.clearPose(); this.settled = true;
      if (!await book.sit() || !mine()) return;
      book.read();
      await this.wait(this.rand.between(READS[0] * 1000, READS[1] * 1000));
      if (!mine()) return;
      await book.stand(); if (!mine()) return;
      this.settled = false; v.face('south');
      await this.wait(this.rand.between(1500, 4000));
    }
  }
  /** Staying where it went. Mostly it just stands and looks. */
  private async chill(to: Sight, mine: () => boolean, calm: number): Promise<void> {
    const v = this.view, s = v.baseScale, time = this.scene.time, quiet = this.world.reduceMotion;
    const until = time.now + this.rand.between(STAY[to.kind][0] * 1000, STAY[to.kind][1] * 1000) * (1 + calm * 0.5);
    const heart = () => this.world.fx('mh_fx_heart', v.x + this.rand.between(-10, 10), v.y - 110 * s, { scale: 0.6, rise: 40 });
    if (to.look) this.lookAt(to.look);
    if (to.who) to.who.greet({ x: v.x, y: v.y });
    if (to.kind === 'spot') {   // its own place: it settles down
      this.settled = true; v.face('south'); v.clearPose();
      if (quiet) v.sprite.setScale(s * 1.06, s * 0.88);
      else this.scene.tweens.chain({ targets: v.sprite, tweens: [{ scaleX: s * 1.06, scaleY: s * 0.88, duration: 600, ease: 'Sine.Out' }, { scaleY: s * 0.85, duration: 2200, yoyo: true, repeat: -1, ease: 'Sine.InOut' }] });
    }
    let first = true;
    while (mine() && time.now < until) {
      await this.wait(Math.max(400, Math.min(until - time.now, first ? this.rand.between(900, 1800) : this.rand.between(3500, 7500))));
      if (!mine()) return;
      if (time.now >= until && !first) break;
      if (to.kind === 'decor') heart();
      else if (to.kind === 'eggs') { if (first || this.rand.frac() < 0.35) { if (quiet || this.rand.frac() < 0.5) heart(); else v.cheer(); } }
      else if (to.kind === 'friend' && to.who) {
        if (Math.hypot(to.who.x - v.x, to.who.y - v.y) > 210) break;   // the friend has gone on its way
        this.lookAt(to.who); if (first || this.rand.frac() < 0.3) heart();
      } else if (to.kind === 'roam' && !first) v.face(this.rand.pick(['south', 'east', 'west'] as const));
      first = false;
    }
    if (this.settled && mine()) { this.settled = false; v.clearPose(); v.face('south'); }
  }

  private idleWander(act: Activity): void {
    this.poseTimer = this.scene.time.delayedCall(this.rand.between(5000, 14000), async () => {   // it stands a while between little walks
      if (this.target !== act) return;
      const p = this.world.wanderPoint({ x: this.view.x, y: this.view.y });
      await this.view.walkPath(this.world.nav.find({ x: this.view.x, y: this.view.y }, p), 50);
      if (this.target === act) this.idleWander(act);
    });
  }

  /** "Less motion" was switched: it goes on with what it does, now with or without its movements. */
  setMotion(on: boolean): void {
    this.view.setMotion(on);
    if (this.seat && !this.called && !this.book && this.activity === this.target) { this.endPose(); this.pose(this.activity as Activity, this.seat); }
  }
  private endPose(): void { this.poseTimer?.remove(); this.poseTimer = undefined; this.view.depthOverride = null; this.book?.stop(); }

  /** Engine-driven action poses (stand-ins until featured Mochi get drawn job/sleep/bath animations). */
  private pose(act: Activity, seat: Seat): void {
    const v = this.view, s = v.baseScale, sp = v.sprite, tw = this.scene.tweens, calm = this.world.reduceMotion;
    v.clearPose();
    if (seat.depth !== undefined) v.depthOverride = seat.depth;
    const loop = (min: number, max: number, fn: () => void) => {
      const step = () => { if (this.target !== act) return; fn(); this.poseTimer = this.scene.time.delayedCall(this.rand.between(min, max), step); };
      this.poseTimer = this.scene.time.delayedCall(this.rand.between(200, min), step);
    };
    if (act === 'work') {
      v.face(seat.action === 'stargaze' && !seat.motion ? 'north' : 'south');
      v.clearPose();
      const drawn = seat.action !== 'stargaze' && v.playAction('work');
      const fx = seat.fx ?? FX_FOR[seat.action ?? 'harvest'];
      loop(900, 1600, () => {
        if (!calm && !drawn && seat.motion) tw.chain({ targets: sp, tweens: seat.motion === 'scrub'
          ? [-8, 8, -8, 8, 0].map(x => ({ x, angle: x * 0.7, scaleY: x ? s * 0.93 : s, duration: x ? 130 : 160 }))   // back and forth over the washboard
          : seat.motion === 'hammer' ? [{ angle: -12, y: -6, duration: 220, ease: 'Quad.Out' }, { angle: 14, y: 3, scaleY: s * 0.9, duration: 80 }, { angle: -8, y: -3, scaleY: s, duration: 160 }, { angle: 14, y: 3, scaleY: s * 0.9, duration: 80 }, { angle: 0, y: 0, scaleY: s, duration: 180 }]
          : [{ y: -14, scaleY: s * 1.08, angle: 6, duration: 260, ease: 'Quad.Out' }, { y: -5, angle: -6, duration: 320 }, { y: -12, angle: 5, duration: 260 }, { y: 0, scaleY: s, angle: 0, duration: 260, ease: 'Bounce.Out' }] });
        else if (!calm && !drawn) tw.chain({ targets: sp, tweens: [
          { scaleY: s * 0.86, scaleX: s * 1.08, y: 4, angle: this.rand.pick([-6, 6]), duration: 180, ease: 'Quad.Out' },
          { scaleY: s, scaleX: s, y: 0, angle: 0, duration: 260, ease: 'Back.Out' },
        ] });
        if (this.rand.frac() < 0.45) this.world.fx(fx, v.x + this.rand.between(-30, 30), v.y - 60 * s, { scale: 0.7, rise: 50 });
      });
    } else if (act === 'sleep') {
      v.face('south'); v.clearPose();
      const drawnNap = v.playAction('nap');
      if (!drawnNap) sp.setScale(s * 1.1, s * 0.82);
      if (!calm && !drawnNap) tw.add({ targets: sp, scaleY: s * 0.78, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      loop(2200, 3600, () => this.world.fx('mh_fx_sleep', v.x + 22 * s, v.y - 80 * s, { scale: 0.7, rise: 40 }));
    } else if (act === 'rest') {
      v.face('south'); v.clearPose();
      sp.y = 18 * s;   // sits lower: the pool's front rim draws over its body
      const bath = v.playAction('bath');
      if (!calm && !bath) tw.add({ targets: sp, angle: { from: -3, to: 3 }, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      loop(1500, 2800, () => this.world.fx('mh_fx_bubble', v.x + this.rand.between(-26, 26), v.y - 30 * s, { scale: 0.55, rise: 45 }));
    } else {
      // play: hop, spin to a new facing, chase the toy a little
      loop(1400, 2600, () => {
        if (this.rand.frac() < 0.5) v.cheer();
        else v.face(this.rand.pick(['south', 'east', 'west', 'north'] as const));
        if (this.rand.frac() < 0.3) this.world.fx('mh_fx_heart', v.x, v.y - 110 * s, { scale: 0.6, rise: 40 });
      });
    }
  }

  /** Visual reward ping, independent of real crediting. */
  get seatInfo(): Seat | null { return this.seat; }

  destroy(): void { this.endPose(); this.view.destroy(); }
}
