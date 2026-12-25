// The nine little games of Adventure Mode. Each has ten levels, no clock that beats you and nothing to lose: what gets away comes back.
// They only show and count; what a won level gives is settled by game/lands.ts through host.won().
import { tr } from '../core/i18n.ts';
import Phaser from 'phaser';
import { idleKey, petFitScale, petOriginY, portraitKey } from '../core/pixelMochi.ts';
import { sfx } from '../core/sfx.ts';
import { DISHES, landKey, type GameId } from '../data/lands.ts';
import { setFitted } from './fit.ts';
import { C, CSS, FONT, makeButton } from './theme.ts';
import { jelly } from './jelly.ts';

export const LAND_GAME_W = 640, LAND_GAME_H = 1030;
const X = -290, Y = -412, W = 580, H = 600, R = Math.random, PI2 = Math.PI * 2;
type Obj = Phaser.GameObjects.Components.Transform & Phaser.GameObjects.GameObject;
export type LandGameHost = {
  txt(x: number, y: number, s: string, size: number, color?: string, font?: string): Phaser.GameObjects.Text; tap(): void; calm: boolean; level: number; /** Has the keepsake that makes it easier. */ helper: boolean;
  lead: string; folk: string[]; /** Picture of the one whose game it is, '' for the game of the place. */ who: string; /** The level is won: what it gives, in words. */ won(): string; again(): void; close(): void;
};
type Kit = {
  s: Phaser.Scene; host: LandGameHost; lv: number; add<T extends Phaser.GameObjects.GameObject>(o: T): T; g: Phaser.GameObjects.Graphics; top: Phaser.GameObjects.Graphics;
  art(id: string, x: number, y: number, size: number): Phaser.GameObjects.Image; pet(id: string, x: number, y: number, h: number): Phaser.GameObjects.Sprite; label(x: number, y: number, s: string, size: number, color?: string): Phaser.GameObjects.Text;
  say(s: string): void; bar(v: number): void; win(): void; hum(k: string, v?: number, d?: number): void; spark(x: number, y: number, color?: number): void; over: boolean;
  /** Finger or mouse inside the picture. */ hand: { x: number; y: number; down: boolean }; onDown(fn: (x: number, y: number) => void): void; /** Development only: what the play tests may look at. */ peek?: () => object;
};
type Play = (dt: number, now: number) => void;

/** Builds the game into a window and returns what runs every frame. */
export function landGame(s: Phaser.Scene, p: Phaser.GameObjects.Container, id: GameId, host: LandGameHost): (dt: number) => void {
  const g = s.add.graphics(), top = s.add.graphics(), frame = s.add.graphics(), bar = s.add.graphics(), plate = s.add.graphics(), field = s.add.container(0, 0), hint = host.txt(0, 254, '', 25, CSS.shadow).setOrigin(0.5), lv = host.txt(0, 322, tr`Level ${host.level} of 10`, 26, CSS.hollow, FONT.display).setOrigin(0.5);
  const name = host.txt(0, Y + 236, '', 46, CSS.cream, FONT.display).setOrigin(0.5).setStroke('#3e3242', 8), got = host.txt(0, Y + 310, '', 28, CSS.cream).setOrigin(0.5).setStroke('#3e3242', 6), sparks: { x: number; y: number; vx: number; vy: number; t: number; c: number }[] = [], downs: ((x: number, y: number) => void)[] = [];
  let value = 0, shown = 0;
  const zone = s.add.zone(0, Y + H / 2, W, H).setInteractive(), local = (q: Phaser.Input.Pointer) => { const a = p.pointToContainer({ x: q.x, y: q.y }) as { x: number; y: number }; return { x: Phaser.Math.Clamp(a.x, X + 8, X + W - 8), y: Phaser.Math.Clamp(a.y, Y + 8, Y + H - 8) }; };
  const done = makeButton(s, 0, 420, 250, 82, tr('Done'), () => { host.tap(); host.close(); }, false, 30), more = makeButton(s, 148, 420, 268, 86, host.level >= 10 ? tr('Play again') : tr('Next level'), () => { host.tap(); host.again(); }, true, 30); more.setVisible(false);
  const k: Kit = {
    s, host, lv: host.level, g, top, over: false, hand: { x: 0, y: Y + H * 0.7, down: false },
    add: o => { field.add(o); return o; }, art: (a, x, y, size) => { const im = s.add.image(x, y, landKey(a)); im.setScale(size / Math.max(im.width, im.height)); field.add(im); return im; },
    pet: (a, x, y, h) => { const m = s.add.sprite(x, y, portraitKey(a)).setOrigin(0.5, petOriginY(a)).setScale(petFitScale(a, h, 3)); if (!host.calm && s.anims.exists(idleKey(a))) m.play(idleKey(a)); field.add(m); return m; },
    label: (x, y, t, size, color = CSS.cream) => { const o = host.txt(x, y, t, size, color, FONT.display).setOrigin(0.5).setStroke(color === CSS.cream ? '#3e3242' : '#fff6e4', 6); field.add(o); return o; },
    say: t => setFitted(hint, t, { w: 560, h: 66, wrap: true }), bar: v => { value = Phaser.Math.Clamp(v, 0, 1); }, hum: (key, v = 0.6, d = 0) => sfx(s, key, v, 'sound', d),
    spark: (x, y, c = 0xffe58a) => { if (!host.calm) for (let i = 0; i < 9; i++) sparks.push({ x, y, vx: (R() - 0.5) * 260, vy: -60 - R() * 200, t: 0.55, c }); }, onDown: fn => { downs.push(fn); },
    win: () => {
      if (k.over) return; k.over = true; value = 1; const what = host.won(); sfx(s, 'mh_sfx_discover', 0.8); for (let i = 0; i < 5; i++) k.spark(X + 90 + i * 100, Y + 200 + (i % 2) * 90, [0xffe58a, 0xff9fbe, 0x9fe3ff][i % 3]);
      s.time.delayedCall(420, () => { if (!p.active) return; jelly(plate, -265, Y + 188, 530, 176, 30, 0x3e3242, { body: 0.9, rim: 4, edge: 0xfff6e4, shine: 0.4, drop: 0 }); setFitted(name, tr`Level ${host.level} done!`, { w: 520, h: 64 }); setFitted(got, what, { w: 520, h: 90, wrap: true }); done.setX(-148); more.setVisible(true); k.say(host.level >= 10 ? tr('You beat every level. Bravo!') : tr('What a team you are!')); });
    },
  };
  zone.on('pointerdown', (q: Phaser.Input.Pointer) => { const a = local(q); Object.assign(k.hand, a, { down: true }); if (!k.over) for (const f of downs) f(a.x, a.y); });
  const move = (q: Phaser.Input.Pointer) => { if (k.hand.down || !q.wasTouch) Object.assign(k.hand, local(q)); }, up = () => { k.hand.down = false; };
  s.input.on('pointermove', move).on('pointerup', up).on('pointerupoutside', up); s.game.events.on('blur', up); p.once(Phaser.GameObjects.Events.DESTROY, () => { s.input.off('pointermove', move).off('pointerup', up).off('pointerupoutside', up); s.game.events.off('blur', up); });
  p.add([g, field, top, frame, bar, zone, plate, hint, lv, name, got, done, more]); const play = GAMES[id](k); let now = 0;
  const each = (dt: number) => {
    now += dt; g.clear(); top.clear(); play(k.over ? 0 : dt, now); shown += (value - shown) * Math.min(1, dt * 8);
    for (let i = sparks.length; i--;) { const q = sparks[i]; q.t -= dt; q.vy += 620 * dt; q.x += q.vx * dt; q.y += q.vy * dt; if (q.t <= 0 || Math.abs(q.x) > W / 2 - 8 || q.y > Y + H - 8 || q.y < Y + 8) sparks.splice(i, 1); else top.fillStyle(q.c, Math.min(1, q.t * 3)).fillCircle(q.x, q.y, 5); }
    if (k.over && name.text) top.fillStyle(C.plumDeep, 0.45).fillRect(X, Y, W, H);
    // rounded corners over whatever the picture shows, then the rim
    frame.clear().fillStyle(C.cream, 1); for (const [cx, cy, a, sx, sy] of [[X, Y, Math.PI, 1, 1], [X + W, Y, -Math.PI / 2, -1, 1], [X + W, Y + H, 0, -1, -1], [X, Y + H, Math.PI / 2, 1, -1]] as const) { const r = 26, ox = cx + sx * r, oy = cy + sy * r, pts = [new Phaser.Math.Vector2(cx, cy)]; for (let i = 0; i <= 6; i++) { const t = a + i / 6 * Math.PI / 2; pts.push(new Phaser.Math.Vector2(ox + Math.cos(t) * r, oy + Math.sin(t) * r)); } frame.fillPoints(pts, true); }
    frame.lineStyle(5, C.plum, 1).strokeRoundedRect(X, Y, W, H, 26);
    bar.clear().fillStyle(0xffffff, 1).fillRoundedRect(-240, 202, 480, 20, 10).fillStyle(0xffd65a, 1); if (shown > 0.02) bar.fillRoundedRect(-240, 202, Math.max(20, 480 * shown), 20, 10); bar.lineStyle(3, C.plum, 1).strokeRoundedRect(-240, 202, 480, 20, 10);
  };
  each(0); if (import.meta.env.DEV) (window as unknown as { mhLand: unknown }).mhLand = { k, p }; return each;
}

const sky = (g: Phaser.GameObjects.Graphics, a: number, b: number, y = Y, h = H) => { const A = Phaser.Display.Color.IntegerToColor(a), B = Phaser.Display.Color.IntegerToColor(b), n = 14; for (let i = 0; i < n; i++) { const c = Phaser.Display.Color.Interpolate.ColorWithColor(A, B, n - 1, i); g.fillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b), 1).fillRect(X, y + h * i / n, W, h / n + 1); } };
/** Shapes that may reach over the edge of the picture: cut off at the frame. */
const cut = (g: Phaser.GameObjects.Graphics, pts: [number, number][]) => g.fillPoints(pts.map(([x, y]) => new Phaser.Math.Vector2(Phaser.Math.Clamp(x, X, X + W), Phaser.Math.Clamp(y, Y, Y + H))), true);
const hill = (g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number) => cut(g, Array.from({ length: 48 }, (_, i) => [x + Math.cos(i / 48 * PI2) * w / 2, y + Math.sin(i / 48 * PI2) * h / 2]));
const shuffle = <T>(a: T[]): T[] => { for (let i = a.length; i > 1;) { const j = Math.floor(R() * i--); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pop = (k: Kit, o: Obj & { scale: number }) => { if (!k.host.calm) k.s.tweens.add({ targets: o, scale: { from: o.scale * 1.35, to: o.scale }, duration: 200, ease: 'Quad.Out' }); };

/** Five signs that need no colour to be told apart: heart, dot, star, triangle, square. The colour is set before. */
const sign = (g: Phaser.GameObjects.Graphics, kind: number, cx: number, cy: number, q: number): void => {
  if (kind === 0) g.fillCircle(cx - q * 0.45, cy - q * 0.22, q * 0.52).fillCircle(cx + q * 0.45, cy - q * 0.22, q * 0.52).fillTriangle(cx - q * 0.93, cy - q * 0.02, cx + q * 0.93, cy - q * 0.02, cx, cy + q * 0.95);
  else if (kind === 1) g.fillCircle(cx, cy, q * 0.78);
  else if (kind === 2) g.fillPoints(Array.from({ length: 10 }, (_, j) => new Phaser.Math.Vector2(cx + Math.sin(j * Math.PI / 5) * q * (j % 2 ? 0.45 : 1.05), cy - Math.cos(j * Math.PI / 5) * q * (j % 2 ? 0.45 : 1.05))), true);
  else if (kind === 3) g.fillTriangle(cx - q * 0.9, cy + q * 0.7, cx + q * 0.9, cy + q * 0.7, cx, cy - q * 0.85);
  else g.fillRect(cx - q * 0.7, cy - q * 0.7, q * 1.4, q * 1.4);
};

const GAMES: Record<GameId, (k: Kit) => Play> = {
  // ---- the food cart (owner's idea): three to five guests in line, you cook what they ask for, and everybody goes home happy
  serve(k) {
    const kinds = Math.min(8, 3 + Math.ceil(k.lv / 2)), all = shuffle([...DISHES]).slice(0, kinds), total = 4 + Math.ceil(k.lv * 0.8), line = Math.min(5, 3 + Math.floor(k.lv / 4)), many = k.lv >= 5 ? 0.45 : k.lv >= 3 ? 0.2 : 0;
    type Guest = { m: Phaser.GameObjects.Sprite; want: { d: string; im: Phaser.GameObjects.Image; ok: boolean }[]; bub: Phaser.GameObjects.Graphics; x: number; t: number; out: boolean };
    const guests: Guest[] = [], cols = 4, pots: { d: string; x: number; y: number; im: Phaser.GameObjects.Image; cook: number; ready: boolean }[] = []; let came = 0, fed = 0, sent = 0;
    const floor = Y + 262, slot = (i: number) => X + 70 + i * (W - 140) / Math.max(1, line - 1);
    all.forEach((d, i) => { const n = Math.min(cols, all.length), r = Math.floor(i / cols), inRow = Math.min(cols, all.length - r * cols), x = -((inRow - 1) * 132) / 2 + (i % cols) * 132, y = Y + 384 + r * 132; void n; pots.push({ d, x, y, im: k.art(d, x, y, 84), cook: -1, ready: false }); });
    const arrive = () => { const i = guests.filter(q => !q.out).length, id = [...k.host.folk, k.host.folk[0]][came % (k.host.folk.length + 1)], m = k.pet(id, X + W + 60, floor, 96), n = R() < many ? 2 : 1, bub = k.add(k.s.add.graphics()); came++; guests.push({ m, bub, x: slot(i), t: 0, out: false, want: Array.from({ length: n }, () => { const d = all[Math.floor(R() * all.length)]; return { d, im: k.art(d, 0, 0, n > 1 ? 44 : 58).setVisible(false), ok: false }; }) }); };
    const give = (q: typeof pots[number]) => {
      const to = guests.find(e => !e.out && e.t > 0.2 && e.want.some(w => !w.ok && w.d === q.d)); if (!to) { k.say(tr('Nobody asked for that right now. Look at the bubbles.')); q.ready = true; return; }
      const w = to.want.find(e => !e.ok && e.d === q.d)!; w.ok = true; q.ready = false; const fly = k.art(q.d, q.x, q.y, 70); k.hum('mh_k_plop', 0.6, 200); k.s.tweens.add({ targets: fly, x: to.m.x, y: floor - 60, scale: fly.scale * 0.6, duration: 300, ease: 'Quad.Out', onComplete: () => {
        fly.destroy(); if (!to.m.active) return; k.spark(to.m.x, floor - 70); if (!k.host.calm) k.s.tweens.add({ targets: to.m, y: floor - 30, duration: 130, yoyo: true, ease: 'Quad.Out' });
        if (to.want.every(e => e.ok)) { to.out = true; fed++; k.hum('mh_k_ding', 0.6, fed * 40); k.bar(fed / total); k.say([tr('Yum!'), tr('Delicious!'), tr('So good!'), tr('Thank you!')][fed % 4]); if (fed >= total) k.win(); }
      } });
    };
    k.onDown((x, y) => { const q = pots.find(e => Math.abs(e.x - x) < 62 && Math.abs(e.y - y) < 62); if (!q) return; pop(k, q.im); if (q.ready) give(q); else if (q.cook < 0) { q.cook = 0; k.hum('mh_sfx_ui_tap', 0.5); } });
    if (import.meta.env.DEV) k.peek = () => ({ pots: pots.map(q => ({ d: q.d, x: q.x, y: q.y, busy: q.cook >= 0 })), wants: guests.filter(e => !e.out && e.t > 0.25).flatMap(e => e.want.filter(w => !w.ok).map(w => w.d)) });
    k.say(tr('Tap the dish in the bubble. Everyone gets their favorite!'));
    return dt => {
      const g = k.g; sky(g, 0xbfeaf2, 0xf6f0d2, Y, 280); g.fillStyle(0xe9c48c, 1).fillRect(X, Y + 236, W, 60); for (let i = 0; i < 10; i++) g.fillStyle(i % 2 ? 0xfff6e4 : 0xf58f7c, 1).fillRect(X + i * 58, Y, 58, 30).fillCircle(X + 29 + i * 58, Y + 30, 29);
      g.fillStyle(0xb9794c, 1).fillRect(X, Y + 288, W, H - 288).fillStyle(0xd9a066, 1).fillRect(X, Y + 288, W, 22);
      for (const q of pots) {
        if (q.cook >= 0) { q.cook += dt / (k.host.helper ? 0.35 : 0.7); if (q.cook >= 1) { q.cook = -1; give(q); } }
        g.fillStyle(0x7a452e, 0.35).fillEllipse(q.x, q.y + 44, 104, 30).fillStyle(q.ready ? 0xfff27a : 0xfff6e4, 1).fillRoundedRect(q.x - 58, q.y - 56, 116, 112, 22).lineStyle(4, C.plum, 1).strokeRoundedRect(q.x - 58, q.y - 56, 116, 112, 22);
        if (q.cook >= 0) k.top.lineStyle(9, 0xff9a4d, 1).beginPath().arc(q.x, q.y, 46, -Math.PI / 2, -Math.PI / 2 + PI2 * q.cook).strokePath();
      }
      const here = guests.filter(e => !e.out); if (here.length < line && came < total && (sent -= dt) <= 0) { arrive(); sent = 0.7; }
      here.forEach((e, i) => { e.x = slot(i); });
      for (const e of [...guests]) {
        const to = e.out ? X - 80 : e.x, d = to - e.m.x, v = 300 * dt; e.m.x += Math.abs(d) < v ? d : Math.sign(d) * v; const still = Math.abs(d) < 4 && !e.out; if (still) e.t += dt; if (!k.host.calm && !still) e.m.angle = Math.sin(e.m.x / 14) * 5; else e.m.angle = 0;
        e.m.setVisible(Math.abs(e.m.x) < W / 2 - 34); const n = e.want.length, bw = n > 1 ? 112 : 78; e.bub.clear(); if (still) e.bub.fillStyle(0xffffff, 1).fillRoundedRect(e.m.x - bw / 2, floor - 186, bw, 72, 20).fillTriangle(e.m.x - 9, floor - 116, e.m.x + 9, floor - 116, e.m.x, floor - 102).lineStyle(3, C.plum, 1).strokeRoundedRect(e.m.x - bw / 2, floor - 186, bw, 72, 20);
        e.want.forEach((w, i) => w.im.setPosition(e.m.x + (n > 1 ? (i ? 27 : -27) : 0), floor - 150).setVisible(still).setAlpha(w.ok ? 0.25 : 1)); if (e.out && e.m.x <= X - 70) { e.m.destroy(); e.bub.destroy(); e.want.forEach(w => w.im.destroy()); guests.splice(guests.indexOf(e), 1); }
      }
    };
  },
  // ---- diving: swim where you point; out of air you simply float up for a new breath
  dive(k) {
    const n = 6 + k.lv, breath = k.host.helper ? 15 : 9, surf = Y + 92, me = k.pet(k.host.lead, 0, surf + 30, 74), v = { x: 0, y: 0 }; let air = 1, up = false, got = 0, bump = 0;
    const pearls = Array.from({ length: n }, (_, i) => { const x = X + 50 + ((i * 0.618) % 1) * (W - 100), y = Y + H - 60 - R() * (90 + k.lv * 18); return { im: k.art('it_pearl', x, y, 42), x, y, on: true }; }), weeds = Array.from({ length: 11 }, () => ({ x: X + 20 + R() * (W - 40), h: 40 + R() * 70, o: R() * 6 }));
    const jelly = Array.from({ length: Math.min(6, Math.floor(k.lv / 2)) }, (_, i) => ({ x: X + 80 + R() * (W - 160), y: Y + 210 + i * 52, d: R() < 0.5 ? 1 : -1, o: R() * 6 }));
    if (import.meta.env.DEV) k.peek = () => ({ me: [me.x, me.y], up, pearls: pearls.filter(q => q.on).map(q => [q.x, q.y]) });
    k.say(tr('Point where to swim. Air runs low? You float up by yourself.'));
    return (dt, now) => {
      const g = k.g; sky(g, 0x7fdce4, 0x2f7fae); g.fillStyle(0xd8f4ff, 1).fillRect(X, Y, W, surf - Y - 12); g.fillStyle(0xffffff, 0.8); for (let i = 0; i < 9; i++) hill(g, X + 32 + i * 65, surf - 12 + Math.sin(now * 1.6 + i) * 4, 76, 12);
      g.fillStyle(0xe8d29a, 1); hill(g, -120, Y + H + 14, 480, 110); hill(g, 170, Y + H + 18, 420, 96); for (const w of weeds) { g.lineStyle(9, 0x3fa58a, 0.8).beginPath().moveTo(w.x, Y + H - 14); for (let i = 1; i <= 5; i++) g.lineTo(w.x + Math.sin(now * 1.2 + w.o + i * 0.7) * i * 2.4, Y + H - 14 - w.h * i / 5); g.strokePath(); }
      for (const j of jelly) { j.x += j.d * 46 * dt; if (Math.abs(j.x) > W / 2 - 50) j.d = j.x > 0 ? -1 : 1; const y = j.y + Math.sin(now * 1.5 + j.o) * 16; k.top.lineStyle(4, 0xffb8dc, 0.7); for (let i = -2; i <= 2; i++) k.top.lineBetween(j.x + i * 8, y + 4, j.x + i * 9 + Math.sin(now * 3 + i) * 4, y + 34); k.top.fillStyle(0xffc8e6, 0.92).slice(j.x, y + 6, 27, Math.PI, 0).fillPath().fillStyle(0x4a3350, 1).fillCircle(j.x - 8, y - 5, 3).fillCircle(j.x + 8, y - 5, 3); if (bump <= 0 && Math.hypot(me.x - j.x, me.y - 30 - y) < 48) { bump = 0.6; const a = Math.atan2(me.y - 30 - y, me.x - j.x); v.x = Math.cos(a) * 330; v.y = Math.sin(a) * 330; k.hum('mh_k_plop', 0.4, 500); k.say(tr('Boing! The jellies only want to play.')); } }
      if (!k.over && dt) {
        bump -= dt; const to = up ? { x: me.x, y: surf + 20 } : { x: k.hand.x, y: k.hand.y + 30 }, d = Math.hypot(to.x - me.x, to.y - me.y), a = Math.atan2(to.y - me.y, to.x - me.x), s = up ? 260 : Math.min(270, d * 3.4); if (bump < 0.35) { v.x += (Math.cos(a) * s - v.x) * Math.min(1, dt * 5); v.y += (Math.sin(a) * s - v.y) * Math.min(1, dt * 5); }
        me.x = Phaser.Math.Clamp(me.x + v.x * dt, X + 44, X + W - 44); me.y = Phaser.Math.Clamp(me.y + v.y * dt, surf + 18, Y + H - 14); if (Math.abs(v.x) > 24) me.setFlipX(v.x < 0); me.angle = Phaser.Math.Clamp(v.x / 14, -18, 18);
        if (me.y < surf + 46) { air = Math.min(1, air + dt * 1.6); if (air >= 0.95) up = false; } else { air -= dt / breath; if (air <= 0 && !up) { up = true; k.say(tr('Up for a breath! Your pearls stay with you.')); } }
        for (const q of pearls) if (q.on && Math.hypot(me.x - q.x, me.y - 30 - q.y) < 52) { q.on = false; q.im.destroy(); got++; k.bar(got / n); k.hum('mh_k_ding', 0.5, got * 60); k.spark(q.x, q.y, 0xffffff); if (got >= n) k.win(); }
      }
      for (const q of pearls) if (q.on) q.im.y = q.y + Math.sin(now * 2 + q.x) * 4;
      k.top.fillStyle(0xffffff, 0.9).fillRoundedRect(X + 24, Y + 22, 190, 26, 13).fillStyle(air > 0.3 ? 0x6fc8f0 : 0xff9a7c, 1).fillRoundedRect(X + 27, Y + 25, Math.max(20, 184 * Math.max(0, air)), 20, 10).lineStyle(3, C.plum, 1).strokeRoundedRect(X + 24, Y + 22, 190, 26, 13); for (let i = 0; i < 3; i++) k.top.fillStyle(0xffffff, 0.6).fillCircle(me.x + 14 + Math.sin(now * 3 + i) * 6, me.y - 70 - ((now * 40 + i * 26) % 78), 3 + i);
    };
  },
  // ---- the music stones: they sing, you sing it back
  echo(k) {
    const tones = [0, 400, 700, 1200, 1500], n = k.lv >= 7 ? 5 : k.lv >= 3 ? 4 : 3, rounds = 3, base = 1 + Math.ceil(k.lv * 0.55), cols = [0xffb0c4, 0xffe08a, 0xa8e8b0, 0x9fd8ff, 0xd0b4ff];
    const stones = Array.from({ length: n }, (_, i) => { const a = Math.PI * (1 - i / (n - 1)), x = Math.cos(a) * 200, y = Y + 390 - Math.sin(a) * 170; return { x, y, lit: 0, im: k.art('stone', x, y, 128) }; });
    let round = 0, song: number[] = [], at = 0, wait = 0.9, turn: 'sing' | 'you' | 'rest' = 'sing', sung = 0; const next = () => { song = Array.from({ length: base + round }, () => Math.floor(R() * n)); at = 0; wait = 0.8; turn = 'sing'; k.say(tr('Listen…')); };
    const ring = (i: number) => { stones[i].lit = 1; pop(k, stones[i].im); k.hum('mh_k_ding', 0.75, tones[i]); }; next();
    if (import.meta.env.DEV) k.peek = () => ({ turn, next: turn === 'you' ? [stones[song[sung]]?.x, stones[song[sung]]?.y] : null });
    k.onDown((x, y) => { if (turn !== 'you') return; const i = stones.findIndex(q => Math.hypot(q.x - x, q.y - y) < 76); if (i < 0) return; ring(i); if (i !== song[sung]) { turn = 'rest'; wait = 0.9; k.say(tr('Not quite. Listen once more, no hurry.')); return; } sung++; k.spark(stones[i].x, stones[i].y, cols[i]); if (sung >= song.length) { round++; k.bar(round / rounds); if (round >= rounds) { k.win(); return; } k.say(tr('Beautiful! One note more.')); turn = 'rest'; wait = 1; song = []; } });
    return (dt, now) => {
      const g = k.g; sky(g, 0x3b3a6e, 0x4f8a74); for (let i = 0; i < 22; i++) g.fillStyle(0xfff3b0, 0.35 + 0.35 * Math.sin(now * 2 + i * 1.7)).fillCircle(X + 20 + (i * 97) % (W - 40), Y + 24 + (i * 61) % 240, 2.5); g.fillStyle(0x3f7a5c, 1); hill(g, 0, Y + H - 40, 760, 260);
      stones.forEach((q, i) => { q.lit = Math.max(0, q.lit - dt * (k.host.helper ? 1.5 : 2.2)); g.fillStyle(cols[i], 0.22 + q.lit * 0.6).fillCircle(q.x, q.y + 4, 74 + q.lit * 12); q.im.setTint(q.lit > 0.15 ? 0xffffff : 0xd4cfe6); });
      if (turn === 'sing') { wait -= dt; if (wait <= 0 && dt) { if (at < song.length) { ring(song[at++]); wait = Math.max(0.36, (k.host.helper ? 0.78 : 0.66) - k.lv * 0.025); } else { turn = 'you'; sung = 0; k.say(tr('Now you! Tap the stones.')); } } }
      else if (turn === 'rest' && dt) { wait -= dt; if (wait <= 0) { if (song.length) { at = 0; wait = 0.5; turn = 'sing'; } else next(); } }
      for (let i = 0; i < song.length; i++) k.top.fillStyle(turn === 'you' && i < sung ? 0xffd65a : 0xffffff, turn === 'you' && i < sung ? 1 : 0.4).fillCircle((i - (song.length - 1) / 2) * 32, Y + H - 60, 10);
    };
  },
  // ---- bamboo pipes: turn them until the warm water runs into the bath
  pipes(k) {
    const n = Math.min(6, 3 + Math.ceil(k.lv / 3)), S = Math.min(96, 480 / n), x0 = -S * n / 2, y0 = Y + 56 + (488 - S * n) / 2, D = [[0, -1], [1, 0], [0, 1], [-1, 0]], cell = Array.from({ length: n * n }, () => 0), spin = cell.map(() => 0);
    // a tree through every field, so there is always a way
    const seen = new Set([0]), stack = [0]; while (stack.length) { const c = stack[stack.length - 1], x = c % n, y = Math.floor(c / n), o = [0, 1, 2, 3].filter(d => { const a = x + D[d][0], b = y + D[d][1]; return a >= 0 && b >= 0 && a < n && b < n && !seen.has(b * n + a); }); if (!o.length) { stack.pop(); continue; } const d = o[Math.floor(R() * o.length)], m = (y + D[d][1]) * n + x + D[d][0]; cell[c] |= 1 << d; cell[m] |= 1 << ((d + 2) % 4); seen.add(m); stack.push(m); }
    const turn = (m: number) => ((m << 1) | (m >> 3)) & 15, wet = () => { const w = new Set([0]), q = [0]; while (q.length) { const c = q.pop()!, x = c % n, y = Math.floor(c / n); for (let d = 0; d < 4; d++) { const a = x + D[d][0], b = y + D[d][1], m = b * n + a; if (cell[c] & (1 << d) && a >= 0 && b >= 0 && a < n && b < n && cell[m] & (1 << ((d + 2) % 4)) && !w.has(m)) { w.add(m); q.push(m); } } } return w; };
    const right = cell.slice(); do cell.forEach((_, i) => { for (let j = Math.floor(R() * 4); j--;) cell[i] = turn(cell[i]); }); while (wet().has(n * n - 1)); let flow = wet(); const bather = k.pet(k.host.folk[0], x0 + S * n - S / 2, y0 + S * n + 44, 70); bather.setDepth(1);
    if (import.meta.env.DEV) k.peek = () => ({ wrong: cell.flatMap((c, i) => c === right[i] ? [] : [[x0 + (i % n + 0.5) * S, y0 + (Math.floor(i / n) + 0.5) * S]]) });
    k.say(tr('Tap a pipe to turn it. Lead the warm water from the top to the bath!'));
    k.onDown((x, y) => { const a = Math.floor((x - x0) / S), b = Math.floor((y - y0) / S); if (a < 0 || b < 0 || a >= n || b >= n) return; const i = b * n + a; cell[i] = turn(cell[i]); spin[i] = 1; const was = flow.size; flow = wet(); k.hum('mh_sfx_ui_tap', 0.5, flow.size > was ? 300 : 0); k.bar(flow.has(n * n - 1) ? 1 : Math.min(0.92, flow.size / (n * n))); if (flow.has(n * n - 1)) { k.hum('mh_k_plop', 0.9); k.win(); } });
    return (dt, now) => {
      const g = k.g; sky(g, 0xf5dcc4, 0xe2b99c); g.fillStyle(0xc99a78, 1).fillRoundedRect(x0 - 14, y0 - 14, S * n + 28, S * n + 28, 20).fillStyle(0x6fd6d2, 1).fillEllipse(x0 + S * n - S / 2, y0 + S * n + 34, S * 1.5, 34);
      for (let i = 0; i < n * n; i++) {
        const cx = x0 + (i % n + 0.5) * S, cy = y0 + (Math.floor(i / n) + 0.5) * S, w = flow.has(i), c = w ? 0x5fd0dc : 0xd8c07a; spin[i] = Math.max(0, spin[i] - dt * 7); g.fillStyle(w ? 0xfdf0dc : 0xf3dfc4, 1).fillRoundedRect(cx - S / 2 + 3, cy - S / 2 + 3, S - 6, S - 6, 12);
        const back = -spin[i] * Math.PI / 2, p = (d: number) => { const a = d * Math.PI / 2 - Math.PI / 2 + back; return [cx + Math.cos(a) * (S / 2 - 3), cy + Math.sin(a) * (S / 2 - 3)] as const; }; for (const [lw, col] of [[S * 0.36, 0x7a5a34], [S * 0.24, c]] as const) { g.lineStyle(lw, col, 1); for (let d = 0; d < 4; d++) if (cell[i] & (1 << d)) { const [a, b] = p(d); g.lineBetween(cx, cy, a, b); } g.fillStyle(col, 1).fillCircle(cx, cy, lw * 0.56); } if (w) g.fillStyle(0xffffff, 0.5 + 0.3 * Math.sin(now * 5 + i)).fillCircle(cx, cy, 5);
      }
      g.fillStyle(0x7a5a34, 1).fillRect(x0 + S / 2 - S * 0.18, Y, S * 0.36, y0 - Y).fillStyle(0x5fd0dc, 1).fillRect(x0 + S / 2 - S * 0.12, Y, S * 0.24, y0 - Y); if (flow.has(n * n - 1)) for (let i = 0; i < 4; i++) k.top.fillStyle(0xffffff, 0.35).fillCircle(x0 + S * n - S / 2 + Math.sin(now * 1.5 + i * 2) * 30, y0 + S * n + 10 - ((now * 30 + i * 22) % 80), 10 + i * 2);
    };
  },
  // ---- fireflies follow a gentle light into the big lantern
  glow(k) {
    const n = 5 + k.lv, reach = (k.host.helper ? 140 : 108) - k.lv * 2, home = { x: 0, y: Y + 150 }, lamp = k.art('it_jar', home.x, home.y, 150), f = Array.from({ length: n }, () => ({ x: X + 50 + R() * (W - 100), y: Y + 300 + R() * 260, a: R() * 6, o: R() * 6, in: false })); let inside = 0; void lamp;
    if (import.meta.env.DEV) k.peek = () => ({ out: f.filter(q => !q.in).map(q => [q.x, q.y]), home, reach });
    k.say(tr('Hold and move your light slowly. The fireflies follow it into the big jar.'));
    return (dt, now) => {
      const g = k.g, h = k.hand; sky(g, 0x26264f, 0x35585c); for (let i = 0; i < 9; i++) { g.fillStyle(0x1d3d3c, 0.8); cut(g, [[X + i * 72 - 40, Y + H], [X + i * 72 + 34, Y + H - 90 - (i % 3) * 46], [X + i * 72 + 108, Y + H]]); } g.fillStyle(0xffe58a, 0.12 + 0.3 * inside / n).fillCircle(home.x, home.y, 120).fillStyle(0xffe58a, 0.14 + 0.3 * inside / n).fillCircle(home.x, home.y, 84);
      g.fillStyle(0xfff2b0, h.down ? 0.2 : 0.09); hill(g, h.x, h.y, reach * 2, reach * 2); g.fillStyle(0xfff2b0, h.down ? 0.28 : 0.12); hill(g, h.x, h.y, reach * 1.1, reach * 1.1);
      for (const q of f) {
        if (!q.in && dt) { const d = Math.hypot(h.x - q.x, h.y - q.y), on = h.down && d < reach, sp = 34 + k.lv * 5; q.a += (R() - 0.5) * 5 * dt; const tx = on ? (h.x - q.x) / Math.max(1, d) * Math.min(150, d * 3) : Math.cos(q.a) * sp, ty = on ? (h.y - q.y) / Math.max(1, d) * Math.min(150, d * 3) : Math.sin(q.a) * sp; q.x += tx * dt; q.y += ty * dt; if (q.x < X + 24 || q.x > X + W - 24) { q.a = Math.PI - q.a; q.x = Phaser.Math.Clamp(q.x, X + 24, X + W - 24); } if (q.y < Y + 24 || q.y > Y + H - 24) { q.a = -q.a; q.y = Phaser.Math.Clamp(q.y, Y + 24, Y + H - 24); } if (Math.hypot(q.x - home.x, q.y - home.y) < 66) { q.in = true; inside++; k.bar(inside / n); k.hum('mh_k_ding', 0.5, inside * 70); k.spark(q.x, q.y); if (inside >= n) k.win(); } }
        else if (q.in) { q.x = home.x + Math.cos(now * 1.4 + q.o) * 34; q.y = home.y + 8 + Math.sin(now * 1.9 + q.o * 2) * 34; }
        const b = 0.6 + 0.4 * Math.sin(now * 5 + q.o); k.top.fillStyle(0xffe58a, 0.22 * b).fillCircle(q.x, q.y, 16).fillStyle(0xffe58a, 0.45 * b).fillCircle(q.x, q.y, 9).fillStyle(0xfffbe0, 1).fillCircle(q.x, q.y, 4.5);
      }
    };
  },
  // ---- the sled: steer round the pines, gather snowflakes; a pine only gives a soft "poof"
  sled(k) {
    const long = 22 + k.lv * 2.4, y0 = Y + H - 120, sled = k.art('sled', 0, y0 + 20, 118), me = k.pet(k.host.lead, 0, y0 + 14, 78), things: { im: Phaser.GameObjects.Image; x: number; y: number; tree: boolean }[] = []; let at = 0, speed = 1, next = 0.4, x = 0, tilt = 0, flakes = 0; const count = k.label(X + 84, Y + 40, '0', 34), fl = k.art('it_flake', X + 40, Y + 40, 40);
    if (import.meta.env.DEV) k.peek = () => ({ x, y0, things: things.map(t => [t.x, t.y, t.tree ? 1 : 0]) });
    void fl; k.say(tr('Move left and right. Round the pines, through the snowflakes!'));
    return (dt, now) => {
      const g = k.g; g.fillStyle(0xeaf3fc, 1).fillRect(X, Y, W, H); const v = (250 + k.lv * 22) * speed; for (let i = 0; i < 16; i++) { const y = Y + (((i * 83 - at * 300) % H) + H) % H; g.fillStyle(0xcfe0f0, 0.8).fillEllipse(X + 40 + (i * 211) % (W - 80), Phaser.Math.Clamp(y, Y + 10, Y + H - 10), 70, 10); } g.lineStyle(5, 0xc3d6ea, 1).lineBetween(x - 28, y0 + 30, x - 28 - tilt * 30, Y + H).lineBetween(x + 28, y0 + 30, x + 28 - tilt * 30, Y + H);
      if (!dt) return; at += dt * speed; speed = Math.min(1, speed + dt * 0.7); const want = Phaser.Math.Clamp(k.hand.x, X + 56, X + W - 56), d = (want - x) * Math.min(1, dt * (k.host.helper ? 9 : 5.5)); x += d; tilt += (Phaser.Math.Clamp(d / dt / 300, -1, 1) - tilt) * Math.min(1, dt * 8); sled.setPosition(x, y0 + 20).setAngle(tilt * 12); me.setPosition(x, y0 + 14 + Math.sin(now * 14) * 2).setAngle(tilt * 10);
      next -= dt * speed; if (next <= 0 && at < long - 2.2) { next = Math.max(0.42, 0.95 - k.lv * 0.05); const tree = R() < 0.62, q = X + 60 + R() * (W - 120), im = tree ? k.art('pine', q, Y - 10, 120) : k.art('it_flake', q, Y - 10, 56); things.push({ im: im.setOrigin(0.5, tree ? 0.88 : 0.5), x: q, y: Y - 10, tree }); field(k, im, sled); }
      for (const t of [...things]) { t.y += v * dt; const hit = Math.abs(t.x - x) < (t.tree ? 50 : 62) && Math.abs(t.y - y0) < (t.tree ? 32 : 48); t.im.setPosition(t.x, t.y).setVisible(t.y > Y + (t.tree ? 104 : 28) && t.y < Y + H - (t.tree ? 14 : 30)); if (hit && t.tree && speed > 0.8) { speed = 0.35; k.hum('mh_k_plop', 0.6, -300); k.spark(t.x, t.y - 40, 0xffffff); k.say(tr('Poof! Soft snow. On we go!')); t.x = 9e3; } else if (hit && !t.tree) { flakes++; count.setText(String(flakes)); k.hum('mh_k_ding', 0.5, (flakes % 12) * 60); k.spark(t.x, t.y, 0xbfe6ff); t.im.destroy(); things.splice(things.indexOf(t), 1); continue; } if (t.y > Y + H + 30) { t.im.destroy(); things.splice(things.indexOf(t), 1); } }
      const left = long - at; if (left < 2) { const y = Phaser.Math.Clamp(y0 - left * v, Y + 6, Y + H); for (let i = 0; i < 20; i++) g.fillStyle(i % 2 ? 0x4a3350 : 0xffffff, 1).fillRect(X + i * 29, y, 29, 15).fillStyle(i % 2 ? 0xffffff : 0x4a3350, 1).fillRect(X + i * 29, y + 15 > Y + H - 15 ? Y + H - 15 : y + 15, 29, 15); } k.bar(at / long); if (at >= long) { k.say(tr`Hooray! ${flakes} snowflakes on the way.`); k.win(); }
    };
  },
  // ---- pairs of candy
  pairs(k) {
    const pics = ['it_candy', 'it_cupcake', 'it_ribbon', 'it_star', 'it_cocoa', 'it_hibiscus', 'it_shavedice', 'it_pancakes', 'it_note', 'it_flake'], n = Math.min(10, 3 + Math.ceil(k.lv * 0.7)), cols = n * 2 <= 8 ? 4 : n * 2 <= 16 ? 4 : 5, rows = Math.ceil(n * 2 / cols), S = Math.min(128, 540 / cols, 540 / rows), deck = shuffle([...pics.slice(0, n), ...pics.slice(0, n)]);
    const cards = deck.map((d, i) => { const r = Math.floor(i / cols), inRow = Math.min(cols, deck.length - r * cols), x = (i % cols - (inRow - 1) / 2) * S, y = Y + H / 2 + (r - (rows - 1) / 2) * S; return { d, x, y, f: 0, to: 0, done: false, im: k.art(d, x, y, S * 0.6) }; }); let open: typeof cards = [], wait = 0, found = 0, peek = k.host.helper ? 1.6 : 0.8; cards.forEach(c => { c.to = 1; });
    if (import.meta.env.DEV) k.peek = () => ({ ready: wait <= 0 && peek <= 0, cards: cards.map(c => ({ d: c.d, x: c.x, y: c.y, done: c.done })) });
    k.say(tr('Remember where they are, then find the pairs.'));
    k.onDown((x, y) => { if (wait > 0 || peek > 0) return; const c = cards.find(q => Math.abs(q.x - x) < S / 2 && Math.abs(q.y - y) < S / 2); if (!c || c.done || open.includes(c)) return; c.to = 1; open.push(c); k.hum('mh_sfx_ui_tap', 0.5, 200); if (open.length < 2) return; const [a, b] = open; if (a.d === b.d) { a.done = b.done = true; open = []; found++; k.bar(found / n); k.hum('mh_k_ding', 0.6, found * 80); k.spark(a.x, a.y, 0xff9fbe); k.spark(b.x, b.y, 0xff9fbe); if (found >= n) k.win(); else k.say([tr('A pair!'), tr('Sweet!'), tr('Well remembered!')][found % 3]); } else wait = 0.75; });
    return dt => {
      const g = k.g; sky(g, 0xffe3ee, 0xf9c3da); for (let i = 0; i < 12; i++) g.fillStyle(0xffffff, 0.3).fillCircle(X + 30 + (i * 143) % (W - 60), Y + 30 + (i * 89) % (H - 60), 14);
      if (peek > 0 && dt) { peek -= dt; if (peek <= 0) cards.forEach(c => { c.to = 0; }); } if (wait > 0 && dt) { wait -= dt; if (wait <= 0) { open.forEach(c => { c.to = 0; }); open = []; } }
      for (const c of cards) { c.f += Phaser.Math.Clamp(c.to - c.f, -dt * 6, dt * 6); const w = Math.abs(1 - 2 * c.f) * (S - 12), face = c.f > 0.5; g.fillStyle(C.plum, 0.25).fillRoundedRect(c.x - w / 2, c.y - S / 2 + 11, w, S - 12, Math.min(16, w / 2)).fillStyle(face ? c.done ? 0xfff3c0 : 0xffffff : 0xf58fb4, 1).fillRoundedRect(c.x - w / 2, c.y - S / 2 + 6, w, S - 12, Math.min(16, w / 2)).lineStyle(4, C.plum, 1).strokeRoundedRect(c.x - w / 2, c.y - S / 2 + 6, w, S - 12, Math.min(16, w / 2)); if (!face && w > 30) g.fillStyle(0xffffff, 0.75).fillCircle(c.x, c.y, S * 0.13); c.im.setVisible(face && w > S * 0.6); }
    };
  },
  // ---- stars tumble down; one that lands softly on the clouds is thrown back up
  catch(k) {
    const n = 8 + k.lv * 2, me = k.pet(k.host.lead, 0, Y + H - 62, 88), stars: { im: Phaser.GameObjects.Image; x: number; y: number; vy: number; o: number }[] = []; let got = 0, next = 0.3, x = 0; const wide = k.host.helper ? 88 : 66;
    if (import.meta.env.DEV) k.peek = () => ({ stars: stars.map(q => [q.x, q.y, q.vy]) });
    k.say(tr('Move the basket under the stars. Those that miss bounce off the clouds.'));
    return (dt, now) => {
      const g = k.g; sky(g, 0x5a5fa8, 0xf4c9d8); for (let i = 0; i < 20; i++) g.fillStyle(0xffffff, 0.4 + 0.3 * Math.sin(now * 2 + i)).fillCircle(X + 14 + (i * 131) % (W - 28), Y + 20 + (i * 47) % 300, 2); for (let i = 0; i < 8; i++) { g.fillStyle(0xffffff, 0.95); hill(g, X + 40 + i * 72, Y + H - 14, 120, 90 + (i % 3) * 16); }
      if (dt) { x += (Phaser.Math.Clamp(k.hand.x, X + 60, X + W - 60) - x) * Math.min(1, dt * 11); next -= dt; if (next <= 0 && stars.length < 3 + Math.floor(k.lv / 3)) { next = Math.max(0.45, 1.15 - k.lv * 0.06); const q = X + 50 + R() * (W - 100); stars.push({ im: k.art(R() < 0.25 ? 'it_note' : 'it_star', q, Y + 30, 52), x: q, y: Y + 30, vy: 40 + R() * 40, o: R() * 6 }); } }
      me.setPosition(x, Y + H - 62); const by = Y + H - 176; k.top.fillStyle(0xc98d55, 1).fillPoints([[-wide, -14], [wide, -14], [wide * 0.72, 34], [-wide * 0.72, 34]].map(([a, b]) => new Phaser.Math.Vector2(x + a, by + b)), true).lineStyle(4, 0x7a452e, 1).strokePoints([[-wide, -14], [wide, -14], [wide * 0.72, 34], [-wide * 0.72, 34]].map(([a, b]) => new Phaser.Math.Vector2(x + a, by + b)), true, true).lineStyle(3, 0xe8b57c, 1).lineBetween(x - wide * 0.86, by + 8, x + wide * 0.86, by + 8);
      for (const q of [...stars]) { q.vy = Math.min(150 + k.lv * 16, q.vy + 90 * dt); q.y += q.vy * dt; q.x = Phaser.Math.Clamp(q.x + Math.sin(now * 1.6 + q.o) * (16 + k.lv * 4) * dt, X + 34, X + W - 34); q.im.setPosition(q.x, q.y).setAngle(Math.sin(now * 2 + q.o) * 18); if (q.vy > 0 && Math.abs(q.y - by) < 18 && Math.abs(q.x - x) < wide) { got++; k.bar(got / n); k.hum('mh_k_ding', 0.5, (got % 12) * 90); k.spark(q.x, q.y - 10); q.im.destroy(); stars.splice(stars.indexOf(q), 1); if (got >= n) k.win(); } else if (q.y > Y + H - 70) { q.vy = -260; k.hum('mh_k_plop', 0.3, 500); } if (q.y < Y + 28) { q.y = Y + 28; q.vy = Math.max(0, q.vy); } }
    };
  },
  // ---- bubbles: tap two or more of one colour that touch
  pop(k) {
    const cols = 7, rows = 7, S = W / (cols + 0.4), n = Math.min(5, 3 + Math.floor(k.lv / 4)), goal = 36 + k.lv * 9, tint = [0xff9fbe, 0x8fd8ff, 0xffe08a, 0xa8e8b0, 0xcdb0ff], pic = ['♥', '●', '★', '▲', '■'], x0 = -S * cols / 2, y0 = Y + (H - S * rows) / 2, new1 = () => Math.floor(R() * n);
    const cell = Array.from({ length: cols * rows }, new1), off = cell.map(() => 0); void pic; let done = 0;
    const group = (i: number) => { const s = new Set([i]), q = [i]; while (q.length) { const c = q.pop()!, x = c % cols, y = Math.floor(c / cols); for (const [a, b] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) { const m = b * cols + a; if (a >= 0 && b >= 0 && a < cols && b < rows && cell[m] === cell[i] && !s.has(m)) { s.add(m); q.push(m); } } } return s; }, stuck = () => cell.every((_, i) => group(i).size < 2);
    while (stuck()) cell.forEach((_, i) => { cell[i] = new1(); }); if (import.meta.env.DEV) k.peek = () => { let b = 0; cell.forEach((_, i) => { if (group(i).size > group(b).size) b = i; }); return { best: [x0 + (b % cols + 0.5) * S, y0 + (Math.floor(b / cols) + 0.5) * S] }; }; k.say(tr('Tap bubbles of one color that touch. Big groups pop best!'));
    k.onDown((x, y) => {
      const a = Math.floor((x - x0) / S), b = Math.floor((y - y0) / S); if (a < 0 || b < 0 || a >= cols || b >= rows) return; const s = group(b * cols + a); if (s.size < 2) { off[b * cols + a] = -8; k.say(tr('That one is alone. Look for two that touch.')); return; }
      const worth = s.size + Math.max(0, s.size - 4); done += worth; k.hum('mh_k_plop', 0.7, Math.min(900, s.size * 90)); for (const i of s) k.spark(x0 + (i % cols + 0.5) * S, y0 + (Math.floor(i / cols) + 0.5) * S, tint[cell[i]]);
      for (let c = 0; c < cols; c++) { const keep: { v: number; from: number }[] = []; for (let r = rows - 1; r >= 0; r--) if (!s.has(r * cols + c)) keep.push({ v: cell[r * cols + c], from: r }); for (let r = rows - 1, i = 0; r >= 0; r--, i++) { const q = keep[i], m = r * cols + c; cell[m] = q ? q.v : new1(); off[m] = q ? (q.from - r) * S : -(i - keep.length + 1 + r) * S; } }
      if (s.size >= 5) k.say(tr`Wow, ${s.size} at once!`); k.bar(done / goal); if (done >= goal) { k.win(); return; } while (stuck()) { cell.forEach((_, i) => { cell[i] = new1(); }); k.say(tr('New bubbles!')); }
    });
    return (dt, now) => {
      const g = k.g; sky(g, 0x4f9cc4, 0x2b5d94); for (let i = 0; i < 5; i++) { g.fillStyle(0xffffff, 0.06); cut(g, [[X + i * 130, Y], [X + i * 130 + 60, Y], [X + i * 130 - 40, Y + H]]); }
      for (let i = 0; i < cell.length; i++) { off[i] += -off[i] * Math.min(1, dt * 11); const cx = x0 + (i % cols + 0.5) * S + (k.host.calm ? 0 : Math.sin(now * 2 + i) * 1.5), cy = y0 + (Math.floor(i / cols) + 0.5) * S + off[i], r = S * 0.44; if (cy < Y + r) continue; const c = tint[cell[i]], q = r * 0.42; g.fillStyle(c, 0.92).fillCircle(cx, cy, r).lineStyle(3, 0xffffff, 0.8).strokeCircle(cx, cy, r).fillStyle(0xffffff, 0.75).fillEllipse(cx - r * 0.4, cy - r * 0.45, r * 0.44, r * 0.26);
        // a sign in every bubble, so no one needs the colour
        g.fillStyle(0x4a3350, 0.4); if (cell[i] === 0) g.fillCircle(cx - q * 0.45, cy, q * 0.52).fillCircle(cx + q * 0.45, cy, q * 0.52).fillTriangle(cx - q * 0.93, cy + q * 0.2, cx + q * 0.93, cy + q * 0.2, cx, cy + q * 1.1); else if (cell[i] === 1) g.fillCircle(cx, cy + 2, q * 0.75); else if (cell[i] === 2) g.fillPoints(Array.from({ length: 10 }, (_, j) => new Phaser.Math.Vector2(cx + Math.sin(j * Math.PI / 5) * q * (j % 2 ? 0.45 : 1.05), cy + 2 - Math.cos(j * Math.PI / 5) * q * (j % 2 ? 0.45 : 1.05))), true); else if (cell[i] === 3) g.fillTriangle(cx - q * 0.9, cy + q * 0.8, cx + q * 0.9, cy + q * 0.8, cx, cy - q * 0.75); else g.fillRect(cx - q * 0.65, cy - q * 0.6, q * 1.3, q * 1.3); }
    };
  },
  // ---- the mail table (Postmaster Pelly): letters drift down, each with a sign on its seal; carry every one to the box with the same sign. One that reaches the table floats up again
  mail(k) {
    const kinds = k.lv >= 8 ? 5 : k.lv >= 4 ? 4 : 3, total = 6 + Math.round(k.lv * 1.4), most = Math.min(4, 2 + Math.floor(k.lv / 3)), fall = (k.host.helper ? 20 : 34) + k.lv * (k.host.helper ? 3 : 5.5), cols = [0xff8fa8, 0xffc94d, 0x7fd0f0, 0x9fdc8a, 0xc9a6f5];
    const bw = Math.min(118, (W - 40) / kinds), bx = (i: number) => (i - (kinds - 1) / 2) * bw, by = Y + H - 92, floor = by - 100;
    type Letter = { x: number; y: number; tx: number; kind: number; o: number; up: boolean; wrong: number };
    const letters: Letter[] = [], lid = Array.from({ length: kinds }, () => 0); let sent = 0, next = 0.3, hold: Letter | null = null;
    if (k.host.who) k.art(k.host.who, X + 84, Y + 94, 150);
    if (import.meta.env.DEV) k.peek = () => ({ sent, total, mail: letters.map(q => [q.x, q.y, q.kind]), boxes: lid.map((_, i) => [bx(i), by]) });
    k.say(tr('Carry each letter to the box with the same sign. No hurry: a letter that reaches the table floats up again.'));
    k.onDown((x, y) => { if (hold) return; let far = 74; for (const q of letters) { const d = Math.hypot(q.x - x, q.y - y); if (d < far) { far = d; hold = q; } } if (hold) k.hum('mh_k_plop', 0.3, 800); });
    const drop = (q: Letter) => {
      q.tx = q.x; const i = lid.findIndex((_, j) => Math.abs(q.x - bx(j)) < bw / 2 && q.y > by - 150); if (i < 0) return;
      if (i !== q.kind) { q.up = true; q.wrong = 0.5; k.hum('mh_k_plop', 0.4, -300); k.say(tr('That box wears another sign. Look at the seal of the letter.')); return; }
      letters.splice(letters.indexOf(q), 1); sent++; lid[i] = 1; k.bar(sent / total); k.hum('mh_k_ding', 0.55, (sent % 8) * 110); k.spark(bx(i), by - 54, cols[i]); k.say([tr('Right box!'), tr('Off it goes!'), tr('Somebody will be glad.'), tr('Special delivery!')][sent % 4]); if (sent >= total) k.win();
    };
    const paper = (t: Phaser.GameObjects.Graphics, q: Letter, big: boolean, now: number) => {
      const w = big ? 88 : 76, h = big ? 62 : 54, x0 = q.x - w / 2 + (q.wrong > 0 ? Math.sin(now * 44) * 9 * q.wrong : 0), y0 = q.y - h / 2, sx = x0 + w / 2, sy = y0 + h * 0.57;
      t.fillStyle(0x3e3242, big ? 0.28 : 0.18).fillRoundedRect(x0 + 3, y0 + (big ? 12 : 6), w, h, 8).fillStyle(0xfffaf0, 1).fillRoundedRect(x0, y0, w, h, 8).lineStyle(4, C.plum, 1).strokeRoundedRect(x0, y0, w, h, 8).lineStyle(3, 0xd9c6b0, 1).lineBetween(x0 + 6, y0 + 6, sx, sy - 4).lineBetween(x0 + w - 6, y0 + 6, sx, sy - 4);
      t.fillStyle(cols[q.kind], 1).fillCircle(sx, sy, 17).lineStyle(3, C.plum, 1).strokeCircle(sx, sy, 17).fillStyle(0x4a3350, 0.92); sign(t, q.kind, sx, sy, 9.5);
    };
    return (dt, now) => {
      const g = k.g, t = k.top; sky(g, 0xbfe6f7, 0xfdf0cf); g.fillStyle(0xffffff, 0.75); hill(g, X + 420, Y + 84, 200, 62); hill(g, X + 300, Y + 150, 130, 42); hill(g, X + 520, Y + 250, 110, 36);
      g.fillStyle(0xd9a066, 1).fillRect(X, by + 44, W, Y + H - by - 44).fillStyle(0xb9783f, 1).fillRect(X, by + 44, W, 10);
      for (let i = 0; i < kinds; i++) {
        const x = bx(i), w = bw - 14, up = lid[i] * 8; lid[i] = Math.max(0, lid[i] - dt * 3);
        g.fillStyle(0x3e3242, 0.18).fillEllipse(x, by + 52, w, 16).fillStyle(cols[i], 1).fillRoundedRect(x - w / 2, by - 46 - up, w, 98 + up, 14).lineStyle(4, C.plum, 1).strokeRoundedRect(x - w / 2, by - 46 - up, w, 98 + up, 14).fillStyle(0x3e3242, 0.75).fillRoundedRect(x - w / 2 + 12, by - 32 - up, w - 24, 12, 6).fillStyle(0xffffff, 0.94).fillCircle(x, by + 16, 25).fillStyle(0x4a3350, 0.92); sign(g, i, x, by + 16, 14);
      }
      if (dt) { next -= dt; if (next <= 0 && letters.length < most && sent + letters.length < total) { next = Math.max(0.7, 1.7 - k.lv * 0.09); letters.push({ x: X + 130, y: Y + 120, tx: X + 60 + R() * (W - 120), kind: Math.floor(R() * kinds), o: R() * 6, up: false, wrong: 0 }); k.hum('mh_k_plop', 0.22, 1000); } }
      if (hold && !k.hand.down) { const q: Letter = hold; hold = null; if (!k.over) drop(q); }
      for (const q of letters) {
        if (q === hold) { q.x += (k.hand.x - q.x) * Math.min(1, dt * 24); q.y += (Math.max(Y + 40, k.hand.y - 30) - q.y) * Math.min(1, dt * 24); q.up = false; q.wrong = 0; continue; }
        if (dt) { q.wrong = Math.max(0, q.wrong - dt); q.x = Phaser.Math.Clamp(q.x + (q.tx - q.x) * Math.min(1, dt * 0.9) + Math.sin(now * 1.7 + q.o) * 16 * dt, X + 46, X + W - 46); if (q.up) { q.y -= 170 * dt; if (q.y < Y + 150) q.up = false; } else { q.y += fall * dt; if (q.y > floor) q.up = true; } }
        paper(t, q, false, now);
      }
      if (hold) paper(t, hold, true, now);
    };
  },
  // ---- the garden (Auntie Papaya): the can swings over the pots on its own; pour when it hangs over a thirsty one. Water that misses only makes a puddle
  garden(k) {
    const n = Math.min(6, 3 + Math.floor(k.lv / 2)), need = k.lv >= 6 ? 3 : 2, pace = (k.host.helper ? 0.62 : 0.95) + k.lv * (k.host.helper ? 0.05 : 0.09), gap = Math.min(104, (W - 170) / n), mid = k.host.who ? -70 : 0, px = (i: number) => mid + (i - (n - 1) / 2) * gap, py = Y + H - 100, cy = Y + 196, reach = (n - 1) / 2 * gap + 52, pw = Math.min(62, gap - 12);
    const stage = Array.from({ length: n }, () => 0), blooms = stage.map((_, i) => k.art('it_hibiscus', px(i), py - 104, 62).setVisible(false)), can = k.add(k.s.add.graphics()); let ph = R() * 6, pour = 0, to = -1, sx = 0, splash = 0;
    if (k.host.who) k.art(k.host.who, X + W - 78, py - 44, 150);
    can.fillStyle(0x3e3242, 0.2).fillRoundedRect(-27, -16, 60, 46, 12).lineStyle(11, 0x3d8f84, 1).lineBetween(-26, 8, -56, -16).lineStyle(7, 0x3d8f84, 1).beginPath().arc(30, 2, 21, -1.25, 1.25).strokePath().fillStyle(0x4fb7a8, 1).fillRoundedRect(-30, -22, 60, 46, 12).lineStyle(4, C.plum, 1).strokeRoundedRect(-30, -22, 60, 46, 12).fillStyle(0x3d8f84, 1).fillCircle(-58, -18, 10).lineStyle(3, C.plum, 1).strokeCircle(-58, -18, 10).fillStyle(0xffffff, 0.45).fillRoundedRect(-20, -14, 12, 26, 6);
    if (import.meta.env.DEV) k.peek = () => ({ can: sx, pour, need, beds: stage.map((v, i) => [px(i), v]) });
    k.say(tr('Tap to pour when the can hangs over a thirsty pot. The drops under a pot show how much it still wants.'));
    k.onDown(() => {
      if (pour > 0) return; pour = 0.6; to = stage.findIndex((_, i) => Math.abs(px(i) - sx) < Math.min(40, gap * 0.45)); k.hum('mh_k_plop', 0.45, 600);
      if (to < 0) k.say(tr('Splash! That went between the pots. Try again, no hurry.')); else if (stage[to] >= need) { to = -1; k.say(tr('That one has had plenty. It says thank you!')); }
    });
    return (dt, now) => {
      const g = k.g, t = k.top; sky(g, 0xc6ecf9, 0xeaf7cf); g.fillStyle(0xfff2a8, 0.9).fillCircle(X + 86, Y + 82, 44).fillStyle(0xa8d98a, 1); hill(g, X + 150, Y + H - 30, 560, 300); g.fillStyle(0x8fcb78, 1); hill(g, X + 470, Y + H - 10, 600, 250);
      g.fillStyle(0x9a6a45, 1).fillRect(X, py + 50, W, Y + H - py - 50).fillStyle(0xc98d55, 1).fillRect(X, py + 38, W, 14);
      if (dt) { if (pour > 0) { const was = pour; pour -= dt; if (was > 0.3 && pour <= 0.3) { splash = 0.35; if (to >= 0) { stage[to]++; k.bar(stage.reduce((a, b) => a + b, 0) / (n * need)); k.hum('mh_k_ding', 0.5, stage[to] * 200); k.spark(px(to), py - 40, 0x9fe3ff); if (stage[to] >= need) { blooms[to].setVisible(true); pop(k, blooms[to]); k.say([tr('A flower!'), tr('Look at it bloom!'), tr('Mmm. Lovely.')][to % 3]); } if (stage.every(v => v >= need)) k.win(); } } } else ph += pace * dt; splash = Math.max(0, splash - dt); }
      const cx = mid + Math.sin(ph) * reach; if (pour <= 0 || !sx) sx = cx - 56; can.setPosition(cx, cy + (k.host.calm ? 0 : Math.sin(now * 3) * 4)).setRotation(pour > 0 ? -0.55 : 0);
      for (let i = 0; i < n; i++) {
        const x = px(i), v = stage[i], full = v >= need, hgt = v ? 20 + v / need * 62 : 0, pot = [[-pw / 2, -8], [pw / 2, -8], [pw * 0.36, 38], [-pw * 0.36, 38]].map(([a, b]) => new Phaser.Math.Vector2(x + a, py + b));
        if (v) { g.lineStyle(6, 0x4f9a4a, 1).lineBetween(x, py - 12, x, py - 12 - hgt).fillStyle(0x6cbf5f, 1).fillEllipse(x - 12, py - 12 - hgt * 0.45, 24, 12).fillEllipse(x + 12, py - 12 - hgt * 0.62, 24, 12); if (!full) g.fillStyle(0x8fd47e, 1).fillCircle(x, py - 12 - hgt, 9); } else g.fillStyle(0x6cbf5f, 1).fillEllipse(x - 5, py - 16, 12, 7).fillEllipse(x + 5, py - 18, 12, 7);
        g.fillStyle(0xd9825a, 1).fillPoints(pot, true).lineStyle(4, C.plum, 1).strokePoints(pot, true, true).fillStyle(0xe89a70, 1).fillRoundedRect(x - pw / 2 - 4, py - 18, pw + 8, 14, 5).lineStyle(4, C.plum, 1).strokeRoundedRect(x - pw / 2 - 4, py - 18, pw + 8, 14, 5);
        blooms[i].setPosition(x, py - 12 - 82);
        for (let j = 0; j < need; j++) { const dx = x + (j - (need - 1) / 2) * 17, dy = py + 74, on = j >= v; t.fillStyle(on ? 0x6cc4ff : 0xffffff, on ? 1 : 0.3).fillCircle(dx, dy + 2, 6).fillTriangle(dx - 5, dy, dx + 5, dy, dx, dy - 10); }
      }
      t.fillStyle(0x3e3242, 0.16).fillEllipse(sx, py + 44, 34, 8);
      if (pour > 0) for (let j = 0; j < 7; j++) { const f = ((now * 2.6 + j / 7) % 1), y = cy + 6 + f * (py - 26 - cy); if (pour > 0.3 ? f < (0.6 - pour) / 0.3 + 0.15 : true) t.fillStyle(0x7cc8ff, 0.9).fillCircle(sx + Math.sin(j * 2.1) * 5, y, 5); }
      if (splash > 0) t.fillStyle(0x9fd8ff, splash * 2).fillEllipse(sx, py - 20, 60 * (1.2 - splash), 12);
    };
  },
  // ---- the drum circle (Drummer Kiwi): notes come down to two drums; tap a drum while a note is in its ring. A note that slips past simply comes round again
  drum(k) {
    const goal = 10 + k.lv * 2, speed = 170 + k.lv * 20, beat = Math.max(0.4, 0.92 - k.lv * 0.05), wide = k.host.helper ? 68 : 46, lx = [-150, 150], ry = Y + H - 216, dy = Y + H - 104, top = Y + 44;
    const notes: { im: Phaser.GameObjects.Image; lane: number; y: number; hit: number; s: number }[] = [], thump = [0, 0], kiwi = k.host.who ? k.art(k.host.who, 0, Y + 122, 164) : null; let hits = 0, next = 0.7, jump = 0, told = false;
    if (import.meta.env.DEV) k.peek = () => ({ hits, goal, ry, lx, wide, beats: notes.filter(q => !q.hit).map(q => [q.lane, q.y]) });
    k.say(tr('Tap the left or the right drum while a note is inside its ring.'));
    k.onDown(x => {
      const lane = x < 0 ? 0 : 1, q = notes.filter(e => e.lane === lane && !e.hit && Math.abs(e.y - ry) < wide).sort((a, b) => Math.abs(a.y - ry) - Math.abs(b.y - ry))[0]; thump[lane] = 1; k.hum('mh_k_plop', 0.7, lane ? 500 : -200);
      if (!q) { if (!told) { told = true; k.say(tr('Wait until a note is inside the ring, then tap that drum.')); } return; }
      q.hit = 0.25; hits++; jump = 1; k.bar(hits / goal); k.hum('mh_k_ding', 0.35, lane ? 700 : 300); k.spark(lx[lane], ry, lane ? 0x9fe3ff : 0xffb0c4); if (hits >= goal) k.win(); else if (hits % 5 === 0) k.say(['Tok-a-tok!', tr('You have the beat!'), tr('Feel that groove!')][Math.floor(hits / 5) % 3]);
    });
    return (dt, now) => {
      const g = k.g, t = k.top; sky(g, 0xffb89a, 0xffe7b0); g.fillStyle(0xfff2a8, 0.85).fillCircle(0, Y + 150, 128).fillStyle(0xffffff, 0.25).fillCircle(0, Y + 150, 156).fillStyle(0x7fd0d6, 1).fillRect(X, Y + 250, W, 70).fillStyle(0xffffff, 0.35); for (let i = 0; i < 6; i++) g.fillRoundedRect(X + 30 + i * 96 + Math.sin(now * 0.8 + i) * 10, Y + 268 + (i % 2) * 22, 54, 5, 2);
      g.fillStyle(0xf6dfa4, 1).fillRect(X, Y + 316, W, H - 316).fillStyle(0xfff0c4, 0.6); hill(g, X + 120, Y + 330, 300, 30); hill(g, X + 460, Y + 336, 260, 26);
      if (dt) { next -= dt; if (next <= 0) { next = beat; const r = R(), both = k.lv >= 5 && r < 0.18, lane = R() < 0.5 ? 0 : 1; if (r < 0.88) for (const l of both ? [0, 1] : [lane]) { const im = k.art('it_note', lx[l], top, 46).setTint(0x6a4478); notes.push({ im, lane: l, y: top, hit: 0, s: im.scale }); } } }
      for (let l = 0; l < 2; l++) {
        const x = lx[l], th = thump[l], near = notes.some(q => q.lane === l && !q.hit && Math.abs(q.y - ry) < wide), body = [[-60, -18], [60, -18], [46, 70], [-46, 70]].map(([a, b]) => new Phaser.Math.Vector2(x + a, dy + b + th * 4)); thump[l] = Math.max(0, th - dt * 6);
        g.fillStyle(0xffffff, 0.2).fillRoundedRect(x - 44, top - 30, 88, ry - top + 74, 44).fillStyle(0x3e3242, 0.18).fillEllipse(x, dy + 74, 116, 18).fillStyle(0xb5713c, 1).fillPoints(body, true).lineStyle(4, C.plum, 1).strokePoints(body, true, true).lineStyle(4, 0x7a452e, 1).lineBetween(x - 55, dy + 8 + th * 4, x + 55, dy + 8 + th * 4).lineBetween(x - 49, dy + 44 + th * 4, x + 49, dy + 44 + th * 4);
        g.lineStyle(3, 0xfff0d0, 0.9); for (let i = 0; i < 6; i++) { const a = x - 52 + i * 17.4, b = dy + th * 4; g.lineBetween(a, b - 6, a + 8.7, b + 42).lineBetween(a + 8.7, b + 42, a + 17.4, b - 6); }
        g.fillStyle(0xfff0d0, 1).fillEllipse(x, dy - 18 + th * 6, 128, 42 - th * 6).lineStyle(4, C.plum, 1).strokeEllipse(x, dy - 18 + th * 6, 128, 42 - th * 6).fillStyle(0xe8cfa0, 0.7).fillEllipse(x, dy - 18 + th * 6, 70, 20 - th * 3);
        g.fillStyle(0xfff2a8, near ? 0.6 : 0.15).fillCircle(x, ry, 44).lineStyle(4, C.plum, 0.6).strokeCircle(x, ry, 48); t.lineStyle(6, 0xffffff, 0.95).strokeCircle(x, ry, 44);
      }
      for (const q of [...notes]) {
        if (q.hit) { q.hit -= dt; q.im.setScale(q.s * (1 + (0.25 - q.hit) * 3)).setAlpha(Math.max(0, q.hit * 4)); if (q.hit <= 0 && dt) { q.im.destroy(); notes.splice(notes.indexOf(q), 1); } continue; }
        q.y += speed * dt; const al = q.y > ry + wide ? Math.max(0, 1 - (q.y - ry - wide) / 60) : 1; q.im.setPosition(lx[q.lane], q.y).setAlpha(al); if (q.y > ry + wide + 60) { q.im.destroy(); notes.splice(notes.indexOf(q), 1); continue; }
        g.fillStyle(0x3e3242, 0.2 * al).fillCircle(lx[q.lane] + 2, q.y + 5, 33).fillStyle(q.lane ? 0x8fd8f5 : 0xffa9c4, al).fillCircle(lx[q.lane], q.y, 33).lineStyle(4, C.plum, al).strokeCircle(lx[q.lane], q.y, 33).fillStyle(0xffffff, 0.35 * al).fillCircle(lx[q.lane] - 10, q.y - 12, 9);
      }
      jump = Math.max(0, jump - dt * 4); kiwi?.setY(Y + 122 - (k.host.calm ? 0 : Math.abs(Math.sin(now * Math.PI / beat)) * 5 + jump * 10));
    };
  },
};
/** Puts a new picture under another one. */
function field(k: Kit, o: Phaser.GameObjects.Image, under: Phaser.GameObjects.Image): void { const f = o.parentContainer; if (f && under.parentContainer === f) f.moveBelow(o as never, under as never); void k; }
