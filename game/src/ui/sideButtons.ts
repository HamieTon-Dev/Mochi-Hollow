// The group of small buttons at the edge of the screen: what is ready, and how long the rest takes. It only shows state; a tap opens the place itself.
import Phaser from 'phaser';
import { game } from '../game/service.ts';
import { bagFor, capacity, eggSlots, fest, residents } from '../game/economy.ts';
import { bestOffer, soldOut } from '../game/eggShop.ts';
import { RARITIES } from '../data/rarity.ts';
import { canCookSomething, cartStage } from '../game/kitchen.ts';
import { clawWaiting, machineFree, machinesOpen, pushWaiting } from '../game/machines.ts';
import { MACHINE_KINDS, type MachineKind } from '../data/machines.ts';
import { festGiftReady, festLeft } from '../game/winter.ts';
import { festKey } from '../world/winter.ts';
import { cartArt, iconKey } from './kitchenArt.ts';
import { visitHere } from '../game/adventures.ts';
import { advKey } from '../world/visitors.ts';
import { shortTime } from './format.ts';
import { setFitted } from './fit.ts';
import { buildList, canPay } from '../game/builds.ts';
import { EGG_PACK } from '../data/packs.ts';
import { eggPackState } from '../game/packs.ts';
import { C, CSS, FONT, makeButton, tint } from './theme.ts';
import { view } from '../core/settings.ts';

export type SideKind = 'shop' | 'builds' | 'bag' | 'fest' | 'adventure' | 'cart' | 'eggs' | 'hatchery' | MachineKind;
const ORDER: SideKind[] = ['shop', 'adventure', 'builds', 'fest', 'cart', 'eggs', 'hatchery', ...MACHINE_KINDS, 'bag'];
export const SIDE_W = 84, SIDE_H = 82;
/** One picture of the Shop button stays this long; a button that calls glows this long. */
const SHOW_MS = 2000, GLOW_MS = 2400;
/** How often buttons call for attention (owner's numbers), in ms. Shop: a bright glow and a small wiggle now and then. Hatchery: while an egg is ready. Building list: softly, while something can be upgraded.
 * The machines call while something is free, each with its own colour and its own way to shake: the capsules bounce like a ball, the vending machine rattles, the claw swings, the coin pusher slides out and in. */
const CALL = { adventure: { glow: [4000, 6000], glowMs: 2600, strength: 1, wiggle: [5000, 9000] }, shop: { glow: [20000, 45000], glowMs: 3000, strength: 1, wiggle: [45000, 90000] }, hatchery: { glow: [5000, 5000], glowMs: 3000, strength: 1, wiggle: [8000, 15000] }, builds: { glow: [7400, 17400], glowMs: 2400, strength: 0.6, wiggle: [8000, 15000] },
  capsule: { glow: [6000, 9000], glowMs: 2600, strength: 1, wiggle: [6000, 11000] }, mart: { glow: [7000, 10000], glowMs: 2600, strength: 1, wiggle: [7000, 12000] }, claw: { glow: [8000, 11000], glowMs: 2600, strength: 1, wiggle: [8000, 13000] }, pusher: { glow: [9000, 12000], glowMs: 2600, strength: 1, wiggle: [9000, 14000] } } as const;
type Caller = keyof typeof CALL;
type Shake = { angle?: number; scaleX?: number; scaleY?: number; duration: number; ease: string };
const WIGGLE: Shake[] = [6, -6, 5, -4, 2, 0].map(angle => ({ angle, duration: 95, ease: 'Sine.InOut' }));
/** Squash and bounce; a fast rattle; a slow swing. Only turn and size: `refresh` owns the place. */
const SHAKE: Partial<Record<Caller, Shake[]>> = {
  capsule: ([[1.1, 0.86], [0.93, 1.09], [1.07, 0.92], [0.97, 1.04], [1, 1]] as const).map(([scaleX, scaleY]) => ({ scaleX, scaleY, duration: 120, ease: 'Sine.InOut' })),
  mart: [3, -3, 3, -3, 3, -3, 2, -2, 1, 0].map(angle => ({ angle, duration: 45, ease: 'Linear' })),
  claw: [11, -10, 8, -6, 3, 0].map(angle => ({ angle, duration: 230, ease: 'Sine.InOut' })),
  pusher: [1.14, 0.97, 1.1, 1].map(scaleX => ({ scaleX, duration: 260, ease: 'Sine.InOut' })),
};
/** Glow colours (wide, warm, middle, line); every other button glows gold. */
const GLOW: Partial<Record<SideKind, [number, number, number, number]>> = { capsule: [0xff9ec4, 0xffb3d1, 0xffe6f0, 0xff6fa8], mart: [0x7fe0bd, 0xa0ecd0, 0xe6fff5, 0x35bd8e], claw: [0xc6a4ff, 0xd6bdff, 0xf3eaff, 0x9b6cf0], pusher: [0x8fd0ff, 0xb0defe, 0xecf8ff, 0x3f9fe0] };
type Says = { text: string; ready?: boolean } | null;

/** What each button says now; null hides it (not unlocked yet, or out of season). */
export function sideSays(kind: SideKind): Says {
  const s = game.state, biome = game.biome, now = s.clock.simNow, b = s.biomes[biome];
  if (kind === 'shop') return { text: 'Shop' };
  if (kind === 'bag') return { text: 'Bag' };
  if (kind === 'builds') { const n = buildList(s, biome).filter(x => canPay(s, x)).length; return n ? { text: n > 9 ? '9+ ready' : `${n} ready`, ready: true } : { text: 'Build' }; }
  if (kind === 'fest') return fest(s) === null ? null : festGiftReady(s) ? { text: 'Free gift', ready: true } : { text: shortTime(festLeft(s)) };
  if (kind === 'adventure') { const v = visitHere(s, biome); return s.adv.trip ? { text: 'Continue', ready: true } : v ? { text: shortTime(v.until - now), ready: true } : null; }
  if (kind === 'cart') {
    const at = cartStage(s, biome);
    return at === 'none' || at === 'locked' ? null : at === 'open' ? { text: 'Build', ready: true } : at === 'building' ? { text: shortTime((s.kitchen.carts[biome] ?? now) - now) }
      : canCookSomething(s, biome) ? { text: 'Cook!', ready: true } : { text: 'Food' };
  }
  if (kind === 'eggs') {
    const best = bestOffer(s, biome);
    return soldOut(s, biome) ? { text: 'Sold out' } : best !== null ? { text: best === 2 ? 'Rare egg' : RARITIES[best].name, ready: true } : { text: 'Eggs' };
  }
  if (kind === 'hatchery') {
    const slots = b.hatchery.slots, ready = slots.filter(x => x && x.readyAt <= now).length, next = Math.min(...slots.map(x => x ? x.readyAt : Infinity)), busy = slots.filter(Boolean).length;
    return ready ? { text: ready > 1 ? `${ready} ready` : 'Ready', ready: true } : busy ? { text: shortTime(next - now) }
      : bagFor(s, biome).length && busy < eggSlots(b.hatchery.level) && residents(s, biome).length < capacity(b) ? { text: 'Warm egg' } : { text: 'Hatchery' };
  }
  if (!machinesOpen(s)) return null;
  const { n, wait } = machineFree(s, kind);
  if (kind === 'pusher') return s.push.coins ? { text: `${s.push.coins} coins`, ready: true } : n ? { text: n > 1 ? `${n} plays` : '1 play', ready: pushWaiting(s) } : { text: shortTime(wait) };
  return n ? { text: kind === 'capsule' ? `${n} free` : kind === 'mart' ? 'Free gift' : 'Free play', ready: true } : kind === 'claw' && clawWaiting(s) ? { text: 'Play', ready: true } : { text: shortTime(wait) };
}
const picture = (kind: SideKind) => kind === 'fest' ? festKey('side_fest') : kind === 'adventure' ? advKey('bang') : iconKey(kind === 'shop' ? 'shop_crystals_f' : kind === 'bag' ? 'backpack' : kind === 'builds' ? 'side_build' : kind === 'cart' ? cartArt('cart', game.biome).replace('cart', 'side_cart') : `side_${kind}`);

/** What the Shop button shows in turn: the big Crystal pile, then packs that can be bought now. */
function shopShow(): string[] {
  const s = game.state;
  return ['shop_crystals_f', ...(fest(s) !== null ? ['shop_eggs_winter'] : []), ...(EGG_PACK.crystals.some((_, t) => t >= 4 && eggPackState(s, game.biome, t) === 'open') ? ['shop_eggs_gold'] : []), 'shop_coins_c', 'shop_crystals_d'];
}
export class SideButtons extends Phaser.GameObjects.Container {
  private tiles = new Map<SideKind, { box: Phaser.GameObjects.Container; icon: Phaser.GameObjects.Image; plate: Phaser.GameObjects.Graphics; text: Phaser.GameObjects.Text; glow: Phaser.GameObjects.Graphics; green?: boolean }>();
  /** Buttons showing now, and the height they take. */
  shown = 0;
  private row = false; private step = SIDE_H + 8; private show = 0; private nextShow = 0; 
  private calls = Object.fromEntries(Object.keys(CALL).map(k => [k, { glow: 0, wiggle: 0 }])) as Record<Caller, { glow: number; wiggle: number }>;
  /** The Shop's small sparkle waits while its bright glow runs. */
  private bright = 0;
  constructor(scene: Phaser.Scene, tap: (kind: SideKind) => void) {
    super(scene, 0, 0); scene.add.existing(this); this.setDepth(10);
    for (const kind of ORDER) {
      const box = makeButton(scene, 0, 0, SIDE_W, SIDE_H, '', () => tap(kind), false, 16), icon = scene.add.image(0, -13, '__DEFAULT').setVisible(false).setScale(0.88), glow = scene.add.graphics().setAlpha(0), plate = scene.add.graphics();
      const text = scene.add.text(0, 28, '', { fontFamily: FONT.body, fontSize: `${16 * view.text}px`, fontStyle: 'bold', color: CSS.plum }).setOrigin(0.5);
      box.add(glow); box.add([icon, plate, text]); this.add(box); this.tiles.set(kind, { box, icon, plate, text, glow });
    }
    this.drawGlows(); this.refresh();
  }
  /** Gold light on the button itself and a halo that ends halfway to the next button, so it never lies on a neighbour. */
  private drawGlows(): void {
    const reach = Phaser.Math.Clamp((this.step - (this.row ? SIDE_W : SIDE_H)) / 2, 1, 14), box = (o: number): [number, number, number, number, number] => [-SIDE_W / 2 - o, -SIDE_H / 2 - o, SIDE_W + o * 2, SIDE_H + o * 2, Math.min(SIDE_W, SIDE_H) / 2 + o];
    for (const [kind, { glow: g }] of this.tiles) {
      const [soft, warm, mid, line] = GLOW[kind] ?? [0xffd257, 0xffe071, 0xfff6c8, 0xffc21f]; g.clear();
      for (let i = 4; i >= 1; i--) g.fillStyle(soft, 0.3).fillRoundedRect(...box(reach * i / 4));
      g.fillStyle(warm, 0.75).fillRoundedRect(...box(-2)).fillStyle(mid, 0.8).fillRoundedRect(...box(-15));
      g.lineStyle(6, line, 1).strokeRoundedRect(...box(-2)).lineStyle(2, 0xfffbe0, 1).strokeRoundedRect(...box(-3));
    }
  }
  /** A row or a column, buttons `step` apart, centred on this container. */
  lay(row: boolean, step: number): this { if (row !== this.row || step !== this.step) { this.row = row; this.step = step; this.drawGlows(); this.refresh(); } return this; }
  /** Runs every frame: the Shop button's little show and the soft glows. */
  live(time: number, calm: boolean): void {
    if (!this.visible) return;
    if (time >= this.nextShow) {
      const shop = this.tiles.get('shop')!, list = shopShow(), key = iconKey(list[this.show++ % list.length]); this.nextShow = time + SHOW_MS;
      if (this.scene.textures.exists(key)) {
        shop.icon.setTexture(key).setVisible(true).setScale(0.75);
        if (!calm) this.scene.tweens.add({ targets: shop.icon, scale: { from: 0.55, to: 0.75 }, duration: 220, ease: 'Back.Out' });
        if (key === iconKey('shop_crystals_f') && time >= this.bright) this.glow('shop', 0.3);
      }
    }
    this.call('shop', true, time, calm); for (const kind of ['hatchery', 'adventure', 'builds', ...MACHINE_KINDS] as const) this.call(kind, !!this.tiles.get(kind)!.green, time, calm);
  }
  /** Bright glows and wiggles at their own times; `on` false starts the waiting afresh. */
  private call(kind: Caller, on: boolean, time: number, calm: boolean): void {
    const c = CALL[kind], at = this.calls[kind], R = (r: readonly [number, number]) => Phaser.Math.Between(r[0], r[1]);
    if (!on) { if (at.glow) { at.glow = at.wiggle = 0; const { box, glow } = this.tiles.get(kind)!; this.scene.tweens.killTweensOf([box, glow]); box.setAngle(0).setScale(1); glow.setAlpha(0); } return; }
    if (!at.glow) { at.glow = time + (kind === 'shop' ? R(c.glow) : 400); at.wiggle = time + R(c.wiggle); return; }
    if (time >= at.glow) { at.glow = time + R(c.glow); if (kind === 'shop') this.bright = time + c.glowMs; this.glow(kind, c.strength, c.glowMs); }
    if (time >= at.wiggle) {
      at.wiggle = time + R(c.wiggle);
      if (!calm) this.scene.tweens.chain({ targets: this.tiles.get(kind)!.box, tweens: SHAKE[kind] ?? WIGGLE });
    }
  }
  private glow(kind: SideKind, strength: number, ms = GLOW_MS): void {
    const g = this.tiles.get(kind)!.glow; this.scene.tweens.killTweensOf(g); g.setAlpha(0);
    this.scene.tweens.add({ targets: g, alpha: strength, duration: ms / 4, hold: ms / 2, yoyo: true, ease: 'Sine.InOut', onComplete: () => g.setAlpha(0) });
  }
  /** True when the number of buttons changed. */
  refresh(): boolean {
    const list = ORDER.map(kind => ({ kind, says: sideSays(kind) })), on = list.filter(x => x.says), was = this.shown;
    for (const { kind, says } of list) {
      const t = this.tiles.get(kind)!; t.box.setVisible(!!says); if (!says) continue;
      const off = (on.findIndex(x => x.kind === kind) - (on.length - 1) / 2) * this.step; t.box.setPosition(this.row ? off : 0, this.row ? 0 : off);
      const key = picture(kind); if (kind !== 'shop' && t.icon.texture.key !== key && this.scene.textures.exists(key)) t.icon.setTexture(key).setVisible(true);
      if (t.green !== !!says.ready) {   // a label across the round button, green when something waits for you
        t.green = !!says.ready; t.text.setColor(t.green ? '#ffffff' : CSS.plum);
        t.plate.clear().fillStyle(t.green ? 0x4d7a45 : tint().fill, 1).fillRoundedRect(-SIDE_W / 2, 16, SIDE_W, 24, 12).lineStyle(3, C.plum, 1).strokeRoundedRect(-SIDE_W / 2, 16, SIDE_W, 24, 12);
      }
      setFitted(t.text, says.text, { w: SIDE_W - 14, h: 21 });
    }
    this.shown = on.length; return was !== this.shown;
  }
}
