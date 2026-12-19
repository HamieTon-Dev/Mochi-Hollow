import type { Obstacle } from './mapgen.ts';

// Coarse walk grid + A*. Paths are smoothed (string-pulled) so Mochi walk in
// natural straight-ish lines instead of grid steps. Walking is visual only:
// economy rewards never depend on whether a Mochi reached its seat.

export type Pt = { x: number; y: number };

export class NavGrid {
  readonly cols: number; readonly rows: number;
  private blocked: Uint8Array;
  readonly w: number; readonly h: number; readonly cell: number;
  constructor(w: number, h: number, cell = 40) {
    this.w = w; this.h = h; this.cell = cell;
    this.cols = Math.ceil(w / cell); this.rows = Math.ceil(h / cell);
    this.blocked = new Uint8Array(this.cols * this.rows);
  }

  /** Mark an ellipse as blocked (or open again with value 0). */
  mark(o: Obstacle, v = 1): void {
    const c0 = Math.max(0, Math.floor((o.x - o.rx) / this.cell)), c1 = Math.min(this.cols - 1, Math.floor((o.x + o.rx) / this.cell));
    const r0 = Math.max(0, Math.floor((o.y - o.ry) / this.cell)), r1 = Math.min(this.rows - 1, Math.floor((o.y + o.ry) / this.cell));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const cx = (c + 0.5) * this.cell, cy = (r + 0.5) * this.cell;
      if (((cx - o.x) / o.rx) ** 2 + ((cy - o.y) / o.ry) ** 2 <= 1) this.blocked[r * this.cols + c] = v;
    }
  }
  /** Block everything outside a rectangle (locked land, map margins). */
  blockOutside(x0: number, y0: number, x1: number, y1: number): void {
    for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
      const cx = (c + 0.5) * this.cell, cy = (r + 0.5) * this.cell;
      if (cx < x0 || cx > x1 || cy < y0 || cy > y1) this.blocked[r * this.cols + c] = 1;
    }
  }
  setRect(x0: number, y0: number, x1: number, y1: number, v: number): void {
    for (let r = Math.max(0, Math.floor(y0 / this.cell)); r <= Math.min(this.rows - 1, Math.floor(y1 / this.cell)); r++)
      for (let c = Math.max(0, Math.floor(x0 / this.cell)); c <= Math.min(this.cols - 1, Math.floor(x1 / this.cell)); c++)
        this.blocked[r * this.cols + c] = v;
  }

  isOpen(x: number, y: number): boolean {
    const c = Math.floor(x / this.cell), r = Math.floor(y / this.cell);
    return c >= 0 && r >= 0 && c < this.cols && r < this.rows && !this.blocked[r * this.cols + c];
  }

  /** Nearest open point (spiral search), so targets inside props still resolve. */
  nearestOpen(p: Pt): Pt {
    if (this.isOpen(p.x, p.y)) return p;
    for (let rad = 1; rad < 30; rad++) for (let k = 0; k < 8 * rad; k++) {
      const a = (k / (8 * rad)) * Math.PI * 2, x = p.x + Math.cos(a) * rad * this.cell, y = p.y + Math.sin(a) * rad * this.cell;
      if (this.isOpen(x, y)) return { x, y };
    }
    return p;
  }

  private lineOpen(a: Pt, b: Pt): boolean {
    const d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.ceil(d / (this.cell * 0.5));
    for (let i = 1; i < n; i++) if (!this.isOpen(a.x + (b.x - a.x) * i / n, a.y + (b.y - a.y) * i / n)) return false;
    return true;
  }

  /** A* from a to b. Returns waypoints (excluding a). Falls back to a straight line. */
  find(a: Pt, b: Pt, maxNodes = 6000): Pt[] {
    const start = this.nearestOpen(a), goal = this.nearestOpen(b);
    if (this.lineOpen(start, goal)) return [this.isOpen(b.x, b.y) ? b : goal];
    const C = this.cols, idx = (c: number, r: number) => r * C + c;
    const sc = Math.floor(start.x / this.cell), sr = Math.floor(start.y / this.cell);
    const gc = Math.floor(goal.x / this.cell), gr = Math.floor(goal.y / this.cell);
    const g = new Map<number, number>(), from = new Map<number, number>();
    const open: [number, number][] = [];   // [f, node] binary heap
    const push = (f: number, n: number) => { open.push([f, n]); let i = open.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (open[p][0] <= open[i][0]) break; [open[p], open[i]] = [open[i], open[p]]; i = p; } };
    const pop = () => { const top = open[0], last = open.pop()!; if (open.length) { open[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < open.length && open[l][0] < open[m][0]) m = l; if (r < open.length && open[r][0] < open[m][0]) m = r; if (m === i) break; [open[m], open[i]] = [open[i], open[m]]; i = m; } } return top; };
    const h = (c: number, r: number) => Math.hypot(c - gc, r - gr);
    const s0 = idx(sc, sr), goalN = idx(gc, gr);
    g.set(s0, 0); push(h(sc, sr), s0);
    let found = false, expanded = 0;
    while (open.length && expanded++ < maxNodes) {
      const [, n] = pop();
      if (n === goalN) { found = true; break; }
      const c = n % C, r = (n / C) | 0, gn = g.get(n)!;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const nc = c + dc, nr = r + dr;
        if (nc < 0 || nr < 0 || nc >= C || nr >= this.rows) continue;
        const m = idx(nc, nr);
        if (this.blocked[m] || (dr && dc && (this.blocked[idx(c, nr)] || this.blocked[idx(nc, r)]))) continue;
        const ng = gn + (dr && dc ? 1.414 : 1);
        if (ng < (g.get(m) ?? Infinity)) { g.set(m, ng); from.set(m, n); push(ng + h(nc, nr), m); }
      }
    }
    if (!found) return [b];
    const cells: Pt[] = [];
    for (let n = goalN; n !== s0; n = from.get(n)!) cells.push({ x: (n % C + 0.5) * this.cell, y: (((n / C) | 0) + 0.5) * this.cell });
    cells.reverse(); cells[cells.length - 1] = goal;
    // string-pull: keep only the waypoints needed for clear straight segments
    const out: Pt[] = []; let anchor = start;
    for (let i = 0; i < cells.length; i++) {
      const next = cells[i + 1];
      if (!next || !this.lineOpen(anchor, next)) { out.push(cells[i]); anchor = cells[i]; }
    }
    return out;
  }

  /** Debug overlay data: blocked cell centres. */
  blockedCells(): Pt[] {
    const out: Pt[] = [];
    for (let i = 0; i < this.blocked.length; i++) if (this.blocked[i]) out.push({ x: (i % this.cols) * this.cell, y: ((i / this.cols) | 0) * this.cell });
    return out;
  }
}
