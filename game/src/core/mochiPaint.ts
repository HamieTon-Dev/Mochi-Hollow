// Special versions of the angel, fairy and elemental Mochi are painted on the phone from the drawn Mochi, so the app stays small.
// The same looks as tools/mochi_fx.py: recolour, then one animated texture per rarity. Pure sums, no engine: runs in a worker (mochiPaintWorker.ts) or straight here.
const N = 128, A = N * N, TAU = Math.PI * 2, LOOP = 12, NAPS = 4;
type Rgb = readonly [number, number, number];
/** frames: the drawn idle, 128x128 RGBA each; blink: the one with closed eyes. look: main colour, second colour, accent as 'rrggbb'. */
export type PaintJob = { frames: Uint8ClampedArray[]; blink: Uint8ClampedArray; look: readonly string[]; tier: number; seed: number };
type Base = { on: Uint8Array; dark: Uint8Array; eyes: Uint8Array; lum: Float32Array; rgb: Float32Array; src: Uint8ClampedArray; x0: number; x1: number; y0: number; y1: number; mid: number };

const hex = (h: string): Rgb => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
const clamp = (v: number, a = 0, b = 1) => v < a ? a : v > b ? b : v, lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const blend = (a: Rgb, b: Rgb, t: number): Rgb => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const WHITE: Rgb = [255, 255, 255], PLUM: Rgb = [62, 50, 66];
const rng = (seed: number) => { let t = (seed * 2654435761) >>> 0; return () => { t = (t + 0x6d2b79f5) >>> 0; let x = Math.imul(t ^ (t >>> 15), t | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; };

export function grow(m: Uint8Array): Uint8Array {
  const r = m.slice(); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; if (!m[i] && ((x > 0 && m[i - 1]) || (x < N - 1 && m[i + 1]) || (y > 0 && m[i - N]) || (y < N - 1 && m[i + N]))) r[i] = 1; } return r;
}
const growBy = (m: Uint8Array, n: number): Uint8Array => { for (; n--;) m = grow(m); return m; };
/** Smooth noise that repeats every 128 px, so a drift of a whole sheet loops. */
function noise(seed: number, size: number): (x: number, y: number) => number {
  const n = N / size, r = rng(seed + 11), g = Float32Array.from({ length: n * n }, r);
  return (x, y) => { x = ((x / size) % n + n) % n; y = ((y / size) % n + n) % n; const x0 = Math.floor(x), y0 = Math.floor(y); let fx = x - x0, fy = y - y0; fx *= fx * (3 - 2 * fx); fy *= fy * (3 - 2 * fy); const x1 = (x0 + 1) % n, y1 = (y0 + 1) % n; return lerp(lerp(g[y0 * n + x0], g[y0 * n + x1], fx), lerp(g[y1 * n + x0], g[y1 * n + x1], fx), fy); };
}
function hueOf(r: number, g: number, b: number): [number, number] { const hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo + 1e-4; const h = hi === r ? (((g - b) / d) % 6 + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h / 6, (hi - lo) / (hi + 1e-4)]; }

/** Shape, line work and eyes (small dark islands that never touch the outside) of one frame. */
export function parts(src: Uint8ClampedArray): Omit<Base, 'rgb' | 'mid'> {
  const on = new Uint8Array(A), dark = new Uint8Array(A), eyes = new Uint8Array(A), lum = new Float32Array(A), seen = new Uint8Array(A); let x0 = N, x1 = 0, y0 = N, y1 = 0;
  for (let i = 0; i < A; i++) { lum[i] = src[i * 4] * 0.3 + src[i * 4 + 1] * 0.59 + src[i * 4 + 2] * 0.11; if (src[i * 4 + 3] > 127) { on[i] = 1; const x = i % N, y = (i / N) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (lum[i] < 74) dark[i] = 1; } }
  const rim = (i: number) => { const x = i % N, y = (i / N) | 0; return x === 0 || y === 0 || x === N - 1 || y === N - 1 || !on[i - 1] || !on[i + 1] || !on[i - N] || !on[i + N]; };
  for (let s = 0; s < A; s++) {
    if (!dark[s] || seen[s]) continue; const q = [s]; seen[s] = 1; let a = N, b = 0, c = N, d = 0, edge = false;
    for (let k = 0; k < q.length; k++) { const i = q[k], x = i % N, y = (i / N) | 0; if (x < a) a = x; if (x > b) b = x; if (y < c) c = y; if (y > d) d = y; if (rim(i)) edge = true; for (const [j, ok] of [[i - 1, x > 0], [i + 1, x < N - 1], [i - N, y > 0], [i + N, y < N - 1]] as const) if (ok && dark[j] && !seen[j]) { seen[j] = 1; q.push(j); } }
    if (q.length < 10 || d - c >= 20 || b - a >= 20 || edge) continue; const m = new Set(q); for (const i of q) eyes[i] = 1;
    for (let y = c + 1; y < d; y++) for (let x = a + 1; x < b; x++) { const i = y * N + x; if (m.has(i) || lum[i] <= 200) continue; let l = false, r = false, u = false, w = false; for (let k = a; k < x; k++) l ||= m.has(y * N + k); for (let k = x + 1; k <= b; k++) r ||= m.has(y * N + k); for (let k = c; k < y; k++) u ||= m.has(k * N + x); for (let k = y + 1; k <= d; k++) w ||= m.has(k * N + x); if (l && r && u && w) eyes[i] = 1; }
  }
  return { on, dark, eyes, lum, src, x0, x1, y0, y1 };
}
/** The body's own hue: the strongest colour of the coat. */
function keyOf(p: ReturnType<typeof parts>): number { const h = new Float32Array(24); for (let i = 0; i < A; i++) if (p.on[i] && !p.dark[i]) { const [a, s] = hueOf(p.src[i * 4], p.src[i * 4 + 1], p.src[i * 4 + 2]); if (s > 0.2) h[Math.min(23, Math.floor(a * 24))] += s; } return (h.indexOf(Math.max(...h)) + 0.5) / 24; }
const median = (v: number[]): number => { if (!v.length) return 150; v.sort((a, b) => a - b); return v[v.length >> 1]; };
/** Main colour for the body's own hue, second colour for the rest, keeping light and shade. */
function recolour(src: Uint8ClampedArray, look: readonly Rgb[], key: number): Base {
  const p = parts(src), rgb = new Float32Array(A * 3), body = new Uint8Array(A), lit: number[][] = [[], []], all: number[] = [];
  for (let i = 0; i < A; i++) { for (let k = 0; k < 3; k++) rgb[i * 3 + k] = src[i * 4 + k]; if (!p.on[i] || p.eyes[i]) continue; const [h, s] = hueOf(src[i * 4], src[i * 4 + 1], src[i * 4 + 2]), d = Math.abs(((h - key + 0.5) % 1 + 1) % 1 - 0.5); body[i] = s > 0.2 && d < 0.105 ? 1 : 0; if (!p.dark[i]) { lit[body[i]].push(p.lum[i]); all.push(p.lum[i]); } }
  const mids = lit.map(median);
  for (let i = 0; i < A; i++) { if (!p.on[i] || p.eyes[i]) continue; const c = look[body[i] ? 0 : 1], mid = mids[body[i]], t = p.lum[i] / mid; for (let k = 0; k < 3; k++) rgb[i * 3 + k] = t <= 1 ? lerp(PLUM[k] * 0.9, c[k], clamp((t - 0.18) / 0.82)) : lerp(c[k], 255, clamp((p.lum[i] - mid) / (262 - mid)) * 0.75); }
  return { ...p, rgb, mid: median(all) };
}

export class MochiPainter {
  private readonly bases: Base[]; private readonly nap: Base; private readonly face: Float32Array; private readonly zone: Uint8Array; private readonly look: Rgb[]; private readonly job: PaintJob; private readonly n: ((x: number, y: number) => number)[];
  constructor(job: PaintJob) {
    this.job = job; const L = job.look.map(hex); this.look = [L[0], L[1], L[2] ?? L[0]]; const first = parts(job.frames[0]), key = keyOf(first); let sx = 0, sy = 0, n = 0; const m = first.eyes.some(Boolean) ? first.eyes : first.on; for (let i = 0; i < A; i++) if (m[i]) { sx += i % N; sy += (i / N) | 0; n++; }
    const cx = sx / n, ey = sy / n, cy = ey + 4; this.face = new Float32Array(A); this.zone = growBy(first.eyes, 2);
    for (let i = 0; i < A; i++) { const x = i % N, y = (i / N) | 0, d = ((x - cx) / 25) ** 2 + ((y - cy) / 14) ** 2; this.face[i] = 1 - 0.72 * Math.exp(-d * d); if (Math.abs(y - ey) >= 12) this.zone[i] = 0; }
    this.bases = job.frames.map(f => recolour(f, this.look, key)); this.nap = recolour(job.blink, this.look, key); this.n = [[0, 16], [1, 8], [2, 32], [3, 32], [4, 16], [5, 8], [6, 16], [7, 32]].map(([k, z]) => noise(job.seed + k * 13, z));
  }
  /** One of the 16 cells: twelve of the loop, then four with closed eyes. */
  cell(k: number): Uint8ClampedArray<ArrayBuffer> { return k < LOOP ? this.paint(this.bases[Math.floor(k * this.bases.length / LOOP)], k / LOOP, k) : this.paint(this.nap, (k - LOOP) / NAPS, (k - LOOP) * 3); }

  private paint(b: Base, p: number, beat: number): Uint8ClampedArray<ArrayBuffer> {
    const { tier, seed } = this.job, [a0, , c2] = this.look, { on, dark, eyes, lum, x0, x1, y0, y1, mid } = b, c = b.rgb.slice(), al = new Float32Array(A), soft = this.face, w = TAU * p, r = rng(seed), W = x1 - x0, H = y1 - y0, n = this.n, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; for (let i = 0; i < A; i++) al[i] = on[i] ? 255 : 0;
    const skin = (i: number) => on[i] && !dark[i] && !eyes[i], set = (i: number, q: Rgb, k: number) => { k = clamp(k); c[i * 3] += (q[0] - c[i * 3]) * k; c[i * 3 + 1] += (q[1] - c[i * 3 + 1]) * k; c[i * 3 + 2] += (q[2] - c[i * 3 + 2]) * k; }, shade = (i: number) => clamp(lum[i] / mid, 0.25, 1.35), dim = (q: Rgb, s: number): Rgb => [q[0] * s, q[1] * s, q[2] * s];
    const each = (fn: (i: number, x: number, y: number) => void) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = y * N + x; if (skin(i)) fn(i, x, y); } };
    const star = (x: number, y: number, q: Rgb, z: number, power: number) => { for (let d = -z; d <= z; d++) for (const [u, v] of d ? [[x + d, y], [x, y + d]] : [[x, y]]) if (u >= 0 && v >= 0 && u < N && v < N) { const k = clamp(power * (1 - Math.abs(d) / (z + 1))), i = v * N + u; set(i, q, k); al[i] = Math.max(al[i], 255 * Math.min(1, k * 1.3)); } };
    const rim = Array.from({ length: 14 }, () => { const q = r() * TAU; return [Math.round(cx + Math.cos(q) * W * 0.56), Math.round(cy + Math.sin(q) * H * 0.54)] as const; });
    const twinkles = (m: number, q: Rgb, z = 2) => { for (let i = 0; i < m; i++) { const k = Math.max(0, Math.sin(TAU * (p + i / m))); if (k > 0.25) star(rim[i][0], rim[i][1], q, k > 0.7 ? z : Math.max(1, z - 1), k); } };
    const sweep = (width: number, power: number, at = p) => each((i, x, y) => { const d = (x + y * 0.55 - (x0 + y0 * 0.55)) / (W + H * 0.55), g = Math.exp(-(((d - (at * 1.7 - 0.35)) / width) ** 2)); if (g > 0.02) set(i, WHITE, g * power * soft[i]); });
    const glow = (q: Rgb | ((i: number) => Rgb), m: number, power: number, fall = 1 / (m + 0.5)) => { let s: Uint8Array = on; for (let k = 0; k < m; k++) { const g = grow(s); for (let i = 0; i < A; i++) if (g[i] && !s[i]) { const z = typeof q === 'function' ? q(i) : q; c[i * 3] = z[0]; c[i * 3 + 1] = z[1]; c[i * 3 + 2] = z[2]; al[i] = Math.max(al[i], 255 * power * (1 - k * fall)); } s = g; } };
    const slip = (times: number, tall: () => number, far: (k: number) => number, q: () => number) => { const src = c.slice(), sa = al.slice(); for (let k = 0; k < times; k++) { const t = Math.floor(y0 + q() * Math.max(1, H - 8)), h = tall(), dx = far(k); for (let y = t; y < Math.min(N, t + h); y++) for (let x = 0; x < N; x++) { const i = y * N + x, j = y * N + ((x - dx) % N + N) % N; al[i] = sa[j]; for (let z = 0; z < 3; z++) c[i * 3 + z] = src[j * 3 + z]; } } };
    let keepEyes = true;

    if (tier === 1) each((i, x, y) => set(i, dim(c2, shade(i)), clamp(((y - y0) / H + 0.05 * Math.sin(x / 9 + w) + (((x + y) % 2) * 0.5 - 0.25) * 0.12 - 0.5) * 3) * 0.8 * soft[i]));
    else if (tier === 2) { sweep(0.1, 0.75); twinkles(2, WHITE); }
    else if (tier === 3) {
      const leaf = blend(c2, WHITE, 0.25), heart = hex('ffe9a0'); each((i, x, y) => { const Y = y + 22 * p, row = Math.floor(Y / 22) % 2, gx = (x + (row ? 11 : 0) + 22 * p) % 22 - 11, gy = Y % 22 - 11, d = Math.hypot(gx, gy), q = Math.atan2(gy, gx); if (d < 4.2 + 2 * Math.cos(5 * q)) set(i, leaf, 0.85 * soft[i]); if (d < 1.8) set(i, heart, soft[i]); }); twinkles(3, blend(c2, WHITE, 0.5));
    } else if (tier === 4) {
      const lo = dim(c2, 0.72), hi = blend(c2, WHITE, 0.55); each((i, x, y) => set(i, blend(lo, hi, 0.5 + 0.5 * Math.sin(y * 0.16 + x * 0.05 + w)), 0.42 * soft[i])); sweep(0.055, 0.95); sweep(0.03, 0.8, (p + 0.16) % 1); twinkles(5, hex('fff3b8'), 3);
    } else if (tier === 5) {
      each((i, x, y) => { if (n[0](x + 128 * p, y) > 0.58) set(i, c2, 0.3 * soft[i]); if (y % 4 < 1) set(i, PLUM, 0.22); }); const jump = beat % 6 === 2 || beat % 6 === 3; if (jump) { const q = rng(seed + beat * 7); slip(3, () => 5 + Math.floor(q() * 8), k => (4 + Math.floor(q() * 6)) * (k % 2 ? 1 : -1), q); keepEyes = false; }
      const g = jump ? 3 : 2, s = Uint8Array.from(al, v => v > 0 ? 1 : 0); for (const [dx, q] of [[-g, hex('38f0ff')], [g, hex('ff4fd0')]] as const) for (let i = 0; i < A; i++) { const x = i % N; if (!s[i] && x - dx >= 0 && x - dx < N && s[i - dx]) { c[i * 3] = q[0]; c[i * 3 + 1] = q[1]; c[i * 3 + 2] = q[2]; al[i] = 215; } }
    } else if (tier === 6) {
      const hot: Rgb = [Math.min(255, c2[0] * 0.45 + 150), Math.min(255, c2[1] * 0.45 + 130), Math.min(255, c2[2] * 0.45 + 80)], rock = blend(hex('4a3540'), a0, 0.3), deep = blend(c2, PLUM, 0.25);
      each((i, x, y) => { set(i, dim(rock, shade(i)), 0.55 * soft[i]); const v = Math.abs(n[0](x, y) + 0.5 * n[1](x, y) - 0.75), heat = 0.6 + 0.4 * Math.sin(n[2](x, y) * TAU * 2 - w); if (v < 0.085) set(i, blend(c2, hot, heat), 0.95 * soft[i]); else if (v < 0.14) set(i, deep, 0.55 * soft[i] * heat); }); glow(blend(c2, hot, 0.3), 2, 0.55 + 0.2 * Math.sin(w));
      for (let i = 0; i < 9; i++) { const q = (p + i / 9) % 1; star(Math.round(x0 + r() * W + 4 * Math.sin(TAU * q + i)), Math.round(y1 - 12 - q * (H + 8)), blend(hot, c2, q), 1, 1 - q * 0.6); }
    } else if (tier === 7) {
      glow(blend(c2, WHITE, 0.35), 2, 0.65 + 0.3 * Math.sin(2 * w)); const inner = growBy(Uint8Array.from(on, v => v ? 0 : 1), 3); each((i, x, y) => { if (!inner[i]) return; const q = Math.cos(Math.atan2(y - cy, x - cx) - w) * 3; set(i, WHITE, clamp(q - 1.7) + clamp(-q - 1.7)); });
      for (let k = 0; k < 3; k++) { const q = rng(seed + k * 31 + (beat >> 1)); let x = x0 + 8 + q() * Math.max(1, W - 16), y = y0 + 6; while (y < y1 - 6) { const nx = x + (q() - 0.5) * 22, ny = y + 6 + q() * 5; for (let t = 0; t <= 13; t++) { const u = Math.round(lerp(x, nx, t / 13)), v = Math.round(lerp(y, ny, t / 13)), i = v * N + u; if (u < 1 || u > N - 2 || v < 0 || v >= N || !on[i] || eyes[i]) continue; const z = 0.95 * soft[i]; set(i, WHITE, z); for (const j of [i - 1, i + 1]) if (skin(j)) set(j, c2, 0.6 * z); } x = nx; y = ny; } } twinkles(4, blend(c2, WHITE, 0.6), 3);
    } else if (tier === 8) {
      const night = hex('1d1c4a'); each((i, x, y) => { const v = n[2](x + 128 * p, y) * 0.65 + n[0](x - 128 * p, y) * 0.35; set(i, dim(blend(blend(night, a0, clamp((v - 0.32) * 2.6)), c2, clamp((v - 0.58) * 4)), shade(i) * 0.55 + 0.5), 0.82 * soft[i]); });
      for (let i = 0; i < 34; i++) { const x = Math.floor(x0 + r() * W), y = Math.floor(y0 + r() * H), k = 0.35 + 0.65 * Math.max(0, Math.sin(w + i * 2.4)); if (skin(y * N + x)) star(x, y, i % 3 ? hex('fff6d0') : WHITE, i % 8 ? 0 : 2, k * soft[y * N + x]); } glow(blend(a0, WHITE, 0.3), 2, 0.5);
      const ox = Math.round(cx + Math.cos(w) * W * 0.56), oy = Math.round(cy + Math.sin(w) * 16); if (Math.sin(w) > -0.2 || !on[clamp(oy, 0, 127) * N + clamp(ox, 0, 127)]) for (let y = oy - 5; y <= oy + 5; y++) for (let x = ox - 5; x <= ox + 5; x++) if (x >= 0 && y >= 0 && x < N && y < N && Math.hypot(x - ox, y - oy) < 4.2) { const i = y * N + x; set(i, Math.hypot(x - ox - 1.4, y - oy - 1.4) < 2.2 ? hex('e0a94a') : hex('ffe9a0'), 1); al[i] = 255; }
    } else if (tier === 9) {
      const pulse = 0.55 + 0.45 * Math.sin(w), ink = hex('1b1530'), pale = blend(c2, WHITE, 0.25), near = growBy(Uint8Array.from(on, v => v ? 0 : 1), 3); each((i, x, y) => { set(i, dim(ink, shade(i)), 0.74 * soft[i]); if (n[5](x, y) * n[4](x, y) > 0.46) set(i, pale, (0.35 + 0.6 * (0.5 + 0.5 * Math.sin(w + n[3](x, y) * 9))) * soft[i]); if (near[i]) set(i, c2, 0.45 + 0.4 * pulse); }); glow(c2, 3, 0.35 + 0.4 * pulse);
      const far = growBy(on, 9), close = growBy(on, 3), smoke = blend(hex('2a1c48'), c2, 0.25); for (let y = 0; y < y0 + H * 0.75; y++) for (let x = 0; x < N; x++) { const i = y * N + x; if (!far[i] || close[i]) continue; const v = n[6](x, y + 128 * p) * 0.6 + n[1](x, y + 128 * p) * 0.4; if (v > 0.56) { c[i * 3] = smoke[0]; c[i * 3 + 1] = smoke[1]; c[i * 3 + 2] = smoke[2]; al[i] = clamp((v - 0.56) * 1500, 60, 190); } } twinkles(4, blend(c2, WHITE, 0.4));
    } else if (tier === 10) {
      const low = hex('07303a'), ink = hex('04181f'), lit = blend(c2, WHITE, 0.35), q = rng(seed + 3), bits = Uint8Array.from({ length: 16 * 22 * 48 }, () => q() < 0.52 ? 1 : 0), spd = Array.from({ length: 22 }, () => q() < 0.5 ? 1 : 2), off = Array.from({ length: 22 }, q), line = y0 + ((p * 1.2) % 1.2) * H;
      each((i, x, y) => { set(i, blend(low, a0, lum[i] / 255), 0.8 * soft[i]); if (y % 3 === 0) set(i, ink, 0.34); const col = Math.floor(x / 6) % 22, row = Math.floor(y / 8) % 16, v = y % 8, u = x % 6; if (v < 7 && u < 5 && bits[(row * 22 + col) * 48 + v * 6 + u]) { const head = ((y / 128 - p * spd[col] - off[col]) % 1 + 1) % 1; set(i, lit, clamp((head - 0.45) / 0.55) ** 1.6 * 0.95 * soft[i]); } const d = (y - line) / 3; set(i, WHITE, Math.exp(-d * d) * 0.6); }); glow(c2, 2, 0.6 + 0.25 * Math.sin(w));
      for (let i = 0; i < 8; i++) { const x = rim[i][0], y = Math.floor((((rim[i][1] - 26 * p - i * 5) % 110) + 110) % 110) + 8; if (x > 2 && x < 124 && !on[y * N + x] && (beat + i) % 3) for (let v = y; v < Math.min(N, y + 3); v++) for (let u = x; u < x + 2; u++) { set(v * N + u, blend(c2, WHITE, 0.3), 1); al[v * N + u] = 220; } }
    } else if (tier === 11) {
      const hue = (i: number): Rgb => { const x = i % N, y = (i / N) | 0, h = (((x * 0.55 + y * 0.8) / 128 + n[2](x + 128 * p, y) * 0.45 - p) % 1 + 1) % 1, f = (o: number) => lerp(clamp(Math.abs((h * 6 + o) % 6 - 3) - 1) * 255, 255, 0.34); return blend([f(0), f(4), f(2)], a0, 0.22); };
      each(i => set(i, dim(hue(i), clamp(shade(i), 0.45, 1.15)), 0.8 * soft[i])); sweep(0.05, 0.9); sweep(0.03, 0.7, (p + 0.5) % 1); for (let i = 0; i < 22; i++) { const x = Math.floor(x0 + r() * W), y = Math.floor(y0 + r() * H), z = Math.max(0, Math.sin(w + i * 2.4)); if (skin(y * N + x)) star(x, y, WHITE, i % 4 ? 1 : 2, z * soft[y * N + x]); } glow(i => blend(hue(i), WHITE, 0.15), 4, 0.95, 0.21);
      if (beat === 4 || beat === 5 || beat === 10) { slip(2, () => 7, k => k ? -6 : 6, rng(seed + beat)); keepEyes = false; } twinkles(8, WHITE, 4);
    }
    const out = new Uint8ClampedArray(A * 4), eye = blend(c2, WHITE, 0.72);
    for (let i = 0; i < A; i++) {
      if (keepEyes && eyes[i] && on[i]) { c[i * 3] = b.src[i * 4]; c[i * 3 + 1] = b.src[i * 4 + 1]; c[i * 3 + 2] = b.src[i * 4 + 2]; }
      if (tier === 9) { if (dark[i] && this.zone[i]) set(i, eye, 1); if (eyes[i] && lum[i] > 200) set(i, WHITE, 1); }   // eyes that glow in the dark
      out[i * 4] = c[i * 3]; out[i * 4 + 1] = c[i * 3 + 1]; out[i * 4 + 2] = c[i * 3 + 2]; out[i * 4 + 3] = al[i];
    }
    return out;
  }
}
/** All 16 cells as one 512x512 sheet, four across. */
export function paintSheet(job: PaintJob): Uint8ClampedArray<ArrayBuffer> {
  const m = new MochiPainter(job), out = new Uint8ClampedArray(512 * 512 * 4); for (let k = 0; k < LOOP + NAPS; k++) { const q = m.cell(k), ox = k % 4 * N, oy = (k >> 2) * N; for (let y = 0; y < N; y++) out.set(q.subarray(y * N * 4, (y + 1) * N * 4), ((oy + y) * 512 + ox) * 4); } return out;
}
