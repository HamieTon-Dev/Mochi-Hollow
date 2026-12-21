import Phaser from 'phaser';
import { PixelMochi } from '../core/pixelMochi.ts';
import type { Activity } from '../game/economy.ts';
import { seenActivityAt } from '../game/daytime.ts';
import type { JobAction } from '../data/workstations.ts';
import type { NavGrid, Pt } from './nav.ts';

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
  fx(key: string, x: number, y: number, opts?: { scale?: number; rise?: number; depth?: number; tint?: number }): void;
  reduceMotion: boolean;
};

export type AgentInfo = { uid: string; seed: number; art: string; tier: number; ghost?: boolean };

const FX_FOR: Record<JobAction, string> = {
  harvest: 'mh_fx_leaf', gather: 'mh_fx_nectar', garden: 'mh_fx_petal', craft: 'mh_fx_sparkle', bake: 'mh_fx_sparkle',
  fish: 'mh_fx_bubble', mine: 'mh_fx_sparkle', refine: 'mh_fx_glow', stargaze: 'mh_fx_sparkle',
};

export class MochiAgent {
  readonly view: PixelMochi;
  activity: Activity | 'travel' | 'wander' = 'wander';
  private target: Activity | null = null;
  private seat: Seat | null = null;
  private nextThink = 0;
  private poseTimer?: Phaser.Time.TimerEvent;
  private rand: Phaser.Math.RandomDataGenerator;
  ring?: Phaser.GameObjects.Ellipse;

  readonly scene: Phaser.Scene;
  readonly world: AgentWorld;
  info: AgentInfo;
  constructor(scene: Phaser.Scene, world: AgentWorld, info: AgentInfo, at: Pt, scale: number, tierColor: number) {
    this.scene = scene; this.world = world; this.info = info;
    this.rand = new Phaser.Math.RandomDataGenerator([info.uid]);
    this.view = new PixelMochi(scene, at.x, at.y, info.art, scale, !world.reduceMotion);
    // rarity ring under the feet: readable at a distance even with placeholder art
    this.ring = scene.add.ellipse(0, -2, 70 * scale, 20 * scale).setStrokeStyle(3, tierColor, 0.9);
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
    const act = seenActivityAt(this.info.seed, this.world.simNow()).act;
    if (act !== this.target) this.go(act);
  }

  /** The concert calls this Mochi to a place in the crowd; null sends it back to its day. Nothing of its work waits for that: rewards never depend on where a Mochi stands. */
  call(p: { x: number; y: number } | null): void {
    if (!p) { if (this.called) { this.called = null; this.atShow = false; this.view.sprite.y = 0; this.view.sprite.angle = 0; this.replan(); } return; }
    this.called = p; this.atShow = false; this.target = null; this.endPose(); this.view.stop();
    this.scene.time.delayedCall(this.rand.between(0, 5000), async () => {
      if (this.called !== p || !this.view.active) return; this.activity = 'travel';
      const path = this.world.nav.find({ x: this.view.x, y: this.view.y }, p), far = path.reduce((a, q, i) => a + Math.hypot(q.x - (i ? path[i - 1].x : this.view.x), q.y - (i ? path[i - 1].y : this.view.y)), 0);
      const ok = await this.view.walkPath(path, Math.min(260, Math.max(95, far / 14)));   // nobody misses the first song
      if (ok && this.called === p && this.view.active) { this.activity = 'wander'; this.atShow = true; this.view.face('north'); }
    });
  }
  private called: { x: number; y: number } | null = null;
  /** Standing in the crowd. */
  atShow = false;

  /** Force a re-plan (e.g. home station changed). */
  replan(): void { this.target = null; this.nextThink = 0; }

  private async go(act: Activity): Promise<void> {
    this.target = act;
    this.endPose();
    this.view.stop();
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

  private idleWander(act: Activity): void {
    this.poseTimer = this.scene.time.delayedCall(this.rand.between(2500, 6000), async () => {
      if (this.target !== act) return;
      const p = this.world.wanderPoint({ x: this.view.x, y: this.view.y });
      await this.view.walkPath(this.world.nav.find({ x: this.view.x, y: this.view.y }, p), 50);
      if (this.target === act) this.idleWander(act);
    });
  }

  private endPose(): void { this.poseTimer?.remove(); this.poseTimer = undefined; this.view.depthOverride = null; }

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
