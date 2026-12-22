// Panels of the food cart update: the bag, hatchery journeys, hatching fruit and building the cart.
// They only show state and call the rules in kitchen.ts and journey.ts.
import { game } from '../game/service.ts';
import { sale, biomeLevel, isAway, residents, type Mochi } from '../game/economy.ts';
import { cartCost, cartStage, buildCart, stock } from '../game/kitchen.ts';
import { chestChance, feedOdds, feedEgg, journeyCoins, journeyCrystals, journeySec, journeysOpen, journeyStage, rareChance, resting, restLeft, sendJourney, travellers } from '../game/journey.ts';
import { CART, FRUIT, FRUIT_IDS, INGREDIENTS, JOURNEY, RECIPES } from '../data/kitchen.ts';
import { BIOMES, biomeDef } from '../data/biomes.ts';
import { packName } from '../data/cards.ts';
import { packPiles } from '../game/cards.ts';
import { allEggPiles } from './eggPiles.ts';
import { packPic } from './cardArt.ts';
import { eggHex } from '../world/views.ts';
import { RARITIES } from '../data/rarity.ts';
import { speciesFor } from '../data/roster.ts';
import { PITY } from '../data/economy.ts';
import { petFitScale, petOriginY, portraitKey } from '../core/pixelMochi.ts';
import { cards, drawEggs, rarityHex, type Kit, type Rows } from './goalPanels.ts';
import { coins as fmt, duration, timer, withCoin } from './format.ts';
import { fitText, setFitted } from './fit.ts';
import { iconKey } from './kitchenArt.ts';
import { C, CSS } from './theme.ts';

export type BagTab = 'ingredients' | 'food' | 'fruit' | 'eggs' | 'packs';
export type KitchenSel = { kind: 'items'; tab: BagTab; page?: number } | { kind: 'journey'; picked?: string[]; page?: number } | { kind: 'feed'; slot: number } | { kind: 'cart' };
const KINDS = new Set(['items', 'journey', 'feed', 'cart']);
export const isKitchen = (sel: { kind: string }): sel is KitchenSel => KINDS.has(sel.kind);

export function kitchenSig(sel: KitchenSel): string {
  const s = game.state, biome = game.biome;
  if (sel.kind === 'items') return [...INGREDIENTS, ...RECIPES].map(x => fmt(stock(s, x.id))).join() + FRUIT_IDS.map(k => s.fruit[k]).join() + `:${s.eggs.length}:${s.cards.packs.length}`;
  if (sel.kind === 'journey') return `${journeyStage(s, biome)}:${resting(s, biome).length}:${residents(s, biome).length}:${game.adPlaying}`;
  if (sel.kind === 'feed') { const x = s.biomes[biome].hatchery.slots[sel.slot]; return `${x?.id}:${x?.fed}:${!!x && x.readyAt <= s.clock.simNow}`; }
  return `${cartStage(s, biome)}:${biomeLevel(s, biome).level}:${s.ledger.wallet.coins >= sale(s, cartCost(biome))}`;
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
    const tab = (id: BagTab, label: string) => ({ label, fn: () => { sel.tab = id; sel.page = 0; k.redraw(); }, primary: sel.tab === id });
    k.buttons(rows, [tab('eggs', 'Eggs'), tab('packs', 'Packs'), tab('ingredients', 'Pantry'), tab('food', 'Food'), tab('fruit', 'Fruit')]);
    if (sel.tab === 'eggs') {
      const all = allEggPiles(s, biome, BIOMES.map(x => x.id)), per = 8, pages = Math.ceil(all.length / per), page = Math.min(sel.page ?? 0, Math.max(0, pages - 1)), here = all.slice(page * per, page * per + per), turn = (n: number) => { sel.page = n; k.redraw(); };
      const n = s.eggs.length; k.line(rows, n ? `You carry ${n === 1 ? '1 egg' : `${fmt(n)} eggs`}. Warm them in a free slot of the hatchery.` : 'No eggs right now. The Egg Merchant sells them, and games and adventures give them.', 20, CSS.shadow);
      if (!k.need('portraits', here.filter(x => x.art).map(x => x.art))) k.line(rows, 'Looking in your bag…', 24, CSS.shadow);
      else drawEggs(k, rows, here.map(x => x.biome === biome ? x : { ...x, sub: biomeDef(x.biome).name }), x => { if (x.biome === biome) k.go({ kind: 'hatchery' }); else k.toast(s.biomes[x.biome]?.unlocked ? `Travel to ${biomeDef(x.biome).name} to warm it` : `It waits for ${biomeDef(x.biome).name} to open`); });
      if (pages > 1) k.buttons(rows, [{ label: '‹ Prev', fn: () => turn(page - 1), enabled: page > 0, primary: false }, { label: `Page ${page + 1}/${pages}`, fn: () => {}, enabled: false, primary: false }, { label: 'Next ›', fn: () => turn(page + 1), enabled: page < pages - 1, primary: false }]);
      k.buttons(rows, [{ label: 'Go to the hatchery', fn: () => k.go({ kind: 'hatchery' }) }, { label: 'Egg Merchant', fn: () => k.go({ kind: 'eggs' }), primary: false }]);
    } else if (sel.tab === 'packs') {
      const all = packPiles(s, biome), per = 8, pages = Math.ceil(all.length / per), page = Math.min(sel.page ?? 0, Math.max(0, pages - 1)), turn = (n: number) => { sel.page = n; k.redraw(); }, n = s.cards.packs.length;
      k.line(rows, n ? `You carry ${n === 1 ? '1 pack' : `${fmt(n)} packs`} of Mochi Cards. Open them in the Mochi Cards book.` : 'No packs right now. Adventures, the mini games and Mochi Push give them, and the Mochi Mart sells them.', 20, CSS.shadow);
      if (!n) { /* nothing to show */ } else if (!k.cardArt()) k.line(rows, 'Looking in your bag…', 24, CSS.shadow);
      else cards(k, rows, all.slice(page * per, page * per + per), 4, 176, (q, cx, y, w) => {
        k.put(packPic(k.scene, q.kind, true).setPosition(cx, y + 62).setScale(0.8));
        k.put(fitText(k.txt(cx, y + 134, `${packName(q.kind)}${q.n > 1 ? ` ×${fmt(q.n)}` : ''}`, 17).setOrigin(0.5), { w: w - 12, h: 24 }));
        k.put(fitText(k.txt(cx, y + 157, biomeDef(q.biome).name, 15, CSS.shadow).setOrigin(0.5), { w: w - 12, h: 20 }));
      }, () => k.packs(), q => ({ color: eggHex(q.kind), on: true }));
      if (pages > 1) k.buttons(rows, [{ label: '‹ Prev', fn: () => turn(page - 1), enabled: page > 0, primary: false }, { label: `Page ${page + 1}/${pages}`, fn: () => {}, enabled: false, primary: false }, { label: 'Next ›', fn: () => turn(page + 1), enabled: page < pages - 1, primary: false }]);
      if (n) k.buttons(rows, [{ label: 'Open packs', fn: () => k.packs() }]);
    } else if (sel.tab === 'ingredients') {
      k.line(rows, 'Mochi that work at patches bring these in. Cook with them at the food cart.', 20, CSS.shadow);
      iconCards(k, rows, INGREDIENTS.filter(i => i.biome === biome || stock(s, i.id) > 0 && s.biomes[i.biome].unlocked).sort((a, z) => Number(z.biome === biome) - Number(a.biome === biome)).map(i => ({ id: i.id, name: i.name, sub: `×${fmt(stock(s, i.id))}`, on: stock(s, i.id) > 0 })), 5, () => {});
      if (cartStage(s, biome) !== 'none') k.buttons(rows, [{ label: 'Go to the food cart', fn: () => k.go({ kind: 'cart' }) }]);
    } else if (sel.tab === 'food') {
      const have = RECIPES.filter(r => stock(s, r.id) > 0);
      k.line(rows, have.length ? 'Sell these at the food cart, or use them in bigger recipes.' : 'No food yet. Cook something at the food cart!', 20, CSS.shadow);
      iconCards(k, rows, have.map(r => ({ id: r.id, name: r.name, sub: `×${fmt(stock(s, r.id))}`, on: true })), 5, () => k.go({ kind: 'cart' }));
      if (cartStage(s, biome) !== 'none') k.buttons(rows, [{ label: 'Go to the food cart', fn: () => k.go({ kind: 'cart' }) }]);
    } else {
      k.line(rows, 'Feed one to a warming egg: it hatches sooner and has a better chance of a rare Mochi. ' + (journeysOpen(s) ? 'Journeys bring them home.' : `Journeys bring them home: they open at ${JOURNEY.needMochi} Mochi.`), 20, CSS.shadow);
      iconCards(k, rows, FRUIT_IDS.map(id => ({ id: `fruit_${id}`, name: FRUIT[id].name, sub: `×${fmt(s.fruit[id])}`, on: s.fruit[id] > 0 })), 3, () => {});
      k.buttons(rows, [{ label: 'Go to the hatchery', fn: () => k.go({ kind: 'hatchery' }) }]);
    }
    return 'Your bag';
  }

  if (sel.kind === 'cart') {
    const stage = cartStage(s, biome), cost = sale(s, cartCost(biome));
    k.line(rows, 'Your Mochi cook here. Drag in ingredients, stir, bake, and sell what you make.');
    if (stage === 'locked') k.line(rows, `Opens at biome level ${CART.level} (now ${biomeLevel(s, biome).level}).`, 24, CSS.shadow);
    else if (stage === 'open') k.buttons(rows, [{ label: `Build · ${withCoin(cost)} · ${duration(CART.buildSec)}`, fn: () => k.act(buildCart(s, biome), 'The food cart is on its way!'), enabled: s.ledger.wallet.coins >= cost, short: true }]);
    else if (stage === 'building') k.line(rows, () => `Building… ${duration(Math.max(0, (s.kitchen.carts[biome] ?? 0) - now()))} left`, 26, CSS.mochi, live);
    else if (stage === 'ready') k.buttons(rows, [{ label: 'Cook', fn: () => k.go({ kind: 'cart' }) }]);
    else k.line(rows, `${biomeDef(biome).name} has no food cart yet.`, 24, CSS.shadow);
    return 'Mochi Food Cart';
  }

  if (sel.kind === 'feed') {
    const inc = b.hatchery.slots[sel.slot], back = { label: 'Back', fn: () => k.go({ kind: 'hatchery' }), primary: false };
    if (!inc || inc.readyAt <= now()) { k.line(rows, 'This egg is ready to hatch!'); k.buttons(rows, [back]); return 'Feed the egg'; }
    const odds = feedOdds(s, biome, inc), pct = (x: number) => `${(x * 100).toFixed(x < 0.1 ? 1 : 0)}%`;
    k.line(rows, () => `Egg in slot ${sel.slot + 1} · ${duration(Math.max(0, inc.readyAt - now()))} left`, 24, CSS.mochi, live);
    if (inc.fed) { k.line(rows, `It enjoyed its ${FRUIT[inc.fed].name}. Each egg eats only once.`, 22, CSS.shadow); k.buttons(rows, [back]); return 'Feed the egg'; }
    k.line(rows, inc.prize ? 'You know who is inside this one, so fruit only makes it hatch sooner. Each egg eats only once.'
      : `Chance of ${RARITIES[PITY.rareTier].name} or better without fruit: ${pct(rareChance(odds, null))}. Each egg eats only once.`, 20, CSS.shadow);
    iconCards(k, rows, FRUIT_IDS.map(id => ({ id: `fruit_${id}`, name: `${FRUIT[id].name} ×${fmt(s.fruit[id])}`, sub: `${Math.round(FRUIT[id].cut * 100)}% faster${inc.prize ? '' : ` · ${pct(rareChance(odds, id))}`}`, on: s.fruit[id] > 0 })), 3, c => {
      const id = FRUIT_IDS.find(f => `fruit_${f}` === c.id)!;
      if (k.act(feedEgg(s, biome, sel.slot, id), `Yum! The egg loved its ${FRUIT[id].name}`)) { k.chime('mh_k_plop'); k.go({ kind: 'hatchery' }); }
    });
    k.buttons(rows, [back]);
    return 'Feed the egg';
  }

  // journey
  const stage = journeyStage(s, biome), trip = s.journeys[biome]?.trip;
  const tiles = (team: Mochi[], o: { picked?: Set<string>; tap?: (m: Mochi) => void } = {}) => {
    const list = team.map(m => ({ m, art: speciesFor(biome, m.tier, m.index).art, rest: restLeft(s, m) }));
    if (!k.need('portraits', list.map(x => x.art))) { k.line(rows, 'Packing backpacks…', 22, CSS.shadow); return; }
    const going = (m: Mochi) => !o.picked || o.picked.has(m.uid);
    cards(k, rows, list, 5, o.picked ? 142 : 112, ({ m, art, rest }, x, y, w) => {
      k.put(k.scene.add.sprite(x, y + 82, portraitKey(art)).setOrigin(0.5, petOriginY(art)).setScale(petFitScale(art, 66, 0.8)).setAlpha(rest ? 0.45 : 1));
      if (going(m)) k.put(k.scene.add.image(x + w / 2 - 20, y + 64, iconKey('backpack')).setScale(0.5));
      k.put(fitText(k.txt(x, y + 97, m.name, 16).setOrigin(0.5), { w: w - 10, h: 22 }));
      if (!o.picked) return;
      const box = { w: w - 10, h: 24 }, say = () => { const r = restLeft(game.state, m); return r ? timer(r) : going(m) ? 'Going' : 'Ready'; };
      const t = fitText(k.txt(x, y + 124, say(), 18, rest ? CSS.short : CSS.mochi).setOrigin(0.5), box);
      k.put(t); live.push(() => setFitted(t, say(), box));
    }, ({ m }) => o.tap?.(m), ({ m, rest }) => ({ color: o.picked && going(m) ? C.plumDeep : rest ? C.plum : rarityHex(m.tier), on: !rest }));
  };
  const faces = (uids: string[]) => tiles(uids.map(u => s.mochi[u]).filter(Boolean));
  if (stage === 'back' && trip) {
    k.line(rows, 'Your Mochi are home, and their backpacks are full!');
    faces(trip.uids);
    k.buttons(rows, [{ label: 'Welcome them home', fn: () => k.welcome() }]);
    return 'Journey';
  }
  if (stage === 'away' && trip) {
    k.line(rows, () => `Home again in ${duration(Math.max(0, trip.endsAt - now()))}`, 26, CSS.mochi, live);
    faces(trip.uids);
    if (import.meta.env.DEV) k.buttons(rows, [{ label: 'Watch an ad: finish the journey now', fn: () => k.ad('home'), enabled: !game.adPlaying, primary: false }]);
    return 'Journey';
  }
  const all = residents(s, biome).filter(m => !isAway(s, m.uid));
  if (!journeysOpen(s)) { k.line(rows, `Journeys open at ${JOURNEY.needMochi} Mochi. You have ${Object.keys(s.mochi).length}.`); return 'Journey'; }
  if (!all.length) { k.line(rows, 'Hatch a Mochi first, then it can go exploring.'); return 'Journey'; }
  const ready = travellers(s, biome, all.length), tired = resting(s, biome).sort((a, b2) => restLeft(s, a) - restLeft(s, b2)), most = Math.min(JOURNEY.maxMochi, ready.length);
  const can = new Set(ready.map(m => m.uid));
  sel.picked = (sel.picked ?? ready.slice(0, Math.max(1, Math.min(most, ready.filter(m => !m.home).length))).map(m => m.uid)).filter(u => can.has(u));
  const picked = new Set(sel.picked), n = picked.size, team = ready.filter(m => picked.has(m.uid)), list = [...ready, ...tired], per = 10, pages = Math.ceil(list.length / per), page = sel.page = Math.min(sel.page ?? 0, pages - 1);
  const pick = (uids: string[]) => { sel.picked = uids; k.redraw(); };
  k.line(rows, `Tap up to ${JOURNEY.maxMochi} rested Mochi and send them exploring for ${duration(journeySec(b.hatchery.level))}. Afterwards they rest for ${duration(JOURNEY.restSec)}.`, 20, CSS.shadow);
  tiles(list.slice(page * per, page * per + per), { picked, tap: m => {
    if (restLeft(s, m)) k.toast(`${m.name} can go on a journey again in ${timer(restLeft(s, m))}`);
    else if (picked.has(m.uid)) pick(sel.picked!.filter(u => u !== m.uid));
    else if (n >= JOURNEY.maxMochi) k.toast(`Only ${JOURNEY.maxMochi} Mochi fit in one team`);
    else pick([...sel.picked!, m.uid]);
  } });
  const turn = (p: number) => { sel.page = p; k.redraw(); };
  k.buttons(rows, [{ label: '‹', fn: () => turn(page - 1), enabled: page > 0, primary: false }, { label: `Pick ${most || 10}`, fn: () => pick(ready.slice(0, most).map(m => m.uid)), enabled: most > 0 && n < most, primary: false },
    { label: 'Clear', fn: () => pick([]), enabled: n > 0, primary: false }, { label: '›', fn: () => turn(page + 1), enabled: page < pages - 1, primary: false }]);
  if (tired.length && import.meta.env.DEV) k.buttons(rows, [{ label: `Watch an ad: ${tired.length} resting Mochi ready now`, fn: () => k.ad('rest'), enabled: !game.adPlaying, primary: false }]);
  if (!most) { k.line(rows, () => `Everyone is resting. The first one is ready in ${timer(restLeft(game.state, tired[0]))}.`, 22, CSS.mochi, live); return 'Journey'; }
  if (!n) { k.line(rows, 'Pick at least one Mochi to see what they could bring home.', 22, CSS.shadow); return 'Journey'; }
  const c = journeyCrystals(n);
  k.line(rows, `They bring back ${withCoin(journeyCoins(s, biome, n))}, ${c} ◆ and hatching fruit.`, 24, CSS.mochi);
  k.line(rows, `${Math.round(chestChance(n) * 100)}% chance to find a treasure chest with even more!`, 22, '#8a5a14');
  const busy = team.filter(m => m.home).length;
  if (busy) k.line(rows, `${busy} of them ${busy === 1 ? 'has a job' : 'have jobs'} and will not earn while away.`, 20, CSS.shadow);
  k.buttons(rows, [{ label: `Send ${n} Mochi on a journey`, fn: () => { if (k.act(sendJourney(s, biome, team.map(m => m.uid)), 'Off they go!')) k.chime('mh_sfx_pet_affection'); } }]);
  return 'Journey';
}
