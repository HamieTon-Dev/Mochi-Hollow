// "Rearrange buttons on screen": drag the menu or the side buttons, and they snap along the nearest edge. Where they may lie is decided in dock.ts.
import Phaser from 'phaser';
import { loadSettings, saveSettings, view } from '../core/settings.ts';
import { nearest, type Dock, type Pair, type Place, type Screen } from './dock.ts';
import { fitText, markFrame, setFitted } from './fit.ts';
import { makeSlider } from './slider.ts';
import { C, CSS, FONT, makeButton, TINTS } from './theme.ts';

const words = (scene: Phaser.Scene, x: number, y: number, s: string, size: number, color: string = CSS.plum, font: string = FONT.body) => scene.add.text(x, y, s, { fontFamily: font, fontSize: `${size * view.text}px`, fontStyle: 'bold', color });
/** Label and six colour dots, centred on (x, y). */
export function swatches(scene: Phaser.Scene, x: number, y: number, w: number, changed: () => void): Phaser.GameObjects.Container {
  const c = scene.add.container(x, y), now = loadSettings().tint, step = Math.min(64, (w - 130) / TINTS.length);
  c.add(fitText(words(scene, -w / 2, 0, 'Button color', 24).setOrigin(0, 0.5), { w: w - step * TINTS.length - 8, h: 60, wrap: true }));
  TINTS.forEach((t, i) => {
    const X = w / 2 - step * (TINTS.length - 0.5 - i), r = Math.min(24, step / 2 - 4), g = scene.add.graphics();
    g.fillStyle(t.fill, 1).fillCircle(X, 0, r).lineStyle(i === now ? 6 : 3, i === now ? 0x68965f : C.plum, 1).strokeCircle(X, 0, r);
    const hit = scene.add.zone(X, 0, step, 64).setInteractive({ useHandCursor: true });
    hit.on('pointerup', () => { const s = loadSettings(); if (s.tint === i) return; s.tint = i; saveSettings(s); changed(); });
    c.add([g, hit]);
  });
  return c;
}

type Name = 'menu' | 'side';
type Host = { screen(): Screen; usual(): Record<Name, Dock>; plan(d: Partial<Record<Name, Dock>>): Pair; show(p: Pair): void; tap(): void; recolor(): void; scale(): number; done(): void };
const W = 460, H = 520;
export class ArrangeScreen {
  private back: Phaser.GameObjects.Rectangle;
  private over: Phaser.GameObjects.Container;
  private panel: Phaser.GameObjects.Container;
  private marks: Phaser.GameObjects.Graphics;
  private zones: Record<Name, Phaser.GameObjects.Zone>;
  private hint!: Phaser.GameObjects.Text;
  private docks: Record<Name, Dock>;
  private pair: Pair;
  private held: { name: Name; dx: number; dy: number } | null = null;
  private no = false;
  private scene: Phaser.Scene; private host: Host;
  constructor(scene: Phaser.Scene, host: Host) {
    this.scene = scene; this.host = host;
    const s = loadSettings().docks, usual = host.usual();
    this.docks = { menu: s.menu ?? usual.menu, side: s.side ?? usual.side }; this.pair = host.plan(this.docks);
    if (!this.pair.ok) { this.docks = usual; this.pair = host.plan(usual); }
    this.back = scene.add.rectangle(0, 0, 10, 10, C.plumDeep, 0.5).setOrigin(0).setDepth(60).setInteractive();
    this.marks = scene.add.graphics();
    this.over = scene.add.container(0, 0).setDepth(80); this.over.add(this.marks);
    const zone = (name: Name) => {
      const z = scene.add.zone(0, 0, 10, 10).setInteractive({ useHandCursor: true });
      z.on('pointerdown', (p: Phaser.Input.Pointer) => { const at = this.pair[name]; this.held = { name, dx: p.x - at.x, dy: p.y - at.y }; this.follow(this.pair); });
      this.over.add(z); return z;
    };
    this.zones = { menu: zone('menu'), side: zone('side') };
    this.panel = scene.add.container(0, 0).setDepth(75); this.build();
    scene.input.on('pointermove', this.move, this); scene.input.on('pointerup', this.drop, this); scene.input.on('pointerupoutside', this.drop, this);
  }
  private build(): void {
    const sc = this.scene, g = sc.add.graphics();
    this.panel.removeAll(true);
    g.fillStyle(C.plum, 0.35).fillRoundedRect(-W / 2, -H / 2 + 8, W, H, 34).fillStyle(C.cream, 1).fillRoundedRect(-W / 2, -H / 2, W, H, 34).lineStyle(5, C.plum, 1).strokeRoundedRect(-W / 2, -H / 2, W, H, 34);
    markFrame(g, -W / 2, -H / 2, W, H, 8);
    this.hint = words(sc, 0, -164, '', 19, CSS.shadow).setOrigin(0.5).setAlign('center');
    const gap = (name: Name, label: string, y: number) => makeSlider(sc, 0, y, W - 60, label, this.docks[name].gap, v => this.tryDock(name, { ...this.docks[name], gap: v }), () => this.save(), 10, v => v ? `${Math.round(v * 100)}%` : 'Close');
    this.panel.add([g, fitText(words(sc, 0, -216, 'Move your buttons', 32, CSS.hollow, FONT.display).setOrigin(0.5), { w: W - 50, h: 46 }), this.hint, gap('menu', 'Menu spacing', -88), gap('side', 'Side spacing', -4),
      swatches(sc, 0, 92, W - 60, () => { this.host.recolor(); this.build(); this.host.show(this.pair); }),
      makeButton(sc, -106, 196, 196, 72, 'Put back', () => {
        this.host.tap(); this.docks = this.host.usual(); this.pair = this.host.plan(this.docks);
        const s = loadSettings(); s.docks = {}; saveSettings(s); this.build(); this.host.show(this.pair);
      }, false, 24),
      makeButton(sc, 106, 196, 196, 72, 'Done', () => { this.host.tap(); this.close(); }, true, 26)]);
    this.say();
  }
  private say(): void {
    setFitted(this.hint, this.no ? 'They cannot go there. Try another side.' : 'Drag a group to any side of the screen. It snaps into place.', { w: W - 56, h: 56, wrap: true });
    this.hint.setColor(this.no ? CSS.short : CSS.shadow);
  }
  /** Takes the new place only if nothing would overlap. */
  private tryDock(name: Name, d: Dock): boolean {
    const want = { ...this.docks, [name]: d }, p = this.host.plan(want);
    if (!p.ok) return false;
    this.docks = want; this.pair = p; this.host.show(p); return true;
  }
  private move(p: Phaser.Input.Pointer): void {
    if (!this.held) return;
    const { name } = this.held, s = this.host.screen(), now = this.docks[name], edge = nearest(s, p.x, p.y, now.edge), turn = edge !== now.edge;
    const trial = turn ? this.host.plan({ ...this.docks, [name]: { ...now, edge } })[name] : this.pair[name];
    const at = trial.row ? p.x - (turn ? 0 : this.held.dx) : p.y - (turn ? 0 : this.held.dy), room = trial.hi - trial.lo - trial.len;
    const ok = this.tryDock(name, { ...now, edge, along: room > 1 ? Phaser.Math.Clamp((at - trial.len / 2 - trial.lo) / room, 0, 1) : 0.5 });
    if (ok && turn) this.held.dx = this.held.dy = 0;   // it turned: held by its middle from here
    if (this.no === ok) { this.no = !ok; this.say(); this.follow(this.pair); }
  }
  private drop(): void { if (!this.held) return; this.held = null; this.no = false; this.say(); this.save(); this.follow(this.pair); }
  private save(): void { const s = loadSettings(); s.docks = { ...this.docks }; saveSettings(s); }
  /** Frames and touch areas lie on the groups; the panel keeps to the free middle. */
  follow(pair: Pair): void {
    this.pair = pair;
    const { w, h, inset, taken } = this.host.screen(), g = this.marks.clear(), all: [Name, Place][] = [['menu', pair.menu], ['side', pair.side]];
    this.back.setSize(w, h); this.back.input?.hitArea.setTo(0, 0, w, h);
    let x0 = inset.left + 12, x1 = w - inset.right - 12, y0 = Math.max(inset.top, ...taken.map(t => t.y1)) + 12, y1 = h - inset.bottom - 12;
    for (const [name, p] of all) {
      const r = p.rect, pad = 4, on = this.held?.name === name, z = this.zones[name];
      g.lineStyle(5, on && this.no ? 0xc4122f : on ? 0xffe08a : 0xffffff, 1).strokeRoundedRect(r.x0 - pad, r.y0 - pad, r.x1 - r.x0 + pad * 2, r.y1 - r.y0 + pad * 2, 26);
      z.setPosition((r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2).setSize(r.x1 - r.x0 + 8, r.y1 - r.y0 + 8);
      (z.input!.hitArea as Phaser.Geom.Rectangle).setTo(0, 0, z.width, z.height);
      if (p.row) { if (p.y > h / 2) y1 = Math.min(y1, r.y0 - 20); else y0 = Math.max(y0, r.y1 + 20); } else if (p.x > w / 2) x1 = Math.min(x1, r.x0 - 20); else x0 = Math.max(x0, r.x1 + 20);
    }
    this.panel.setPosition((x0 + x1) / 2, (y0 + y1) / 2).setScale(Math.min(Math.max(1, this.host.scale()), (x1 - x0) / W, (y1 - y0) / H));
  }
  close(): void { if (JSON.stringify(this.docks) !== JSON.stringify(this.host.usual())) this.save(); this.host.done(); }
  destroy(): void {
    const i = this.scene.input;
    i.off('pointermove', this.move, this); i.off('pointerup', this.drop, this); i.off('pointerupoutside', this.drop, this);
    [this.back, this.over, this.panel].forEach(o => o.destroy());
  }
}
