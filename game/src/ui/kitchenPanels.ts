// Panels of the food cart update: the bag, hatchery journeys, hatching fruit and building the cart.
// They only show state and call the rules in kitchen.ts and journey.ts.
import { tr } from '../core/i18n.ts';
import { isStar } from '../data/roster.ts';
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
import { C, card, CSS, paper } from './theme.ts';
import { mix } from './jelly.ts';

export type KitchenSel = { kind: 'items' } | { kind: 'journey'; picked?: string[]; page?: number } | { kind: 'feed'; slot: number } | { kind: 'cart' };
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
    // One list, a heading for every kind of thing (owner, 2026-12-22): it scrolls when it is longer than the screen (HudScene.renderSheet).
    const head = (title: string, n: number, hint: string) => {
      rows.push({ h: 58, draw: y => {
        const g = k.scene.add.graphics(), x = -k.width / 2 + 28, w = k.width - 56; card(g, x, y + 8, w, 44, 14, mix(paper(), C.honey, 0.5)); k.put(g);   // honey jelly, as pale as the band was
        k.put(fitText(k.txt(x + 18, y + 30, title, 24).setOrigin(0, 0.5), { w: w - 200, h: 34 })); k.put(fitText(k.txt(x + w - 18, y + 30, n ? `×${fmt(n)}` : tr('none'), 20, CSS.shadow).setOrigin(1, 0.5), { w: 150, h: 30 }));
      } });
      k.line(rows, hint, 18, CSS.shadow);
    };
    const eggs = allEggPiles(s, biome, BIOMES.map(x => x.id)), packs = packPiles(s, biome), loading = () => k.line(rows, tr('Looking in your bag…'), 22, CSS.shadow);
    head(tr('Eggs'), s.eggs.length, eggs.length ? tr('Tap an egg to go to the hatchery and warm it.') : tr('The Egg Merchant sells eggs, and games and adventures give them.'));
    if (!eggs.length) { /* the heading says none */ } else if (!k.need('portraits', eggs.filter(x => x.art).map(x => x.art))) loading();
    else drawEggs(k, rows, eggs.map(x => x.biome === biome ? x : { ...x, sub: biomeDef(x.biome).name }), x => { if (x.biome === biome) k.go({ kind: 'hatchery' }); else k.toast(s.biomes[x.biome]?.unlocked ? tr`Travel to ${biomeDef(x.biome).name} to warm it` : tr`It waits for ${biomeDef(x.biome).name} to open`); });
    head(tr('Card packs'), s.cards.packs.length, packs.length ? tr('Tap a pack to open it in the Mochi Cards book.') : tr('Adventures, the mini games and Mochi Push give packs, and the Mochi Mart sells them.'));
    if (!packs.length) { /* none */ } else if (!k.cardArt()) loading();
    else cards(k, rows, packs, 4, 176, (q, cx, y, w) => {
      k.put(packPic(k.scene, q.kind, true).setPosition(cx, y + 62).setScale(0.8));
      k.put(fitText(k.txt(cx, y + 134, `${packName(q.kind)}${q.n > 1 ? ` ×${fmt(q.n)}` : ''}`, 17).setOrigin(0.5), { w: w - 12, h: 24 }));
      k.put(fitText(k.txt(cx, y + 157, biomeDef(q.biome).name, 15, CSS.shadow).setOrigin(0.5), { w: w - 12, h: 20 }));
    }, () => k.packs(), q => ({ color: eggHex(q.kind), on: true }));
    const cart = () => { if (cartStage(s, biome) !== 'none') k.go({ kind: 'cart' }); };
    const raw = INGREDIENTS.filter(i => i.biome === biome || stock(s, i.id) > 0 && s.biomes[i.biome].unlocked).sort((a, z) => Number(z.biome === biome) - Number(a.biome === biome));
    head(tr('Ingredients'), raw.reduce((a, i) => a + stock(s, i.id), 0), tr('Mochi that work at patches bring these in. Cook with them at the food cart.'));
    iconCards(k, rows, raw.map(i => ({ id: i.id, name: i.name, sub: `×${fmt(stock(s, i.id))}`, on: stock(s, i.id) > 0 })), 5, cart);
    const have = RECIPES.filter(r => stock(s, r.id) > 0);
    head(tr('Food'), have.reduce((a, r) => a + stock(s, r.id), 0), have.length ? tr('Sell these at the food cart, or use them in bigger recipes.') : tr('Cook something at the food cart!'));
    iconCards(k, rows, have.map(r => ({ id: r.id, name: r.name, sub: `×${fmt(stock(s, r.id))}`, on: true })), 5, cart);
    head(tr('Hatching fruit'), FRUIT_IDS.reduce((a, id) => a + s.fruit[id], 0), tr('Feed one to a warming egg: it hatches sooner and has a better chance of a rare Mochi. ') + (journeysOpen(s) ? tr('Journeys bring them home.') : tr`Journeys bring them home: they open at ${JOURNEY.needMochi} Mochi.`));
    iconCards(k, rows, FRUIT_IDS.map(id => ({ id: `fruit_${id}`, name: FRUIT[id].name, sub: `×${fmt(s.fruit[id])}`, on: s.fruit[id] > 0 })), 3, () => k.go({ kind: 'hatchery' }));
    return tr('Bag');
  }

  if (sel.kind === 'cart') {
    const stage = cartStage(s, biome), cost = sale(s, cartCost(biome));
    k.line(rows, tr('Your Mochi cook here. Drag in ingredients, stir, bake, and sell what you make.'));
    if (stage === 'locked') k.line(rows, tr`Opens at town level ${CART.level} (now ${biomeLevel(s, biome).level}).`, 24, CSS.shadow);
    else if (stage === 'open') k.buttons(rows, [{ label: tr`Build · ${withCoin(cost)} · ${duration(CART.buildSec)}`, fn: () => k.act(buildCart(s, biome), tr('The food cart is on its way!')), enabled: s.ledger.wallet.coins >= cost, short: true }]);
    else if (stage === 'building') k.line(rows, () => tr`Building… ${duration(Math.max(0, (s.kitchen.carts[biome] ?? 0) - now()))} left`, 26, CSS.mochi, live);
    else if (stage === 'ready') k.buttons(rows, [{ label: tr('Cook'), fn: () => k.go({ kind: 'cart' }) }]);
    else k.line(rows, tr`${biomeDef(biome).name} has no food cart yet.`, 24, CSS.shadow);
    return tr('Mochi Food Cart');
  }

  if (sel.kind === 'feed') {
    const inc = b.hatchery.slots[sel.slot], back = { label: tr('Back'), fn: () => k.go({ kind: 'hatchery' }), primary: false };
    if (!inc || inc.readyAt <= now()) { k.line(rows, tr('This egg is ready to hatch!')); k.buttons(rows, [back]); return tr('Feed the egg'); }
    const odds = feedOdds(s, biome, inc), pct = (x: number) => `${(x * 100).toFixed(x < 0.1 ? 1 : 0)}%`;
    k.line(rows, () => tr`Egg in slot ${sel.slot + 1} · ${duration(Math.max(0, inc.readyAt - now()))} left`, 24, CSS.mochi, live);
    if (inc.fed) { k.line(rows, tr`It enjoyed its ${FRUIT[inc.fed].name}. Each egg eats only once.`, 22, CSS.shadow); k.buttons(rows, [back]); return tr('Feed the egg'); }
    k.line(rows, inc.prize && isStar(inc.index) ? tr('A star Mochi waits inside, so fruit only makes it hatch sooner. Each egg eats only once.') : inc.prize ? tr('You know who is inside this one, so fruit only makes it hatch sooner. Each egg eats only once.')
      : tr`Chance of ${RARITIES[PITY.rareTier].name} or better without fruit: ${pct(rareChance(odds, null))}. Each egg eats only once.`, 20, CSS.shadow);
    iconCards(k, rows, FRUIT_IDS.map(id => ({ id: `fruit_${id}`, name: `${FRUIT[id].name} ×${fmt(s.fruit[id])}`, sub: tr`${Math.round(FRUIT[id].cut * 100)}% faster${inc.prize ? '' : ` · ${pct(rareChance(odds, id))}`}`, on: s.fruit[id] > 0 })), 3, c => {
      const id = FRUIT_IDS.find(f => `fruit_${f}` === c.id)!;
      if (k.act(feedEgg(s, biome, sel.slot, id), tr`Yum! The egg loved its ${FRUIT[id].name}`)) { k.chime('mh_k_plop'); k.go({ kind: 'hatchery' }); }
    });
    k.buttons(rows, [back]);
    return tr('Feed the egg');
  }

  // journey
  const stage = journeyStage(s, biome), trip = s.journeys[biome]?.trip;
  const tiles = (team: Mochi[], o: { picked?: Set<string>; tap?: (m: Mochi) => void } = {}) => {
    const list = team.map(m => ({ m, art: speciesFor(biome, m.tier, m.index).art, rest: restLeft(s, m) }));
    if (!k.need('portraits', list.map(x => x.art))) { k.line(rows, tr('Packing backpacks…'), 22, CSS.shadow); return; }
    const going = (m: Mochi) => !o.picked || o.picked.has(m.uid);
    cards(k, rows, list, 5, o.picked ? 142 : 112, ({ m, art, rest }, x, y, w) => {
      k.put(k.scene.add.sprite(x, y + 82, portraitKey(art)).setOrigin(0.5, petOriginY(art)).setScale(petFitScale(art, 66, 0.8)).setAlpha(rest ? 0.45 : 1));
      if (going(m)) k.put(k.scene.add.image(x + w / 2 - 20, y + 64, iconKey('backpack')).setScale(0.5));
      k.put(fitText(k.txt(x, y + 97, m.name, 16).setOrigin(0.5), { w: w - 10, h: 22 }));
      if (!o.picked) return;
      const box = { w: w - 10, h: 24 }, say = () => { const r = restLeft(game.state, m); return r ? timer(r) : going(m) ? tr('Going') : tr('Ready'); };
      const t = fitText(k.txt(x, y + 124, say(), 18, rest ? CSS.short : CSS.mochi).setOrigin(0.5), box);
      k.put(t); live.push(() => setFitted(t, say(), box));
    }, ({ m }) => o.tap?.(m), ({ m, rest }) => ({ color: o.picked && going(m) ? C.plumDeep : rest ? C.plum : rarityHex(m.tier), on: !rest }));
  };
  const faces = (uids: string[]) => tiles(uids.map(u => s.mochi[u]).filter(Boolean));
  if (stage === 'back' && trip) {
    k.line(rows, tr('Your Mochi are home, and their backpacks are full!'));
    faces(trip.uids);
    k.buttons(rows, [{ label: tr('Welcome them home'), fn: () => k.welcome() }]);
    return tr('Journey');
  }
  if (stage === 'away' && trip) {
    k.line(rows, () => tr`Home again in ${duration(Math.max(0, trip.endsAt - now()))}`, 26, CSS.mochi, live);
    faces(trip.uids);
    if (import.meta.env.DEV) k.buttons(rows, [{ label: 'Watch an ad: finish the journey now', fn: () => k.ad('home'), enabled: !game.adPlaying, primary: false }]);
    return tr('Journey');
  }
  const all = residents(s, biome).filter(m => !isAway(s, m.uid));
  if (!journeysOpen(s)) { k.line(rows, tr`Journeys open at ${JOURNEY.needMochi} Mochi. You have ${Object.keys(s.mochi).length}.`); return tr('Journey'); }
  if (!all.length) { k.line(rows, tr('Hatch a Mochi first, then it can go exploring.')); return tr('Journey'); }
  const ready = travellers(s, biome, all.length), tired = resting(s, biome).sort((a, b2) => restLeft(s, a) - restLeft(s, b2)), most = Math.min(JOURNEY.maxMochi, ready.length);
  const can = new Set(ready.map(m => m.uid));
  sel.picked = (sel.picked ?? ready.slice(0, Math.max(1, Math.min(most, ready.filter(m => !m.home).length))).map(m => m.uid)).filter(u => can.has(u));
  const picked = new Set(sel.picked), n = picked.size, team = ready.filter(m => picked.has(m.uid)), list = [...ready, ...tired], per = 10, pages = Math.ceil(list.length / per), page = sel.page = Math.min(sel.page ?? 0, pages - 1);
  const pick = (uids: string[]) => { sel.picked = uids; k.redraw(); };
  k.line(rows, tr`Tap up to ${JOURNEY.maxMochi} rested Mochi and send them exploring for ${duration(journeySec(b.hatchery.level))}. Afterwards they rest for ${duration(JOURNEY.restSec)}.`, 20, CSS.shadow);
  tiles(list.slice(page * per, page * per + per), { picked, tap: m => {
    if (restLeft(s, m)) k.toast(tr`${m.name} can go on a journey again in ${timer(restLeft(s, m))}`);
    else if (picked.has(m.uid)) pick(sel.picked!.filter(u => u !== m.uid));
    else if (n >= JOURNEY.maxMochi) k.toast(tr`Only ${JOURNEY.maxMochi} Mochi fit in one team`);
    else pick([...sel.picked!, m.uid]);
  } });
  const turn = (p: number) => { sel.page = p; k.redraw(); };
  k.buttons(rows, [{ label: '‹', fn: () => turn(page - 1), enabled: page > 0, primary: false }, { label: tr`Pick ${most || 10}`, fn: () => pick(ready.slice(0, most).map(m => m.uid)), enabled: most > 0 && n < most, primary: false },
    { label: tr('Clear'), fn: () => pick([]), enabled: n > 0, primary: false }, { label: '›', fn: () => turn(page + 1), enabled: page < pages - 1, primary: false }]);
  if (tired.length && import.meta.env.DEV) k.buttons(rows, [{ label: `Watch an ad: ${tired.length} resting Mochi ready now`, fn: () => k.ad('rest'), enabled: !game.adPlaying, primary: false }]);
  if (!most) { k.line(rows, () => tr`Everyone is resting. The first one is ready in ${timer(restLeft(game.state, tired[0]))}.`, 22, CSS.mochi, live); return tr('Journey'); }
  if (!n) { k.line(rows, tr('Pick at least one Mochi to see what they could bring home.'), 22, CSS.shadow); return tr('Journey'); }
  const c = journeyCrystals(n);
  k.line(rows, tr`They bring back ${withCoin(journeyCoins(s, biome, n))}, ${c} ◆ and hatching fruit.`, 24, CSS.mochi);
  k.line(rows, tr`${Math.round(chestChance(n) * 100)}% chance to find a treasure chest with even more!`, 22, '#8a5a14');
  const busy = team.filter(m => m.home).length;
  if (busy) k.line(rows, busy === 1 ? tr('1 of them has a job and will not earn while away.') : tr`${busy} of them have jobs and will not earn while away.`, 20, CSS.shadow);
  k.buttons(rows, [{ label: tr`Send ${n} Mochi on a journey`, fn: () => { if (k.act(sendJourney(s, biome, team.map(m => m.uid)), tr('Off they go!'))) k.chime('mh_sfx_pet_affection'); } }]);
  return tr('Journey');
}
