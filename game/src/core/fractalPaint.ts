// Fractal Mochi, painted on the phone from the drawn Mochi: the owner's pick B, lines of light (2026-12-26). Night glass inside, light along every line,
// one fractal of its rarity glowing faintly in it, eyes that shine. The same picture as work/fractal/mochis.py, style B. The holiday Mochi keep their own fur, and the holiday fractal lives in it (the approved holiday set, style A). Pure sums, no engine: runs in the painter's worker.
import { parts } from './mochiPaint.ts';

/** One picture is 160 px: the drawn 128 px with room for the light around it. The feet stand this much further right and down than in the drawing. */
export const CELL = 160, PAD = { x: 16, y: 16 } as const, FRAMES = 16;
export type FractalJob = { frame: Uint8ClampedArray; fractal: number; seed: number; /** From a holiday egg: its own fractal and colours, in the fur. */ winter?: boolean };
type V = [number, number, number];
const S = CELL, A = S * S, TAU = Math.PI * 2, { sin, cos, exp, hypot, abs, floor, min, max, atan2, log, sqrt } = Math;
const hex = (h: string): V => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255) as V, clamp = (v: number) => v < 0 ? 0 : v > 1 ? 1 : v, mod = (a: number, n: number) => ((a % n) + n) % n;
/** The light of the five rarities, from the eggs' own colours. */
export const FRACTAL_LIGHT = [['8affd6', '5fb7ff', 'b7fff0'], ['7fe3ff', '8a7bff', 'ff9be8'], ['ffd97a', 'ff7aa8', 'a06bff'], ['ff8ad8', '6b6bff', '6bffe6'], ['fff2b0', 'ff6bd0', '6b8bff', '7affd0']] as const;
export const HOLIDAY_LIGHT = [['e8fbff', '8fd0ff', 'b9b4ff'], ['ff5f74', 'fff4f0'], ['ffd45e', '3fce8a', 'ff6a7a'], ['7dffc4', '6fb7ff', 'c78bff'], ['fff6d0', 'ffd45e', '9fe4ff', 'ff8fa8']] as const;

/** A ring of colours without a seam: 256 steps, so that no pixel has to mix. */
function wheel(cols: readonly V[]): Float32Array {
  const o = new Float32Array(768); for (let k = 0; k < 256; k++) { const t = k / 256 * cols.length, i = floor(t); let f = t - i; f *= f * (3 - 2 * f); for (let j = 0; j < 3; j++) o[k * 3 + j] = cols[i][j] * (1 - f) + cols[(i + 1) % cols.length][j] * f; } return o;
}
/** Soft light around a shape. Three box blurs are as good as a bell curve. */
function blur(m: Float32Array, r: number): Float32Array {
  const kern: number[] = [], n = Math.ceil(r * 3); let sum = 0; for (let i = -n; i <= n; i++) { const v = exp(-i * i / (2 * r * r)); kern.push(v); sum += v; }
  const t = new Float32Array(A), o = new Float32Array(A);
  for (let i = 0; i < A; i++) if (m[i]) { const x = i % S; for (let d = -n; d <= n; d++) if (x + d >= 0 && x + d < S) t[i + d] += m[i] * kern[d + n] / sum; }
  for (let i = 0; i < A; i++) if (t[i]) { const y = floor(i / S); for (let d = -n; d <= n; d++) if (y + d >= 0 && y + d < S) o[i + d * S] += t[i] * kern[d + n] / sum; }
  return o;
}
function grow(m: Uint8Array, n: number): Uint8Array {
  for (; n--;) { const r = m.slice(); for (let i = 0; i < A; i++) { const x = i % S; if (!m[i] && ((x > 0 && m[i - 1]) || (x < S - 1 && m[i + 1]) || (i >= S && m[i - S]) || (i < A - S && m[i + S]))) r[i] = 1; } m = r; } return m;
}
// ---- the five fractals: where a point lies on the ring of colours, and how bright it is
type Fractal = (x: number, y: number, p: number) => [number, number];
const spiral: Fractal = (x, y, p) => { const r = hypot(x, y) + 1e-4, a = atan2(y, x), u = log(r) * 1.9, w = mod(a * 3 / TAU + u * 0.9 + p, 1), f = mod(u * 1.6 - p, 1), d = min(abs(w - 0.5), abs(f - 0.5) + 0.12); return [w * 0.5 + f * 0.5, clamp(exp(-d * 13) * 1.05 + 0.048 / (r + 0.25))]; };
const triangles: Fractal = (x, y, p) => {
  const v = (y + 1.02) / 1.9, u = x / 1.9 / 0.8660254 * 0.87 + 0.5 - v / 2, N = 32, a0 = floor(u * N), b0 = floor(v * N), over = u * N - a0 + v * N - b0 > 1, a = mod(over ? N : a0, N), b = mod(b0, N); let lit = 0.95;
  if (over) lit = 0.22; else for (let i = 0; i < 5; i++) if ((a >> (4 - i)) & (b >> (4 - i)) & 1) { lit = 0.1 + 0.05 * i; break; } return [u * 0.5 + v * 0.8 - p, lit];
};
const mandala: Fractal = (x, y, p) => {
  const r = hypot(x, y) + 1e-6, w = TAU / 8, a = abs(mod(atan2(y, x) + 0.12 * sin(TAU * p), w) - w / 2), q = 0.62 + 0.08 * sin(TAU * p), c = cos(q), s = sin(q); let X = r * cos(a) * 1.5, Y = r * sin(a) * 1.5, lit = 0, t = 0;
  for (let i = 0; i < 6; i++) { X = abs(X) - 0.42 / (1 + i * 0.32); Y = abs(Y) - 0.2 / (1 + i * 0.3); [X, Y] = [X * c - Y * s, X * s + Y * c]; lit += exp(-min(abs(X), abs(Y)) * 60) * 0.55; t += hypot(X, Y) * 0.35; } return [t * 0.6 + r * 0.5 - p, clamp(lit)];
};
const gasket: Fractal = (x, y, p) => {
  let X = abs(x) * 0.85 + 0.02, Y = y * 0.85 + 1.02, sc = 1, trap = 9; const s = 1.16 + 0.05 * sin(TAU * p);
  for (let i = 0; i < 8; i++) { X = -1 + 2 * mod(0.5 * X + 0.5, 1); Y = -1 + 2 * mod(0.5 * Y + 0.5, 1); const r = X * X + Y * Y + 1e-6, k = s / r; trap = min(trap, r); X *= k; Y *= k; sc *= k; }
  return [log(sc + 1) * 0.11 + p, clamp(exp(-min(abs(X), abs(Y)) / sc * 60) * 0.95 + 0.5 * (1 - sqrt(clamp(trap * 1.6))))];
};
const julia: Fractal = (x, y, p) => {
  let X = x * 1.35, Y = y * 1.35, trap = 9, it = 70, live = true; const a = -0.79 + 0.018 * cos(TAU * p), b = 0.156 + 0.018 * sin(TAU * p);
  for (let k = 0; k < 70; k++) { const t = X * X - Y * Y + a; Y = 2 * X * Y + b; X = t; const m = hypot(X, Y); trap = min(trap, abs(m - 0.55)); if (m > 8) { it = max(0, k + 1 - Math.log2(Math.log2(m))); live = false; break; } }
  return [it / 26 + trap * 0.4, clamp(sqrt(it / 70) * 1.25) * (live ? 0.5 : 1)];
};
// ---- and those of the holiday eggs: a snowflake of branches, a candy swirl, a tree made of trees, northern lights, and the snowflake again in gold
const arm = (x: number, y: number, l: number): number => hypot(x - min(l, max(0, x)), y);
const snow: Fractal = (x, y, p) => {
  const r = hypot(x, y) + 1e-6, w = TAU / 6, a = abs(mod(atan2(y, x) + Math.PI / 2 + 0.1 * sin(TAU * p) + w / 2, w) - w / 2), X = r * cos(a), Y = r * sin(a), c = 0.5, s = 0.8660254; let d = arm(X, Y, 0.92);
  for (const [t, l] of [[0.2, 0.2], [0.38, 0.3], [0.56, 0.25], [0.72, 0.16]]) { const u = (X - t) * c + Y * s, v = -(X - t) * s + Y * c; d = min(d, arm(u, v, l) * 1.15); for (const q of [0.4, 0.72]) { const uu = (u - l * q) * c + abs(v) * s, vv = -(u - l * q) * s + abs(v) * c; d = min(d, arm(uu, vv, l * 0.34) * 1.4); } }
  return [r * 0.7 - p, clamp(exp(-((d / 0.028) ** 1.3)) + 0.1 * (1 - r))];
};
const candy: Fractal = (x, y, p) => { const r = hypot(x, y) + 1e-4, a = atan2(y, x), w = mod(a * 5 / TAU + log(r) * 1.1 + p, 1), e = clamp(min(abs(w - 0.5), w, 1 - w) / 0.12); return [w < 0.5 ? 0.02 : 0.5, clamp(0.62 + 0.38 * (0.5 + 0.5 * sin(a * 10 + r * 26)) * e * e * (3 - 2 * e))]; };
const pines: Fractal = (x, y, p) => {
  let lit = 0, tone = 0; const tree = (cx: number, cy: number, s: number, n: number): void => {
    const X = (x - cx) / s, Y = (y - cy) / s, f = mod((Y + 1) * 3, 1), w = 0.12 + 0.62 * (f * 0.35 + (Y + 1) / 2 * 0.65); if (abs(X) < w * 0.75 && Y > -1 && Y < 0.92) { const e = clamp((f - 0.3) / 0.7); lit = 0.45 + 0.45 * e * e * (3 - 2 * e); tone = 0.33 + 0.06 * n; }
    if (n) for (const [a, b, k] of [[0, 0.5, 0.42], [-0.42, 0.62, 0.3], [0.42, 0.62, 0.3], [0, -0.32, 0.26]]) tree(cx + a * s, cy + b * s, s * k, n - 1);
  };
  tree(0, 0.02, 0.82, 2); if (lit > 0 && sin(x * 31 + 3) * sin(y * 29) > 0.86) { lit = 0.75 + 0.25 * sin(TAU * p + x * 9); tone = mod(x * 7, 1) > 0.5 ? 0 : 0.66; } return [tone, clamp(lit + exp(-((hypot(x, y + 0.8) / 0.07) ** 2)))];
};
const GRAIN = (() => { let t = 77; return Float32Array.from({ length: 4096 }, () => { t = (t + 0x6d2b79f5) >>> 0; let v = Math.imul(t ^ (t >>> 15), t | 1); v ^= v + Math.imul(v ^ (v >>> 7), v | 61); return ((v ^ (v >>> 14)) >>> 0) / 4294967296; }); })();
const noise = (x: number, y: number): number => { const a = floor(x), b = floor(y); let u = x - a, v = y - b; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v); const g = (i: number, j: number) => GRAIN[(j & 63) * 64 + (i & 63)]; return (g(a, b) * (1 - u) + g(a + 1, b) * u) * (1 - v) + (g(a, b + 1) * (1 - u) + g(a + 1, b + 1) * u) * v; };
const clouds = (x: number, y: number): number => { let o = 0; for (let i = 0; i < 5; i++) o += noise(x * 2 ** i + i * 17, y * 2 ** i + i * 5) * 0.5 ** i; return o / 1.9375; };
const nebula: Fractal = (x, y, p) => { const c = 0.5 * cos(TAU * p), s = 0.5 * sin(TAU * p), a = clouds(x * 2 + 9 + c, y * 2 + 9 + s), b = clouds(x * 2 + 4 * a + 20 - s, y * 2 + 4 * a + 27 + c); return [b * 1.6 + a, clamp((1 - abs(b * 2 - 1)) ** 5 * 1.1 + a * 0.3)]; };
const FRACTALS = [spiral, triangles, mandala, gasket, julia], HOLIDAY = [snow, candy, pines, nebula, snow];
const rng = (seed: number) => { let t = (seed * 2654435761) >>> 0; return () => { t = (t + 0x6d2b79f5) >>> 0; let x = Math.imul(t ^ (t >>> 15), t | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; };

export class FractalPainter {
  private readonly on = new Uint8Array(A); private readonly eyes = new Uint8Array(A); private readonly bright = new Uint8Array(A); private readonly skin = new Uint8Array(A); private readonly face = new Float32Array(A); /** The Mochi's own colours and shade, for the holiday ones. */ private readonly fur = new Float32Array(A * 3); private readonly shade = new Float32Array(A); private readonly edge = new Float32Array(A);
  private readonly m: { edge: Float32Array; rim: Float32Array; out: Float32Array; eye: Float32Array; far: Float32Array; cheek: Float32Array };
  private readonly cols: V[]; private readonly wheel: Float32Array; private readonly job: FractalJob; private readonly halo = new Float32Array(A);
  private readonly cx: number; private readonly cy: number; private readonly r: number; private readonly y0: number; private readonly tall: number;
  constructor(job: FractalJob) {
    this.job = job; this.cols = (job.winter ? HOLIDAY_LIGHT : FRACTAL_LIGHT)[job.fractal].map(hex); this.wheel = wheel(this.cols);
    let src = job.frame, q = parts(src); const mid = (() => { const v: number[] = []; for (let i = 0; i < 16384; i++) if (q.on[i]) v.push(q.lum[i]); v.sort((a, b) => a - b); return v[v.length >> 1] ?? 150; })();
    if (mid < 95) { const k = 150 / max(30, mid - 14), up = new Uint8ClampedArray(src); for (let i = 0; i < up.length; i++) if (i % 4 < 3) up[i] = (src[i] - 14) * k; src = up; q = parts(up); }   // a dark Mochi is lifted first, so that its lines and eyes can be told from its fur
    const seen: number[] = []; for (let i = 0; i < 16384; i++) if (q.on[i] && !q.dark[i]) seen.push(q.lum[i]); seen.sort((a, b) => a - b); const usual = max(1, seen[seen.length >> 1] ?? 150), dim = mid < 95 ? 0.8 : 1;
    const lum = new Float32Array(A), cheek = new Float32Array(A), at = (i: number) => (floor(i / 128) + PAD.y) * S + i % 128 + PAD.x; let sx = 0, sy = 0, n = 0, ex = 0, ey = 0, e = 0;
    for (let i = 0; i < 16384; i++) if (q.on[i]) { const j = at(i), x = j % S, y = floor(j / S); this.on[j] = 1; lum[j] = q.lum[i] / 255; this.shade[j] = min(1.25, max(0.3, q.lum[i] / usual)); for (let k = 0; k < 3; k++) this.fur[j * 3 + k] = src[i * 4 + k] / 255 * dim; sx += x; sy += y; n++; if (!q.dark[i]) this.skin[j] = 1; if (q.eyes[i]) { this.eyes[j] = 1; if (q.lum[i] > 200) this.bright[j] = 1; ex += x; ey += y; e++; } }
    this.cx = sx / n; this.cy = sy / n; this.y0 = q.y0 + PAD.y; this.tall = max(1, q.y1 - q.y0); this.r = (q.x1 - q.x0 + q.y1 - q.y0) / 4; const fx = e ? ex / e : this.cx, fy = (e ? ey / e : this.cy) + 4;
    for (let i = 0; i < A; i++) { const x = i % S, y = floor(i / S), d = ((x - fx) / 27) ** 2 + ((y - fy) / 13) ** 2, h = hypot(x - this.cx, y - this.cy), t = clamp((1 - h / (S / 2)) / 0.45); this.face[i] = exp(-d * d); this.halo[i] = exp(-((h / (this.r * 1.45)) ** 2)) * t * t * (3 - 2 * t); }
    for (let i = 0; i < 16384; i++) if (q.on[i] && src[i * 4] > src[i * 4 + 2] + 45 && src[i * 4] > 170 && this.face[at(i)] > 0.35) cheek[at(i)] = 1;
    const soft = blur(lum, 0.7); for (let i = S; i < A - S; i++) if (this.on[i]) this.edge[i] = clamp(hypot(soft[i + 1] - soft[i - 1], soft[i + S] - soft[i - S]) / 2 * 5);
    const near = grow(Uint8Array.from(this.on, v => v ? 0 : 1), 2), wide = grow(this.on, 2);
    this.m = { edge: blur(this.edge, 1.6), rim: blur(Float32Array.from(near, (v, i) => v && this.on[i] ? 1 : 0), 1.2), out: blur(Float32Array.from(wide, (v, i) => v && !this.on[i] ? 1 : 0), 1.6), eye: blur(Float32Array.from(this.eyes), 2.6), far: blur(Float32Array.from(this.eyes), 7), cheek: blur(cheek, 1) };
  }
  /** Picture k of the loop. */
  cell(k: number): Uint8ClampedArray<ArrayBuffer> {
    const p = k / FRAMES, t = this.job.fractal, C = this.cols, W = this.wheel, { on, m, r, cx, cy } = this, col = new Float32Array(A * 3), al = new Float32Array(A), g = new Float32Array(A * 3), cold = !!this.job.winter, fractal = (cold ? HOLIDAY : FRACTALS)[t], beat = 0.85 + 0.15 * sin(TAU * p), last = C[2 % C.length];
    const put = (i: number, c: ArrayLike<number>, o: number, a: number) => { const b = a + al[i] * (1 - a); if (b > 1e-4) for (let j = 0; j < 3; j++) col[i * 3 + j] = (c[o + j] * a + col[i * 3 + j] * al[i] * (1 - a)) / b; al[i] = b; };
    const light = (i: number, c: ArrayLike<number>, o: number, a: number) => { g[i * 3] += c[o] * a; g[i * 3 + 1] += c[o + 1] * a; g[i * 3 + 2] += c[o + 2] * a; }, ring = (v: number) => floor(mod(v, 1) * 256) * 3, glow = cold ? C[0].map(v => v + (1 - v) * 0.3) : C[0], pale = glow.map(v => v + (1 - v) * 0.35), glass = [0, 0, 0], WHITE = [1, 1, 1], ROSE = hex('ff8fb0');
    for (let i = 0; i < A; i++) {
      const y = floor(i / S), h = clamp((y - this.y0) / this.tall), ln = ring((y - this.y0) / this.tall * 0.6 - p);
      if (this.halo[i] > 0.002) light(i, C[1], 0, this.halo[i] * (0.16 + 0.06 * t));
      if (cold && on[i]) {   // the fractal lives in the fur
        const [tone, lit] = fractal((i % S - cx) / r * 0.95, (y - cy - r * 0.12) / r * 0.95, p), o = ring(tone), a = this.skin[i] ? min(1, (0.55 + 0.1 * t) * (1 - 0.6 * this.face[i])) : 0.12;
        for (let j = 0; j < 3; j++) { const deep = C[1][j] * 0.5; glass[j] = this.fur[i * 3 + j] * (1 - a) + clamp((deep + (W[o + j] - deep) * lit) * this.shade[i] + 0.08) * a; }
        put(i, glass, 0, 1); if (this.skin[i]) light(i, W, o, lit * lit * (1 - 0.75 * this.face[i]) * (0.35 + 0.1 * t));
      } else if (on[i]) { glass[0] = 0.051 + (C[1][0] * 0.35 - 0.051) * h; glass[1] = 0.039 + (C[1][1] * 0.35 - 0.039) * h; glass[2] = 0.149 + (C[1][2] * 0.35 - 0.149) * h; put(i, glass, 0, 0.93); if (this.edge[i]) put(i, W, ln, this.edge[i] * 0.95); }
      if (!cold && m.edge[i] > 0.002) light(i, W, ln, m.edge[i] * (0.5 + 0.1 * t));
      if (!cold && this.skin[i]) { const [tone, lit] = fractal((i % S - cx) / r * 0.95, (y - cy - r * 0.12) / r * 0.95, p); light(i, W, ring(tone), lit ** 1.5 * (1 - 0.85 * this.face[i]) * (0.3 + 0.1 * t)); }
      if (!cold && m.cheek[i]) light(i, ROSE, 0, m.cheek[i] * 0.5); if (m.rim[i] > 0.002) light(i, C[0], 0, m.rim[i] * (0.55 + 0.1 * t)); if (m.out[i] > 0.002) light(i, last, 0, m.out[i] * (0.5 + 0.16 * t));
      if (this.eyes[i]) put(i, this.bright[i] ? WHITE : pale, 0, 1); if (m.eye[i] > 0.001) light(i, glow, 0, m.eye[i] * 1.25 * beat); if (m.far[i] > 0.001) light(i, glow, 0, m.far[i] * 0.8 * beat);
    }
    const near = (x: number, y: number, q: number, fn: (i: number, dx: number, dy: number) => void) => { for (let v = max(0, floor(y - q)); v <= min(S - 1, y + q); v++) for (let u = max(0, floor(x - q)); u <= min(S - 1, x + q); u++) fn(v * S + u, u - x, v - y); };
    if (t > 0) {   // little lights wander round it, half of them the other way
      const d = rng(this.job.seed + t); for (let i = 0; i < 3 + 3 * t; i++) {
        const a = TAU * (d() + p * (i % 2 ? 1 : -1)), q = r * (1.12 + 0.3 * d()), x = cx + q * cos(a), y = cy + q * 0.85 * sin(a), c = C[i % C.length], s = 0.8 + 0.3 * sin(TAU * p + i);
        if (i % 3) near(x, y, 8, (j, u, v) => light(j, c, 0, exp(-(u * u + v * v) / 2.9) * s)); else near(x, y, 16, (j, u, v) => light(j, c, 0, (exp(-abs(u) / 1 - abs(v) / 4.5) + exp(-abs(v) / 1 - abs(u) / 4.5)) * s));
      }
    }
    if (t >= 3) { const rx = min(r * 1.24, 64), ry = r * 0.3, ca = cos(-0.2), sa = sin(-0.2), half = C[0].map(v => (v + 1) / 2); near(cx, cy + 8, rx + 8, (i, u, v) => { const x = u * ca + v * sa, y = -u * sa + v * ca; if (y < 0) return; const d = abs(hypot(x / rx, y / ry) - 1) * ry * 1.1, run = 0.55 + 0.45 * cos(atan2(y / ry, x / rx) - TAU * p); if (d < 1.4) put(i, half, 0, run * 0.9); if (d < 9) light(i, C[0], 0, exp(-((d / 3) ** 2)) * run * 0.5); }); }
    if (t === 4) for (let n = 0; n < 3; n++) {   // three small eggs circle the greatest
      const a = TAU * (p + n / 3), h = (15 + 3 * sin(a)) / 2, x = cx + r * 1.18 * cos(a), y = cy + 4 + r * 0.5 * sin(a); near(x, y, h + 3, (i, u, v) => { const Y = v / h, X = u / (h * 0.78 * (1 + 0.17 * Y)), d = hypot(X, Y); if (d > 1.1) return; const [tone, lit] = (cold ? snow : mandala)(X, Y, p), o = ring(tone); if (d < 1) put(i, [W[o] * (0.3 + 0.6 * lit), W[o + 1] * (0.3 + 0.6 * lit), W[o + 2] * (0.3 + 0.6 * lit)], 0, 1); light(i, C[1], 0, exp(-(((d - 0.95) * h / 1.4) ** 2)) * 0.6); });
    }
    // light makes its own see-through edge, so that it glows on any ground
    const out = new Uint8ClampedArray(A * 4); for (let i = 0; i < A; i++) { let la = 0; const L = [0, 0, 0]; for (let j = 0; j < 3; j++) { L[j] = 1 - exp(-min(3, g[i * 3 + j])); la = max(la, L[j]); } const a = al[i] + (1 - al[i]) * la; if (a < 0.004) continue; for (let j = 0; j < 3; j++) out[i * 4 + j] = clamp((1 - (1 - col[i * 3 + j] * al[i]) * (1 - L[j])) / a) * 255; out[i * 4 + 3] = a * 255; }
    return out;
  }
}
/** All 16 pictures as one 640x640 sheet, four across. */
export function paintFractal(job: FractalJob): Uint8ClampedArray<ArrayBuffer> {
  const m = new FractalPainter(job), W = S * 4, out = new Uint8ClampedArray(W * W * 4); for (let k = 0; k < FRAMES; k++) { const q = m.cell(k), ox = k % 4 * S, oy = (k >> 2) * S; for (let y = 0; y < S; y++) out.set(q.subarray(y * S * 4, (y + 1) * S * 4), ((oy + y) * W + ox) * 4); } return out;
}
