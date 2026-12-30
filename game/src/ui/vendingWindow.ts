import { tr } from '../core/i18n.ts';
import { FAMILY_EGG } from '../data/families.ts';
import { eggName } from '../game/eggShop.ts';
import Phaser from 'phaser';
import { game } from '../game/service.ts';
import { earnedCrystals } from '../game/ledger.ts';
import { canPay, packFreeWait, vendBuy, vendFreeLeft, vendGives, vendSlots, type Pay, type VendGot, type VendSlot } from '../game/vending.ts';
import { cardPackName } from '../data/cards.ts';
import { packFrames, packKey, packPic, queueCardArt } from './cardArt.ts';
import { secondsToNextDay } from '../game/goals.ts';
import { VENDING, type VendItem } from '../data/vending.ts';
import { FRUIT, itemName, type FruitId } from '../data/kitchen.ts';
import { RARITIES } from '../data/rarity.ts';
import { coins as fmt, duration, timer, withCoin } from './format.ts';
import { fitText, setFitted } from './fit.ts';
import { C, CSS, FONT, makeButton, panel, type Button } from './theme.ts';
import { jelly } from './jelly.ts';
import { sfx } from '../core/sfx.ts';
import type { MachineHost } from './machineHost.ts';

// Mochi Vending, zoomed in. game/vending.ts takes the price, gives the goods and empties the slot; this window only shows it.
const DIR = 'assets/mochi_hollow/world/vending/';
const CARDS = 'cards', ART = ['cabinet', 'letters', ...new Set(VENDING.items.map(i => i.art).filter(a => a !== CARDS))], SFX = ['button', 'coin', 'dispense'];
const tex = (name: string) => `px_vend_${name}`, snd = (name: string) => `mh_vend_${name}`;
export const VENDING_WINDOW_H = 1050;
export const VENDING_WINDOW_W = 640;

// cabinet pixels (work/raw/machines/hd/vend_cabinet.png) -> window units
const K = 2.5, cx = (x: number) => (x - 125.5) * K, cy = (y: number) => -478 + y * K;
const COLS = [70, 115, 160].map(cx), SHELF = [101, 135, 168, 197].map(cy), CELL_W = 43 * K, /** Free height above each shelf, below the number tags of the shelf over it. */ TALL = [72, 64, 62, 52];
const SCREEN = { x: cx(212), y: cy(87), w: 27 * K, h: 27 * K }, KEYS = [115.5, 131, 146.5].flatMap(y => [202, 213, 224].map(x => ({ x: cx(x), y: cy(y) })));
const SLOT = { x: cx(212.5), y: cy(174) }, TRAY = { x: cx(115), y: cy(238) };
/** The MOCHI MART shop sign (work/raw/machines/mart_letters.py): a dark board with raised letters. Left edge and width of each letter. The cabinet has them unlit, letters.png lit. */
const LETTERS: [number, number][] = [[0, 56], [56, 20], [76, 18], [94, 22], [116, 16], [132, 32], [164, 20], [184, 20], [204, 52]];
type Shelf = { lane: Phaser.GameObjects.Image[]; tag: Phaser.GameObjects.Text; sold: Phaser.GameObjects.Container; time: Phaser.GameObjects.Text; ring: Phaser.GameObjects.Graphics; /** The kind of card pack the lane shows. */ pack: number };
/** The picture of what stands in a lane: a card lane shows the pack it holds now. */
const face = (it: VendItem, pack = 0): [string, number | undefined] => it.art === CARDS ? [packKey(Math.max(0, pack)), packFrames(Math.max(0, pack)) > 1 ? 0 : undefined] : [tex(it.art), undefined];
const nameOf = (o: VendSlot) => o.pack === undefined ? o.item.name : cardPackName(o.pack);

export class VendingWindow {
  private shelf: Shelf[] = [];
  private picked = -1;
  private busy = false;
  private built = false;
  private said = '';
  private flap?: Phaser.GameObjects.Image;
  private letters: Phaser.GameObjects.Image[] = [];
  private step = 0;
  private screenText!: Phaser.GameObjects.Text;
  private name: Phaser.GameObjects.Text;
  private gives: Phaser.GameObjects.Text;
  private wallet: Phaser.GameObjects.Text;
  private note: Phaser.GameObjects.Text;
  private payCoins: Button;
  private payGems: Button;
  private won?: Phaser.GameObjects.Container;
  private scene: Phaser.Scene;
  private p: Phaser.GameObjects.Container;
  private host: MachineHost;

  constructor(scene: Phaser.Scene, panel: Phaser.GameObjects.Container, host: MachineHost) {
    this.scene = scene; this.p = panel; this.host = host;
    const p = panel, g = scene.add.graphics();
    p.add(makeButton(scene, 280, -482, 60, 56, '✕', () => { host.tap(); host.close(); }, false, 26));
    // the screen of the machine, big enough to read: dark jelly under its light words, with the machine's pink rim
    jelly(g, -296, 194, 592, 176, 22, 0x4a4654, { body: 0.94, rim: 5, shine: 0.5, drop: 0, edge: 0xe9a3a0 });
    p.add(g);
    this.name = host.txt(0, 226, '', 32, '#fff3cf', FONT.display).setOrigin(0.5);
    this.gives = host.txt(0, 268, '', 24, '#c9f2d6').setOrigin(0.5);
    this.wallet = host.txt(0, 334, '', 22, '#ffe08a').setOrigin(0.5);
    this.note = host.txt(0, 300, '', 20, '#d9cfe6').setOrigin(0.5);
    p.add([this.name, this.gives, this.note, this.wallet]);
    this.payCoins = makeButton(scene, -150, 432, 284, 84, '', () => this.pay('coins'), true, 26);
    this.payGems = makeButton(scene, 150, 432, 284, 84, '', () => this.pay('crystals'), false, 26);
    p.add([this.payCoins, this.payGems]);
    for (const n of SFX) if (!scene.cache.audio.exists(snd(n))) scene.load.audio(snd(n), `${DIR}${n}.wav`);
    const missing = ART.filter(n => !scene.textures.exists(tex(n))), cards = queueCardArt(scene);
    for (const n of missing) scene.load.image(tex(n), `${DIR}${n}.png`);
    if (!missing.length && cards) this.build(); else scene.load.once(Phaser.Loader.Events.COMPLETE, () => { if (this.alive) this.build(); });
    if (!scene.load.isLoading()) scene.load.start();
    const tick = scene.time.addEvent({ delay: 500, loop: true, callback: () => { if (this.alive) this.refresh(); else tick.remove(); } });
    this.refresh();
  }
  private get alive(): boolean { return this.p.active; }
  private get calm(): boolean { return this.host.reduce; }
  private sound(name: string, volume = 0.6): void { sfx(this.scene, snd(name), volume); }

  // ------------------------------------------------------------ the machine
  private build(): void {
    const s = this.scene, p = this.p;
    for (const n of ART) s.textures.get(tex(n)).setFilter(Phaser.Textures.FilterMode.NEAREST);
    queueCardArt(s); const now = vendSlots(game.state, game.biome);
    p.add(s.add.image(cx(0), cy(0), tex('cabinet')).setOrigin(0).setScale(K));
    this.letters = LETTERS.map(([x, w]) => s.add.image(cx(0), cy(0), tex('letters')).setOrigin(0).setScale(K).setCrop(x, 0, w, 72)); p.add(this.letters);
    this.screenText = this.host.txt(SCREEN.x, SCREEN.y, '', 20, '#c9f2d6').setOrigin(0.5).setAlign('center'); p.add(this.screenText);
    VENDING.items.forEach((it, i) => {
      const x = COLS[i % VENDING.cols], y = SHELF[Math.floor(i / VENDING.cols)], tall = TALL[Math.floor(i / VENDING.cols)], pack = now[i].pack ?? -1, [fk, ff] = face(it, pack), t = s.textures.getFrame(fk, ff), ring = s.add.graphics();
      // the lane: the front pack stands on the edge, the others wait behind it
      const k = Math.min((tall - 12) / t.height, (CELL_W - 42) / t.width), gap = Math.min(12, 34 / (it.stock - 1));
      const lane = Array.from({ length: it.stock }, (_, n) => {
        const img = s.add.image(x - (it.stock - 1) * gap / 2 + n * gap, y - 5 - n * (it.stock > 5 ? 1.2 : 2.5), fk, ff).setOrigin(0.5, 1).setScale(k * (1 - n * 0.045)), dim = 1 - n * 0.09, c = Phaser.Display.Color.IntegerToRGB(it.tint ?? 0xffffff);
        return img.setTint(Phaser.Display.Color.GetColor(c.r * dim, c.g * dim, c.b * dim));
      });
      const label = s.add.graphics().fillStyle(0xfff6e4, 1).fillRoundedRect(x - 28, y - 3, 56, 20, 6).lineStyle(2, 0xb0646c, 1).strokeRoundedRect(x - 28, y - 3, 56, 20, 6);
      const tag = this.host.txt(x, y + 7, `${i + 1}`, 15, '#8a4a5a').setOrigin(0.5);
      const plate = s.add.graphics(), time = this.host.txt(0, 8, '', 17, '#ffe08a').setOrigin(0.5); jelly(plate, -46, -26, 92, 46, 10, 0x4a4654, { body: 0.94, rim: 0, shine: 0.5, drop: 0 });
      const sold = s.add.container(x, y - 28, [plate, this.host.txt(0, -13, tr('Sold out'), 17, '#ffffff').setOrigin(0.5), time]).setVisible(false);
      const zone = s.add.zone(x, y - tall / 2 + 8, CELL_W - 4, tall + 14).setInteractive({ useHandCursor: true });
      zone.on('pointerup', () => this.pick(i));
      p.add([ring, ...[...lane].reverse(), label, tag, sold, zone]);
      this.shelf.push({ lane, tag, sold, time, ring, pack });
    });
    // the round keys on the panel pick packs 1 to 9; the shelf itself can always be tapped
    KEYS.forEach((k, i) => { const z = s.add.zone(k.x, k.y, 26, 34).setInteractive({ useHandCursor: true }); z.on('pointerup', () => this.pick(i)); p.add(z); });
    if (!this.calm) { const e = s.time.addEvent({ delay: 130, loop: true, callback: () => { if (this.alive) this.light(); else e.remove(); } }); }
    this.built = true;
    const free = vendSlots(game.state, game.biome).findIndex(o => o.free); if (free >= 0) this.picked = free;
    this.refresh();
    s.time.delayedCall(400, () => { if (this.alive) this.host.audit('vending'); });
  }
  /** The sign switches on letter by letter, blinks twice, then stays lit with a soft pulse for a good while. */
  private light(): void {
    const n = this.letters.length, t = this.step++ % (n * 2 + 130);
    this.letters.forEach((l, i) => l.setAlpha(t < n * 2 ? (i <= t / 2 ? 1 : 0) : t < n * 2 + 8 ? (Math.floor((t - n * 2) / 2) % 2 ? 1 : 0.15) : 0.93 + 0.07 * Math.sin(t / 3)));
  }

  // ------------------------------------------------------------ choosing and paying
  private pick(i: number): void {
    if (this.busy || this.won || !this.built) return;
    this.picked = i; this.said = ''; this.sound('button', 0.5);
    const img = this.shelf[i].lane[0];
    if (!this.calm) { this.scene.tweens.killTweensOf(img); img.setAngle(0); this.scene.tweens.add({ targets: img, angle: { from: -7, to: 7 }, duration: 80, yoyo: true, repeat: 2, onComplete: () => img.setAngle(0) }); }
    this.refresh();
  }
  private pay(pay: Pay): void {
    this.host.tap();
    if (this.busy || this.won || this.picked < 0) return;
    const slot = vendSlots(game.state, game.biome)[this.picked], how: Pay = slot.free ? 'free' : pay;
    const r = vendBuy(game.state, game.biome, slot.item.id, how);
    if (!r.ok) { this.said = r.why; this.refresh(); return; }
    game.commit();   // paid, given and saved before the machine moves
    void this.dispense(slot, r.got, how);
  }
  private tw(targets: object, props: object, ms: number, ease = 'Sine.InOut'): Promise<void> {
    return new Promise(done => { this.scene.tweens.add({ targets, ...props, duration: this.calm ? Math.min(ms, 100) : ms, ease, onComplete: () => done() }); });
  }
  private async dispense(slot: VendSlot, got: VendGot, how: Pay): Promise<void> {
    const s = this.scene, i = this.picked, k = this.shelf[i].lane[0];
    this.busy = true; this.said = tr('Thank you!'); this.refresh();
    const pack = s.add.image(k.x, k.y, k.texture.key, k.frame.name).setOrigin(0.5, 1).setScale(k.scale); if (slot.item.tint) pack.setTint(slot.item.tint);
    if (how !== 'free') {   // the coin goes in
      const c = s.add.circle(SLOT.x, SLOT.y - 60, 11, how === 'coins' ? 0xffd45e : 0xa8e4ff).setStrokeStyle(3, 0x4a4654); this.p.add(c);
      this.sound('coin'); await this.tw(c, { y: SLOT.y, scaleX: 0.25 }, 380, 'Quad.In'); c.destroy();
      if (!this.alive) return;
    }
    this.p.add(pack); this.sound('dispense', 0.7);
    // the coil turns the pack forward, it tips over the edge, falls behind the glass and lands in the tray
    await this.tw(pack, { scale: k.scale * 1.18, y: k.y + 6 }, 900, 'Linear');
    await this.tw(pack, { angle: 24, y: k.y + 16 }, 180, 'Quad.In');
    await this.tw(pack, { y: SHELF[3] + 6, angle: 70 }, 200 + (SHELF[3] - k.y) * 0.9, 'Quad.In');
    if (!this.alive) return;
    pack.setPosition(TRAY.x, TRAY.y - 34).setAngle(0).setScale(k.scale * 0.9);
    await this.tw(pack, { y: TRAY.y }, 260, 'Bounce.Out');
    if (!this.alive) return;
    this.flap = pack;
    this.host.chime('mh_sfx_discover');
    await this.tw(pack, { y: TRAY.y - 260, x: 0, scale: k.scale * 1.7 }, 420, 'Back.Out');
    if (!this.alive) return;
    this.showWin(slot, got);
  }
  private showWin(slot: VendSlot, got: VendGot): void {
    const s = this.scene, root = this.won = s.add.container(0, -190), g = s.add.graphics(), lines: string[] = [];
    if (got.coins) lines.push(tr`+${fmt(got.coins)} coins`);
    if (got.crystals) lines.push(tr`+${got.crystals} Crystals`);
    for (const [f, n] of Object.entries(got.fruit)) lines.push(`+${n} ${FRUIT[f as FruitId].name}`);
    for (const [id, n] of Object.entries(got.pantry)) lines.push(`+${n} ${itemName(id)}`);
    if (got.pack !== undefined) lines.push(tr('+1 pack of 3 cards'), tr('Tear it open in Mochi Cards.'));
    if (got.eggs.length) lines.push(got.eggs.length > 1 ? tr`+${got.eggs.length} eggs${got.eggs.some(t => t >= FAMILY_EGG) ? `: ${got.eggs.filter(t => t >= FAMILY_EGG).map(eggName).join(', ')}!` : ''}` : got.eggs[0] >= FAMILY_EGG ? `+1 ${eggName(got.eggs[0])}` : got.eggs[0] > 0 ? tr`+1 egg: ${RARITIES[got.eggs[0]].name} or better` : tr('+1 egg'));
    this.flap?.destroy(); this.flap = undefined;
    const w = 460, h = 330 + lines.length * 34, top = -h / 2, veil = s.add.zone(0, 190, 640, 1050).setInteractive();
    g.fillStyle(C.plum, 0.3).fillRoundedRect(-w / 2, top + 10, w, h, 32); panel(g, -w / 2, top, w, h, 32, { edge: 0xe9a3a0, drop: 0 });   // jelly in the player's colour with the machine's pink rim; the shadow on the cabinet stays dark
    const pic = got.pack === undefined ? s.add.image(0, top + 196, tex(slot.item.art)).setOrigin(0.5, 1) : packPic(s, got.pack, this.calm).setPosition(0, top + 200).setOrigin(0.5, 1); pic.setScale((got.pack === undefined ? 112 : 136) / Math.max(pic.width, pic.height)); if (slot.item.tint) pic.setTint(slot.item.tint);
    root.add([veil, g, fitText(this.host.txt(0, top + 44, nameOf(slot), 34, CSS.hollow, FONT.display).setOrigin(0.5), { w: w - 50, h: 48 }), pic]);
    lines.forEach((text, i) => root.add(fitText(this.host.txt(0, top + 226 + i * 34, text, 25, CSS.plum).setOrigin(0.5), { w: w - 50, h: 32 })));
    root.add(makeButton(s, 0, top + h - 56, 200, 66, tr('Yay!'), () => { this.host.tap(); root.destroy(); this.won = undefined; this.busy = false; this.said = ''; this.refresh(); }, true, 28));
    this.p.add(root);
    if (!this.calm) { root.setScale(0.6); s.tweens.add({ targets: root, scale: 1, duration: 280, ease: 'Back.Out' }); }
    this.refresh();
    s.time.delayedCall(420, () => { if (this.alive) this.host.audit('vending win'); });
  }

  // ------------------------------------------------------------ what the player reads
  private refresh(): void {
    if (!this.alive) return;
    const s = game.state, slots = vendSlots(s, game.biome), o = slots[this.picked], mine = earnedCrystals(s.ledger);
    if (this.built) slots.forEach((x, i) => {
      const v = this.shelf[i], out = x.wait > 0, cell = { x: COLS[i % VENDING.cols] - CELL_W / 2 + 2, y: SHELF[Math.floor(i / VENDING.cols)] - TALL[Math.floor(i / VENDING.cols)], h: TALL[Math.floor(i / VENDING.cols)] };
      if (x.pack !== undefined && x.pack !== v.pack && !this.busy) { v.pack = x.pack; const [fk, ff] = face(x.item, x.pack); v.lane.forEach(o => o.setTexture(fk, ff)); }   // a new filling: another pack
      v.sold.setVisible(out && !this.busy); v.tag.setVisible(!this.won); if (this.won) v.sold.setVisible(false); const going = this.busy && i === this.picked; v.lane.forEach((o, n) => o.setVisible(going ? n >= 1 && n <= x.left : n < x.left)); if (out) setFitted(v.time, timer(x.wait), { w: 84, h: 22 });
      setFitted(v.tag, x.free ? tr('FREE') : `${i + 1}`, { w: 50, h: 18 }); v.tag.setColor(x.free ? '#c4122f' : '#8a5a6b');
      v.ring.clear(); if (i === this.picked) jelly(v.ring, cell.x, cell.y, CELL_W - 4, cell.h, 8, 0xffe08a, { body: 0.55, rim: 4, shine: 0, drop: 0, edge: C.honey });   // drawn again twice a second: no shine
    });
    if (this.built) setFitted(this.screenText, !o ? tr('Pick\none') : o.wait > 0 ? tr('Sold\nout') : o.free ? tr('Free!') : tr`No. ${this.picked + 1}`, { w: SCREEN.w - 6, h: SCREEN.h - 8 });
    setFitted(this.name, this.said || (o ? nameOf(o) : tr('Pick a treat!')), { w: 560, h: 40 });
    setFitted(this.gives, o ? `${vendGives(o.item, o.pack)}${o.left ? tr`  ·  ${o.left} left` : ''}` : tr('Tap a shelf, then choose how to pay.'), { w: 560, h: 30 });
    const free = packFreeWait(s);
    setFitted(this.note, o && o.wait > 0 ? tr`Back on the shelf in ${duration(o.wait)}` : o?.pack !== undefined ? tr`Other packs in ${duration(o.refill!)}  ·  ${free ? tr`free pack in ${duration(free)}` : tr('one pack is free now')}` : vendFreeLeft(s) > 0 ? tr('One pack is free today: look for FREE.') : tr`Next free pack in ${duration(secondsToNextDay(s))}`, { w: 560, h: 28 });
    setFitted(this.wallet, s.ledger.bought ? tr`You have ${withCoin(s.ledger.wallet.coins)}  ·  ${fmt(mine)} ◆ earned` : tr`You have ${withCoin(s.ledger.wallet.coins)}  ·  ${fmt(mine)} ◆`, { w: 560, h: 28 });
    const ready = !!o && !this.busy && o.left > 0;
    this.payCoins.setLabel(!o ? tr('Coins') : o.wait > 0 ? tr('Sold out') : o.free ? tr('Take it: free') : o.coins === null ? (o.pack !== undefined ? tr('Coin packs gone') : tr('Not for coins')) : tr`Pay ${withCoin(o.coins)}`);
    this.payGems.setLabel(!o || o.wait > 0 || o.free ? tr('Crystals') : o.crystals === null ? tr('Not for Crystals') : tr`Pay ${o.crystals} ◆`);
    this.payCoins.setEnabled(ready && (o.free || canPay(s, o, 'coins')), ready && !o.free && o.coins !== null);
    this.payGems.setEnabled(ready && !o.free && canPay(s, o, 'crystals'), ready && !o.free && o.crystals !== null);
  }
}
