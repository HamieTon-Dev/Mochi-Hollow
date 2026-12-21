// Four or five roads from the edges of every map to its middle, for visitors (owner, 2026-12-20). Worked out from the layout, so they never run
// through a building, a machine, a cart or a name on the ground. No engine here: tests/roads.test.ts checks every biome.
import { placesOf } from '../data/places.ts';
import { CONCERT, LARGE } from '../data/venues.ts';
import { decorSlots } from '../game/goals.ts';
import { type Box, festSpot, worldPoint } from './layout.ts';
import type { Pt } from './nav.ts';

export type Side = 'north' | 'south' | 'west' | 'east';
export type Road = { side: Side; /** From outside the map to the place where a visitor waits. */ way: Pt[]; /** The gate or signpost at the edge. */ post: Pt };
const CELL = 40, HALF = 62;

const isLarge = (size: { w: number }) => size.w === LARGE.w;
/** Ground that roads keep off, with the names under things. */
export function kept(biome: string, size: { w: number; h: number }): Box[] {
  const l = placesOf(biome, isLarge(size)), d = l.def, at = (p: { u: number; v: number }, l: number, t: number, r: number, b: number): Box => { const q = worldPoint(size, p.u, p.v); return { x0: q.x - l, y0: q.y - t, x1: q.x + r, y1: q.y + b }; };
  return [at(d.hatchery, 120, 180, 120, 190), ...(l.concert ? [at(l.concert, CONCERT.w / 2, CONCERT.h / 2, CONCERT.w / 2, CONCERT.h / 2)] : []), ...l.displays.map(p => at(p, 150, 190, 150, 92)), ...(l.sign ? [at(l.sign, 95, 150, 95, 88)] : []), ...d.territories.flatMap(t => [...t.plots.map(p => at(p, 118, 125, 118, 92)), ...t.spots.map(p => at(p, p.prop.includes('hot_spring') ? 135 : 85, 70, p.prop.includes('hot_spring') ? 135 : 85, 45))]),
    ...Object.values(l.machine).map(p => at(p, 105, 120, 105, 98)), ...[...(l.cart ? [l.cart] : []), l.shop].map(p => at(p, 118, 120, 118, 92)), at(festSpot(biome, l.wide), 150, 90, 180, 40)];
}

/** Decoration spots: in a large town no road runs through one, in a small one it goes round them where it can. */
const soft = (biome: string, size: { w: number; h: number }) => decorSlots(biome, isLarge(size)).map(p => worldPoint(size, p.u, p.v));

const memory = new Map<string, Road[]>();
export function roadsOf(biome: string, size: { id?: string; w: number; h: number }): Road[] {
  const key = `${biome}:${size.w}`, hit = memory.get(key); if (hit) return hit;
  const { w: W, h: H } = size, C = Math.ceil(W / CELL), N = Math.ceil(H / CELL), boxes = kept(biome, size), wide = isLarge(size), d = placesOf(biome, wide).def, hub = worldPoint(size, d.hatchery.u, d.hatchery.v), land = d.territories[0].region;
  const mid = (i: number) => ({ x: (i % C + 0.5) * CELL, y: (Math.floor(i / C) + 0.5) * CELL }), away = (p: Pt) => Math.min(...boxes.map(b => Math.hypot(Math.max(b.x0 - p.x, 0, p.x - b.x1), Math.max(b.y0 - p.y, 0, p.y - b.y1))));
  const decorAt = soft(biome, size).map(p => ({ x0: p.x - 70, y0: p.y - 50, x1: p.x + 70, y1: p.y + 30 })), offDecor = (p: Pt) => Math.min(...decorAt.map(b => Math.hypot(Math.max(b.x0 - p.x, 0, p.x - b.x1), Math.max(b.y0 - p.y, 0, p.y - b.y1))));
  const room = Float32Array.from({ length: C * N }, (_, i) => wide ? Math.min(away(mid(i)), offDecor(mid(i)) + 10) : away(mid(i))), cost = new Float64Array(C * N).fill(Infinity), from = new Int32Array(C * N).fill(-1);
  // spread out from the middle; ground close to a building costs more, so roads keep their distance where they can
  const top = worldPoint(size, 0, land[1]).y + 60, low = worldPoint(size, 0, land[3]).y - 60, heap: [number, number][] = [];
  const decor = soft(biome, size), extra = Float32Array.from({ length: C * N }, (_, i) => { const p = mid(i); return decor.some(q => Math.abs(q.x - p.x) < 85 && Math.abs(q.y - p.y) < 60) ? 2.5 : 0; });
  /** Land that is still for sale costs more: a road from the west or the east keeps to the middle land, so visitors have open roads from the start. */
  const sale = Float32Array.from({ length: C * N }, (_, i) => { const y = mid(i).y; return wide && (y < top + 40 || y > low - 40) ? 1.6 : 0; });
  const push = (f: number, n: number) => { heap.push([f, n]); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const t = heap[0], l = heap.pop()!; if (heap.length) { heap[0] = l; let i = 0; for (;;) { const a = 2 * i + 1, b = a + 1; let m = i; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (b < heap.length && heap[b][0] < heap[m][0]) m = b; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return t; };
  for (let i = 0; i < C * N; i++) { const p = mid(i), r = Math.hypot(p.x - hub.x, p.y - hub.y); if (room[i] >= HALF * 0.6 && r < 480 && p.y > top && p.y < low) { cost[i] = r * 1.5; push(cost[i], i); } }
  const spread = () => { while (heap.length) {
    const [f, n] = pop(); if (f > cost[n]) continue;
    const c = n % C, r = Math.floor(n / C);
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const x = c + dc, y = r + dr, m = y * C + x; if ((!dr && !dc) || x < 0 || y < 0 || x >= C || y >= N || room[m] < HALF * 0.42 || (dr && dc && (room[r * C + x] < HALF * 0.42 || room[y * C + c] < HALF * 0.42))) continue;
      const g = f + CELL * (dr && dc ? 1.414 : 1) * (1 + extra[m] + sale[m] + 2.2 * Math.max(0, 1 - room[m] / 150)); if (g < cost[m]) { cost[m] = g; from[m] = n; push(g, m); }
    }
  } };
  spread();
  // a land with no way through to the middle gets a waiting place of its own, where there is most room
  for (const [a, b] of [[0.2, 0.3], [0.62, 0.8]]) {
    let best = -1, top2 = 0; for (let i = 0; i < C * N; i++) { const p = mid(i), v = Math.min(room[i], 160) - Math.abs(p.x - W / 2) * 0.05; if (cost[i] === Infinity && p.y > a * H && p.y < b * H && p.x > 420 && p.x < W - 420 && room[i] > 55 && !extra[i] && v > top2) { best = i; top2 = v; } }
    if (best >= 0) { cost[best] = 0; push(0, best); spread(); }
  }
  const ends: { side: Side; i: number; f: number }[] = [];
  for (let c = Math.ceil(420 / CELL); c < C - 420 / CELL; c++) { ends.push({ side: 'north', i: c, f: cost[c] }, { side: 'south', i: (N - 1) * C + c, f: cost[(N - 1) * C + c] }); }
  for (let r = Math.ceil(560 / CELL); r < N - 480 / CELL; r++) { ends.push({ side: 'west', i: r * C, f: cost[r * C] }, { side: 'east', i: r * C + C - 1, f: cost[r * C + C - 1] }); }
  // one on every side first, then a fifth where there is most room
  const chosen: typeof ends = [], gapTo = (e: typeof ends[number]) => Math.min(9999, ...chosen.map(o => { const a = mid(e.i), b = mid(o.i); return Math.hypot(a.x - b.x, a.y - b.y); }));
  for (const sides of [['west'], ['east'], ['north'], ['south'], ['west', 'east']] as Side[][]) {
    const best = ends.filter(e => sides.includes(e.side) && Number.isFinite(e.f) && gapTo(e) > H * 0.2).sort((a, b) => (a.f - Math.min(gapTo(a), 1500) * 0.7) - (b.f - Math.min(gapTo(b), 1500) * 0.7))[0]; if (best) chosen.push(best);
  }
  const roads = chosen.map(({ side, i }): Road => {
    const cells: Pt[] = []; for (let n = i; n >= 0; n = from[n]) cells.push(mid(n));
    // round off the corners of the grid
    let way = cells; for (let k = 0; k < 6; k++) way = way.map((p, j) => j && j < way.length - 1 ? { x: (way[j - 1].x + p.x * 2 + way[j + 1].x) / 4, y: (way[j - 1].y + p.y * 2 + way[j + 1].y) / 4 } : p);
    const out = side === 'north' ? { x: way[0].x, y: -60 } : side === 'south' ? { x: way[0].x, y: H + 60 } : { x: side === 'west' ? -60 : W + 60, y: way[0].y };
    const edge = way.find(p => side === 'north' ? p.y > 430 * H / 3840 : side === 'south' ? p.y < H - 130 : side === 'west' ? p.x > 290 : p.x < W - 290) ?? way[0];
    return { side, way: [out, ...way], post: side === 'north' || side === 'south' ? edge : { x: edge.x, y: edge.y + 118 } };
  });
  memory.set(key, roads); return roads;
}
