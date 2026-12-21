// Coin pusher physics: every coin and prize is a real body with weight, stacking, friction and falls. No pictures and no rewards in here.
// x is left to right (0 is the middle), z comes toward the player, y is up. One unit is one picture pixel at 1024.
export const M = {
  half: 262, top: 44, upMid: 118, upSwing: 40, lowMid: 292, period: 5,   // like the real thing: one pusher block slides on a fixed bed, under a fixed back wall
  dropZ: 24, dropY: 205, pegs: [150, 112], pegGap: 66, pegR: 6, floor: -90, gravity: 1500, grip: 1500,
};
/** Where the pegs of a row sit. A peg closer to a wall than a coin is wide would trap coins, so there is none. */
export const pegsOf = (row: number): number[] => { const o: number[] = []; for (let i = -5; i <= 5; i++) { const x = i * M.pegGap + (row % 2 ? M.pegGap / 2 : 0); if (Math.abs(x) + M.pegR + 44 < M.half) o.push(x); } return o; };
export type PushKind = 'coin' | 'egg' | 'fruit' | 'gold' | 'basket' | 'bag';
/** Radius, height, weight. */
export const SHAPE: Record<PushKind, [number, number, number]> = { coin: [20, 8, 1], egg: [19, 40, 1.6], fruit: [18, 36, 1.5], gold: [18, 36, 1.5], basket: [24, 36, 2.4], bag: [21, 34, 2.4] };
/** on: 0 in the air, 1 on the bed, 2 on the pusher, 3 on another body. fall: still among the pegs. The rest is only used inside a step. */
export type Body = { id: number; kind: PushKind; tier: number; r: number; h: number; m: number; x: number; z: number; y: number; vx: number; vz: number; vy: number; on: number; fall: boolean; air: number; hit: boolean;
  lx: number; lz: number; sx: number; sz: number; n: number; px: number; py: number; pz: number };
export class Pusher {
  t = 0; up = 0; low = 0; bodies: Body[] = []; /** Everything that fell off the front edge and was not handed out yet. */ out: Body[] = [];
  private id = 1; private rand: () => number;
  constructor(rand: () => number = Math.random) { this.rand = rand; this.shelf(); }
  private shelf(): void {
    const a = this.t * 2 * Math.PI / M.period;
    this.up = M.upMid + M.upSwing * Math.sin(a); this.low = M.lowMid;
  }
  add(kind: PushKind, x: number, z: number, y: number, tier = 0, fall = false): Body {
    const [r, h, m] = SHAPE[kind], b: Body = { id: this.id++, kind, tier, r, h, m, x, z, y, vx: 0, vz: 0, vy: 0, on: 0, fall, air: 0, hit: false, lx: 0, lz: 0, sx: 0, sz: 0, n: 0, px: x, py: y, pz: z };
    this.bodies.push(b); return b;
  }
  /** A coin from the chute. aim: -1 left to 1 right. */
  drop(aim: number): Body { return this.add('coin', Math.max(-1, Math.min(1, aim)) * (M.half - 30) + (this.rand() - .5) * 6, M.dropZ + (this.rand() - .5) * 4, M.dropY, 0, true); }
  /** A new prize lands somewhere on the pusher. */
  prize(kind: PushKind, tier: number): Body { return this.add(kind, (this.rand() * 2 - 1) * 200, 64, M.dropY, tier); }
  step(dt = 1 / 60): void {
    const B = this.bodies, u0 = this.up, l0 = this.low; this.t += dt; this.shelf();
    const du = this.up - u0, dl = this.low - l0;
    for (const b of B) {
      // grip: a resting body moves with what it rests on
      if (b.on) {
        const wx = b.on === 1 ? 0 : b.on === 2 ? 0 : b.sx, wz = b.on === 1 ? dl / dt : b.on === 2 ? du / dt : b.sz;
        const ex = wx - b.vx, ez = wz - b.vz, e = Math.hypot(ex, ez), most = M.grip * dt * .5, k = e > most ? most / e : 1; b.vx += ex * k; b.vz += ez * k;
        // leaning over an edge of another body: slide off
        const lean = Math.hypot(b.lx, b.lz); if (lean > b.r * .5) { b.vx += b.lx / lean * 900 * dt; b.vz += b.lz / lean * 900 * dt; }
      }
      b.vy -= M.gravity * dt; b.px = b.x; b.py = b.y; b.pz = b.z;
      if (b.fall) this.pins(b);
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.on = 0; b.sx = b.sz = 0; b.lx = b.lz = 0; b.n = 0;
    }
    B.sort((a, b) => a.y - b.y);
    for (let it = 0; it < 5; it++) {
      const last = it === 4;
      for (let i = 0; i < B.length; i++) {
        const a = B[i]; this.walls(a);
        for (let j = i + 1; j < B.length; j++) {
          const c = B[j], dy = c.y - a.y; if (dy > a.h + 1 && c.y > a.y) continue;
          const dx = c.x - a.x, dz = c.z - a.z, R = a.r + c.r, d2 = dx * dx + dz * dz; if (d2 >= R * R) continue;
          const d = Math.sqrt(d2) || .01, side = R - d, over = c.y >= a.y ? a.y + a.h - c.y : c.y + c.h - a.y; if (over <= -1) continue;
          const [lo, hi] = c.y >= a.y ? [a, c] : [c, a], s = c.y >= a.y ? 1 : -1;
          if (over < Math.min(7, lo.h * .7) || side > R * .8) {   // resting on top (a small rim touch lets it slip down)
            if (side < 5) { const k = side * .5; hi.x += dx / d * k * s; hi.z += dz / d * k * s; continue; }
            if (over > 0) hi.y += over * (over > 7 ? .25 : .7);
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
      const cap = 420, v = (n: number, o: number) => Math.max(-cap, Math.min(cap, (n - o) / dt)); b.vx = v(b.x, b.px) * .985; b.vz = v(b.z, b.pz) * .985; b.vy = Math.max(-900, Math.min(60, (b.y - b.py) / dt));
    }
    for (let i = B.length - 1; i >= 0; i--) if (B[i].y < M.floor) this.out.push(B.splice(i, 1)[0]);
  }
  /** Pegs on the back board knock a falling coin left or right. */
  private pins(b: Body): void {
    b.air++; if (b.y < M.pegs[1] - 40 || b.air > 150) { b.fall = false; return; }
    M.pegs.forEach((py, row) => {
      const px = pegsOf(row).reduce((a, x) => Math.abs(x - b.x) < Math.abs(a - b.x) ? x : a, 1e9), dx = b.x - px || (this.rand() - .5), dy = b.y + b.r - py, d = Math.hypot(dx, dy), R = M.pegR + 15;
      if (d >= R || d < .01) return; const nx = dx / d, ny = dy / d, into = b.vx * nx + b.vy * ny; b.x += nx * (R - d); b.y += ny * (R - d);
      if (into < 0) { b.vx -= 1.35 * into * nx; b.vy -= 1.35 * into * ny; } b.vx += (this.rand() - .5) * 30; b.hit = true;
    });
  }
  private walls(b: Body, last = false): void {
    const side = M.half - b.r; if (b.x > side) b.x = side; if (b.x < -side) b.x = -side; if (b.z < b.r) b.z = b.r;
    if (b.z <= this.up + 2 && b.py > M.top - 9) { if (b.y <= M.top) { b.y = M.top; if (last) { b.on = 2; b.n = 0; } } }
    else if (b.y < M.top) { const f = this.up + b.r; if (b.z < f) b.z += Math.min(5, f - b.z); }
    if (b.z <= this.low + 2 && b.py > -9) { if (b.y <= 0) { b.y = 0; if (last) { b.on = 1; b.n = 0; } } }
    else if (b.y < 0) { const f = this.low + b.r; if (b.z < f) b.z += Math.min(5, f - b.z); }
  }
}
