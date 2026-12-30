// Where the two button groups sit. They only ever lie along an edge of the screen: a row at the top or bottom, a column at the left or right.
// Nothing may overlap, and the middle of the screen stays free. Engine-free, so every screen size can be tested.
export type Edge = 'left' | 'right' | 'top' | 'bottom';
/** along: 0 to 1 between the two ends of the free stretch. gap: 0 close together, 1 well apart. */
export type Dock = { edge: Edge; along: number; gap: number };
export type Rect = { x0: number; y0: number; x1: number; y1: number };
/** w, h: one button. slim: how narrow it may get in a row. scale: wished size of everything.
 *  rider: something that rides on the inner side of a row (the line of numbers above the bottom bar), in the group's own size: its room stays free too. */
export type Group = { n: number; w: number; h: number; slim?: number; scale: number; dock: Dock; rider?: Size; /** The least length of the group as a row, in its own size: few buttons lie in the middle of it. */ min?: number };
export type Size = { w: number; h: number };
export type Screen = { w: number; h: number; inset: { top: number; bottom: number; left: number; right: number }; /** Taken already: top bar, hints. */ taken: Rect[] };
export type Place = { x: number; y: number; scale: number; row: boolean; step: number; w: number; rect: Rect; /** Free stretch and own length, along the edge. */ lo: number; hi: number; len: number; ok: boolean };

const MARGIN = 12, PAD = 10, GAP_MIN = 6, GAP_MORE = 22;
/** Smallest size a group may shrink to, compared with the size the player chose. */
export const SHRINK = 0.52;
export const isRow = (e: Edge): boolean => e === 'top' || e === 'bottom';
export const touch = (a: Rect, b: Rect, pad = 0): boolean => a.x0 < b.x1 + pad && b.x0 < a.x1 + pad && a.y0 < b.y1 + pad && b.y0 < a.y1 + pad;
export const middle = (s: Screen): Rect => ({ x0: s.w / 3, x1: s.w * 2 / 3, y0: s.h / 3, y1: s.h * 2 / 3 });

function place(s: Screen, g: Group, taken: Rect[]): Place {
  const row = isRow(g.dock.edge), far = g.dock.edge === 'right' || g.dock.edge === 'bottom', I = s.inset, n = Math.max(1, g.n);
  // along the edge = u, away from the edge = v
  const u0 = (row ? I.left : I.top) + MARGIN, u1 = (row ? s.w - I.right : s.h - I.bottom) - MARGIN;
  const side = row ? (far ? s.h - I.bottom : I.top) : (far ? s.w - I.right : I.left), thick = row ? g.h : g.w, item = row ? g.w : g.h, least = row ? g.slim ?? g.w : g.h;
  const wish = GAP_MIN + GAP_MORE * g.dock.gap;
  let depth = MARGIN, best: Place | null = null;
  for (let tries = 0; tries < 6; tries++) {
    const band = (z: number): [number, number] => far ? [side - depth - z * thick, side - depth] : [side + depth, side + depth + z * thick];
    const [v0, v1] = band(g.scale), hits = taken.map(t => row ? { u0: t.x0, u1: t.x1, v0: t.y0, v1: t.y1 } : { u0: t.y0, u1: t.y1, v0: t.x0, v1: t.x1 }).filter(t => t.v0 < v1 + PAD && t.v1 > v0 - PAD).sort((a, b) => a.u0 - b.u0);
    let lo = u0, hi = u0, from = u0;   // the longest free stretch
    for (const t of [...hits, { u0: u1 + PAD, u1: u1 + PAD }]) { if (t.u0 - PAD - from > hi - lo) { lo = from; hi = t.u0 - PAD; } from = Math.max(from, t.u1 + PAD); }
    const least0 = row ? g.min ?? 0 : 0, room = hi - lo, fit = (gap: number) => room / Math.max(least0, n * least + (n - 1) * gap);
    const gap = Math.max(GAP_MIN, Math.min(wish, n > 1 ? (room / g.scale - n * least) / (n - 1) : wish)), z = Math.min(g.scale, fit(gap)), w = Math.min(item, (room / z - (n - 1) * gap) / n), len = z * Math.max(least0, n * w + (n - 1) * gap);
    const c = lo + len / 2 + Math.min(1, Math.max(0, g.dock.along)) * Math.max(0, room - len), [a, b] = band(z), mid = (a + b) / 2;
    const rect = row ? { x0: c - len / 2, x1: c + len / 2, y0: a, y1: b } : { x0: a, x1: b, y0: c - len / 2, y1: c + len / 2 };
    const home = rect.x0 >= I.left && rect.x1 <= s.w - I.right && rect.y0 >= I.top && rect.y1 <= s.h - I.bottom && (far ? mid > (row ? s.h : s.w) / 2 : mid < (row ? s.h : s.w) / 2);   // on the screen, in the half of its own edge
    const ok = home && z >= g.scale * SHRINK && room > 0 && !touch(rect, middle(s)) && !taken.some(t => touch(rect, t));
    const p: Place = { x: row ? c : mid, y: row ? mid : c, scale: z, row, step: w + gap, w: row ? w : g.w, rect, lo, hi, len, ok };
    if (!best || (p.ok && !best.ok) || (p.ok === best.ok && p.scale > best.scale + 0.05)) best = p;
    if (p.ok && z >= g.scale * 0.85 || !hits.length) break;
    depth = Math.max(depth + 1, ...hits.map(t => (far ? side - t.v0 : t.v1 - side) + PAD));   // next to what is in the way
  }
  return best!;
}
export type Pair = { menu: Place; side: Place; ok: boolean };
/** Where a rider lies: on the inner side of its row, in the middle of it, and never off the screen. */
export function riding(s: Screen, p: Place, r: Size): Rect {
  const half = r.w * p.scale / 2, h = r.h * p.scale, top = p.y < s.h / 2, lo = s.inset.left + MARGIN + half, hi = s.w - s.inset.right - MARGIN - half;
  const x = lo > hi ? s.w / 2 : Math.min(hi, Math.max(lo, p.x));
  return { x0: x - half, x1: x + half, y0: top ? p.rect.y1 : p.rect.y0 - h, y1: top ? p.rect.y1 + h : p.rect.y0 };
}
/** Rows first, then columns in the height that is left. The menu always lies nearest to the edge. */
export function arrange(s: Screen, menu: Group, side: Group): Pair {
  const taken = [...s.taken], got: Partial<Record<'menu' | 'side', Place>> = {};
  for (const row of [true, false]) for (const [k, g] of [['menu', menu], ['side', side]] as const) if (isRow(g.dock.edge) === row) { const p = got[k] = place(s, g, taken); if (g.n) taken.push(p.rect); if (g.rider && p.row) taken.push(riding(s, p, g.rider)); }
  const a = got.menu!, b = got.side!;
  return { menu: a, side: b, ok: a.ok && (!side.n || b.ok) };
}
/** The edge nearest to a finger; the edge it is on now holds on a little, so it never flickers. */
export function nearest(s: Screen, x: number, y: number, now: Edge): Edge {
  const d: Record<Edge, number> = { left: x, right: s.w - x, top: y, bottom: s.h - y }; d[now] -= 40;
  return (Object.keys(d) as Edge[]).reduce((a, b) => d[b] < d[a] ? b : a);
}
