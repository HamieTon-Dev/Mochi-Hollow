// Over Fractal Meadow: its name and the coins at the top, the buttons at the bottom, and its windows: the hatchery, a hatching egg, the Mochipedia.
import { tr } from '../core/i18n.ts';
import Phaser from 'phaser';
import { idleKey, petFitScale, petOriginY, petReady, portraitKey, preparePixelArt, queuePixelPets } from '../core/pixelMochi.ts';
import { loadSettings, view } from '../core/settings.ts';
import { sfx, tapSfx } from '../core/sfx.ts';
import { biomeDef } from '../data/biomes.ts';
import { FRACTAL, FRACTAL_HATCHERY, FRACTAL_RARITIES, fracKey, fractalSpecies } from '../data/fractal.ts';
import { buyFractalEgg, fractalEggPrice, fractalFound, fractalHatchSec, fractalKinds, fractalLeft, fractalNests, fractalOpens, fractalUpgradeCost, hatchFractal, upgradeFractal } from '../game/fractal.ts';
import { game } from '../game/service.ts';
import type { Result } from '../game/economy.ts';
import { auditOverlaps, fitText, markFrame, setFitted } from '../ui/fit.ts';
import { duration, timer, withCoin } from '../ui/format.ts';
import { HatchShow } from '../ui/hatchShow.ts';
import { jelly, jellyBar, LOOK } from '../ui/jelly.ts';
import { PediaBook } from '../ui/pediaBook.ts';
import { C, card, CSS, FONT, makeButton, panel as jellyPanel, tint, type Button } from '../ui/theme.ts';
import { fracColor, fracEgg, fracEggPic } from '../world/fractalMochi.ts';
import type { FractalScene } from './FractalScene.ts';
import type { HudScene } from './HudScene.ts';

const W = 340, H = 104, HATCH = { w: 680, h: 1060 }, NIGHT = 0x26224f;
type Win = { box: Phaser.GameObjects.Container; panel: Phaser.GameObjects.Container; w: number; h: number; kind: 'hatchery' | 'egg' | 'book'; closed?: () => void };
export class FractalHud extends Phaser.Scene {
  private plate!: Phaser.GameObjects.Container; private coins!: Phaser.GameObjects.Text; private bar: { b: Button; col: number; row: number; w: number }[] = []; private shown = '';
  private win?: Win; private sig = ''; private inside?: Phaser.GameObjects.Container; private live: (() => void)[] = []; private note?: Phaser.GameObjects.Container; private last = 0;
  constructor() { super('FractalHud'); }
  private get meadow(): FractalScene { return this.scene.get('Fractal') as FractalScene; }
  /** A window is open: the planet behind it stays still. */
  get busy(): boolean { return !!this.win; }
  create(): void {
    this.shown = ''; this.win = undefined; this.inside = undefined; this.live = []; this.note = undefined; const g = this.add.graphics(); jelly(g, 0, 0, W, H, 28, tint().fill, LOOK.glass); markFrame(g, 0, 0, W, H, 6);
    this.coins = this.txt(W / 2, 74, '', 25, CSS.plum).setStroke(CSS.cream, 5); this.plate = this.add.container(0, 0, [g, fitText(this.txt(W / 2, 34, FRACTAL.name, 30, CSS.hollow, FONT.display).setStroke(CSS.cream, 5), { w: W - 30, h: 48 }), this.coins]);
    const b = (col: number, row: number, w: number, s: string, fn: () => void, main = false) => this.bar.push({ b: makeButton(this, 0, 0, w, 76, s, () => { tapSfx(this); fn(); }, main, 26), col, row, w }); this.bar = [];
    b(-165, 0, 320, tr('Hatchery'), () => this.openHatchery(), true); b(165, 0, 320, tr('Mochipedia'), () => this.openBook());
    b(-165, 1, 320, tr`Go to ${biomeDef(game.biome).name}`, () => void this.meadow.leave()); b(165, 1, 320, tr('Whole planet'), () => this.meadow.overview());
    this.layout(); this.scale.on(Phaser.Scale.Events.RESIZE, this.onResize, this); this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, this.onResize, this));
    this.update(0); this.audit('fractal');
  }
  private txt(x: number, y: number, s: string, size: number, color: string = CSS.plum, font: string = FONT.body): Phaser.GameObjects.Text { return this.add.text(x, y, s, { fontFamily: font, fontSize: `${size * view.text}px`, fontStyle: 'bold', color, align: 'center' }).setOrigin(0.5); }
  private audit(what: string): void { if (import.meta.env.DEV) this.time.delayedCall(450, () => { const hits = auditOverlaps(this); if (hits.length) console.warn(`[ui-overlap] ${what}:`, hits.map(h => `${h.a} × ${h.b}`).join(' | ')); }); }
  update(time: number): void {
    const s = withCoin(game.state.ledger.wallet.coins); if (s !== this.shown) { this.shown = s; setFitted(this.coins, s, { w: W - 40, h: 40 }); }
    if (this.win?.kind === 'hatchery' && time - this.last > 250) { this.last = time; this.fillHatchery(); for (const f of this.live) f(); }
  }
  private get edge(): { left: number; right: number; top: number; bottom: number } { return (this.scene.get('Hud') as HudScene).edge; }
  private layout(): void {
    const { width: w, height: h } = this.scale, e = this.edge, one = w > h, k = Math.min(view.ui, (w - e.left - e.right - 32) / (one ? 1320 : 660), 1.2), y = h - e.bottom - 54 * k, m = w / 2 + (e.left - e.right) / 2;
    this.plate.setScale(k).setPosition(e.left + 12, e.top + 12); for (const { b, col, row } of this.bar) b.setScale(k).setPosition(m + (one ? col + (row ? 330 : -330) : col) * k, one ? y : y - (1 - row) * 90 * k);
  }
  private onResize(): void {
    this.layout(); const w = this.win; if (!w) return;
    if (w.kind === 'book') { this.shut(); this.openBook(); return; } (w.box.list[0] as Phaser.GameObjects.Rectangle).setSize(this.scale.width, this.scale.height); w.panel.setPosition(this.scale.width / 2, this.scale.height / 2).setScale(this.fit(w.w, w.h));
  }
  /** Is this finger on a button? Then the planet stays where it is. */
  hits(p: Phaser.Input.Pointer): boolean { return !!this.win || [this.plate, ...this.bar.map(x => x.b)].some(o => o?.active && o.getBounds().contains(p.x, p.y)); }

  // ---------------------------------------------------------------- windows
  private fit(w: number, h: number): number { const e = this.edge; return Math.min(view.ui, (this.scale.width - e.left - e.right - 20) / w, (this.scale.height - e.top - e.bottom - 20) / h); }
  private open(kind: Win['kind'], w: number, h: number, ground: 'paper' | 'night' | 'none', closed?: () => void): Phaser.GameObjects.Container {
    this.shut(); const dim = this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0x0b0a22, 0.62).setOrigin(0).setInteractive(), panel = this.add.container(this.scale.width / 2, this.scale.height / 2), z = this.fit(w, h);
    if (ground !== 'none') { const g = this.add.graphics(); if (ground === 'paper') jellyPanel(g, -w / 2, -h / 2, w, h, 40, { body: 1 }); else jelly(g, -w / 2, -h / 2, w, h, 40, NIGHT, { ...LOOK.window, body: 1, shine: 0.25, edge: 0x9a8cff }); markFrame(g, -w / 2, -h / 2, w, h, 8); panel.add(g); }
    this.win = { box: this.add.container(0, 0, [dim, panel]).setDepth(100), panel, w, h, kind, closed }; panel.setScale(z); if (!loadSettings().reduceMotion) { panel.setAlpha(0); this.tweens.add({ targets: panel, alpha: 1, duration: 180 }); }
    return panel;
  }
  shut(): void { const w = this.win; if (!w) return; this.win = undefined; this.inside = undefined; this.live = []; this.sig = ''; w.box.destroy(); w.closed?.(); }
  private toast(s: string): void {
    this.note?.destroy(); const t = fitText(this.txt(0, 0, s, 26), { w: 560, h: 40 }), g = this.add.graphics(), w = t.displayWidth + 60; jelly(g, -w / 2, -32, w, 64, 30, tint().fill, { ...LOOK.window, body: 1 });
    const n = this.note = this.add.container(this.scale.width / 2, this.edge.top + 170, [g, t]).setDepth(200).setScale(Math.min(view.ui, 1)); this.tweens.add({ targets: n, alpha: 0, delay: 1700, duration: 400, onComplete: () => n.destroy() });
  }
  private act(r: Result): boolean { if (!r.ok) { this.toast(r.why); return false; } game.commit(); game.save(); this.meadow.sync(); this.sig = ''; return true; }

  openHatchery(): void { this.open('hatchery', HATCH.w, HATCH.h, 'paper'); this.sig = ''; this.fillHatchery(); this.audit('fractal hatchery'); }
  /** Draws the window anew when something in it changed; the clocks run by themselves. */
  private fillHatchery(): void {
    const win = this.win; if (!win || win.kind !== 'hatchery') return;
    const s = game.state, f = s.fractal, now = () => game.state.clock.simNow, coins = s.ledger.wallet.coins, up = f.level < FRACTAL_HATCHERY.max, can = (n: number) => coins >= n;
    const sig = [f.level, f.timer?.endsAt, f.slots.map(x => x ? `${x.id}${x.startedAt}${x.readyAt <= now()}` : '-').join(), FRACTAL_RARITIES.map((_, t) => `${can(fractalEggPrice(s, t))}${fractalEggPrice(s, t)}`).join(), can(fractalUpgradeCost(s))].join('|'); if (sig === this.sig) return;
    this.sig = sig; this.inside?.destroy(); this.live = []; const box = this.inside = this.add.container(0, 0); win.panel.add(box); const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => { box.add(o); return o; }, x0 = -HATCH.w / 2 + 30, w = HATCH.w - 60, y0 = -HATCH.h / 2;
    const press = (b: Button): Button => add(b), line = (x: number, y: number, t: string, size: number, color: string, width: number, font?: string) => add(fitText(this.txt(x, y, t, size, color, font), { w: width, h: size * 1.6 }));
    line(x0 + 6, y0 + 52, tr`Hatchery · Lv ${f.level}`, 38, CSS.hollow, 460, FONT.display).setOrigin(0, 0.5); press(makeButton(this, x0 + w - 34, y0 + 52, 68, 62, '✕', () => { tapSfx(this); this.shut(); }, false, 28));
    // the nests
    const n = f.slots.length, gap = 10, cw = Math.min(180, (w - gap * (n - 1)) / n), left = -(cw * n + gap * (n - 1)) / 2, ny = y0 + 98, nh = 186, z = Math.min(1.05, cw / 128);
    f.slots.forEach((egg, i) => {
      const x = left + i * (cw + gap), mid = x + cw / 2, g = add(this.add.graphics()), sp = egg && fractalSpecies(egg.id), done = !!egg && egg.readyAt <= now(); jelly(g, x, ny, cw, nh, 24, NIGHT, { ...LOOK.card, body: 1, shine: 0.25, edge: sp ? fracColor(sp.tier) : 0x6f68b8 }); markFrame(g, x, ny, cw, nh, 2);
      if (!egg || !sp) { line(mid, ny + nh / 2, tr('Free nest'), 21, '#b9b3e6', cw - 14); return; }
      const e = add(fracEggPic(this, mid, ny + 132, sp.tier).setScale(z)); if (!done) { const t = line(mid, ny + nh - 24, '', 21, '#f7f2ff', cw - 12); this.live.push(() => setFitted(t, timer(egg.readyAt - now()), { w: cw - 12, h: 30 })); return; }
      line(mid, ny + nh - 24, tr('Hatch!'), 23, '#ffe9a8', cw - 12); if (!loadSettings().reduceMotion) this.tweens.add({ targets: e, angle: { from: -4, to: 4 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      add(this.add.zone(mid, ny + nh / 2, cw, nh).setInteractive({ useHandCursor: true })).on('pointerup', () => { tapSfx(this); this.hatch(i); });
    });
    // the five eggs: each holds its own rarity and nothing else
    const top = ny + nh + 16, rh = 106, full = !f.slots.includes(null);
    FRACTAL_RARITIES.forEach((r, t) => {
      const y = top + t * (rh + 8), g = add(this.add.graphics()), open = fractalOpens(s, t), price = fractalEggPrice(s, t), more = fractalLeft(s, t); card(g, x0, y, w, rh, 22); g.fillStyle(NIGHT, 1).fillRoundedRect(x0 + 8, y + 8, 96, rh - 16, 18); markFrame(g, x0, y, w, rh, 2);
      add(fracEggPic(this, x0 + 56, y + rh - 18, t).setScale(0.66).setAlpha(open ? 1 : 0.45)); line(x0 + 120, y + 34, tr`${r.name} egg`, 27, CSS.plum, 270, FONT.display).setOrigin(0, 0.5);
      if (!open) { line(x0 + 120, y + 72, tr`Opens at hatchery level ${r.opens}`, 20, CSS.shadow, w - 140).setOrigin(0, 0.5); return; }
      line(x0 + 120, y + 72, tr`${fractalFound(s, t)} of ${fractalKinds(t).length} found · ${duration(fractalHatchSec(t, f.level))}`, 20, CSS.shadow, 272).setOrigin(0, 0.5);
      const b = press(makeButton(this, x0 + w - 116, y + rh / 2, 212, 72, more ? withCoin(price) : tr('All found'), () => { tapSfx(this); if (this.act(buyFractalEgg(game.state, t))) this.toast(tr('Egg is warming up…')); }, true, 25)); b.setEnabled(more && !full && can(price), more && !can(price));
    });
    // the next level
    const y = top + 5 * (rh + 8) + 12, next = f.level + 1, opens = FRACTAL_RARITIES.find(r => r.opens === next), gain = opens ? tr`Opens the ${opens.name} egg` : fractalNests(next) > fractalNests(f.level) ? tr('One more nest') : tr('Eggs hatch faster');
    if (f.timer) { const g = add(this.add.graphics()), t = line(0, y + 62, '', 24, CSS.plum, w); line(0, y + 16, tr('Hatchery · upgrading'), 24, CSS.hollow, w); const q = f.timer; this.live.push(() => { g.clear(); jellyBar(g, x0 + 20, y + 84, w - 40, 18, (now() - q.startedAt) / Math.max(1, q.endsAt - q.startedAt), C.honey); setFitted(t, tr`${timer(q.endsAt - now())} left`, { w, h: 34 }); }); }
    else if (up) { const cost = fractalUpgradeCost(s); line(0, y + 14, tr`Level ${next}: ${gain}`, 22, CSS.shadow, w); press(makeButton(this, 0, y + 70, 460, 74, tr`Upgrade · ${withCoin(cost)}`, () => { tapSfx(this); this.act(upgradeFractal(game.state)); }, true, 28)).setEnabled(can(cost), true); }
    else line(0, y + 50, tr('Your hatchery is as good as it gets'), 24, CSS.shadow, w);
    if (import.meta.env.DEV) press(makeButton(this, 0, HATCH.h / 2 - 48, 260, 46, 'Test: all ready now', () => { for (const e of f.slots) if (e) e.readyAt = now(); if (f.timer) f.timer.endsAt = now(); this.sig = ''; }, false, 18));
    for (const q of this.live) q();
  }

  /** The Mochi already lives here and is saved before the egg begins to crack. */
  private hatch(nest: number): void {
    const got = hatchFractal(game.state, nest), sp = got && fractalSpecies(got.id); if (!got || !sp) return; game.commit(); game.save();
    const p = this.open('egg', 620, 820, 'night', () => { this.meadow.sync(); }), id = sp.id, r = FRACTAL_RARITIES[sp.tier], reduce = loadSettings().reduceMotion, z = petFitScale(id, 210, 2.2);
    queuePixelPets(this, [id]); if (!this.load.isLoading()) this.load.start(); this.load.once(Phaser.Loader.Events.COMPLETE, () => preparePixelArt(this, [id])); if (petReady(this, id)) preparePixelArt(this, [id]);
    const glow = this.add.image(0, -90, fracKey('glow')).setDisplaySize(520, 520).setTint(fracColor(sp.tier)).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.45), tap = this.add.zone(0, 0, 620, 820).setInteractive({ useHandCursor: true }), hint = this.txt(0, 330, tr('Tap to skip'), 22, '#b9b3e6'); p.add([glow, tap, hint]);
    const picture = () => this.add.sprite(0, 0, portraitKey(id)).setOrigin(0.5, petOriginY(id));
    const show = new HatchShow(this, fracEgg(sp.tier), { box: p, color: fracColor(sp.tier), sound: (k, v, tune) => sfx(this, k, v, 'sound', tune ?? 0), ready: () => petReady(this, id), pet: () => ({ img: picture(), z }), done: () => {
      tap.destroy(); hint.destroy(); preparePixelArt(this, [id]); const pet = picture().setScale(z); if (!reduce && this.anims.exists(idleKey(id))) pet.play(idleKey(id)); p.add(pet);
      if (!reduce) this.tweens.add({ targets: pet, y: { from: 0, to: -18 }, duration: 2400, yoyo: true, repeat: -1, ease: 'Sine.InOut' });   // it floats from its first moment
      const t = (y: number, str: string, size: number, color: string, h: number, font?: string) => p.add(fitText(this.txt(0, y, str, size, color, font), { w: 540, h, wrap: true }));
      t(-350, got.first ? tr('New Mochi discovered!') : tr('Your egg hatched!'), 40, '#ffe9a8', 60, FONT.display); t(70, sp.name, 48, '#ffffff', 60, FONT.display); t(128, r.name, 28, r.color, 40); t(178, got.first ? tr('Added to your Mochipedia') : tr('Another friend joins the meadow'), 22, '#cfc9f2', 34);
      p.add(makeButton(this, 0, 300, 300, 84, tr('Welcome!'), () => { tapSfx(this); this.shut(); this.openHatchery(); }, true, 34)); this.audit('fractal egg');
    } });
    tap.on('pointerup', () => show.skip());
  }

  openBook(): void {
    const { width: sw, height: sh } = this.scale, e = this.edge, w = sw - e.left - e.right - 16, h = sh - e.top - e.bottom - 16, z = (bw: number, bh: number) => Math.min(view.ui, w / bw, h / bh), spread = z(1508, 752) >= z(700, 908) * 0.9;
    const book: PediaBook = new PediaBook(this, spread, { close: () => { tapSfx(this); this.shut(); }, tap: () => tapSfx(this), rustle: () => sfx(this, 'mh_k_page', 0.4), audit: () => this.audit('fractal book') }, { biome: FRACTAL.id }); const p = this.open('book', book.w, book.h, 'none'); book.build(p);
  }
}
