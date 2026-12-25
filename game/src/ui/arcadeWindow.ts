// Inside the Mochi Arcade (owner, 2026-12-23): the player stands in the room and looks at the machines. Upright screens show one machine at a time, wide ones all four.
// The arrows at the top (or a swipe, or a tap on a machine) choose one; the button below it opens its game, which is the same one as before.
import { tr } from '../core/i18n.ts';
import Phaser from 'phaser';
import { game } from '../game/service.ts';
import { MACHINE_KINDS, MACHINES, type MachineKind } from '../data/machines.ts';
import { machineFree, machineNote } from '../game/machines.ts';
import { machineArt, machineFrame } from '../world/views.ts';
import { shortTime } from './format.ts';
import { markFrame, setFitted } from './fit.ts';
import { C, CSS, FONT, makeButton, panel, type Button } from './theme.ts';
import type { MachineHost } from './machineHost.ts';

const DIR = 'assets/mochi_hollow/world/', room = (wide: boolean) => `px_arcade_room_${wide ? 'wide' : 'tall'}`;
/** The two rooms: size, and the line on the floor the machines stand on. */
const ROOM = { wide: { w: 688, h: 384, floor: 318 }, tall: { w: 384, h: 688, floor: 505 } } as const;
/** What of a machine's 256 px frame is drawn: half its width and its height above the ground line. */
const HALF: Record<MachineKind, number> = { capsule: 72, mart: 106, claw: 68, pusher: 102 }, TALL = 247, GROUND = 251 / 256;
const HEAD = { w: 356, h: 84, y: 54 }, PLAY = { w: 400, h: 88 }, DIM = 0x9a8cae;
/** The light a machine throws around itself in the dim room. */
const GLOW: Record<MachineKind, number> = { capsule: 0xff9ec4, mart: 0xffb04a, claw: 0xc79bff, pusher: 0xffc070 };
/** The screen around the middle of the window: its size, and the edges a notch takes. */
export type Room = { w: number; h: number; top: number; bottom: number; left: number; right: number };
type Stand = { kind: MachineKind; box: Phaser.GameObjects.Container; art: Phaser.GameObjects.Image; lit: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image; hit: Phaser.GameObjects.Zone };

export const arcadeWide = (r: { w: number; h: number }): boolean => r.w >= r.h * 1.15;
/** Loads the room this screen needs, and the machines. True when nothing is missing. */
export function queueRoom(scene: Phaser.Scene, wide: boolean): boolean {
  let all = true; const need = (key: string, load: () => void) => { if (!scene.textures.exists(key)) { all = false; load(); } };
  need(room(wide), () => scene.load.image(room(wide), `${DIR}arcade/room_${wide ? 'wide' : 'tall'}.png`));
  for (const k of MACHINE_KINDS) for (const part of ['', '_lit']) need(machineArt(k) + part, () => scene.load.spritesheet(machineArt(k) + part, `${DIR}machines/${k}${part}.png`, { frameWidth: 256, frameHeight: 256 }));
  return all;
}
/** Lays the room's picture so that it covers the whole screen with its floor line at `floor`. The middle of the screen is 0, 0. */
export function layRoom(im: Phaser.GameObjects.Image, r: Room, floor = floorOf(r)): number {
  const wide = arcadeWide(r), R = wide ? ROOM.wide : ROOM.tall, z = Math.max(r.w / R.w, (floor + r.h / 2) / R.floor, (r.h / 2 - floor) / (R.h - R.floor)) * 1.002;
  im.setTexture(room(wide)).setOrigin(0.5, R.floor / R.h).setPosition(0, floor).setScale(z); im.texture.setFilter(Phaser.Textures.FilterMode.NEAREST); return z;
}
/** Where the machines stand: over the button on a wide screen, a little higher up on an upright one. */
const floorOf = (r: Room): number => { const low = r.h / 2 - r.bottom - PLAY.h - 40; return arcadeWide(r) ? low : Math.min(low, r.h * 0.235); };

export class ArcadeWindow {
  at: number;
  private pic: Phaser.GameObjects.Image; private stands: Stand[]; private name!: Phaser.GameObjects.Text; private note!: Phaser.GameObjects.Text; private dots: Phaser.GameObjects.Graphics;
  private head: Phaser.GameObjects.Container; private play: Button; private prev: Button; private next: Button; private shut: Button; private beat = 0; private from: { x: number; y: number } | null = null;
  private scene: Phaser.Scene; private p: Phaser.GameObjects.Container; private host: MachineHost; private room: Room; private go: (kind: MachineKind) => void;
  constructor(scene: Phaser.Scene, p: Phaser.GameObjects.Container, host: MachineHost, room: Room, at: MachineKind, go: (kind: MachineKind) => void) {
    this.scene = scene; this.p = p; this.host = host; this.room = room; this.go = go;
    this.at = MACHINE_KINDS.indexOf(at); const still = host.reduce;
    this.pic = scene.add.image(0, 0, '__DEFAULT').setInteractive(); p.add(this.pic);
    // a swipe turns to the next machine; the picture under everything catches it
    this.pic.on('pointerdown', (q: Phaser.Input.Pointer) => { this.from = { x: q.x, y: q.y }; });
    this.stands = MACHINE_KINDS.map((kind, i) => {
      for (const part of ['', '_lit']) scene.textures.get(machineArt(kind) + part).setFilter(Phaser.Textures.FilterMode.NEAREST);
      const glow = scene.add.image(0, -120, 'mh_soft_glow').setTint(GLOW[kind]).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(HALF[kind] * 4.4, 470);
      const art = scene.add.image(0, 0, machineArt(kind), 4).setOrigin(0.5, GROUND), lit = scene.add.image(0, 0, `${machineArt(kind)}_lit`, 4).setOrigin(0.5, GROUND).setAlpha(0.75);
      const hit = scene.add.zone(0, -TALL / 2, HALF[kind] * 2, TALL).setInteractive({ useHandCursor: true });
      hit.on('pointerdown', (q: Phaser.Input.Pointer) => { this.from = { x: q.x, y: q.y }; });
      hit.on('pointerup', (q: Phaser.Input.Pointer) => { if (this.swiped(q)) return; if (this.at === i) return; host.tap(); this.show(i, i - this.at); });
      const box = scene.add.container(0, 0, [glow, art, lit, hit]); p.add(box); return { kind, box, art, lit, glow, hit };
    });
    this.pic.on('pointerup', (q: Phaser.Input.Pointer) => { this.swiped(q); });
    const g = scene.add.graphics(); panel(g, -HEAD.w / 2, -HEAD.h / 2, HEAD.w, HEAD.h, 34, { drop: 5, rim: 4 }); markFrame(g, -HEAD.w / 2, -HEAD.h / 2, HEAD.w, HEAD.h, 6);
    this.name = host.txt(0, -14, '', 32, CSS.hollow, FONT.display).setOrigin(0.5); this.note = host.txt(0, 21, '', 20, CSS.shadow).setOrigin(0.5); this.dots = scene.add.graphics();
    this.head = scene.add.container(0, 0, [g, this.name, this.note]);
    this.prev = makeButton(scene, 0, 0, 84, 78, '', () => { host.tap(); this.turn(-1); }, false, 46); this.next = makeButton(scene, 0, 0, 84, 78, '', () => { host.tap(); this.turn(1); }, false, 46);
    for (const [b, d] of [[this.prev, -1], [this.next, 1]] as const) b.add(scene.add.graphics().lineStyle(8, C.plum, 1).beginPath().moveTo(-7 * d, -16).lineTo(9 * d, 0).lineTo(-7 * d, 16).strokePath().fillStyle(C.plum, 1).fillCircle(-7 * d, -16, 4).fillCircle(9 * d, 0, 4).fillCircle(-7 * d, 16, 4));
    this.shut = makeButton(scene, 0, 0, 62, 58, '✕', () => { host.tap(); host.close(); }, false, 26);
    this.play = makeButton(scene, 0, 0, PLAY.w, PLAY.h, '', () => { host.tap(); this.go(MACHINE_KINDS[this.at]); }, true, 34);
    p.add([this.dots, this.head, this.prev, this.next, this.shut, this.play]);
    const run = scene.time.addEvent({ delay: 230, loop: true, callback: () => { if (!this.alive) { run.remove(); return; } if (!still) { this.beat++; this.stands.forEach(s => { const f = machineFrame(s.kind, this.beat); s.art.setFrame(f); s.lit.setFrame(f); }); } if (this.beat % 4 === 0 || still) this.words(); } });
    this.show(this.at, 0); scene.time.delayedCall(400, () => { if (this.alive) host.audit(`arcade: ${this.kind}`); });
  }
  private get alive(): boolean { return this.p.active; }
  get wide(): boolean { return arcadeWide(this.room); }
  get kind(): MachineKind { return MACHINE_KINDS[this.at]; }
  private swiped(q: Phaser.Input.Pointer): boolean {
    const a = this.from; this.from = null; if (!a) return false; const dx = q.x - a.x;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(q.y - a.y) * 1.3) return false; this.turn(dx < 0 ? 1 : -1); return true;
  }
  turn(by: 1 | -1): void { this.show((this.at + by + MACHINE_KINDS.length) % MACHINE_KINDS.length, by); }
  /** Chooses a machine. On an upright screen it slides in from the side the player turned to. */
  show(at: number, by: number): void {
    this.at = at; this.play.setLabel(tr`Play ${MACHINES.names[this.kind]}`); setFitted(this.name, MACHINES.names[this.kind], { w: HEAD.w - 56, h: 42 }); this.words(); this.place(by);
  }
  /** What waits in the machine, or when the next free go comes. */
  private words(): void {
    const s = game.state, { wait } = machineFree(s, this.kind), t = machineNote(s, this.kind), later = !t && wait > 0;
    setFitted(this.note, t || (later ? this.kind === 'pusher' ? tr`More plays in ${shortTime(wait)}` : tr`Free again in ${shortTime(wait)}` : tr('Ready to play')), { w: HEAD.w - 56, h: 28 }); this.note.setColor(later ? CSS.shadow : '#4d7a45');
  }
  resize(room: Room): void { this.room = room; if (this.alive) this.place(0); }
  private place(by: number): void {
    const r = this.room, wide = arcadeWide(r), floor = floorOf(r), x0 = -r.w / 2 + r.left, x1 = r.w / 2 - r.right, y0 = -r.h / 2 + r.top, mid = (x0 + x1) / 2, W = x1 - x0, calm = this.host.reduce, tw = this.scene.tweens;
    const k = layRoom(this.pic, r, floor);
    // the bar at the top: arrows around the name; the cross in the corner, or in a row of its own where the screen is too narrow
    const bar = HEAD.w + 2 * 96, apart = W >= bar + 2 * 84, headY = y0 + HEAD.y + (apart ? 0 : 66), headZ = Math.min(1, (W - 16) / bar);
    this.shut.setPosition(x1 - 42, y0 + 42); this.head.setPosition(mid, headY).setScale(headZ);
    this.prev.setPosition(mid - (HEAD.w / 2 + 52) * headZ, headY); this.next.setPosition(mid + (HEAD.w / 2 + 52) * headZ, headY);
    const under = headY + HEAD.h / 2 * headZ + 18; this.dots.clear(); MACHINE_KINDS.forEach((_, i) => { const x = mid + (i - (MACHINE_KINDS.length - 1) / 2) * 26; this.dots.fillStyle(C.plum, 0.7).fillCircle(x, under, 9).fillStyle(i === this.at ? C.honey : 0xcdbfd6, 1).fillCircle(x, under, 6.5); });
    // the machines
    const high = floor - under - 26, sum = MACHINE_KINDS.reduce((a, q) => a + HALF[q] * 2, 0), gap = 20, z = wide ? Math.min((Math.min(W - 24, 640 * k) - gap * 3) / sum / 1.06, high / TALL / 1.06, k * 0.95) : Math.min((W - 40) / 212, high / TALL, k * 1.2);
    let x = mid - (sum * z + gap * 3) / 2;
    this.stands.forEach((s, i) => {
      const on = i === this.at, w = HALF[s.kind] * 2 * z, home = wide ? x + w / 2 : mid, size = wide && on ? z * 1.06 : z; x += w + gap;
      tw.killTweensOf([s.box, s.glow]); s.box.setVisible(wide || on).setPosition(home, floor).setAlpha(1); s.hit.input!.enabled = wide || on;
      for (const o of [s.art, s.lit]) if (on) o.clearTint(); else o.setTint(DIM);
      if (wide && on && !calm) tw.add({ targets: s.box, scale: { from: s.box.scale || z, to: size }, duration: 180, ease: 'Back.Out' }); else s.box.setScale(size);
      s.lit.setAlpha(on ? 0.75 : 0.3); s.glow.setAlpha(on ? 0.6 : 0.14); if (on && !calm) tw.add({ targets: s.glow, alpha: 0.42, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      if (!wide && on && by && !calm) { s.box.setX(home + Math.sign(by) * W * 0.6).setAlpha(0); tw.add({ targets: s.box, x: home, alpha: 1, duration: 260, ease: 'Cubic.Out' }); }
    });
    // "Play …" stands under the chosen machine
    const chosen = this.stands[this.at], cx = wide ? Phaser.Math.Clamp(chosen.box.x, x0 + PLAY.w / 2 + 12, x1 - PLAY.w / 2 - 12) : mid;
    this.play.setPosition(cx, floor + 28 + PLAY.h / 2);
  }
}
