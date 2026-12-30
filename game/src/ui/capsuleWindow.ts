import { tr } from '../core/i18n.ts';
import Phaser from 'phaser';
import { game } from '../game/service.ts';
import { earnedCrystals } from '../game/ledger.ts';
import { capsuleFree, capsuleWait, turnCapsule, type Capsule } from '../game/capsules.ts';
import { CAPSULES, CAPSULE_COLORS } from '../data/capsules.ts';
import { itemName } from '../data/kitchen.ts';
import { RARITIES } from '../data/rarity.ts';
import { coins as fmt, timer } from './format.ts';
import { fitText, setFitted } from './fit.ts';
import { C, CSS, FONT, makeButton, panel, type Button } from './theme.ts';
import { eggKeyForTier, eggPic } from '../world/views.ts';
import { FAMILY_EGG } from '../data/families.ts';
import { eggName, eggRank } from '../game/eggShop.ts';
import { sfx } from '../core/sfx.ts';
import { plate, type MachineHost } from './machineHost.ts';

// Mochi Capsules, zoomed in. game/capsules.ts draws and gives the prize when the handle is turned; the balls, the roll and the pop are for show.
const DIR = 'assets/mochi_hollow/world/capsule/', VEND = 'assets/mochi_hollow/world/vending/';
const OWN = ['cabinet', 'mochi', 'knob', 'shine'], SHEETS = { balls: 18, halves: 48 } as const, PRIZE = ['coins', 'fruit', 'jar', 'bag', 'candy'], SFX = ['crank', 'drop', 'open'];
const tex = (n: string) => `px_caps_${n}`, vend = (n: string) => `px_vend_${n}`, snd = (n: string) => `mh_caps_${n}`;
export const CAPSULE_WINDOW_H = 1010;
export const CAPSULE_WINDOW_W = 640;

// cabinet pixels (work/raw/machines/capsule_parts.py) -> window units
const K = 2.75, cx = (x: number) => (x - 128) * K, cy = (y: number) => -412 + (y - 4) * K;
const KNOB = { x: cx(128), y: cy(181.5) }, DOOR = { x: cx(128), y: cy(224) }, MID = { x: 0, y: cy(118) };
const BOX = { l: 77.5, r: 181, floor: 152.5, top: 86 }, R = 8.6, BALLS = 21, FULL = Math.PI * 2;
type Ball = { x: number; y: number; px: number; py: number; color: number; img: Phaser.GameObjects.Image };

export class CapsuleWindow {
  private balls: Ball[] = [];
  private awake = 0;
  private busy = false;
  private built = false;
  private confirming = false;
  private said = '';
  private knob!: Phaser.GameObjects.Image;
  private mochi!: Phaser.GameObjects.Image;
  private glow!: Phaser.GameObjects.Graphics;
  private grab: { last: number; sum: number } | null = null;
  private open?: Phaser.GameObjects.Container;
  /** Opens the capsule on screen; set while it waits for a tap. */
  tapCapsule?: () => void;
  private status: Phaser.GameObjects.Text;
  private note: Phaser.GameObjects.Text;
  private wallet: Phaser.GameObjects.Text;
  private main: Button;
  private buy: Button;
  private scene: Phaser.Scene;
  private p: Phaser.GameObjects.Container;
  private host: MachineHost;

  constructor(scene: Phaser.Scene, panel: Phaser.GameObjects.Container, host: MachineHost) {
    this.scene = scene; this.p = panel; this.host = host;
    const p = panel;
    const title = fitText(host.txt(-286, -452, tr('Mochi Capsules'), 34, CSS.hollow, FONT.display).setOrigin(0, 0.5), { w: 460, h: 46 });
    p.add([plate(scene, -286 + title.width / 2, -452, title.width + 44, 58), title, plate(scene, 0, 312, 584, 46), plate(scene, 0, 456, 500, 64)]);
    p.add(makeButton(scene, 276, -452, 60, 56, '✕', () => { host.tap(); host.close(); }, false, 26));
    this.status = host.txt(0, 312, '', 28, CSS.plum, FONT.display).setOrigin(0.5);
    this.main = makeButton(scene, -150, 378, 284, 80, '', () => { host.tap(); this.turn('free'); }, true, 28);
    this.buy = makeButton(scene, 150, 378, 284, 80, '', () => this.tapBuy(), false, 25);
    this.note = host.txt(0, 440, '', 21, CSS.shadow).setOrigin(0.5); this.wallet = host.txt(0, 470, '', 21, CSS.shadow).setOrigin(0.5);
    p.add([this.status, this.main, this.buy, this.note, this.wallet]);
    const L = scene.load, T = scene.textures; let missing = false;
    for (const n of SFX) if (!scene.cache.audio.exists(snd(n))) L.audio(snd(n), `${DIR}${n}.wav`);
    for (const n of OWN) if (!T.exists(tex(n))) { missing = true; L.image(tex(n), `${DIR}${n}.png`); }
    for (const [n, size] of Object.entries(SHEETS)) if (!T.exists(tex(n))) { missing = true; L.spritesheet(tex(n), `${DIR}${n}.png`, { frameWidth: size, frameHeight: size }); }
    for (const n of PRIZE) if (!T.exists(vend(n))) { missing = true; L.image(vend(n), `${VEND}${n}.png`); }
    if (!missing) this.build(); else L.once(Phaser.Loader.Events.COMPLETE, () => { if (this.alive) this.build(); });
    if (!L.isLoading()) L.start();
    const tick = scene.time.addEvent({ delay: 500, loop: true, callback: () => { if (this.alive) this.refresh(); else tick.remove(); } });
    this.refresh();
  }
  private get alive(): boolean { return this.p.active; }
  private get calm(): boolean { return this.host.reduce; }
  private sound(n: string, volume = 0.6): void { sfx(this.scene, snd(n), volume); }

  // ------------------------------------------------------------ the machine
  private build(): void {
    const s = this.scene, p = this.p;
    for (const n of [...OWN, ...Object.keys(SHEETS)]) s.textures.get(tex(n)).setFilter(Phaser.Textures.FilterMode.NEAREST);
    for (const n of PRIZE) s.textures.get(vend(n)).setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.mochi = s.add.image(cx(128), cy(53.5), tex('mochi')).setOrigin(0.5, 1).setScale(K);
    p.add([this.mochi, s.add.image(cx(0), cy(0), tex('cabinet')).setOrigin(0).setScale(K)]);
    for (let i = 0; i < BALLS; i++) this.addBall(BOX.l + R + (i % 6) * 17 + (Math.floor(i / 6) % 2) * 5, BOX.floor - R - Math.floor(i / 6) * 16);
    for (let i = 0; i < 240; i++) this.step();
    this.drawBalls();
    this.glow = s.add.graphics();
    this.knob = s.add.image(KNOB.x, KNOB.y, tex('knob')).setScale(K);
    p.add([s.add.image(cx(0), cy(0), tex('shine')).setOrigin(0).setScale(K), this.glow, this.knob]);
    const zone = s.add.zone(KNOB.x, KNOB.y, 130, 130).setInteractive({ useHandCursor: true }); p.add(zone);
    const angle = (q: Phaser.Input.Pointer) => { const m = this.p.getWorldTransformMatrix(); return Math.atan2((q.y - m.ty) / (m.scaleY || 1) - KNOB.y, (q.x - m.tx) / (m.scaleX || 1) - KNOB.x); };
    let moved = 0;
    zone.on('pointerdown', (q: Phaser.Input.Pointer) => { if (this.busy || this.open) return; moved = 0; this.grab = { last: angle(q), sum: 0 }; });
    // the handle only turns clockwise, like the real thing; one full turn drops a capsule
    const move = (q: Phaser.Input.Pointer) => {
      const g = this.grab; if (!g) return;
      const a = angle(q), d = Phaser.Math.Angle.Wrap(a - g.last); g.last = a; moved += Math.abs(d); g.sum = Math.max(0, g.sum + d);
      if (!capsuleFree(game.state)) { this.knob.setRotation(Math.min(0.25, g.sum)); return; }
      this.knob.setRotation(g.sum); if (g.sum > 0.3) this.shake(0.35);
      if (g.sum >= FULL * 0.92) { this.grab = null; this.turn('free', true); }
    };
    const up = () => {
      if (!this.grab) return; this.grab = null;
      if (moved < 0.15) { this.host.tap(); if (capsuleFree(game.state)) { this.turn('free'); return; } }
      if (!capsuleFree(game.state)) { this.said = tr('Use Crystals for another turn'); this.refresh(); }
      s.tweens.add({ targets: this.knob, rotation: 0, duration: 260, ease: 'Back.Out' });
    };
    s.input.on('pointermove', move); s.input.on('pointerup', up); s.input.on('pointerupoutside', up);
    s.events.on(Phaser.Scenes.Events.UPDATE, this.tick, this);
    p.once(Phaser.GameObjects.Events.DESTROY, () => { s.input.off('pointermove', move); s.input.off('pointerup', up); s.input.off('pointerupoutside', up); s.events.off(Phaser.Scenes.Events.UPDATE, this.tick, this); });
    if (!this.calm) s.tweens.add({ targets: this.mochi, scaleY: K * 0.955, scaleX: K * 1.025, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    this.built = true; this.refresh();
    s.time.delayedCall(400, () => { if (this.alive) this.host.audit('capsules'); });
  }

  // ------------------------------------------------------------ the balls: small round weights that fall, push and settle
  private addBall(x: number, y: number): Ball {
    const color = Phaser.Math.Between(0, CAPSULE_COLORS - 1), img = this.scene.add.image(0, 0, tex('balls'), color).setOrigin(8.5 / 18).setScale(K).setRotation(Math.random() * FULL);
    const b = { x, y, px: x + (Math.random() - 0.5) * 0.5, py: y, color, img }; this.balls.push(b);
    if (this.built) this.p.addAt(img, 2 + this.p.list.indexOf(this.mochi)); else this.p.add(img);
    return b;
  }
  private step(): void {
    for (const b of this.balls) { const vx = (b.x - b.px) * 0.985, vy = (b.y - b.py) * 0.985; b.px = b.x; b.py = b.y; b.x += vx; b.y += vy + 0.09; }
    for (let k = 0; k < 5; k++) {
      for (let i = 0; i < this.balls.length; i++) for (let j = i + 1; j < this.balls.length; j++) {
        const a = this.balls[i], b = this.balls[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01, over = 2 * R - d;
        if (over > 0) { const ux = dx / d * over * 0.48, uy = dy / d * over * 0.48; a.x -= ux; a.y -= uy; b.x += ux; b.y += uy; }
      }
      for (const b of this.balls) {
        b.x = Phaser.Math.Clamp(b.x, BOX.l + R, BOX.r - R);
        const roof = BOX.top + Math.max(0, Math.abs(b.x - 129) - 24) * 0.55; if (b.y < roof) b.y = roof;
        if (b.y > BOX.floor - R) { b.y = BOX.floor - R; b.px += (b.x - b.px) * 0.12; }
      }
    }
  }
  private drawBalls(): void { for (const b of this.balls) { b.img.setPosition(cx(b.x), cy(b.y)); b.img.rotation += (b.x - b.px) / R; } }
  private shake(power: number): void {
    if (this.calm) return; this.awake = 2.5;
    for (const b of this.balls) { b.px -= (Math.random() - 0.5) * 1.5 * power; b.py += Math.random() * 1.5 * power; }
  }
  private lag = 0;
  private tick(_t: number, delta: number): void {
    if (!this.alive || !this.built) return;
    if (this.awake > 0) { this.awake -= delta / 1000; this.lag = Math.min(100, this.lag + delta); while (this.lag > 16) { this.lag -= 16; this.step(); } this.drawBalls(); }
    const ready = !this.busy && !this.open && capsuleFree(game.state) > 0, g = this.glow.clear();
    if (ready) { const a = this.calm ? 0.6 : 0.45 + 0.35 * Math.sin(this.scene.time.now / 260); g.lineStyle(7, 0xffd45e, a).strokeCircle(KNOB.x, KNOB.y, 19.5 * K); }
  }

  // ------------------------------------------------------------ a turn
  private tw(targets: object, props: object, ms: number, ease = 'Sine.InOut'): Promise<void> {
    return new Promise(done => { this.scene.tweens.add({ targets, ...props, duration: this.calm ? Math.min(ms, 100) : ms, ease, onComplete: () => done() }); });
  }
  private tapBuy(): void {
    this.host.tap(); if (!this.built || this.busy || this.open) return;
    if (!this.confirming) { this.confirming = true; this.refresh(); return; }
    this.confirming = false; this.turn('crystals');
  }
  /** byHand: the player has already turned the handle all the way round. */
  turn(pay: 'free' | 'crystals', byHand = false): void {
    if (!this.built || this.busy || this.open) return;
    const r = turnCapsule(game.state, game.biome, pay);
    if (!r.ok) { this.said = r.why; this.refresh(); return; }
    game.commit();   // paid, given and saved before the capsule moves
    this.busy = true; this.confirming = false; this.said = ''; this.grab = null; this.refresh();
    void this.roll(r.got, byHand);
  }
  private async roll(got: Capsule, byHand: boolean): Promise<void> {
    const s = this.scene;
    this.sound('crank', 0.7);
    const rattle = s.time.addEvent({ delay: 90, repeat: 11, callback: () => { if (this.alive) this.shake(0.8); } });
    if (!byHand) { this.knob.setRotation(0); await this.tw(this.knob, { rotation: FULL }, 1250, 'Sine.InOut'); } else await this.tw(this.knob, { rotation: FULL }, 350);
    rattle.remove(); if (!this.alive) return; this.knob.setRotation(0);
    // the ball nearest the hole in the floor goes down the tube; the pile sinks into the gap
    const b = [...this.balls].sort((m, n) => Math.hypot(m.x - 128, m.y - BOX.floor) - Math.hypot(n.x - 128, n.y - BOX.floor))[0];
    this.balls.splice(this.balls.indexOf(b), 1); b.img.destroy(); this.awake = 3; this.sound('drop', 0.75);
    await new Promise<void>(done => s.time.delayedCall(this.calm ? 60 : 420, done)); if (!this.alive) return;
    const ball = s.add.image(DOOR.x, DOOR.y - 34, tex('balls'), b.color).setOrigin(8.5 / 18).setScale(K * 0.8); this.p.add(ball);
    if (!this.calm) s.tweens.add({ targets: this.mochi, y: this.mochi.y - 16, duration: 130, yoyo: true, repeat: 1, ease: 'Quad.Out' });
    await this.tw(ball, { y: DOOR.y + 22, scale: K * 1.25, angle: 200 }, 460, 'Bounce.Out');
    await this.tw(ball, { y: DOOR.y + 26, x: DOOR.x + 14, angle: 250 }, 260);
    if (!this.alive) return;
    this.present(got, b.color, ball);
  }
  /** The capsule comes close and waits for a tap; then it pops open. */
  private present(got: Capsule, color: number, ball: Phaser.GameObjects.Image): void {
    const s = this.scene, root = this.open = s.add.container(0, 0), w = 540, h = 400, back = s.add.graphics();
    back.fillStyle(C.plum, 0.3).fillRoundedRect(-w / 2, MID.y - h / 2 + 10, w, h, 34); panel(back, -w / 2, MID.y - h / 2, w, h, 34, { edge: 0x9fd8b8, drop: 0 });   // jelly in the player's colour with the machine's mint rim; the shadow on the cabinet stays dark
    const veil = s.add.zone(0, 0, CAPSULE_WINDOW_W, CAPSULE_WINDOW_H).setInteractive({ useHandCursor: true }), rays = s.add.graphics({ x: 0, y: MID.y - 16 });
    const top = s.add.image(0, MID.y - 16, tex('halves'), color).setScale(4), bottom = s.add.image(0, MID.y - 16, tex('halves'), color + CAPSULE_COLORS).setScale(4), hint = this.host.txt(0, MID.y + 146, tr('Tap to open!'), 30, CSS.hollow, FONT.display).setOrigin(0.5);
    root.add([veil, back, rays, bottom, top, hint]); this.p.add(root); ball.destroy();
    if (!this.calm) { root.setScale(0.3); root.y = DOOR.y * 0.7; s.tweens.add({ targets: root, scale: 1, y: 0, duration: 380, ease: 'Back.Out' }); }
    const wobble = this.calm ? undefined : s.tweens.add({ targets: [top, bottom], angle: { from: -5, to: 5 }, duration: 140, yoyo: true, repeat: -1, repeatDelay: 500 });
    s.time.delayedCall(450, () => { if (this.alive && this.tapCapsule) this.host.audit('capsule closed'); });
    this.tapCapsule = () => {
      this.tapCapsule = undefined; wobble?.remove(); hint.destroy(); this.sound('open', 0.8); this.host.chime('mh_sfx_discover');
      top.setAngle(0); bottom.setAngle(0);
      s.tweens.add({ targets: top, y: top.y - 150, angle: -35, alpha: 0, duration: 420, ease: 'Quad.Out' }); s.tweens.add({ targets: bottom, y: bottom.y + 120, alpha: 0, duration: 420, ease: 'Quad.Out' });
      for (let i = 0; i < 12; i++) rays.fillStyle(0xffe08a, 0.42).slice(0, 0, 150, i * Math.PI / 6, i * Math.PI / 6 + 0.2).fillPath();
      if (!this.calm) s.tweens.add({ targets: rays, angle: 360, duration: 16000, repeat: -1 });
      this.prize(root, got);
    };
    veil.on('pointerup', () => this.tapCapsule?.());
  }
  private prize(root: Phaser.GameObjects.Container, got: Capsule): void {
    const s = this.scene, y = MID.y - 30, eggs = got.eggs.length, title = eggs ? tr`${eggs} eggs!` : got.coins ? tr('Coins!') : got.crystals ? tr('Crystals!') : got.gold ? tr('Golden Fruit!') : got.fruit ? tr('Mochi fruit!') : tr('Ingredients!');
    root.add(fitText(this.host.txt(0, MID.y - 158, title, 38, CSS.hollow, FONT.display).setOrigin(0.5), { w: 480, h: 50 }));
    const pics: Phaser.GameObjects.Image[] = [];
    if (eggs) got.eggs.forEach((t, i) => pics.push(eggPic(s, (i - (eggs - 1) / 2) * Math.min(100, 470 / eggs), y, eggKeyForTier(t)).setOrigin(0.5).setScale(Math.min(0.85, 4.2 / eggs))));
    else { const img = s.add.image(0, y, vend(got.coins ? 'coins' : got.crystals ? 'jar' : got.gold ? 'candy' : got.fruit ? 'fruit' : 'bag')); img.setScale(140 / Math.max(img.width, img.height)); if (got.gold) img.setTint(0xffd76a); pics.push(img); }
    root.add(pics);
    if (!this.calm) pics.forEach((o, i) => { const k = o.scale; o.setScale(0); s.tweens.add({ targets: o, scale: k, duration: 340, delay: i * 90, ease: 'Back.Out' }); });
    const best = got.eggs.reduce((a, t) => eggRank(t) > eggRank(a) ? t : a, 0);
    const line = eggs ? (best > 0 ? best >= FAMILY_EGG ? tr`Best one: ${eggName(best)}` : tr`Best one: ${RARITIES[best].name} or better` : tr('Warm them at the hatchery')) : got.coins ? tr`+${fmt(got.coins)} coins` : got.crystals ? tr`+${got.crystals} Crystals` : got.gold ? tr`+${got.gold} Golden Fruit` : got.fruit ? tr`+${got.fruit} Hatching Fruit` : `+${got.n} ${itemName(got.item)}`;
    root.add(fitText(this.host.txt(0, MID.y + 78, line, 27, CSS.plum).setOrigin(0.5), { w: 480, h: 36 }));
    root.add(makeButton(s, 0, MID.y + 144, 200, 66, tr('Yay!'), () => { this.host.tap(); this.done(); }, true, 28));
    s.time.delayedCall(700, () => { if (this.alive && this.open) this.host.audit('capsule open'); });
  }
  done(): void {
    this.open?.destroy(); this.open = undefined; this.busy = false;
    this.addBall(118 + Math.random() * 20, BOX.top + 2); this.awake = 2.5;   // a new ball drops in from above
    this.refresh();
  }

  // ------------------------------------------------------------ buttons and text
  private refresh(): void {
    if (!this.alive) return;
    const s = game.state, wait = capsuleWait(s), left = capsuleFree(s), free = left > 0, n = CAPSULES.turnCrystals, mine = earnedCrystals(s.ledger), idle = this.built && !this.busy && !this.open;
    setFitted(this.status, this.said || (this.open ? tr('What is inside?') : this.busy ? tr('Here it comes!') : free ? (left > 1 ? tr`${left} free turns ready!` : tr('1 free turn ready!')) : tr('One more turn?')), { w: 600, h: 40 });
    this.main.setLabel(free ? tr`Free turn · ${left}` : timer(wait)); this.main.setEnabled(idle && free);
    this.buy.setLabel(this.confirming ? tr`Yes, spend ${n} ◆` : tr`Turn for ${n} ◆`); this.buy.setEnabled(idle && mine >= n);
    setFitted(this.note, free ? tr('Drag the handle all the way round, or just tap it.') : tr`${CAPSULES.freeTurns} free turns come back when the timer ends.`, { w: 600, h: 28 });
    setFitted(this.wallet, s.ledger.bought ? tr`You have ${fmt(mine)} ◆ earned` : tr`You have ${fmt(mine)} ◆`, { w: 600, h: 28 });
  }
}
