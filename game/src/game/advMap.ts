// Draws up one village from a number: the same number always gives the same village. No engine here, so tests can walk through thousands of them.
// Nothing ever blocks the way: every place a task needs is checked by a walk from the entry, and a plan that fails is drawn again.
import { footprint, NavGrid, type Pt } from '../world/nav.ts';
import { ADV, TASKS, type TaskKind } from '../data/adventures.ts';

export const LAND = { w: 2400, h: 3600 } as const;
export type AdvProp = { kind: 'tree' | 'plant' | 'log' | 'house' | 'kitchen' | 'well' | 'gate' | 'lamp' | 'lily' | 'reeds'; x: number; y: number; scale: number; pick: number; flip: boolean };
export type AdvTask = { kind: TaskKind; items: Pt[]; /** Where the final job is done. */ goal: Pt | null; /** The house it is about. */ house: number };
export type AdvMap = {
  entry: Pt; start: Pt; roads: Pt[][]; river: Pt[]; ponds: { x: number; y: number; r: number }[]; bridge: (Pt & { broken: boolean }) | null;
  props: AdvProp[]; houses: Pt[]; tasks: AdvTask[]; nav: NavGrid; /** The way while the bridge is broken. */ cut: NavGrid | null; /** Places the villagers stand at. */ folk: Pt[];
};
export const mix = (n: number): number => { let x = (n ^ 0x9e3779b9) >>> 0; x = Math.imul(x ^ (x >>> 16), 0x21f0aaad); x = Math.imul(x ^ (x >>> 15), 0x735a2d97); return (x ^ (x >>> 15)) >>> 0; };
export const rng = (seed: number) => { let t = mix(seed); return () => { t = (t + 0x6d2b79f5) >>> 0; let x = Math.imul(t ^ (t >>> 15), t | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; };
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

/** A soft line through points, one point every `gap`. */
export function curve(r: Pt[], gap = 45): Pt[] {
  const out: Pt[] = [], P = (i: number) => r[Math.max(0, Math.min(r.length - 1, i))];
  const q = (a: number, b: number, c: number, d: number, t: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  for (let i = 0; i < r.length - 1; i++) {
    const [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)], n = Math.max(1, Math.ceil(dist(b, c) / gap));
    for (let k = 0; k < n; k++) out.push({ x: q(a.x, b.x, c.x, d.x, k / n), y: q(a.y, b.y, c.y, d.y, k / n) });
  }
  return [...out, r[r.length - 1]];
}

/** Which five things a village needs. A river village often has a broken bridge. */
export function tasksOf(seed: number): { kinds: TaskKind[]; river: boolean } {
  const r = rng(seed ^ 0x51ed), river = r() < 0.6, pool = (Object.keys(TASKS) as TaskKind[]).filter(k => k !== 'bridge'), kinds: TaskKind[] = river && r() < 0.65 ? ['bridge'] : [];
  while (kinds.length < ADV.tasks) { const k = pool.splice(Math.floor(r() * pool.length), 1)[0]; if (!kinds.some(x => TASKS[x].game === 'hammer' && TASKS[k].game === 'hammer')) kinds.push(k); }
  return { kinds, river };
}
/** Cells that can be walked to from a point. */
export function reach(nav: NavGrid, from: Pt): Uint8Array {
  const seen = new Uint8Array(nav.cols * nav.rows), c0 = Math.floor(from.x / nav.cell), r0 = Math.floor(from.y / nav.cell), stack = [r0 * nav.cols + c0];
  const open = (c: number, r: number) => nav.isOpen((c + 0.5) * nav.cell, (r + 0.5) * nav.cell);
  if (!open(c0, r0)) return seen;
  seen[stack[0]] = 1;
  while (stack.length) {
    const n = stack.pop()!, c = n % nav.cols, r = (n / nav.cols) | 0;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const m = (r + dr) * nav.cols + c + dc; if (c + dc >= 0 && c + dc < nav.cols && r + dr >= 0 && r + dr < nav.rows && !seen[m] && open(c + dc, r + dr)) { seen[m] = 1; stack.push(m); } }
  }
  return seen;
}
export const reached = (nav: NavGrid, seen: Uint8Array, p: Pt) => !!seen[Math.floor(p.y / nav.cell) * nav.cols + Math.floor(p.x / nav.cell)];

/** The gap in a broken bridge. */
export const bridgeGap = (b: Pt) => ({ x0: b.x - 200, y0: b.y - 50, x1: b.x + 200, y1: b.y + 30 });
const SOLID = { tree: 34, house: 122, kitchen: 105, well: 62, lamp: 26, log: 0, plant: 0, gate: 0, lily: 0, reeds: 0 } as const;
const TALL = { tree: 190, house: 250, kitchen: 200, well: 150 } as const;

export function makeVillage(seed: number): AdvMap {
  for (let i = 0; i < 300; i++) { const m = plan(seed, mix(seed + i * 7919)); if (m) return m; }
  throw new Error(`No village for ${seed}`);
}

function plan(seed: number, roll: number): AdvMap | null {
  const { w: W, h: H } = LAND, r = rng(roll), R = (a: number, b: number) => a + (b - a) * r(), { kinds, river } = tasksOf(seed);
  const flip = r() < 0.5, X = (x: number) => flip ? W - x : x, nav = new NavGrid(W, H);
  const swing = R(60, 170), turn = R(0, 6.28), long = R(420, 760), rx = (y: number) => 1210 + swing * Math.sin(y / long + turn);
  // everything is planned with the entry on the left; `X` mirrors it at the end
  const entry = { x: R(660, 860), y: H }, start = { x: entry.x, y: H - 600 }, by = R(1450, 2250), bridge = river ? { x: rx(by), y: by } : null;
  const wide = 118, side = (p: Pt) => p.x < rx(p.y) ? 0 : 1, wet = (x: number, y: number, pad = 0) => river && Math.abs(x - rx(y)) < wide + pad;
  const slots = [{ x: 450, y: 700 }, { x: 800, y: 1050 }, { x: 440, y: 1480 }, { x: 440, y: 2120 }, { x: 440, y: 2720 }, { x: 1960, y: 680 }, { x: 1600, y: 1080 }, { x: 1990, y: 1500 }, { x: 1620, y: 1980 }, { x: 1980, y: 2420 }, { x: 1640, y: 2900 }].map(p => ({ x: p.x + R(-70, 70), y: p.y + R(-80, 80) }));
  for (const p of slots) for (let k = 0; k < 40 && wet(p.x, p.y, 190); k++) p.x += p.x < rx(p.y) ? -12 : 12;
  const houses: Pt[] = [], spare: Pt[] = [];
  const many = 5 + Math.floor(r() * 2), order = slots.map(p => ({ p, k: r() })).sort((a, b) => a.k - b.k).map(x => x.p);
  for (const p of order) (houses.length < many && Math.abs(p.y - by) > (river ? 170 : 0) ? houses : spare).push(p);
  const kitchen = kinds.includes('soup') ? spare.shift() ?? null : null, well = r() < 0.6 ? spare.shift() ?? null : null;
  if (houses.length < 5 || (kinds.includes('soup') && !kitchen)) return null;

  // roads: from the gate up the near side, over the bridge, then a branch to every door
  const near = { x: R(660, 820), y: by }, far = { x: Math.min(W - 420, rx(by) + R(330, 430)), y: by + R(-40, 40) };
  const trunk = river ? curve([{ x: entry.x, y: H + 60 }, { x: entry.x + R(-40, 40), y: H - 420 }, { x: near.x + R(-30, 30), y: (H - 420 + by) / 2 }, near, { x: rx(by) - 190, y: by }, { x: rx(by) + 190, y: by }, far])
    : curve([{ x: entry.x, y: H + 60 }, { x: entry.x + R(-40, 40), y: H - 420 }, { x: near.x + R(-60, 60), y: (H - 420 + by) / 2 }, { x: R(1050, 1300), y: by }, far]);
  const roads = [trunk], door = (h: Pt) => ({ x: h.x, y: h.y + 62 });
  for (const h of [...houses, ...(kitchen ? [kitchen] : [])]) {
    const d = door(h), from = trunk.filter(p => p.y < H - 300 && (!river || (side(p) === side(d) && !wet(p.x, p.y, 60)))).sort((a, b) => dist(a, d) - dist(b, d))[0];
    if (!from) return null;
    let mid = { x: (from.x + d.x) / 2 + R(-50, 50), y: (from.y + d.y) / 2 + R(-30, 30) };
    for (let k = 0; k < 30 && wet(mid.x, mid.y, 90); k++) mid = { ...mid, x: mid.x + (side(d) ? 14 : -14) };
    // come to the door from below, so the road never runs through the house
    roads.push(curve(d.y - 62 > from.y ? [from, { x: d.x + (from.x < d.x ? -215 : 215), y: (from.y + d.y) / 2 }, { x: d.x + (from.x < d.x ? -170 : 170), y: d.y + 45 }, d] : [from, mid, d]));
  }
  const road = roads.flat();
  // no road runs through a house
  if ([...houses, ...(kitchen ? [kitchen] : [])].some(h => road.some(p => Math.abs(p.x - h.x) < 150 && p.y > h.y - 150 && p.y < h.y + 10))) return null;
  if (river && roads.slice(1).some(l => l.some(p => wet(p.x, p.y, 20)))) return null;

  const props: AdvProp[] = [], put = (kind: AdvProp['kind'], x: number, y: number, scale: number) => { props.push({ kind, x, y, scale, pick: r(), flip: r() < 0.5 }); };
  houses.forEach(h => put('house', h.x, h.y, 1.25)); if (kitchen) put('kitchen', kitchen.x, kitchen.y, 1.05); if (well) put('well', well.x, well.y, 0.95);
  put('gate', entry.x, H - 215, 1.35);
  const ponds: AdvMap['ponds'] = [], big = [...houses, ...(kitchen ? [kitchen] : []), ...(well ? [well] : [])];
  const free = (x: number, y: number, fromRoad: number, fromBig: number) => road.every(p => Math.hypot(p.x - x, p.y - y) > fromRoad) && big.every(p => Math.hypot(p.x - x, (p.y - 60) - y) > fromBig) && ponds.every(p => Math.hypot(p.x - x, p.y - y) > p.r + 70);
  if (!river) for (let i = 0, want = 1 + Math.floor(r() * 4); i < 90 && ponds.length < want; i++) { const p = { x: R(420, W - 420), y: R(600, H - 700), r: R(95, 150) }; if (free(p.x, p.y, p.r + 90, p.r + 200)) ponds.push(p); }
  // the forest round the village, and groves inside it
  const trees: Pt[] = [], tree = (x: number, y: number, gap = 95) => { if (x < -40 || x > W + 40 || !free(x, y, 135, 235) || wet(x, y, 70) || trees.some(t => Math.hypot(t.x - x, (t.y - y) * 1.5) < gap)) return; trees.push({ x, y }); put('tree', x, y, R(0.78, 0.95)); };
  for (let y = 60; y < H + 200; y += 125) for (const e of [20, 140]) { tree(e + R(-25, 25), y + R(-25, 25)); tree(W - e + R(-25, 25), y + R(-25, 25)); }
  for (let x = 60; x < W; x += 140) { tree(x + R(-25, 25), 90 + R(-20, 20)); tree(x + 60 + R(-25, 25), 215 + R(-20, 20)); tree(x + R(-25, 25), H - 20 + R(-20, 20)); }
  for (let i = 0, n = river ? 14 : 26; i < n; i++) { const x = R(300, W - 300), y = R(420, H - 450); for (let k = 0; k < 3; k++) tree(x + R(-120, 120), y + R(-70, 70), 120); }
  // lamps by the road, water plants, flowers
  for (let i = 10; i < trunk.length - 4; i += 9) { const p = trunk[i], x = p.x + (r() < 0.5 ? -115 : 115); if (!wet(x, p.y, 40) && free(x, p.y, 80, 190) && p.y < H - 330) put('lamp', x, p.y, 0.62); }
  if (river) for (let i = 0; i < 9; i++) { const y = R(200, H - 150); if (Math.abs(y - by) > 230) put('lily', rx(y) + R(-45, 45), y, 0.5); }
  if (river) for (let i = 0; i < 10; i++) { const y = R(200, H - 150), x = rx(y) + (r() < 0.5 ? -150 : 150); if (Math.abs(y - by) > 220 && free(x, y, 90, 200)) put('reeds', x, y, 0.55); }
  ponds.forEach(p => { put('lily', p.x + R(-30, 30), p.y + 12, 0.5); put('reeds', p.x + p.r * 0.95, p.y + 14, 0.5); });
  for (let i = 0; i < 92; i++) { const x = R(230, W - 230), y = R(300, H - 250); if (free(x, y, 85, 170) && !wet(x, y, 45)) put(r() < 0.12 ? 'log' : 'plant', x, y, R(0.36, 0.46)); }

  // the walking grid
  nav.blockOutside(190, 290, W - 190, H - 40);
  for (const p of props) { const half = SOLID[p.kind]; if (half) nav.mark(footprint(p.x, p.y, half)); }
  for (const p of ponds) nav.mark({ x: p.x, y: p.y, rx: p.r + 6, ry: p.r + 6 });
  for (const s of [-1, 1]) nav.mark(footprint(entry.x + s * 142, H - 215, 26));
  if (river && bridge) { const g = bridgeGap(bridge); for (let y = 0; y < H; y += 20) if (y + 10 < g.y0 || y + 10 > g.y1) nav.blockRect(rx(y + 10) - wide, y, rx(y + 10) + wide, y); }
  const broken = kinds.includes('bridge'), g = bridge && bridgeGap(bridge);
  const all = reach(nav, start), cut = broken && g ? nav.copy() : null; if (cut && g) cut.blockRect(g.x0 + 60, g.y0, g.x1 - 60, g.y1);
  const here = cut ? reach(cut, start) : all;
  if (!reached(nav, here, start)) return null;

  // things to find: on open ground, apart from each other, never behind something tall
  const taken: Pt[] = [start, ...houses.map(door), ...(kitchen ? [door(kitchen)] : [])];
  const hidden = (p: Pt) => props.some(q => q.kind in TALL && Math.abs(q.x - p.x) < (q.kind === 'tree' ? 95 : 150) && q.y > p.y - 8 && q.y - p.y < TALL[q.kind as keyof typeof TALL]);
  const spot = (seen: Uint8Array, gap = 190): Pt | null => {
    for (let i = 0; i < 500; i++) { const p = { x: Math.round(R(260, W - 260)), y: Math.round(R(400, H - 560)) }; if (reached(nav, seen, p) && taken.every(t => dist(t, p) > gap) && !hidden(p) && !props.some(q => (q.kind === 'plant' || q.kind === 'log' || q.kind === 'reeds' || q.kind === 'lamp') && Math.abs(q.x - p.x) < 82 && q.y > p.y - 50 && q.y < p.y + 95) && [-34, 34].every(d => nav.isOpen(p.x + d, p.y))) { taken.push(p); return p; } }
    return null;
  };
  const tasks: AdvTask[] = [], used = new Set<number>(), pickHouse = () => { const c = houses.map((_, i) => i).filter(i => !used.has(i)), i = c.length ? c[Math.floor(r() * c.length)] : 0; used.add(i); return i; };
  for (const kind of kinds) {
    const d = TASKS[kind]; let n = d.count[0] + Math.floor(r() * (d.count[1] - d.count[0] + 1)), goal: Pt | null = null, house = -1, items: (Pt | null)[] = [];
    if (kind === 'parcels') items = houses.slice(0, n = Math.min(n, houses.length)).map(door);
    else for (let i = 0; i < n; i++) items.push(spot(kind === 'bridge' ? here : all, n > 4 ? 160 : 190));
    if (kind === 'bridge' && bridge) goal = { x: bridge.x - 215, y: bridge.y };
    if (kind === 'soup' && kitchen) goal = door(kitchen);
    if (kind === 'roof' || kind === 'kids') { house = pickHouse(); goal = door(houses[house]); }
    if (items.some(p => !p) || (goal && !reached(nav, kind === 'bridge' ? here : all, goal)) || items.some(p => !reached(nav, all, p!))) return null;
    tasks.push({ kind, items: items as Pt[], goal, house });
  }
  const folk = houses.map(h => ({ x: h.x + (r() < 0.5 ? -150 : 150), y: h.y + 75 })).filter(p => reached(nav, all, p) && taken.every(t => dist(t, p) > 60));

  // mirror
  const m = <T extends { x: number }>(p: T): T => ({ ...p, x: X(p.x) });
  const riverLine = river ? Array.from({ length: Math.ceil((H + 200) / 40) }, (_, i) => ({ x: rx(i * 40 - 100), y: i * 40 - 100 })).map(m) : [];
  return { entry: m(entry), start: m(start), roads: roads.map(l => l.map(m)), river: riverLine, ponds: ponds.map(m), bridge: bridge ? { ...m(bridge), broken } : null, props: props.map(m), houses: houses.map(m),
    tasks: tasks.map(t => ({ ...t, items: t.items.map(m), goal: t.goal && m(t.goal) })), nav: nav.copy(flip), cut: cut?.copy(flip) ?? null, folk: folk.map(m) };
}
