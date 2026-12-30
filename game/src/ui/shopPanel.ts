// The Mochi Crystal Shop. Crystals are bought from the app store, which sets the price and takes the payment; coins and eggs are bought with Crystals.
// Until the store sells a pack, it is shown with "Soon" and cannot be bought.
import { tr } from '../core/i18n.ts';
import { game } from '../game/service.ts';
import { PRODUCTS, type Product } from '../data/products.ts';
import { COIN_PACKS, EGG_PACK } from '../data/packs.ts';
import { RARITIES } from '../data/rarity.ts';
import { PACK_DECOR } from '../data/goals.ts';
import { biomeDef } from '../data/biomes.ts';
import { betterOdds, fest, finishedTiers, winterOdds, type Result } from '../game/economy.ts';
import { buyCoinPack, buyEggPack, buyWinterPack, coinPackAmount, eggPackState } from '../game/packs.ts';
import { owns, packEggTown } from '../game/purchases.ts';
import type { Outcome } from '../core/purchases.ts';
import { eggKeyForTier, winterEggKey } from '../world/views.ts';
import { num as fmt, withCoin } from './format.ts';
import { fitText, markFrame } from './fit.ts';
import { iconKey } from './kitchenArt.ts';
import { C, card, CSS, makeButton } from './theme.ts';
import { cards, rarityHex, type Kit, type Rows } from './goalPanels.ts';

export type ShopTab = 'crystals' | 'coins' | 'eggs';
type Sel = { kind: 'shop'; tab?: ShopTab; /** The pack waiting for a yes. */ sure?: string };
export const shopTitle = tr('Mochi Crystal Shop');
const SAYS: Partial<Record<Outcome, string>> = { pending: tr('Payment is on its way. Your items arrive when it goes through.'), cancelled: tr('Nothing was bought.'), failed: tr('That did not work. You were not given anything; please try again.'), owned: tr('You already own this.') };
const SOON = tr('Not for sale yet. It opens when the game is out in the store.');
const onSale = (p: Product) => !p.hidden && !!game.shop?.offers.has(p.id);
/** Everything on the shelf. Crystals cost the same all year (owner, 2026-12-22). */
const shelf = () => PRODUCTS.filter(p => !p.hidden);
export function shopSig(sel: Sel): string {
  const s = game.state, tab = sel.tab ?? 'crystals', c = s.ledger.wallet.crystals;
  return `${tab}:${sel.sure}:${c}:${fest(s)}:` + (tab === 'crystals' ? `${shelf().map(p => p.id + owns(s, p.id) + onSale(p)).join()}:${game.shop?.busy}:${packEggTown(s, game.biome)}:${s.biomes[packEggTown(s, game.biome)].hatchery.level}`
    : tab === 'coins' ? COIN_PACKS.map(p => fmt(coinPackAmount(s, p.id))).join() : `${s.biomes[game.biome].hatchery.level}:${[...finishedTiers(s, game.biome)]}`);
}
const inside = (p: Product) => [p.crystals && p.kind === 'once' ? `${fmt(p.crystals)} ◆` : '', ...p.decor.map(d => PACK_DECOR.find(x => x.id === d)!.name)].filter(Boolean).join(' + ') || p.note;
/** The eggs of a pack and the town they are for: a line of its own, so nothing has to shrink. */
const eggLine = (p: Product) => p.eggs ? tr`+ ${p.eggs.n} eggs for ${biomeDef(packEggTown(game.state, game.biome)).name}: ${RARITIES[p.eggs.atLeast].name} or better` : '';
const percent = (x: number) => `${(x * 100).toFixed(x < 0.01 ? 2 : 1)}%`;
/** What each egg can hold, in the hatchery as it is now. Apple wants the odds shown before anything with a surprise inside is bought. */
const oddsLine = (odds: number[]) => tr`Each egg: ${odds.map((p, t) => [p, t] as const).filter(([p]) => p > 0.00005).map(([p, t]) => `${RARITIES[t].name} ${percent(p)}`).join(' · ')}`;
const eggOddsLine = (p: Product) => p.eggs ? oddsLine(betterOdds(game.state, packEggTown(game.state, game.biome), p.eggs.atLeast)) : '';

function buy(k: Kit, p: Product): void {
  const shop = game.shop;
  if (!shop || !onSale(p)) { k.toast(SOON, '#8a5a14'); return; }
  const go = shop.buy(p.id); k.redraw();
  void go.then(r => { if (!k.scene.sys.isActive()) return; const say = SAYS[r]; if (say) k.toast(say, r === 'pending' ? '#8a5a14' : CSS.short); game.emit('shop'); });
}
/** Asks before any Crystal is spent. */
function sure(k: Kit, rows: Rows, sel: Sel, text: string, cost: number, act: () => Result, ok: string): void {
  k.line(rows, tr`${text} You have ${fmt(game.state.ledger.wallet.crystals)} ◆.`, 22, CSS.plum);
  k.buttons(rows, [{ label: tr`Yes, spend ${fmt(cost)} ◆`, fn: () => { sel.sure = undefined; if (k.act(act(), ok)) k.chime('mh_k_coin'); k.redraw(); } }, { label: tr('Cancel'), fn: () => { sel.sure = undefined; k.redraw(); }, primary: false }]);
}
export function drawShop(k: Kit, rows: Rows, sel: Sel): void {
  const s = game.state, tab = sel.tab ??= 'crystals', shop = game.shop, have = s.ledger.wallet.crystals, pic = (id: string) => k.scene.textures.exists(iconKey(id));
  const to = (t: ShopTab, label: string) => ({ label, fn: () => { sel.tab = t; sel.sure = undefined; k.redraw(); }, primary: tab === t });
  k.buttons(rows, [{ ...to('crystals', tr('Crystals')), icon: 'crystal' }, { ...to('coins', tr('Coin packs')), icon: 'coin' }, { ...to('eggs', tr('Egg packs')), icon: 'egg' }]);
  const ask = (id: string, cost: number) => { const more = cost - have; if (more > 0) { k.toast(tr`You need ${fmt(more)} more ◆`, CSS.short); return; } sel.sure = id; k.redraw(); };
  const price = (cost: number) => ({ text: `${fmt(cost)} ◆`, color: have >= cost ? CSS.mochi : CSS.short });

  if (tab === 'crystals') {
    const packs = shelf().filter(p => p.kind === 'pack');
    cards(k, rows, packs, 3, 170, (p, x, y, w) => {
      const id = `shop_crystals_${'abcdef'[packs.indexOf(p)]}`;
      if (pic(id)) k.put(k.scene.add.image(x, y + 47, iconKey(id)).setScale(0.95));
      k.put(fitText(k.txt(x, y + 102, p.name, 21).setOrigin(0.5), { w: w - 14, h: 28 }));
      k.put(fitText(k.txt(x, y + 126, p.note, 15, CSS.shadow).setOrigin(0.5), { w: w - 14, h: 20 }));
      k.put(fitText(k.txt(x, y + 150, onSale(p) ? shop!.offers.get(p.id)!.price : tr('Soon'), 21, onSale(p) ? CSS.mochi : CSS.shadow).setOrigin(0.5), { w: w - 14, h: 28 }));
    }, p => buy(k, p), p => ({ color: p.crystals >= 18000 ? C.honey : 0x9fc4ea, on: !shop?.busy }));
    const left = -k.width / 2 + 28, w = k.width - 56;
    for (const p of shelf().filter(x => x.kind === 'once')) { const eggs = owns(s, p.id) ? '' : eggLine(p), h = eggs ? 128 : 76; rows.push({ h: h + 10, draw: y => {
      const mine = owns(s, p.id), g = k.scene.add.graphics();
      card(g, left, y, w, h, 18, undefined, { edge: C.honey }); markFrame(g, left, y, w, h, 2); k.put(g);
      k.put(fitText(k.txt(left + 20, y + 25, p.name, 24).setOrigin(0, 0.5), { w: w - 220, h: 34 }));
      k.put(fitText(k.txt(left + 20, y + 55, inside(p), 18, CSS.shadow).setOrigin(0, 0.5), { w: w - 220, h: 26 }));
      if (eggs) k.put(fitText(k.txt(left + 20, y + 81, eggs, 18, CSS.shadow).setOrigin(0, 0.5), { w: w - 220, h: 26 }));
      if (eggs) k.put(fitText(k.txt(left + 20, y + 107, eggOddsLine(p), 18, CSS.shadow).setOrigin(0, 0.5), { w: w - 220, h: 26 }));
      const b = makeButton(k.scene, left + w - 96, y + h / 2 - 2, 168, 56, mine ? tr('Yours') : onSale(p) ? shop!.offers.get(p.id)!.price : tr('Soon'), () => { k.tap(); buy(k, p); }, onSale(p), 24);
      b.setEnabled(!mine && !shop?.busy); k.put(b);
    } }); }
    k.line(rows, tr('Bought Crystals cannot pay in the prize machines.'), 18, CSS.shadow);
    if (shop) k.buttons(rows, [{ label: tr('Restore purchases'), fn: () => void shop.restore().then(n => { if (k.scene.sys.isActive() && !n) k.toast(n === null ? tr('The store cannot be reached right now.') : tr('Everything you bought is already here.')); }), primary: false }]);
    return;
  }
  if (tab === 'coins') {
    k.line(rows, tr('The more your Mochi earn, the more coins are inside.'), 20, CSS.shadow);
    cards(k, rows, COIN_PACKS, 3, 190, (p, x, y, w) => {
      const at = price(p.crystals); if (pic(p.art)) k.put(k.scene.add.image(x, y + 50, iconKey(p.art)).setScale(0.95));
      k.put(fitText(k.txt(x, y + 110, p.name, 19, CSS.shadow).setOrigin(0.5), { w: w - 14, h: 26 }));
      k.put(fitText(k.txt(x, y + 138, withCoin(coinPackAmount(s, p.id)), 23).setOrigin(0.5), { w: w - 14, h: 30 }));
      k.put(fitText(k.txt(x, y + 168, at.text, 22, at.color).setOrigin(0.5), { w: w - 14, h: 28 }));
    }, p => ask(p.id, p.crystals), p => ({ color: sel.sure === p.id ? C.honey : C.plum, on: true }));
    const p = COIN_PACKS.find(x => x.id === sel.sure);
    if (p) sure(k, rows, sel, tr`${p.name}: ${withCoin(coinPackAmount(s, p.id))} for ${fmt(p.crystals)} ◆?`, p.crystals, () => buyCoinPack(s, p.id), tr('Coins added!'));
    return;
  }
  const biome = game.biome, done = finishedTiers(s, biome), W = EGG_PACK.winter;
  const trio = (x: number, y: number, key: string) => { if (k.scene.textures.exists(key)) for (const d of [-25, 25, 0]) k.put(k.scene.add.image(x + d, y + (d ? -3 : 3), key).setOrigin(0.5, 114 / 128).setScale(d ? 0.46 : 0.56)); };
  if (fest(s) !== null) {
    const at = price(W.crystals);
    cards(k, rows, [W], 1, 112, (_, x, y, w) => {
      const l = x - w / 2; trio(l + 74, y + 90, winterEggKey(0));
      k.put(fitText(k.txt(l + 142, y + 26, tr`${W.eggs} Winter eggs`, 24).setOrigin(0, 0.5), { w: w - 300, h: 32 }));
      k.put(fitText(k.txt(l + 142, y + 74, oddsLine(winterOdds(s, biome, W.atLeast)), 16, CSS.shadow).setOrigin(0, 0.5), { w: w - 300, h: 56, wrap: true }));
      k.put(fitText(k.txt(l + w - 78, y + 56, at.text, 26, at.color).setOrigin(0.5), { w: 130, h: 36 }));
    }, () => ask('winter', W.crystals), () => ({ color: sel.sure === 'winter' ? C.honey : 0xd9606c, on: true }));
  }
  k.line(rows, tr`${EGG_PACK.eggs} eggs for ${biomeDef(biome).name}, each exactly the rarity shown (100%). Which Mochi is a surprise, mostly ones you do not have yet.`, 18, CSS.shadow);
  cards(k, rows, RARITIES.map((r, t) => ({ r, t, at: eggPackState(s, biome, t, done) })), 4, 132, ({ r, t, at }, x, y, w) => {
    const p = price(EGG_PACK.crystals[t]); trio(x, y + 66, eggKeyForTier(t));
    k.put(fitText(k.txt(x, y + 88, r.name, 17).setOrigin(0.5), { w: w - 10, h: 22 }));
    k.put(fitText(k.txt(x, y + 113, at === 'done' ? tr('All found ✓') : at === 'locked' ? tr`Hatchery Lv ${r.unlockHatcheryLevel}` : p.text, at === 'open' ? 20 : 16, at === 'open' ? p.color : CSS.shadow).setOrigin(0.5), { w: w - 10, h: 26 }));
  }, ({ r, t, at }) => at === 'locked' ? k.toast(tr`Upgrade your hatchery to level ${r.unlockHatcheryLevel} first.`) : at === 'done' ? k.toast(tr`You have every ${r.name} Mochi here!`) : ask(`tier${t}`, EGG_PACK.crystals[t]),
  ({ t, at }) => ({ color: sel.sure === `tier${t}` ? C.honey : rarityHex(t), on: at === 'open' }));
  if (sel.sure === 'winter' && fest(s) !== null) sure(k, rows, sel, tr`${W.eggs} Winter eggs for ${fmt(W.crystals)} ◆? They hatch only during the fest.`, W.crystals, () => buyWinterPack(s, biome), tr('Winter eggs are in your bag!'));
  const t = RARITIES.findIndex((_, i) => sel.sure === `tier${i}`);
  if (t >= 0) sure(k, rows, sel, tr`${EGG_PACK.eggs} ${RARITIES[t].name} eggs of ${biomeDef(biome).name} for ${fmt(EGG_PACK.crystals[t])} ◆?`, EGG_PACK.crystals[t], () => buyEggPack(s, biome, t), tr('Your eggs are in your bag!'));
}
