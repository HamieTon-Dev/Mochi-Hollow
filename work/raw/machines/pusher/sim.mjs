// Coin pusher physics: every coin and prize is a real body with weight, stacking, friction and falls. No pictures in here.
// x is left to right (0 is the middle), z comes toward the player, y is up. One unit is one picture pixel at 1024.
export const M = {
  half: 262, top: 44, upMid: 280, upSwing: 55, lowMid: 780, period: 5, tall: 244,   // like the real thing: one pusher block slides on a fixed bed, under a fixed back wall
  dropZ: 24, dropY: 205, pegs: [150, 112], pegGap: 66, pegR: 6, floor: -90, gravity: 1500, grip: 1500, maxStep: 4.5,
};
/** Where the pegs of a row sit. A peg closer to a wall than a coin is wide would trap coins, so there is none. */
export const pegsOf = row => { const o = []; for (let i = -5; i <= 5; i++) { const x = i * M.pegGap + (row % 2 ? M.pegGap / 2 : 0); if (Math.abs(x) + M.pegR + 44 < M.half) o.push(x); } return o; };
export const SHAPE = { coin: [20, 8, 1], egg: [19, 40, 1.6], fruit: [18, 36, 1.5], gold: [18, 36, 1.5], basket: [24, 36, 2.4], bag: [21, 34, 2.4] };
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export class Pusher {
  constructor(seed = 1) { this.rand = rng(seed); this.t = 0; this.id = 1; this.bodies = []; this.out = []; this.shelf(); }
  shelf() {
    const a = this.t * 2 * Math.PI / M.period;
    this.up = M.upMid + M.upSwing * Math.sin(a); this.low = M.lowMid;
  }
  add(kind, x, z, y, extra = {}) {
    const [r, h, m] = SHAPE[kind], b = { id: this.id++, kind, r, h, m, x, z, y, vx: 0, vz: 0, vy: 0, on: 0, lx: 0, lz: 0, spin: this.rand(), ...extra };
    this.bodies.push(b); return b;
  }
  drop(kind, aim, extra) { return this.add(kind, Math.max(-1, Math.min(1, aim)) * (M.half - 30) + (this.rand() - .5) * 6, M.dropZ + (this.rand() - .5) * 4, M.dropY, { fall: kind === 'coin', ...extra }); }
  stack(aim, n) { const x = Math.max(-1, Math.min(1, aim)) * (M.half - 34); for (let i = 0; i < n; i++) this.add('coin', x + (this.rand() - .5) * 2, 96 + (this.rand() - .5) * 2, M.dropY + 40 + i * 8, { neat: true }); }
  step(dt = 1 / 60) {
    const B = this.bodies, u0 = this.up, l0 = this.low; this.t += dt; this.shelf();
    const du = this.up - u0, dl = this.low - l0;
    for (const b of B) {
      // grip: a resting body moves with what it rests on
      if (b.on) {
        const wx = b.on === 1 ? 0 : b.on === 2 ? 0 : b.sx, wz = b.on === 1 ? dl / dt : b.on === 2 ? du / dt : b.sz;
        const ex = wx - b.vx, ez = wz - b.vz, e = Math.hypot(ex, ez), most = M.grip * dt * .5, k = e > most ? most / e : 1; b.vx += ex * k; b.vz += ez * k;
        if (b.y > 84 && b.z < 70) b.vz += 1500 * dt;   // a heap that reaches for the pegs topples forward
        // it hangs well over the edge of what it lies on: it tips and slides off
        const lean = Math.hypot(b.lx, b.lz); if (lean > b.r * .75) { b.vx += b.lx / lean * 900 * dt; b.vz += b.lz / lean * 900 * dt; }
      }
      b.vy -= M.gravity * dt; b.px = b.x; b.py = b.y; b.pz = b.z;
      if (b.fall) this.pins(b);
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.on = 0; b.sx = b.sz = 0; b.lx = b.lz = 0; b.n = 0;
    }
    B.sort((a, b) => a.y - b.y);
    // who is close enough to touch in this step: worked out once, so a big pile stays quick
    const near = B.map(() => []); for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const a = B[i], c = B[j], R = a.r + c.r + 14; if (c.y - a.y > a.h + 14) break; if (Math.abs(c.x - a.x) < R && Math.abs(c.z - a.z) < R) near[i].push(j); }
    for (let it = 0; it < 5; it++) {
      const last = it === 4;
      for (let i = 0; i < B.length; i++) {
        const a = B[i]; this.walls(a);
        for (const j of near[i]) {
          const c = B[j], dy = c.y - a.y; if (dy > a.h + 1 && c.y > a.y) continue;
          const dx = c.x - a.x, dz = c.z - a.z, R = a.r + c.r, d2 = dx * dx + dz * dz; if (d2 >= R * R) continue;
          const d = Math.sqrt(d2) || .01, side = R - d, over = c.y >= a.y ? a.y + a.h - c.y : c.y + c.h - a.y; if (over <= -1) continue;
          const [lo, hi] = c.y >= a.y ? [a, c] : [c, a], s = c.y >= a.y ? 1 : -1;
          const lands = hi.py >= lo.py + lo.h - 2;   // it was above a moment ago: a fast coin lands on top instead of being squeezed out sideways
          if (lands || over < Math.min(7, lo.h * .7) || side > R * .8) {   // resting on top (a small rim touch lets it slip down)
            if (lo.kind !== 'coin') { const k = Math.min(side, 2.5) * s; hi.x += dx / d * k; hi.z += dz / d * k; if (over > 0) hi.y += over; continue; }   // nothing rests on a prize: it slides off (owner)
            if (side < 5) { const k = side * .5; hi.x += dx / d * k * s; hi.z += dz / d * k * s; continue; }
            if (over > 0) hi.y += over * (lands ? 1 : over > 7 ? .25 : .7);
            if (last) { hi.on = hi.on || 3; hi.sx += (lo.x - lo.px) / dt; hi.sz += (lo.z - lo.pz) / dt; hi.lx += dx * s; hi.lz += dz * s; hi.n++; }
          } else {
            const k = Math.min(side, 5) * .55 / (a.m + c.m), ux = dx / d * k, uz = dz / d * k; a.x -= ux * c.m; a.z -= uz * c.m; c.x += ux * a.m; c.z += uz * a.m;
          }
        }
      }
    }
    for (const b of B) {
      this.walls(b, true);
      if (b.n) { b.sx /= b.n; b.sz /= b.n; b.lx /= b.n; b.lz /= b.n; }
      // nothing is ever shoved further than a hand's width in one frame: crowding is worked out over a few frames, so coins slide instead of jumping
      if (!b.fall) { const dx = b.x - b.px, dz = b.z - b.pz, d = Math.hypot(dx, dz); if (d > M.maxStep) { b.x = b.px + dx / d * M.maxStep; b.z = b.pz + dz / d * M.maxStep; } }
      const cap = b.fall ? 420 : 260, v = (n, o) => Math.max(-cap, Math.min(cap, (n - o) / dt)); b.vx = v(b.x, b.px) * .985; b.vz = v(b.z, b.pz) * .985; b.vy = Math.max(-900, Math.min(60, (b.y - b.py) / dt));
    }
    for (let i = B.length - 1; i >= 0; i--) if (B[i].y < M.floor) this.out.push(B.splice(i, 1)[0]);
  }
  /** Pegs on the back board knock a falling coin left or right. */
  pins(b) {
    b.air = (b.air || 0) + 1; if (b.y < M.pegs[1] - 40 || b.air > 150) { b.fall = false; return; }
    M.pegs.forEach((py, row) => {
      const px = pegsOf(row).reduce((a, x) => Math.abs(x - b.x) < Math.abs(a - b.x) ? x : a, 1e9), dx = b.x - px || (this.rand() - .5), dy = b.y + b.r - py, d = Math.hypot(dx, dy), R = M.pegR + 15;
      if (d >= R || d < .01) return; const nx = dx / d, ny = dy / d, into = b.vx * nx + b.vy * ny; b.x += nx * (R - d); b.y += ny * (R - d);
      if (into < 0) { b.vx -= 1.35 * into * nx; b.vy -= 1.35 * into * ny; } b.vx += (this.rand() - .5) * 30; b.hit = 1;
    });
  }
  walls(b, last = false) {
    const side = M.half - b.r; if (b.x > side) b.x = side; if (b.x < -side) b.x = -side; if (b.z < b.r) b.z = b.r;
    if (b.z <= this.up + 2 && b.py > M.top - 9) { if (b.y <= M.top) { b.y = M.top; if (last) { b.on = 2; b.n = 0; } } }
    else if (b.y < M.top) { const f = this.up + b.r; if (b.z < f) b.z += Math.min(1.1, f - b.z); }
    if (b.z <= this.low + 2 && b.py > -9) { if (b.y <= 0) { b.y = 0; if (last) { b.on = 1; b.n = 0; } } }
    else if (b.y < 0) { const f = this.low + b.r; if (b.z < f) b.z += Math.min(1.1, f - b.z); }
  }
  /** A full machine to begin with. */
  fill(prizes = ['egg', 'fruit', 'basket', 'fruit', 'bag', 'gold', 'egg', 'fruit']) {
    const r = this.rand;
    for (let i = 0; i < 400; i++) { this.add('coin', (r() * 2 - 1) * (M.half - 22), i % 4 ? 350 + r() * 400 : 24 + r() * 220, 60 + r() * 60); for (let k = 0; k < 6; k++) this.step(); }
    prizes.forEach((k, i) => { this.add(k, ((i + .5) / prizes.length * 2 - 1) * (M.half - 30), i % 3 ? 370 + r() * 370 : 50 + r() * 150, 120); for (let j = 0; j < 25; j++) this.step(); });
    for (let i = 0; i < 700; i++) this.step(); this.out = [];
  }
}
/** Back to front, for drawing: depth plus height, one plain number, so coins side by side keep their order and never flicker. A body that clearly lies on another is then painted after it. */
export function drawOrder(all) {
  const key = (b) => b.z + b.y * 0.9, list = [...all].sort((a, b) => key(a) - key(b) || a.id - b.id), moved = new Set();
  for (let i = 0; i < list.length; i++) {
    const b = list[i]; if (b.y < 4 || moved.has(b.id)) continue;
    let to = i; for (let j = i + 1; j < list.length; j++) { const c = list[j]; if (c.y < b.y - 4 && Math.hypot(c.x - b.x, c.z - b.z) < (c.r + b.r) * 0.85) to = j; }
    if (to > i) { list.splice(i, 1); list.splice(to, 0, b); moved.add(b.id); i--; }
  }
  return list;
}
