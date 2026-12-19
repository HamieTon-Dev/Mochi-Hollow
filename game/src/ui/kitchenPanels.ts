// Panels of the food cart update: the bag, hatchery journeys, hatching fruit and building the cart.
// They only show state and call the rules in kitchen.ts and journey.ts.
import { game } from '../game/service.ts';
import { biomeLevel, isAway, residents } from '../game/economy.ts';
import { cartCost, cartStage, buildCart, stock } from '../game/kitchen.ts';
import { chestChance, feedEgg, journeyCoins, journeyCrystals, journeySec, journeyStage, rareChance, resetsLeft, sendJourney, travellers } from '../game/journey.ts';
import { CART, FRUIT, FRUIT_IDS, INGREDIENTS, JOURNEY, RECIPES } from '../data/kitchen.ts';
import { biomeDef } from '../data/biomes.ts';
import { RARITIES } from '../data/rarity.ts';
import { speciesFor } from '../data/roster.ts';
import { PITY } from '../data/economy.ts';
import { petFitScale, petOriginY, portraitKey } from '../core/pixelMochi.ts';
import { cards, rarityHex, type Kit, type Rows } from './goalPanels.ts';
import { coins as fmt, duration, withCoin } from './format.ts';
import { fitText } from './fit.ts';
import { iconKey } from './kitchenArt.ts';
import { C, CSS } from './theme.ts';

export type BagTab = 'ingredients' | 'food' | 'fruit';
export type KitchenSel = { kind: 'items'; tab: BagTab } | { kind: 'journey'; n?: number } | { kind: 'feed'; slot: number } | { kind: 'cart' };
const KINDS = new Set(['items', 'journey', 'feed', 'cart']);
export const isKitchen = (sel: { kind: string }): sel is KitchenSel => KINDS.has(sel.kind);

export function kitchenSig(sel: KitchenSel): string {
  const s = game.state, biome = game.biome;
  if (sel.kind === 'items') return [...INGREDIENTS, ...RECIPES].map(x => fmt(stock(s, x.id))).join() + FRUIT_IDS.map(k => s.fruit[k]).join();
  if (sel.kind === 'journey') return `${journeyStage(s, biome)}:${resetsLeft(s, biome)}:${residents(s, biome).length}:${game.adPlaying}`;
  if (sel.kind === 'feed') { const x = s.biomes[biome].hatchery.slots[sel.slot]; return `${x?.id}:${x?.fed}:${!!x && x.readyAt <= s.clock.simNow}`; }
  return `${cartStage(s, biome)}:${biomeLevel(s, biome).level}:${s.ledger.wallet.coins >= cartCost(biome)}`;
}

type Card = { id: string; name: string; sub: string; on: boolean };
function iconCards(k: Kit, rows: Rows, list: Card[], cols: number, tap: (c: Card) => void): void {
  cards(k, rows, list, cols, 150, (c, x, y, w) => {
    k.put(k.scene.add.image(x, y + 50, iconKey(c.id)).setScale(1.2).setAlpha(c.on ? 1 : 0.4));
    k.put(fitText(k.txt(x, y + 102, c.name, 17).setOrigin(0.5), { w: w - 12, h: 24 }));
    k.put(fitText(k.txt(x, y + 128, c.sub, 18, CSS.mochi).setOrigin(0.5), { w: w - 12, h: 24 }));
  }, tap, c => ({ color: c.on ? C.honey : C.plum, on: c.on }));
}

export function drawKitchen(k: Kit, sel: KitchenSel, rows: Rows, live: (() => void)[]): string {
  const s = game.state, biome = game.biome, now = () => game.state.clock.simNow, b = s.biomes[biome];

  if (sel.kind === 'items') {
    const tab = (id: BagTab, label: string) => ({ label, fn: () => { sel.tab = id; k.redraw(); }, primary: sel.tab === id });
    k.buttons(rows, [tab('ingredients', 'Ingredients'), tab('food', 'Food'), tab('fruit', 'Hatching fruit')]);
    if (sel.tab === 'ingredients') {
      k.line(rows, 'Mochi that work at patches bring these in. Cook with them at the food cart.', 20, CSS.shadow);
      iconCards(k, rows, INGREDIENTS.filter(i => s.biomes[i.biome].unlocked).map(i => ({ id: i.id, name: i.name, sub: `×${fmt(stock(s, i.id))}`, on: stock(s, i.id) > 0 })), 5, () => {});
      if (cartStage(s, biome) !== 'none') k.buttons(rows, [{ label: 'Go to the food cart', fn: () => k.go({ kind: 'cart' }) }]);
    } else if (sel.tab === 'food') {
      const have = RECIPES.filter(r => stock(s, r.id) > 0);
      k.line(rows, have.length ? 'Sell these at the food cart, or use them in bigger recipes.' : 'No food yet. Cook something at the food cart!', 20, CSS.shadow);
      iconCards(k, rows, have.map(r => ({ id: r.id, name: r.name, sub: `×${fmt(stock(s, r.id))}`, on: true })), 5, () => k.go({ kind: 'cart' }));
      if (cartStage(s, biome) !== 'none') k.buttons(rows, [{ label: 'Go to the food cart', fn: () => k.go({ kind: 'cart' }) }]);
    } else {
      k.line(rows, 'Feed one to a warming egg: it hatches sooner and has a better chance of a rare Mochi. Journeys bring them home.', 20, CSS.shadow);
      iconCards(k, rows, FRUIT_IDS.map(id => ({ id: `fruit_${id}`, name: FRUIT[id].name, sub: `×${fmt(s.fruit[id])}`, on: s.fruit[id] > 0 })), 3, () => {});
      k.buttons(rows, [{ label: 'Go to the hatchery', fn: () => k.go({ kind: 'hatchery' }) }]);
    }
    return 'Your bag';
  }

  if (sel.kind === 'cart') {
    const stage = cartStage(s, biome), cost = cartCost(biome);
    k.line(rows, 'Your Mochi cook here. Drag in ingredients, stir, bake, and sell what you make.');
    if (stage === 'locked') k.line(rows, `Opens at biome level ${CART.level} (now ${biomeLevel(s, biome).level}).`, 24, CSS.shadow);
    else if (stage === 'open') k.buttons(rows, [{ label: `Build · ${withCoin(cost)} · ${duration(CART.buildSec)}`, fn: () => k.act(buildCart(s, biome), 'The food cart is on its way!'), enabled: s.ledger.wallet.coins >= cost }]);
    else if (stage === 'building') k.line(rows, () => `Building… ${duration(Math.max(0, (s.kitchen.carts[biome] ?? 0) - now()))} left`, 26, CSS.mochi, live);
    else if (stage === 'ready') k.buttons(rows, [{ label: 'Cook', fn: () => k.go({ kind: 'cart' }) }]);
    else k.line(rows, `${biomeDef(biome).name} has no food cart yet.`, 24, CSS.shadow);
    return 'Mochi Food Cart';
  }

  if (sel.kind === 'feed') {
    const inc = b.hatchery.slots[sel.slot], back = { label: 'Back', fn: () => k.go({ kind: 'hatchery' }), primary: false };
    if (!inc || inc.readyAt <= now()) { k.line(rows, 'This egg is ready to hatch!'); k.buttons(rows, [back]); return 'Feed the egg'; }
    const lv = b.hatchery.level, pct = (x: number) => `${(x * 100).toFixed(x < 0.1 ? 1 : 0)}%`;
    k.line(rows, () => `Egg in slot ${sel.slot + 1} · ${duration(Math.max(0, inc.readyAt - now()))} left`, 24, CSS.mochi, live);
    if (inc.fed) { k.line(rows, `It enjoyed its ${FRUIT[inc.fed].name}. Each egg eats only once.`, 22, CSS.shadow); k.buttons(rows, [back]); return 'Feed the egg'; }
    k.line(rows, inc.prize ? 'You know who is inside this one, so fruit only makes it hatch sooner. Each egg eats only once.'
      : `Chance of ${RARITIES[PITY.rareTier].name} or better without fruit: ${pct(rareChance(lv, null))}. Each egg eats only once.`, 20, CSS.shadow);
    iconCards(k, rows, FRUIT_IDS.map(id => ({ id: `fruit_${id}`, name: `${FRUIT[id].name} ×${fmt(s.fruit[id])}`, sub: `${Math.round(FRUIT[id].cut * 100)}% faster${inc.prize ? '' : ` · ${pct(rareChance(lv, id))}`}`, on: s.fruit[id] > 0 })), 3, c => {
      const id = FRUIT_IDS.find(f => `fruit_${f}` === c.id)!;
      if (k.act(feedEgg(s, biome, sel.slot, id), `Yum! The egg loved its ${FRUIT[id].name}`)) { k.chime('mh_k_plop'); k.go({ kind: 'hatchery' }); }
    });
    k.buttons(rows, [back]);
    return 'Feed the egg';
  }

  // journey
  const stage = journeyStage(s, biome), trip = s.journeys[biome]?.trip;
  const faces = (uids: string[]) => {
    const team = uids.map(u => s.mochi[u]).filter(Boolean).map(m => ({ m, art: speciesFor(biome, m.tier, m.index).art }));
    if (!k.need('portraits', team.map(x => x.art))) { k.line(rows, 'Packing backpacks…', 22, CSS.shadow); return; }
    cards(k, rows, team, 5, 112, ({ m, art }, x, y, w) => {
      k.put(k.scene.add.sprite(x, y + 82, portraitKey(art)).setOrigin(0.5, petOriginY(art)).setScale(petFitScale(art, 66, 0.8)));
      k.put(k.scene.add.image(x + w / 2 - 20, y + 64, iconKey('backpack')).setScale(0.5));
      k.put(fitText(k.txt(x, y + 97, m.name, 16).setOrigin(0.5), { w: w - 10, h: 22 }));
    }, () => {}, ({ m }) => ({ color: rarityHex(m.tier), on: true }));
  };
  if (stage === 'back' && trip) {
    k.line(rows, 'Your Mochi are home, and their backpacks are full!');
    faces(trip.uids);
    k.buttons(rows, [{ label: 'Welcome them home', fn: () => k.welcome() }]);
    return 'Journey';
  }
  if (stage === 'away' && trip) {
    k.line(rows, () => `Home again in ${duration(Math.max(0, trip.endsAt - now()))}`, 26, CSS.mochi, live);
    faces(trip.uids);
    if (import.meta.env.DEV) {
      const left = resetsLeft(s, biome);
      k.buttons(rows, [{ label: left ? `Watch an ad: home right now · ${left} left today` : 'No more ad trips today', fn: () => k.ad(), enabled: left > 0 && !game.adPlaying }]);
    }
    return 'Journey';
  }
  const free = residents(s, biome).filter(m => !isAway(s, m.uid)), most = Math.min(JOURNEY.maxMochi, free.length);
  if (!most) { k.line(rows, 'Hatch a Mochi first, then it can go exploring.'); return 'Journey'; }
  const n = sel.n = Math.min(most, Math.max(1, sel.n ?? free.filter(m => !m.home).length)), team = travellers(s, biome, n);
  const set = (x: number) => { sel.n = x; k.redraw(); };
  k.line(rows, `Send up to ${JOURNEY.maxMochi} Mochi exploring for ${duration(journeySec(b.hatchery.level))}. A better hatchery makes it shorter.`, 20, CSS.shadow);
  k.buttons(rows, [{ label: '−', fn: () => set(n - 1), enabled: n > 1, primary: false }, { label: `${n} Mochi`, fn: () => {}, enabled: false, primary: false }, { label: '+', fn: () => set(n + 1), enabled: n < most, primary: false }, { label: 'Most', fn: () => set(most), enabled: n < most, primary: false }]);
  faces(team.map(m => m.uid));
  const c = journeyCrystals(n);
  k.line(rows, `They bring back ${withCoin(journeyCoins(s, biome, n))}, ${c} ◆ and hatching fruit.`, 24, CSS.mochi);
  k.line(rows, `${Math.round(chestChance(n) * 100)}% chance to find a treasure chest with even more!`, 22, '#8a5a14');
  const busy = team.filter(m => m.home).length;
  if (busy) k.line(rows, `${busy} of them ${busy === 1 ? 'has a job' : 'have jobs'} and will not earn while away.`, 20, CSS.shadow);
  k.buttons(rows, [{ label: `Send ${n} Mochi on a journey`, fn: () => { if (k.act(sendJourney(s, biome, team.map(m => m.uid)), 'Off they go!')) k.chime('mh_sfx_pet_affection'); } }]);
  return 'Journey';
}
