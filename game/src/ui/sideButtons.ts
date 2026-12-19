// The column of small buttons above the backpack: what is ready, and how long the rest takes. It only shows state; a tap opens the place itself.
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
import { C, CSS, FONT, makeButton } from './theme.ts';
import { view } from '../core/settings.ts';

export type SideKind = 'fest' | 'cart' | 'eggs' | 'hatchery' | 'machine';
const ORDER: SideKind[] = ['fest', 'cart', 'eggs', 'hatchery', 'machine'];
export const SIDE_W = 96, SIDE_H = 94, SIDE_STEP = 102;
type Says = { text: string; ready?: boolean } | null;

/** What each button says now; null hides it (not unlocked yet, or out of season). */
export function sideSays(kind: SideKind): Says {
  const s = game.state, biome = game.biome, now = s.clock.simNow, b = s.biomes[biome];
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
const picture = (kind: SideKind) => kind === 'fest' ? festKey('side_fest') : iconKey(kind === 'cart' ? cartArt('cart', game.biome).replace('cart', 'side_cart') : `side_${kind}`);

export class SideButtons extends Phaser.GameObjects.Container {
  private tiles = new Map<SideKind, { box: Phaser.GameObjects.Container; icon: Phaser.GameObjects.Image; plate: Phaser.GameObjects.Graphics; text: Phaser.GameObjects.Text; green?: boolean }>();
  /** Buttons showing now, and the height they take. */
  shown = 0;
  constructor(scene: Phaser.Scene, tap: (kind: SideKind) => void) {
    super(scene, 0, 0); scene.add.existing(this); this.setDepth(10);
    for (const kind of ORDER) {
      const box = makeButton(scene, 0, 0, SIDE_W, SIDE_H, '', () => tap(kind), false, 16), icon = scene.add.image(0, -15, '__DEFAULT').setVisible(false), plate = scene.add.graphics();
      const text = scene.add.text(0, 32, '', { fontFamily: FONT.body, fontSize: `${17 * view.text}px`, fontStyle: 'bold', color: CSS.plum }).setOrigin(0.5);
      box.add([icon, plate, text]); this.add(box); this.tiles.set(kind, { box, icon, plate, text });
    }
    this.refresh();
  }
  /** True when the number of buttons changed. */
  refresh(): boolean {
    const list = ORDER.map(kind => ({ kind, says: sideSays(kind) })), on = list.filter(x => x.says), was = this.shown;
    for (const { kind, says } of list) {
      const t = this.tiles.get(kind)!; t.box.setVisible(!!says); if (!says) continue;
      t.box.setY(-(on.length - 1 - on.findIndex(x => x.kind === kind)) * SIDE_STEP);
      const key = picture(kind); if (t.icon.texture.key !== key && this.scene.textures.exists(key)) t.icon.setTexture(key).setVisible(true);
      if (t.green !== !!says.ready) {   // a label across the round button, green when something waits for you
        t.green = !!says.ready; t.text.setColor(t.green ? '#ffffff' : CSS.plum);
        t.plate.clear().fillStyle(t.green ? 0x4d7a45 : C.cream, 1).fillRoundedRect(-SIDE_W / 2, 19, SIDE_W, 26, 12).lineStyle(3, C.plum, 1).strokeRoundedRect(-SIDE_W / 2, 19, SIDE_W, 26, 12);
      }
      setFitted(t.text, says.text, { w: SIDE_W - 14, h: 22 });
    }
    this.shown = on.length; return was !== this.shown;
  }
}
