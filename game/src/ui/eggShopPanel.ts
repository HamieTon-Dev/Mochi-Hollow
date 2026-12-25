// The Mochi Egg Merchant's panel: ten eggs, a price or a countdown under each. The rules are in game/eggShop.ts.
import { tr } from '../core/i18n.ts';
import { game } from '../game/service.ts';
import { bagFor, fest, finishedTiers, noEggsWhy } from '../game/economy.ts';
import { buyEgg, eggName, forSale, offers, rotateLeft, soldOut } from '../game/eggShop.ts';
import { WINTER } from '../data/winter.ts';
import { RARITIES } from '../data/rarity.ts';
import { eggHex, eggKeyForTier, eggPic } from '../world/views.ts';
import { coins as fmt, timer, withCoin } from './format.ts';
import { fitText, setFitted } from './fit.ts';
import { cards, type Kit, type Rows } from './goalPanels.ts';
import { C, CSS } from './theme.ts';

export function eggShopSig(): string {
  const s = game.state, coins = s.ledger.wallet.coins;
  return `${fest(s)}${[...finishedTiers(s, game.biome)]}:${bagFor(s, game.biome).length}:${offers(s, game.biome).map(o => `${o.tier}${o.price}${o.wait > 0}${coins >= o.price}`).join()}`;
}
export function drawEggShop(k: Kit, rows: Rows, live: (() => void)[]): string {
  const s = game.state, biome = game.biome, waiting = bagFor(s, biome).length;
  const some = forSale(s, biome), gone = soldOut(s, biome), done = [...finishedTiers(s, biome)];
  k.line(rows, some ? tr('Pick an egg to buy it. Then warm it up at the hatchery.') : gone ? tr('Sold out! You found every Mochi here, so the merchant went home.') : noEggsWhy(s, biome));
  if (done.length && some) k.line(rows, done.length > 1 ? tr`Finished here: ${done.map(t => RARITIES[t].name).join(', ')}. No more eggs of these rarities.` : tr`Finished here: ${RARITIES[done[0]].name}. No more eggs of this rarity.`, 19, CSS.mochi);
  if (some) {
    cards(k, rows, offers(s, biome), 5, 162, (o, x, y, w) => {
      const sold = o.wait > 0, rich = s.ledger.wallet.coins >= o.price;
      k.put(eggPic(k.scene, x, y + 98, eggKeyForTier(o.tier)).setScale(0.8).setAlpha(sold ? 0.2 : rich ? 1 : 0.6));
      k.put(fitText(k.txt(x, y + 115, sold ? tr('Next egg in') : eggName(o.tier), 17).setOrigin(0.5), { w: w - 12, h: 22 }));
      const box = { w: w - 12, h: 28 }, t = fitText(k.txt(x, y + 140, sold ? '0:00' : withCoin(o.price), 21, sold ? CSS.shadow : rich ? CSS.mochi : CSS.short).setOrigin(0.5), box);
      if (sold) { const left = () => setFitted(t, timer(Math.max(0, (s.shop[biome]?.[o.spot]?.readyAt ?? 0) - s.clock.simNow)), box); left(); live.push(left); }
      k.put(t);
    }, o => {
      if (o.wait > 0) { k.toast(tr('A fresh egg is on its way!')); return; }
      if (k.act(buyEgg(s, biome, o.spot, o.tier), tr`${eggName(o.tier)} is in your bag!`)) k.chime('mh_k_coin');
    }, o => ({ color: o.wait > 0 ? C.plum : s.ledger.wallet.coins < o.price ? 0xc4122f : eggHex(o.tier), on: o.wait <= 0 }));
    k.line(rows, tr('Sometimes the vendor sells eggs of higher rarity, or an Angel, Fairy or Elemental egg.'), 19, CSS.shadow);
    k.line(rows, () => tr`All eggs are swapped for fresh ones in ${timer(rotateLeft(s))}`, 19, CSS.shadow, live);
  }
  if (fest(s) !== null) k.buttons(rows, [{ label: tr`${WINTER.name}: ${WINTER.coinsOff * 100}% off · Winter eggs`, fn: () => k.go({ kind: 'fest' }) }]);
  k.buttons(rows, [{ label: waiting ? (waiting === 1 ? tr('Go to the hatchery · 1 egg in your bag') : tr`Go to the hatchery · ${fmt(waiting)} eggs in your bag`) : tr('Go to the hatchery'), fn: () => k.go({ kind: 'hatchery' }) }]);
  return tr('Mochi Egg Merchant');
}
