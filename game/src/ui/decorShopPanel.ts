// The Decoration shop's panel (the owner, 2026-12-22: "it won't be a simple menu like everything else, it will be closer to the egg vendor").
// The Decorator himself stands on top and says a word; under him the three places of his stand: a decoration with its price, or "Sold out"
// with the time until something new stands there. Before the hut is built, the same panel shows the hut and its price. Rules: game/decorShop.ts.
import { tr } from '../core/i18n.ts';
import Phaser from 'phaser';
import { biomeDef } from '../data/biomes.ts';
import { DECORATOR_ART, SHOP_DECOR, shopDecor } from '../data/decorShop.ts';
import { buildShop, buyShopDecor, DECOR_SHOP, restock, shopCost, shopFound, shopPrice, shopStage } from '../game/decorShop.ts';
import { game } from '../game/service.ts';
import { fest } from '../game/economy.ts';
import { WINTER } from '../data/winter.ts';
import { loadSettings } from '../core/settings.ts';
import { crispDecorShop, DECORATOR_KEY, DecoratorActor, hutKey, queueDecorShop, ShopDecorView } from '../world/decorShop.ts';
import { fitText, markFrame, setFitted } from './fit.ts';
import { timer, withCoin } from './format.ts';
import { cards, type Kit, type Rows } from './goalPanels.ts';
import { C, card, CSS, FONT, paperDim } from './theme.ts';
import { deep, LOOK } from './jelly.ts';

export function decorShopSig(): string {
  const s = game.state, at = game.biome, stage = shopStage(s, at), coins = s.ledger.wallet.coins;
  if (stage !== 'built') return `${stage}:${shopCost(s)}:${coins >= shopCost(s)}`;
  return `${restock(s, at).map(x => 'id' in x ? x.id : `-${x.until}`).join()}:${shopPrice(s)}:${coins >= shopPrice(s)}:${shopFound(s, at).have}`;
}
const waiting = new Set<string>();
/** The shop's pictures of this biome and the strips of these decorations: true when they are here, else they are fetched and the panel is drawn again. */
export function shopArtHere(k: Kit, biome: string, ids: string[] = []): boolean {
  if (!queueDecorShop(k.scene, biome, ids)) return true;
  const key = `${biome}:${ids.join()}`;
  if (!waiting.has(key)) { waiting.add(key); k.scene.load.once(Phaser.Loader.Events.COMPLETE, () => { waiting.delete(key); crispDecorShop(k.scene); k.redraw(); }); }
  if (!k.scene.load.isLoading()) k.scene.load.start();
  return false;
}
/** Runs `fn` on every frame for as long as `life` is on the screen. */
function everyFrame(scene: Phaser.Scene, life: Phaser.GameObjects.GameObject, fn: (time: number, delta: number) => void): void {
  scene.events.on(Phaser.Scenes.Events.UPDATE, fn); life.once(Phaser.GameObjects.Events.DESTROY, () => scene.events.off(Phaser.Scenes.Events.UPDATE, fn));
}
/** When something was bought or built last: the Decorator gives a happy smile when the panel is drawn again. */
let pleased = 0;

/** The Decorator on the left, and what he says in a speech bubble beside him. */
function decorator(k: Kit, rows: Rows, says: string, under: string): void {
  rows.push({ h: 176, draw: y => {
    const still = loadSettings().reduceMotion, x0 = -k.width / 2 + 28, feet = y + 160;
    const who = k.scene.add.sprite(x0 + 78, feet, DECORATOR_KEY, 0).setOrigin(0.5, DECORATOR_ART.feet / 128).setScale(1.3), actor = new DecoratorActor(who, still);
    k.put(k.scene.add.ellipse(x0 + 78, feet - 2, 104, 22, C.plumDeep, 0.16)); k.put(who);
    if (Date.now() - pleased < 1500) actor.play('smile');
    everyFrame(k.scene, who, (_t, delta) => actor.idle(delta));
    const bx = x0 + 168, bw = k.width / 2 - 28 - bx, by = y + 14, bh = 104, g = k.scene.add.graphics(), jam = paperDim();
    // a bubble of jelly; its tail toward the Decorator is the same jelly, and it covers the rim where the two meet
    card(g, bx, by, bw, bh, 22, jam);
    g.fillStyle(jam, 1).fillTriangle(bx + 2, by + 46, bx + 2, by + 74, bx - 20, by + 68);
    g.lineStyle(LOOK.card.rim ?? 3, deep(jam), 1).lineBetween(bx, by + 46, bx - 20, by + 68).lineBetween(bx - 20, by + 68, bx, by + 74);
    markFrame(g, bx, by, bw, bh, 6); k.put(g);
    k.put(fitText(k.txt(bx + bw / 2, by + bh / 2, says, 22).setOrigin(0.5).setAlign('center'), { w: bw - 36, h: bh - 22, wrap: true }));
    k.put(fitText(k.txt(bx + bw / 2, by + bh + 26, under, 19, CSS.shadow).setOrigin(0.5), { w: bw - 8, h: 26 }));
  } });
}

export function drawDecorShop(k: Kit, rows: Rows, live: (() => void)[]): string {
  const s = game.state, biome = game.biome, town = biomeDef(biome).name, stage = shopStage(s, biome), still = loadSettings().reduceMotion, total = SHOP_DECOR[biome]?.list.length ?? 0;
  if (stage === 'none') { k.line(rows, tr`The Decoration shop opens in the larger town, from town level ${DECOR_SHOP.level}.`, 22, CSS.shadow); return tr('Decoration shop'); }
  const slots = stage === 'built' ? restock(s, biome) : [], off = fest(s) !== null ? tr`, ${WINTER.coinsOff * 100}% off for the ${WINTER.name}` : '';
  if (!shopArtHere(k, biome, slots.flatMap(x => 'id' in x ? [x.id] : []))) { k.line(rows, tr('Opening the shop…'), 24, CSS.shadow); return tr('Decoration shop'); }
  if (stage === 'ready') {
    const cost = shopCost(s), rich = s.ledger.wallet.coins >= cost;
    decorator(k, rows, tr`Build me a little shop, and I will bring decorations you can find only in ${town}!`, tr`${total} decorations to collect`);
    rows.push({ h: 232, draw: y => {
      const x0 = -k.width / 2 + 28, w = k.width - 56, g = k.scene.add.graphics();
      card(g, x0, y, w, 220, 18, undefined, { edge: C.honey, rim: 4 });
      markFrame(g, x0, y, w, 220, 4); k.put(g);
      const art = SHOP_DECOR[biome].hut; k.put(k.scene.add.image(x0 + 118, y + 204, hutKey(biome)).setOrigin(0.5, art.base).setScale(1.6));
      const tx = x0 + 230, tw = w - 230 - 18;
      k.put(fitText(k.txt(tx, y + 16, tr('Decoration shop'), 26, CSS.hollow).setFontFamily(FONT.display), { w: tw, h: 34 }));
      k.put(fitText(k.txt(tx, y + 56, tr('Three decorations stand at the shop at a time.'), 19), { w: tw, h: 50, wrap: true }));
      k.put(fitText(k.txt(tx, y + 110, tr`A bought one is sold out, and ${DECOR_SHOP.restockSec / 3600} hours later something new stands there.`, 19), { w: tw, h: 50, wrap: true }));
      k.put(fitText(k.txt(tx, y + 164, tr('Many of them move, and some glow at night.'), 19, CSS.shadow), { w: tw, h: 46, wrap: true }));
    } });
    k.buttons(rows, [{ label: tr`Build · ${withCoin(cost)}`, enabled: rich, fn: () => { const was = pleased; pleased = Date.now(); if (k.act(buildShop(s, biome), tr('The Decoration shop is built. The Decorator is on his way!'))) k.chime('mh_sfx_place_decor'); else pleased = was; } }]);
    k.line(rows, tr`The price is what your Mochi earn in ${DECOR_SHOP.hours} hour${off}.${rich ? '' : tr(' You do not have enough coins yet.')}`, 19, rich ? CSS.shadow : CSS.short);
    return tr('Decoration shop');
  }
  const found = shopFound(s, biome), price = shopPrice(s), rich = s.ledger.wallet.coins >= price, left = slots.filter(x => 'id' in x).length, all = found.have >= found.of;
  decorator(k, rows, all ? tr`You have every decoration of ${town}. Thank you!` : left ? tr`Fresh from my workshop! You will find these only in ${town}.` : tr('All sold out! I am painting new ones for you.'), tr`${found.have} of ${found.of} found in ${town}`);
  cards(k, rows, slots.map((slot, i) => ({ slot, i })), 3, 272, ({ slot }, x, y, w) => {
    const def = 'id' in slot ? shopDecor(slot.id) : undefined, shelf = k.scene.add.graphics();
    shelf.fillStyle(0x8a5f3c, 1).fillRoundedRect(x - w / 2 + 14, y + 186, w - 28, 12, 5).fillStyle(0xb98a5a, 1).fillRoundedRect(x - w / 2 + 14, y + 186, w - 28, 6, 3); k.put(shelf);
    if (def) {
      const piece = new ShopDecorView(k.scene, x, y + 188, def, still, 2); piece.im.setAlpha(rich ? 1 : 0.6);
      for (const o of piece.parts) k.put(o);
      everyFrame(k.scene, piece.im, time => piece.tick(time, 1));
      k.put(fitText(k.txt(x, y + 220, def.name, 19).setOrigin(0.5), { w: w - 14, h: 26 }));
      k.put(fitText(k.txt(x, y + 250, withCoin(price), 22, rich ? CSS.mochi : CSS.short).setOrigin(0.5), { w: w - 14, h: 28 }));
      return;
    }
    const gone = 'until' in slot && slot.until === 0;   // nothing is left to come
    // a paper sign leans where the decoration stood
    const paper = k.scene.add.graphics(); paper.fillStyle(0x3e3242, 0.14).fillRoundedRect(-66, -28, 136, 62, 6).fillStyle(0xfffaf0, 1).fillRoundedRect(-70, -32, 136, 62, 6).lineStyle(3, 0x8a6a45, 1).strokeRoundedRect(-70, -32, 136, 62, 6).fillStyle(0xc4122f, 1).fillCircle(-2, -24, 5);
    const sign = k.scene.add.container(x, y + 124, [paper, k.scene.add.text(-2, 4, gone ? tr('All found') : tr('Sold out'), { fontFamily: FONT.display, fontSize: '25px', fontStyle: 'bold', color: CSS.hollow }).setOrigin(0.5)]).setAngle(-5); k.put(sign);
    k.put(fitText(k.txt(x, y + 220, gone ? tr('Nothing left to find') : tr('Something new in'), 18, CSS.shadow).setOrigin(0.5), { w: w - 14, h: 26 }));
    if (gone) return;
    const box = { w: w - 14, h: 28 }, t = fitText(k.txt(x, y + 250, '0:00:00', 22, CSS.shadow).setOrigin(0.5), box), until = 'until' in slot ? slot.until : 0;
    const tell = () => setFitted(t, timer(Math.max(0, until - s.clock.simNow)), box); tell(); live.push(tell); k.put(t);
  }, ({ slot, i }) => {
    if (!('id' in slot)) { k.toast(slot.until ? tr`Something new stands here in ${timer(Math.max(0, slot.until - s.clock.simNow))}` : tr('You have every decoration of this shop!')); return; }
    const name = shopDecor(slot.id)?.name ?? 'It';
    const was = pleased; pleased = Date.now();   // before the panel is drawn again, so he smiles at once
    if (k.act(buyShopDecor(s, biome, i), tr`${name} is in your decoration shed!`)) k.chime('mh_k_coin'); else pleased = was;
  }, ({ slot }) => ({ color: !('id' in slot) ? C.plum : rich ? C.honey : 0xc4122f, on: 'id' in slot }));
  if (left && !rich) k.line(rows, tr('You do not have enough coins yet.'), 19, CSS.short);
  k.line(rows, tr`Each costs what your Mochi earn in ${DECOR_SHOP.priceHours} hour${off}. Bought once, it is yours for good: place it on as many spots as you like.`, 19, CSS.shadow);
  k.buttons(rows, [{ label: tr('Decorate'), fn: () => k.open({ kind: 'decor' }) }]);
  return tr('Decoration shop');
}
