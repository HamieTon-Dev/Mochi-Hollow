// The Mochi Egg Merchant's panel: ten eggs, a price or a countdown under each. The rules are in game/eggShop.ts.
import { game } from '../game/service.ts';
import { bagFor, eggsLeft, fest, finishedTiers, noEggsWhy } from '../game/economy.ts';
import { buyEgg, offers, rotateLeft } from '../game/eggShop.ts';
import { EGG_SHOP } from '../data/eggShop.ts';
import { WINTER } from '../data/winter.ts';
import { RARITIES } from '../data/rarity.ts';
import { eggKeyForTier } from '../world/views.ts';
import { coins as fmt, timer, withCoin } from './format.ts';
import { fitText, setFitted } from './fit.ts';
import { cards, rarityHex, type Kit, type Rows } from './goalPanels.ts';
import { C, CSS } from './theme.ts';

export function eggShopSig(): string {
  const s = game.state, coins = s.ledger.wallet.coins;
  return `${fest(s)}${[...finishedTiers(s, game.biome)]}:${bagFor(s, game.biome).length}:${offers(s, game.biome).map(o => `${o.kind}${o.price}${o.wait > 0}${coins >= o.price}`).join()}`;
}
export function drawEggShop(k: Kit, rows: Rows, live: (() => void)[]): string {
  const s = game.state, biome = game.biome, K = EGG_SHOP.kinds, waiting = bagFor(s, biome).length;
  const some = eggsLeft(s, biome), done = [...finishedTiers(s, biome)];
  k.line(rows, some ? 'Pick an egg to buy it. Then warm it up at the hatchery.' : noEggsWhy(s, biome));
  if (done.length && some) k.line(rows, `Finished here: ${done.map(t => RARITIES[t].name).join(', ')}. No more eggs of ${done.length > 1 ? 'these rarities' : 'this rarity'}.`, 19, CSS.mochi);
  cards(k, rows, offers(s, biome), 5, 162, (o, x, y, w) => {
    const sold = o.wait > 0 || !some, rich = s.ledger.wallet.coins >= o.price;
    k.put(k.scene.add.image(x, y + 98, eggKeyForTier(K[o.kind].atLeast)).setOrigin(0.5, 114 / 128).setScale(0.8).setAlpha(sold ? 0.2 : rich ? 1 : 0.6));
    k.put(fitText(k.txt(x, y + 115, !some ? 'All found' : sold ? 'Next egg in' : K[o.kind].name, 17).setOrigin(0.5), { w: w - 12, h: 22 }));
    const box = { w: w - 12, h: 28 }, t = fitText(k.txt(x, y + 140, !some ? '✓' : sold ? '0:00' : withCoin(o.price), 21, sold ? CSS.shadow : rich ? CSS.mochi : CSS.short).setOrigin(0.5), box);
    if (sold && some) { const left = () => setFitted(t, timer(Math.max(0, (s.shop[biome]?.[o.spot]?.readyAt ?? 0) - s.clock.simNow)), box); left(); live.push(left); }
    k.put(t);
  }, o => {
    if (o.wait > 0) { k.toast('A fresh egg is on its way!'); return; }
    if (k.act(buyEgg(s, biome, o.spot, o.kind), `${K[o.kind].name} is in your bag!`)) k.chime('mh_k_coin');
  }, o => ({ color: o.wait > 0 ? C.plum : s.ledger.wallet.coins < o.price ? 0xc4122f : o.kind === 'plain' ? C.honey : rarityHex(K[o.kind].atLeast), on: o.wait <= 0 && some }));
  k.line(rows, `${K.rare.name}: always ${RARITIES[K.rare.atLeast].name} or better. ${K.legendary.name}: always ${RARITIES[K.legendary.atLeast].name} or better.`, 19, CSS.shadow);
  k.line(rows, () => `All eggs are swapped for fresh ones in ${timer(rotateLeft(s))}`, 19, CSS.shadow, live);
  if (fest(s) !== null) k.buttons(rows, [{ label: `${WINTER.name}: ${WINTER.coinsOff * 100}% off · Winter eggs`, fn: () => k.go({ kind: 'fest' }) }]);
  k.buttons(rows, [{ label: waiting ? `Go to the hatchery · ${fmt(waiting)} egg${waiting === 1 ? '' : 's'} in your bag` : 'Go to the hatchery', fn: () => k.go({ kind: 'hatchery' }) }]);
  return 'Mochi Egg Merchant';
}
