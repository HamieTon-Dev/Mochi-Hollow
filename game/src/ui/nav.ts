// The navigation of the town screen (owner, 2026-12-22): a bar of jelly along the bottom with a cell for every place, a symbol over a word in each,
// and two more cells beside the numbers at the top: Adventure on the left, Mochi on the right. Only the place that is open is marked. A red badge
// tells that something waits. Nothing shakes: a pressed cell squashes like jelly and springs back once.
import Phaser from 'phaser';
import { loadSettings, view } from '../core/settings.ts';
import { C, CSS, FONT, tint } from './theme.ts';
import { jelly, jellyTabbed, type JellyLook } from './jelly.ts';
import { fitText, markFrame } from './fit.ts';
import { TAP_DIR, TAPS } from '../core/sfx.ts';

const KEY = 'mh_nav', FILE = 'assets/mochi_hollow/world/ui/nav.png', SIZE = 64;
/** The symbols of the sheet in its order (tools/nav_icons/make.py draws it): only ever add at the end. */
const NAV = { cards: 0, goals: 1, towns: 2, menu: 3, lock: 4, decorate: 5, mochi: 6, adventure: 7, gem: 8, friends: 9 } as const;
export type NavIcon = keyof typeof NAV;
/** The first five are white line drawings (Tabler icons, MIT) that take a colour; the others are painted and keep theirs. */
const LINE: ReadonlySet<NavIcon> = new Set<NavIcon>(['cards', 'goals', 'towns', 'menu', 'lock']);
/** The marked cell: sage jelly with a leaf-green symbol and word. */
const OPEN = { fill: 0xd9e9bf, edge: 0x809065, ink: 0x385739, css: '#385739' };
const BADGE = 0xd55f73;
/** Height of the bar and of a cell in it; width of a cell of a bar that stands as a column. */
export const BAR_H = 104, BAR_COL_W = 132;
/** The bar at the bottom is larger (owner, 2026-12-23: "bottom buttons scaled up"): its height, the largest size of a symbol and of a word in it, and its width as a column. */
export const BOTTOM = { h: 136, sym: 66, word: 28, col: 156, /** Without words: its height, the largest symbol, the width of a cell in a row and in a column. */ slim: 92, big: 62, slimW: 150, slimCol: 112 };
/** The words under the symbols show this long after the town screen opened, then they hide and the bar squishes down to its symbols
 *  (owner, 2026-12-22: "when game opens the text for the bar shows, and then 5 seconds it hides the text and squishes into a bar without text"). */
export const WORDS_MS = 5000;
/** The bar of symbols only: its height, the width of a cell in it, and of a cell when it stands as a column. */
export const SLIM_H = 70, SLIM_W = 124, SLIM_COL_W = 92;

/** Asks for the sheet of symbols. True when it is there already. */
export function queueNav(scene: Phaser.Scene): boolean {
  for (const t of TAPS) if (t.file && !scene.cache.audio.exists(t.key)) scene.load.audio(t.key, TAP_DIR + t.file);   // the sounds of a tap on the interface (Settings: Selection sound)
  if (scene.textures.exists(KEY)) return true;
  scene.load.spritesheet(KEY, FILE, { frameWidth: SIZE, frameHeight: SIZE }); return false;
}
/** A symbol `size` high around its middle; null while the sheet is not there. A line drawing comes in `ink`. */
export function navIcon(scene: Phaser.Scene, icon: NavIcon, size: number, ink: number = C.plum): Phaser.GameObjects.Image | null {
  if (!scene.textures.exists(KEY)) return null;
  const im = scene.add.image(0, 0, KEY, NAV[icon]).setScale(size / SIZE);
  if (LINE.has(icon)) im.setTint(ink);
  return im;
}

export type NavCell = Phaser.GameObjects.Container & {
  /** Marks the cell as the place that is open. */ setOpen(on: boolean): void;
  /** The red badge: true = a plain dot, a number = that many (9+ from ten on), false or 0 = none. */ setBadge(n: number | boolean): void;
  /** Dim, with a little lock: not to be had yet. A tap still tells why. */ setLocked(on: boolean): void;
  /** Off: dim, and a tap does nothing. */ setEnabled(on: boolean): void;
  /** The word under the symbol. */ word: Phaser.GameObjects.Text;
};
export type CellLook = { /** A piece of jelly of its own (the cells at the top). Without it the cell lies in the bar. */ framed?: boolean; /** Largest size of the word. */ word?: number;
  /** The symbol alone, without its word. */ bare?: boolean; /** Largest size of a symbol that has a word under it; left out: 46. */ sym?: number; /** Height of the part that takes a finger, when it is to be higher than the cell (a slim bar stays easy to hit). */ touch?: number; /** The top of that part, when it must not reach as far up as down (the tab with the numbers lies above the bar). */ top?: number; /** The largest size of a symbol that stands alone; left out: 50. */ big?: number };

/** One cell: a symbol over a word, around (x, y). */
export function navCell(scene: Phaser.Scene, x: number, y: number, w: number, h: number, label: string, icon: NavIcon, onTap: () => void, look: CellLook = {}): NavCell {
  const c = scene.add.container(x, y) as NavCell, g = scene.add.graphics(), two = label.includes('\n'), line = LINE.has(icon);
  const bare = !!look.bare, size = bare ? Math.min(look.big ?? 50, h * 0.66, w * 0.56) : look.sym ? Math.min(look.sym, h * 0.49, w * 0.5) : Math.min(46, h * 0.42, w * 0.5), iy = bare ? 0 : -h * (two ? 0.2 : 0.15), im = navIcon(scene, icon, size * (line ? 1 : 1.16));
  const t = scene.add.text(0, h * (two ? 0.22 : 0.27), label, { fontFamily: FONT.body, fontSize: `${(look.word ?? 21) * view.text}px`, color: CSS.plum, fontStyle: 'bold', align: 'center' }).setOrigin(0.5).setStroke(CSS.cream, 5);
  fitText(t, { w: w - 14, h: h * (two ? 0.46 : 0.3), min: 11 }); t.setVisible(!bare); c.word = t;
  const lock = navIcon(scene, 'lock', size * 0.52), bg = scene.add.graphics().setVisible(false), bt = scene.add.text(0, 0, '', { fontFamily: FONT.body, fontSize: '17px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5).setVisible(false);
  const bx = Math.min(w / 2 - 20, size * 0.62), by = Math.max(-h / 2 + 18, iy - size * 0.4);
  const reach = Math.max(h, look.touch ?? 0), top = look.top ?? -reach / 2;
  const hit = scene.add.zone(0, (top + reach / 2) / 2, w, reach / 2 - top).setInteractive({ useHandCursor: true });
  let open = false, down = false, over = false, on = true;
  const draw = () => {
    g.clear();
    if (look.framed) jelly(g, -w / 2, -h / 2, w, h, 26, open ? OPEN.fill : down ? tint().down : over ? tint().hover : tint().fill, { body: 0.88, rim: 3.5, drop: 5, edge: open ? OPEN.edge : undefined });
    else if (open) jelly(g, -w / 2 + 3, -h / 2 + 5, w - 6, h - 10, 20, OPEN.fill, { body: 0.96, rim: 3, edge: OPEN.edge, drop: 0, shine: 0.8 });
    else jelly(g, -w / 2 + 3, -h / 2 + 5, w - 6, h - 10, 20, 0xffffff, { body: down ? 0.56 : over ? 0.46 : 0.34, rim: 0, drop: 0, shine: 0.7 });   // a milky bubble in the bar: the word on it stays easy to read
    t.setColor(open ? OPEN.css : CSS.plum); if (im && line) im.setTint(open ? OPEN.ink : C.plum);
  };
  draw();
  if (im) im.setY(iy);
  lock?.setPosition(size * 0.46, iy + size * 0.36).setVisible(false);
  c.add([g, ...(im ? [im] : []), t, ...(lock ? [lock] : []), bg, bt, hit]);
  c.setOpen = is => { if (is !== open) { open = is; draw(); } };
  let badge: number | boolean = false;
  c.setBadge = n => {
    if (n === badge) return; badge = n;
    const count = typeof n === 'number' ? Math.floor(n) : 0, show = n === true || count > 0; bg.setVisible(show); bt.setVisible(show && count > 0); if (!show) return;
    const str = count > 9 ? '9+' : count > 0 ? String(count) : '', r = str ? 13 : 9, bw = str.length > 1 ? 36 : r * 2;
    bg.clear().fillStyle(BADGE, 1).fillRoundedRect(bx - bw / 2, by - r, bw, r * 2, r).lineStyle(3, C.cream, 1).strokeRoundedRect(bx - bw / 2, by - r, bw, r * 2, r);
    bt.setText(str).setPosition(bx, by - 1);
  };
  c.setLocked = is => { im?.setAlpha(is ? 0.4 : 1); t.setAlpha(is ? 0.6 : 1); lock?.setVisible(is); };
  c.setEnabled = is => { on = is; c.setAlpha(is ? 1 : 0.5); };
  const rest = () => { scene.tweens.killTweensOf(c); c.setScale(1); };
  hit.on('pointerover', () => { over = true; draw(); });
  hit.on('pointerout', () => { over = down = false; draw(); rest(); });
  hit.on('pointerdown', () => { if (!on) return; down = true; draw(); rest(); c.setScale(1.06, 0.88); });   // pressed in: wider and flatter, as jelly gives way
  hit.on('pointerup', () => {
    if (!down) return;   // only a press that began here counts: letting go of the map over the bar opens nothing
    down = false; draw(); rest();
    if (!loadSettings().reduceMotion) scene.tweens.add({ targets: c, scaleX: { from: 0.95, to: 1 }, scaleY: { from: 1.1, to: 1 }, duration: 260, ease: 'Back.Out' });   // one soft spring back
    onTap();
  });
  c.setSize(w, h);
  return c;
}

/** What the bar needs from the screen it lives on. */
export type BarHost = {
  /** A cell was tapped. */ tap(id: string): void;
  /** The bar changes its size (its words hide or come back): the places of the button groups have to be worked out again, and lay() called. */ resized(): void;
  /** A window, a sheet or a journey covers the screen: the bar waits with changing its size. */ busy(): boolean;
};
export type BarCell = { id: string; label: string; icon: NavIcon };
/** The place ui/dock.ts worked out for the bar: its middle, its scale, lying (row) or standing, the distance from one cell to the next, and the width of a cell. */
export type BarPlace = { x: number; y: number; scale: number; row: boolean; step: number; w: number; /** Its whole length on the screen; left out: as long as its cells. */ len?: number; /** It carries the tab with the line of numbers. */ tab?: boolean;
  /** For a bar that is not at an edge of the screen (the one at the top): it stays where it is when it hides its words. slim: its height without words. big: the largest size of its symbols then. r: how round its ends are. look: its jelly. */
  still?: boolean; slim?: number; big?: number; r?: number; look?: JellyLook;
  /** Its height with words, and the largest size of a symbol and of a word in it; left out: BAR_H, 46 and 21. */ h?: number; sym?: number; word?: number;
  /** Its words stay for good (owner, 2026-12-22: the words under the buttons at the top stay visible). All of them are then written at one size. */ keep?: boolean };
/** The tab on top of the bar that holds the line of numbers (owner's picture, 2026-12-22): one piece with the bar. shoulder: the least of the bar that shows on each side of it.
 *  The tab is as wide in both states of the bar, so its writing never changes its size when the bar hides its words. */
export const TAB = { w: 624, h: 54, r: 22, hollow: 12, shoulder: 30, /** A little frost behind the writing, so the town under it never disturbs the numbers. */ frost: 0.55 };
/** The least length of a bar that carries the tab: just the bar of four symbols. With fewer cells they lie in the middle of it. */
export const BAR_MIN = TAB.w + TAB.shoulder * 2;

/** The bar itself: one body of see-through jelly in the player's colour with the cells in it.
 *  It shows its words for WORDS_MS after the town screen opened (and again when a new place joins it), then squishes down to its symbols. */
export class NavBar extends Phaser.GameObjects.Container {
  private host: BarHost; private made = ''; private ids = ''; private cellOf = new Map<string, NavCell>();
  private wordy = true; private fixed = false; private shown = 0; private moving = false; private at?: BarPlace; private tall = 1; private rider?: Phaser.GameObjects.Text;
  /** True while the words under the symbols show. */
  get words(): boolean { return this.wordy; }
  constructor(scene: Phaser.Scene, host: BarHost) {
    super(scene, 0, 0); this.host = host; scene.add.existing(this);
    const step = (_time: number, dt: number) => this.tick(dt);
    scene.events.on(Phaser.Scenes.Events.UPDATE, step); this.once(Phaser.GameObjects.Events.DESTROY, () => scene.events.off(Phaser.Scenes.Events.UPDATE, step));
  }
  /** The size of one cell, to work the places out with: its width and height, and `slim`, how narrow it may get in a row.
   *  row: the bar lies along the top or the bottom. n: how many cells. tall: 1, or more where the screen is too narrow to widen buttons, so they grow higher. words: for which of its two states. */
  cellSize(row: boolean, n: number, tall: number, words: boolean = this.wordy): { w: number; h: number; slim: number } {
    return words ? { w: row ? Math.min(180, 720 / Math.max(1, n)) : BOTTOM.col, h: BOTTOM.h * tall, slim: 96 } : { w: row ? Math.min(BOTTOM.slimW, 720 / Math.max(1, n)) : BOTTOM.slimCol, h: BOTTOM.slim * tall, slim: 84 };
  }
  /** The player's choice in Settings (owner, 2026-12-23): a word under every symbol, or the symbols alone. The bar no longer changes by itself after this. Lay it out again afterwards. */
  setWords(on: boolean): void { this.fixed = true; if (this.wordy !== on) { this.wordy = on; this.made = ''; } }
  /** The writing that rides in the tab; the host keeps it up to date. It is not ours: it outlives every rebuilding of the bar. */
  ride(t?: Phaser.GameObjects.Text): void { if (t === this.rider) return; if (this.rider?.parentContainer === this) this.remove(this.rider); this.rider = t; this.made = ''; }
  /** Puts the bar at its place with these cells. It is built again only when something changed. */
  lay(at: BarPlace, cells: BarCell[], tall: number): void {
    const ids = cells.map(c => c.id).join();
    // a new place joined the bar: its word is shown for a while, so nobody has to guess what the new symbol is
    if (this.ids && ids !== this.ids && !this.moving) { this.ids = ids; this.shown = 0; if (!this.wordy && !this.fixed) { this.wordy = true; this.made = ''; this.host.resized(); return; } }
    this.ids = ids; this.at = at; this.tall = tall; if (!this.moving) this.setPosition(at.x, at.y).setScale(at.scale);
    const tab = at.row && !!at.tab, key = ids + tall + at.row + Math.round(at.step * 10) + Math.round(at.w) + view.tint + this.wordy + tab + Math.round((at.len ?? 0) / at.scale) + (at.slim ?? 0) + (at.r ?? 0);
    if (key === this.made) return;
    this.made = key; if (this.rider?.parentContainer === this) this.remove(this.rider); this.removeAll(true); this.cellOf.clear();
    const n = cells.length, w = at.w, h = (this.wordy ? at.h ?? BAR_H : at.slim ?? SLIM_H) * tall, item = at.row ? w : h, len = Math.max(n * item + (n - 1) * (at.step - item), (at.len ?? 0) / at.scale), g = this.scene.add.graphics(), look = at.look ?? { body: 0.6, rim: 3.5, drop: 6 }, round = Math.min(at.r ?? 30, h / 2);
    if (tab) {
      jellyTabbed(g, -len / 2, -h / 2, len, h, round, TAB, tint().fill, look); markFrame(g, -TAB.w / 2 + 4, -h / 2 - TAB.h, TAB.w - 8, TAB.h);
      // a tap on the tab is no tap on the town under it
      g.setInteractive(new Phaser.Geom.Rectangle(-TAB.w / 2, -h / 2 - TAB.h, TAB.w, TAB.h), Phaser.Geom.Rectangle.Contains);
    } else jelly(g, at.row ? -len / 2 : -w / 2, at.row ? -h / 2 : -len / 2, at.row ? len : w, at.row ? h : len, round, tint().fill, look);
    this.add(g);
    if (tab && this.rider) { this.add(this.rider); this.rider.setPosition(0, -h / 2 - TAB.h / 2 + 2); }
    cells.forEach((c, i) => {
      const off = (i - (n - 1) / 2) * at.step, cell = navCell(this.scene, at.row ? off : 0, at.row ? 0 : off, w, h, c.label, c.icon, () => this.host.tap(c.id), { bare: !this.wordy, touch: at.row && !at.still ? (at.h ?? BAR_H) * tall : undefined, top: tab ? -h / 2 : undefined, big: at.big, sym: at.sym, word: at.word });
      this.add(cell); this.cellOf.set(c.id, cell);
    });
    // words that stay are read side by side: the longest one sets the size of all
    if (at.keep && this.wordy) { const words = [...this.cellOf.values()].map(c => c.word), size = Math.min(...words.map(t => parseFloat(String(t.style.fontSize)) || 21)); for (const t of words) t.setFontSize(size); }
  }
  cell(id: string): NavCell | undefined { return this.cellOf.get(id); }
  /** Counts the time the words were seen: not while a window covers the screen. */
  private tick(dt: number): void {
    if (!this.wordy || this.fixed || this.moving || !this.at || this.at.keep || !this.cellOf.size || !this.visible || this.host.busy()) return;
    if ((this.shown += dt) >= WORDS_MS) this.squish();
  }
  /** The words fade, the bar gives way like jelly, and comes back as a slimmer bar of symbols with one soft spring. */
  private squish(): void {
    const at = this.at!, sc = this.scene, slim = () => { this.wordy = false; this.made = ''; this.moving = false; this.host.resized(); };
    if (loadSettings().reduceMotion) { slim(); return; }
    this.moving = true;
    const s = at.scale, f = (at.slim ?? SLIM_H) / (at.h ?? BAR_H), toEdge = at.y > sc.scale.height / 2 ? 1 : -1, drop = at.row && !at.still ? (at.h ?? BAR_H) * this.tall * s * (1 - f) / 2 * toEdge : 0;
    sc.tweens.add({ targets: [...this.cellOf.values()].map(c => c.word), alpha: 0, duration: 150 });
    sc.tweens.add({ targets: this, scaleX: at.row ? s * 1.03 : s * (SLIM_COL_W / BAR_COL_W), scaleY: at.row ? s * f : s, y: at.y + drop, duration: 230, ease: 'Sine.In', onComplete: () => {
      slim();   // built anew at its slimmer place
      const to = this.at!; this.moving = true; this.setScale(to.scale * 1.05, to.scale * 0.82);
      sc.tweens.add({ targets: this, scaleX: to.scale, scaleY: to.scale, duration: 320, ease: 'Back.Out', onComplete: () => { this.moving = false; const p = this.at!; this.setPosition(p.x, p.y).setScale(p.scale); } });
    } });
  }
  /** Forgets what it built, so the next lay() builds it again (the colour or the sizes were changed). */
  fresh(): void { this.made = ''; }
}
