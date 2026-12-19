import Phaser from 'phaser';
import { game } from '../game/service.ts';
import { earnedCrystals } from '../game/ledger.ts';
import { buySpin, freeSpins, prizes, spin, spinsLeft, type Prize } from '../game/machine.ts';
import { secondsToNextDay } from '../game/goals.ts';
import { biomeDef } from '../data/biomes.ts';
import { MACHINE } from '../data/machine.ts';
import { RARITIES } from '../data/rarity.ts';
import { duration, num as fmt } from './format.ts';
import { fitText, setFitted } from './fit.ts';
import { C, CSS, FONT, makeButton, type Button } from './theme.ts';
import { idleKey, petFitScale, petOriginY, petReady, portraitKey, preparePixelArt, queuePixelPets, queuePortraits } from '../core/pixelMochi.ts';
import { eggKeyForTier } from '../world/views.ts';

// The Lucky Mochi Machine window. game/machine.ts decides every prize before anything moves here.
export const MACHINE_ART = { cabinet: 'px_machine_cabinet', knob: 'px_machine_knob', window: 'px_machine_window', world: 'px_machine_world' } as const;
export const MACHINE_WINDOW_H = 1130;
export function queueMachineArt(scene: Phaser.Scene): void {
  for (const [file, key] of Object.entries(MACHINE_ART)) if (!scene.textures.exists(key)) scene.load.image(key, `assets/mochi_hollow/world/machine/${file}.png`);
}
export interface MachineHost {
  txt(x: number, y: number, s: string, size?: number, color?: string, font?: string): Phaser.GameObjects.Text;
  tap(): void; chime(key: string): void; close(): void; toHatchery(): void; reduce: boolean; audit(where: string): void;
}
type Reel = { sprites: Phaser.GameObjects.Image[]; strip: string[]; pos: number };

// cabinet pixels (tools/make_machine_art.py) -> window units
const K = 0.86, X0 = -327, Y0 = -400, cx = (x: number) => X0 + x * K, cy = (y: number) => Y0 + y * K;
const REELS = [93, 200, 307].map(cx), REEL_Y = cy(265), STEP = 118, PIVOT = { x: cx(406), y: cy(334) }, SWING = 150 * K;
const LIST = { x: 82, w: 228, y: -352, row: 59 };
const GOLD = '#ffe2a0', SOFT = '#d9cbe8';
const percent = (p: number) => `${+(p * 100).toFixed(2)}%`;
const hex = (tier: number) => Phaser.Display.Color.HexStringToColor(RARITIES[tier].color).color;

export class MachineWindow {
  private list: Prize[] = [];
  private reels: Reel[] = [];
  private rod!: Phaser.GameObjects.Graphics;
  private knob!: Phaser.GameObjects.Image;
  private pull = 0;
  private busy = false;
  private confirming = false;
  private said = '';
  private rows?: Phaser.GameObjects.Container;
  private won?: Phaser.GameObjects.Container;
  private hint?: Phaser.GameObjects.Container;
  private status!: Phaser.GameObjects.Text;
  private note!: Phaser.GameObjects.Text;
  private wallet!: Phaser.GameObjects.Text;
  private sign!: Phaser.GameObjects.Text;
  private main!: Button;
  private buy!: Button;
  private bulbs!: Phaser.GameObjects.Graphics;
  private scene: Phaser.Scene;
  private p: Phaser.GameObjects.Container;
  private host: MachineHost;
  private biome = game.biome;

  constructor(scene: Phaser.Scene, panel: Phaser.GameObjects.Container, host: MachineHost) {
    this.scene = scene; this.p = panel; this.host = host;
    const p = panel;
    p.add(scene.add.image(0, 0, MACHINE_ART.window));
    p.add(fitText(host.txt(0, -506, 'Lucky Mochi Machine', 46, GOLD, FONT.display).setOrigin(0.5), { w: 480, h: 62 }));
    p.add(makeButton(scene, 292, -508, 60, 56, '✕', () => { host.tap(); host.close(); }, false, 26));

    // reels sit behind the cabinet, whose three windows are see-through
    const back = scene.add.graphics();
    for (const x of REELS) back.fillGradientStyle(0xe9d6bb, 0xe9d6bb, 0xfffaf0, 0xfffaf0, 1).fillRect(x - 44, REEL_Y - 64, 88, 64).fillGradientStyle(0xfffaf0, 0xfffaf0, 0xe9d6bb, 0xe9d6bb, 1).fillRect(x - 44, REEL_Y, 88, 64);
    p.add(back);
    for (const x of REELS) { const sprites = [0, 1, 2].map(() => scene.add.image(x, REEL_Y, MACHINE_ART.knob).setVisible(false)); p.add(sprites); this.reels.push({ sprites, strip: [], pos: 0 }); }
    this.rod = scene.add.graphics();
    p.add([scene.add.image(X0, Y0, MACHINE_ART.cabinet).setOrigin(0).setScale(K), this.rod]);
    this.sign = fitText(host.txt(cx(200), cy(119), 'Every spin wins!', 27, '#fff6e0', FONT.display).setOrigin(0.5), { w: 228, h: 42 }); p.add(this.sign);
    this.bulbs = scene.add.graphics(); p.add(this.bulbs); this.drawBulbs(0);
    if (!host.reduce) { let n = 0; this.every(320, () => this.drawBulbs(++n)); }
    this.knob = scene.add.image(0, 0, MACHINE_ART.knob).setScale(K); p.add(this.knob);
    this.drawLever(0); this.makeLeverLive();

    p.add(fitText(host.txt(LIST.x + LIST.w / 2, LIST.y - 24, "Today's prizes", 25, GOLD, FONT.display).setOrigin(0.5), { w: LIST.w, h: 34 }));
    this.status = host.txt(0, 292, '', 30, GOLD, FONT.display).setOrigin(0.5).setAlign('center'); p.add(this.status);
    this.main = makeButton(scene, -152, 366, 290, 84, 'Pull the lever', () => this.autoPull(), true, 30);
    this.buy = makeButton(scene, 152, 366, 290, 84, '', () => this.tapBuy(), false, 26);
    p.add([this.main, this.buy]);
    this.note = host.txt(0, 438, '', 21, SOFT).setOrigin(0.5); this.wallet = host.txt(0, 472, '', 21, SOFT).setOrigin(0.5);
    p.add([this.note, this.wallet, fitText(host.txt(0, 508, `Prize eggs go into your bag. Warm them at the ${biomeDef(this.biome).name} hatchery.`, 19, SOFT).setOrigin(0.5), { w: 550, h: 28 })]);
    this.every(500, () => this.refresh());
    this.loadPrizes();
    if (!game.state.machine.spins) this.teach();
    this.refresh();
  }
  private get alive(): boolean { return this.p.active; }
  private every(ms: number, fn: () => void): void {
    const e = this.scene.time.addEvent({ delay: ms, loop: true, callback: () => { if (this.alive) fn(); else e.remove(); } });
  }

  // ------------------------------------------------------------ prize list and reels
  private loadPrizes(then?: () => void): void {
    this.list = prizes(game.state, this.biome);
    const arts = this.list.map(x => x.species.art);
    const show = () => { if (!this.alive) return; this.drawList(); if (!this.busy) this.idleReels(); then?.(); };
    if (!queuePortraits(this.scene, arts)) { show(); return; }
    this.scene.load.once(Phaser.Loader.Events.COMPLETE, () => { if (this.alive) { queuePortraits(this.scene, arts); show(); } });
    if (!this.scene.load.isLoading()) this.scene.load.start();
  }
  private drawList(hot = -1): void {
    this.rows?.destroy();
    const root = this.rows = this.scene.add.container(0, 0), h = LIST.row - 7;
    this.p.add(root);
    this.list.forEach((x, i) => {
      const y = LIST.y + i * LIST.row, g = this.scene.add.graphics(), on = x.tier === hot, col = hex(x.tier), art = x.species.art;
      g.fillStyle(on ? 0xfff3c4 : 0xfff8ea, 1).fillRoundedRect(LIST.x, y, LIST.w, h, 14).fillStyle(col, on ? 0.45 : 0.22).fillRoundedRect(LIST.x, y, 58, h, { tl: 14, bl: 14, tr: 0, br: 0 });
      g.lineStyle(on ? 5 : 3, on ? C.honey : col, 1).strokeRoundedRect(LIST.x, y, LIST.w, h, 14);
      root.add([g, this.scene.add.image(LIST.x + 30, y + h - 5, portraitKey(art)).setOrigin(0.5, petOriginY(art)).setScale(petFitScale(art, 42, 0.5))]);
      const t = (ty: number, s: string, size: number, color: string, w: number) => root.add(fitText(this.host.txt(LIST.x + 66, ty, s, size, color).setOrigin(0, 0.5), { w, h: size + 8 }));
      t(y + 16, x.species.name, 18, CSS.plum, LIST.w - 76); t(y + 38, RARITIES[x.tier].name.replace('Glitched Encrypted', 'Glitched Enc.'), 15, CSS.shadow, LIST.w - 128);
      root.add(fitText(this.host.txt(LIST.x + LIST.w - 10, y + 38, percent(x.chance), 16, CSS.plum).setOrigin(1, 0.5), { w: 58, h: 22 }));
    });
  }
  private idleReels(): void {
    this.reels.forEach((r, i) => { r.strip = this.list.map((_, n) => this.list[(n + i * 3) % this.list.length].species.art); r.pos = 1; this.drawReel(r); });
  }
  private drawReel(r: Reel): void {
    const at = Math.round(r.pos);
    r.sprites.forEach((sp, k) => {
      const n = at + k - 1, art = r.strip[n], y = REEL_Y - (n - r.pos) * STEP;
      const on = art !== undefined && this.scene.textures.exists(portraitKey(art)); sp.setVisible(on);
      if (on) sp.setTexture(portraitKey(art)).setOrigin(0.5, petOriginY(art)).setScale(petFitScale(art, 84, 0.84)).setY(y + 42);
    });
  }

  // ------------------------------------------------------------ lever
  private drawLever(v: number): void {
    this.pull = v;
    const x = PIVOT.x + 20 + Math.sin(v * Math.PI) * 14, y = PIVOT.y - SWING + 2 * SWING * v, g = this.rod;
    g.clear().lineStyle(18, 0x3e2c4a, 1).lineBetween(PIVOT.x, PIVOT.y, x, y).lineStyle(11, 0xd9d0e4, 1).lineBetween(PIVOT.x, PIVOT.y, x, y).lineStyle(3, 0xffffff, 0.9).lineBetween(PIVOT.x - 2, PIVOT.y, x - 2, y);
    g.fillStyle(0x3e2c4a, 1).fillCircle(PIVOT.x, PIVOT.y, 14).fillStyle(0xf6cf6a, 1).fillCircle(PIVOT.x, PIVOT.y, 9);
    this.knob.setPosition(x, y);
  }
  private makeLeverLive(): void {
    const hit = this.scene.add.zone(PIVOT.x + 12, PIVOT.y, 78, SWING * 2 + 80).setInteractive({ useHandCursor: true });
    this.p.add(hit);
    let from: number | null = null, moved = 0;
    const move = (q: Phaser.Input.Pointer) => {
      if (from === null || this.busy) return;
      const d = (q.y - from) / (this.p.getWorldTransformMatrix().scaleY || 1); moved = Math.max(moved, Math.abs(d)); this.drawLever(Phaser.Math.Clamp(d / (SWING * 1.7), 0, 1));
    };
    const up = () => {
      if (from === null) return;
      from = null;
      if (this.busy) return;
      if (moved < 12) this.autoPull(); else if (this.pull > 0.65) this.go(); else this.leverBack();
    };
    hit.on('pointerdown', (q: Phaser.Input.Pointer) => { if (this.busy) return; if (this.won) this.dismiss(); from = q.y; moved = 0; });
    const inp = this.scene.input;
    inp.on('pointermove', move); inp.on('pointerup', up); inp.on('pointerupoutside', up);
    this.p.once(Phaser.GameObjects.Events.DESTROY, () => { inp.off('pointermove', move); inp.off('pointerup', up); inp.off('pointerupoutside', up); });
  }
  private leverBack(): void {
    const o = { v: this.pull };
    this.scene.tweens.add({ targets: o, v: 0, duration: 420, ease: 'Back.Out', onUpdate: () => { if (this.alive) this.drawLever(o.v); } });
  }
  private autoPull(): void {
    if (this.busy) return;
    if (this.won) this.dismiss();
    if (this.host.reduce) { this.go(); return; }
    this.busy = true;
    const o = { v: this.pull };
    this.scene.tweens.add({ targets: o, v: 1, duration: 380, ease: 'Quad.In', onUpdate: () => { if (this.alive) this.drawLever(o.v); }, onComplete: () => { this.busy = false; if (this.alive) this.go(); } });
  }

  // ------------------------------------------------------------ spin
  private go(): void {
    if (this.busy) return;
    const shown = this.list, r = spin(game.state, this.biome);
    this.leverBack();
    if (!r) { this.say(`No spins left. Next free spin in ${duration(secondsToNextDay(game.state))}.`); return; }
    game.commit();   // the egg is in the bag and saved before the reels move
    this.busy = true; this.confirming = false;
    this.hint?.destroy(); this.hint = undefined;
    this.host.chime('mh_sfx_place_decor'); this.say('Round and round…');
    const art = r.prize.species.art;
    const end = () => { if (this.alive) { this.drawList(r.prize.tier); this.reveal(r.prize); } };
    this.reels.forEach((reel, i) => {
      const at = Math.round(reel.pos), fill = (n: number) => shown[(n * 7 + i * 3) % shown.length].species.art;
      reel.strip = [...reel.strip.slice(at - 1, at + 2), ...Array.from({ length: 16 + i * 7 }, (_, n) => fill(n)), art, fill(i + 2)];
      const last = reel.strip.length - 2;
      reel.pos = 1;
      if (this.host.reduce) { reel.pos = last; this.drawReel(reel); if (i === 2) end(); return; }
      const o = { v: 1 };
      this.scene.tweens.add({ targets: o, v: last, duration: 1500 + i * 650, ease: 'Cubic.Out', onUpdate: () => { if (this.alive) { reel.pos = o.v; this.drawReel(reel); } },
        onComplete: () => { if (!this.alive) return; reel.pos = last; this.drawReel(reel); this.host.tap(); if (i === 2) this.scene.time.delayedCall(260, end); } });
    });
  }
  private reveal(x: Prize): void {
    const s = this.scene, art = x.species.art, r = RARITIES[x.tier];
    this.busy = false; this.host.chime('mh_sfx_discover');
    const root = this.won = s.add.container(cx(200) + 8, cy(330));
    this.p.add(root); this.sign.setVisible(false);
    const g = s.add.graphics();
    g.fillStyle(0x2a1d40, 1).fillRoundedRect(-160, -232, 320, 464, 34).lineStyle(6, C.honey, 1).strokeRoundedRect(-160, -232, 320, 464, 34);
    const rays = s.add.graphics({ x: 0, y: -62 });
    rays.fillStyle(hex(x.tier), 0.34);
    for (let i = 0; i < 12; i++) rays.slice(0, 0, 130, i * Math.PI / 6, i * Math.PI / 6 + 0.26).fillPath();
    const z = petFitScale(art, 168, 1.8), pet = s.add.sprite(0, 24, portraitKey(art)).setOrigin(0.5, petOriginY(art)).setScale(z);
    const t = (ty: number, str: string, size: number, color: string, h: number, font: string = FONT.body) => fitText(this.host.txt(0, ty, str, size, color, font).setOrigin(0.5).setAlign('center'), { w: 286, h, wrap: true });
    root.add([g, rays, pet, t(-200, 'You won!', 34, GOLD, 44, FONT.display), t(58, x.species.name, 34, '#ffffff', 46, FONT.display), t(98, `${r.name} · ${fmt(r.production)}× coins`, 21, GOLD, 28),
      s.add.image(-106, 200, eggKeyForTier(x.tier)).setOrigin(0.5, 114 / 128).setScale(0.62), fitText(this.host.txt(-66, 168, 'Its egg is in your bag', 21, SOFT).setOrigin(0, 0.5), { w: 208, h: 54, wrap: true })]);
    const hit = s.add.zone(0, 0, 320, 464).setInteractive({ useHandCursor: true });
    hit.on('pointerup', () => this.dismiss()); root.add(hit);
    if (!this.host.reduce) {
      root.setScale(0.5); s.tweens.add({ targets: root, scale: 1, duration: 320, ease: 'Back.Out' });
      s.tweens.add({ targets: rays, angle: 360, duration: 14000, repeat: -1 });
      s.tweens.chain({ targets: pet, tweens: [{ scaleX: z * 1.15, scaleY: z * 0.84, duration: 110, delay: 120 }, { scaleX: z * 0.93, scaleY: z * 1.1, y: -8, duration: 190, ease: 'Quad.Out' }, { scaleX: z, scaleY: z, y: 24, duration: 260, ease: 'Bounce.Out' }] });
      const play = () => { if (pet.active && petReady(s, art)) { preparePixelArt(s, [art]); pet.play(idleKey(art)); } };
      if (petReady(s, art)) play();
      else { queuePixelPets(s, [art]); s.load.once(Phaser.Loader.Events.COMPLETE, play); if (!s.load.isLoading()) s.load.start(); }
    }
    this.say(`${x.species.name} is in your bag!`);
    s.time.delayedCall(450, () => { if (this.alive) this.host.audit('machine win'); });
  }
  private dismiss(): void { this.won?.destroy(); this.won = undefined; this.sign.setVisible(true); this.said = ''; this.loadPrizes(); this.refresh(); }

  // ------------------------------------------------------------ buttons and text
  private say(text: string): void { this.said = text; if (this.alive) this.refresh(); }
  private tapBuy(): void {
    this.host.tap();
    if (this.busy) return;
    if (this.won) { this.host.close(); this.host.toHatchery(); return; }
    if (!this.confirming) { this.confirming = true; this.refresh(); return; }
    this.confirming = false;
    const r = buySpin(game.state);
    if (!r.ok) { this.say(r.why); return; }
    game.commit(); this.host.chime('mh_sfx_discover'); this.say('One more spin is ready. Pull the lever!');
  }
  private refresh(): void {
    const s = game.state, left = spinsLeft(s), free = freeSpins(s), n = MACHINE.spinCrystals, mine = earnedCrystals(s.ledger), rich = mine >= n;
    setFitted(this.status, this.said || (free ? 'Your free spin is ready!' : left ? `${left} spin${left > 1 ? 's' : ''} ready` : 'Come back tomorrow for a free spin'), { w: 600, h: 44 });
    this.main.setLabel(this.won ? 'Spin again' : free ? 'Free spin' : 'Pull the lever'); this.main.setEnabled(left > 0 && !this.busy);
    this.buy.setLabel(this.won ? 'Go to hatchery' : this.confirming ? `Yes, spend ${n} ◆` : `Buy a spin · ${n} ◆`); this.buy.setEnabled(!this.busy && (!!this.won || rich));
    setFitted(this.note, free ? 'One free spin every day' : `Next free spin in ${duration(secondsToNextDay(s))}`, { w: 600, h: 28 });
    setFitted(this.wallet, s.ledger.bought ? `You earned ${fmt(mine)} ◆ to spin with (bought ones don't count)` : `You have ${fmt(mine)} ◆`, { w: 600, h: 28 });
  }
  private drawBulbs(n: number): void {
    const g = this.bulbs.clear();
    for (let i = 0; i < 11; i++) for (const y of [66, 170]) {
      const x = cx(84 + i * 23.2), on = (i + n + (y > 100 ? 1 : 0)) % 2 === 0;
      if (on) g.fillStyle(0xfff3b0, 0.35).fillCircle(x, cy(y), 9);
      g.fillStyle(0x6b3a1a, 1).fillCircle(x, cy(y), 5.5).fillStyle(on ? 0xfffbe0 : 0xe0a040, 1).fillCircle(x, cy(y), 4);
    }
  }
  /** First visit: how it works, and an arrow beside the lever. */
  private teach(): void {
    const s = this.scene, root = this.hint = s.add.container(0, 0), g = s.add.graphics();
    this.p.add(root);
    g.fillStyle(C.cream, 1).fillRoundedRect(-310, -468, 620, 58, 22).lineStyle(4, C.honey, 1).strokeRoundedRect(-310, -468, 620, 58, 22);
    root.add([g, fitText(this.host.txt(0, -439, 'Welcome! Pull the lever down to spin. Every spin wins a Mochi egg.', 21, CSS.plum).setOrigin(0.5), { w: 590, h: 48 })]);
    const a = s.add.graphics({ x: PIVOT.x + 20, y: PIVOT.y + 28 });
    a.fillStyle(0xffe2a0, 1).lineStyle(4, 0x3e2c4a, 1).beginPath().moveTo(-9, 0).lineTo(9, 0).lineTo(9, 34).lineTo(24, 34).lineTo(0, 64).lineTo(-24, 34).lineTo(-9, 34).closePath().fillPath().strokePath();
    root.add(a);
    if (!this.host.reduce) s.tweens.add({ targets: a, y: a.y + 22, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  }
}
