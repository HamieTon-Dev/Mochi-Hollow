import type { Obstacle } from './mapgen.ts';

// Coarse walk grid + A*. Paths are smoothed (string-pulled) so Mochi walk in
// natural straight-ish lines instead of grid steps. Walking is visual only:
// economy rewards never depend on whether a Mochi reached its seat.

export type Pt = { x: number; y: number };

/** Half the width of a Mochi's feet: props are widened by this, so a body never brushes them. */
const BODY = 18;
/** Solid ground under a prop whose picture stands on (x, y). `half` = half its width at the base. */
export const footprint = (x: number, y: number, half: number): Obstacle =>
  ({ x, y: y - half * 0.4, rx: half + BODY, ry: (half + BODY) * 0.42 });

export class NavGrid {
  readonly cols: number; readonly rows: number;
  private blocked: Uint8Array;
  readonly w: number; readonly h: number; readonly cell: number;
  constructor(w: number, h: number, cell = 20) {
    this.w = w; this.h = h; this.cell = cell;
    this.cols = Math.ceil(w / cell); this.rows = Math.ceil(h / cell);
    this.blocked = new Uint8Array(this.cols * this.rows);
  }

  /** Block an ellipse. Blocks are counted, so `unmark` never opens a neighbouring prop. */
  mark(o: Obstacle): void { this.change(o, 1); }
  unmark(o: Obstacle): void { this.change(o, -1); }
  private change(o: Obstacle, by: number): void {
    const c0 = Math.max(0, Math.floor((o.x - o.rx) / this.cell)), c1 = Math.min(this.cols - 1, Math.floor((o.x + o.rx) / this.cell));
    const r0 = Math.max(0, Math.floor((o.y - o.ry) / this.cell)), r1 = Math.min(this.rows - 1, Math.floor((o.y + o.ry) / this.cell));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const cx = (c + 0.5) * this.cell, cy = (r + 0.5) * this.cell;
      if (((cx - o.x) / o.rx) ** 2 + ((cy - o.y) / o.ry) ** 2 <= 1) this.blocked[r * this.cols + c] += by;
    }
  }
  /** Block everything outside a rectangle (locked land, map margins). */
  blockOutside(x0: number, y0: number, x1: number, y1: number): void {
    for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
      const cx = (c + 0.5) * this.cell, cy = (r + 0.5) * this.cell;
      if (cx < x0 || cx > x1 || cy < y0 || cy > y1) this.blocked[r * this.cols + c]++;
    }
  }
  blockRect(x0: number, y0: number, x1: number, y1: number): void {
    for (let r = Math.max(0, Math.floor(y0 / this.cell)); r <= Math.min(this.rows - 1, Math.floor(y1 / this.cell)); r++)
      for (let c = Math.max(0, Math.floor(x0 / this.cell)); c <= Math.min(this.cols - 1, Math.floor(x1 / this.cell)); c++)
        this.blocked[r * this.cols + c]++;
  }

  /** A second grid with the same blocks, mirrored left to right if asked. */
  copy(flip = false): NavGrid {
    const n = new NavGrid(this.w, this.h, this.cell);
    for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) n.blocked[r * this.cols + (flip ? this.cols - 1 - c : c)] = this.blocked[r * this.cols + c];
    return n;
  }

  isOpen(x: number, y: number): boolean {
    const c = Math.floor(x / this.cell), r = Math.floor(y / this.cell);
    return c >= 0 && r >= 0 && c < this.cols && r < this.rows && !this.blocked[r * this.cols + c];
  }

  /** Nearest open point (spiral search), so targets inside props still resolve. */
  nearestOpen(p: Pt): Pt {
    if (this.isOpen(p.x, p.y)) return p;
    for (let rad = 1; rad < 60; rad++) for (let k = 0; k < 8 * rad; k++) {
      const a = (k / (8 * rad)) * Math.PI * 2, x = p.x + Math.cos(a) * rad * this.cell, y = p.y + Math.sin(a) * rad * this.cell;
      if (this.isOpen(x, y)) return { x, y };
    }
    return p;
  }

  /** Is every cell the straight line touches open? Walks cell by cell, so corners are never clipped. */
  private lineOpen(a: Pt, b: Pt): boolean {
    const k = this.cell, dx = b.x - a.x, dy = b.y - a.y, sx = Math.sign(dx), sy = Math.sign(dy);
    let c = Math.floor(a.x / k), r = Math.floor(a.y / k);
    const ec = Math.floor(b.x / k), er = Math.floor(b.y / k);
    let tx = sx ? ((c + (sx > 0 ? 1 : 0)) * k - a.x) / dx : Infinity, ty = sy ? ((r + (sy > 0 ? 1 : 0)) * k - a.y) / dy : Infinity;
    const openCell = (cc: number, rr: number) => cc >= 0 && rr >= 0 && cc < this.cols && rr < this.rows && !this.blocked[rr * this.cols + cc];
    for (let left = Math.abs(ec - c) + Math.abs(er - r); ; left--) {
      if (!openCell(c, r)) return false;
      if (left <= 0) return true;
      if (Math.abs(tx - ty) < 1e-9) {   // exactly through a corner: both neighbours must be open
        if (!openCell(c + sx, r) || !openCell(c, r + sy)) return false;
        c += sx; r += sy; tx += k / Math.abs(dx); ty += k / Math.abs(dy); left--;
      } else if (tx < ty) { c += sx; tx += k / Math.abs(dx); } else { r += sy; ty += k / Math.abs(dy); }
    }
  }

  /**
   * A* from a to b. Returns waypoints (excluding a) that never cross a blocked cell, except the first
   * step out of a prop the walker is already standing in. If b cannot be reached: as close as possible.
   */
  find(a: Pt, b: Pt): Pt[] {
    const start = this.nearestOpen(a), goal = this.nearestOpen(b), lead = start === a ? [] : [start];
    if (this.lineOpen(start, goal)) return [...lead, goal];
    const C = this.cols, N = C * this.rows, cell = this.cell;
    const sc = Math.floor(start.x / cell), sr = Math.floor(start.y / cell);
    const gc = Math.floor(goal.x / cell), gr = Math.floor(goal.y / cell);
    const g = new Float32Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), done = new Uint8Array(N);
    const open: [number, number][] = [];   // [f, node] binary heap
    const push = (f: number, n: number) => { open.push([f, n]); let i = open.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (open[p][0] <= open[i][0]) break; [open[p], open[i]] = [open[i], open[p]]; i = p; } };
    const pop = () => { const top = open[0], last = open.pop()!; if (open.length) { open[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < open.length && open[l][0] < open[m][0]) m = l; if (r < open.length && open[r][0] < open[m][0]) m = r; if (m === i) break; [open[m], open[i]] = [open[i], open[m]]; i = m; } } return top; };
    const h = (c: number, r: number) => Math.hypot(c - gc, r - gr);
    const s0 = sr * C + sc, goalN = gr * C + gc;
    g[s0] = 0; push(h(sc, sr), s0);
    let best = s0, bestH = h(sc, sr);
    while (open.length) {
      const n = pop()[1];
      if (done[n]) continue;
      done[n] = 1;
      const c = n % C, r = (n / C) | 0, left = h(c, r);
      if (left < bestH) { best = n; bestH = left; }
      if (n === goalN) break;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const nc = c + dc, nr = r + dr;
        if (nc < 0 || nr < 0 || nc >= C || nr >= this.rows) continue;
        const m = nr * C + nc;
        if (this.blocked[m] || (dr && dc && (this.blocked[r * C + nc] || this.blocked[nr * C + c]))) continue;
        const ng = g[n] + (dr && dc ? 1.414 : 1);
        if (ng < g[m]) { g[m] = ng; from[m] = n; push(ng + h(nc, nr), m); }
      }
    }
    const cells: Pt[] = [];
    for (let n = best; n !== s0; n = from[n]) cells.push({ x: (n % C + 0.5) * cell, y: (((n / C) | 0) + 0.5) * cell });
    cells.reverse();
    if (best === goalN && cells.length) cells[cells.length - 1] = goal;
    // string-pull: keep only the waypoints needed for clear straight segments
    const out: Pt[] = []; let anchor = start;
    for (let i = 0; i < cells.length; i++) {
      const next = cells[i + 1];
      if (!next || !this.lineOpen(anchor, next)) { out.push(cells[i]); anchor = cells[i]; }
    }
    return [...lead, ...out];
  }

  /** Debug overlay data: blocked cell centres. */
  blockedCells(): Pt[] {
    const out: Pt[] = [];
    for (let i = 0; i < this.blocked.length; i++) if (this.blocked[i]) out.push({ x: (i % this.cols) * this.cell, y: ((i / this.cols) | 0) * this.cell });
    return out;
  }
}
