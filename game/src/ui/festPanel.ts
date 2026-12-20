// The Winter Mochi Fest window: what is cheaper, the Winter egg, the visit gift and every Winter Mochi of this biome. Rules: game/winter.ts.
import { game } from '../game/service.ts';
import { fest } from '../game/economy.ts';
import { buyWinterEgg, claimFestGift, festGiftReady, festLeft, winterEggPrice, winterEggWait, winterFound } from '../game/winter.ts';
import { winterPedia } from '../game/goals.ts';
import { WINTER, winterEnds } from '../data/winter.ts';
import { RARITIES } from '../data/rarity.ts';
import { biomeDef } from '../data/biomes.ts';
import { festKey } from '../world/winter.ts';
import { duration, timer, withCoin } from './format.ts';
import { fitText, markFrame, setFitted } from './fit.ts';
import { cards, portrait, rarityHex, type Kit, type Rows } from './goalPanels.ts';
import { crystalSale } from './shopPanel.ts';
import { C, CSS, makeButton } from './theme.ts';

const PER = 18, lastDay = (year: number) => new Date((winterEnds(year) - 3600) * 1000).toLocaleDateString(undefined, { day: 'numeric', month: 'long' });
export function festSig(page = 0): string {
  const s = game.state, b = game.biome;
  return `${fest(s)}:${page}:${festGiftReady(s)}:${winterEggWait(s, b) > 0}:${s.ledger.wallet.coins >= winterEggPrice(s, b)}:${winterEggPrice(s, b)}:${winterFound(s, b).have}:${crystalSale()}`;
}
/** A picture, two lines and one button. */
function eggRow(k: Kit, rows: Rows, o: { art: 'egg' | 'egg_gold'; title: string; sub: string; label: string; enabled: boolean; short?: boolean; fn: () => void; left?: () => string }, live: (() => void)[]): void {
  rows.push({ h: 104, draw: y => {
    const x = -k.width / 2 + 28, w = k.width - 56, g = k.scene.add.graphics();
    g.fillStyle(0xffffff, 0.9).fillRoundedRect(x, y, w, 94, 18).lineStyle(4, o.art === 'egg' ? 0x7fb4e6 : C.honey, 1).strokeRoundedRect(x, y, w, 94, 18); markFrame(g, x, y, w, 94, 2); k.put(g);
    if (k.scene.textures.exists(festKey(o.art))) k.put(k.scene.add.image(x + 52, y + 88, festKey(o.art)).setOrigin(0.5, 116 / 128).setScale(0.74));
    k.put(fitText(k.txt(x + 104, y + 31, o.title, 24).setOrigin(0, 0.5), { w: w - 104 - 208, h: 32 }));
    k.put(fitText(k.txt(x + 104, y + 63, o.sub, 18, CSS.shadow).setOrigin(0, 0.5), { w: w - 104 - 208, h: 26 }));
    const b = makeButton(k.scene, x + w - 104, y + 47, 180, 64, o.label, () => { k.tap(); o.fn(); }, o.enabled, 24); b.setEnabled(o.enabled, o.short); k.put(b);
    if (o.left) { const t = b.list.find(c => c.type === 'Text') as Phaser.GameObjects.Text, say = () => setFitted(t, o.left!(), { w: 150, h: 32 }); say(); live.push(say); }
  } });
}
export function drawFest(k: Kit, rows: Rows, live: (() => void)[], page = 0): string {
  const s = game.state, biome = game.biome, year = fest(s), place = biomeDef(biome).name;
  if (year === null) { k.line(rows, 'The fest is over. See you next winter!'); return WINTER.name; }
  k.line(rows, () => `Until ${lastDay(year)}: ${duration(festLeft(game.state))} left`, 24, CSS.mochi, live);
  const deals = [{ big: `${WINTER.coinsOff * 100}% off`, small: 'Eggs, buildings, upgrades and decorations', go: () => k.go({ kind: 'eggs' }) },
    ...(crystalSale() ? [{ big: `${WINTER.crystalsOff * 100}% off ◆`, small: 'Crystal packs in the shop', go: () => k.go({ kind: 'shop' }) }] : [])];
  cards(k, rows, deals, deals.length, 92, (d, x, y, w) => {
    k.put(fitText(k.txt(x, y + 32, d.big, 32, '#a8434f').setOrigin(0.5), { w: w - 20, h: 42 }));
    k.put(fitText(k.txt(x, y + 67, d.small, 18).setOrigin(0.5), { w: w - 20, h: 26 }));
  }, d => d.go(), () => ({ color: 0xd9606c, on: true }));
  if (festGiftReady(s)) eggRow(k, rows, { art: 'egg_gold', title: 'A gift for your visit', sub: `1 egg, always ${RARITIES[WINTER.gift.atLeast].name} or better`, label: 'Open gift', enabled: true,
    fn: () => { if (k.act(claimFestGift(s, biome), 'Legendary Winter egg: it is in your bag!')) k.chime('mh_sfx_discover'); } }, live);
  const wait = winterEggWait(s, biome) > 0, price = winterEggPrice(s, biome);
  eggRow(k, rows, { art: 'egg', title: 'Winter egg', sub: 'Always a Winter Mochi', label: withCoin(price), enabled: !wait && s.ledger.wallet.coins >= price, short: !wait,
    fn: () => { if (k.act(buyWinterEgg(s, biome), 'A Winter egg is in your bag!')) k.chime('mh_k_coin'); }, ...(wait ? { left: () => timer(winterEggWait(game.state, biome)) } : {}) }, live);
  const all = winterPedia(s, biome), found = all.filter(e => e.hatched).length, list = all.slice(page * PER, (page + 1) * PER), pages = Math.ceil(all.length / PER);
  k.line(rows, `Winter Mochi of ${place}: ${found} of ${all.length} found. They hatch only during the fest.`, 20, CSS.mochi);
  if (k.need('pets', list.map(e => e.art))) cards(k, rows, list, 6, 118, (e, x, y, w) => {
    portrait(k, e, x, y + 72, 62, true, true);
    k.put(fitText(k.txt(x, y + 84, e.name, 16).setOrigin(0.5), { w: w - 10, h: 22 }));
    k.put(fitText(k.txt(x, y + 104, e.hatched ? 'Found ✓' : RARITIES[e.tier].name, 14, e.hatched ? '#4d7a45' : CSS.shadow).setOrigin(0.5), { w: w - 10, h: 18 }));
  }, e => k.open({ kind: 'friend', biome, art: e.art }), e => ({ color: rarityHex(e.tier), on: true }));
  else k.line(rows, 'Brushing off the snow…', 24, CSS.shadow);
  const to = (n: number) => k.go({ kind: 'fest', page: n });
  k.buttons(rows, [{ label: '‹ Prev', fn: () => to(page - 1), enabled: page > 0, primary: false }, { label: 'Hatchery', fn: () => k.go({ kind: 'hatchery' }) }, { label: 'Next ›', fn: () => to(page + 1), enabled: page < pages - 1, primary: false }]);
  return WINTER.name;
}
