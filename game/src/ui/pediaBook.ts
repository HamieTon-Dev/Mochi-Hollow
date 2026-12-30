// The Mochipedia (owner, 2026-12-20): a book. The cover, the bookmarks and the buttons stay where they are; only the paper turns.
// Tap a corner button or a bookmark, or pull a page over with a finger. Upright shows one page, sideways two.
import { dateLocale, tr } from '../core/i18n.ts';
import { STAR_SPECIES } from '../data/species.ts';
import { READER_GECKO } from '../data/roster.ts';
import { raritySymbol, zoneSymbol } from './symbols.ts';
import { FAMILY_NAMES } from '../data/families.ts';
import Phaser from 'phaser';
import { game } from '../game/service.ts';
import { BIOMES, biomeDef } from '../data/biomes.ts';
import { RARITIES } from '../data/rarity.ts';
import { WINTER } from '../data/winter.ts';
import { LANDS } from '../data/lands.ts';
import { FRACTAL, FRACTAL_HOLIDAY, FRACTAL_RARITIES, FRACTAL_SPECIES, FRACTAL_WORK } from '../data/fractal.ts';
import { fractalOpen } from '../game/fractal.ts';
import { chapterOf, LAND_BOOK, landPedia, pediaFor, pediaStats, winterPedia, type PediaEntry } from '../game/goals.ts';
import { bend, bookPages, entriesOf, pageOf, PER_PAGE, type Page } from '../game/book.ts';
import { loadSettings, view as sizes } from '../core/settings.ts';
import { freePets, idleKey, petFitScale, petOriginY, petReady, PIXEL_PETS, portraitKey, preparePixelArt, queuePixelPets, queuePortraits } from '../core/pixelMochi.ts';
import { coins as fmt } from './format.ts';
import { fitText, markFrame, type Box } from './fit.ts';
import { C, CSS, FONT, makeButton, type Button } from './theme.ts';

/** One page, in book units. */
export const PW = 640, PH = 664;
const STRIPS = 30;
/** ms: one sheet, and the wait between sheets when several fly over. */
const TURN = 620, NEXT_LEAF = 110;
export const INK = CSS.plum;
const PAPER = 0xfffaee, COVER = 0x8d6480, COVER_DARK = 0x6d4a63, GOLD = 0xe9c46f;
/** Bookmark colours, one per biome in map order. */
export const RIBBON = [0xb9e1ae, 0xf8c9d4, 0xf8d98c, 0xa9d8f0, 0xcdbdf0, 0xffc79a, 0x9f98ee];
/** The chapters: every biome, then the Mochi of the adventure lands. */
const CHAPTERS = [...BIOMES.map(b => ({ id: b.id, name: b.name })), { id: LAND_BOOK, name: tr('Adventure') }];
const titleOf = (id: string) => id === LAND_BOOK ? tr('Adventure Mochi') : id === FRACTAL.id ? FRACTAL.name : biomeDef(id).name;
/** The hidden town has five rarities of its own, and night behind its Mochi, so that their light shows. */
const isFractal = (id: string) => id === FRACTAL.id, rarityOf = (biome: string, tier: number, winter = false) => isFractal(biome) ? (winter ? FRACTAL_HOLIDAY : FRACTAL_RARITIES)[tier] : RARITIES[tier], winterOf = (biome: string) => biome === LAND_BOOK ? [] : winterPedia(game.state, biome);
const NIGHT = 0x26224f;
const isStarArt = (art: string) => STAR_SPECIES.some(x => x.id === art);
/** ReaderGecko, the last of every town's Glitched Encrypted Mochi: his page says that he earns no coins. */
const isReaderArt = (art: string) => art === READER_GECKO.art;
const landAt = (e: PediaEntry): { name: string; egg: string } => isStarArt(e.art) ? { name: tr('Star eggs'), egg: '' } : LANDS.find(l => l.mochi.includes(e.art)) ?? LANDS[0];
export type BookAt = { biome: string; tier?: number; part?: number; winter?: boolean; art?: string };
export type View = { at: number } | { biome: string; winter: boolean; i: number };
type Leaf = { box: Phaser.GameObjects.Container; front: Phaser.GameObjects.Image[]; back: Phaser.GameObjects.Image[]; t: number };
type Turn = { to: View; forward: boolean; t: number; leaves: Leaf[]; keys: string[]; next: Phaser.GameObjects.Container[]; tween?: Phaser.Tweens.Tween };
export const isFriend = (v: View): v is Exclude<View, { at: number }> => 'i' in v;
const hex = (tier: number, biome = '') => Phaser.Display.Color.HexStringToColor(rarityOf(biome, tier).color).color;
const day = (t: number) => new Date(t * 1000).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short', year: 'numeric' });
let serial = 0;

export type BookHost = { close(): void; tap(): void; rustle(): void; audit(): void; /** Mochi whose pictures are needed outside of the book too. */ alive?: () => string[]; /** Opens the Duplicate Mochis window. Only the Mochipedia has it: the button lives on this screen (owner, 2026-12-22). */ twins?: () => void };
export class PediaBook {
  readonly w: number; readonly h: number; readonly spread: boolean;
  /** One page. */ protected pw = PW; protected ph = PH;
  protected scene: Phaser.Scene; protected host: BookHost;
  protected root!: Phaser.GameObjects.Container; protected paper!: Phaser.GameObjects.Container; protected edges!: Phaser.GameObjects.Graphics; protected shade!: Phaser.GameObjects.Graphics;
  protected pages: Page[]; protected view: View; protected open: Phaser.GameObjects.Container[] = []; protected turn: Turn | null = null; protected wait = 0;
  protected prev!: Button; protected next!: Button; protected mid!: Button; protected marks: Phaser.GameObjects.Container[] = []; protected top = 0;
  protected drag: { x: number; y: number; on: boolean; from: number } | null = null; protected moved = false; protected gone = false;
  constructor(scene: Phaser.Scene, spread: boolean, host: BookHost, start: BookAt) {
    this.scene = scene; this.spread = spread; this.host = host;
    [this.pw, this.ph] = this.pageSize(); this.w = spread ? 2 * this.pw + 228 : 700; this.h = this.ph + this.headRoom() + (spread ? 84 : 160);
    this.pages = this.makePages(); this.view = this.find(start);
  }
  /** Where the book is open now, to open it there again after the phone was turned. */
  get place(): BookAt { const v = this.view; if (isFriend(v)) return { biome: v.biome, winter: v.winter, art: this.list(v)[v.i].art }; const p = this.pages[v.at]; return p.kind === 'list' ? { biome: p.biome, tier: p.tier, part: p.part, winter: p.winter } : { biome: p.biome }; }
  // ---- what another book may do in its own way (ui/cardBook.ts)
  protected pageSize(): [number, number] { return [PW, PH]; }
  /** Height above the bookmarks, and where these stand. */
  protected headRoom(): number { return this.spread ? 4 : 84; }
  protected markRow(): { x: number; w: number } { const w = (this.spread ? this.pw : this.pw / 2) * 2 - 24; return { x: -w / 2, w }; }
  protected cover(g: Phaser.GameObjects.Graphics, cx: number, cy: number, ch: number): void {
    g.fillStyle(C.plumDeep, 0.35).fillRoundedRect(-cx, cy + 10, cx * 2, ch, 30).fillStyle(COVER, 1).fillRoundedRect(-cx, cy, cx * 2, ch, 30).lineStyle(5, C.plum, 1).strokeRoundedRect(-cx, cy, cx * 2, ch, 30);
    g.lineStyle(3, GOLD, 0.9).strokeRoundedRect(-cx + 9, cy + 9, cx * 2 - 18, ch - 18, 22);
  }
  protected header(panel: Phaser.GameObjects.Container, cx: number, y0: number, g: Phaser.GameObjects.Graphics): number {
    if (this.spread) return y0 + 50; g.fillStyle(COVER_DARK, 0.55).fillRoundedRect(-cx + 22, y0 + 18, 520, 62, 18);
    if (this.host.twins) {   // the Mochipedia: the count stands under the name, and the Duplicate Mochis button beside the two
      panel.add(this.text(-cx + 40, y0 + 36, this.bookName(), 27, '#fff0cf', { w: 230, h: 34 }, FONT.display).setOrigin(0, 0.5));
      panel.add(this.text(-cx + 40, y0 + 66, this.total(), 16, '#fff0cf', { w: 230, h: 20 }).setOrigin(0, 0.5));
      panel.add(makeButton(this.scene, -cx + 409, y0 + 49, 250, 50, tr('Duplicate Mochis'), () => { this.host.tap(); this.host.twins?.(); }, true, 22));
      return y0 + 49;
    }
    panel.add(this.text(-cx + 40, y0 + 49, this.bookName(), 34, '#fff0cf', { w: 220, h: 46 }, FONT.display).setOrigin(0, 0.5));
    panel.add(this.text(-cx + 526, y0 + 49, this.total(), 20, '#fff0cf', { w: 240, h: 30 }).setOrigin(1, 0.5)); return y0 + 49;
  }
  /** Lies over the paper: nothing here, rings in a binder. */
  protected over(_panel: Phaser.GameObjects.Container): void {}
  protected bookName(): string { return tr('Mochipedia'); }
  protected allName(): string { return tr('All Mochi'); }
  protected chapters(): { id: string; name: string }[] { return fractalOpen(game.state) ? [...CHAPTERS, { id: FRACTAL.id, name: tr('Fractal') }] : CHAPTERS; }
  protected makePages(): Page[] { return bookPages(game.state, this.spread); }
  protected onPage(p: Page): PediaEntry[] { return entriesOf(game.state, p); }
  protected list(v: { biome: string; winter: boolean }): PediaEntry[] { return v.winter ? winterPedia(game.state, v.biome) : chapterOf(game.state, v.biome); }
  protected find(a: BookAt): View {
    if (a.art) { if (landPedia(game.state).some(e => e.art === a.art)) a = { ...a, biome: LAND_BOOK }; const cold = winterOf(a.biome).findIndex(e => e.art === a.art), i = cold >= 0 ? cold : chapterOf(game.state, a.biome).findIndex(e => e.art === a.art); if (i >= 0) return { biome: a.biome, winter: cold >= 0, i }; }
    const at = this.pages.findIndex(p => p.biome === a.biome && (a.tier === undefined && !a.winter ? p.kind === 'contents' : p.kind === 'list' && p.winter === !!a.winter && (a.winter || p.tier === a.tier) && p.part === Math.min(a.part ?? 0, p.parts - 1)));
    return { at: this.even(Math.max(0, at)) };
  }
  protected even(i: number): number { return this.spread ? i - i % 2 : i; }

  // ------------------------------------------------------------ the cover and its buttons
  build(panel: Phaser.GameObjects.Container): void {
    const { scene: sc, spread, w: W, h: H } = this, half = spread ? this.pw : this.pw / 2, y0 = -H / 2; this.root = panel;
    const tabs = y0 + this.headRoom(), tabH = 60; this.top = tabs + tabH - 4;
    const g = sc.add.graphics(), cx = half + (spread ? 24 : 28), cy = spread ? this.top - 16 : y0, ch = H / 2 - cy;
    this.cover(g, cx, cy, ch);
    g.setInteractive(new Phaser.Geom.Rectangle(-cx, cy, cx * 2, ch), Phaser.Geom.Rectangle.Contains); panel.add(g);
    const shutY = this.header(panel, cx, y0, g);
    // bookmarks: behind the paper, so their feet are tucked in
    const n = this.chapters().length, row = this.markRow(), tw = row.w / n;
    this.chapters().forEach((b, i) => {
      const box = sc.add.container(row.x + tw * (i + 0.5), tabs), mark = sc.add.graphics(), sym = zoneSymbol(sc, b.id, 22)?.setPosition(-tw / 2 + 13, 7), t = this.text(sym ? 6 : 0, 24, b.name, 19, INK, { w: tw - (sym ? 34 : 20), h: 42, wrap: true }).setOrigin(0.5).setAlign('center');
      const hit = sc.add.zone(0, 28, tw, 62).setInteractive({ useHandCursor: true }); hit.on('pointerup', () => { if (this.free()) { this.host.tap(); this.go(this.find({ biome: b.id })); } });
      box.add([mark, t, ...(sym ? [sym] : []), hit]); box.setData('mark', mark); this.marks.push(box); panel.add(box);
    });
    this.edges = sc.add.graphics(); this.paper = sc.add.container(0, 0); this.shade = sc.add.graphics(); panel.add([this.edges, this.paper]); this.over(panel);
    const btn = (x: number, y: number, w: number, h: number, s: string, fn: () => void, size: number, main = false) => { const b = makeButton(sc, x, y, w, h, s, () => { this.host.tap(); fn(); }, main, size); panel.add(b); return b; };
    if (spread) {
      const sx = W / 2 - 42; btn(sx, shutY, 78, 72, '✕', () => this.host.close(), 30);
      this.prev = btn(-sx, 60, 78, 120, '‹', () => this.step(-1), 46); this.next = btn(sx, 60, 78, 120, '›', () => this.step(1), 46); this.mid = btn(-sx, shutY, 78, 72, '☰', () => this.back(), 26, true);
      // Duplicate Mochis, in the left column under the arrow: two short lines, because the column is narrow
      if (this.host.twins) btn(-sx, 214, 82, 116, '', () => this.host.twins?.(), 16, true).addAt(this.text(0, -2, tr('Duplicate\nMochis'), 16, CSS.plum, { w: 72, h: 70 }).setOrigin(0.5).setAlign('center'), 1);
    } else {
      const by = H / 2 - 50; btn(cx - 56, shutY, 68, 60, '✕', () => this.host.close(), 26);
      this.prev = btn(-220, by, 190, 68, tr('‹ Prev'), () => this.step(-1), 25); this.mid = btn(0, by, 220, 68, tr('Contents'), () => this.back(), 24, true); this.next = btn(220, by, 190, 68, tr('Next ›'), () => this.step(1), 25);
    }
    sc.input.on('pointerdown', this.down, this); sc.input.on('pointermove', this.move, this); sc.input.on('pointerup', this.up, this);
    panel.once(Phaser.GameObjects.Events.DESTROY, () => { this.gone = true; sc.input?.off('pointerdown', this.down, this); sc.input?.off('pointermove', this.move, this); sc.input?.off('pointerup', this.up, this); this.turn?.tween?.stop(); for (const k of this.turn?.keys ?? []) if (sc.textures?.exists(k)) sc.textures.remove(k); });
    this.settle(); this.need(this.view, () => { if (!this.turn) this.settle(); });
  }
  protected total(): string { const all = BIOMES.flatMap(b => pediaFor(game.state, b.id)); return tr`${all.filter(e => e.hatched).length} of ${all.length} found`; }
  protected text(x: number, y: number, s: string, size: number, color: string, box: Box, font: string = FONT.body): Phaser.GameObjects.Text {
    return fitText(this.scene.add.text(x, y, s, { fontFamily: font, fontSize: `${size * sizes.text}px`, color, fontStyle: 'bold' }), box);
  }
  protected free(): boolean { return !this.moved && !this.gone; }

  // ------------------------------------------------------------ going to a page
  /** Contents of this chapter; from a Mochi's own page back to its list. */
  protected back(): void { const v = this.view; if (isFriend(v)) this.go({ at: this.even(pageOf(this.pages, v.biome, v.winter, v.i)) }); else this.go(this.find({ biome: this.pages[v.at].biome })); }
  protected beside(dir: number): View | null {
    const v = this.view; if (isFriend(v)) { const i = v.i + dir; return i >= 0 && i < this.list(v).length ? { ...v, i } : null; }
    const at = v.at + dir * (this.spread ? 2 : 1); return at >= 0 && at < this.pages.length ? { at } : null;
  }
  protected step(dir: number): void { this.finish(); const to = this.beside(dir); if (to) this.go(to); }
  /** Later in the book? A Mochi's own page lies behind its list. */
  protected order(v: View): number { return isFriend(v) ? pageOf(this.pages, v.biome, v.winter, v.i) + 0.5 + v.i / 1e4 : v.at; }
  protected go(to: View): void {
    this.finish(); if (this.order(to) === this.order(this.view)) return;
    const me = ++this.wait, run = () => { if (this.gone || me !== this.wait) return; this.begin(to); this.play(1); };
    if (this.need(to, () => run())) return run();
    this.scene.time.delayedCall(700, () => { if (me === this.wait && !this.turn) { run(); } });   // a slow phone still turns the page; the pictures follow
  }
  /** Loads the pictures of a page. True when they are there; else `then` runs once they are. */
  protected need(v: View, then: () => void): boolean {
    const drawn = (art: string) => art in PIXEL_PETS;   // a card may show something else than a Mochi (the Star Egg)
    const e = isFriend(v) ? this.list(v)[v.i] : null, pet = e && drawn(e.art) && (e.hatched || v && 'winter' in v && v.winter) ? e.art : null;
    const keys = (e ? [e.art] : this.shownPages(v as { at: number }).flatMap(p => this.onPage(p)).map(x => x.art)).filter(drawn), sc = this.scene;
    const ok = () => pet ? petReady(sc, pet) : keys.every(k => sc.textures.exists(portraitKey(k)));
    if (pet) queuePixelPets(sc, [pet]); else queuePortraits(sc, keys);
    if (ok()) { if (pet) preparePixelArt(sc, [pet]); return true; }
    sc.load.once(Phaser.Loader.Events.COMPLETE, () => { if (this.gone || !ok()) return; if (pet) preparePixelArt(sc, [pet]); then(); if (!this.turn && this.order(v) === this.order(this.view)) this.settle(); });
    if (!sc.load.isLoading()) sc.load.start();
    return false;
  }
  protected shownPages(v: { at: number }): Page[] { return this.pages.slice(v.at, v.at + (this.spread ? 2 : 1)); }

  // ------------------------------------------------------------ the pages
  /** Draws the pages of a view: left and right when two lie open, else one. */
  protected draw(v: View): Phaser.GameObjects.Container[] {
    const n = this.spread ? 2 : 1;
    return Array.from({ length: n }, (_, k) => {
      const right = !this.spread || k === 1, box = this.scene.add.container(this.spread && k === 0 ? -this.pw : this.spread ? 0 : -this.pw / 2, this.top); this.paper.add(box); this.sheet(box, right);
      if (isFriend(v)) this.friend(box, v, k); else { const p = this.pages[v.at + k]; if (p) this.page(box, p, v.at + k); }
      return box;
    });
  }
  protected sheet(box: Phaser.GameObjects.Container, right: boolean): void {
    const g = this.scene.add.graphics().fillStyle(PAPER, 1).fillRect(0, 0, this.pw, this.ph), d = 0x9a7a5c;
    if (right) g.fillGradientStyle(d, PAPER, d, PAPER, 0.42, 0, 0.42, 0).fillRect(0, 0, 46, this.ph); else g.fillGradientStyle(PAPER, d, PAPER, d, 0, 0.42, 0, 0.42).fillRect(this.pw - 46, 0, 46, this.ph);
    g.lineStyle(2, 0xdcc9a4, 0.9).strokeRect(1, 1, this.pw - 2, this.ph - 2); markFrame(g, 0, 0, this.pw, this.ph, 6); box.add(g);
  }
  protected page(box: Phaser.GameObjects.Container, p: Page, no: number): void {
    const s = game.state, lands = p.biome === LAND_BOOK, def = { name: titleOf(p.biome) }, add = <T extends Phaser.GameObjects.GameObject>(o: T): T => { box.add(o); return o; }, all = chapterOf(s, p.biome), found = (l: PediaEntry[]) => l.filter(e => e.hatched).length;
    add(this.text(this.pw / 2, this.ph - 19, `${no + 1}`, 17, CSS.shadow, { w: 60, h: 24 }).setOrigin(0.5));
    if (p.kind === 'end') { add(this.text(this.pw / 2, this.ph / 2, tr`The end of ${def.name}`, 30, CSS.hollow, { w: this.pw - 120, h: 60 }, FONT.display).setOrigin(0.5)); return; }
    if (p.kind === 'contents') {
      add(this.text(this.pw / 2, 48, def.name, 44, CSS.hollow, { w: this.pw - 100, h: 60 }, FONT.display).setOrigin(0.5));
      add(this.text(this.pw / 2, 92, tr`${found(all)} of ${all.length} Mochi found${this.spread ? tr` · all towns: ${this.total()}` : ''}`, 21, CSS.mochi, { w: this.pw - 90, h: 28 }).setOrigin(0.5));
      const bar = add(this.scene.add.graphics()), bw = 420, x0 = (this.pw - bw) / 2; bar.fillStyle(C.plumDeep, 0.16).fillRoundedRect(x0, 114, bw, 12, 6).fillStyle(C.honey, 1).fillRoundedRect(x0, 114, Math.max(12, bw * found(all) / all.length), 12, 6);
      const winter = winterOf(p.biome), rows = lands ? LANDS.map((l, i) => { const of = all.filter(e => l.mochi.includes(e.art)); return { name: l.name, color: RIBBON[i], tier: undefined as number | undefined, l: of, at: { biome: p.biome, tier: 0, part: Math.floor(i * 4 / PER_PAGE) } as BookAt }; }).concat([{ name: tr('Star Mochi'), color: 0xf2b632, tier: undefined, l: all.filter(e => isStarArt(e.art)), at: { biome: p.biome, tier: 0, part: Math.floor(LANDS.length * 4 / PER_PAGE) } as BookAt }]) : [...(isFractal(p.biome) ? FRACTAL_RARITIES : RARITIES).map((r, t) => ({ name: r.name, color: hex(t, p.biome), tier: (isFractal(p.biome) ? undefined : t) as number | undefined, l: all.filter(e => e.tier === t), at: { biome: p.biome, tier: t } as BookAt })), ...(winter.length ? [{ name: tr('Winter Mochi'), color: 0x8fd0ff, tier: undefined as number | undefined, l: winter, at: { biome: p.biome, winter: true } as BookAt }] : [])].filter(r => r.l.length);
      if (lands) add(this.text(this.pw / 2, 560, tr('They hatch only from the eggs of the adventure lands. The sign in every land tells you how to earn them.'), 21, CSS.shadow, { w: this.pw - 120, h: 84, wrap: true }).setOrigin(0.5).setAlign('center'));
      const cw = 274, rh = 62, x1 = [36, this.pw - 36 - cw], per = Math.ceil(rows.length / 2);
      rows.forEach((r, i) => {
        const x = x1[Math.floor(i / per)], y = 146 + (i % per) * (rh + 6), row = add(this.scene.add.graphics()), to = this.find(r.at), n = isFriend(to) ? 0 : this.pages.findIndex(q => q.kind === 'list' && q.biome === p.biome && q.winter === !!r.at.winter && (q.winter || q.tier === r.at.tier) && q.part === (r.at.part ?? 0)) + 1;
        row.fillStyle(0xffffff, 0.85).fillRoundedRect(x, y, cw, rh, 16).lineStyle(3, r.color, 1).strokeRoundedRect(x, y, cw, rh, 16); const sym = r.tier === undefined ? null : raritySymbol(this.scene, r.tier, 26); if (sym) add(sym.setPosition(x + 24, y + rh / 2)); else row.fillStyle(r.color, 1).fillCircle(x + 24, y + rh / 2, 9); markFrame(row, x, y, cw, rh, 2);
        add(this.text(x + 44, y + 18, r.name, 20, INK, { w: 150, h: 26 }).setOrigin(0, 0.5)); add(this.text(x + 44, y + 43, tr`${found(r.l)} of ${r.l.length} found`, 16, CSS.shadow, { w: 150, h: 22 }).setOrigin(0, 0.5));
        add(this.text(x + cw - 16, y + rh / 2, tr`page ${n}`, 16, CSS.hollow, { w: 66, h: 22 }).setOrigin(1, 0.5));
        this.touch(box, x, y, cw, rh, () => this.go(this.find(r.at)));
      });
      return;
    }
    const list = entriesOf(s, p), mine = p.winter ? winterPedia(s, p.biome) : lands ? all : all.filter(e => e.tier === p.tier), color = p.winter ? 0x8fd0ff : lands ? RIBBON[5] : hex(p.tier, p.biome), head = add(this.scene.add.graphics());
    head.fillStyle(color, 0.45).fillRoundedRect(26, 16, this.pw - 52, 48, 16); markFrame(head, 26, 16, this.pw - 52, 48, 2);
    const sym = p.winter || lands || isFractal(p.biome) ? null : raritySymbol(this.scene, p.tier, 30); if (sym) add(sym.setPosition(52, 40));
    add(this.text(sym ? 76 : 44, 40, p.winter ? tr('Winter Mochi') : lands ? tr('Adventure Mochi') : rarityOf(p.biome, p.tier).name, 27, INK, { w: sym ? 180 : 200, h: 38 }, FONT.display).setOrigin(0, 0.5));
    add(this.text(this.pw - 44, 40, tr`${found(mine)} of ${mine.length} found${p.parts > 1 ? tr` · ${p.part + 1} of ${p.parts}` : ''}`, 19, INK, { w: 230, h: 28 }).setOrigin(1, 0.5));
    const cols = 5, gap = 8, w = (this.pw - 52 - gap * (cols - 1)) / cols, h = 131;
    list.forEach((e, i) => {
      const x = 26 + (i % cols) * (w + gap), y = 76 + Math.floor(i / cols) * (h + gap), on = e.hatched > 0, g = add(this.scene.add.graphics());
      g.fillStyle(on ? 0xffffff : 0xeadfc8, on ? 0.95 : 0.6).fillRoundedRect(x, y, w, h, 16); if (on && isFractal(e.biome)) g.fillStyle(NIGHT, 1).fillRoundedRect(x + 4, y + 4, w - 8, h - 32, 12); g.lineStyle(4, hex(e.tier, e.biome), on ? 1 : 0.4).strokeRoundedRect(x, y, w, h, 16); markFrame(g, x, y, w, h, 2);
      const two = on && e.name.length > 13 && e.name.includes(' '); this.picture(box, e, x + w / 2, y + h - (two ? 42 : 31), two ? 80 : 88);
      add(this.text(x + w / 2, y + h - (two ? 22 : 16), on ? e.name : '???', two ? 15 : 16, on ? INK : CSS.shadow, two ? { w: w - 8, h: 37, wrap: true } : { w: w - 10, h: 22 }).setOrigin(0.5));
      this.touch(box, x, y, w, h, () => this.go({ biome: p.biome, winter: p.winter, i: p.from + i }));
    });
  }
  protected picture(box: Phaser.GameObjects.Container, e: PediaEntry, x: number, feet: number, h: number, big = false): void {
    if (!this.scene.textures.exists(portraitKey(e.art))) { box.add(this.scene.add.circle(x, feet - h / 2, h * 0.22, C.plum, 0.12)); return; }
    const im = this.scene.add.sprite(x, feet, portraitKey(e.art)).setOrigin(0.5, petOriginY(e.art)).setScale(petFitScale(e.art, h, 2.4)), snow = big && (e.biome === LAND_BOOK || winterOf(e.biome).some(q => q.art === e.art));
    if (!e.hatched && !snow) im.setTint(C.plum).setTintMode(Phaser.TintModes.FILL).setAlpha(0.45);
    else if (big && !loadSettings().reduceMotion && petReady(this.scene, e.art) && this.scene.anims.exists(idleKey(e.art))) im.play(idleKey(e.art));
    box.add(im);
  }
  protected touch(box: Phaser.GameObjects.Container, x: number, y: number, w: number, h: number, fn: () => void): void {
    const hit = this.scene.add.zone(x + w / 2, y + h / 2, w, h).setInteractive({ useHandCursor: true }); hit.on('pointerup', () => { if (this.free() && !this.turn) { this.host.tap(); fn(); } }); box.add(hit);
  }
  /** A Mochi's own page. Two open pages: the picture left, its story right. */
  protected friend(box: Phaser.GameObjects.Container, v: Exclude<View, { at: number }>, k: number): void {
    const s = game.state, e = this.list(v)[v.i], r = rarityOf(e.biome, e.tier, v.winter), space = isFractal(e.biome), two = this.spread, name = e.hatched || v.winter ? e.name : tr('Unknown Mochi'), land = e.biome === LAND_BOOK ? landAt(e) : null, where = land ? land.name : space ? FRACTAL.name : biomeDef(e.biome).name;
    const add = (y: number, t: string, size: number, color: string, h = 30, font?: string) => { box.add(this.text(this.pw / 2, y, t, size, color, { w: this.pw - 96, h, wrap: h > 40 }, font).setOrigin(0.5).setAlign('center')); };
    const pic = (y: number, size: number) => { const g = this.scene.add.graphics().fillStyle(space && e.hatched ? NIGHT : hex(e.tier, e.biome), space && e.hatched ? 1 : 0.3).fillCircle(this.pw / 2, y, size * 0.62).lineStyle(5, hex(e.tier, e.biome), 0.9).strokeCircle(this.pw / 2, y, size * 0.62); box.add(g); this.picture(box, e, this.pw / 2, y + size * (space ? 0.42 : 0.48), space ? size * 0.88 : size, true); };
    const reads = isReaderArt(e.art);
    const facts: [string, string][] = e.hatched ? (() => { if (space) return [[tr('Hatched'), fmt(e.hatched)], [tr('Living with you'), fmt(e.owned)], [tr('First met'), day(e.first!)]]; const st = pediaStats(s, e), rows: [string, string][] = [[tr('Hatched'), fmt(e.hatched)], [tr('Living with you'), fmt(e.owned)], [tr('First met'), day(e.first!)], [tr('Earns together'), tr`${fmt(st.total)} coins/hour`], [tr('Best earner'), tr`${fmt(st.best)} coins/hour`], [tr('Jobs done'), fmt(st.jobs)], [tr('Favourite jobs'), st.loves.join(', ') || tr('None living with you right now')]]; return reads ? rows.slice(0, 3) : rows; })() : [];
    const story = (y: number, step: number) => {
      if (!facts.length) { add(y + 60, space ? (v.winter ? tr`Not found yet. It hatches only from ${r.name} eggs during the ${WINTER.name}.` : tr`Not found yet. It hatches only from ${r.name} eggs.`) : land && !land.egg ? tr('Not found yet. It hatches only from its own Star egg. Star eggs come from awards and special events.') : land ? tr`Not found yet. It hatches only from the ${land.egg} of ${land.name}, in Adventure Mode.` : v.winter ? tr`Not found yet. It hatches only from Winter eggs of ${where} during the ${WINTER.name}.` : e.family ? (RARITIES[e.tier].unlockHatcheryLevel > 1 ? tr`Not found yet. It hatches only from ${FAMILY_NAMES[e.family].name} eggs of ${where}, from hatchery level ${RARITIES[e.tier].unlockHatcheryLevel}.` : tr`Not found yet. It hatches only from ${FAMILY_NAMES[e.family].name} eggs of ${where}.`) : RARITIES[e.tier].unlockHatcheryLevel > 1 ? tr`Not found yet. ${where} eggs can hatch it from hatchery level ${RARITIES[e.tier].unlockHatcheryLevel}.` : tr`Not found yet. ${where} eggs can hatch it.`, 23, CSS.shadow, 110); return; }
      facts.forEach(([a, b], i) => { const yy = y + i * step, g = this.scene.add.graphics().lineStyle(2, 0xdcc9a4, 1).lineBetween(56, yy + step / 2, this.pw - 56, yy + step / 2); box.add([g, this.text(60, yy, a, 20, CSS.shadow, { w: 180, h: 28 }).setOrigin(0, 0.5), this.text(this.pw - 60, yy, b, 20, INK, { w: 320, h: 28 }).setOrigin(1, 0.5)]); });
      if (reads) add(y + facts.length * step + 50, tr('Earns no coins. Reads beside water and wind chimes. Builds when no other Mochi is free, and far faster than anyone else.'), 22, CSS.shadow, 110);
    };
    if (two && k === 1) { add(84, tr('About this Mochi'), 34, CSS.hollow, 48, FONT.display); story(160, 62); return; }
    pic(two ? 270 : 158, two ? 300 : 190); add(two ? 520 : 312, name, two ? 42 : 36, CSS.hollow, two ? 58 : 50, FONT.display); add(two ? 572 : 350, reads ? `${r.name} · ${where}` : tr`${r.name} · ${where} · ${fmt('production' in r ? r.production : FRACTAL_WORK.rarity[e.tier])}× coins`, 21, CSS.mochi);
    if (!two) story(394, 38);
  }

  // ------------------------------------------------------------ turning
  /** Shows the pages of this view, lying still. */
  protected settle(): void {
    if (this.gone) return;
    for (const p of this.open) p.destroy(); this.open = this.draw(this.view); this.furniture(); this.tidy();
    // the pages before and after are fetched now, so turning never waits
    for (const d of [1, -1]) { const v = this.beside(d); if (v) this.need(v, () => {}); }
    this.host.audit();
  }
  /** The hidden town's 1,200 Mochi are drawn while the game runs. Only those on this page and the ones beside it stay in the memory (and those the player can see on the planet). */
  private tidy(): void {
    const of = (v: View | null | undefined): string[] => !v ? [] : isFriend(v) ? [this.list(v)[v.i].art] : this.shownPages(v).flatMap(p => this.onPage(p)).map(e => e.art), keep = new Set([this.view, this.beside(1), this.beside(-1)].flatMap(of).concat(this.host.alive?.() ?? []));
    freePets(this.scene, FRACTAL_SPECIES.map(x => x.id).filter(id => !keep.has(id) && this.scene.textures.exists(portraitKey(id))));
  }
  /** What tells where in the book we are: page edges, bookmarks and buttons. They change in place. */
  protected furniture(): void {
    const v = this.view, friend = isFriend(v), biome = friend ? v.biome : this.pages[v.at].biome, part = Math.min(1, this.order(v) / this.pages.length), half = this.spread ? this.pw : this.pw / 2, g = this.edges.clear();
    // the thickness of the paper on both sides follows the place in the book
    const pile = (side: number, n: number) => { for (let i = n; i >= 1; i--) g.fillStyle(i % 2 ? 0xf1e4c6 : 0xe0cfa8, 1).fillRect(side > 0 ? half - 4 : -half - i * 3 + 4 - 4, this.top + 3 + i, 4 + i * 3, this.ph - 1); };
    pile(1, Math.max(1, Math.round(5 * (1 - part)))); if (this.spread) pile(-1, Math.round(5 * part));
    this.marks.forEach((m, i) => {
      const on = this.chapters()[i].id === biome, tw = this.markRow().w / this.marks.length - 8, mk = m.getData('mark') as Phaser.GameObjects.Graphics; m.y = -this.h / 2 + this.headRoom() + (on ? 0 : 7);
      mk.clear().fillStyle(RIBBON[i % RIBBON.length], 1).fillRoundedRect(-tw / 2, 0, tw, 70, 14).lineStyle(on ? 5 : 3, C.plum, on ? 1 : 0.6).strokeRoundedRect(-tw / 2, 0, tw, 70, 14); m.setAlpha(on ? 1 : 0.86);
    });
    this.prev.setEnabled(!!this.beside(-1)); this.next.setEnabled(!!this.beside(1)); this.mid.setEnabled(friend || this.pages[v.at].kind !== 'contents');
    if (!this.spread) this.mid.setLabel(friend ? this.allName() : tr('Contents'));
  }
  protected snap(box: Phaser.GameObjects.Container | null, keys: string[]): string {
    const m = this.root.getWorldTransformMatrix(), q = Phaser.Math.Clamp(m.scaleX, 0.5, 1.5), key = `book_${serial++}`, w = Math.ceil(this.pw * q), h = Math.ceil(this.ph * q), tex = this.scene.textures.addDynamicTexture(key, w, h)!; keys.push(key);
    let own = box; if (!own) { own = this.scene.add.container(0, 0); this.sheet(own, false); }
    const { x, y } = own, was = own.visible; own.setVisible(true).setPosition(0, 0).setScale(q); tex.draw(own); tex.render(); own.setPosition(x, y).setScale(1).setVisible(was); if (!box) own.destroy();
    for (let i = 0; i < STRIPS; i++) { const a = Math.round(i * w / STRIPS), b = Math.round((i + 1) * w / STRIPS); tex.add(`s${i}`, 0, a, 0, b - a, h); }
    return key;
  }
  protected leaf(front: string, back: string): Leaf {
    const box = this.scene.add.container(this.spread ? 0 : -this.pw / 2, this.top + this.ph / 2), row = (k: string) => Array.from({ length: STRIPS }, (_, i) => this.scene.add.image(0, 0, k, `s${i}`).setOrigin(0, 0.5));
    const f = row(front), b = row(back).reverse(); for (let i = 0; i < STRIPS; i++) box.add([f[i], b[i]]); this.paper.add(box); return { box, front: f, back: b, t: 0 };
  }
  /** Lays the new pages under the old ones and takes a picture of the paper that will move. */
  protected begin(to: View): void {
    const forward = this.order(to) > this.order(this.view), next = this.draw(to), keys: string[] = [], old = this.open, two = this.spread;
    // front: what faces up while the sheet lies on the right; back: what shows once it is over
    const [low, high] = forward ? [old, next] : [next, old], front = this.snap(low[two ? 1 : 0], keys), back = this.snap(two ? high[0] : null, keys);
    const far = !isFriend(to) && !isFriend(this.view) && Math.abs(to.at - this.view.at) > (two ? 2 : 1) && !loadSettings().reduceMotion, leaves: Leaf[] = [];
    if (far) { const plain = this.snap(null, keys); leaves.push(this.leaf(front, plain), this.leaf(plain, plain), this.leaf(plain, back)); } else leaves.push(this.leaf(front, back));
    if (two) { low[0].setVisible(true); low[1].setVisible(false); high[0].setVisible(false); high[1].setVisible(true); } else { low[0].setVisible(false); high[0].setVisible(true); }
    this.shade = this.scene.add.graphics(); this.paper.addAt(this.shade, this.paper.getIndex(leaves[0].box));
    this.turn = { to, forward, t: 0, leaves, keys, next }; this.pose(0);
  }
  /** t: 0 not turned yet, 1 over. */
  protected pose(t: number): void {
    const u = this.turn; if (!u) return; u.t = t; const g = this.shade.clear(), n = u.leaves.length, lag = n > 1 ? 0.22 : 0, span = 1 - lag * (n - 1), k0 = this.ph / u.leaves[0].front[0].frame.height, spine = this.spread ? 0 : -this.pw / 2;
    u.leaves.forEach((l, i) => {
      const own = Phaser.Math.Clamp((t - lag * (u.forward ? i : n - 1 - i)) / span, 0, 1); l.t = u.forward ? own : 1 - own;
      bend(l.t, this.pw, STRIPS).forEach((s, j) => {
        const x = Math.min(s.x0, s.x1), w = Math.abs(s.x1 - s.x0), f = l.front[j], b = l.back[j], im = s.back ? b : f; (s.back ? f : b).setVisible(false);
        im.setVisible(w > 0.05).setX(x - 0.4).setScale((w + 0.8) / im.frame.width, k0 * s.tall); const c = Math.round(255 * s.light); im.setTint(c << 16 | c << 8 | c);
      });
      const e = bend(l.t, this.pw, STRIPS), edge = Math.max(...e.map(s => Math.max(s.x0, s.x1))), left = Math.min(0, ...e.map(s => Math.min(s.x0, s.x1))), dark = Math.sin(Math.PI * l.t);
      // the sheet's soft shadow on the pages below, never past the paper
      for (let q = 1; q <= 6; q++) { const r = 14 * q * dark, x0 = spine + edge, x1 = Math.min(spine + this.pw, x0 + r); if (x1 > x0) g.fillStyle(C.plumDeep, 0.05).fillRect(x0, this.top, x1 - x0, this.ph); if (this.spread && left < 0) { const y1 = Math.max(-this.pw, left - r); g.fillStyle(C.plumDeep, 0.05).fillRect(y1, this.top, left - y1, this.ph); } }
      if (!this.spread) l.box.setAlpha(1 - Phaser.Math.Clamp((l.t - 0.8) / 0.2, 0, 1));   // one page open: the sheet leaves over the spine
    });
    // on the right the first sheet lies on top, on the left the last one
    [...u.leaves.keys()].sort((a, b) => { const A = u.leaves[a].t > 0.5, B = u.leaves[b].t > 0.5; return A !== B ? (A ? 1 : -1) : A ? a - b : b - a; }).forEach(i => this.paper.bringToTop(u.leaves[i].box));
  }
  /** Lets the paper fall to one side: 1 turned, 0 back again. */
  protected play(end: 0 | 1): void {
    const u = this.turn; if (!u) return; this.host.rustle();
    if (loadSettings().reduceMotion) { this.pose(end); this.finish(end); return; }
    const from = u.t, o = { t: from }; u.tween = this.scene.tweens.add({ targets: o, t: end, duration: Math.max(160, (TURN + NEXT_LEAF * 2 * (u.leaves.length - 1)) * Math.abs(end - from)), ease: from ? 'Sine.Out' : 'Sine.InOut', onUpdate: () => { if (this.turn === u) this.pose(o.t); }, onComplete: () => { if (this.turn === u) this.finish(end); } });
  }
  protected finish(end: 0 | 1 = 1): void {
    const u = this.turn; if (!u) return; this.turn = null; u.tween?.stop(); this.shade.destroy(); for (const l of u.leaves) l.box.destroy(); for (const k of u.keys) this.scene.textures.remove(k);
    const gone = end ? this.open : u.next; if (end) { this.open = u.next; this.view = u.to; } for (const p of gone) p.destroy(); for (const p of this.open) p.setVisible(true);
    this.furniture(); for (const d of [1, -1]) { const v = this.beside(d); if (v) this.need(v, () => {}); }
    this.tidy(); if (!this.need(this.view, () => {})) return; this.host.audit();
  }

  // ------------------------------------------------------------ pulling a page over with a finger
  protected local(p: Phaser.Input.Pointer): { x: number; y: number } { const o = this.root.getWorldTransformMatrix().applyInverse(p.x, p.y); return { x: o.x, y: o.y }; }
  protected down(p: Phaser.Input.Pointer): void { this.moved = false; const { x, y } = this.local(p), half = this.spread ? this.pw : this.pw / 2; if (this.turn || Math.abs(x) > half || y < this.top || y > this.top + this.ph) return; this.drag = { x, y, on: false, from: x }; }
  protected move(p: Phaser.Input.Pointer): void {
    const d = this.drag; if (!d || !p.isDown) return; const { x, y } = this.local(p), dx = x - d.x;
    if (!d.on) {
      if (Math.abs(dx) < 16 || Math.abs(dx) < Math.abs(y - d.y)) return;
      this.moved = true; const to = this.beside(dx < 0 ? 1 : -1); if (!to || this.turn) { this.drag = null; return; }
      if (!this.need(to, () => {})) { this.drag = null; this.go(to); return; }
      this.wait++; this.begin(to); d.on = true; d.from = x;
    }
    const u = this.turn; if (u) this.pose(Phaser.Math.Clamp((u.forward ? d.from - x : x - d.from) / (this.pw * 0.95), 0, 0.98));
  }
  protected up(): void { const d = this.drag; this.drag = null; if (d?.on && this.turn) this.play(this.turn.t > 0.18 ? 1 : 0); }
}
