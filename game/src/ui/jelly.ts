// The jelly look of the whole interface (owner, 2026-12-22: "a squishy gel look ... like a squishy gel like toy", then "It now becomes a Global theme").
// A piece of jelly: a body the town shows through, denser toward its edge, a shine on top, light gathering at the bottom,
// and a rim in a deep shade of its own colour. Drawn with plain shapes, so it takes every colour a player can pick in the settings
// and looks the same without WebGL.
import type Phaser from 'phaser';

type G = Phaser.GameObjects.Graphics;
/** Corners of their own, for a tab or a piece that hangs on an edge. */
export type Corners = { tl: number; tr: number; bl: number; br: number };
export type JellyLook = {
  /** How solid the body is, 0 to 1. Windows full of words are nearly solid; bars over the map let the town through. */ body?: number;
  /** Width of the rim; 0 = none. */ rim?: number;
  /** Strength of the shine, 0 (none) to 1. */ shine?: number;
  /** How far the soft shadow lies under it; 0 = none. */ drop?: number;
  /** Colour of the rim and the shadow. Left out: the deep shade of the piece's own colour. */ edge?: number;
};
/** The looks every screen uses, so the whole game is one set of jelly. */
export const LOOK: Record<'window' | 'glass' | 'button' | 'card' | 'chip', JellyLook> = {
  /** A window, a sheet, a page of the interface: full of words, so nearly solid. */ window: { body: 0.96, rim: 5, drop: 10, shine: 0.7 },
  /** A bar or a pill lying over the map: the town shows through. Words on it need a cream stroke. */ glass: { body: 0.6, rim: 3.5, drop: 5 },
  /** A button. */ button: { body: 0.9, rim: 4, drop: 7 },
  /** A row, a slot or a card lying inside a window. */ card: { body: 0.92, rim: 3, drop: 0, shine: 0.55 },
  /** A small tag, a counter, a price plate. */ chip: { body: 0.95, rim: 2.5, drop: 0, shine: 0.45 },
};

const PLUM = 0x534456;
/** A colour between two, f of the way from a to b. */
export function mix(a: number, b: number, f: number): number {
  const ch = (s: number) => Math.round((a >> s & 255) + ((b >> s & 255) - (a >> s & 255)) * f);
  return ch(16) << 16 | ch(8) << 8 | ch(0);
}
/** The deep shade of a colour: the same hue, stronger and darker, with a little of the game's plum in it. The rim and the soft shadow of a piece of jelly. */
export function deep(col: number): number {
  const r = (col >> 16 & 255) / 255, g = (col >> 8 & 255) / 255, b = (col & 255) / 255, max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  const h = d === 0 ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4, s = Math.min(0.6, (max ? d / max : 0) * 1.6 + 0.1), v = Math.min(0.6, max * 0.7);
  const f = (n: number) => { const k = (n + h) % 6; return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))); };
  return mix(f(5) << 16 | f(3) << 8 | f(1), PLUM, 0.35);
}
const shrink = (r: number | Corners, by: number): number | Corners => typeof r === 'number' ? Math.max(1, r - by) : { tl: Math.max(1, r.tl - by), tr: Math.max(1, r.tr - by), bl: Math.max(1, r.bl - by), br: Math.max(1, r.br - by) };
/** Draws one piece of jelly into `g`: x, y = its top left corner. */
export function jelly(g: G, x: number, y: number, w: number, h: number, r: number | Corners, col: number, look: JellyLook = {}): void {
  const body = look.body ?? 0.9, rim = look.rim ?? 4, shine = look.shine ?? 1, drop = look.drop ?? 0, dark = look.edge ?? deep(col), cap = Math.min(w, h) / 2;
  const rr: number | Corners = typeof r === 'number' ? Math.max(0, Math.min(r, cap)) : { tl: Math.min(r.tl, cap), tr: Math.min(r.tr, cap), bl: Math.min(r.bl, cap), br: Math.min(r.br, cap) }, top = typeof rr === 'number' ? rr : Math.max(rr.tl, rr.tr), low = typeof rr === 'number' ? rr : Math.max(rr.bl, rr.br);
  if (drop) g.fillStyle(dark, 0.3).fillRoundedRect(x, y + drop, w, h, rr);
  g.fillStyle(col, body).fillRoundedRect(x, y, w, h, rr);
  // denser toward its edge, as jelly is
  for (const [o, a] of [[3, 0.15], [8, 0.07]] as const) if (h > o * 5 && w > o * 5) g.lineStyle(6, dark, a).strokeRoundedRect(x + o, y + o, w - o * 2, h - o * 2, shrink(rr, o));
  if (shine > 0 && h >= 14 && w >= 20) {
    const sh = Math.min(h * 0.32, 26), ins = Math.max(6, Math.min(top * 0.55, 20)), sy = y + Math.min(h * 0.09, 9), lh = Math.min(h * 0.1, 9), lins = Math.max(w * 0.14, low * 0.6);
    g.fillStyle(0xffffff, 0.34 * shine).fillRoundedRect(x + ins, sy, w - ins * 2, sh, sh / 2);
    if (w - ins * 2 - sh * 0.6 > 4) g.fillStyle(0xffffff, 0.3 * shine).fillRoundedRect(x + ins + sh * 0.3, sy + 2, w - ins * 2 - sh * 0.6, sh * 0.42, sh * 0.21);
    if (w >= 110 && h >= 44) g.fillStyle(0xffffff, 0.85 * shine).fillRoundedRect(x + ins + 9, sy + 3.5, 20, 6, 3).fillCircle(x + ins + 37, sy + 6.5, 3);   // the little window of light a jelly toy has
    if (w - lins * 2 > 8) g.fillStyle(0xffffff, 0.2 * shine).fillRoundedRect(x + lins, y + h - lh * 2.1, w - lins * 2, lh, lh / 2);   // light gathers at the bottom
  }
  if (rim) g.lineStyle(rim, dark, 1).strokeRoundedRect(x, y, w, h, rr);
}
/** A bar with a tab standing on the middle of it, as one piece of jelly (owner, 2026-12-22: the line of numbers rides on the bottom bar).
 *  x, y, w, h, r: the bar. tab: its width and height, the roundness of its two top corners, and of the hollows where it meets the bar. */
export function jellyTabbed(g: G, x: number, y: number, w: number, h: number, r: number, tab: { w: number; h: number; r: number; hollow: number; /** How much lighter and denser the tab is than the bar, 0 to 1. */ frost?: number }, col: number, look: JellyLook = {}): void {
  const body = look.body ?? 0.9, rim = look.rim ?? 4, shine = look.shine ?? 1, drop = look.drop ?? 0, dark = look.edge ?? deep(col), R = Math.max(1, Math.min(r, h / 2, w / 2)), Q = Math.PI / 2;
  const tw = Math.min(tab.w, w - 2 * R - 4), x0 = x + (w - tw) / 2, x1 = x0 + tw, top = y - tab.h, tr = Math.max(1, Math.min(tab.r, tab.h / 2, tw / 2)), f = Math.max(0, Math.min(tab.hollow, tab.h - tr, x0 - x - R));
  /** The outline, dy lower and o inside the real one. */
  const trace = (dy: number, o = 0) => {
    const X = x + o, Y = y + o + dy, Wd = w - o * 2, Hd = h - o * 2, RR = Math.max(1, R - o), a0 = x0 + o, a1 = x1 - o, tp = top + o + dy, t = Math.max(1, tr - o), ff = f > 0.5 ? f + o : 0;
    g.beginPath(); g.moveTo(a0 + t, tp); g.lineTo(a1 - t, tp); g.arc(a1 - t, tp + t, t, -Q, 0);
    g.lineTo(a1, Y - ff); if (ff) g.arc(a1 + ff, Y - ff, ff, Math.PI, Q, true);
    g.lineTo(X + Wd - RR, Y); g.arc(X + Wd - RR, Y + RR, RR, -Q, 0); g.lineTo(X + Wd, Y + Hd - RR); g.arc(X + Wd - RR, Y + Hd - RR, RR, 0, Q);
    g.lineTo(X + RR, Y + Hd); g.arc(X + RR, Y + Hd - RR, RR, Q, Math.PI); g.lineTo(X, Y + RR); g.arc(X + RR, Y + RR, RR, Math.PI, 3 * Q);
    g.lineTo(a0 - ff, Y); if (ff) g.arc(a0 - ff, Y - ff, ff, Q, 0, true);
    g.lineTo(a0, tp + t); g.arc(a0 + t, tp + t, t, Math.PI, 3 * Q); g.closePath();
  };
  if (drop) { trace(drop); g.fillStyle(dark, 0.3).fillPath(); }
  trace(0); g.fillStyle(col, body).fillPath();
  if (tab.frost) g.fillStyle(mix(col, 0xffffff, 0.35), tab.frost).fillRoundedRect(x0 + 2, top + 2, tw - 4, tab.h, { tl: Math.max(1, tr - 2), tr: Math.max(1, tr - 2), bl: 0, br: 0 });
  // denser toward its edge, as jelly is
  for (const [o, a] of [[3, 0.15], [8, 0.07]] as const) if (h > o * 5 && tw > o * 5 && tab.h > o * 2) { trace(0, o); g.lineStyle(6, dark, a).strokePath(); }
  if (shine > 0) {
    const sh = Math.min(tab.h * 0.3, 14), ins = Math.max(8, tr * 0.8), lh = Math.min(h * 0.1, 9), lins = Math.max(w * 0.14, R * 0.6), sw = x0 - f - (x + R * 0.6) - 4;
    g.fillStyle(0xffffff, 0.34 * shine).fillRoundedRect(x0 + ins, top + 4, tw - ins * 2, sh, sh / 2);
    if (tw >= 110) g.fillStyle(0xffffff, 0.85 * shine).fillRoundedRect(x0 + ins + 9, top + 6, 20, 5, 2.5).fillCircle(x0 + ins + 36, top + 8.5, 2.5);   // the little window of light a jelly toy has
    if (sw > 8) g.fillStyle(0xffffff, 0.3 * shine).fillRoundedRect(x + R * 0.6, y + 5, sw, 7, 3.5).fillRoundedRect(x1 + f + 4, y + 5, sw, 7, 3.5);   // on the two shoulders
    if (w - lins * 2 > 8) g.fillStyle(0xffffff, 0.2 * shine).fillRoundedRect(x + lins, y + h - lh * 2.1, w - lins * 2, lh, lh / 2);   // light gathers at the bottom
  }
  if (rim) { trace(0); g.lineStyle(rim, dark, 1).strokePath(); }
}
/** A flat plate of frosted glass for what is no button: the numbers at the top, the clock (owner's pictures, 2026-12-22).
 *  No rim: a light edge instead. Solid enough that a name on the map never reads through the numbers on it. */
export function glass(g: G, x: number, y: number, w: number, h: number, r: number, col: number, body = 0.82): void {
  const rr = Math.max(1, Math.min(r, h / 2, w / 2)), sh = Math.min(h * 0.2, 9);
  g.fillStyle(deep(col), 0.16).fillRoundedRect(x, y + 3, w, h, rr);   // the softest shadow
  g.fillStyle(mix(col, 0xffffff, 0.3), body).fillRoundedRect(x, y, w, h, rr);
  if (w - rr * 1.2 > 8) g.fillStyle(0xffffff, 0.3).fillRoundedRect(x + rr * 0.6, y + 3, w - rr * 1.2, sh, sh / 2);   // light along the top
  g.lineStyle(2, 0xffffff, 0.55).strokeRoundedRect(x + 1, y + 1, w - 2, h - 2, Math.max(1, rr - 1));
}
/** A round piece of jelly around its middle. */
export function jellyDisc(g: G, x: number, y: number, r: number, col: number, look: JellyLook = {}): void {
  const body = look.body ?? 0.92, rim = look.rim ?? 3, shine = look.shine ?? 1, drop = look.drop ?? 0, dark = look.edge ?? deep(col);
  if (drop) g.fillStyle(dark, 0.3).fillCircle(x, y + drop, r);
  g.fillStyle(col, body).fillCircle(x, y, r);
  if (r > 12) g.lineStyle(4, dark, 0.13).strokeCircle(x, y, r - 3);
  if (shine > 0) { g.fillStyle(0xffffff, 0.4 * shine).fillEllipse(x - r * 0.06, y - r * 0.46, r * 1.15, r * 0.5); g.fillStyle(0xffffff, 0.85 * shine).fillCircle(x - r * 0.44, y - r * 0.44, Math.max(1.2, r * 0.13)); }
  if (rim) g.lineStyle(rim, dark, 1).strokeCircle(x, y, r);
}
/** A filling bar: a see-through track and jelly in it, f (0 to 1) of the way. */
export function jellyBar(g: G, x: number, y: number, w: number, h: number, f: number, col: number, track = 0x3e3242): void {
  g.fillStyle(track, 0.22).fillRoundedRect(x, y, w, h, h / 2);
  if (f <= 0) return;
  const fw = Math.max(h, w * Math.min(1, f));
  g.fillStyle(col, 1).fillRoundedRect(x, y, fw, h, h / 2);
  if (fw - h * 0.6 > 2) g.fillStyle(0xffffff, 0.45).fillRoundedRect(x + h * 0.3, y + h * 0.16, fw - h * 0.6, h * 0.3, h * 0.15);
}
