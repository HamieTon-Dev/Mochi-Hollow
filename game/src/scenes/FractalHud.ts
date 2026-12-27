// Over Fractal Meadow: its name and the coins at the top, the buttons at the bottom, and its windows: the hatchery, a hatching egg, the machines, the Egg Merchant with the holiday eggs, the doors to the town's shops, the Mochipedia.
import { tr } from '../core/i18n.ts';
import Phaser from 'phaser';
import { idleKey, petFitScale, petOriginY, petReady, portraitKey, preparePixelArt, queuePixelPets, queuePortraits } from '../core/pixelMochi.ts';
import { loadSettings, view } from '../core/settings.ts';
import { sfx, tapSfx } from '../core/sfx.ts';
import { biomeDef } from '../data/biomes.ts';
import { FRACTAL, FRACTAL_HATCHERY, FRACTAL_HOLIDAY, FRACTAL_MACHINES, FRACTAL_RARITIES, FRACTAL_WORK, fracKey, fractalSpecies } from '../data/fractal.ts';
import { WINTER } from '../data/winter.ts';
import { buyFractalEgg, fractalEggPrice, fractalFound, fractalHatchSec, fractalKinds, fractalLeft, fractalNests, fractalOpens, fractalUpgradeCost, hatchFractal, machineCost, machineOpen, machineSec, upgradeFractal, upgradeMachine } from '../game/fractal.ts';
import { crews, crewSize, fractalPerHour, gainOf, machineLevel, machinePays, workerPay } from '../game/fractalWork.ts';
import { game } from '../game/service.ts';
import { fest, type Result } from '../game/economy.ts';
import { auditOverlaps, fitText, markFrame, setFitted } from '../ui/fit.ts';
import { duration, timer, withCoin } from '../ui/format.ts';
import { HatchShow } from '../ui/hatchShow.ts';
import { jelly, jellyBar, LOOK } from '../ui/jelly.ts';
import { PediaBook, type BookAt } from '../ui/pediaBook.ts';
import { C, card, CSS, FONT, makeButton, panel as jellyPanel, tint, type Button } from '../ui/theme.ts';
import { DOORS, HOMES, stillLight, type Door } from '../world/fractalMachines.ts';
import { eggOf, EGGS, fracColor, fracEgg, fracEggPic } from '../world/fractalMochi.ts';
import type { FractalScene } from './FractalScene.ts';
import type { HudScene } from './HudScene.ts';

const W = 340, H = 138, MACHINE = { w: 640, h: 900 }, MERCHANT = { w: 680, h: 860 }, HATCH = { w: 680, h: 1060 }, NIGHT = 0x26224f;
type Win = { box: Phaser.GameObjects.Container; panel: Phaser.GameObjects.Container; w: number; h: number; kind: 'hatchery' | 'egg' | 'book' | 'machines' | 'machine' | 'merchant' | 'door'; closed?: () => void };
export class FractalHud extends Phaser.Scene {
  private plate!: Phaser.GameObjects.Container; private coins!: Phaser.GameObjects.Text; private pay!: Phaser.GameObjects.Text; /** x: its middle when the buttons stand in two rows, and in one. */ private bar: { b: Button; x: [number, number]; row: number }[] = []; /** The machine whose window is open. */ private no = 0; private shown = '';
  private win?: Win; private sig = ''; private inside?: Phaser.GameObjects.Container; private live: (() => void)[] = []; private note?: Phaser.GameObjects.Container; private last = 0;
  constructor() { super('FractalHud'); }
  private get meadow(): FractalScene { return this.scene.get('Fractal') as FractalScene; }
  /** A window is open: the planet behind it stays still. */
  get busy(): boolean { return !!this.win; }
  create(): void {
    this.shown = ''; this.win = undefined; this.inside = undefined; this.live = []; this.note = undefined; const g = this.add.graphics(); jelly(g, 0, 0, W, H, 28, tint().fill, LOOK.glass); markFrame(g, 0, 0, W, H, 6);
    this.coins = this.txt(W / 2, 73, '', 25, CSS.plum).setStroke(CSS.cream, 5); this.pay = this.txt(W / 2, 109, '', 21, CSS.mochi).setStroke(CSS.cream, 5); this.plate = this.add.container(0, 0, [g, fitText(this.txt(W / 2, 34, FRACTAL.name, 30, CSS.hollow, FONT.display).setStroke(CSS.cream, 5), { w: W - 30, h: 48 }), this.coins, this.pay]);
    const b = (row: number, x: [number, number], w: number, s: string, fn: () => void, main = false) => this.bar.push({ b: makeButton(this, 0, 0, w, 76, s, () => { tapSfx(this); fn(); }, main, 26), x, row }); this.bar = [];
    b(0, [-220, -550], 210, tr('Hatchery'), () => this.openHatchery(), true); b(0, [0, -330], 210, tr('Machines'), () => this.openMachines()); b(0, [220, -110], 210, tr('Mochipedia'), () => this.openBook());
    b(1, [-165, 165], 320, tr`Go to ${biomeDef(game.biome).name}`, () => void this.meadow.leave()); b(1, [165, 495], 320, tr('Whole planet'), () => this.meadow.overview());
    this.layout(); this.scale.on(Phaser.Scale.Events.RESIZE, this.onResize, this); this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, this.onResize, this));
    this.update(0); this.audit('fractal');
  }
  private txt(x: number, y: number, s: string, size: number, color: string = CSS.plum, font: string = FONT.body): Phaser.GameObjects.Text { return this.add.text(x, y, s, { fontFamily: font, fontSize: `${size * view.text}px`, fontStyle: 'bold', color, align: 'center' }).setOrigin(0.5); }
  private audit(what: string): void { if (import.meta.env.DEV) this.time.delayedCall(450, () => { const hits = auditOverlaps(this); if (hits.length) console.warn(`[ui-overlap] ${what}:`, hits.map(h => `${h.a} × ${h.b}`).join(' | ')); }); }
  update(time: number): void {
    const s = withCoin(game.state.ledger.wallet.coins); if (s !== this.shown) { this.shown = s; setFitted(this.coins, s, { w: W - 40, h: 40 }); }
    if (time - this.last < 250) return; this.last = time; const p = fractalPerHour(game.state.fractal), t = p ? tr`${withCoin(p)}/hour` : ''; if (t !== this.pay.text) setFitted(this.pay, t, { w: W - 40, h: 34 });
    if (this.win) { this.fill(); for (const f of this.live) f(); }
  }
  private get edge(): { left: number; right: number; top: number; bottom: number } { return (this.scene.get('Hud') as HudScene).edge; }
  private layout(): void {
    const { width: w, height: h } = this.scale, e = this.edge, one = w > h, k = Math.min(view.ui, (w - e.left - e.right - 32) / (one ? 1320 : 660), 1.2), y = h - e.bottom - 54 * k, m = w / 2 + (e.left - e.right) / 2;
    this.plate.setScale(k).setPosition(e.left + 12, e.top + 12); for (const { b, x, row } of this.bar) b.setScale(k).setPosition(m + x[one ? 1 : 0] * k, one ? y : y - (1 - row) * 90 * k);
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

  /** Draws the open window anew when something in it changed; the clocks run by themselves. */
  private fill(): void { const k = this.win?.kind; if (k === 'hatchery') this.fillHatchery(); else if (k === 'machines') this.fillMachines(); else if (k === 'machine') this.fillMachine(); else if (k === 'merchant') this.fillMerchant(); }
  /** The tools every window is drawn with, or null while nothing in it changed. */
  private sheet(sig: string, w: number, h: number, title: string) {
    const win = this.win; if (!win || sig === this.sig) return null; this.sig = sig; this.inside?.destroy(); this.live = []; const box = this.inside = this.add.container(0, 0); win.panel.add(box);
    const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => { box.add(o); return o; }, line = (x: number, y: number, t: string, size: number, color: string, width: number, font?: string) => add(fitText(this.txt(x, y, t, size, color, font), { w: width, h: size * 1.6 })), x0 = -w / 2 + 30, y0 = -h / 2;
    line(x0 + 6, y0 + 52, title, 38, CSS.hollow, w - 220, FONT.display).setOrigin(0, 0.5); add(makeButton(this, w / 2 - 64, y0 + 52, 68, 62, '✕', () => { tapSfx(this); this.shut(); }, false, 28)); return { add, line, x0, y0, w: w - 60 };
  }
  private readonly can = (n: number): boolean => game.state.ledger.wallet.coins >= n;
  /** A clock that runs until `t.endsAt`. */
  private clock(d: NonNullable<ReturnType<FractalHud['sheet']>>, y: number, x: number, w: number, t: { startedAt: number; endsAt: number }): void {
    const g = d.add(this.add.graphics()), s = d.line(x + w / 2, y, '', 22, CSS.plum, w), now = () => game.state.clock.simNow; this.live.push(() => { g.clear(); jellyBar(g, x, y + 18, w, 16, (now() - t.startedAt) / Math.max(1, t.endsAt - t.startedAt), C.honey); setFitted(s, tr`${timer(t.endsAt - now())} left`, { w, h: 32 }); });
  }
  /** The eggs: each holds its own rarity and nothing else. */
  private eggRows(d: NonNullable<ReturnType<FractalHud['sheet']>>, top: number, winter: boolean): number {
    const s = game.state, f = s.fractal, { add, line, x0, w } = d, rh = 106, full = !f.slots.includes(null), kinds = winter ? FRACTAL_HOLIDAY : FRACTAL_RARITIES;
    kinds.forEach((r, t) => {
      const y = top + t * (rh + 8), g = add(this.add.graphics()), open = fractalOpens(s, t), price = fractalEggPrice(s, t, winter), more = fractalLeft(s, t, winter); card(g, x0, y, w, rh, 22); g.fillStyle(NIGHT, 1).fillRoundedRect(x0 + 8, y + 8, 96, rh - 16, 18); markFrame(g, x0, y, w, rh, 2);
      add(fracEggPic(this, x0 + 56, y + rh - 18, t + (winter ? 5 : 0)).setScale(0.66).setAlpha(open ? 1 : 0.45)); line(x0 + 120, y + 34, tr`${r.name} egg`, 27, CSS.plum, 270, FONT.display).setOrigin(0, 0.5);
      if (!open) { line(x0 + 120, y + 72, tr`Opens at hatchery level ${FRACTAL_RARITIES[t].opens}`, 20, CSS.shadow, w - 140).setOrigin(0, 0.5); return; }
      line(x0 + 120, y + 72, tr`${fractalFound(s, t, winter)} of ${fractalKinds(t, winter).length} found · ${duration(fractalHatchSec(t, f.level))}`, 20, CSS.shadow, 272).setOrigin(0, 0.5);
      add(makeButton(this, x0 + w - 116, y + rh / 2, 212, 72, more ? withCoin(price) : tr('All found'), () => { tapSfx(this); if (this.act(buyFractalEgg(game.state, t, winter))) this.toast(tr('Egg is warming up…')); }, true, 25)).setEnabled(more && !full && this.can(price), more && !this.can(price));
    });
    return top + kinds.length * (rh + 8);
  }
  private eggSig(winter: boolean): string { const s = game.state; return [s.fractal.level, FRACTAL_RARITIES.map((_, t) => { const p = fractalEggPrice(s, t, winter); return `${this.can(p)}${p}`; }).join(), s.fractal.slots.map(x => x ? `${x.id}${x.startedAt}${x.readyAt <= s.clock.simNow}` : '-').join()].join('|'); }

  // ---- machines
  openMachines(): void { this.open('machines', HATCH.w, HATCH.h, 'paper'); this.sig = ''; this.fillMachines(); this.audit('fractal machines'); }
  private machineSig(): string { const s = game.state; return FRACTAL_MACHINES.map((m, no) => { const c = machineCost(s, no); return `${machineLevel(s.fractal, no)}${s.fractal.machines[m.id]?.timer?.endsAt}${machineOpen(s, no)}${this.can(c)}${c}`; }).join() + fractalPerHour(s.fractal); }
  private fillMachines(): void {
    const d = this.sheet(this.machineSig(), HATCH.w, HATCH.h, tr('Machines')); if (!d) return; const s = game.state, f = s.fractal, { add, line, x0, y0, w } = d, rh = 100, pays = machinePays(f);
    FRACTAL_MACHINES.forEach((m, no) => {
      const y = y0 + 98 + no * (rh + 7), g = add(this.add.graphics()), level = machineLevel(f, no), x = f.machines[m.id], open = machineOpen(s, no); card(g, x0, y, w, rh, 22); g.fillStyle(NIGHT, 1).fillRoundedRect(x0 + 8, y + 8, 92, rh - 16, 18); markFrame(g, x0, y, w, rh, 2);
      add(this.add.image(x0 + 54, y + rh / 2, fracKey(`m_${m.id}`)).setScale(0.25).setAlpha(open ? 1 : 0.35)); stillLight(no, add(this.add.graphics()).setAlpha(open ? 1 : 0.35), x0 + 54, y + rh / 2, 0.25); if (m.id === 'quantum_mill') add(this.add.image(x0 + 54, y + rh / 2 - 42 * 0.25, fracKey('m_wings')).setScale(0.25).setAlpha(open ? 1 : 0.35));
      line(x0 + 114, y + 32, level ? tr`${m.name} · Lv ${level}` : m.name, 24, CSS.plum, 276, FONT.display).setOrigin(0, 0.5); const say = (t: string) => line(x0 + 114, y + 68, t, 20, CSS.shadow, open ? 276 : w - 130).setOrigin(0, 0.5);
      if (!open) { say(tr`Opens when the ${FRACTAL_MACHINES[no - 1].name} is level ${FRACTAL_WORK.opens}`); return; } say(level ? tr`${withCoin(pays[no])}/hour` : x?.timer ? tr('Building') : tr('Ready to build'));
      if (x?.timer) this.clock(d, y + 34, x0 + w - 218, 200, x.timer); else if (level < FRACTAL_WORK.max) { const c = machineCost(s, no); add(makeButton(this, x0 + w - 116, y + rh / 2, 212, 70, withCoin(c), () => { tapSfx(this); this.act(upgradeMachine(game.state, no)); }, true, 25)).setEnabled(this.can(c), true); } else line(x0 + w - 116, y + rh / 2, tr('Top level'), 24, CSS.mochi, 200);
      add(this.add.zone(x0 + (w - 230) / 2, y + rh / 2, w - 240, rh).setInteractive({ useHandCursor: true })).on('pointerup', () => { tapSfx(this); this.openMachine(no); });
    });
    line(0, HATCH.h / 2 - 48, tr('The rarest Mochi work at the best machines, all by themselves.'), 21, CSS.shadow, w); for (const q of this.live) q();
  }
  openMachine(no: number): void { this.no = no; this.open('machine', MACHINE.w, MACHINE.h, 'paper'); this.sig = ''; this.fillMachine(); this.audit('fractal machine'); }
  private fillMachine(): void {
    const no = this.no, m = FRACTAL_MACHINES[no], s = game.state, f = s.fractal, level = machineLevel(f, no), crew = crews(f)[no], seen = crew.filter(id => this.textures.exists(portraitKey(id))).length, d = this.sheet(`${no}${this.machineSig()}${crew}${seen}`, MACHINE.w, MACHINE.h, level ? tr`${m.name} · Lv ${level}` : m.name); if (!d) return;
    const { add, line, x0, y0, w } = d, x = f.machines[m.id], g = add(this.add.graphics()), top = y0 + 98; jelly(g, x0, top, w, 300, 28, NIGHT, { ...LOOK.card, body: 1, shine: 0.2, edge: m.light }); markFrame(g, x0, top, w, 300, 2);
    add(this.add.image(0, top + 150, fracKey('glow')).setDisplaySize(460, 330).setTint(m.light).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.22)); add(this.add.image(0, top + 142, fracKey(`m_${m.id}`)).setScale(0.86)); stillLight(no, add(this.add.graphics()), 0, top + 142, 0.86); if (m.id === 'quantum_mill') { const q = add(this.add.image(0, top + 142 - 42 * 0.86, fracKey('m_wings')).setScale(0.86)); if (!loadSettings().reduceMotion) this.tweens.add({ targets: q, angle: 360, duration: 21000, repeat: -1 }); }
    // who works here
    line(0, top + 328, level ? tr`${withCoin(machinePays(f)[no])}/hour` : tr('Build it, and your Mochi begin to work by themselves.'), level ? 32 : 23, level ? CSS.mochi : CSS.shadow, w, level ? FONT.display : undefined); const n = Math.max(1, crewSize(level || 1)), cw = 104, gap = 10, left = -(n * cw + (n - 1) * gap) / 2, cy = top + 362, ch = 128, miss = crew.filter(id => !this.textures.exists(portraitKey(id)));
    for (let i = 0; i < n; i++) {
      const X = left + i * (cw + gap), id = crew[i], sp = id ? fractalSpecies(id) : undefined, q = add(this.add.graphics()); jelly(q, X, cy, cw, ch, 20, NIGHT, { ...LOOK.card, body: 1, shine: 0.2, edge: sp ? fracColor(eggOf(sp)) : 0x6f68b8 }); markFrame(q, X, cy, cw, ch, 2); if (!sp) { line(X + cw / 2, cy + ch / 2, tr('Free place'), 19, '#b9b3e6', cw - 12); continue; }
      if (this.textures.exists(portraitKey(sp.id))) add(this.add.image(X + cw / 2, cy + 88, portraitKey(sp.id)).setOrigin(0.5, petOriginY(sp.id)).setScale(petFitScale(sp.id, 74, 1))); line(X + cw / 2, cy + ch - 21, `+${withCoin(workerPay(no, level, sp.tier))}`, 16, '#ffe9a8', cw - 10);
    }
    if (miss.length) { queuePortraits(this, miss); this.load.once(Phaser.Loader.Events.COMPLETE, () => { if (this.win?.kind === 'machine') this.fillMachine(); }); if (!this.load.isLoading()) this.load.start(); }
    const y = cy + ch + 34, bottom = MACHINE.h / 2 - 66; if (x?.timer) { line(0, y, level ? tr`To level ${level + 1}` : tr('Building'), 24, CSS.hollow, w); this.clock(d, y + 50, x0 + 40, w - 80, x.timer); }
    else if (level >= FRACTAL_WORK.max) line(0, y + 30, tr('Top level'), 28, CSS.mochi, w);
    else { const c = machineCost(s, no), more = crewSize(level + 1) > crewSize(level) && level > 0; line(0, y, level ? tr`Level ${level + 1}: +${withCoin(gainOf(f, no))}/hour` : tr`First level: +${withCoin(gainOf(f, no))}/hour`, 24, CSS.plum, w); line(0, y + 38, more ? tr`One more Mochi can work here · ${duration(machineSec(level))}` : duration(machineSec(level)), 21, CSS.shadow, w); add(makeButton(this, 0, bottom, 460, 78, level ? tr`Upgrade · ${withCoin(c)}` : tr`Build · ${withCoin(c)}`, () => { tapSfx(this); this.act(upgradeMachine(game.state, no)); }, true, 28)).setEnabled(this.can(c), true); }
    if (import.meta.env.DEV && x?.timer) add(makeButton(this, 0, bottom, 260, 46, 'Test: ready now', () => { x.timer!.endsAt = game.state.clock.simNow; this.sig = ''; }, false, 18)); for (const q of this.live) q();
  }

  // ---- the Egg Merchant keeps the holiday eggs
  openMerchant(): void { this.open('merchant', MERCHANT.w, MERCHANT.h, 'paper'); this.sig = ''; this.fillMerchant(); this.audit('fractal merchant'); }
  private fillMerchant(): void {
    const s = game.state, on = fest(s) !== null, d = this.sheet(`${on}${this.eggSig(true)}`, MERCHANT.w, MERCHANT.h, tr('Egg Merchant')); if (!d) return; const { add, line, x0, y0, w } = d;
    if (on) { const y = this.eggRows(d, y0 + 98, true), free = s.fractal.slots.filter(x => !x).length; line(0, y + 30, free ? tr`Free nests: ${free}` : tr('Every nest is taken'), 23, CSS.mochi, w); line(0, y + 72, tr`Holiday eggs are here during the ${WINTER.name}.`, 21, CSS.shadow, w); return; }
    FRACTAL_HOLIDAY.forEach((r, t) => { const cw = 116, X = x0 + t * (cw + 10), y = y0 + 110, g = add(this.add.graphics()); jelly(g, X, y, cw, 210, 24, NIGHT, { ...LOOK.card, body: 1, shine: 0.25, edge: fracColor(t + 5) }); markFrame(g, X, y, cw, 210, 2); add(fracEggPic(this, X + cw / 2, y + 128, t + 5).setScale(0.85)); line(X + cw / 2, y + 156, r.name, 20, '#f7f2ff', cw - 10); line(X + cw / 2, y + 186, `${fractalFound(s, t, true)}/${fractalKinds(t, true).length}`, 19, '#b9b3e6', cw - 10); });
    line(0, y0 + 390, tr`Holiday eggs come with the ${WINTER.name}.`, 26, CSS.plum, w); line(0, y0 + 436, tr('All other eggs wait for you in the hatchery.'), 22, CSS.shadow, w); add(makeButton(this, 0, y0 + 540, 420, 84, tr('Hatchery'), () => { tapSfx(this); this.openHatchery(); }, true, 32));
  }
  /** A home: its rarity in the Mochipedia. */
  openHome(i: number): void { const h = HOMES[i]; this.openBook(h.winter ? { biome: FRACTAL.id, winter: true } : { biome: FRACTAL.id, tier: h.tier }); }
  /** The town's own shops: a door leads there. */
  openDoor(d: Door): void {
    const p = this.open('door', 620, 400, 'paper'), town = biomeDef(game.biome).name; p.add([fitText(this.txt(0, -130, DOORS[d].name, 42, CSS.hollow, FONT.display), { w: 520, h: 60 }), fitText(this.txt(0, -34, tr`This door leads to ${town}. Do you want to go there?`, 26), { w: 520, h: 100, wrap: true }),
      makeButton(this, -140, 110, 250, 84, tr('Later'), () => { tapSfx(this); this.shut(); }, false, 30), makeButton(this, 140, 110, 250, 84, tr('Go there'), () => { tapSfx(this); this.shut(); void this.meadow.leave(d); }, true, 32)]); this.audit('fractal door');
  }

  openHatchery(): void { this.open('hatchery', HATCH.w, HATCH.h, 'paper'); this.sig = ''; this.fillHatchery(); this.audit('fractal hatchery'); }
  private fillHatchery(): void {
    const win = this.win; if (!win || win.kind !== 'hatchery') return;
    const s = game.state, f = s.fractal, now = () => game.state.clock.simNow, up = f.level < FRACTAL_HATCHERY.max;
    const d = this.sheet([f.timer?.endsAt, this.eggSig(false), this.can(fractalUpgradeCost(s))].join('|'), HATCH.w, HATCH.h, tr`Hatchery · Lv ${f.level}`); if (!d) return; const { add, line, x0, y0, w } = d, press = (b: Button): Button => add(b);
    // the nests
    const n = f.slots.length, gap = 10, cw = Math.min(180, (w - gap * (n - 1)) / n), left = -(cw * n + gap * (n - 1)) / 2, ny = y0 + 98, nh = 186, z = Math.min(1.05, cw / 128);
    f.slots.forEach((egg, i) => {
      const x = left + i * (cw + gap), mid = x + cw / 2, g = add(this.add.graphics()), sp = egg && fractalSpecies(egg.id), done = !!egg && egg.readyAt <= now(); jelly(g, x, ny, cw, nh, 24, NIGHT, { ...LOOK.card, body: 1, shine: 0.25, edge: sp ? fracColor(eggOf(sp)) : 0x6f68b8 }); markFrame(g, x, ny, cw, nh, 2);
      if (!egg || !sp) { line(mid, ny + nh / 2, tr('Free nest'), 21, '#b9b3e6', cw - 14); return; }
      const e = add(fracEggPic(this, mid, ny + 132, eggOf(sp)).setScale(z)); if (!done) { const t = line(mid, ny + nh - 24, '', 21, '#f7f2ff', cw - 12); this.live.push(() => setFitted(t, timer(egg.readyAt - now()), { w: cw - 12, h: 30 })); return; }
      line(mid, ny + nh - 24, tr('Hatch!'), 23, '#ffe9a8', cw - 12); if (!loadSettings().reduceMotion) this.tweens.add({ targets: e, angle: { from: -4, to: 4 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      add(this.add.zone(mid, ny + nh / 2, cw, nh).setInteractive({ useHandCursor: true })).on('pointerup', () => { tapSfx(this); this.hatch(i); });
    });
    const top = this.eggRows(d, ny + nh + 16, false);
    // the next level
    const y = top + 12, next = f.level + 1, opens = FRACTAL_RARITIES.find(r => r.opens === next), gain = opens ? tr`Opens the ${opens.name} egg` : fractalNests(next) > fractalNests(f.level) ? tr('One more nest') : tr('Eggs hatch faster');
    if (f.timer) { const g = add(this.add.graphics()), t = line(0, y + 62, '', 24, CSS.plum, w); line(0, y + 16, tr('Hatchery · upgrading'), 24, CSS.hollow, w); const q = f.timer; this.live.push(() => { g.clear(); jellyBar(g, x0 + 20, y + 84, w - 40, 18, (now() - q.startedAt) / Math.max(1, q.endsAt - q.startedAt), C.honey); setFitted(t, tr`${timer(q.endsAt - now())} left`, { w, h: 34 }); }); }
    else if (up) { const cost = fractalUpgradeCost(s); line(0, y + 14, tr`Level ${next}: ${gain}`, 22, CSS.shadow, w); press(makeButton(this, 0, y + 70, 460, 74, tr`Upgrade · ${withCoin(cost)}`, () => { tapSfx(this); this.act(upgradeFractal(game.state)); }, true, 28)).setEnabled(this.can(cost), true); }
    else line(0, y + 50, tr('Your hatchery is as good as it gets'), 24, CSS.shadow, w);
    if (import.meta.env.DEV) press(makeButton(this, 0, HATCH.h / 2 - 48, 260, 46, 'Test: all ready now', () => { for (const e of f.slots) if (e) e.readyAt = now(); if (f.timer) f.timer.endsAt = now(); this.sig = ''; }, false, 18));
    for (const q of this.live) q();
  }

  /** The Mochi already lives here and is saved before the egg begins to crack. */
  private hatch(nest: number): void {
    const got = hatchFractal(game.state, nest), sp = got && fractalSpecies(got.id); if (!got || !sp) return; game.commit(); game.save();
    const p = this.open('egg', 620, 820, 'night', () => { this.meadow.sync(); }), id = sp.id, egg = eggOf(sp), r = EGGS[egg], reduce = loadSettings().reduceMotion, z = petFitScale(id, 210, 2.2);
    queuePixelPets(this, [id]); if (!this.load.isLoading()) this.load.start(); this.load.once(Phaser.Loader.Events.COMPLETE, () => preparePixelArt(this, [id])); if (petReady(this, id)) preparePixelArt(this, [id]);
    const glow = this.add.image(0, -90, fracKey('glow')).setDisplaySize(520, 520).setTint(fracColor(egg)).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.45), tap = this.add.zone(0, 0, 620, 820).setInteractive({ useHandCursor: true }), hint = this.txt(0, 330, tr('Tap to skip'), 22, '#b9b3e6'); p.add([glow, tap, hint]);
    const picture = () => this.add.sprite(0, 0, portraitKey(id)).setOrigin(0.5, petOriginY(id));
    const show = new HatchShow(this, fracEgg(egg), { box: p, color: fracColor(egg), sound: (k, v, tune) => sfx(this, k, v, 'sound', tune ?? 0), ready: () => petReady(this, id), pet: () => ({ img: picture(), z }), done: () => {
      tap.destroy(); hint.destroy(); preparePixelArt(this, [id]); const pet = picture().setScale(z); if (!reduce && this.anims.exists(idleKey(id))) pet.play(idleKey(id)); p.add(pet);
      if (!reduce) this.tweens.add({ targets: pet, y: { from: 0, to: -18 }, duration: 2400, yoyo: true, repeat: -1, ease: 'Sine.InOut' });   // it floats from its first moment
      const t = (y: number, str: string, size: number, color: string, h: number, font?: string) => p.add(fitText(this.txt(0, y, str, size, color, font), { w: 540, h, wrap: true }));
      t(-350, got.first ? tr('New Mochi discovered!') : tr('Your egg hatched!'), 40, '#ffe9a8', 60, FONT.display); t(70, sp.name, 48, '#ffffff', 60, FONT.display); t(128, r.name, 28, r.color, 40); t(178, got.first ? tr('Added to your Mochipedia') : tr('Another friend joins the meadow'), 22, '#cfc9f2', 34);
      p.add(makeButton(this, 0, 300, 300, 84, tr('Welcome!'), () => { tapSfx(this); this.shut(); this.openHatchery(); }, true, 34)); this.audit('fractal egg');
    } });
    tap.on('pointerup', () => show.skip());
  }

  openBook(at: BookAt = { biome: FRACTAL.id }): void {
    const { width: sw, height: sh } = this.scale, e = this.edge, w = sw - e.left - e.right - 16, h = sh - e.top - e.bottom - 16, z = (bw: number, bh: number) => Math.min(view.ui, w / bw, h / bh), spread = z(1508, 752) >= z(700, 908) * 0.9;
    const book: PediaBook = new PediaBook(this, spread, { close: () => { tapSfx(this); this.shut(); }, tap: () => tapSfx(this), rustle: () => sfx(this, 'mh_k_page', 0.4), audit: () => this.audit('fractal book'), alive: () => this.meadow.shown() }, at); const p = this.open('book', book.w, book.h, 'none'); book.build(p);
  }
}
