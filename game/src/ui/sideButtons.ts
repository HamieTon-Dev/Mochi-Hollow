// The group of small buttons at the edge of the screen: what is ready, and how long the rest takes. It only shows state; a tap opens the place itself.
import Phaser from 'phaser';
import { game } from '../game/service.ts';
import { bagFor, capacity, eggSlots, fest, residents } from '../game/economy.ts';
import { offers } from '../game/eggShop.ts';
import { EGG_SHOP } from '../data/eggShop.ts';
import { canCookSomething, cartStage } from '../game/kitchen.ts';
import { machineStage, spinsLeft } from '../game/machine.ts';
import { secondsToNextDay } from '../game/goals.ts';
import { festGiftReady, festLeft } from '../game/winter.ts';
import { festKey } from '../world/winter.ts';
import { cartArt, iconKey } from './kitchenArt.ts';
import { shortTime } from './format.ts';
import { setFitted } from './fit.ts';
import { buildList, canPay } from '../game/builds.ts';
import { EGG_PACK } from '../data/packs.ts';
import { eggPackState } from '../game/packs.ts';
import { C, CSS, FONT, makeButton, tint } from './theme.ts';
import { view } from '../core/settings.ts';

export type SideKind = 'shop' | 'builds' | 'bag' | 'fest' | 'cart' | 'eggs' | 'hatchery' | 'machine';
const ORDER: SideKind[] = ['shop', 'builds', 'fest', 'cart', 'eggs', 'hatchery', 'machine', 'bag'];
export const SIDE_W = 84, SIDE_H = 82;
/** One picture of the Shop button stays this long; a button that calls glows this long. */
const SHOW_MS = 2000, GLOW_MS = 2400;
type Says = { text: string; ready?: boolean } | null;

/** What each button says now; null hides it (not unlocked yet, or out of season). */
export function sideSays(kind: SideKind): Says {
  const s = game.state, biome = game.biome, now = s.clock.simNow, b = s.biomes[biome];
  if (kind === 'shop') return { text: 'Shop' };
  if (kind === 'bag') return { text: 'Bag' };
  if (kind === 'builds') { const n = buildList(s, biome).filter(x => canPay(s, x)).length; return n ? { text: n > 9 ? '9+ ready' : `${n} ready`, ready: true } : { text: 'Build' }; }
  if (kind === 'fest') return fest(s) === null ? null : festGiftReady(s) ? { text: 'Free gift', ready: true } : { text: shortTime(festLeft(s)) };
  if (kind === 'cart') {
    const at = cartStage(s, biome);
    return at === 'none' || at === 'locked' ? null : at === 'open' ? { text: 'Build', ready: true } : at === 'building' ? { text: shortTime((s.kitchen.carts[biome] ?? now) - now) }
      : canCookSomething(s, biome) ? { text: 'Cook!', ready: true } : { text: 'Food' };
  }
  if (kind === 'eggs') {
    const best = Math.max(0, ...offers(s, biome).filter(o => !o.wait).map(o => EGG_SHOP.kinds[o.kind].atLeast));
    return best >= 4 ? { text: 'Legendary', ready: true } : best >= 2 ? { text: 'Rare egg', ready: true } : { text: 'Eggs' };
  }
  if (kind === 'hatchery') {
    const slots = b.hatchery.slots, ready = slots.filter(x => x && x.readyAt <= now).length, next = Math.min(...slots.map(x => x ? x.readyAt : Infinity)), busy = slots.filter(Boolean).length;
    return ready ? { text: ready > 1 ? `${ready} ready` : 'Ready', ready: true } : busy ? { text: shortTime(next - now) }
      : bagFor(s, biome).length && busy < eggSlots(b.hatchery.level) && residents(s, biome).length < capacity(b) ? { text: 'Warm egg' } : { text: 'Hatchery' };
  }
  const at = machineStage(s);
  return at === 'locked' ? null : at === 'open' ? { text: 'Build', ready: true } : at === 'building' ? { text: shortTime((s.machine.readyAt ?? now) - now) } : spinsLeft(s) ? { text: 'Spin ready', ready: true } : { text: shortTime(secondsToNextDay(s)) };
}
const picture = (kind: SideKind) => kind === 'fest' ? festKey('side_fest') : iconKey(kind === 'shop' ? 'shop_crystals_f' : kind === 'bag' ? 'backpack' : kind === 'builds' ? 'side_build' : kind === 'cart' ? cartArt('cart', game.biome).replace('cart', 'side_cart') : `side_${kind}`);

/** What the Shop button shows in turn: the big Crystal pile, then packs that can be bought now. */
function shopShow(): string[] {
  const s = game.state;
  return ['shop_crystals_f', ...(fest(s) !== null ? ['shop_eggs_winter'] : []), ...(EGG_PACK.crystals.some((_, t) => t >= 4 && eggPackState(s, game.biome, t) === 'open') ? ['shop_eggs_gold'] : []), 'shop_coins_c', 'shop_crystals_d'];
}
export class SideButtons extends Phaser.GameObjects.Container {
  private tiles = new Map<SideKind, { box: Phaser.GameObjects.Container; icon: Phaser.GameObjects.Image; plate: Phaser.GameObjects.Graphics; text: Phaser.GameObjects.Text; glow: Phaser.GameObjects.Graphics; green?: boolean }>();
  /** Buttons showing now, and the height they take. */
  shown = 0;
  private row = false; private step = SIDE_H + 8; private show = 0; private nextShow = 0; private nextGlow = 0;
  constructor(scene: Phaser.Scene, tap: (kind: SideKind) => void) {
    super(scene, 0, 0); scene.add.existing(this); this.setDepth(10);
    for (const kind of ORDER) {
      const box = makeButton(scene, 0, 0, SIDE_W, SIDE_H, '', () => tap(kind), false, 16), icon = scene.add.image(0, -13, '__DEFAULT').setVisible(false).setScale(0.88), glow = scene.add.graphics().setAlpha(0), plate = scene.add.graphics();
      const text = scene.add.text(0, 28, '', { fontFamily: FONT.body, fontSize: `${16 * view.text}px`, fontStyle: 'bold', color: CSS.plum }).setOrigin(0.5);
      for (let i = 6; i >= 1; i--) glow.fillStyle(0xffdf8a, 0.2).fillRoundedRect(-SIDE_W / 2 - i * 3, -SIDE_H / 2 - i * 3, SIDE_W + i * 6, SIDE_H + i * 6, SIDE_H / 2 + i * 3);
      box.addAt(glow, 0); box.add([icon, plate, text]); this.add(box); this.tiles.set(kind, { box, icon, plate, text, glow });
    }
    this.refresh();
  }
  /** A row or a column, buttons `step` apart, centred on this container. */
  lay(row: boolean, step: number): this { if (row !== this.row || step !== this.step) { this.row = row; this.step = step; this.refresh(); } return this; }
  /** Runs every frame: the Shop button's little show and the soft glows. */
  live(time: number, calm: boolean): void {
    if (!this.visible) return;
    if (time >= this.nextShow) {
      const shop = this.tiles.get('shop')!, list = shopShow(), key = iconKey(list[this.show++ % list.length]); this.nextShow = time + SHOW_MS;
      if (this.scene.textures.exists(key)) {
        shop.icon.setTexture(key).setVisible(true).setScale(0.75);
        if (!calm) this.scene.tweens.add({ targets: shop.icon, scale: { from: 0.55, to: 0.75 }, duration: 220, ease: 'Back.Out' });
        if (key === iconKey('shop_crystals_f')) this.glow('shop', 0.6);
      }
    }
    // something can be upgraded: a soft glow, then 5 to 15 seconds of rest
    if (!this.tiles.get('builds')!.green) this.nextGlow = 0;
    else if (!this.nextGlow) this.nextGlow = time + 1500;
    else if (time >= this.nextGlow) { this.glow('builds', 1); this.nextGlow = time + GLOW_MS + Phaser.Math.Between(5000, 15000); }
  }
  private glow(kind: SideKind, strength: number): void {
    const g = this.tiles.get(kind)!.glow; this.scene.tweens.killTweensOf(g); g.setAlpha(0);
    this.scene.tweens.add({ targets: g, alpha: strength, duration: GLOW_MS / 2, yoyo: true, ease: 'Sine.InOut', onComplete: () => g.setAlpha(0) });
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
