import { tr } from '../core/i18n.ts';
import Phaser from 'phaser';
import { game } from '../game/service.ts';
import { countdown } from '../core/ads.ts';
import { adStatus } from '../game/economy.ts';
import { earnedCrystals } from '../game/ledger.ts';
import { aPack } from '../data/cards.ts';
import { packFrames, packKey, queueCardArt } from './cardArt.ts';
import { buyPush, collectPush, dropCoin, dropStack, quickDrop, stackRest, openPusher, pushPlays, pushPrice, pushWait, testPacks, type PushWin } from '../game/pusher.ts';
import { drawOrder, M, pegsOf, type Body, type Pusher } from '../game/pusherSim.ts';
import { PUSHER } from '../data/pusher.ts';
import { itemName } from '../data/kitchen.ts';
import { music } from '../core/music.ts';
import { loadSettings } from '../core/settings.ts';
import { sfx } from '../core/sfx.ts';
import { duration, num as fmt, PUSH_COIN, withCoin } from './format.ts';
import { markFrame, setFitted } from './fit.ts';
import { C, CSS, FONT, makeButton, panel, paper, type Button } from './theme.ts';
import { jelly, LOOK } from './jelly.ts';
import { eggKeyForTier, stir } from '../world/views.ts';
import { anEgg } from '../game/eggShop.ts';
import type { MachineHost } from './machineHost.ts';

// The Mochi Push mini game. game/pusherSim.ts moves every coin, game/pusher.ts pays what falls and saves it before the tray shows it; this window draws and steers.
const DIR = 'assets/mochi_hollow/world/pusher/', key = (n: string) => `px_push_${n}`, snd = (n: string) => `mh_push_${n}`;
const PICS = ['cabinet', 'garden', 'rim', 'sign', 'signcoin', 'coin0', 'coin0m', 'coin1', 'coin2', 'coin3', 'bag', 'basket', 'fruit', 'gold', 'ball', 'dome'] as const;
/** The machine's own sounds and music box tunes (sources in work/raw/machines/pusher). Quieter than the other machines on purpose (owner, 2026-12-20). */
const SOUNDS = ['button', 'land_a', 'land_b', 'tray', 'cascade', 'shuffle', 'prize', 'hum', 'tune1', 'tune2', 'tune3', 'tune4'] as const;
// It fills the whole screen (owner, 2026-12-21): the machine as large as it fits, one card with the buttons under it, or beside it on a wide screen.
// Machine units are the 512 px drawing at double size; the cabinet covers x 88 to 900 and y 14 to 1244 of them. The ad button needs a row of its own; no ads in release builds yet (see core/ads.ts).
const BODY = { x: 494, y: 14, w: 816, h: 1230 }, CARD = { w: 624, h: 258 + (import.meta.env.DEV ? 74 : 0) }, HEAD = 22, SLIM = 132, FEET = 44;   // the name and the ✕ stand beside the sleeping Mochi on the roof
const MIDX = 495, CLIP = { x: 226, y: 330, w: 540 }, S0 = 502;
const sx = (x: number) => Math.round(MIDX + x), sy = (z: number, y: number) => Math.round(S0 + z * 0.5 - y * 0.87);
const LAMP_Y = [388, 456, 524, 574, 632, 700, 750, 807, 879], STICK = { x: 335, y: 794 + M.tall }, SIGN = { x: 516, y: 263 }, PINK = { x: 670, y: 766 + M.tall }, TRAY_MAX = 26, STEP = 1 / 60;
/** The coins just won: size of the label, seconds it stays after the last coin, seconds it takes to fade. */
const GAIN = { w: 216, h: 62, stay: 2.6, fade: 1.8 };
type InTray = { img: Phaser.GameObjects.Image; y: number; v: number; rest: number; age: number };

/** The screen around the middle of the window: its size, and the edges a notch takes. */
export type Room = { w: number; h: number; top: number; bottom: number; left: number; right: number };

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
  private said = ''; private news = ''; private newsAt = 0; private confirming = false;
  private status!: Phaser.GameObjects.Text; private list!: Phaser.GameObjects.Text; private note!: Phaser.GameObjects.Text; private wallet!: Phaser.GameObjects.Text;
  private main!: Button; private buy!: Button; private adBtn?: Button;
  private scene: Phaser.Scene; private p: Phaser.GameObjects.Container; private host: MachineHost;
  private sky!: Phaser.GameObjects.Graphics; private stars: { im: Phaser.GameObjects.Image; u: number; v: number; o: number; s: number }[] = []; private halo!: Phaser.GameObjects.Image; private card!: Phaser.GameObjects.Container; private slim = false; private ad?: () => void; private shut!: Button; private devPacks?: Button;
  /** Coins just won (owner, 2026-12-21): shown at the top right, counted up with the new total, then they fade. */
  private gainBox!: Phaser.GameObjects.Container; private gainText!: Phaser.GameObjects.Text; private totalText!: Phaser.GameObjects.Text; private gain = 0; private gainShown = 0; private totalShown = 0; private gainAt = -9; private room: Room;

  constructor(scene: Phaser.Scene, panel: Phaser.GameObjects.Container, host: MachineHost, room: Room, ad?: () => void) {
    this.scene = scene; this.p = panel; this.host = host; this.room = room; const p = panel;
    // behind the machine: a soft evening arcade, lights that come and go, and a warm glow
    this.sky = scene.add.graphics(); this.halo = scene.add.image(0, 0, 'mh_soft_glow').setTint(0xffc9ec).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.55); p.add([this.sky, this.halo]);
    const tones = [0xffd98a, 0xffb4dc, 0xbfe6ff, 0xd9c2ff]; for (let i = 0; i < 26; i++) { const im = scene.add.image(0, 0, 'mh_soft_glow').setTint(tones[i % 4]).setBlendMode(Phaser.BlendModes.ADD); this.stars.push({ im, u: (i * 0.618) % 1, v: (i * 0.7549 + 0.3) % 1, o: i * 1.7, s: 34 + (i * 37) % 80 }); p.add(im); }
    this.ad = ad; this.card = scene.add.container(0, 0); p.add(this.card); this.layCard(false);
    this.shut = makeButton(scene, 0, 0, 62, 58, '✕', () => { host.tap(); host.close(); }, false, 26);
    p.add(this.shut);
    { const g = scene.add.graphics(), w = GAIN.w, h = GAIN.h; g.fillStyle(C.plumDeep, 0.3).fillRoundedRect(-w, -h / 2 + 5, w, h, 22); jelly(g, -w, -h / 2, w, h, 22, paper(), { ...LOOK.chip, rim: 4, edge: C.honey }); markFrame(g, -w, -h / 2, w, h, 6);   // a counter of jelly with a gold rim; its shadow stays dark
      this.gainText = host.txt(-w / 2, -11, '', 25, '#8a5a14', FONT.display).setOrigin(0.5); this.totalText = host.txt(-w / 2, 16, '', 17, CSS.shadow).setOrigin(0.5);
      this.gainBox = scene.add.container(0, 0, [g, this.gainText, this.totalText]).setVisible(false); p.add(this.gainBox); }
    if (import.meta.env.DEV) { this.devPacks = makeButton(scene, 0, 0, 210, 58, 'DEV: 3 card packs', () => { host.tap(); if (this.sim) testPacks(game.state, this.sim); }, false, 20); p.add(this.devPacks); }
    this.place();
    for (const k of SOUNDS) if (!scene.cache.audio.exists(snd(k))) scene.load.audio(snd(k), `${DIR}${k}.wav`);
    const packs = queueCardArt(scene), missing = PICS.filter(k => !scene.textures.exists(key(k)));
    for (const k of missing) scene.load.image(key(k), `${DIR}${k}.png`);
    if (missing.length || !packs) scene.load.once(Phaser.Loader.Events.COMPLETE, () => { if (this.alive) this.build(); }); else this.build();
    if (!scene.load.isLoading()) scene.load.start();
    const e = scene.time.addEvent({ delay: 250, loop: true, callback: () => { if (this.alive) this.refresh(); else e.remove(); } });
    this.refresh();
  }
  /** The card with the coins and the buttons. `slim`: one line of text and one row of buttons, so that the machine can fill the width of a short screen. */
  private layCard(slim: boolean): void {
    this.slim = slim; this.card.removeAll(true); this.adBtn = undefined; this.holds.clear();
    const scene = this.scene, host = this.host, ad = this.ad, g = scene.add.graphics(), w = CARD.w, h = slim ? SLIM : CARD.h; panel(g, -w / 2, 0, w, h, 34, { drop: 8 }); g.lineStyle(3, C.honey, 0.9).strokeRoundedRect(-w / 2 + 8, 8, w - 16, h - 16, 27); markFrame(g, -w / 2, 0, w, h, 10);
    if (slim) {
      const n = ad ? 3 : 2, bw = (w - 32 - (n - 1) * 10) / n, x = (k: number) => -w / 2 + 16 + bw / 2 + k * (bw + 10), y = 88;
      this.status = host.txt(-w / 2 + 26, 30, '', 27, CSS.plum, FONT.display).setOrigin(0, 0.5); this.list = host.txt(w / 2 - 26, 31, '', 19, CSS.shadow).setOrigin(1, 0.5);
      this.buy = makeButton(scene, x(0), y, bw, 66, '', () => this.tapBuy(), false, 23); this.main = makeButton(scene, x(n - 1), y, bw, 66, tr('Drop'), () => { /* the finger itself drops */ }, true, 30);
      this.note = host.txt(0, 0, '', 20).setVisible(false); this.wallet = host.txt(0, 0, '', 20).setVisible(false); this.card.add([g, this.status, this.list, this.main, this.buy, this.note, this.wallet]);
      if (ad) { this.adBtn = makeButton(scene, x(1), y, bw, 66, '', () => { host.tap(); ad(); }, false, 21); this.card.add(this.adBtn); }
    } else {
      this.status = host.txt(0, 38, '', 32, CSS.plum, FONT.display).setOrigin(0.5); this.list = host.txt(0, 74, '', 20, CSS.shadow).setOrigin(0.5);
      this.main = makeButton(scene, 148, 134, 284, 80, tr('Drop'), () => { /* the finger itself drops, see makeLive */ }, true, 32);
      this.buy = makeButton(scene, -148, 134, 284, 80, '', () => this.tapBuy(), false, 24);
      this.note = host.txt(0, h - 57, '', 20, CSS.shadow).setOrigin(0.5); this.wallet = host.txt(0, h - 29, '', 20, CSS.shadow).setOrigin(0.5);
      this.card.add([g, this.status, this.list, this.main, this.buy, this.note, this.wallet]);
      if (ad) { this.adBtn = makeButton(scene, 0, 214, 580, 62, '', () => { host.tap(); ad(); }, false, 24); this.card.add(this.adBtn); }
    }
    const press = scene.add.zone(this.main.x, this.main.y, slim ? 200 : 284, slim ? 74 : 88).setInteractive({ useHandCursor: true }); press.on('pointerdown', (q: Phaser.Input.Pointer) => this.hold(q.id)); this.card.add(press);
  }
  private get alive(): boolean { return this.p.active; }
  /** A new screen size, or the phone was turned. */
  resize(room: Room): void { this.room = room; if (this.alive) this.place(); this.refresh(); }
  /** Everything in its place: the machine takes all the room the card leaves. The middle of the screen is 0, 0. */
  private place(): void {
    const r = this.room, x0 = -r.w / 2 + r.left, x1 = r.w / 2 - r.right, y0 = -r.h / 2 + r.top, y1 = r.h / 2 - r.bottom, W = x1 - x0, H = y1 - y0, wide = W > H, g = this.sky.clear(), dw = r.w / 2 + 2, dh = r.h / 2 + 2; let mx: number, my: number, z: number;
    g.fillGradientStyle(0x5b3f86, 0x5b3f86, 0xc98bc4, 0xc98bc4, 1).fillRect(-dw, -dh, dw * 2, dh * 1.25).fillGradientStyle(0xc98bc4, 0xc98bc4, 0xffc7b8, 0xffc7b8, 1).fillRect(-dw, dh * 0.25 - 1, dw * 2, dh * 0.75 + 1);
    // the slim card: on an upright screen where the full card would leave the machine narrower than the screen (owner, 2026-12-21); tablets keep the full one
    const full = Math.min(1.25, (W - 12) / CARD.w, H * 0.27 / CARD.h), slim = !wide && W / H <= 0.7 && (H - CARD.h * full - 14 - HEAD - 6) / BODY.h < (W - 4) / BODY.w * 0.985; if (slim !== this.slim) this.layCard(slim);
    if (slim) {   // the machine's feet stand behind the card
      const c = Math.min(1.25, (W - 12) / CARD.w), room = H - SLIM * c - 16; z = Math.min((W - 4) / BODY.w, room / (BODY.h - FEET)); const spare = room - (BODY.h - FEET) * z;
      mx = (x0 + x1) / 2; my = y0 + 8 + spare * 0.6 + BODY.h * z / 2; this.card.setScale(c).setPosition(mx, y1 - SLIM * c - 8);
    } else if (wide) {
      const c = Math.min(1.25, Math.max(0.62, (W * 0.46) / CARD.w)); z = Math.min((H - 12) / BODY.h, (W - CARD.w * c - 48) / BODY.w); const mw = BODY.w * z, gap = (W - mw - CARD.w * c) / 3;
      mx = x0 + gap + mw / 2; my = (y0 + y1) / 2; this.card.setScale(c).setPosition(x1 - gap - CARD.w * c / 2, Math.min(y1 - CARD.h * c - 12, (y0 + y1 - CARD.h * c + HEAD) / 2));
    } else {
      const c = full, room = H - CARD.h * c - 14; z = Math.min((W - 4) / BODY.w, (room - HEAD - 6) / BODY.h); const spare = room - HEAD - BODY.h * z;
      mx = (x0 + x1) / 2; my = y0 + HEAD + spare / 2 + BODY.h * z / 2; this.card.setScale(c).setPosition(mx, y1 - CARD.h * c - 10 - spare * 0.12);
    }
    this.shut.setPosition(x1 - 42, y0 + 40); this.gainBox.setPosition(x1 - 82, y0 + 40); this.devPacks?.setPosition(wide ? this.card.x - CARD.w * this.card.scale / 2 + 110 : x0 + 116, y0 + 40);
    // behind the machine: rays from its sign, and light on the floor
    g.fillStyle(0xffffff, 0.05); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + 0.13, l = r.w + r.h, y = my - BODY.h * z * 0.3; g.fillTriangle(mx, y, mx + Math.cos(a) * l, y + Math.sin(a) * l, mx + Math.cos(a + 0.24) * l, y + Math.sin(a + 0.24) * l); }
    g.fillStyle(0x3e2a5c, 0.3).fillEllipse(mx, my + BODY.h * z / 2 - 6, BODY.w * z * 1.04, 54 * z);
    this.halo.setPosition(mx, my - BODY.h * z * 0.1).setDisplaySize(BODY.w * z * 2.1, BODY.h * z * 1.5); this.box?.setScale(z).setPosition(mx - BODY.x * z, my - (BODY.y + BODY.h / 2) * z);
    this.stars.forEach(s => s.im.setPosition((s.u - 0.5) * r.w, (s.v - 0.5) * r.h).setDisplaySize(s.s, s.s)); this.twinkle();
  }
  private twinkle(): void { const calm = this.host.reduce, t = this.clock; for (const s of this.stars) s.im.setAlpha(calm ? 0.4 : 0.22 + 0.4 * (0.5 + 0.5 * Math.sin(t * 0.9 + s.o))); }

  // ------------------------------------------------------------ the machine
  private build(): void {
    const s = this.scene, pic = (n: string, x: number, y: number, z = 1) => s.add.image(x, y, key(n)).setOrigin(0).setScale(z);
    queueCardArt(s); for (const n of PICS) s.textures.get(key(n)).setFilter(Phaser.Textures.FilterMode.NEAREST);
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
    this.sign = pic('sign', 0, 0, 2); this.ball = s.add.image(0, 0, key('ball')).setScale(2); this.dome = pic('dome', 623, 720 + M.tall, 2);
    this.box = s.add.container(0, 0, [garden, this.water, this.back, ...this.rims, pegs, this.pile, this.chute, pic('cabinet', 0, 0, 2), this.sign, this.coin, ...this.glow, this.lamps, this.trayBox, this.rod, this.ball, this.dome]);
    this.p.addAt(this.box, this.p.getIndex(this.card)); this.place();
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
      if (!img) { img = b.kind === 'egg' ? this.scene.add.sprite(0, 0, key('coin0')) : this.scene.add.image(0, 0, key('coin0')); this.pile.add(img); this.pics.set(b.id, img); if (b.kind !== 'coin') this.dress(img, b.kind, b.tier); }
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
    if (kind === 'egg') { img.setTexture(eggKeyForTier(tier)).setOrigin(0.5, 114 / 128).setScale(0.5); if (img instanceof Phaser.GameObjects.Sprite) stir(img); } else if (kind === 'pack') img.setTexture(packKey(tier), packFrames(tier) > 1 ? 0 : undefined).setOrigin(0.5, 116 / 128).setScale(0.55); else img.setTexture(key(kind === 'coin' ? 'coin0' : kind)).setOrigin(0.5, 1);
  }

  // ------------------------------------------------------------ fingers and keys
  private localX(q: Phaser.Input.Pointer): number { const m = this.box.getWorldTransformMatrix(); return (q.x - m.tx) / (m.scaleX || 1) * 0.75; }
  private makeLive(): void {
    const s = this.scene, inp = s.input;
    const glass = s.add.zone(CLIP.x + CLIP.w / 2, 508 + M.tall / 2, CLIP.w, 356 + M.tall).setInteractive({ useHandCursor: true }), knob = s.add.zone(STICK.x - 10, STICK.y - 24, 260, 150).setInteractive({ useHandCursor: true });
    const pink = s.add.zone(PINK.x, PINK.y, 180, 130).setInteractive({ useHandCursor: true });
    this.box.add([glass, knob, pink]);
    for (const z of [glass, knob]) z.on('pointerdown', (q: Phaser.Input.Pointer) => { if (this.stickFinger >= 0) return; this.stickFinger = q.id; this.stickFrom = this.localX(q); this.leanTo = 0; });
    pink.on('pointerdown', (q: Phaser.Input.Pointer) => { this.hold(q.id); });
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
  private hold(id: number): void { if (!this.sim) return; if (!this.holds.size) this.holdT = PUSHER.holdSec - PUSHER.holdFirst; this.holds.add(id); this.main.setScale(0.96); this.drop(); }
  private letGo(id: number): void { if (this.holds.delete(id) && !this.holds.size) this.main.setScale(1); }
  /** `held`: the button is being held down. Those coins never count as quick fingers; only taps win a free stack. */
  private drop(held = false): void {
    if (!this.sim) return;
    if (this.sim.out.length) this.pay();   // first pay what fell, so the saved pile and the wallet always fit together
    this.press = 0.16; this.play('button', 0, 1);
    if (!dropCoin(game.state, this.sim, game.biome, this.aim)) { this.said = tr`No ${PUSH_COIN} left. Get ${PUSHER.coinsPerPlay} more!`; this.refresh(); return; }
    const quick = !held && quickDrop(game.state, this.quick, this.clock);
    game.commit();   // the coin is out of the bag and on the pile, and saved; so is a free stack that was just won
    this.said = quick ? tr`Quick fingers! A free stack of ${PUSHER.stack} ${PUSH_COIN}!` : '';
    if (quick) { this.cheer = 1.6; this.spin = this.clock; this.host.chime('mh_sfx_discover'); this.stackAt = Math.max(this.stackAt, this.clock + 0.35); }
    this.confirming = false; this.refresh();
  }

  // ------------------------------------------------------------ every frame
  private tick(_t: number, delta: number): void {
    if (!this.alive || !this.sim) return;
    this.left = Math.min(0.1, this.left + delta / 1000);
    while (this.left >= STEP) { this.left -= STEP; this.stepOnce(); }
    this.draw(); this.hums(); this.twinkle(); this.showGain(delta / 1000);
  }
  private showGain(dt: number): void {
    if (this.gain <= 0) return;
    const have = game.state.ledger.wallet.coins, idle = this.clock - this.gainAt, k = this.host.reduce ? 1 : Math.min(1, dt * 5), near = (a: number, b: number) => Math.abs(b - a) <= Math.max(1, Math.abs(b) * 1e-3) ? b : a + (b - a) * k;
    this.gainShown = near(this.gainShown, this.gain); this.totalShown = near(this.totalShown, have);
    setFitted(this.gainText, `+${withCoin(Math.round(this.gainShown))}`, { w: GAIN.w - 24, h: 32 }); setFitted(this.totalText, withCoin(Math.round(this.totalShown)), { w: GAIN.w - 24, h: 22 });
    const a = idle < GAIN.stay ? 1 : 1 - (idle - GAIN.stay) / GAIN.fade; this.gainBox.setVisible(a > 0).setAlpha(Phaser.Math.Clamp(a, 0, 1));
    if (a <= 0) { this.gain = 0; this.gainShown = 0; }
  }
  private stepOnce(): void {
    const sim = this.sim!, dt = STEP, k = this.keys; this.clock += dt;
    const want = (k?.right.isDown ? 1 : 0) - (k?.left.isDown ? 1 : 0) || this.leanTo || 0;
    this.lean += (want - this.lean) * Math.min(1, dt * 16); this.aim = Phaser.Math.Clamp(this.aim + want * dt * 1.1, -1, 1);
    if (this.holds.size) { this.holdT += dt; if (this.holdT >= PUSHER.holdSec) { this.holdT -= PUSHER.holdSec; if (game.state.push.coins > 0) this.drop(true); } }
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
      if (win.kind !== 'coin') { this.cheer = 1.6; this.spin = this.clock; this.said = tr`You won ${this.nameOf(win)}!`; this.play('prize', 0.1, 1); this.host.chime('mh_sfx_discover'); }
    }
    const coins = got.reduce((a, { win }) => a + (win.kind === 'coin' || win.kind === 'bag' ? win.n : 0), 0);
    if (coins) { if (this.gain <= 0) { this.totalShown = game.state.ledger.wallet.coins - coins; this.gainShown = 0; } this.gain += coins; this.gainAt = this.clock; }
    this.falls = this.falls.filter(t => this.clock - t < 0.8);
    if (this.falls.length >= 6) this.play('cascade', 1.8, 1); else this.play('tray', 0.35, 0.8);
    this.refresh();
  }
  private nameOf(w: PushWin): string {
    if (w.kind === 'egg') return anEgg(w.tier);
    if (w.kind === 'pack') return aPack(w.tier, false);
    return w.kind === 'bag' ? tr`a coin pack: ${fmt(w.n)} coins` : w.kind === 'basket' ? tr`a basket: ${w.n} ${itemName(w.item)}` : w.kind === 'gold' ? tr('a gold Mochi fruit') : w.kind === 'fruit' ? tr('a Mochi fruit') : tr`${fmt(w.n)} coins`;
  }
  private toTray(w: PushWin, x: number): void {
    const img = this.scene.add.sprite(Phaser.Math.Clamp(sx(x * 0.8), 300, 690), 0, key('coin0')).setAlpha(0), rest = 903 + M.tall + Math.random() * 18;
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
    const s = game.state, n = s.push.coins, plays = pushPlays(s), wait = pushWait(s), price = pushPrice(s), mine = earnedCrystals(s.ledger), one = (k: string, a: string, b: (n: string) => string) => this.won[k] ? this.won[k] === 1 ? a : b(fmt(this.won[k])) : '';
    const slim = this.slim; setFitted(this.status, tr`${PUSH_COIN} left: ${fmt(n)}`, { w: slim ? 240 : 600, h: 42 });
    const list = [one('coin', `1 ${PUSH_COIN}`, n => `${n} ${PUSH_COIN}`), one('egg', tr('1 egg'), n => tr`${n} eggs`), one('fruit', tr('1 fruit'), n => tr`${n} fruit`), one('gold', tr('1 gold fruit'), n => tr`${n} gold fruit`), one('basket', tr('1 basket'), n => tr`${n} baskets`), one('bag', tr('1 coin pack'), n => tr`${n} coin packs`), one('pack', tr('1 card pack'), n => tr`${n} card packs`)].filter(Boolean).join(', ');
    const won = this.said || (list ? tr`Won: ${list}` : n ? tr('Push the pile over the edge!') : tr`Get ${PUSHER.coinsPerPlay} ${PUSH_COIN} to start.`);
    this.main.setEnabled(!!this.sim && n > 0);
    this.buy.setLabel(plays ? `${PUSHER.coinsPerPlay} ${PUSH_COIN} : ${withCoin(price)}` : this.confirming ? tr`Yes, spend ${PUSHER.playCrystals} ◆` : `${PUSHER.coinsPerPlay} ${PUSH_COIN} : ${PUSHER.playCrystals} ◆`);
    this.buy.setEnabled(plays ? s.ledger.wallet.coins >= price : mine >= PUSHER.playCrystals);
    const ads = adStatus(s);
    this.adBtn?.setLabel(ads.left ? slim ? tr`Ad: ${PUSHER.coinsPerPlay} ${PUSH_COIN}` : tr`Watch an ad: ${PUSHER.coinsPerPlay} ${PUSH_COIN} (${ads.left} left)` : tr`More ads in ${countdown(ads.wait)}`); this.adBtn?.setEnabled(ads.left > 0 && !game.adPlaying);
    const ready = tr`${plays} of ${PUSHER.plays} coin plays ready${wait ? tr` · next in ${duration(wait)}` : ''}`;
    const hint = n > 0 ? stackRest(s) > 0 ? tr`Next free stack in ${Math.ceil(stackRest(s))} s` : tr`${PUSHER.quickCoins} quick taps bring a free stack of ${PUSHER.stack} ${PUSH_COIN}!` : plays ? tr`Hold Drop to keep the ${PUSH_COIN} coming.` : s.ledger.bought ? tr`You earned ${fmt(mine)} ◆ to play with (bought ones don't count)` : tr`You have ${fmt(mine)} ◆`;
    // the slim card has one line: news first, then the three texts take turns
    if (this.said !== this.news) { this.news = this.said; this.newsAt = this.clock; }
    if (slim) setFitted(this.list, (this.clock - this.newsAt < 6 ? this.said : '') || (this.confirming ? hint : [won, ready, hint][Math.floor(this.clock / 5) % 3]), { w: 320, h: 28 });
    else { setFitted(this.list, won, { w: 600, h: 28 }); setFitted(this.note, ready, { w: 600, h: 28 }); setFitted(this.wallet, hint, { w: 600, h: 28 }); }
  }
}
