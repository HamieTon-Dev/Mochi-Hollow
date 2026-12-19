// The shop's real-money part. Prices and payment belong to the app store; this only lists what it offers.
import { game } from '../game/service.ts';
import { PRODUCTS, type Product } from '../data/products.ts';
import { PACK_DECOR } from '../data/goals.ts';
import { fest } from '../game/economy.ts';
import { owns } from '../game/purchases.ts';
import type { Outcome } from '../core/purchases.ts';
import { num as fmt } from './format.ts';
import { fitText, markFrame } from './fit.ts';
import { C, CSS, makeButton } from './theme.ts';
import type { Kit, Rows } from './goalPanels.ts';

const SAYS: Partial<Record<Outcome, string>> = { pending: 'Payment is on its way. Your items arrive when it goes through.', cancelled: 'Nothing was bought.', failed: 'That did not work. You were not given anything; please try again.', owned: 'You already own this.' };
const onSale = (p: Product) => !p.hidden && !!game.shop?.offers.has(p.id);
/** In the fest a half-price twin takes the place of its pack, if the store sells it. */
const offered = () => PRODUCTS.filter(p => !p.season && onSale(p)).map(p => (fest(game.state) !== null && PRODUCTS.find(x => x.was === p.id && onSale(x))) || p);
/** True only when half-price Crystals can really be bought now. */
export const crystalSale = (): boolean => offered().some(p => p.season);
export const shopSig = (): string => `${offered().map(p => p.id + owns(game.state, p.id))}:${game.shop?.busy}`;
const inside = (p: Product) => [p.crystals && p.kind === 'once' ? `${fmt(p.crystals)} ◆` : '', ...p.decor.map(d => PACK_DECOR.find(x => x.id === d)!.name)].filter(Boolean).join(' + ') || p.note;

export function drawShop(k: Kit, rows: Rows): void {
  const list = offered(), shop = game.shop;
  if (!shop || !list.length) { k.line(rows, 'Nothing is for sale here right now.', 24, CSS.shadow); return; }
  const left = -k.width / 2 + 36, w = k.width - 72;
  for (const p of list) rows.push({ h: 86, draw: y => {
    const mine = p.kind === 'once' && owns(game.state, p.id), g = k.scene.add.graphics();
    g.fillStyle(0xfffbef, 1).fillRoundedRect(left, y, w, 76, 18).lineStyle(3, p.kind === 'once' ? C.honey : C.plum, p.kind === 'once' ? 1 : 0.35).strokeRoundedRect(left, y, w, 76, 18);
    markFrame(g, left, y, w, 76, 2); k.put(g);
    k.put(fitText(k.txt(left + 20, y + 25, p.name, 24).setOrigin(0, 0.5), { w: w - 220, h: 34 }));
    k.put(fitText(k.txt(left + 20, y + 55, p.was ? `Half price for the Winter Mochi Fest, before ${shop.offers.get(p.was)?.price ?? ''}` : p.kind === 'once' ? inside(p) : p.note, 18, p.was ? '#a8434f' : CSS.shadow).setOrigin(0, 0.5), { w: w - 220, h: 26 }));
    const b = makeButton(k.scene, left + w - 96, y + 36, 168, 56, mine ? 'Yours' : shop.offers.get(p.id)!.price, () => {
      k.tap(); const go = shop.buy(p.id); k.redraw();
      void go.then(r => { if (!k.scene.sys.isActive()) return; const say = SAYS[r]; if (say) k.toast(say, r === 'pending' ? '#8a5a14' : '#a8434f'); game.emit('shop'); });
    }, true, 24);
    b.setEnabled(!mine && !shop.busy); k.put(b);
  } });
  k.line(rows, 'Bought Crystals finish timers. They cannot pay for Lucky Machine spins.', 18, CSS.shadow);
  k.buttons(rows, [{ label: 'Restore purchases', fn: () => void shop.restore().then(n => { if (k.scene.sys.isActive() && !n) k.toast(n === null ? 'The store cannot be reached right now.' : 'Everything you bought is already here.'); }), primary: false }]);
}
