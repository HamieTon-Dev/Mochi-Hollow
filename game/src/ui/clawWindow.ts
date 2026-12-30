import { tr } from '../core/i18n.ts';
import Phaser from 'phaser';
import { game } from '../game/service.ts';
import { earnedCrystals } from '../game/ledger.ts';
import { buyClawPlay, clawFree, clawGrab, clawPlaysLeft, endClaw, startClaw, under, type ClawEgg, type ClawPlay, type ClawWin } from '../game/claw.ts';
import { secondsToNextDay } from '../game/goals.ts';
import { CLAW } from '../data/claw.ts';
import { RARITIES } from '../data/rarity.ts';
import { duration, num as fmt } from './format.ts';
import { fitText, setFitted } from './fit.ts';
import { C, CSS, FONT, makeButton, panel, type Button } from './theme.ts';
import { eggKeyForTier, stir } from '../world/views.ts';
import { FAMILY_NAMES, familyOfEgg } from '../data/families.ts';
import { eggName } from '../game/eggShop.ts';
import { sfx } from '../core/sfx.ts';
import { plate, type MachineHost } from './machineHost.ts';

// The Bunny Claw mini game. game/claw.ts decides every grab from where the claw is dropped; this window only shows it.
// The pile, its bounces and the swinging are for show: nothing here changes a prize.
const ART = { cabinet: 'px_claw_cabinet', bunny: 'px_claw_bunny', open: 'px_claw_open', closed: 'px_claw_closed', stick: 'px_claw_stick', coins: 'px_claw_coins', fruit: 'px_claw_fruit' } as const;
const FILES: Record<keyof typeof ART, string> = { cabinet: 'cabinet', bunny: 'bunny', open: 'claw_open', closed: 'claw_closed', stick: 'stick', coins: 'coins', fruit: 'fruit' };
/** The machine's own sounds (PixelLab, trimmed to mono; sources in work/raw/machines/sfx). */
const CLAW_SFX = { move: 'mh_claw_move', drop: 'mh_claw_drop', grab: 'mh_claw_grab', lift: 'mh_claw_lift', chute: 'mh_claw_chute', win: 'mh_claw_win' } as const;
export const CLAW_WINDOW_H = 1320;
export const CLAW_WINDOW_W = 640;

// cabinet pixels (work/raw/machines/hd) -> window units
const K = 2, TOP = -359, cx = (x: number) => -250 + x * K, cy = (y: number) => TOP + y * K;
const PX0 = cx(46), PX1 = cx(203), MID = (PX0 + PX1) / 2, PW = PX1 - PX0, RAIL = cy(43), FLOOR = cy(248), DEEP = 84, LAYER = 30, EGG = 0.6;
const CLAW_S = 0.72, CLAW_H = 114 * CLAW_S, REST = 18, VX = 0.82, VZ = 1.0;
const GLASS = { x: cx(40), y: cy(49), w: (209 - 40) * K, h: (250 - 49) * K };
const HOLE = { x: cx(187), y: cy(323) }, STICK = { x: cx(44), y: cy(282) }, PINK = { x: cx(86), y: cy(280) };
const TRAY = [cx(47), cx(77), cx(107)], TRAY_Y = cy(374);
const BULBS: [number, number][] = [...[66, 104, 146, 188, 228].flatMap(y => [[11, y], [238, y]] as [number, number][]), [12, 20], [237, 20], [218, 275]];
/** Things further back are smaller, higher and a little narrower. */
const far = (z: number) => 1 - 0.14 * z, sx = (x: number, z: number) => MID + (x - 0.5) * PW * (1 - 0.1 * z), floorY = (z: number) => FLOOR - z * DEEP;
const layer = (z: number, lvl = 0) => Math.round((1 - z) * 1000) + lvl * 10;
type Phase = 'idle' | 'aim' | 'busy' | 'done';
type Look = { key: string; scale: number; oy: number };
const look = (e: Pick<ClawEgg, 'kind' | 'tier'>): Look => e.kind === 'egg' ? { key: eggKeyForTier(e.tier), scale: 1, oy: 114 / 128 } : e.kind === 'coins' ? { key: ART.coins, scale: 0.92, oy: 1 } : { key: ART.fruit, scale: 0.84, oy: 1 };
const nameOf = (w: ClawWin): string => w.kind === 'egg' ? eggName(w.tier) : w.kind === 'coins' ? tr`a coin bag: ${fmt(w.n)} coins` : w.kind === 'gold' ? tr('a gold Mochi fruit') : tr`${w.n} Mochi fruit`;

export class ClawWindow {
  private phase: Phase = 'idle';
  private play: ClawPlay | null = null;
  private eggs = new Map<number, Phaser.GameObjects.Image>();
  private tray: Phaser.GameObjects.Image[] = [];
  private pit!: Phaser.GameObjects.Container;
  private arm!: Phaser.GameObjects.Container;
  private cable!: Phaser.GameObjects.Graphics;
  private cart!: Phaser.GameObjects.Graphics;
  private shade!: Phaser.GameObjects.Ellipse;
  private claw!: Phaser.GameObjects.Image;
  private stick!: Phaser.GameObjects.Image;
  private bunny!: Phaser.GameObjects.Image;
  private bulbs!: Phaser.GameObjects.Graphics;
  private held?: Phaser.GameObjects.Image;
  private heldSwing = 0;
  private won?: Phaser.GameObjects.Container;
  /** The claw: x across and z deep, both 0..1. */
  private x = 0.5; private z = 0.5; private vx = 0; private vz = 0; private sway = 0; private swayV = 0; private len = REST; private drawn = -1;
  private drag: { x: number; z: number; px: number; py: number } | null = null;
  private want: { x: number; z: number } | null = null;
  private lean: { x: number; z: number } | null = null;
  private keys?: Phaser.Types.Input.Keyboard.CursorKeys;
  private aimLeft = 0;
  private hum = 0;
  private said = '';
  private confirming = false;
  private built = false;
  private status!: Phaser.GameObjects.Text;
  private note!: Phaser.GameObjects.Text;
  private wallet!: Phaser.GameObjects.Text;
  private main!: Button;
  private buy!: Button;
  private scene: Phaser.Scene;
  private p: Phaser.GameObjects.Container;
  private host: MachineHost;

  constructor(scene: Phaser.Scene, panel: Phaser.GameObjects.Container, host: MachineHost) {
    this.scene = scene; this.p = panel; this.host = host;
    const p = panel;
    const title = fitText(host.txt(-286, -606, tr('Bunny Claw'), 34, CSS.hollow, FONT.display).setOrigin(0, 0.5), { w: 170, h: 46 });
    p.add([plate(scene, -286 + title.width / 2, -606, title.width + 40, 56), title, plate(scene, 0, 481, 584, 46), plate(scene, 0, 615, 540, 58)]);
    p.add(makeButton(scene, 272, -606, 60, 56, '✕', () => { host.tap(); host.close(); }, false, 26));
    this.status = host.txt(0, 482, '', 28, CSS.plum, FONT.display).setOrigin(0.5).setAlign('center'); p.add(this.status);
    this.main = makeButton(scene, -150, 546, 284, 80, tr('Free play'), () => this.tapMain(), true, 30);
    this.buy = makeButton(scene, 150, 546, 284, 80, '', () => this.tapBuy(), false, 25);
    this.note = host.txt(0, 602, '', 20, CSS.shadow).setOrigin(0.5); this.wallet = host.txt(0, 628, '', 20, CSS.shadow).setOrigin(0.5);
    p.add([this.main, this.buy, this.note, this.wallet]);
    const missing = (Object.keys(ART) as (keyof typeof ART)[]).filter(k => !scene.textures.exists(ART[k]));
    for (const k of Object.values(CLAW_SFX)) if (!scene.cache.audio.exists(k)) scene.load.audio(k, `assets/mochi_hollow/world/claw/${k.slice(8)}.wav`);
    if (!missing.length) { this.build(); if (!scene.load.isLoading()) scene.load.start(); }
    else {
      for (const k of missing) scene.load.image(ART[k], `assets/mochi_hollow/world/claw/${FILES[k]}.png`);
      scene.load.once(Phaser.Loader.Events.COMPLETE, () => { if (this.alive) this.build(); });
      if (!scene.load.isLoading()) scene.load.start();
    }
    this.every(250, () => this.refresh());
    this.refresh();
  }
  private get alive(): boolean { return this.p.active; }
  private get calm(): boolean { return this.host.reduce; }
  private every(ms: number, fn: () => void): void {
    const e = this.scene.time.addEvent({ delay: ms, loop: true, callback: () => { if (this.alive) fn(); else e.remove(); } });
  }
  private sfx(key: string, volume = 0.6): void { sfx(this.scene, key, volume); }

  // ------------------------------------------------------------ the machine
  private build(): void {
    const s = this.scene, p = this.p;
    for (const k of Object.values(ART)) s.textures.get(k).setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.bunny = s.add.image(0, TOP + 26, ART.bunny).setOrigin(0.5, 1).setScale(K);
    this.pit = s.add.container(0, 0);
    this.shade = s.add.ellipse(0, 0, 50, 15, 0x3e3442, 0.3);
    this.cart = s.add.graphics(); this.cable = s.add.graphics();
    this.claw = s.add.image(0, REST, ART.open).setOrigin(0.5, 0).setScale(CLAW_S);
    this.arm = s.add.container(0, RAIL, [this.cable, this.claw]);
    this.pit.add([this.shade, this.arm]);
    this.bulbs = s.add.graphics();
    this.stick = s.add.image(STICK.x, STICK.y, ART.stick).setOrigin(0.5, 0.94).setScale(0.8);
    p.add([this.bunny, s.add.image(-250, TOP, ART.cabinet).setOrigin(0).setScale(K), this.pit, this.cart, this.bulbs, this.stick]);
    this.drawBulbs();
    if (!this.calm) {
      this.every(280, () => this.drawBulbs());
      s.tweens.add({ targets: this.bunny, y: this.bunny.y - 8, duration: 260, yoyo: true, repeat: -1, repeatDelay: 2600, ease: 'Quad.Out' });
    }
    this.makeLive();
    this.built = true;
    this.play = game.state.claw.play;
    if (this.play) { this.layEggs(false); this.play.won.forEach((w, i) => this.toTray(w, i)); if (this.play.left > 0) this.aim(); else this.finish(); }
    this.refresh();
    s.time.delayedCall(400, () => { if (this.alive) this.host.audit('claw'); });
  }
  private drawBulbs(): void {
    const g = this.bulbs.clear();
    for (const [bx, by] of BULBS) if (Math.random() < 0.4) g.fillStyle(0xfff6c8, 0.5).fillCircle(cx(bx), cy(by), 13).fillStyle(0xffffff, 0.9).fillCircle(cx(bx), cy(by), 5);
  }
  /** Where a prize lies on screen. */
  private spot(e: ClawEgg): { x: number; y: number; scale: number } {
    return { x: sx(e.x, e.z) + ((e.id * 53) % 9 - 4) * (e.lvl ? 1 : 0.4), y: floorY(e.z) - e.lvl * LAYER * far(e.z), scale: EGG * far(e.z) };
  }
  private layEggs(pour: boolean): void {
    this.eggs.forEach(e => e.destroy()); this.eggs.clear();
    for (const e of this.play!.eggs) {
      const at = this.spot(e), l = look(e), shadeOf = 255 - Math.round(e.z * 34);
      const img = stir(this.scene.add.sprite(at.x, at.y, l.key)).setOrigin(0.5, l.oy).setScale(at.scale * l.scale).setAngle((e.id * 37) % 21 - 10).setDepth(layer(e.z, e.lvl));
      img.setTint(Phaser.Display.Color.GetColor(shadeOf, shadeOf, Math.min(255, shadeOf + 6)));
      if (e.kind === 'gold') img.setTint(0xffe28a);
      this.pit.add(img); this.eggs.set(e.id, img);
      if (pour && !this.calm) {   // the pile pours in and settles
        img.setY(at.y - 300 - e.lvl * 40).setAlpha(0);
        this.scene.tweens.add({ targets: img, y: at.y, alpha: { from: 1, to: 1 }, duration: 520, delay: e.lvl * 170 + ((e.id * 29) % 7) * 30 + (1 - e.z) * 60, ease: 'Bounce.Out' });
      }
    }
    this.pit.sort('depth');
  }
  private toTray(w: ClawWin, i: number): Phaser.GameObjects.Image {
    const l = look(w), img = this.scene.add.image(TRAY[i] ?? TRAY[2], TRAY_Y, l.key).setOrigin(0.5, l.oy).setScale(0.42 * l.scale);
    if (w.kind === 'gold') img.setTint(0xffe28a);
    this.p.add(img); this.tray.push(img);
    return img;
  }

  // ------------------------------------------------------------ steering
  private local(q: Phaser.Input.Pointer): { x: number; y: number } {
    const m = this.p.getWorldTransformMatrix();
    return { x: (q.x - m.tx) / (m.scaleX || 1), y: (q.y - m.ty) / (m.scaleY || 1) };
  }
  private makeLive(): void {
    const s = this.scene, inp = s.input;
    const glass = s.add.zone(GLASS.x + GLASS.w / 2, GLASS.y + GLASS.h / 2, GLASS.w, GLASS.h).setInteractive({ useHandCursor: true });
    const knob = s.add.zone(STICK.x, STICK.y - 30, 130, 140).setInteractive({ useHandCursor: true });
    const pink = s.add.zone(PINK.x, PINK.y, 64, 56).setInteractive({ useHandCursor: true });
    this.p.add([glass, knob, pink]);
    let mode: 'glass' | 'knob' | null = null, from = { x: 0, y: 0 };
    const tilt = (q: Phaser.Input.Pointer) => { const l = this.local(q); this.lean = { x: Phaser.Math.Clamp((l.x - from.x) / 44, -1, 1), z: Phaser.Math.Clamp((from.y - l.y) / 44, -1, 1) }; };
    const slide = (q: Phaser.Input.Pointer) => { const l = this.local(q), d = this.drag!; this.want = { x: Phaser.Math.Clamp(d.x + (l.x - d.px) / PW, 0, 1), z: Phaser.Math.Clamp(d.z + (d.py - l.y) / 150, 0, 1) }; };
    // on the glass the claw follows the finger from wherever it lands, so the finger never has to cover the prize
    glass.on('pointerdown', (q: Phaser.Input.Pointer) => { if (this.phase !== 'aim') return; const l = this.local(q); mode = 'glass'; this.drag = { x: this.x, z: this.z, px: l.x, py: l.y }; });
    knob.on('pointerdown', (q: Phaser.Input.Pointer) => { if (this.phase !== 'aim') return; mode = 'knob'; from = this.local(q); this.lean = { x: 0, z: 0 }; });
    pink.on('pointerup', () => { if (this.phase === 'aim') { this.host.tap(); this.drop(); } });
    const move = (q: Phaser.Input.Pointer) => { if (mode === 'glass' && this.drag) slide(q); else if (mode === 'knob') tilt(q); };
    const up = () => { mode = null; this.drag = null; this.want = null; this.lean = null; };
    const space = () => { if (this.phase === 'aim') this.drop(); };
    inp.on('pointermove', move); inp.on('pointerup', up); inp.on('pointerupoutside', up);
    this.keys = inp.keyboard?.createCursorKeys(); inp.keyboard?.on('keydown-SPACE', space);
    s.events.on(Phaser.Scenes.Events.UPDATE, this.tick, this);
    this.p.once(Phaser.GameObjects.Events.DESTROY, () => {
      inp.off('pointermove', move); inp.off('pointerup', up); inp.off('pointerupoutside', up); inp.keyboard?.off('keydown-SPACE', space);
      s.events.off(Phaser.Scenes.Events.UPDATE, this.tick, this);
    });
  }
  /** Where the tips of the claw hang right now, 0..1 across. */
  private get tipX(): number { return this.x + Math.sin(this.sway) * (this.len + CLAW_H) / PW; }
  private tick(_t: number, delta: number): void {
    if (!this.alive || !this.built || delta <= 0) return;   // a frame of no length would divide by zero below
    const dt = Math.min(delta, 50) / 1000, k = this.keys;
    let lean = { x: 0, z: 0 };
    if (this.phase === 'aim') {
      const kx = (k?.left.isDown ? -1 : 0) + (k?.right.isDown ? 1 : 0), kz = (k?.up.isDown ? 1 : 0) + (k?.down.isDown ? -1 : 0);
      const ax = kx || kz ? kx : this.lean ? this.lean.x : this.want ? Phaser.Math.Clamp((this.want.x - this.x) * 8, -1, 1) : 0;
      const az = kx || kz ? kz : this.lean ? this.lean.z : this.want ? Phaser.Math.Clamp((this.want.z - this.z) * 8, -1, 1) : 0;
      lean = { x: ax, z: az };
      const dvx = Phaser.Math.Clamp(ax * VX - this.vx, -3.6 * dt, 3.6 * dt), dvz = Phaser.Math.Clamp(az * VZ - this.vz, -4.4 * dt, 4.4 * dt);
      this.vx += dvx; this.vz += dvz; this.x += this.vx * dt; this.z += this.vz * dt;
      if (this.x < 0 || this.x > 1) { this.x = Phaser.Math.Clamp(this.x, 0, 1); this.vx = 0; }
      if (this.z < 0 || this.z > 1) { this.z = Phaser.Math.Clamp(this.z, 0, 1); this.vz = 0; }
      if (!this.calm) {   // the claw hangs on a cable: it swings behind every start and stop
        this.swayV += (-38 * this.sway - 3.0 * this.swayV - (dvx / dt) * 0.42) * dt;
        this.sway = Phaser.Math.Clamp(this.sway + this.swayV * dt, -0.42, 0.42);
      }
      this.hum -= dt;
      if (this.hum <= 0 && (Math.abs(this.vx) > 0.1 || Math.abs(this.vz) > 0.1)) { this.hum = 1.1; this.sfx(CLAW_SFX.move, 0.3); }
      this.aimLeft -= dt;
      if (this.aimLeft <= 0) this.drop();
    }
    const f = far(this.z), ax = sx(this.x, this.z), ay = RAIL - this.z * 14;
    this.arm.setPosition(ax, ay).setRotation(this.sway).setScale(f).setDepth(layer(this.z, 6));
    this.cart.clear().fillStyle(0x3e3442, 1).fillRoundedRect(ax - 22 * f, ay - 12 * f, 44 * f, 24 * f, 6).fillStyle(0x6c6274, 1).fillRoundedRect(ax - 16 * f, ay - 8 * f, 32 * f, 8 * f, 3);
    if (this.drawn !== this.len) { this.drawn = this.len; this.cable.clear().lineStyle(5, 0x3e3442, 1).lineBetween(0, 0, 0, this.len + 4); this.claw.setY(this.len); }
    // the shadow lies on whatever the claw hangs over: it is how depth is judged
    const tx = this.tipX, top = this.play ? under(this.play.eggs, tx, this.z) : null, high = top ? (top.lvl + 1) * LAYER * f + 22 * f : 0;
    this.shade.setPosition(sx(tx, this.z), floorY(this.z) - high).setScale(f).setDepth(layer(this.z, 5)).setVisible(this.phase === 'aim' || this.phase === 'busy');
    const tiltX = this.phase === 'aim' ? lean.x : 0, tiltZ = this.phase === 'aim' ? lean.z : 0, ease = Math.min(1, dt * 14);
    this.stick.rotation += (tiltX * 0.5 - this.stick.rotation) * ease;
    this.stick.scaleY += (0.8 * (1 - tiltZ * 0.2) - this.stick.scaleY) * ease;
    if (this.held) {
      this.heldSwing += (-this.vx * 60 - this.heldSwing) * Math.min(1, dt * 5);
      this.held.setPosition(ax + Math.sin(this.sway) * (this.len + CLAW_H) * f, ay + (this.len + CLAW_H + 22) * f).setAngle(this.heldSwing).setDepth(layer(this.z, 7));
    }
    this.pit.sort('depth');
  }

  // ------------------------------------------------------------ a play
  private begin(): void {
    const play = startClaw(game.state, game.biome);
    if (!play) { this.say(tr`No plays left. Next free play in ${duration(secondsToNextDay(game.state))}.`); return; }
    game.commit();   // the play is used and the pit is saved before anything shows
    this.won?.destroy(); this.won = undefined;
    this.tray.forEach(e => e.destroy()); this.tray = [];
    this.play = play; this.layEggs(true); this.host.chime('mh_sfx_place_decor');
    this.x = 0.5; this.z = 0.5;
    this.aim();
  }
  private aim(): void {
    this.phase = 'aim'; this.aimLeft = CLAW.aimSec; this.said = ''; this.want = null; this.lean = null; this.drag = null; this.vx = 0; this.vz = 0;
    this.claw.setTexture(ART.open); this.refresh();
  }
  private tw(targets: object, props: object, ms: number, ease = 'Sine.InOut'): Promise<void> {
    return new Promise(done => { this.scene.tweens.add({ targets, ...props, duration: this.calm ? Math.min(ms, 120) : ms, ease, onComplete: () => done() }); });
  }
  /** The claw lands: everything close by is knocked aside and rocks back. */
  private jostle(at: ClawEgg, skip: number): void {
    if (this.calm || !this.play) return;
    for (const e of this.play.eggs) {
      const img = this.eggs.get(e.id), d = Math.hypot(e.x - at.x, (e.z - at.z) / 1.6);
      if (!img || e.id === skip || d > 0.3) continue;
      const push = (1 - d / 0.3), dir = Math.sign(e.x - at.x) || (e.id % 2 ? 1 : -1), home = this.spot(e);
      this.scene.tweens.add({ targets: img, x: home.x + dir * 9 * push, y: home.y + 4 * push, angle: img.angle + dir * 16 * push, duration: 90, ease: 'Quad.Out', yoyo: true, hold: 30 });
    }
  }
  /** A prize is gone: its neighbours lean into the gap and settle. */
  private settle(at: ClawEgg): void {
    if (this.calm || !this.play) return;
    for (const e of this.play.eggs) {
      const img = this.eggs.get(e.id), d = Math.hypot(e.x - at.x, (e.z - at.z) / 1.6);
      if (!img || d > 0.24 || e.lvl < at.lvl) continue;
      const dir = Math.sign(at.x - e.x) || 1, home = this.spot(e);
      this.scene.tweens.add({ targets: img, x: home.x + dir * 4, angle: img.angle + dir * 7, duration: 260, ease: 'Bounce.Out', delay: 60 + d * 300 });
    }
  }
  private async drop(): Promise<void> {
    if (this.phase !== 'aim') return;
    const r = clawGrab(game.state, this.tipX, this.z);
    if (!r) return;
    game.commit();   // the prize is paid or in the bag, and saved, before the claw moves
    this.phase = 'busy'; this.confirming = false; this.vx = 0; this.vz = 0; this.swayV = 0; this.refresh();
    const e = r.egg, img = this.eggs.get(e.id), n = this.tray.length, at = img ? this.spot(e) : { x: 0, y: FLOOR, scale: EGG };
    const down = (at.y - 30 * far(e.z) - (RAIL - e.z * 14)) / far(e.z) - CLAW_H;
    this.x = this.tipX; this.sway = 0;
    await this.tw(this, { x: e.x, z: e.z }, 200);
    this.sfx(CLAW_SFX.drop);
    await this.tw(this, { len: down + 7 }, 620, 'Quad.In');   // it falls under its own weight
    if (!this.alive) return;
    this.jostle(e, e.id); this.sfx(CLAW_SFX.grab); this.host.tap();
    await this.tw(this, { len: down }, 140, 'Back.Out');
    this.claw.setTexture(ART.closed);
    this.say(tr`Got it: ${nameOf(r.win)}!`);
    if (img) { this.scene.tweens.killTweensOf(img); img.clearTint().setAngle(0); if (e.kind === 'gold') img.setTint(0xffe28a); this.held = img; this.heldSwing = 0; }
    this.eggs.delete(e.id);
    await this.tw(this, { len: down - 10 }, 260, 'Quad.In');   // heavy: a slow start, then up
    this.settle(e); this.sfx(CLAW_SFX.lift, 0.45);
    await this.tw(this, { len: REST }, 760, 'Cubic.InOut');
    await this.tw(this, { x: 1, z: 0 }, 420 + (Math.abs(1 - this.x) + this.z) * 700, 'Sine.InOut');
    if (!this.alive) return;
    this.held = undefined; this.claw.setTexture(ART.open); this.sfx(CLAW_SFX.chute);
    if (img) { await this.tw(img, { y: GLASS.y + GLASS.h - 4, angle: 40, alpha: { from: 1, to: 0.2 } }, 340, 'Quad.In'); img.destroy(); }
    if (!this.alive) return;
    const out = this.toTray(r.win, n), to = { x: out.x, y: out.y, scale: out.scale };
    out.setPosition(HOLE.x, HOLE.y - 6).setScale(0.1); this.host.chime('mh_sfx_discover');
    if (!this.calm) this.scene.tweens.add({ targets: this.bunny, y: this.bunny.y - 14, duration: 110, yoyo: true, repeat: 2 });
    await this.tw(out, { scale: to.scale * 1.25, y: HOLE.y + 24 }, 420, 'Bounce.Out');
    await this.tw(out, { x: to.x, y: to.y, scale: to.scale }, 380, 'Quad.InOut');
    if (!this.alive) return;
    if (r.left > 0) { await this.tw(this, { x: 0.5, z: 0.5 }, 420); if (this.alive) this.aim(); } else this.finish();
  }
  private finish(): void {
    const s = this.scene, won = this.play?.won ?? [];
    endClaw(game.state); game.commit();
    this.phase = 'done'; this.play = null; this.said = '';
    const root = this.won = s.add.container(0, -86), g = s.add.graphics();
    this.p.add(root);
    g.fillStyle(C.plum, 0.3).fillRoundedRect(-262, -166, 524, 348, 34); panel(g, -262, -176, 524, 348, 34, { edge: C.honey, drop: 0 });   // jelly in the player's colour with the machine's gold rim; the shadow on the cabinet stays dark
    root.add([g, fitText(this.host.txt(0, -132, tr('You won!'), 40, CSS.hollow, FONT.display).setOrigin(0.5), { w: 480, h: 54 })]);
    won.forEach((w, i) => {
      const x = (i - (won.length - 1) / 2) * 162, l = look(w), img = stir(s.add.sprite(x, 58, l.key)).setOrigin(0.5, l.oy).setScale(1.1 * l.scale);
      if (w.kind === 'gold') img.setTint(0xffe28a);
      const egg = w.kind === 'egg', kin = egg ? familyOfEgg(w.tier) : null, text = kin ? eggName(w.tier) : egg ? RARITIES[w.tier].name.replace('Glitched Encrypted', 'Glitched Enc.') : w.kind === 'coins' ? tr`+${fmt(w.n)} coins` : w.kind === 'gold' ? tr('+1 gold fruit') : tr`+${w.n} Mochi fruit`;
      const t = this.host.txt(x, 84, text, 22, kin ? FAMILY_NAMES[kin].color : egg ? RARITIES[w.tier].color : CSS.plum).setOrigin(0.5);
      if (egg) t.setStroke(CSS.plum, 4);
      root.add([img, fitText(t, { w: 154, h: 32 })]);
    });
    root.add(fitText(this.host.txt(0, 136, won.some(w => w.kind === 'egg') ? tr('Eggs are in your bag. Warm them at the hatchery.') : tr('Everything is already yours.'), 21, CSS.shadow).setOrigin(0.5), { w: 480, h: 30 }));
    if (!this.calm) { root.setScale(0.5); s.tweens.add({ targets: root, scale: 1, duration: 320, ease: 'Back.Out' }); }
    this.sfx(CLAW_SFX.win); this.host.chime('mh_sfx_discover'); this.refresh();
    s.time.delayedCall(450, () => { if (this.alive) this.host.audit('claw win'); });
  }

  // ------------------------------------------------------------ buttons and text
  private say(text: string): void { this.said = text; if (this.alive) this.refresh(); }
  private tapMain(): void {
    this.host.tap();
    if (!this.built || this.phase === 'busy') return;
    if (this.phase === 'aim') { this.drop(); return; }
    this.begin();
  }
  private tapBuy(): void {
    this.host.tap();
    if (this.phase === 'aim' || this.phase === 'busy') return;
    if (this.phase === 'done' && !this.confirming && clawPlaysLeft(game.state) > 0) { this.host.close(); this.host.toHatchery(); return; }
    if (!this.confirming) { this.confirming = true; this.refresh(); return; }
    this.confirming = false;
    const r = buyClawPlay(game.state);
    if (!r.ok) { this.say(r.why); return; }
    game.commit(); this.host.chime('mh_sfx_discover'); this.say(tr('One more play is ready!'));
  }
  private refresh(): void {
    const s = game.state, left = clawPlaysLeft(s), free = clawFree(s), n = CLAW.playCrystals, mine = earnedCrystals(s.ledger), playing = this.phase === 'aim' || this.phase === 'busy';
    const grab = this.play ? CLAW.grabs - this.play.left + (this.phase === 'aim' ? 1 : 0) : 0;
    setFitted(this.status, this.said || (this.phase === 'aim' ? tr`Grab ${grab} of ${CLAW.grabs}  ·  drops in ${Math.max(0, Math.ceil(this.aimLeft))}`
      : this.phase === 'done' ? tr('All three prizes are yours!') : free ? tr('Your free play is ready!') : left ? (left > 1 ? tr`${left} plays ready` : tr('1 play ready')) : tr('Come back tomorrow for a free play')), { w: 600, h: 40 });
    this.main.setLabel(playing ? tr('Drop!') : this.phase === 'done' ? tr('Play again') : free ? tr('Free play') : tr('Play')); this.main.setEnabled(this.built && (this.phase === 'aim' || (!playing && left > 0)));
    const hatch = this.phase === 'done' && left > 0 && !this.confirming;
    this.buy.setLabel(hatch ? tr('Go to hatchery') : this.confirming ? tr`Yes, spend ${n} ◆` : tr`Buy a play · ${n} ◆`); this.buy.setEnabled(!playing && (hatch || mine >= n));
    setFitted(this.note, playing ? tr('Drag on the glass or lean the stick: left, right, forward, back.') : free ? tr`One free play every day · ${CLAW.grabs} grabs a play` : tr`Next free play in ${duration(secondsToNextDay(s))}`, { w: 600, h: 28 });
    setFitted(this.wallet, playing ? tr('The claw takes what its shadow lies on.') : s.ledger.bought ? tr`You earned ${fmt(mine)} ◆ to play with (bought ones don't count)` : tr`You have ${fmt(mine)} ◆`, { w: 600, h: 28 });
  }
}
