// The fishing mini game: cast, wait for the splash, then hold to pull and let go to rest. Nothing is ever lost: a fish that got away makes room for the next.
// game/isle.ts decides what bites (castLine, through the host) and when a hooked fish is landed (reelStep); this only shows it.
import { tr } from '../core/i18n.ts';
import { aPack } from '../data/cards.ts';
import Phaser from 'phaser';
import type { Fish } from '../data/isle.ts';
import { FISH, FISHING, isleKey } from '../data/isle.ts';
import { greenWide, inGreen, newReel, reelStep } from '../game/isle.ts';
import { sfx } from '../core/sfx.ts';
import { fitText, setFitted } from './fit.ts';
import { heartKey } from './kitchenArt.ts';
import { C, CSS, FONT, makeButton } from './theme.ts';
import { jelly } from './jelly.ts';

export const FISHING_W = 640, FISHING_H = 1010;
const X = -290, Y = -396, W = 580, H = 430, BAR_Y = 92, BAR_W = 540, TAU = Math.PI * 2;
/** The outline of a fish from above: how far behind the mouth, and half its width there. */
const SPINE: [number, number][] = [[2, 5], [6, 9], [13, 12.5], [22, 14], [32, 12.5], [41, 8.5], [48, 5], [53, 3.4]];
export type FishingHost = {
  txt(x: number, y: number, s: string, size: number, color?: string, font?: string): Phaser.GameObjects.Text; tap(): void; calm: boolean; night: boolean;
  /** Fish come sooner, and the green part is wider for Mochi of the water. */ lucky: boolean; swimmer: boolean;
  cast(): Fish | null; lose(): void; land(): { fish: Fish; first: boolean; pack: number | null } | null; kinds(): number; close(): void;
};
type Phase = 'idle' | 'wait' | 'bite' | 'pull' | 'got';

/** Builds the game into a window and returns what runs every frame. */
export function fishing(scene: Phaser.Scene, p: Phaser.GameObjects.Container, host: FishingHost): (dt: number) => void {
  const water = scene.add.graphics(), over = scene.add.graphics(), bar = scene.add.graphics(), btn = scene.add.graphics(), R = Math.random;
  const hint = host.txt(0, 158, '', 25, CSS.shadow).setOrigin(0.5), label = host.txt(0, 272, '', 42, CSS.plum, FONT.display).setOrigin(0.5), tally = host.txt(0, 368, '', 22, CSS.shadow).setOrigin(0.5);
  const shown = scene.add.image(0, -230, isleKey('fish_sardine')).setVisible(false), name = host.txt(0, -92, '', 34, CSS.cream, FONT.display).setOrigin(0.5).setStroke('#3e3242', 7), line = host.txt(0, -48, '', 22, CSS.cream).setOrigin(0.5).setStroke('#3e3242', 5);
  const heart = scene.add.image(-64, -6, heartKey(scene)).setScale(3.4).setVisible(false), plus = host.txt(-40, -6, '', 24, CSS.cream).setOrigin(0, 0.5).setStroke('#3e3242', 5);
  const say = (s: string) => setFitted(hint, s, { w: 540, h: 62, wrap: true }), wide = greenWide(host.swimmer), mid = FISHING.mid;
  /** reel: the marker, how far the fish is pulled in and the slack line. Moved only by reelStep. */
  let phase: Phase = 'idle', fish: Fish | null = null, t = 0, left = 0, held = false, reel = newReel(), drops: { x: number; y: number; vx: number; vy: number; t: number }[] = [], nib = 0;
  /** The hooked fish (owner, 2026-12-21: it pulls and fights): where its head points, which side it thrashes to, seconds until it turns, how far it has run sideways. Only for show: the pull bar decides the catch. */
  let head = -Math.PI / 2, side = 1, turnIn = 0, run = 0;
  const float = { x: 40, y: Y + 150 }, waves = Array.from({ length: 16 }, () => ({ x: X + 40 + R() * (W - 100), y: Y + 30 + R() * (H - 60), l: 22 + R() * 34, o: R() * 6 }));
  const splash = (n: number, x = float.x, y = float.y) => { for (let i = 0; i < n; i++) drops.push({ x: x + (R() - 0.5) * 30, y, vx: (R() - 0.5) * 170, vy: -120 - R() * 170, t: 0.7 }); };
  const kinds = () => setFitted(tally, tr`Kinds of fish found: ${host.kinds()} of ${FISH.length}`, { w: 540, h: 32 });
  const face = () => {
    const w = 420, h = 116, on = phase === 'pull' && held, hot = phase === 'bite', y = 272 + (on ? 6 : 0), r = h / 2;
    btn.clear().fillStyle(C.plum, 0.35).fillRoundedRect(-w / 2, 272 - h / 2 + 9, w, h, r); jelly(btn, -w / 2, y - h / 2, w, h, r, hot ? 0xffd65a : on ? C.leafDown : phase === 'wait' ? C.creamDim : C.leaf, { body: 1, rim: 5, drop: 0 });   // a big button of jelly; its shadow stays where it was while the button is pressed in
    label.setY(y); setFitted(label, phase === 'idle' ? tr('Cast') : phase === 'wait' ? tr('Wait…') : phase === 'bite' ? tr('Now!') : phase === 'pull' ? tr('Hold and let go') : tr('Cast again'), { w: w - 60, h: h - 30 });
  };
  const go = (to: Phase) => { phase = to; t = 0; face(); };
  const cast = () => {
    fish = host.cast(); if (!fish) return;
    for (const o of [shown, name, line, heart, plus]) o.setVisible(false); float.x = -120 + R() * 240; float.y = Y + 90 + R() * 90; reel = newReel(); left = (1.6 + R() * 2.6) * (host.lucky ? 0.45 : 1); nib = left * 0.5;
    sfx(scene, 'mh_k_plop', 0.4, 'sound', 300); say(tr('Wait for the splash…')); go('wait');
  };
  const press = () => {
    if (held) return; held = true;
    if (phase === 'idle' || (phase === 'got' && t > 0.5)) { host.tap(); cast(); } else if (phase === 'wait') say(tr('Not yet. Wait for the splash…'));
    else if (phase === 'bite') { sfx(scene, 'mh_k_plop', 0.8); say(tr('Hold to pull, let go to rest. Stay in the green!')); go('pull'); }
    face();
  };
  const free = () => { held = false; face(); };
  const got = () => {
    const r = host.land(); if (!r) { go('idle'); return; }
    splash(18); sfx(scene, r.first ? 'mh_sfx_discover' : 'mh_k_ding', 0.8); shown.setTexture(isleKey(`fish_${r.fish.id}`)).setVisible(true); const s = 5; shown.setScale(s);
    if (!host.calm) { scene.tweens.add({ targets: shown, scale: { from: 1.5, to: s }, duration: 380, ease: 'Back.Out' }); scene.tweens.add({ targets: shown, angle: { from: -7, to: 7 }, duration: 480, yoyo: true, repeat: 3, ease: 'Sine.InOut', onComplete: () => shown.active && shown.setAngle(0) }); }
    setFitted(name, r.fish.name, { w: 520, h: 50 }); setFitted(line, r.fish.line, { w: 520, h: 34 }); name.setVisible(true); line.setVisible(true);
    if (r.first) { setFitted(plus, tr('New kind! +1'), { w: 260, h: 34 }); const half = (plus.displayWidth + 34) / 2; heart.setX(-half + 12).setVisible(true); plus.setX(-half + 34).setVisible(true); }
    say(r.pack !== null ? tr`${aPack(r.pack)} came up with it!` : r.first ? tr('One you never met before!') : tr('Hello again! Off it swims.')); kinds(); go('got');
  };
  const draw = (now: number) => {
    const deep = host.night ? 0x2f5f96 : 0x58c4cf;
    water.clear().fillStyle(deep, 1).fillRoundedRect(X, Y, W, H, 26).fillStyle(0xffffff, host.night ? 0.06 : 0.13).fillEllipse(-80, Y + 110, 380, 150).fillEllipse(130, Y + 300, 320, 130).lineStyle(4, 0xffffff, 0.4);
    for (const w of waves) { const s = host.calm ? 0 : Math.sin(now * 1.3 + w.o) * 7; water.beginPath(); water.arc(w.x + w.l / 2 + s, w.y + 14, w.l / 1.6, -Math.PI * 0.72, -Math.PI * 0.28).strokePath(); }
    // the end of the pier
    water.fillStyle(0x9c5f3e, 1).fillRect(-100, Y + H - 54, 200, 54).fillStyle(0xe8a670, 1); for (const y of [0, 27]) water.fillRect(-94, Y + H - 50 + y, 188, 22); for (const x of [-112, 88]) water.fillStyle(0x7a452e, 1).fillRoundedRect(x - 2, Y + H - 82, 28, 82, 8).fillStyle(0xf4cf9d, 1).fillEllipse(x + 12, Y + H - 80, 30, 24);
    const tip = { x: 62, y: Y + H - 118 }, shade = (x: number, y: number, s: number, a: number, turn: number, bend = 0) => {
      // a fish seen from above: the mouth is at x, y, the body tapers to a forked tail that swings with `bend`, two fins at its sides
      const c = Math.cos(turn), n = Math.sin(turn), off = (u: number) => bend * 11 * ((u / 52) ** 2), at = (u: number, v: number) => new Phaser.Math.Vector2(x + (-u * c - (v + off(u)) * n) * s, y + (-u * n + (v + off(u)) * c) * s);
      const body: Phaser.Math.Vector2[] = [at(0, 0), ...SPINE.map(([u, w]) => at(u, w)), at(64, 9 + bend * 4), at(71, 16 + bend * 5), at(62, 0), at(71, -16 + bend * 5), at(64, -9 + bend * 4), ...[...SPINE].reverse().map(([u, w]) => at(u, -w))];
      water.fillStyle(0x17405c, a).fillPoints(body, true);
      for (const k of [1, -1]) water.fillPoints([at(16, k * 12.5), at(24, k * (21 - bend * k * 3)), at(29, k * (19.5 - bend * k * 3)), at(26, k * 12.5)], true);
    };
    let fx = float.x, fy = float.y;
    const done = reel.done, pull = reel.at;
    if (phase === 'pull') { fx = Phaser.Math.Clamp(Phaser.Math.Linear(float.x, 20, done) + run, X + 60, X + W - 60); fy = Phaser.Math.Linear(float.y, Y + H - 96, done); shade(fx, fy + 12, 0.9 + fish!.pull * 0.16, 0.5, head, host.calm ? 0 : Math.sin(now * (held ? 24 : 15)) * (held ? 0.55 : 1)); }
    if (phase === 'bite') shade(float.x, float.y + 12, 0.9 + fish!.pull * 0.16, 0.42, head, host.calm ? 0 : Math.sin(now * 20) * 0.5);
    if (phase === 'wait') { const k = Phaser.Math.Clamp(1 - left / 2.6, 0, 1), a = now * 1.1; shade(float.x + Math.cos(a) * (150 - 120 * k), float.y + 24 + Math.sin(a) * (80 - 66 * k), 0.8 + (fish?.pull ?? 1) * 0.14, 0.12 + 0.3 * k, a + Math.PI / 2, host.calm ? 0 : Math.sin(now * 6.5) * 0.7); }
    over.clear();
    if (phase !== 'idle' && phase !== 'got') {
      over.lineStyle(3, 0xffffff, 0.85).beginPath().moveTo(tip.x, tip.y); for (let i = 1; i <= 10; i++) { const k = i / 10, sag = phase === 'pull' && held ? 0 : 34; over.lineTo(Phaser.Math.Linear(tip.x, fx, k), Phaser.Math.Linear(tip.y, fy - 12, k) + Math.sin(k * Math.PI) * sag); } over.strokePath();
      const dip = phase === 'bite' ? 12 + (host.calm ? 0 : Math.sin(now * 26) * 4) : host.calm ? 0 : Math.sin(now * 2.2) * 3 + (nib > 0 && left < nib + 0.18 && left > nib ? 6 : 0);
      for (let i = 0; i < 2; i++) { const k = ((phase === 'bite' ? now * 2 : now * 0.6) + i / 2) % 1; over.lineStyle(3, 0xffffff, 0.7 * (1 - k)).strokeEllipse(fx, fy + 6, 26 + k * (phase === 'bite' ? 110 : 46), (26 + k * (phase === 'bite' ? 110 : 46)) * 0.42); }
      over.fillStyle(0xfff6e4, 1).fillCircle(fx, fy + dip, 13).fillStyle(0xf0604f, 1).slice(fx, fy + dip, 13, Math.PI, TAU).fillPath().lineStyle(3, C.plumDeep, 1).strokeCircle(fx, fy + dip, 13).lineBetween(fx, fy + dip - 13, fx, fy + dip - 25);
    }
    over.lineStyle(9, C.plumDeep, 1).lineBetween(8, Y + H - 14, tip.x, tip.y).lineStyle(4, 0xd9a066, 1).lineBetween(8, Y + H - 14, tip.x, tip.y);
    for (const d of drops) over.fillStyle(0xffffff, Math.min(1, d.t * 2)).fillCircle(d.x, d.y, 5);
    if (phase === 'bite') { const y = float.y - 74 + (host.calm ? 0 : Math.sin(now * 12) * 5); over.fillStyle(C.plumDeep, 1).fillRoundedRect(float.x - 13, y - 34, 26, 48, 12).fillCircle(float.x, y + 28, 13).fillStyle(0xffd65a, 1).fillRoundedRect(float.x - 8, y - 29, 16, 38, 8).fillCircle(float.x, y + 28, 8); }
    if (phase === 'got') { over.fillStyle(C.plumDeep, 0.42).fillRoundedRect(X, Y, W, H, 26); }
    over.lineStyle(5, C.plum, 1).strokeRoundedRect(X, Y, W, H, 26);
    // the pull: a marker that rises while you hold; how close the fish is, underneath
    const L = -BAR_W / 2, live = phase === 'pull', at = L + BAR_W * pull, good = live && inGreen(reel, host.swimmer);
    bar.clear().fillStyle(0xffffff, 1).fillRoundedRect(L, BAR_Y - 19, BAR_W, 38, 19).fillStyle(0xf6a08f, live ? 0.75 : 0.3).fillRoundedRect(L + BAR_W * (mid + wide), BAR_Y - 19, BAR_W * (1 - mid - wide), 38, { tl: 0, bl: 0, tr: 19, br: 19 }).fillStyle(0x7fcf74, live ? 1 : 0.4).fillRect(L + BAR_W * (mid - wide), BAR_Y - 19, BAR_W * wide * 2, 38).lineStyle(4, C.plum, 1).strokeRoundedRect(L, BAR_Y - 19, BAR_W, 38, 19);
    if (live) bar.fillStyle(C.plum, 1).fillRoundedRect(at - 11, BAR_Y - 29, 22, 58, 11).fillStyle(good ? 0xfff27a : 0xffffff, 1).fillRoundedRect(at - 6, BAR_Y - 24, 12, 48, 6);
    bar.fillStyle(0xffffff, 1).fillRoundedRect(L + 60, BAR_Y - 48, BAR_W - 120, 16, 8).fillStyle(0xffd65a, 1); if (done > 0) bar.fillRoundedRect(L + 60, BAR_Y - 48, Math.max(16, (BAR_W - 120) * done), 16, 8); bar.lineStyle(3, C.plum, 1).strokeRoundedRect(L + 60, BAR_Y - 48, BAR_W - 120, 16, 8);
  };
  // anywhere on the water or the big button
  for (const z of [scene.add.zone(0, Y + H / 2, W, H), scene.add.zone(0, 272, 500, 170)]) { z.setInteractive({ useHandCursor: true }).on('pointerdown', press); p.add(z); }
  const key = (e: KeyboardEvent) => { if (e.code === 'Space' || e.code === 'Enter') { if (e.type === 'keydown') { if (!e.repeat) press(); } else free(); } };
  scene.input.on('pointerup', free).on('pointerupoutside', free); window.addEventListener('keydown', key); window.addEventListener('keyup', key); scene.game.events.on('blur', free);
  p.once(Phaser.GameObjects.Events.DESTROY, () => { scene.input.off('pointerup', free).off('pointerupoutside', free); window.removeEventListener('keydown', key); window.removeEventListener('keyup', key); scene.game.events.off('blur', free); });
  p.add([water, over, bar, btn, label, hint, tally, shown, name, line, heart, plus, makeButton(scene, 0, 440, 240, 76, tr('Done'), () => { host.tap(); host.close(); }, false, 28)]); plus.setVisible(false);
  fitText(label, { w: 360, h: 86 }); say(tr('Tap Cast to throw the line.')); kinds(); face(); draw(0);
  let now = 0;
  return dt => {
    now += dt; t += dt; drops = drops.filter(d => { d.t -= dt; d.vy += 520 * dt; d.x += d.vx * dt; d.y += d.vy * dt; return d.t > 0; });
    if (phase === 'wait' && (left -= dt) <= 0) { splash(12); sfx(scene, 'mh_k_plop', 0.9, 'sound', -250); say(tr('Splash! Tap now!')); held = false; head = now * 1.1 + Math.PI; run = 0; side = R() < 0.5 ? 1 : -1; turnIn = 0; go('bite'); }
    // plenty of time; without a tap the fish swims on
    else if (phase === 'bite' && t > (host.calm ? FISHING.biteSecondsCalm : FISHING.biteSeconds)) { host.lose(); fish = null; say(tr('It swam on. Cast again whenever you like.')); go('idle'); }
    else if (phase === 'pull') {
      // it fights: pulled in, it faces the pier and shakes its head; given line, it turns away and runs to one side, then the other
      const toPier = Math.atan2(Y + H - 118 - float.y, 62 - float.x), pulling = held && !reel.slack, done = reel.done;
      if ((turnIn -= dt) <= 0) { side = -side; turnIn = pulling ? 0.16 + R() * 0.16 : 0.55 + R() * 0.5; if (!host.calm && !pulling) splash(3, Phaser.Math.Clamp(Phaser.Math.Linear(float.x, 20, done) + run, X + 60, X + W - 60), Phaser.Math.Linear(float.y, Y + H - 96, done)); }
      head = Phaser.Math.Angle.RotateTo(head, host.calm ? (pulling ? toPier : toPier + Math.PI) : toPier + side * (pulling ? 0.38 : 2.25), dt * (pulling ? 11 : 6.5));
      run += ((host.calm || pulling ? 0 : side * 82 * (1 - done * 0.5)) - run) * Math.min(1, dt * (pulling ? 5 : 2.6));
      // the catch itself: one frame of the rules
      const r = reelStep(reel, fish!, held, dt, now, host);
      if (r.slacked) say(tr('Easy! Let go for a moment.'));
      if (r.landed) { draw(now); got(); }
    }
    draw(now);
  };
}
