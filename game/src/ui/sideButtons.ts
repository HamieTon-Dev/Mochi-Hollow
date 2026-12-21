// The group of small buttons at the edge of the screen: what is ready, and how long the rest takes. It only shows state; a tap opens the place itself.
import Phaser from 'phaser';
import { game } from '../game/service.ts';
import { bagFor, capacity, eggSlots, fest, residents } from '../game/economy.ts';
import { FAMILY_EGG } from '../data/families.ts';
import { bestOffer, eggName, eggRank, soldOut } from '../game/eggShop.ts';
import { RARITIES } from '../data/rarity.ts';
import { canCookSomething, cartStage } from '../game/kitchen.ts';
import { clawWaiting, machineFree, machinesOpen, pushWaiting } from '../game/machines.ts';
import { MACHINE_KINDS, type MachineKind } from '../data/machines.ts';
import { festGiftReady, festLeft } from '../game/winter.ts';
import { festKey } from '../world/winter.ts';
import { cartArt, iconKey } from './kitchenArt.ts';
import { journeyStage } from '../game/journey.ts';
import { visitHere } from '../game/adventures.ts';
import { advKey } from '../world/visitors.ts';
import { barPlace, calling, EGG_CALL, faces, type Face, type Says } from '../game/sideGroups.ts';
import { PUSH_COIN, shortTime } from './format.ts';
import { setFitted } from './fit.ts';
import { buildList, canPay } from '../game/builds.ts';
import { EGG_PACK } from '../data/packs.ts';
import { eggPackState } from '../game/packs.ts';
import { C, CSS, FONT, makeButton, tint } from './theme.ts';
import { loadSettings, view } from '../core/settings.ts';

export type GroupKind = 'machines' | 'nest';
/** A button that opens a place. */
export type SideKind = 'shop' | 'builds' | 'bag' | 'fest' | 'adventure' | 'cart' | 'eggs' | 'hatchery' | MachineKind;
type AnyKind = SideKind | GroupKind;
const GROUPS: Record<GroupKind, { name: string; art: SideKind; of: readonly SideKind[] }> = { nest: { name: 'Eggs', art: 'hatchery', of: ['hatchery', 'eggs'] }, machines: { name: 'Machines', art: 'mart', of: MACHINE_KINDS } };
const GROUP_KINDS = Object.keys(GROUPS) as GroupKind[], isGroup = (k: AnyKind): k is GroupKind => k in GROUPS;
const ORDER: AnyKind[] = ['shop', 'adventure', 'builds', 'fest', 'cart', 'nest', 'machines', 'bag'];
export const SIDE_W = 84, SIDE_H = 82;
/** One picture of the Shop button stays this long; a button that calls glows this long. */
const SHOW_MS = 2000, GLOW_MS = 2400;
/** A closed group shows each of its members this long: long enough to read the wait. */
const FACE_MS = 2800;
/** How often buttons call for attention (owner's numbers), in ms. Shop: a bright glow and a small wiggle now and then. Hatchery: while an egg is ready. Building list: softly, while something can be upgraded.
 * The machines call while something is free, each with its own colour and its own way to shake: the capsules bounce like a ball, the vending machine rattles, the claw swings, the coin pusher slides out and in. */
const CALL = { nest: { glow: [5000, 5000], glowMs: 3000, strength: 1, wiggle: [8000, 15000] }, machines: { glow: [6000, 9000], glowMs: 2600, strength: 1, wiggle: [6000, 11000] }, adventure: { glow: [4000, 6000], glowMs: 2600, strength: 1, wiggle: [5000, 9000] }, shop: { glow: [20000, 45000], glowMs: 3000, strength: 1, wiggle: [45000, 90000] }, hatchery: { glow: [5000, 5000], glowMs: 3000, strength: 1, wiggle: [8000, 15000] }, builds: { glow: [7400, 17400], glowMs: 2400, strength: 0.6, wiggle: [8000, 15000] },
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
const GLOW: Partial<Record<AnyKind, [number, number, number, number]>> = { capsule: [0xff9ec4, 0xffb3d1, 0xffe6f0, 0xff6fa8], mart: [0x7fe0bd, 0xa0ecd0, 0xe6fff5, 0x35bd8e], claw: [0xc6a4ff, 0xd6bdff, 0xf3eaff, 0x9b6cf0], pusher: [0x8fd0ff, 0xb0defe, 0xecf8ff, 0x3f9fe0] };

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
    return soldOut(s, biome) ? { text: 'Sold out' } : best !== null ? { text: best === 2 || best >= FAMILY_EGG ? eggName(best) : RARITIES[best].name, ready: true } : { text: 'For sale' };
  }
  if (kind === 'hatchery') {
    const slots = b.hatchery.slots, ready = slots.filter(x => x && x.readyAt <= now).length, next = Math.min(...slots.map(x => x ? x.readyAt : Infinity)), busy = slots.filter(Boolean).length;
    if (!ready && journeyStage(s, biome) === 'back') return { text: 'Welcome!', ready: true };   // a journey is home; its gifts wait in the hatchery window
    return ready ? { text: ready > 1 ? `${ready} ready` : 'Ready', ready: true } : busy ? { text: shortTime(next - now) }
      : bagFor(s, biome).length && busy < eggSlots(b.hatchery.level) && residents(s, biome).length < capacity(b) ? { text: 'Warm egg' } : { text: 'Hatchery' };
  }
  if (!machinesOpen(s)) return null;
  const { n, wait } = machineFree(s, kind);
  if (kind === 'pusher') return s.push.coins ? { text: `${s.push.coins} ${PUSH_COIN}`, ready: true } : n ? { text: n > 1 ? `${n} plays` : '1 play', ready: pushWaiting(s) } : { text: shortTime(wait) };
  return n ? { text: kind === 'capsule' ? `${n} free` : kind === 'mart' ? 'Free gift' : 'Free play', ready: true } : kind === 'claw' && clawWaiting(s) ? { text: 'Play', ready: true } : { text: shortTime(wait) };
}
const picture = (kind: SideKind) => kind === 'fest' ? festKey('side_fest') : kind === 'adventure' ? advKey('bang') : iconKey(kind === 'shop' ? 'shop_crystals_f' : kind === 'bag' ? 'backpack' : kind === 'builds' ? 'side_build' : kind === 'cart' ? cartArt('cart', game.biome).replace('cart', 'side_cart') : `side_${kind}`);

/** What a closed group shows in turn, or null while it holds nothing. */
function groupFaces(kind: GroupKind): Face<SideKind>[] | null {
  const g = GROUPS[kind], list = faces(g.name, g.of.map(k => ({ kind: k, says: sideSays(k), quiet: k === 'eggs' && eggRank(bestOffer(game.state, game.biome) ?? 0) < EGG_CALL }))); return list.length > 1 ? list : null;
}
type Tile = { box: Phaser.GameObjects.Container; icon: Phaser.GameObjects.Image; plate: Phaser.GameObjects.Graphics; text: Phaser.GameObjects.Text; glow: Phaser.GameObjects.Graphics; green?: boolean };
/** What the Shop button shows in turn: the big Crystal pile, then packs that can be bought now. */
function shopShow(): string[] {
  const s = game.state;
  return ['shop_crystals_f', ...(fest(s) !== null ? ['shop_eggs_winter'] : []), ...(EGG_PACK.crystals.some((_, t) => t >= 4 && eggPackState(s, game.biome, t) === 'open') ? ['shop_eggs_gold'] : []), 'shop_coins_c', 'shop_crystals_d'];
}
export class SideButtons extends Phaser.GameObjects.Container {
  private tiles = new Map<AnyKind, Tile>();
  /** The opened group and its bar. */
  private open: GroupKind | null = null; private bar: Phaser.GameObjects.Container; private board: Phaser.GameObjects.Graphics; private barN = 0; private hit = new Phaser.Geom.Rectangle(); private free = { x0: 0, y0: 0, x1: 0, y1: 0 };
  private face = 0; private nextFace = 0; private callers: Record<GroupKind, SideKind[]> = { nest: [], machines: [] };
  /** Buttons showing now, and the height they take. */
  shown = 0;
  private row = false; private step = SIDE_H + 8; private show = 0; private nextShow = 0; 
  private calls = Object.fromEntries(Object.keys(CALL).map(k => [k, { glow: 0, wiggle: 0 }])) as Record<Caller, { glow: number; wiggle: number }>;
  /** The Shop's small sparkle waits while its bright glow runs. */
  private bright = 0;
  constructor(scene: Phaser.Scene, open: (kind: SideKind) => void, click: () => void) {
    super(scene, 0, 0); scene.add.existing(this); this.setDepth(10);
    this.board = scene.add.graphics().setInteractive(this.hit, Phaser.Geom.Rectangle.Contains);   // the bar itself takes taps, never more than its own size
    this.bar = scene.add.container(0, 0, [this.board]).setVisible(false);
    const tap = (kind: AnyKind) => { if (isGroup(kind)) { click(); this.unfold(this.open === kind ? null : kind); } else { this.unfold(null); open(kind); } };
    // a tap anywhere else folds the bar in again
    const away = (_: unknown, over: Phaser.GameObjects.GameObject[]) => { if (this.open && !over.some(o => { for (let c = o.parentContainer; c; c = c.parentContainer) if (c === this) return true; return false; })) this.unfold(null); };
    scene.input.on('pointerdown', away); this.once(Phaser.GameObjects.Events.DESTROY, () => scene.input?.off('pointerdown', away));
    for (const kind of [...ORDER, ...GROUP_KINDS.flatMap(g => GROUPS[g].of)]) {
      const box = makeButton(scene, 0, 0, SIDE_W, SIDE_H, '', () => tap(kind), false, 16), icon = scene.add.image(0, -13, '__DEFAULT').setVisible(false).setScale(0.88), glow = scene.add.graphics().setAlpha(0), plate = scene.add.graphics();
      const text = scene.add.text(0, 28, '', { fontFamily: FONT.body, fontSize: `${16 * view.text}px`, fontStyle: 'bold', color: CSS.plum }).setOrigin(0.5);
      box.add(glow); box.add([icon, plate, text]); (ORDER.includes(kind) ? this : this.bar).add(box); this.tiles.set(kind, { box, icon, plate, text, glow });
    }
    this.add(this.bar); this.drawGlows(); this.refresh();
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
  /** Opens a group, or folds everything in. True when a bar was open. */
  unfold(kind: GroupKind | null): boolean {
    const was = this.open !== null; if (kind === this.open) return was;
    this.open = kind; this.barN = 0; this.refresh(); this.scene.tweens.killTweensOf(this.bar); this.bar.setAlpha(1);
    if (kind && !loadSettings().reduceMotion) { this.bar.setAlpha(0); this.scene.tweens.add({ targets: this.bar, alpha: 1, duration: 140 }); }
    return was;
  }
  /** The part of the screen the bar may use. */
  room(x0: number, y0: number, x1: number, y1: number): this { this.free = { x0, y0, x1, y1 }; this.placeBar(); return this; }
  private placeBar(): void {
    this.bar.setVisible(!!this.open); if (!this.open) return;
    const shown = GROUPS[this.open].of.filter(k => this.tiles.get(k)!.box.visible), n = shown.length, step = SIDE_W + 10, w = n * step + 14, h = SIDE_H + 28, k = this.scaleX || 1, own = this.tiles.get(this.open)!.box;
    if (n !== this.barN) { this.barN = n; this.board.clear().fillStyle(C.plum, 0.3).fillRoundedRect(-w / 2, -h / 2 + 5, w, h, 34).fillStyle(C.cream, 0.97).fillRoundedRect(-w / 2, -h / 2, w, h, 34).lineStyle(4, C.plum, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, 34); this.hit.setTo(-w / 2, -h / 2, w, h); }
    shown.forEach((q, i) => this.tiles.get(q)!.box.setPosition((i - (n - 1) / 2) * step, 0));
    const at = barPlace({ x: this.x + own.x * k, y: this.y + own.y * k, w: SIDE_W * k, h: SIDE_H * k }, w * k, h * k, this.free, this.row); this.bar.setPosition((at.x - this.x) / k, (at.y - this.y) / k).setScale(at.z);
  }
  /** A row or a column, buttons `step` apart, centred on this container. */
  lay(row: boolean, step: number): this { if (row !== this.row || step !== this.step) { this.row = row; this.step = step; this.drawGlows(); this.refresh(); } return this; }
  /** Runs every frame: the Shop button's little show and the soft glows. */
  live(time: number, calm: boolean): void {
    if (!this.visible) { this.unfold(null); return; }
    if (time >= this.nextFace) { if (this.nextFace) this.face++; this.nextFace = time + FACE_MS; for (const g of GROUP_KINDS) { this.drawGroup(g); const { icon } = this.tiles.get(g)!; if (!calm) this.scene.tweens.add({ targets: icon, scale: { from: 0.66, to: 0.88 }, duration: 220, ease: 'Back.Out' }); } }
    if (time >= this.nextShow) {
      const shop = this.tiles.get('shop')!, list = shopShow(), key = iconKey(list[this.show++ % list.length]); this.nextShow = time + SHOW_MS;
      if (this.scene.textures.exists(key)) {
        shop.icon.setTexture(key).setVisible(true).setScale(0.75);
        if (!calm) this.scene.tweens.add({ targets: shop.icon, scale: { from: 0.55, to: 0.75 }, duration: 220, ease: 'Back.Out' });
        if (key === iconKey('shop_crystals_f') && time >= this.bright) this.glow('shop', 0.3);
      }
    }
    this.call('shop', true, time, calm); for (const kind of ['adventure', 'builds'] as const) this.call(kind, !!this.tiles.get(kind)!.green, time, calm);
    for (const g of GROUP_KINDS) this.call(g, this.callers[g].length > 0 && this.open !== g, time, calm);
    for (const kind of ['hatchery', ...MACHINE_KINDS] as const) this.call(kind, !!this.open && GROUPS[this.open].of.includes(kind) && !!this.tiles.get(kind)!.green, time, calm);
  }
  /** Bright glows and wiggles at their own times; `on` false starts the waiting afresh. */
  private call(kind: Caller, on: boolean, time: number, calm: boolean): void {
    const c = CALL[kind], at = this.calls[kind], R = (r: readonly [number, number]) => Phaser.Math.Between(r[0], r[1]);
    if (!on) { if (at.glow) { at.glow = at.wiggle = 0; const { box, glow } = this.tiles.get(kind)!; this.scene.tweens.killTweensOf([box, glow]); box.setAngle(0).setScale(1); glow.setAlpha(0); } return; }
    if (!at.glow) { at.glow = time + (kind === 'shop' ? R(c.glow) : 400); at.wiggle = time + R(c.wiggle); return; }
    if (time >= at.glow) { at.glow = time + R(c.glow); if (kind === 'shop') this.bright = time + c.glowMs; this.glow(kind, c.strength, c.glowMs); }
    if (time >= at.wiggle) {
      at.wiggle = time + R(c.wiggle);
      if (!calm) this.scene.tweens.chain({ targets: this.tiles.get(kind)!.box, tweens: SHAKE[kind] ?? (kind === 'machines' ? SHAKE[Phaser.Utils.Array.GetRandom(this.callers.machines) as Caller] : undefined) ?? WIGGLE });
    }
  }
  private glow(kind: AnyKind, strength: number, ms = GLOW_MS): void {
    const g = this.tiles.get(kind)!.glow; this.scene.tweens.killTweensOf(g); g.setAlpha(0);
    this.scene.tweens.add({ targets: g, alpha: strength, duration: ms / 4, hold: ms / 2, yoyo: true, ease: 'Sine.InOut', onComplete: () => g.setAlpha(0) });
  }
  /** The closed group's picture and words of this moment. */
  private drawGroup(kind: GroupKind): boolean {
    const list = groupFaces(kind), t = this.tiles.get(kind)!; this.callers[kind] = list ? calling(list) : []; t.box.setVisible(!!list); if (!list) return false;
    // opened, the button keeps its name: the bar tells the rest
    const f = this.open === kind ? list[0] : list[this.face % list.length]; this.paint(t, picture(f.of ?? GROUPS[kind].art), f.says); return true;
  }
  private paint(t: Tile, key: string | null, says: NonNullable<Says>): void {
    if (key && t.icon.texture.key !== key && this.scene.textures.exists(key)) t.icon.setTexture(key).setVisible(true);
    if (t.green !== !!says.ready) {   // a label across the round button, green when something waits for you
      t.green = !!says.ready; t.text.setColor(t.green ? '#ffffff' : CSS.plum);
      t.plate.clear().fillStyle(t.green ? 0x4d7a45 : tint().fill, 1).fillRoundedRect(-SIDE_W / 2, 16, SIDE_W, 24, 12).lineStyle(3, C.plum, 1).strokeRoundedRect(-SIDE_W / 2, 16, SIDE_W, 24, 12);
    }
    setFitted(t.text, says.text, { w: SIDE_W - 14, h: 21 });
  }
  private put(kind: SideKind): boolean { const says = sideSays(kind), t = this.tiles.get(kind)!; t.box.setVisible(!!says); if (says) this.paint(t, kind === 'shop' ? null : picture(kind), says); return !!says; }
  /** True when the number of buttons changed. */
  refresh(): boolean {
    const on = ORDER.filter(kind => isGroup(kind) ? this.drawGroup(kind) : this.put(kind)), was = this.shown;
    on.forEach((kind, i) => { const off = (i - (on.length - 1) / 2) * this.step; this.tiles.get(kind)!.box.setPosition(this.row ? off : 0, this.row ? 0 : off); });
    if (this.open) { if (on.includes(this.open)) for (const k of GROUPS[this.open].of) this.put(k); else this.open = null; }
    for (const g of GROUP_KINDS) if (g !== this.open) for (const k of GROUPS[g].of) this.tiles.get(k)!.box.setVisible(false);
    this.placeBar(); this.shown = on.length; return was !== this.shown;
  }
}
