// Mochi Cards (owner, 2026-12-21): a pastel blue binder with 9-pocket pages, like the ones card collectors use: a punched strip in three metal rings, three rows of three clear pockets, a padded stitched cover.
// The first chapter holds the packs, then every biome has its cards, rarity after rarity. Pages turn as in the Mochipedia (ui/pediaBook.ts).
import { raritySymbol } from './symbols.ts';
import Phaser from 'phaser';
import { game } from '../game/service.ts';
import { BIOMES, biomeDef } from '../data/biomes.ts';
import { RARITIES } from '../data/rarity.ts';
import { FAMILY_NAMES } from '../data/families.ts';
import { cardAward, CARD_COUNT, CARDS, PACK, packName, PRIZE_CARDS, STAR_NAME, STAR_ZONE, type Card } from '../data/cards.ts';
import { onShow } from '../game/displays.ts';
import { cardsFound, packPiles, seeCards, type PackPile } from '../game/cards.ts';
import type { PediaEntry } from '../game/goals.ts';
import type { Page } from '../game/book.ts';
import { loadSettings } from '../core/settings.ts';
import { CARD_H, CARD_W, drawCard, hexOf, packPic, pill, plateTop, SIGN_KEY } from './cardArt.ts';
import { isFriend, PediaBook, INK, RIBBON, type BookAt, type BookHost, type View } from './pediaBook.ts';
import { coins as fmt } from './format.ts';
import { C, CSS, FONT, makeButton } from './theme.ts';
import { markFrame } from './fit.ts';

export const PACK_BOOK = 'packs';
/** Pockets on a page: the classic 9-pocket page. */
export const POCKETS = 9;
/** The punched strip beside the rings. */
const STRIP = 46, EDGE = 12, BLUE = 0xa9d4f0, DEEP = 0x6fa9d6, SEAM = 0x86b8dc, STEEL = [0x5d6b80, 0xb9c6d6, 0xf4f8fc];
export type CardHost = BookHost & { /** Opens a pack. */ open(p: PackPile): void; /** Choosing a card for a display: a tapped card is the answer. */ pick?(card: string): void };
/** Cards are counted exactly: 4,986. */
const num = (n: number) => n.toLocaleString('en-US');
type Entry = PediaEntry & { card: Card };
type Box = Phaser.GameObjects.Container;

export class CardBook extends PediaBook {
  declare protected host: CardHost;
  constructor(scene: Phaser.Scene, spread: boolean, host: CardHost, start: BookAt) { super(scene, spread, host, start); }
  protected override allName(): string { return 'All cards'; }
  protected override chapters(): { id: string; name: string }[] { return [...(this.host.pick ? [] : [{ id: PACK_BOOK, name: 'Packs' }]), ...BIOMES.map(b => ({ id: b.id, name: b.name })), ...(this.deck(STAR_ZONE).length ? [{ id: STAR_ZONE, name: 'Star' }] : [])]; }
  protected override total(): string { return `${num(cardsFound(game.state))} of ${num(CARD_COUNT)} cards`; }
  private piles(): number { return this.spread ? 4 : 9; }

  // ------------------------------------------------------------ the binder
  protected override pageSize(): [number, number] { return this.spread ? [500, 664] : [640, 880]; }
  protected override headRoom(): number { return this.spread ? 62 : 186; }
  protected override markRow(): { x: number; w: number } { return this.spread ? { x: -this.pw + 318, w: 2 * this.pw - 330 } : { x: -this.pw / 2 + 12, w: this.pw - 24 }; }
  protected override cover(g: Phaser.GameObjects.Graphics, cx: number, cy0: number, ch0: number): void {
    const up = this.spread ? 0 : 62, cy = cy0 + up, ch = ch0 - up;   // the sign stands on the upper edge
    g.fillStyle(C.plumDeep, 0.35).fillRoundedRect(-cx, cy + 10, cx * 2, ch, 26).fillStyle(DEEP, 1).fillRoundedRect(-cx, cy, cx * 2, ch, 26).fillStyle(BLUE, 1).fillRoundedRect(-cx + 5, cy + 5, cx * 2 - 10, ch - 13, 22);
    g.fillStyle(0xffffff, 0.28).fillRoundedRect(-cx + 14, cy + 9, cx * 2 - 28, 16, 8).lineStyle(5, C.plum, 1).strokeRoundedRect(-cx, cy, cx * 2, ch, 26);
    // stitches along the padded edge
    const dash = (x0: number, y0: number, x1: number, y1: number) => { const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 17); for (let i = 0; i < n; i++) { const a = (i + 0.2) / n, b = (i + 0.75) / n; g.lineStyle(3, DEEP, 0.55).lineBetween(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a + 2, x0 + (x1 - x0) * b, y0 + (y1 - y0) * b + 2); g.lineStyle(3, 0xffffff, 0.95).lineBetween(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a, x0 + (x1 - x0) * b, y0 + (y1 - y0) * b); } };
    const l = -cx + 13, r = cx - 13, t = cy + 13, b = cy + ch - 15, c = 16; dash(l + c, t, r - c, t); dash(l + c, b, r - c, b); dash(l, t + c, l, b - c); dash(r, t + c, r, b - c);
  }
  protected override header(panel: Box, _cx: number, y0: number): number {
    const k = this.spread ? 1.5 : 2, sc = this.scene, x = this.spread ? -this.pw + 156 : 0, y = y0 + 48.5 * k - (this.spread ? 20 : 2), at = (key: string) => sc.add.image(x, y, key).setScale(k), lamps = [at(`${SIGN_KEY}_a`), at(`${SIGN_KEY}_b`)]; panel.add([at(SIGN_KEY), ...lamps]);
    lamps[1].setVisible(false); if (!loadSettings().reduceMotion) { const e = sc.time.addEvent({ delay: 520, loop: true, callback: () => lamps.forEach(l => l.setVisible(!l.visible)) }); lamps[0].once('destroy', () => e.remove()); }
    return this.spread ? y0 + 62 + 50 : y0 + 62 + 58;
  }
  // ------------------------------------------------------------ "New cards": the book leafs through everything new by itself (owner, 2026-12-21)
  private newBtn?: ReturnType<typeof makeButton>; private tour: { to: number; seen: number; clock: Phaser.Time.TimerEvent } | null = null; private halted = -1e9;
  private makeNew(panel: Box): void {
    if (this.host.pick) return; const s = this.spread, top = -this.h / 2, b = s ? makeButton(this.scene, -this.w / 2 + 42, this.h / 2 - 90, 78, 96, 'New\ncards', () => this.toggleTour(), true, 21) : makeButton(this.scene, -this.pw / 2 + 40, top + 49, 124, 60, 'New\ncards', () => this.toggleTour(), true, 20);
    this.newBtn = b; panel.add(b); this.showNew();
  }
  private showNew(): void { this.newBtn?.setVisible(!!this.tour || game.state.cards.fresh.length > 0); this.newBtn?.setLabel(this.tour ? 'Stop' : 'New\ncards'); }
  /** The next page with a new card, from the open one on, and round again. */
  private nextNew(): number {
    const fresh = new Set(game.state.cards.fresh), n = this.pages.length, v = this.view, from = isFriend(v) ? 0 : v.at; if (!fresh.size) return -1;
    for (let k = 0; k < n; k++) { const i = (from + k) % n; if (this.onPage(this.pages[i]).some(e => fresh.has(e.card.id))) return this.even(i); }
    return -1;
  }
  private toggleTour(): void {
    if (this.scene.time.now - this.halted < 700) return;   // this very press has just stopped it
    this.host.tap(); if (this.tour) { this.stopTour(); return; } const to = this.nextNew(); if (to < 0) return;
    this.tour = { to, seen: 0, clock: this.scene.time.addEvent({ delay: 80, loop: true, callback: () => this.onward() }) }; this.showNew(); this.go({ at: to });
  }
  /** Once a page lies open for a second, on to the next. Its cards count as seen from the moment it opens (furniture). */
  private onward(): void {
    const t = this.tour; if (!t) return; if (this.gone) { this.stopTour(); return; }
    const v = this.view; if (this.turn || isFriend(v) || v.at !== t.to) return; const now = this.scene.time.now; if (!t.seen) { t.seen = now; return; } if (now - t.seen < 1000) return;
    const next = this.nextNew(); if (next < 0 || next === t.to) { this.stopTour(); return; } t.to = next; t.seen = 0; this.go({ at: next });
  }
  private stopTour(): void { this.tour?.clock.remove(); this.tour = null; if (!this.gone) this.showNew(); }
  protected override down(p: Phaser.Input.Pointer): void { if (this.tour) { this.stopTour(); this.halted = this.scene.time.now; super.down(p); this.drag = null; this.moved = true; } else super.down(p); }

  /** Three rings hold the pages. They stay still while a page turns under them. */
  protected override over(panel: Box): void {
    this.makeNew(panel); panel.once(Phaser.GameObjects.Events.DESTROY, () => { this.tour?.clock.remove(); this.tour = null; });
    const g = this.scene.add.graphics(), x = this.spread ? 0 : -this.pw / 2 - 10, w = this.spread ? 27 : 26; panel.add(g);
    for (const f of [0.17, 0.5, 0.83]) {
      const y = this.top + this.ph * f, x0 = this.spread ? x - w : x - 6, x1 = this.spread ? x + w : x + w + 7, m = (x0 + x1) / 2, r = (x1 - x0) / 2;
      [[13, STEEL[0]], [8, STEEL[1]], [3, STEEL[2]]].forEach(([t, c], i) => { g.lineStyle(t, c, 1); g.beginPath(); for (let k = 0; k <= 12; k++) { const a = Math.PI * (1 + k / 12), px = m + Math.cos(a) * r, py = y + Math.sin(a) * 13 + 4 - (i === 2 ? 2 : 0); if (k) g.lineTo(px, py); else g.moveTo(px, py); } g.strokePath(); if (i < 2) g.fillStyle(c, 1).fillCircle(x0, y + 4, t / 2).fillCircle(x1, y + 4, t / 2); });
    }
  }
  protected override sheet(box: Box, right: boolean): void {
    const g = this.scene.add.graphics(), { pw, ph } = this, d = 0x4f86b5, sx = right ? 0 : pw - STRIP + 6;
    g.fillStyle(0xe3f2fc, 1).fillRect(0, 0, pw, ph).fillStyle(0xffffff, 0.4).fillRect(sx, 0, STRIP - 6, ph);
    if (right) g.fillGradientStyle(d, 0xe3f2fc, d, 0xe3f2fc, 0.4, 0, 0.4, 0).fillRect(0, 0, 30, ph); else g.fillGradientStyle(0xe3f2fc, d, 0xe3f2fc, d, 0, 0.4, 0, 0.4).fillRect(pw - 30, 0, 30, ph);
    const seam = right ? STRIP - 5 : pw - STRIP + 5; g.lineStyle(2, SEAM, 0.7).lineBetween(seam, 0, seam, ph).lineStyle(1, 0xffffff, 1).lineBetween(seam + 2, 0, seam + 2, ph);
    for (const f of [0.17, 0.5, 0.83]) { const x = right ? 24 : pw - 24; g.fillStyle(DEEP, 1).fillCircle(x, ph * f + 5, 9).fillStyle(0x4a7ca8, 1).fillCircle(x, ph * f + 6, 7).lineStyle(2, 0xffffff, 0.9).strokeCircle(x, ph * f + 5, 10); }
    g.lineStyle(2, SEAM, 0.9).strokeRect(1, 1, pw - 2, ph - 2); markFrame(g, 0, 0, pw, ph, 6); box.add(g);
  }
  /** The part of a page beside the punched strip. */
  private area(right: boolean): { x: number; w: number } { return { x: right ? STRIP : EDGE, w: this.pw - STRIP - EDGE }; }
  private isRight(no: number): boolean { return !this.spread || no % 2 === 1; }
  /** A printed insert behind the clear page, for lists and texts. */
  private insert(box: Box, a: { x: number; w: number }): void { box.add(this.scene.add.graphics().fillStyle(0xfffdf6, 0.96).fillRoundedRect(a.x - 2, 10, a.w + 4, this.ph - 44, 16).lineStyle(2, SEAM, 0.8).strokeRoundedRect(a.x - 2, 10, a.w + 4, this.ph - 44, 16)); }
  /** A clear pocket: `under` lies behind the card, the return value over it. */
  private pocket(x: number, y: number, w: number, h: number): [Phaser.GameObjects.Graphics, Phaser.GameObjects.Graphics] {
    const under = this.scene.add.graphics().fillStyle(0xc3dff3, 0.75).fillRect(x, y, w, h).fillStyle(0x4f86b5, 0.16).fillRect(x, y, w, 7).fillRect(x, y, 6, h), g = this.scene.add.graphics();
    // light on the plastic: one broad band and a thin one, cut to the pocket
    const band = (a: number, b: number, alpha: number) => { const s = h * 0.42, cl = (v: number) => Math.min(x + w, Math.max(x, v)); g.fillStyle(0xffffff, alpha).fillPoints([[cl(x + a * w + s), y], [cl(x + b * w + s), y], [cl(x + b * w), y + h], [cl(x + a * w), y + h]].map(([u, v]) => new Phaser.Math.Vector2(u, v)), true); };
    band(-0.18, 0.1, 0.17); band(0.18, 0.23, 0.15); band(0.62, 0.7, 0.08);
    // welded seams, and the open upper edge with its thumb notch
    g.lineStyle(4, SEAM, 0.55).strokeRect(x, y, w, h).lineStyle(1.5, 0xffffff, 0.95).strokeRect(x + 2, y + 2, w - 4, h - 4).lineStyle(3, 0xffffff, 0.9).lineBetween(x + 5, y + 5, x + w - 5, y + 5);
    g.lineStyle(2, SEAM, 0.9).beginPath().arc(x + w / 2, y + 4, 11, 0, Math.PI).strokePath(); return [under, g];
  }

  // ------------------------------------------------------------ what stands where
  protected override makePages(): Page[] {
    const out: Page[] = [], per = this.piles(), parts = Math.max(1, Math.ceil(packPiles(game.state, game.biome).length / per));
    if (!this.host.pick) for (let part = 0; part < parts; part++) out.push(part ? { kind: 'list', biome: PACK_BOOK, tier: 0, part, parts, winter: false, from: 0, to: 0 } : { kind: 'contents', biome: PACK_BOOK });
    if (this.spread && out.length % 2) out.push({ kind: 'end', biome: PACK_BOOK });
    for (const b of BIOMES) {
      const start = out.length; let from = 0; out.push({ kind: 'contents', biome: b.id });
      RARITIES.forEach((_, tier) => { const n = this.deck(b.id).filter(c => c.tier === tier).length, m = Math.ceil(n / POCKETS); for (let part = 0; part < m; part++) out.push({ kind: 'list', biome: b.id, tier, part, parts: m, winter: false, from: from + part * POCKETS, to: from + Math.min(n, (part + 1) * POCKETS) }); from += n; });
      if (this.spread && (out.length - start) % 2) out.push({ kind: 'end', biome: b.id });
    }
    // the last chapter: cards that no pack holds
    const stars = this.deck(STAR_ZONE); if (stars.length) { const start = out.length; const m = Math.ceil(stars.length / POCKETS); out.push({ kind: 'contents', biome: STAR_ZONE }); for (let part = 0; part < m; part++) out.push({ kind: 'list', biome: STAR_ZONE, tier: RARITIES.length - 1, part, parts: m, winter: false, from: part * POCKETS, to: Math.min(stars.length, (part + 1) * POCKETS) }); if (this.spread && (out.length - start) % 2) out.push({ kind: 'end', biome: STAR_ZONE }); }
    return out;
  }
  /** The cards of a biome; while choosing one for a display, only those the player has. */
  private deck(biome: string): Card[] { const l = biome === STAR_ZONE ? PRIZE_CARDS : CARDS[biome] ?? []; return this.host.pick ? l.filter(c => game.state.cards.own[c.id]) : l; }
  private entry(card: Card): Entry { const n = game.state.cards.own[card.id] ?? 0; return { art: card.art ?? '', name: card.name, biome: card.biome, tier: card.tier, hatched: n, owned: n, first: null, card }; }
  protected override list(v: { biome: string }): Entry[] { return this.deck(v.biome).map(c => this.entry(c)); }
  protected override onPage(p: Page): Entry[] { return p.kind === 'list' ? this.deck(p.biome).slice(p.from, p.to).map(c => this.entry(c)) : []; }
  protected override find(a: BookAt): View {
    if (a.art) { const i = this.deck(a.biome).findIndex(c => c.art === a.art); if (i >= 0) return { biome: a.biome, winter: false, i }; }
    return super.find({ biome: a.biome, tier: a.tier, part: a.part });
  }
  /** Cards that lie open are not new any more the next time. */
  protected override furniture(): void {
    super.furniture(); const v = this.view, on = isFriend(v) ? [this.entry(this.deck(v.biome)[v.i])] : this.shownPages(v).flatMap(p => this.onPage(p));
    if (on.length && seeCards(game.state, on.filter(e => e.hatched).map(e => e.card.id))) game.commit();
    this.showNew();
  }

  protected override page(box: Box, p: Page, no: number): void {
    const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => { box.add(o); return o; }, sc = this.scene, s = game.state, a = this.area(this.isRight(no)), mid = a.x + a.w / 2, big = !this.spread;
    if (p.kind !== 'list' || p.biome === PACK_BOOK) this.insert(box, a);
    add(this.text(mid, this.ph - 17, `${no + 1}`, 17, CSS.shadow, { w: 60, h: 24 }).setOrigin(0.5));
    if (p.biome === PACK_BOOK) { this.packs(box, p, a); return; }
    const def = p.biome === STAR_ZONE ? { name: STAR_NAME } : biomeDef(p.biome);
    if (p.kind === 'end') { add(this.text(mid, this.ph / 2, `The end of ${def.name}`, 30, CSS.hollow, { w: a.w - 40, h: 60 }, FONT.display).setOrigin(0.5)); return; }
    const all = this.deck(p.biome), found = (l: Card[]) => l.filter(c => s.cards.own[c.id]).length;
    if (p.kind === 'contents' && p.biome === STAR_ZONE) {
      add(this.text(mid, 52, STAR_NAME, big ? 46 : 38, CSS.hollow, { w: a.w - 40, h: 62 }, FONT.display).setOrigin(0.5)); add(this.text(mid, 98, this.host.pick ? 'Tap a card to put it on display' : `${num(found(all))} of ${num(all.length)} cards found`, 22, '#4f86b5', { w: a.w - 40, h: 28 }).setOrigin(0.5));
      add(this.text(mid, 190, 'Not obtained in packs. Each one is the prize of a late game award or special event, and the star on it stands for the highest rarity in the game.', 22, INK, { w: a.w - 60, h: 200, wrap: true }).setOrigin(0.5, 0));
      this.touch(box, a.x, 150, a.w, this.ph - 200, () => this.go(this.find({ biome: STAR_ZONE, tier: RARITIES.length - 1 })));
      return;
    }
    if (p.kind === 'contents') {
      add(this.text(mid, 52, def.name, big ? 46 : 38, CSS.hollow, { w: a.w - 40, h: 62 }, FONT.display).setOrigin(0.5));
      add(this.text(mid, 98, this.host.pick ? all.length ? 'Tap a card to put it on display' : 'No cards from here yet' : `${num(found(all))} of ${num(all.length)} cards found`, 22, '#4f86b5', { w: a.w - 40, h: 28 }).setOrigin(0.5)); add(this.text(mid, 126, `The whole binder: ${this.total()}`, 17, CSS.shadow, { w: a.w - 40, h: 24 }).setOrigin(0.5));
      const bw = a.w - 120, x0 = mid - bw / 2, y0 = 172, pitch = (this.ph - y0 - 46) / 6, rh = pitch - 10, cw = (a.w - 36) / 2, fresh = new Set(s.cards.fresh); add(sc.add.graphics().fillStyle(C.plumDeep, 0.14).fillRoundedRect(x0, 146, bw, 12, 6).fillStyle(DEEP, 1).fillRoundedRect(x0, 146, Math.max(12, bw * found(all) / Math.max(1, all.length)), 12, 6));
      RARITIES.forEach((r, t) => {
        const x = a.x + 12 + (t < 6 ? 0 : cw + 12), y = y0 + (t % 6) * pitch, cy = y + rh / 2, of = all.filter(c => c.tier === t), row = add(sc.add.graphics()), isNew = of.some(c => fresh.has(c.id)), end = big ? 70 : 52;
        row.fillStyle(0xffffff, 1).fillRoundedRect(x, y, cw, rh, 14).lineStyle(3, hexOf(t), 1).strokeRoundedRect(x, y, cw, rh, 14); markFrame(row, x, y, cw, rh, 2); const sym = raritySymbol(sc, t, 28); if (sym) add(sym.setPosition(x + 23, cy));
        add(this.text(x + 42, cy - 14, r.name, 20, INK, { w: cw - 48, h: 26 }).setOrigin(0, 0.5)); add(this.text(x + 42, cy + 14, this.host.pick ? of.length === 1 ? '1 card' : `${of.length} cards` : `${found(of)} of ${of.length}`, 16, CSS.shadow, { w: cw - end - 54, h: 22 }).setOrigin(0, 0.5));
        const at = this.pages.findIndex(q => q.kind === 'list' && q.biome === p.biome && q.tier === t); add(this.text(x + cw - 10, cy + 14, isNew ? 'New!' : at < 0 ? '' : `${big ? 'page' : 'p.'} ${at + 1}`, 15, isNew ? '#c4122f' : CSS.hollow, { w: end, h: 22 }).setOrigin(1, 0.5));
        if (at >= 0) this.touch(box, x, y, cw, rh, () => this.go(this.find({ biome: p.biome, tier: t })));
      });
      return;
    }
    // a 9-pocket page
    const here = this.onPage(p), tier = p.biome === STAR_ZONE ? all : all.filter(c => c.tier === p.tier), head = add(sc.add.graphics()).fillStyle(0xffffff, 0.85).fillRoundedRect(a.x + 4, 10, a.w - 8, 42, 12).fillStyle(hexOf(p.tier), 0.5).fillRoundedRect(a.x + 4, 10, a.w - 8, 42, 12); markFrame(head, a.x + 4, 10, a.w - 8, 42, 2);
    const sym = raritySymbol(sc, p.tier, 28); if (sym) add(sym.setPosition(a.x + 26, 31));
    add(this.text(a.x + 46, 31, p.biome === STAR_ZONE ? STAR_NAME : RARITIES[p.tier].name, big ? 25 : 22, INK, { w: a.w * 0.46 - 28, h: 34 }, FONT.display).setOrigin(0, 0.5)); add(this.text(a.x + a.w - 18, 31, `${found(tier)} of ${tier.length} · sheet ${p.part + 1} of ${p.parts}`, big ? 18 : 15, INK, { w: a.w * 0.46, h: 26 }).setOrigin(1, 0.5));
    const y0 = 60, ph = (this.ph - y0 - 32) / 3, pw = a.w / 3, w = Math.min(pw - 16, (ph - 18) * CARD_W / CARD_H), h = w * CARD_H / CARD_W, fresh = s.cards.fresh, shown = this.host.pick ? onShow(s) : [];
    for (let i = 0; i < POCKETS; i++) {
      const x = a.x + (i % 3) * pw, y = y0 + Math.floor(i / 3) * ph, e = here[i], [under, over] = this.pocket(x + 1, y + 1, pw - 2, ph - 3); add(under);
      if (e) {
        const c = add(drawCard(sc, e.card, w, e.hatched > 0)); c.setPosition(x + pw / 2, y + ph - 7 - h / 2); if (!e.hatched) c.setAlpha(0.8); add(over);
        if (fresh.includes(e.card.id)) add(pill(sc, x + pw / 2, y + 19, 'New!', 17, C.honey)); else if (e.hatched > 1) add(pill(sc, x + pw - 28, y + 22, `×${fmt(e.hatched)}`, 16, 0xffffff));
        if (shown.includes(e.card.id)) add(pill(sc, x + pw / 2, y + ph - 7 - h + plateTop(w) - 18, 'On display', 15, 0xbfe6b0));   // over the picture: on the name plate it covered the name
        this.touch(box, x, y, pw, ph, () => { if (this.host.pick) this.host.pick(e.card.id); else this.go({ biome: p.biome, winter: false, i: p.from + i }); });
      } else add(over);
    }
  }
  /** The packs in the bag: equal ones on one pile, each with a button to open it. */
  private packs(box: Box, p: Page, a: { x: number; w: number }): void {
    const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => { box.add(o); return o; }, sc = this.scene, all = packPiles(game.state, game.biome), n = game.state.cards.packs.length, mid = a.x + a.w / 2, per = this.piles();
    if (p.kind === 'end') {
      add(this.text(mid, 56, 'About packs', 36, CSS.hollow, { w: a.w - 40, h: 52 }, FONT.display).setOrigin(0.5));
      [`Every pack holds ${PACK.cards} cards of its biome.`, "In a rarity pack, one card is always of the pack's rarity or better.", 'Angel, Fairy and Elemental packs hold only cards of their family.', 'Swipe along the dashed line to tear a pack open.', 'Cards you have twice are kept and counted.'].forEach((t, i) => {
        const y = 136 + i * 92, x = a.x + 38; add(sc.add.graphics().fillStyle(RIBBON[i], 1).fillCircle(x, y, 22).lineStyle(3, C.plum, 1).strokeCircle(x, y, 22)); add(this.text(x, y, `${i + 1}`, 20, INK, { w: 30, h: 28 }).setOrigin(0.5)); add(this.text(x + 38, y, t, 21, INK, { w: a.w - 94, h: 80, wrap: true }).setOrigin(0, 0.5));
      });
      return;
    }
    const part = p.kind === 'list' ? p.part : 0, head = add(sc.add.graphics()).fillStyle(BLUE, 0.6).fillRoundedRect(a.x + 8, 20, a.w - 16, 48, 14); markFrame(head, a.x + 8, 20, a.w - 16, 48, 2);
    add(this.text(a.x + 24, 44, 'My packs', 27, INK, { w: a.w * 0.5, h: 38 }, FONT.display).setOrigin(0, 0.5)); add(this.text(a.x + a.w - 24, 44, n === 1 ? '1 pack' : `${fmt(n)} packs`, 19, INK, { w: a.w * 0.36, h: 28 }).setOrigin(1, 0.5));
    if (!n) { add(sc.add.image(mid, this.ph * 0.42, 'mh_c_pack_00').setScale(2.4).setTint(DEEP).setTintMode(1).setAlpha(0.25)); add(this.text(mid, this.ph * 0.68, 'You have no packs right now.', 26, INK, { w: a.w - 40, h: 40 }).setOrigin(0.5)); return; }
    const cols = this.spread ? 2 : 3, gap = 10, w = (a.w - 16 - gap * (cols - 1)) / cols, pitch = (this.ph - 78 - 40) / (per / cols), h = pitch - 10;
    all.slice(part * per, (part + 1) * per).forEach((q, i) => {
      const x = a.x + 8 + (i % cols) * (w + gap), y = 78 + Math.floor(i / cols) * pitch, cx = x + w / 2, py = y + 70, g = add(sc.add.graphics()); g.fillStyle(0xffffff, 1).fillRoundedRect(x, y, w, h, 16).lineStyle(4, hexOf(q.kind), 1).strokeRoundedRect(x, y, w, h, 16); markFrame(g, x, y, w, h, 2);
      if (q.n > 1) add(packPic(sc, q.kind, true).setPosition(cx + 9, py).setScale(this.spread ? 1.25 : 1.12).setAngle(7).setAlpha(0.75));
      add(packPic(sc, q.kind, loadSettings().reduceMotion).setPosition(cx, py).setScale(this.spread ? 1.25 : 1.12)); if (q.n > 1) add(pill(sc, x + w - 30, y + 24, `×${fmt(q.n)}`, 18, C.honey));
      add(this.text(cx, y + h - 100, packName(q.kind), 18, INK, { w: w - 12, h: 26 }).setOrigin(0.5)); add(this.text(cx, y + h - 77, biomeDef(q.biome).name, 15, CSS.shadow, { w: w - 16, h: 22 }).setOrigin(0.5));
      add(makeButton(sc, cx, y + h - 36, w - 32, 48, 'Open', () => { if (this.free()) { this.host.tap(); this.host.open(q); } }, true, 23));
    });
  }
  /** One card, large, in a pocket of its own. Two open pages: the card left, what is known about it right. */
  protected override friend(box: Box, v: Exclude<View, { at: number }>, k: number): void {
    const e = this.entry(this.deck(v.biome)[v.i]), r = RARITIES[e.tier], two = this.spread, on = e.hatched > 0, still = loadSettings().reduceMotion, a = this.area(!two || k === 1), mid = a.x + a.w / 2, fam = e.card.family;
    const pack = fam ? `${FAMILY_NAMES[fam].name} packs` : 'rarity packs';
    const facts = (y: number, step: number) => ([['Copies', on ? fmt(e.hatched) : 'none yet'], ['Rarity', r.name], ['Biome', e.biome === STAR_ZONE ? '★ Star' : biomeDef(e.biome).name], ['Found in', e.biome === STAR_ZONE ? (on ? `From ${cardAward(e.card.id) ?? 'an award'} reward` : 'Unknown') : e.card.prize ? 'An award' : pack], ['Card', `${e.card.no} of ${e.card.of}`]] as const).forEach(([n, b], i) => {
      const yy = y + i * step; box.add([this.scene.add.graphics().lineStyle(2, SEAM, 0.6).lineBetween(a.x + 16, yy + step / 2, a.x + a.w - 16, yy + step / 2), this.text(a.x + 20, yy, n, 21, CSS.shadow, { w: a.w * 0.36, h: 30 }).setOrigin(0, 0.5), this.text(a.x + a.w - 20, yy, b, 21, INK, { w: a.w * 0.54, h: 30 }).setOrigin(1, 0.5)]);
    });
    if (two && k === 1) { this.insert(box, a); box.add(this.text(mid, 84, on ? e.name : 'Not found yet', 36, CSS.hollow, { w: a.w - 40, h: 54 }, FONT.display).setOrigin(0.5)); facts(170, 66); return; }
    const w = two ? 400 : 432, h = w * CARD_H / CARD_W, y = two ? 24 : 20, pw = w + 24, ph = h + 28, [under, over] = this.pocket(mid - pw / 2, y, pw, ph);
    if (!two) box.add(this.scene.add.graphics().fillStyle(0xfffdf6, 0.96).fillRoundedRect(a.x - 2, y + ph + 8, a.w + 4, this.ph - y - ph - 18, 16));
    box.add([under, drawCard(this.scene, e.card, w, on, !still).setPosition(mid, y + ph - 10 - h / 2), over]); if (!two) facts(y + ph + 36, 42);
  }
}
