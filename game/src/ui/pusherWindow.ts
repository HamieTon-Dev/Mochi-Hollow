import Phaser from 'phaser';
import { game } from '../game/service.ts';
import { countdown } from '../core/ads.ts';
import { adStatus } from '../game/economy.ts';
import { earnedCrystals } from '../game/ledger.ts';
import { buyPush, collectPush, dropCoin, dropStack, quickDrop, stackRest, openPusher, pushPlays, pushPrice, pushWait, type PushWin } from '../game/pusher.ts';
import { drawOrder, M, pegsOf, type Body, type Pusher } from '../game/pusherSim.ts';
import { PUSHER } from '../data/pusher.ts';
import { itemName } from '../data/kitchen.ts';
import { RARITIES } from '../data/rarity.ts';
import { music } from '../core/music.ts';
import { loadSettings } from '../core/settings.ts';
import { sfx } from '../core/sfx.ts';
import { duration, num as fmt, withCoin } from './format.ts';
import { fitText, setFitted } from './fit.ts';
import { CSS, FONT, makeButton, type Button } from './theme.ts';
import { eggKeyForTier } from '../world/views.ts';
import type { MachineHost } from './machineHost.ts';

// The Mochi Push mini game. game/pusherSim.ts moves every coin, game/pusher.ts pays what falls and saves it before the tray shows it; this window draws and steers.
const DIR = 'assets/mochi_hollow/world/pusher/', key = (n: string) => `px_push_${n}`, snd = (n: string) => `mh_push_${n}`;
const PICS = ['cabinet', 'garden', 'rim', 'sign', 'signcoin', 'coin0', 'coin0m', 'coin1', 'coin2', 'coin3', 'bag', 'basket', 'fruit', 'gold', 'ball', 'dome'] as const;
/** The machine's own sounds and music box tunes (sources in work/raw/machines/pusher). Quieter than the other machines on purpose (owner, 2026-12-20). */
const SOUNDS = ['button', 'land_a', 'land_b', 'tray', 'cascade', 'shuffle', 'prize', 'hum', 'tune1', 'tune2', 'tune3', 'tune4'] as const;
export const PUSHER_WINDOW_W = 640, UP = import.meta.env.DEV ? 35 : 0, GROW = M.tall * 0.375, PUSHER_WINDOW_H = 1100 + 2 * UP + 2 * GROW;   // the ad button needs a row of its own; no ads in release builds yet (see core/ads.ts)
// machine units (the 512 px drawing at double size) -> window units
const K = 0.75, MIDX = 495, OX = -MIDX * K, OY = -492 - UP - GROW, CLIP = { x: 226, y: 330, w: 540 }, S0 = 502;
const sx = (x: number) => Math.round(MIDX + x), sy = (z: number, y: number) => Math.round(S0 + z * 0.5 - y * 0.87);
const LAMP_Y = [388, 456, 524, 574, 632, 700, 750, 807, 879], STICK = { x: 335, y: 794 + M.tall }, SIGN = { x: 516, y: 263 }, PINK = { x: 495, y: 766 + M.tall }, TRAY_MAX = 26, STEP = 1 / 60;
type InTray = { img: Phaser.GameObjects.Image; y: number; v: number; rest: number; age: number };

export class PusherWindow {
  private sim: Pusher | null = null;
  private box!: Phaser.GameObjects.Container;
  private pile!: Phaser.GameObjects.Container;
  private trayBox!: Phaser.GameObjects.Container;
  private back!: Phaser.GameObjects.Graphics; private water!: Phaser.GameObjects.Graphics; private lamps!: Phaser.GameObjects.Graphics; private rod!: Phaser.GameObjects.Graphics; private chute!: Phaser.GameObjects.Graphics;
  private rims: Phaser.GameObjects.Image[] = [];
  private sign!: Phaser.GameObjects.Image; private ball!: Phaser.GameObjects.Image; private dome!: Phaser.GameObjects.Image;
  private pics = new Map<number, Phaser.GameObjects.Image>();
  private tray: InTray[] = [];
  private won: Record<string, number> = {};
  private aim = 0; private lean = 0; private leanTo: number | null = null; private stickFinger = -1; private stickFrom = 0;
  /** Fingers holding a drop button now: one finger may aim while another drops. */
  private holds = new Set<number>(); private holdT = 0; private press = 0;
  private keys?: Phaser.Types.Input.Keyboard.CursorKeys;
  private left = 0; private clock = 0; private cheer = 0; private collectAt = 0; private quick: number[] = []; private stackAt = 0; private falls: number[] = []; private heard: Record<string, number> = {}; private wasUp = 0;
  private hum?: Phaser.Sound.BaseSound; private tuneAt = 5; private lastTune = 0; private tune?: Phaser.Sound.BaseSound;
  private stackLands = 0;
  private coin!: Phaser.GameObjects.Image; private glow: Phaser.GameObjects.Image[] = []; private spin = -9; private spinAt = 2;
  private said = ''; private confirming = false;
  private status!: Phaser.GameObjects.Text; private list!: Phaser.GameObjects.Text; private note!: Phaser.GameObjects.Text; private wallet!: Phaser.GameObjects.Text;
  private main!: Button; private buy!: Button; private adBtn?: Button;
  private scene: Phaser.Scene; private p: Phaser.GameObjects.Container; private host: MachineHost;

  constructor(scene: Phaser.Scene, panel: Phaser.GameObjects.Container, host: MachineHost, ad?: () => void) {
    this.scene = scene; this.p = panel; this.host = host; const p = panel;
    p.add(fitText(host.txt(-292, -508 - UP - GROW, 'Mochi Push', 40, CSS.hollow, FONT.display).setOrigin(0, 0.5), { w: 215, h: 54 }));
    p.add(makeButton(scene, 276, -508 - UP - GROW, 58, 54, '✕', () => { host.tap(); host.close(); }, false, 26));
    this.status = host.txt(0, 292 - UP + GROW, '', 32, CSS.plum, FONT.display).setOrigin(0.5); this.list = host.txt(0, 332 - UP + GROW, '', 20, CSS.shadow).setOrigin(0.5);
    this.main = makeButton(scene, -150, 396 - UP + GROW, 284, 80, 'Drop', () => { /* the finger itself drops, see makeLive */ }, true, 32);
    this.buy = makeButton(scene, 150, 396 - UP + GROW, 284, 80, '', () => this.tapBuy(), false, 24);
    if (ad) { this.adBtn = makeButton(scene, 0, 446 + GROW, 584, 64, '', () => { host.tap(); ad(); }, false, 24); p.add(this.adBtn); }
    this.note = host.txt(0, 460 + UP + GROW, '', 20, CSS.shadow).setOrigin(0.5); this.wallet = host.txt(0, 490 + UP + GROW, '', 20, CSS.shadow).setOrigin(0.5);
    p.add([this.status, this.list, this.main, this.buy, this.note, this.wallet]);
    for (const k of SOUNDS) if (!scene.cache.audio.exists(snd(k))) scene.load.audio(snd(k), `${DIR}${k}.wav`);
    const missing = PICS.filter(k => !scene.textures.exists(key(k)));
    for (const k of missing) scene.load.image(key(k), `${DIR}${k}.png`);
    if (missing.length) scene.load.once(Phaser.Loader.Events.COMPLETE, () => { if (this.alive) this.build(); }); else this.build();
    if (!scene.load.isLoading()) scene.load.start();
    const e = scene.time.addEvent({ delay: 250, loop: true, callback: () => { if (this.alive) this.refresh(); else e.remove(); } });
    this.refresh();
  }
  private get alive(): boolean { return this.p.active; }

  // ------------------------------------------------------------ the machine
  private build(): void {
    const s = this.scene, pic = (n: string, x: number, y: number, z = 1) => s.add.image(x, y, key(n)).setOrigin(0).setScale(z);
    for (const n of PICS) s.textures.get(key(n)).setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.sim = openPusher(game.state, game.biome); this.wasUp = this.sim.up;
    this.back = s.add.graphics(); this.water = s.add.graphics(); this.chute = s.add.graphics(); this.lamps = s.add.graphics(); this.rod = s.add.graphics();
    this.pile = s.add.container(0, 0); this.trayBox = s.add.container(0, 0);
    this.rims = [0, 1].map(() => { const r = pic('rim', CLIP.x, 0); return r.setScale(CLIP.w / r.width, 1); });
    const garden = pic('garden', CLIP.x, CLIP.y); garden.setDisplaySize(CLIP.w, 182);
    const pegs = s.add.graphics();
    M.pegs.forEach((h, r) => { for (const x of pegsOf(r)) { const X = sx(x), Y = sy(14, h); pegs.fillStyle(0x4a2f45, 1).fillRect(X - 5, Y - 6, 10, 12).fillRect(X - 6, Y - 5, 12, 10).fillStyle(0xf3b84e, 1).fillRect(X - 4, Y - 4, 8, 8).fillStyle(0xffe9a8, 1).fillRect(X - 3, Y - 3, 3, 3); } });
    const strip = s.textures.get(key('signcoin')), fw = strip.getSourceImage().width / 8; for (let i = 0; i < 8; i++) if (!strip.has(`f${i}`)) strip.add(`f${i}`, 0, i * fw, 0, fw, strip.getSourceImage().height);
    this.coin = s.add.image(SIGN.x, SIGN.y, key('signcoin'), 'f0').setScale(2);
    this.glow = [[0xff9a2a, 760, 270], [0xffa030, 560, 150]].map(([c, w, h]) => s.add.image(MIDX, SIGN.y, 'mh_soft_glow').setTint(c).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(w, h));
    this.sign = pic('sign', 0, 0, 2); this.ball = s.add.image(0, 0, key('ball')).setScale(2); this.dome = pic('dome', 448, 720 + M.tall, 2);
    this.box = s.add.container(OX, OY, [garden, this.water, this.back, ...this.rims, pegs, this.pile, this.chute, pic('cabinet', 0, 0, 2), this.sign, this.coin, ...this.glow, this.lamps, this.trayBox, this.rod, this.ball, this.dome]).setScale(K);
    this.p.add(this.box);
    this.makeLive(); this.draw(); this.refresh();
    s.time.delayedCall(400, () => { if (this.alive) this.host.audit('pusher'); });
  }
  /** Shelves, bodies, chute, lamps: everything that moves. */
  private draw(): void {
    const sim = this.sim!, L = CLIP.x, w = CLIP.w, yB = sy(0, M.top), yF = sy(sim.up, M.top), yP = sy(sim.up, 0), yL = sy(sim.low, 0), t = this.clock, calm = this.host.reduce;
    this.water.clear().fillStyle(0xffffff, 0.5); if (!calm) for (let i = 0; i < 9; i++) this.water.fillRect(430 + i * 14, 332 + (t * 90 + i * 47) % 116, 2, 14);
    this.back.clear().fillStyle(0xa596c6, 1).fillRect(L, yP - 2, w, yL - yP + 2).fillStyle(0xffffff, 0.13).fillRect(L, yL - 12, w, 7).fillStyle(0x462d5f, 0.35).fillRect(L, yP - 2, w, 9).fillStyle(0x462d5f, 0.14).fillRect(L, yP + 7, w, 8)
      .fillStyle(0xad9fcc, 1).fillRect(L, yB, w, yF - yB).fillStyle(0xffffff, 0.16).fillRect(L, yF - 10, w, 6)
      .fillStyle(0x5b4470, 1).fillRect(L, yB - 10, w, 10).fillStyle(0x8d76ab, 1).fillRect(L, yB - 10, w, 3).fillStyle(0x3c2346, 0.3).fillRect(L, yB, w, 5);
    this.rims[0].setY(yF).setDisplaySize(w, yP - yF); this.rims[1].setY(yL).setDisplaySize(w, 686 + M.tall - yL);
    // every body has a picture; whatever lies underneath is drawn first
    const seen = new Set<number>(), order = drawOrder(sim.bodies); let i = 0;
    for (const b of order) {
      seen.add(b.id); let img = this.pics.get(b.id);
      if (!img) { img = this.scene.add.image(0, 0, key('coin0')); this.pile.add(img); this.pics.set(b.id, img); if (b.kind !== 'coin') this.dress(img, b.kind, b.tier); }
      if (b.kind === 'coin') {
        const flat = b.id % 3 ? 'coin0' : 'coin0m', n = b.fall ? 'coin3' : b.on || b.neat || b.vy > -200 ? flat : b.id % 2 ? 'coin2' : 'coin1';
        if (img.texture.key !== key(n)) img.setTexture(key(n)); img.setOrigin(0.5, 0);
        img.setPosition(sx(b.x), sy(b.z, b.y) - img.height + (n === 'coin3' ? img.height >> 1 : 10));
      } else img.setPosition(sx(b.x), sy(b.z, b.y) + 9);
      img.setDepth(i++);
    }
    for (const [id, img] of this.pics) if (!seen.has(id)) { img.destroy(); this.pics.delete(id); }
    this.pile.sort('depth');
    const ax = sx(this.aim * (M.half - 30)), g = this.chute.clear().fillStyle(0xfff0be, 0.55);
    for (let y = 378; y < 458; y += 12) g.fillRect(ax - 1, y + (calm ? 0 : Math.floor(t * 20) % 12), 3, 5);
    g.fillStyle(0x3c2438, 1).fillRect(ax - 25, 328, 50, 34).fillRect(ax - 19, 362, 38, 6).fillStyle(0xe8a13c, 1).fillRect(ax - 22, 328, 44, 31).fillStyle(0xffd676, 1).fillRect(ax - 22, 328, 44, 8).fillStyle(0xb9722c, 1).fillRect(ax - 22, 353, 44, 6).fillStyle(0x3c2438, 1).fillRect(ax - 14, 341, 28, 7);
    this.sign.setAlpha(calm ? 1 : 0.9 + 0.1 * Math.sin(t * 2.2));
    this.glow.forEach((o, n) => o.setAlpha((n ? 0.3 : 0.26) * (calm ? 1 : 0.85 + 0.15 * Math.sin(t * 2.2)) + (this.cheer > 0 ? 0.12 : 0)));
    // now and then, and for every prize, the coin of the sign turns twice
    if (t > this.spinAt) { this.spinAt = t + 7 + Math.random() * 5; if (!calm) this.spin = t; }
    const turn = (t - this.spin) / 1.5; this.coin.setFrame(`f${turn < 1 ? Math.floor((1 - (1 - turn) ** 2) * 31.9) % 8 : 0}`);
    this.lamps.clear();
    LAMP_Y.forEach((y, n) => { if (calm ? this.cheer > 0 : this.cheer > 0 ? Math.floor(t * 8) % 2 === n % 2 : Math.floor(t * 1.6) % LAMP_Y.length === n) for (const x of [178, 810]) for (const [r, a] of [[30, 0.14], [22, 0.2], [14, 0.4], [7, 0.8]]) this.lamps.fillStyle(0xfff0aa, a).fillCircle(x, y, r); });
    const jx = STICK.x + this.lean * 14, jy = 738 + M.tall + Math.abs(this.lean) * 4;
    this.rod.clear().lineStyle(18, 0x4a2f55, 1).lineBetween(STICK.x, STICK.y, jx, jy + 20).lineStyle(11, 0xa28cb9, 1).lineBetween(STICK.x, STICK.y, jx, jy + 20).lineStyle(4, 0xd5c6e2, 1).lineBetween(STICK.x, STICK.y, jx, jy + 20);
    this.ball.setPosition(jx, jy); this.dome.setY(720 + M.tall + (this.press > 0 || this.holds.size ? 6 : 0));
  }
  private dress(img: Phaser.GameObjects.Image, kind: Body['kind'], tier: number): void {
    if (kind === 'egg') img.setTexture(eggKeyForTier(tier)).setOrigin(0.5, 114 / 128).setScale(0.5); else img.setTexture(key(kind === 'coin' ? 'coin0' : kind)).setOrigin(0.5, 1);
  }

  // ------------------------------------------------------------ fingers and keys
  private localX(q: Phaser.Input.Pointer): number { const m = this.p.getWorldTransformMatrix(); return (q.x - m.tx) / (m.scaleX || 1); }
  private makeLive(): void {
    const s = this.scene, inp = s.input, at = (x: number, y: number) => [OX + x * K, OY + y * K] as const;
    const glass = s.add.zone(...at(CLIP.x + CLIP.w / 2, 508 + M.tall / 2), CLIP.w * K, (356 + M.tall) * K).setInteractive({ useHandCursor: true }), knob = s.add.zone(...at(STICK.x - 30, STICK.y - 24), 200 * K, 140 * K).setInteractive({ useHandCursor: true });
    const pink = s.add.zone(...at(PINK.x, PINK.y), 130 * K, 110 * K).setInteractive({ useHandCursor: true }), wide = s.add.zone(-150, 396 - UP + GROW, 284, 88).setInteractive({ useHandCursor: true });
    this.p.add([glass, knob, pink, wide]);
    for (const z of [glass, knob]) z.on('pointerdown', (q: Phaser.Input.Pointer) => { if (this.stickFinger >= 0) return; this.stickFinger = q.id; this.stickFrom = this.localX(q); this.leanTo = 0; });
    for (const z of [pink, wide]) z.on('pointerdown', (q: Phaser.Input.Pointer) => { this.hold(q.id); });
    const move = (q: Phaser.Input.Pointer) => { if (q.id === this.stickFinger) this.leanTo = Phaser.Math.Clamp((this.localX(q) - this.stickFrom) / 44, -1, 1); };
    const up = (q: Phaser.Input.Pointer) => { if (q.id === this.stickFinger) { this.stickFinger = -1; this.leanTo = null; } this.letGo(q.id); };
    const space = (e: KeyboardEvent) => { if (!e.repeat) this.hold(-9); }, spaceUp = () => this.letGo(-9), off = () => { this.holds.clear(); this.main.setScale(1); this.stickFinger = -1; this.leanTo = null; };
    if (inp.manager.pointersTotal < 4) inp.addPointer(4 - inp.manager.pointersTotal);
    inp.on('pointermove', move); inp.on('pointerup', up); inp.on('pointerupoutside', up); window.addEventListener('blur', off); document.addEventListener('visibilitychange', off);
    this.keys = inp.keyboard?.createCursorKeys(); inp.keyboard?.on('keydown-SPACE', space); inp.keyboard?.on('keyup-SPACE', spaceUp);
    s.events.on(Phaser.Scenes.Events.UPDATE, this.tick, this);
    this.p.once(Phaser.GameObjects.Events.DESTROY, () => {
      inp.off('pointermove', move); inp.off('pointerup', up); inp.off('pointerupoutside', up); window.removeEventListener('blur', off); document.removeEventListener('visibilitychange', off); inp.keyboard?.off('keydown-SPACE', space); inp.keyboard?.off('keyup-SPACE', spaceUp);
      s.events.off(Phaser.Scenes.Events.UPDATE, this.tick, this); this.hum?.destroy(); if (this.tune?.isPlaying) this.tune.destroy(); music.hush(0);
      if (this.sim) { collectPush(game.state, this.sim, game.biome); game.commit(); }   // whatever fell in the last moment is paid
    });
  }
  private hold(id: number): void { if (!this.sim) return; if (!this.holds.size) this.holdT = 0; this.holds.add(id); this.main.setScale(0.96); this.drop(); }
  private letGo(id: number): void { if (this.holds.delete(id) && !this.holds.size) this.main.setScale(1); }
  private drop(): void {
    if (!this.sim) return;
    if (this.sim.out.length) this.pay();   // first pay what fell, so the saved pile and the wallet always fit together
    this.press = 0.16; this.play('button', 0, 1);
    if (!dropCoin(game.state, this.sim, game.biome, this.aim)) { this.said = `No coins left. Get ${PUSHER.coinsPerPlay} more!`; this.refresh(); return; }
    const quick = quickDrop(game.state, this.quick, this.clock);
    game.commit();   // the coin is out of the bag and on the pile, and saved; so is a free stack that was just won
    this.said = quick ? `Quick fingers! A free stack of ${PUSHER.stack} coins!` : '';
    if (quick) { this.cheer = 1.6; this.spin = this.clock; this.host.chime('mh_sfx_discover'); this.stackAt = Math.max(this.stackAt, this.clock + 0.35); }
    this.confirming = false; this.refresh();
  }

  // ------------------------------------------------------------ every frame
  private tick(_t: number, delta: number): void {
    if (!this.alive || !this.sim) return;
    this.left = Math.min(0.1, this.left + delta / 1000);
    while (this.left >= STEP) { this.left -= STEP; this.stepOnce(); }
    this.draw(); this.hums();
  }
  private stepOnce(): void {
    const sim = this.sim!, dt = STEP, k = this.keys; this.clock += dt;
    const want = (k?.right.isDown ? 1 : 0) - (k?.left.isDown ? 1 : 0) || this.leanTo || 0;
    this.lean += (want - this.lean) * Math.min(1, dt * 16); this.aim = Phaser.Math.Clamp(this.aim + want * dt * 1.1, -1, 1);
    if (this.holds.size) { this.holdT += dt; if (this.holdT >= PUSHER.holdSec) { this.holdT -= PUSHER.holdSec; this.drop(); } }
    this.press = Math.max(0, this.press - dt); this.cheer = Math.max(0, this.cheer - dt);
    const falling = sim.bodies.filter(b => b.vy < -250); sim.step(dt);
    for (const b of falling) if (b.on) this.play(b.kind === 'coin' ? (b.id % 2 ? 'land_b' : 'land_a') : 'prize', 0.06, 0.8);
    if (sim.up > this.wasUp && sim.up > M.upMid - M.upSwing * 0.55 && this.wasUp <= M.upMid - M.upSwing * 0.55) this.play('shuffle', 3, 0.9);
    this.wasUp = sim.up;
    if (game.state.push.stacks && this.clock >= this.stackAt) { this.stackAt = this.clock + 0.9; if (dropStack(game.state, sim, this.aim)) { game.commit(); this.stackLands = this.clock + 0.32; } }   // one tower after the other
    if (this.stackLands && this.clock >= this.stackLands) { this.stackLands = 0; this.play('cascade', 0.5, 0.9); }
    if (sim.out.length && this.clock >= this.collectAt) this.pay();
    for (const t of this.tray) { t.age += dt; t.v += 900 * dt; t.y += t.v * dt; if (t.y > t.rest) { t.y = t.rest; t.v = Math.abs(t.v) < 60 ? 0 : t.v * -0.3; } t.img.setY(t.y).setAlpha(Math.min(1, t.age * 12)); }
    if (this.clock > this.tuneAt) { this.tuneAt = this.clock + 24 + Math.random() * 24; this.playTune(); }
  }
  /** Pays what fell, saves, then shows it in the tray. */
  private pay(): void {
    this.collectAt = this.clock + 0.2;
    const got = collectPush(game.state, this.sim!, game.biome); game.commit();
    for (const { win, x } of got) {
      this.won[win.kind] = (this.won[win.kind] ?? 0) + 1; this.falls.push(this.clock); this.toTray(win, x);
      if (win.kind !== 'coin') { this.cheer = 1.6; this.spin = this.clock; this.said = `You won ${this.nameOf(win)}!`; this.play('prize', 0.1, 1); this.host.chime('mh_sfx_discover'); }
    }
    this.falls = this.falls.filter(t => this.clock - t < 0.8);
    if (this.falls.length >= 6) this.play('cascade', 1.8, 1); else this.play('tray', 0.35, 0.8);
    this.refresh();
  }
  private nameOf(w: PushWin): string {
    if (w.kind === 'egg') { const n = RARITIES[w.tier].name; return `${/^[AEIOU]/.test(n) ? 'an' : 'a'} ${n} egg`; }
    return w.kind === 'bag' ? `a coin pack: ${fmt(w.n)} coins` : w.kind === 'basket' ? `a basket: ${w.n} ${itemName(w.item)}` : w.kind === 'gold' ? 'a gold Mochi fruit' : w.kind === 'fruit' ? 'a Mochi fruit' : `${fmt(w.n)} coins`;
  }
  private toTray(w: PushWin, x: number): void {
    const img = this.scene.add.image(Phaser.Math.Clamp(sx(x * 0.8), 300, 690), 0, key('coin0')).setAlpha(0), rest = 903 + M.tall + Math.random() * 18;
    this.dress(img, w.kind, w.tier); if (w.kind === 'coin') img.setOrigin(0.5, 1);
    this.trayBox.add(img); img.setDepth(rest); this.tray.push({ img, y: 890 + M.tall, v: 0, rest, age: 0 });
    while (this.tray.length > TRAY_MAX) this.tray.shift()!.img.destroy();
    this.trayBox.sort('depth');
  }

  // ------------------------------------------------------------ sound
  private play(n: typeof SOUNDS[number], gap: number, volume: number): void {
    if (this.clock - (this.heard[n] ?? -9) < gap) return; this.heard[n] = this.clock; sfx(this.scene, snd(n), volume, 'sound', Math.random() * 160 - 80);
  }
  private hums(): void {
    const level = loadSettings().sound, k = snd('hum');
    if (level <= 0) { this.hum?.stop(); return; }
    if (!this.hum && this.scene.cache.audio.exists(k)) this.hum = this.scene.sound.add(k, { loop: true });
    if (this.hum && !this.hum.isPlaying) this.hum.play({ loop: true, volume: level });
  }
  /** A little music box tune now and then; the song steps back for it. */
  private playTune(): void {
    const level = loadSettings().sound; this.lastTune = (this.lastTune + 1 + Math.floor(Math.random() * 3)) % 4; const k = snd(`tune${this.lastTune + 1}`);
    if (level <= 0 || !this.scene.cache.audio.exists(k)) return;
    this.tune?.destroy(); this.tune = this.scene.sound.add(k); music.hush(this.tune.duration + 0.5); this.tune.play({ volume: level });
  }

  // ------------------------------------------------------------ buttons and text
  private tapBuy(): void {
    this.host.tap(); const s = game.state, coins = pushPlays(s) > 0;
    if (!coins && !this.confirming) { this.confirming = true; this.refresh(); return; }
    this.confirming = false; const r = buyPush(s, coins ? 'coins' : 'crystals');
    if (r.ok) { game.commit(); this.host.chime('mh_sfx_discover'); this.said = ''; } else this.said = r.why;
    this.refresh();
  }
  private refresh(): void {
    if (!this.alive) return;
    const s = game.state, n = s.push.coins, plays = pushPlays(s), wait = pushWait(s), price = pushPrice(s), mine = earnedCrystals(s.ledger), one = (k: string, a: string, b: string) => this.won[k] ? `${fmt(this.won[k])} ${this.won[k] === 1 ? a : b}` : '';
    setFitted(this.status, `Coins left: ${fmt(n)}`, { w: 600, h: 42 });
    const list = [one('coin', 'coin', 'coins'), one('egg', 'egg', 'eggs'), one('fruit', 'fruit', 'fruit'), one('gold', 'gold fruit', 'gold fruit'), one('basket', 'basket', 'baskets'), one('bag', 'coin pack', 'coin packs')].filter(Boolean).join(', ');
    setFitted(this.list, this.said || (list ? `Won: ${list}` : n ? 'Push the pile over the edge!' : `Get ${PUSHER.coinsPerPlay} coins to start.`), { w: 600, h: 28 });
    this.main.setEnabled(!!this.sim && n > 0);
    this.buy.setLabel(plays ? `${PUSHER.coinsPerPlay} coins · ${withCoin(price)}` : this.confirming ? `Yes, spend ${PUSHER.playCrystals} ◆` : `${PUSHER.coinsPerPlay} coins · ${PUSHER.playCrystals} ◆`);
    this.buy.setEnabled(plays ? s.ledger.wallet.coins >= price : mine >= PUSHER.playCrystals);
    const ads = adStatus(s);
    this.adBtn?.setLabel(ads.left ? `Watch an ad: ${PUSHER.coinsPerPlay} coins to drop (${ads.left} left)` : `More ads in ${countdown(ads.wait)}`); this.adBtn?.setEnabled(ads.left > 0 && !game.adPlaying);
    setFitted(this.note, `${plays} of ${PUSHER.plays} coin plays ready${wait ? ` · next in ${duration(wait)}` : ''}`, { w: 600, h: 28 });
    setFitted(this.wallet, n > 0 ? stackRest(s) > 0 ? `Next free stack in ${Math.ceil(stackRest(s))} s` : `${PUSHER.quickCoins} quick drops bring a free stack of ${PUSHER.stack}!` : plays ? 'Hold Drop for one coin a second.' : s.ledger.bought ? `You earned ${fmt(mine)} ◆ to play with (bought ones don't count)` : `You have ${fmt(mine)} ◆`, { w: 600, h: 28 });
  }
}
