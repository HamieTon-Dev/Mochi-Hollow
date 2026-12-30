// Phase 6 panels: goals, awards, Mochipedia, decorations and settings.
// They only show state and call the rules in goals.ts; the HUD owns the sheet they draw into.
import { language, tr } from '../core/i18n.ts';
import { pickList } from './pickList.ts';
import { pickLanguage } from './language.ts';
import { aPack, cardOf } from '../data/cards.ts';
import { anEgg } from '../game/eggShop.ts';
import { FRUIT } from '../data/kitchen.ts';
import type { Prize } from '../data/goals.ts';
import { biomeDef } from '../data/biomes.ts';
import Phaser from 'phaser';
import { game } from '../game/service.ts';
import type { Goal, Result } from '../game/economy.ts';
import {
  awards, claimable, claimAward, claimGift, claimGoal, decorCost, decorDef, decorIn, decorNews, decorSlots, freeSlots, packDecor, giftReady, giftReward, giftStep, goalProgress, goalReady,
  goalReward, placeDecor, secondsToNextDay, secondsToNextWeek, type PediaEntry, type Reward, type Span,
} from '../game/goals.ts';
import { DECOR, GIFTS } from '../data/goals.ts';
import { PRIVACY_URL } from '../data/products.ts';
import { SHOP_CELL, shopDecor, shopList } from '../data/decorShop.ts';
import { shopStage } from '../game/decorShop.ts';
import { shopSheet } from '../world/decorShop.ts';
import { RARITIES } from '../data/rarity.ts';
import { flipMotion, loadSettings, saveSettings } from '../core/settings.ts';
import { tapOf, TAPS, tapSfx } from '../core/sfx.ts';
import { BAND, BAND_NAME, bandKey, CONCERT_EVERY, MEMBERS, outfitOf, ROLES, type Role } from '../data/concert.ts';
import { concertWait, retime } from '../game/concert.ts';
import { isWide } from '../game/town.ts';
import { resetTips } from '../game/tips.ts';
import { swatches } from './arrange.ts';
import type { ShopTab } from './shopPanel.ts';
import { applySpeed, isLight, type Quality } from '../core/speed.ts';
import { petFitScale, petOriginY, portraitKey, idleKey } from '../core/pixelMochi.ts';
import { coins as fmt, duration, withCoin } from './format.ts';
import { fitText, markFrame } from './fit.ts';
import { sizeSliders, soundSliders } from './slider.ts';
import { onPC } from '../core/keys.ts';
import { canTurn, nextTurn, turnLabel } from '../core/turn.ts';
import type { KitchenSel } from './kitchenPanels.ts';
import { C, card, chip, CSS, FONT, makeButton, paper, paperDim } from './theme.ts';
import { deep, jelly, jellyBar, mix } from './jelly.ts';

export type Rows = { h: number; draw: (y: number) => void; /** Called instead of draw when a scrolling list leaves the row out: removes what was made ahead of time. */ drop?: () => void }[];
import { landKey } from '../data/lands.ts';
import { eggHex, eggKeyForTier, eggPic, winterEggKey } from '../world/views.ts';
import { festGiftReady, claimFestGift } from '../game/winter.ts';
import { sale } from '../game/economy.ts';
import { WINTER } from '../data/winter.ts';

export type PanelSel = { kind: 'goals' } | { kind: 'awards'; page: number } | { kind: 'pedia'; biome: string; tier?: number; part?: number; winter?: boolean } | { kind: 'friend'; biome: string; art: string }
  | { kind: 'decor'; land?: string } | { kind: 'decorSpot'; slot: string } | { kind: 'settings' } | { kind: 'poster' };
/** What the HUD lends to a panel. */
export interface Kit {
  scene: Phaser.Scene; width: number;
  line(rows: Rows, text: string | (() => string), size?: number, color?: string, live?: (() => void)[]): void;
  buttons(rows: Rows, defs: { label: string; fn: () => void; enabled?: boolean; primary?: boolean; short?: boolean; /** Glows and shakes: something waits there. */ call?: boolean; /** The money symbol of the top bar before the label. */ icon?: 'coin' | 'crystal' | 'egg'; /** It makes a sound of its own: no tap sound. */ mute?: boolean }[]): void;
  txt(x: number, y: number, s: string, size?: number, color?: string): Phaser.GameObjects.Text;
  put(o: Phaser.GameObjects.GameObject): void;
  open(sel: PanelSel | { kind: 'menu' }): void;
  /** Other places: the kitchen panels and the hatchery. */ go(sel: KitchenSel | { kind: 'hatchery' } | { kind: 'eggs' } | { kind: 'decorShop' } | { kind: 'shop'; tab?: ShopTab } | { kind: 'fest'; page?: number }): void;
  /** Hands out what a journey brought. */ welcome(): void; /** Plays an optional ad: home = end the journey now, rest = travellers ready again. */ ad(kind: 'home' | 'rest'): void;
  /** Opens the window to choose between two saves. */ askCloud(): void;
  redraw(): void; /** Opens the screen where the button groups can be moved. */ rearrange(): void; /** Opens the screen where the joystick can be moved. */ moveStick(): void; toast(msg: string, color?: string): void; act(r: Result, ok?: string): boolean; chime(key: string): void; tap(): void; /** Button or text size changed. */ refit(): void;
  /** Loads Mochi portraits or pack art, then redraws. True when everything is ready. */
  /** pets: front picture plus idle, ready to play. */
  /** band: the band's pictures for the poster, in the outfits of the coming concert. */
  need(what: 'portraits' | 'pets' | 'props' | 'band', keys: readonly string[]): boolean;
  /** Loads the pictures of the card packs, then redraws. True when they are ready. */ cardArt(): boolean; /** Opens the Mochi Cards book at the packs. */ packs(): void; /** Shows what a goal or an award gave, over the open window. */ gift(r: Reward): void;
}
/** What an award gives besides Crystals, in words. */
const prizes = (r: Prize): string[] => [r.star !== undefined ? tr('a Star egg') : '', r.decor ? tr`the decoration ${decorDef(r.decor)?.name ?? ''}` : '', r.card ? tr`the card ${cardOf(r.card)?.name ?? ''}` : '', r.pack !== undefined ? aPack(r.pack, false) : '', r.egg !== undefined ? anEgg(r.egg) : '', r.fruit ? `${r.fruit[1]} ${FRUIT[r.fruit[0]].name}` : ''].filter(Boolean);
const price = (r: Reward) => [r.coins ? tr`${fmt(r.coins)} coins` : '', r.crystals ? `${r.crystals} ◆` : '', ...prizes(r)].filter(Boolean).join(' + ');

/** Changes when a panel must be rebuilt. */
export function panelSig(sel: PanelSel): string {
  const s = game.state, g = s.goals;
  if (sel.kind === 'goals') return `${claimable(s).awards}${giftReady(s)}${festGiftReady(s)}:${[...g.daily.list, ...g.weekly.list].map(x => `${fmt(goalProgress(s, x))}${x.claimed}`).join()}`;
  if (sel.kind === 'awards') return `${sel.page}:${claimable(s).goals}:${awards(s).map(a => `${a.id}${fmt(a.value)}${a.claimed}`).join()}`;
  if (sel.kind === 'decorSpot') return `${Math.floor(Math.log10(1 + s.ledger.wallet.coins) * 20)}:${JSON.stringify(decorIn(s, game.biome))}`;
  if (sel.kind === 'poster') { const st = loadSettings(); return `${st.concerts}${st.concertEvery}${s.concert?.played ?? 0}`; }
  return 'static';
}

/** The concert choices (owner, 2026-12-21: off, or every 2 hours, every 4 hours, or every 2 hours at night only) as a list on top of the page that asked for it (owner, 2026-12-23). */
function pickConcerts(k: Kit): void {
  const st = loadSettings(), set = (on: boolean, every = st.concertEvery) => { const n = loadSettings(); n.concerts = on; n.concertEvery = every; saveSettings(n); retime(game.state, { on, every }); game.commit(); k.redraw(); };
  pickList(k.scene, { title: tr('Concerts'), items: [tr('Off'), ...CONCERT_EVERY.map(c => c.label)], cols: 1, chosen: st.concerts ? 1 + CONCERT_EVERY.findIndex(c => c.id === st.concertEvery) : 0, tap: () => k.tap(),
    note: tr('The band plays in towns you have made larger.'), pick: i => { if (i) set(true, CONCERT_EVERY[i - 1].id); else set(false); return true; } });
}

/** Title, detail and progress on the left, one button on the right. */
function progressRow(k: Kit, rows: Rows, o: { title: string; sub: string; frac: number; label: string; enabled: boolean; fn: () => void }): void {
  rows.push({ h: 92, draw: y => {
    const x = -k.width / 2 + 36, w = k.width - 72 - 176;
    k.put(fitText(k.txt(x, y, o.title, 23), { w, h: 32 }));
    k.put(fitText(k.txt(x, y + 32, o.sub, 18, CSS.shadow), { w, h: 26 }));
    const bar = k.scene.add.graphics(); jellyBar(bar, x, y + 62, w, 10, o.frac, C.honey); k.put(bar);
    const b = makeButton(k.scene, k.width / 2 - 36 - 80, y + 37, 160, 64, o.label, () => { k.tap(); o.fn(); }, o.enabled, 24);
    b.setEnabled(o.enabled); k.put(b);
  } });
}
/** Grid of tappable cards: pieces of jelly. The rim of a card says what it is: a rarity, gold for the chosen one, red for too dear (plum = nothing special: the jelly's own rim).
 *  A card that cannot be had now (`on` false) lies flat and pale, without its shine. */
export function cards<T>(k: Kit, rows: Rows, list: T[], cols: number, h: number, draw: (item: T, x: number, y: number, w: number) => void, tap: (item: T) => void, edge: (item: T) => { color: number; on: boolean }): void {
  const gap = 8, w = (k.width - 56 - (cols - 1) * gap) / cols;
  for (let r = 0; r * cols < list.length; r++) rows.push({ h: h + gap, draw: y => list.slice(r * cols, (r + 1) * cols).forEach((item, i) => {
    const x = -k.width / 2 + 28 + i * (w + gap), e = edge(item), g = k.scene.add.graphics(), own = e.color === C.plum;
    if (e.on) card(g, x, y, w, h, 16, undefined, own ? {} : { edge: e.color, rim: 4 });
    else card(g, x, y, w, h, 16, mix(paper(), paperDim(), 0.5), { shine: 0, edge: mix(own ? deep(paperDim()) : e.color, paper(), 0.5) });
    markFrame(g, x, y, w, h, 2); k.put(g);
    draw(item, x + w / 2, y, w);
    const hit = k.scene.add.zone(x + w / 2, y + h / 2, w, h).setInteractive({ useHandCursor: true });
    hit.on('pointerup', () => { k.tap(); tap(item); }); k.put(hit);
  }) });
}
export const rarityHex = (tier: number) => Phaser.Display.Color.HexStringToColor(RARITIES[tier].color).color;
/** `open`: show it even if it was never found. */
export function portrait(k: Kit, e: PediaEntry, x: number, feet: number, h: number, alive = false, open = false): void {
  const im = k.scene.add.sprite(x, feet, portraitKey(e.art)).setOrigin(0.5, petOriginY(e.art)).setScale(petFitScale(e.art, h, 2.2));
  if (!e.hatched && !open) im.setTint(C.plum).setTintMode(Phaser.TintModes.FILL).setAlpha(0.45);
  else if (alive && !loadSettings().reduceMotion && k.scene.anims.exists(idleKey(e.art))) im.play(idleKey(e.art));
  k.put(im);
}

/** Egg cards for the bag: a surprise egg, or a prize egg with the Mochi that is inside. */
export function drawEggs<T extends { art: string; name: string; sub: string; tier: number; winter?: boolean; land?: string }>(k: Kit, rows: Rows, list: T[], tap: (x: T) => void): void {
  cards(k, rows, list, 4, 176, (x, cx, y, w) => {
    k.put(eggPic(k.scene, x.art ? cx - 36 : cx, y + 112, x.land ? landKey(`egg_${x.land}`) : x.winter ? winterEggKey(x.tier) : eggKeyForTier(x.tier)).setScale(0.8));
    if (x.art) k.put(k.scene.add.sprite(cx + 34, y + 112, portraitKey(x.art)).setOrigin(0.5, petOriginY(x.art)).setScale(petFitScale(x.art, 72, 0.66)));
    k.put(fitText(k.txt(cx, y + 134, x.name, 17).setOrigin(0.5), { w: w - 12, h: 24 }));
    k.put(fitText(k.txt(cx, y + 157, x.sub, 15, CSS.shadow).setOrigin(0.5), { w: w - 12, h: 20 }));
  }, tap, x => ({ color: x.art || x.tier ? eggHex(x.tier) : C.honey, on: true }));
}

function goalText(g: Goal): string {
  const n = fmt(g.target), one = g.target === 1;
  return { jobs: one ? tr('Finish 1 job') : tr`Finish ${n} jobs`, earned: tr`Earn ${n} coins from jobs`, hatch: one ? tr('Hatch 1 egg') : tr`Hatch ${n} eggs`, upgrades: one ? tr('Start 1 build or upgrade') : tr`Start ${n} builds or upgrades`, pets: tr`Tap Mochi to cuddle them ${n}×` }[g.metric];
}
function tabs(k: Kit, rows: Rows, at: 'goals' | 'awards'): void {
  const ready = claimable(game.state), name = (t: string, n: number) => n ? tr`${t} · ${n} ready` : t;
  k.buttons(rows, [{ label: name(tr('Goals'), ready.goals), call: ready.goals > 0, fn: () => k.open({ kind: 'goals' }), primary: at === 'goals' }, { label: name(tr('Awards'), ready.awards), call: ready.awards > 0, fn: () => k.open({ kind: 'awards', page: 0 }), primary: at === 'awards' }]);
}

export function drawPanel(k: Kit, sel: PanelSel, rows: Rows, live: (() => void)[]): string {
  const s = game.state;
  const won = (r: Reward | null) => { if (!r) return; k.chime('mh_sfx_discover'); game.commit(); k.gift(r); };
  if (sel.kind === 'goals') {
    tabs(k, rows, 'goals');
    if (festGiftReady(s)) progressRow(k, rows, { title: tr`Visit during the ${WINTER.name}`, sub: tr`1 Winter egg, ${RARITIES[WINTER.gift.atLeast].name} or better`, frac: 1, label: tr('Claim'), enabled: true, fn: () => { if (k.act(claimFestGift(s, game.biome), tr('Legendary Winter egg: it is in your bag!'))) k.chime('mh_sfx_discover'); } });
    const ready = giftReady(s), step = giftStep(s);
    progressRow(k, rows, { title: ready ? tr`Daily gift · day ${step + 1} of ${GIFTS.length}` : tr('Daily gift opened'), sub: ready ? price(giftReward(s)) : tr`Next: ${price(giftReward(s))}`,
      frac: step / GIFTS.length, label: ready ? tr('Open') : tr('Tomorrow'), enabled: ready, fn: () => won(claimGift(s)) });
    const span = (name: Span, title: string, left: () => number) => {
      k.line(rows, () => tr`${title} · ${price(goalReward(game.state, name))} each · new in ${duration(left())}`, 20, CSS.mochi, live);
      s.goals[name].list.forEach((g, i) => {
        const at = goalProgress(s, g);
        progressRow(k, rows, { title: goalText(g), sub: tr`${fmt(at)} of ${fmt(g.target)}`, frac: at / g.target, label: g.claimed ? tr('Done ✓') : tr('Claim'), enabled: goalReady(s, g), fn: () => won(claimGoal(s, name, i)) });
      });
    };
    span('daily', tr('Today'), () => secondsToNextDay(game.state));
    span('weekly', tr('This week'), () => secondsToNextWeek(game.state));
    return tr('Goals');
  }
  if (sel.kind === 'awards') {
    tabs(k, rows, 'awards');
    const all = awards(s), per = 7, pages = Math.ceil(all.length / per), page = Math.min(sel.page, pages - 1);
    k.line(rows, tr`${all.filter(a => a.claimed).length} of ${all.length} collected`, 20, CSS.mochi);
    for (const a of all.slice(page * per, (page + 1) * per)) {
      const frac = a.metric === 'tier' ? (a.done ? 1 : 0) : a.goal >= 1000 ? Math.log10(1 + a.value) / Math.log10(1 + a.goal) : a.value / a.goal;
      progressRow(k, rows, { title: a.name, sub: `${a.text}${a.done || a.metric === 'tier' ? '' : tr` · ${fmt(a.value)} so far`}${a.claimed || !prizes(a).length ? '' : ` · ${prizes(a).join(', ')}`}`, frac, label: a.claimed ? tr('Done ✓') : a.crystals ? `${a.crystals} ◆${prizes(a).length ? tr(' + gift') : ''}` : tr('Gift'), enabled: a.done && !a.claimed, fn: () => won(claimAward(s, a.id, game.biome)) });
    }
    k.buttons(rows, [{ label: tr('‹ Prev'), fn: () => k.open({ kind: 'awards', page: page - 1 }), enabled: page > 0, primary: false }, { label: tr`Page ${page + 1}/${pages}`, fn: () => {}, enabled: false, primary: false },
      { label: tr('Next ›'), fn: () => k.open({ kind: 'awards', page: page + 1 }), enabled: page < pages - 1, primary: false }]);
    return tr('Awards');
  }
  if (sel.kind === 'decor') {
    const d = decorIn(s, game.biome), lands = biomeDef(game.biome).territories.filter(t => s.biomes[game.biome].territories.includes(t.id)), land = lands.find(t => t.id === sel.land) ?? lands[0], spots = freeSlots(s, game.biome).filter(x => x.land === land.id), full = spots.filter(x => d.placed[x.id]).length;
    if (!k.need('props', [...DECOR, ...packDecor(s)].map(x => x.prop))) { k.line(rows, tr('Opening the shed…'), 24, CSS.shadow); return tr('Decorate'); }
    k.line(rows, tr('Pick a spot. Fill as many or as few as you like; buy a decoration once and use it all over this town.'), 20, CSS.shadow);
    if (lands.length > 1) for (let i = 0; i < lands.length; i += 2) k.buttons(rows, lands.slice(i, i + 2).map(t => ({ label: t.name, fn: () => k.open({ kind: 'decor', land: t.id }), primary: t === land })));
    k.line(rows, tr`${land.name}: ${full} of ${spots.length} spots decorated`, 22, CSS.plum);
    cards(k, rows, spots, 6, 104, (x, cx, y, w) => {
      const at = decorDef(d.placed[x.id] ?? ''), sold = shopDecor(d.placed[x.id] ?? ''), fromShop = sold && k.scene.textures.exists(shopSheet(sold.biome)) ? sold : undefined;
      if (fromShop) k.put(k.scene.add.image(cx, y + 44, shopSheet(fromShop.biome), fromShop.cell).setScale(74 / SHOP_CELL)); else if (at) k.put(k.scene.add.image(cx, y + 44, at.prop).setScale(74 / 256)); else k.put(k.txt(cx, y + 42, '+', 40, CSS.shadow).setOrigin(0.5));
      k.put(fitText(k.txt(cx, y + 89, at?.name ?? sold?.name ?? tr`Spot ${spots.indexOf(x) + 1}`, 14, CSS.shadow).setOrigin(0.5), { w: w - 10, h: 19 }));
    }, x => k.open({ kind: 'decorSpot', slot: x.id }), x => ({ color: d.placed[x.id] ? C.honey : C.plum, on: true }));
    const shop = shopStage(s, game.biome); if (shop !== 'none') k.buttons(rows, [{ label: shop === 'built' ? tr('Decoration shop') : tr('Build the Decoration shop'), fn: () => k.go({ kind: 'decorShop' }), primary: false }]);
    if (lands.length < biomeDef(game.biome).territories.length) k.line(rows, tr('New lands bring more spots.'), 20, CSS.shadow);
    return tr('Decorate');
  }
  if (sel.kind === 'decorSpot') {
    const d = decorIn(s, game.biome), here = d.placed[sel.slot], slot = decorSlots(game.biome, isWide(s, game.biome)).find(x => x.id === sel.slot)!;
    if (!k.need('props', [...DECOR, ...packDecor(s)].map(x => x.prop))) { k.line(rows, tr('Opening the shed…'), 24, CSS.shadow); return slot.name; }
    const mine = packDecor(s), free = (id: string) => d.owned.includes(id) || mine.some(x => x.id === id), afford = (id: string) => free(id) || s.ledger.wallet.coins >= sale(s, decorCost(game.biome, id));
    // what was bought at the Decoration shop of this biome comes first
    const sold = k.scene.textures.exists(shopSheet(game.biome)) ? shopList(game.biome).filter(x => d.owned.includes(x.id)) : [];
    // a decoration that was bought and not looked at yet wears a little "New" tag (owner, 2026-12-22); leaving the Decorate menu takes the tags off
    const news = new Set(decorNews(s, game.biome));
    cards<{ id: string; name: string; prop?: string; cell?: number }>(k, rows, [...sold, ...mine, ...DECOR], 5, 148, (x, cx, y, w) => {
      if (x.cell !== undefined) k.put(k.scene.add.image(cx, y + 54, shopSheet(game.biome), x.cell).setScale(92 / SHOP_CELL)); else k.put(k.scene.add.image(cx, y + 52, x.prop!).setScale(88 / 256).setAlpha(afford(x.id) ? 1 : 0.45));
      k.put(fitText(k.txt(cx, y + 110, x.name, 15).setOrigin(0.5), { w: w - 10, h: 20 }));
      if (news.has(x.id)) { const tag = k.scene.add.graphics(); chip(tag, cx + w / 2 - 52, y + 6, 46, 22, 0xd55f73, { rim: 2, edge: 0xfff6e4 }); k.put(tag); k.put(fitText(k.txt(cx + w / 2 - 29, y + 17, tr('New'), 14, '#ffffff').setOrigin(0.5), { w: 40, h: 18 })); }
      k.put(fitText(k.txt(cx, y + 131, here === x.id ? tr('Here') : free(x.id) ? tr('Owned') : withCoin(sale(s, decorCost(game.biome, x.id))), 16, afford(x.id) ? CSS.mochi : CSS.short).setOrigin(0.5), { w: w - 10, h: 20 }));
    }, x => { if (here !== x.id && k.act(placeDecor(s, game.biome, sel.slot, x.id), tr`${x.name} placed`)) k.chime('mh_sfx_place_decor'); },
    x => ({ color: here === x.id ? C.honey : C.plum, on: afford(x.id) }));
    k.buttons(rows, [{ label: tr('All spots'), fn: () => k.open({ kind: 'decor', land: slot.land }) }, { label: tr('Clear this spot'), fn: () => { k.act(placeDecor(s, game.biome, sel.slot, null)); }, enabled: !!here, primary: false }]);
    return slot.name;
  }
  if (sel.kind === 'poster') {
    // The band's poster at the stage (owner, 2026-12-21): band name on top, a picture and the name of every member, the time until the
    // next concert, and a button to the concert settings
    const st0 = loadSettings(), wish = { on: st0.concerts, every: st0.concertEvery }, played = s.concert?.played ?? 0, keys = ROLES.map(r => bandKey(r, outfitOf(r, played)));
    const w = k.width - 56, x0 = -w / 2, ready = k.need('band', keys);
    rows.push({ h: 104, draw: y => {
      const g = k.scene.add.graphics(); jelly(g, x0, y, w, 96, 18, C.plumDeep, { body: 0.94, rim: 0, shine: 0.5, drop: 0 }); g.lineStyle(4, C.honey, 1).strokeRoundedRect(x0 + 5, y + 5, w - 10, 86, 14); k.put(g);
      k.put(fitText(k.scene.add.text(0, y + 38, BAND_NAME, { fontFamily: FONT.display, fontSize: '30px', fontStyle: 'bold', color: CSS.gold }).setOrigin(0.5), { w: w - 36, h: 40 }));
      k.put(fitText(k.txt(0, y + 72, tr('Live on the Concert Stage'), 19, CSS.cream).setOrigin(0.5), { w: w - 36, h: 22 }));
    } });
    if (!ready) k.line(rows, tr('Hanging up the poster…'), 24, CSS.shadow);
    else {
      const face = (r: Role, cx: number, feet: number, size: number) => { const key = bandKey(r, outfitOf(r, played)); k.scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST); k.put(k.scene.add.image(cx, feet, key, 0).setOrigin(0.5, BAND[r].feet / 128).setScale(size)); };
      const member = (r: Role, cx: number, y: number, cw: number, pic: number, h: number) => {
        face(r, cx, y + 12 + 118 * pic, pic);
        k.put(fitText(k.txt(cx, y + h - 46, MEMBERS[r].name, r === 'singer' ? 26 : 20).setOrigin(0.5), { w: cw - 12, h: 30 }));
        k.put(fitText(k.txt(cx, y + h - 19, MEMBERS[r].plays, 17, CSS.mochi).setOrigin(0.5), { w: cw - 12, h: 22 }));
      };
      cards(k, rows, ['singer'] as Role[], 1, 206, (r, cx, y, cw) => member(r, cx, y, cw, 1.15, 206), () => {}, () => ({ color: C.honey, on: true }));
      cards(k, rows, ROLES.filter(r => r !== 'singer'), 4, 150, (r, cx, y, cw) => member(r, cx, y, cw, Math.min(0.7, (cw - 6) / 110), 150), () => {}, () => ({ color: C.plum, on: true }));
    }
    k.line(rows, () => { const wait = concertWait(game.state, wish); return wait === null ? tr('Concerts are switched off.') : wait < 1 ? tr('The next concert: any moment now!') : tr`Next concert in ${duration(wait)}`; }, 24, CSS.mochi, live);
    k.buttons(rows, [{ label: tr('Concert settings'), fn: () => pickConcerts(k) }]);   // the list lies on top of the poster
    return tr('Concert poster');
  }
  const st = loadSettings();
  const flip = (key: 'reduceMotion' | 'saver') => { if (key === 'reduceMotion') flipMotion(); else { const n = loadSettings(); n.saver = !n.saver; saveSettings(n); } applySpeed(); k.redraw(); };
  rows.push({ h: 264, draw: y => k.put(k.scene.add.container(0, 0, soundSliders(k.scene, 0, y + 42, k.width - 90))) });
  k.buttons(rows, [{ label: st.reduceMotion ? tr('Less motion: on') : tr('Less motion: off'), fn: () => flip('reduceMotion'), primary: st.reduceMotion }, { label: st.saver ? tr('Battery saver: on') : tr('Battery saver: off'), fn: () => flip('saver'), primary: st.saver }]);
  // The light picture for weak devices (owner, 2026-12-28): the game decides by itself, the player can choose
  const looks: Quality[] = ['auto', 'light', 'full'], names = [tr('Automatic'), tr('Light'), tr('Full')], look = looks.indexOf(st.quality);
  k.buttons(rows, [{ label: tr`Picture: ${st.quality === 'auto' && isLight() ? tr('Automatic (light now)') : names[look]}`, fn: () => pickList(k.scene, { title: tr('Picture'), items: names, cols: 1, chosen: look, tap: () => k.tap(), pick: i => { const n = loadSettings(); n.quality = looks[i]; saveSettings(n); applySpeed(); k.redraw(); return true; } }), primary: false }]);
  // The sound of a tap (owner, 2026-12-22): the sounds the owner chose, and the tap of before. The chosen one is played at once.
  const tapNow = tapOf(st.tap), setTap = (i: number) => { const n = loadSettings(); n.tap = i; saveSettings(n); tapSfx(k.scene); k.redraw(); };
  // Both lists are drawn on top of Settings, which stays open under them (owner, 2026-12-23). A sound is played as it is picked and the list stays, so several can be tried.
  k.buttons(rows, [{ label: tr`Selection sound: ${tapNow.name}`, fn: () => pickList(k.scene, { title: tr('Selection sound'), items: TAPS.map(t => t.name), cols: 3, chosen: TAPS.indexOf(tapNow), pick: i => { setTap(i); return false; } }), primary: false },
    { label: tr`Language: ${language().own}`, fn: () => pickLanguage(k.scene, () => k.tap(), () => { game.commit(); game.save(); }), primary: false }]);
  // The concert choices are a list of their own, and the switch for the words of the bars stands beside it (owner, 2026-12-23: "settings menu getting too long").
  // Its name is the owner's (2026-12-23): "Button Labels". They looked for "button text" and did not find "Words on the bars".
  k.buttons(rows, [{ label: st.concerts ? tr('Concerts: on') : tr('Concerts: off'), fn: () => pickConcerts(k), primary: false },
    { label: st.words ? tr('Button Labels: on') : tr('Button Labels: off'), fn: () => { const n = loadSettings(); n.words = !n.words; saveSettings(n); k.refit(); k.redraw(); }, primary: st.words }]);
  rows.push({ h: 262, draw: y => k.put(k.scene.add.container(0, 0, sizeSliders(k.scene, 0, y + 42, k.width - 90, () => k.refit(), true))) });
  rows.push({ h: 92, draw: y => k.put(swatches(k.scene, 0, y + 40, k.width - 90, () => k.refit())) });
  k.buttons(rows, [{ label: tr('Rearrange buttons on screen'), fn: () => k.rearrange(), primary: false }, { label: tr('Move the joystick'), fn: () => k.moveStick(), primary: false }]);
  if (canTurn()) k.buttons(rows, [{ label: turnLabel(), fn: () => { nextTurn(); k.redraw(); }, primary: false }]);
  if (onPC()) k.line(rows, tr('Keys: arrows or W A S D move the map, + and - zoom, 1 to 7 open Mochi, Mochi Cards, Goals, Mochi Towns, Decorate, Adventure and the Menu, Esc closes a window.'), 20, CSS.shadow);
  const cloud = game.cloud, redraw = () => { if (k.scene.sys.isActive()) k.redraw(); };
  if (cloud?.kind === 'apple') {
    // iCloud has no sign-in inside the game, and it cannot tell the game whether the device is signed in
    const ago = cloud.savedAt === null ? '' : duration(Math.max(0, Date.now() / 1000 - cloud.savedAt));
    k.line(rows, cloud.state === 'ok' ? (ago ? tr`iCloud save: on, saved ${ago} ago. Your game follows your Apple Account to a new iPhone or iPad, as long as iCloud is switched on for this device.` : tr('iCloud save: on. Your game follows your Apple Account to a new iPhone or iPad, as long as iCloud is switched on for this device.'))
      : cloud.state === 'off' || cloud.state === 'out' ? tr('iCloud save: off. Switch on iCloud for this device in the Settings app to keep your game safe.')
      : cloud.state === 'newer' ? tr('iCloud save: waiting. Your other device has a newer game, so please update this one.')
      : cloud.state === 'ask' ? tr('iCloud save: waiting for you to choose between two saves.') : tr('iCloud save: waiting. It will be tried again.'), 20, CSS.shadow);
    k.buttons(rows, [cloud.state === 'ask' ? { label: tr('Choose a save'), fn: () => k.askCloud() } : { label: tr('Save to iCloud now'), fn: () => { void game.syncCloud().then(redraw); }, primary: false }]);
  } else if (cloud && cloud.state !== 'off') {
    const ago = cloud.savedAt === null ? '' : duration(Math.max(0, Date.now() / 1000 - cloud.savedAt));
    k.line(rows, cloud.state === 'ok' ? (ago ? tr`Cloud save: on, saved ${ago} ago. Play on your phone and PC with the same Google Play profile.` : tr('Cloud save: on. Play on your phone and PC with the same Google Play profile.'))
      : cloud.state === 'out' ? tr('Cloud save: off. Sign in to play on your phone and PC with one save.')
      : cloud.state === 'newer' ? tr('Cloud save: waiting. Your other device has a newer game, so please update this one.')
      : cloud.state === 'ask' ? tr('Cloud save: waiting for you to choose between two saves.') : tr('Cloud save: waiting for the internet.'), 20, CSS.shadow);
    if (cloud.state === 'out') k.buttons(rows, [{ label: tr('Sign in to Google Play'), fn: () => { void cloud.signIn().then(redraw); } }]);
    else k.buttons(rows, [cloud.state === 'ask' ? { label: tr('Choose a save'), fn: () => k.askCloud() } : { label: tr('Save to the cloud now'), fn: () => { void game.syncCloud().then(redraw); }, primary: false }]);
  }
  // Google asks for this button wherever the law lets players change their answer about ads
  if (game.adNet?.canChange) k.buttons(rows, [{ label: tr('Ad privacy choices'), fn: () => { void game.adNet?.changeChoice().then(ok => { if (!ok && k.scene.sys.isActive()) k.toast(tr('This cannot be opened right now. Please try again later.')); }); }, primary: false }]);
  // Apple (rule 5.1.1) and Google want the privacy policy inside the app too, not only on the store page
  k.buttons(rows, [{ label: tr('Privacy policy'), fn: () => { window.open(PRIVACY_URL, '_blank'); }, primary: false }]);
  k.line(rows, tr('Less motion applies fully the next time you enter a town.'), 20, CSS.shadow);
  k.buttons(rows, [{ label: tr('Show all tips again'), fn: () => { resetTips(game.state); game.commit(); game.save(); k.toast(tr('Every tip will come once more.'), '#4d7a45'); }, primary: false }, { label: tr('Back to menu'), fn: () => k.open({ kind: 'menu' }), primary: false }]);
  return tr('Settings');
}
