// The concert as it is seen and heard: the band walks in, puts up its instruments, checks the sound, plays its songs with lights, lasers and fog,
// and leaves; the Mochi of the town gather, dance and cheer. Only a show: nothing of the game waits for it (data/concert.ts has the order).
import { playable } from '../core/sound.ts';
import { isLight } from '../core/speed.ts';
import { oval } from '../core/ovals.ts';
import { tr } from '../core/i18n.ts';
import Phaser from 'phaser';
import { music } from '../core/music.ts';
import { sfx } from '../core/sfx.ts';
import { BAND, BAND_FRAMES, bandFile, bandKey, CONCERT_PLAN, DIR, encoreSteps, outfitOf, PROPS, roamPlan, ROLES, ROUND, SFX, SINGER, SPOTS, WINK, winking, type Act, type Cue, type Role, type Step } from '../data/concert.ts';
import { glitchPet } from '../ui/cardHolo.ts';
import type { MochiAgent } from './agent.ts';
import type { NavGrid, Pt } from './nav.ts';
import { STAGE, stageKey } from './stage.ts';
import { brighten } from './sky.ts';

const LIT = 1.5e6 + 6, K = STAGE.scale, sKey = (n: string) => `mh_show_${n}`, propKey = (p: string) => `mh_show_prop_${p}`;
/** Per stage picture, in its own pixels (x from its middle, heights above its lower edge): the row of lights (height in the middle, half its width, how much lower its ends hang), the floor (where the front row stands, half its width) and the tops of the speaker towers, where the lasers sit. */
/** Where the crowd stands, measured from the front foot of the stage (owner's drawings, 2026-12-21: right up to the stage between the
 * two speakers, widening towards the back, nothing beside the stage): the first row, the gap between rows and between neighbours, how
 * far beyond the stage floor the first row reaches to each side, how much wider a row gets per step back, and the widest row. During a
 * concert the crowd may stand on the words "Concert Stage", and is drawn in front of the stage. */
export const CROWD = { first: 24, row: 42, slot: 58, side: -8, spread: 0.8, max: 640, /** A band member this near the stage's foot stands before its picture. */ over: 64 };
/** The lowest part of the stage's picture, where the first rows of the crowd stand in front of it: so far up from the stage's foot the lit copy of the stage is left out, and over so
 * many more pixels it fades in. There the stage, the first rows and the ground are lit by the light that falls from the stage instead (SPILL: a warm light that takes the night away
 * again, strongest along the stage's foot). Nobody of the crowd has to be lifted above the night for it, so everybody is drawn in the usual order, front rows over back rows, and no
 * feet and no rarity ring are drawn over the Mochi standing in front (owner, 2026-12-22: "the circles around their feet that is drawing through other characters"). */
const FRONT = { gone: 105, fade: 34 }, SPILL = { /** Warm, and no blue at all: the night is blue enough. With this power the two layers bring back about three quarters of the day's brightness, so pale ground (sand, snow) does not turn white. */ color: 0xffb000, power: 0.45, wide: 240, tall: 460, down: 40 };
const RIG: Record<string, { top: number; half: number; sag: number; floor: number; wide: number; tx: number; ty: number }> = {
  sprout_meadow: { top: 244, half: 72, sag: 8, floor: 58, wide: 140, tx: 230, ty: 335 }, petal_creek: { top: 318, half: 150, sag: 90, floor: 62, wide: 150, tx: 215, ty: 335 },
  honey_orchard: { top: 215, half: 80, sag: 25, floor: 48, wide: 122, tx: 215, ty: 305 }, tide_lagoon: { top: 380, half: 130, sag: 85, floor: 98, wide: 160, tx: 235, ty: 335 }, starlight_grotto: { top: 322, half: 120, sag: 40, floor: 70, wide: 140, tx: 215, ty: 335 },
};
/** Colours of the lights, one set per song. */
const PALETTES = [[0xff5fb8, 0x5fd8ff, 0xfff06a, 0xb47cff], [0x5fffc0, 0xff7ad9, 0x6aa8ff, 0xffffff], [0xffa24a, 0xff4f8a, 0xffe45f, 0x9b6bff], [0x6ad1ff, 0xc58bff, 0xff8fd0, 0x7dffb2], [0xff5fb8, 0xfff06a, 0x5fd8ff, 0x7dffb2]];
/** Where everybody stands, as parts of the floor's half width (x) and in picture pixels towards the back; and where the instrument of each stands (px, and pixels in front of its player). */
const SPOT: Record<Role, { x: number; back: number; prop?: typeof PROPS[number]; px: number; front: number; size: number }> = {
  singer: { x: 0, back: 0, px: 0, front: 0, size: 0 }, guitar: { x: -0.85, back: 4, prop: 'amp', px: -1.12, front: -8, size: 0.66 }, keys: { x: 0.85, back: 4, prop: 'piano', px: 1.12, front: -8, size: 0.62 },
  drums: { x: -0.42, back: 34, prop: 'drums', px: -0.42, front: 5, size: 0.62 }, dj: { x: 0.42, back: 34, prop: 'booth', px: 0.42, front: 5, size: 0.62 },
};
const BAND_SIZE = 0.84;
/** Per song, 20 signs a second (tools/concert_song_data.py): bass 0-9; sing 0 = nobody sings, 1-9 = the mouth; hits 0 none, 1 kick, 2 snare, 3 both. */
type Songs = Record<string, { sec: number; bpm: number; bass: string; sing: string; hits: string }>;
/** Back and forth over 0..n-1: a row of pictures that is not a loop plays smoothly this way. */
const sweep = (k: number, n: number): number => { const span = (n - 1) * 2, q = ((Math.floor(k) % span) + span) % span; return q < n ? q : span - q; };
export type ShowHost = { nav: NavGrid; agents(): MochiAgent[]; /** The road the band comes and goes by, from outside the map. */ road: Pt[]; still: boolean; /** 0 = the real time of day, 1 = night. */ night(f: number): void; toast(msg: string): void; phase(step: Step | null): void };

/** Asks for everything the show needs. True when something still has to load. */
/** The pictures of the band in the outfits of concert number `played` (for the show, and for the poster at the stage). True when something still has to load. */
export function queueBand(scene: Phaser.Scene, played: number): boolean {
  let need = false;
  for (const r of ROLES) { const o = outfitOf(r, played), k = bandKey(r, o); if (!scene.textures.exists(k)) { need = true; scene.load.spritesheet(k, DIR + bandFile(r, o), { frameWidth: 128, frameHeight: 128 }); } }
  return need;
}
export function queueShow(scene: Phaser.Scene, played: number): boolean {
  let need = queueBand(scene, played); const img = (k: string, f: string) => { if (scene.textures.exists(k)) return; need = true; scene.load.image(k, DIR + f); };
  for (const p of PROPS) img(propKey(p), `prop_${p}.png`);
  for (const s of SFX) if (!scene.cache.audio.exists(sKey(s))) { need = true; scene.load.audio(sKey(s), playable(`${DIR}sfx_${s}.ogg`)); }
  if (!scene.cache.json.exists(sKey('songs'))) { need = true; scene.load.json(sKey('songs'), `${DIR}songs.json`); }
  return need;
}
function tex(scene: Phaser.Scene, key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): string {
  if (!scene.textures.exists(key)) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); scene.textures.addCanvas(key, c); } return key;
}
/** The lit copy of a stage: its picture without the lowest part, which fades out softly. */
function litTex(scene: Phaser.Scene, biome: string): string {
  const from = scene.textures.get(stageKey(biome)).getSourceImage() as HTMLImageElement | HTMLCanvasElement, w = from.width, h = from.height, gone = Math.round(FRONT.gone / K), fade = Math.round(FRONT.fade / K);
  return tex(scene, sKey(`lit_${biome}`), w, h, g => {
    g.drawImage(from, 0, 0); const q = g.createLinearGradient(0, h - gone - fade, 0, h - gone); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = q; g.fillRect(0, h - gone - fade, w, fade); g.fillStyle = '#000'; g.fillRect(0, h - gone, w, gone);
  });
}
/** The stage's light on its own front, on the first rows and on the ground: even along the stage, soft at every edge. */
const spillTex = (scene: Phaser.Scene) => tex(scene, sKey('spill'), 256, 128, g => {
  const im = g.createImageData(256, 128), soft = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let y = 0; y < 128; y++) for (let x = 0; x < 256; x++) { const u = x / 255, v = y / 127, i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * soft(0, 0.2, u) * soft(1, 0.8, u) * soft(0, 0.34, v) * soft(1, 0.52, v)); }
  g.putImageData(im, 0, 0);
});
const heartTex = (scene: Phaser.Scene) => tex(scene, sKey('heart'), 22, 20, g => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(11, 19); g.bezierCurveTo(-4, 8, 3, -3, 11, 5); g.bezierCurveTo(19, -3, 26, 8, 11, 19); g.fill(); });
/** A beam of light with soft edges: narrow and bright at the lamp, wide and gentle far away (owner: no hard triangles). */
const beamTex = (scene: Phaser.Scene) => tex(scene, sKey('beam'), 128, 256, g => {
  for (let y = 0; y < 256; y++) {
    const f = y / 255, half = 3 + 61 * f, far = 0.22 + 0.78 * Math.pow(1 - f, 1.6), q = g.createLinearGradient(64 - half, 0, 64 + half, 0);
    for (const [at, a] of [[0, 0], [0.2, 0.22], [0.38, 0.62], [0.5, 1], [0.62, 0.62], [0.8, 0.22], [1, 0]]) q.addColorStop(at, `rgba(255,255,255,${(a * far).toFixed(3)})`);
    g.fillStyle = q; g.fillRect(64 - half, y, half * 2, 1);
  }
});
/** The dust in the beam: the same shaft, split into a few thin rays. Laid over the soft beam and flickering, it gives the light a body. */
const rayTex = (scene: Phaser.Scene) => tex(scene, sKey('rays'), 128, 256, g => {
  for (let y = 0; y < 256; y++) {
    const f = y / 255, half = 3 + 61 * f, far = 0.2 + 0.8 * Math.pow(1 - f, 1.3);
    for (let x = -Math.floor(half); x <= half; x++) { const u = x / half, ray = Math.max(0, Math.sin(u * 11 + 1.3) * Math.sin(u * 5.2 + 0.4)); g.fillStyle = `rgba(255,255,255,${(ray * (1 - u * u) * far * 0.9).toFixed(3)})`; g.fillRect(64 + x, y, 1, 1); }
  }
});
/** Cozy, warm light for the beams and the lamps (owner); the lasers and the glow sticks keep their colours. */
const WARM = [0xffa030, 0xff8c28, 0xffb347, 0xff9838, 0xffa840, 0xffbe5a];   // warm amber, soft (owner)
/** Long enough to leave the map wherever the stage stands. */
const BEAM_LEN = 6400, BEAM_HALF = 0.075, LASER_LEN = 6400;
const stickTex = (scene: Phaser.Scene) => tex(scene, sKey('stick'), 8, 26, g => { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(1, 0, 6, 26, 3); g.fill(); });

/** Somebody of the band: walks in with a hop, then plays. */
class Member extends Phaser.GameObjects.Container {
  readonly pic: Phaser.GameObjects.Sprite; private shadow: Phaser.GameObjects.Image; walking = false; /** In the air, on the way up to the stage. */ jumping = false; private t = Math.random() * 9; waving = false; readonly role: Role; readonly outfit: string;
  constructor(scene: Phaser.Scene, role: Role, outfit: string, x: number, y: number, still: boolean) {
    super(scene, x, y); this.role = role; this.outfit = outfit; scene.add.existing(this); const key = bandKey(role, outfit); scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.shadow = oval(scene, 0, -2, 58, 15, 0x3e3242, 0.22); this.pic = scene.add.sprite(0, 0, key, 0).setOrigin(0.5, BAND[role].feet / 128).setScale(BAND_SIZE); this.add([this.shadow, this.pic]);
    if (outfit === 'glitched' && !still) glitchPet(scene, this, this.pic, BAND_SIZE);   // her glitched dress flickers like a Glitched Mochi
  }
  /** Along the points, one after the other. */
  /** Stops where it is: a walk that is under way ends, one that was about to begin does not. */
  halt(): void { this.token++; this.scene.tweens.killTweensOf(this); this.walking = false; this.pic.y = 0; this.pic.angle = 0; this.pic.setFlipX(false); }
  private token = 0;
  async walk(points: Pt[], speed: number): Promise<void> {
    const mine = ++this.token; this.walking = true;
    for (const p of points) { if (!this.active || mine !== this.token) return; const d = Math.hypot(p.x - this.x, p.y - this.y); if (d < 2) continue; if (!this.waving) this.pic.setFlipX(p.x < this.x - 4); await new Promise<void>(res => this.scene.tweens.add({ targets: this, x: p.x, y: p.y, duration: d * 1000 / speed, onComplete: () => res(), onStop: () => res() })); }
    if (mine !== this.token) return; this.walking = false; if (this.active) { this.pic.y = 0; this.pic.angle = 0; this.pic.setFlipX(false); }
  }
  tick(dt: number, onStage: boolean): void {
    this.t += dt; if (!onStage) this.setDepth(this.y);
    if (this.walking) { this.pic.y = -Math.abs(Math.sin(this.t * 8)) * 6; this.pic.angle = Math.sin(this.t * 8) * 3; if (this.waving) this.pic.setFlipX(Math.sin(this.t * 3) > 0); }
  }
}

export class ConcertShow {
  private steps: Step[]; private at = -1; private t = 0; private fired = 0; private band: Member[] = []; private props: Phaser.GameObjects.Image[] = []; private onStage = false;
  private gfx: Phaser.GameObjects.Graphics; private lit: Phaser.GameObjects.Image; private fog: Phaser.GameObjects.Image[] = []; private glow: Phaser.GameObjects.Image[] = []; private beams: Phaser.GameObjects.Image[] = []; private rays: Phaser.GameObjects.Image[] = []; private cores: Phaser.GameObjects.Image[] = []; private pools: Phaser.GameObjects.Image[] = []; private fogLit: Phaser.GameObjects.Image[] = []; private aim: number[] = []; private air: Phaser.GameObjects.Image; private spill: Phaser.GameObjects.Image[] = [];
  private sticks = new Map<MochiAgent, Phaser.GameObjects.Image>(); private song: { time(): number; stop(): void } | null = null; private songNo = -1; private songT = 0; private songs: Songs;
  private light = 0; private night = 0; private wantNight = 0; private taps = 0; private encore = false; private playing: Role | null = null; private clock = 0; private nextHeart = 0; private over = false; private slot = -1; private strokes = 0; private drumAt = 0; private kick = 0; private mouth = 0; private mouthWait = 0; private heard = 0; private rig: typeof RIG[string];
  private fx: Phaser.GameObjects.GameObject[] = []; private scene: Phaser.Scene; private host: ShowHost; private x: number; private y: number; private played: number; private done: () => void;
  /** x, y: where the stage stands on the ground (the middle of its lower edge). */
  constructor(scene: Phaser.Scene, host: ShowHost, biome: string, x: number, y: number, played: number, script: Step[], done: () => void) {
    this.scene = scene; this.host = host; this.x = x; this.y = y; this.played = played; this.done = done; this.steps = [...script]; this.songs = scene.cache.json.get(sKey('songs')) as Songs; this.rig = RIG[biome] ?? RIG.sprout_meadow; heartTex(scene); stickTex(scene);
    this.lit = scene.add.image(x, y, litTex(scene, biome)).setOrigin(0.5, 1).setScale(K).setDepth(LIT - 4).setAlpha(0); scene.textures.get(this.lit.texture.key).setFilter(Phaser.Textures.FilterMode.NEAREST);
    // two layers, each takes a part of the night away again
    for (let i = 0; i < 2; i++) this.spill.push(scene.add.image(x, y + SPILL.down, spillTex(scene)).setDisplaySize(this.lit.displayWidth + SPILL.wide, SPILL.tall).setTint(SPILL.color).setBlendMode(brighten(scene)).setDepth(LIT - 5).setAlpha(0));
    this.gfx = scene.add.graphics().setDepth(LIT + 3).setBlendMode(Phaser.BlendModes.ADD);
    for (let i = 0; i < 20; i++) { this.fog.push(scene.add.image(x, y, 'mh_soft_glow').setDepth(LIT + (i % 2 ? 2 : -1)).setAlpha(0).setData('s', Math.random() * 9)); this.fogLit.push(scene.add.image(x, y, 'mh_soft_glow').setDepth(LIT + (i % 2 ? 2.5 : -0.5)).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0)); }
    // the air itself glows around a lit stage
    this.air = scene.add.image(x, y - this.rig.top * K * 0.5, 'mh_soft_glow').setDisplaySize(1500, 1050).setTint(WARM[0]).setDepth(LIT - 5).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
    for (let i = 0; i < 6; i++) {
      const shaft = (key: string) => scene.add.image(x, y, key).setOrigin(0.5, 0).setDepth(LIT + 3).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
      this.beams.push(shaft(beamTex(scene))); this.rays.push(shaft(rayTex(scene))); this.cores.push(shaft(beamTex(scene)));
      this.pools.push(scene.add.image(x, y, 'mh_soft_glow').setDepth(LIT + 0.5).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0));
    }
    for (let i = 0; i < 6; i++) this.glow.push(scene.add.image(x, y, 'mh_soft_glow').setDepth(LIT + 4).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0));
    this.next();
  }
  get step(): Step | null { return this.steps[this.at] ?? null; }
  get running(): boolean { return !this.over; }
  /** From the news of the show until the band goes: the clock is a rainbow, the crowd is here, taps are hearts. */
  get crowd(): boolean { return !this.over && this.step !== null && this.step.kind !== 'leave'; }
  /** Where the camera should look. */
  get centre(): Pt { return { x: this.x, y: this.y - 150 }; }
  /** DEV: on to the next part. */
  skip(): void { if (!this.over) this.next(); }

  // ---------------------------------------------------------------- the order of the evening
  private next(): void {
    this.song?.stop(); this.song = null; this.playing = null;
    const was = this.step; if (was?.kind === 'applause' && was.last && this.encore) { this.steps.splice(this.at + 1, 0, ...encoreSteps()); this.encore = false; this.host.toast(tr('Encore! One more song!')); }
    this.at++; this.t = 0; this.fired = 0; const s = this.step; this.host.phase(s);
    if (!s) { this.finish(); return; }
    if (s.kind === 'announce') { music.show(0.3); this.wantNight = 1; this.callCrowd(); }
    else if (s.kind === 'arrive') this.arrive();
    else if (s.kind === 'greet') this.greet();
    else if (s.kind === 'setup') { music.show(0); this.setUp(); }
    else if (s.kind === 'song') { this.comeClose(); this.startSong(s); }
    else if (s.kind === 'wave') { for (const m of this.band) m.waving = true; }
    else if (s.kind === 'leave') this.leave();
  }
  private startSong(s: Extract<Step, { kind: 'song' }>): void {
    this.songNo++; this.songT = 0; this.slot = -1; this.mouth = 0; this.heard = 0; this.host.toast(`♪ ${s.name}`); const no = this.at;
    this.song = music.song(s.song, () => { if (this.at === no && !this.over) this.next(); });
    // her own order of moves for this song of this concert; twirls and jumps go mostly where the voice rests
    const env = this.songs[s.song], bpm = env?.bpm ?? 100, pace = 60 / bpm < 0.55 ? 0.5 : 1, sing = env?.sing ?? '';
    this.acts = roamPlan(this.played * 97 + this.songNo * 13 + 1, Math.ceil((env?.sec ?? 240) * bpm / 60 * pace) + 8, b => (sing[Math.floor(b / pace * 60 / bpm * 20)] ?? '0') !== '0'); this.act = 0;
  }
  private floor(role: Role): Pt { const p = SPOT[role], r = this.rig; return { x: this.x + p.x * r.wide * K, y: this.y - (r.floor + p.back) * K }; }
  private deep(y: number): number { return LIT - 2 + 0.3 + (y - this.y) / 1000; }
  private arrive(): void {
    const road = this.host.road, start = road[0], door = this.host.nav.nearestOpen({ x: this.x, y: this.y + 70 }), path = [...this.host.nav.find(this.host.nav.nearestOpen(road[Math.min(2, road.length - 1)]), door)];
    const way = [...road.slice(0, 3), ...path], far = way.reduce((a, p, i) => i ? a + Math.hypot(p.x - way[i - 1].x, p.y - way[i - 1].y) : 0, 0), speed = Math.max(120, far / (CONCERT_PLAN.arrive - 9));
    ROLES.forEach((role, i) => {
      const m = new Member(this.scene, role, outfitOf(role, this.played), start.x, start.y, this.host.still); this.band.push(m); m.setVisible(false);
      this.scene.time.delayedCall(i * 1100, async () => { if (!m.active || this.step?.kind !== 'arrive') return; m.setVisible(true); await m.walk([...way.slice(1, -1).map(p => ({ x: p.x + (i % 2 ? 14 : -14), y: p.y })), this.line(role)], speed); });
    });
  }
  /** In a row in front of the stage, in the order they will stand on it (owner, 2026-12-21: "line up in front of the stage, 2 seconds wave at everyone, then jump on stage"). */
  private line(role: Role): Pt { return { x: this.x + SPOT[role].x * this.rig.wide * K * 1.2, y: this.y + 64 }; }
  /** Everybody in the row turns to the crowd and waves; the crowd cheers. */
  private greet(): void {
    sfx(this.scene, sKey('cheer'), 0.45);
    for (const m of this.band) { const p = this.line(m.role); m.halt(); m.setVisible(true).setDepth(LIT + 1); if (Math.hypot(m.x - p.x, m.y - p.y) > 4) this.scene.tweens.add({ targets: m, x: p.x, y: p.y, duration: 250 }); }
  }
  /** One after the other they jump up on the stage, and the instruments are carried out (they pop up with a sparkle). */
  private setUp(): void {
    this.onStage = true;
    this.band.forEach((m, i) => {
      const p = this.floor(m.role), wait = this.host.still ? 0 : i * 120; m.halt(); m.setVisible(true).setDepth(this.deep(p.y)); m.jumping = true;
      this.scene.tweens.add({ targets: m, x: p.x, y: p.y, delay: wait, duration: 520, ease: 'Sine.InOut', onComplete: () => { m.jumping = false; } });
      if (!this.host.still) this.scene.tweens.add({ targets: m.pic, y: -92, delay: wait, duration: 260, ease: 'Quad.Out', yoyo: true, onStart: () => sfx(this.scene, 'mh_sfx_ui_tap', 0.3, 'sound', 300 + i * 120) });
    });
    ROLES.forEach((role, i) => {
      const sp = SPOT[role]; if (!sp.prop) return; const at = this.floor(role), px = this.x + sp.px * this.rig.wide * K, py = at.y + sp.front;
      this.scene.textures.get(propKey(sp.prop)).setFilter(Phaser.Textures.FilterMode.NEAREST);
      const im = this.scene.add.image(px, py, propKey(sp.prop)).setOrigin(0.5, 1).setScale(0).setDepth(this.deep(py)); this.props.push(im);
      this.scene.tweens.add({ targets: im, scale: sp.size, delay: 1300 + i * 380, duration: 360, ease: 'Back.Out', onStart: () => sfx(this.scene, 'mh_sfx_ui_tap', 0.4) });
    });
  }
  private leave(): void {
    this.onStage = false; this.wantNight = 0; music.show(1); this.release();
    for (const im of this.props) this.scene.tweens.add({ targets: im, scale: 0, duration: 300, ease: 'Back.In' });
    const road = this.host.road, door = this.host.nav.nearestOpen({ x: this.x, y: this.y + 70 }), path = this.host.nav.find(door, this.host.nav.nearestOpen(road[Math.min(2, road.length - 1)])), way = [door, ...path, ...road.slice(0, 3).reverse()];
    const far = way.reduce((a, p, i) => i ? a + Math.hypot(p.x - way[i - 1].x, p.y - way[i - 1].y) : 0, 0), speed = Math.max(70, far / (CONCERT_PLAN.leave - 8));   // slowly, waving
    let left = this.band.length;
    this.band.forEach((m, i) => this.scene.time.delayedCall(i * 1300, async () => { if (!m.active || this.over) return; m.waving = true; await m.walk(way, speed); m.setVisible(false); if (--left === 0 && this.step?.kind === 'leave') this.next(); }));
  }
  private finish(): void {
    if (this.over) return; this.over = true; this.song?.stop(); music.show(1); this.release(); this.host.night(0); this.host.phase(null);
    for (const o of [...this.band, ...this.props, ...this.fog, ...this.glow, ...this.beams, ...this.rays, ...this.cores, ...this.pools, ...this.fogLit, ...this.fx, ...this.spill, this.gfx, this.lit, this.air]) o.destroy(); this.done();
  }
  /** The world closes, or the player leaves: everything stops at once. */
  destroy(): void { if (this.over) return; this.over = true; this.order(true); this.song?.stop(); music.show(1); this.host.phase(null); this.done(); }

  // ---------------------------------------------------------------- the crowd
  /** Everybody on the map comes to watch (owner). Rows of 7, 9, 11... below the name of the stage, which stays readable. */
  /** The crowd stands in front of the stage only, in rows that grow wider the further back they are (owner's drawing, 2026-12-21: the
   * ground beside the stage and its speakers stays empty). While the band arrives the crowd waits a little further back, so the band can
   * line up in front; when the first song starts it pushes right up to the stage. Every row fills from the middle outwards. */
  private place(n: number): Pt {
    const back = this.close ? 0 : 90;
    for (let k = 0; ; k++) {
      const d = CROWD.first + k * CROWD.row, half = Math.min(CROWD.max, this.rig.wide * K + CROWD.side + CROWD.spread * (d - CROWD.first)), shift = k % 2 ? CROWD.slot / 2 : 0;
      const xs: number[] = []; for (let x = shift; x <= half; x += CROWD.slot) xs.push(...(x ? [x, -x] : [0]));
      if (n >= xs.length) { n -= xs.length; continue; }
      return { x: this.x + xs[n], y: this.y + d + back };
    }
  }
  private seat(a: MochiAgent): void {
    let n = this.seatOf.get(a); if (n === undefined) { n = this.seats++; this.seatOf.set(a, n); }
    const p = this.place(n); a.call(this.host.nav.nearestOpen({ x: p.x + (a.info.seed % 13) - 6, y: p.y + (a.info.seed % 9) }));
  }
  private seats = 0; private seatOf = new Map<MochiAgent, number>(); private close = false;
  private callCrowd(): void { for (const a of this.host.agents()) this.seat(a); }
  private comeClose(): void { if (this.close) return; this.close = true; this.callCrowd(); }
  /** A Mochi that hatches or comes home while the concert is on joins the crowd too. */
  join(a: MochiAgent): void { if (this.crowd && this.at >= 0) this.seat(a); }
  /** During the show a lit copy of the stage lies above the night, and with it above every Mochi. It ends above the heads of the crowd
   * (FRONT), so the front of the crowd is drawn over the stage and never under it (owner, 2026-12-21: "I need the Mochi to be drawn over
   * it and not under it"), and everybody keeps the usual order among themselves. `off`: the show is over. */
  private order(off = false): void {
    const lo = LIT - 3.8, half = this.lit.displayWidth / 2 + 70;
    // the band too, on its way in and out: as long as a member walks where the stage's picture is, it is drawn over the stage
    // (owner: "make sure band is drawn over the concert stage and not under it when they leave")
    if (!off && !this.onStage) for (const m of this.band) { const d = m.y - this.y; if (!m.jumping && d < CROWD.over + 90 && d > -this.lit.displayHeight && Math.abs(m.x - this.x) < half + 60) m.setDepth(lo + 0.3 + d / 1000); }
  }
  private release(): void { this.order(true); for (const a of this.host.agents()) a.call(null); for (const s of this.sticks.values()) s.destroy(); this.sticks.clear(); }
  /** A tap on a Mochi during the show: hearts. Often enough during the last applause, and the band comes back for one more song. */
  tap(a: MochiAgent): void {
    for (let i = 0; i < 5; i++) this.heart(a.x + (i - 2) * 9, a.y - 78 - (i % 2) * 8, i * 60);
    const s = this.step; if (s?.kind === 'applause' && s.last && !this.encore && ++this.taps >= CONCERT_PLAN.encoreTaps) { this.encore = true; sfx(this.scene, sKey('cheer'), 0.6); }
  }
  private heart(x: number, y: number, delay = 0, note = false): void {
    const o = note ? this.scene.add.text(x, y, '♪', { fontSize: '26px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5) : this.scene.add.image(x, y, sKey('heart')).setScale(1.3).setTint([0xff6fa8, 0xff8fc4, 0xff5f8f][Math.floor(Math.random() * 3)]);
    o.setDepth(LIT + 5).setAlpha(0); this.fx.push(o);
    this.scene.tweens.add({ targets: o, y: y - 46, alpha: { from: 1, to: 0 }, scale: { from: 0.8, to: 1.7 }, delay, duration: 1100, ease: 'Sine.Out', onComplete: () => { this.fx = this.fx.filter(q => q !== o); o.destroy(); } });
  }

  // ---------------------------------------------------------------- every frame
  update(delta: number): void {
    if (this.over) return; const dt = Math.min(delta, 100) / 1000, s = this.step!; this.t += dt; this.clock += dt;
    this.night += Math.sign(this.wantNight - this.night) * Math.min(Math.abs(this.wantNight - this.night), dt / 14); this.host.night(this.night);
    if ('cues' in s) while (this.fired < s.cues.length && s.cues[this.fired].at <= this.t) this.cue(s.cues[this.fired++]);
    const song = s.kind === 'song'; if (song) { this.songT += dt; const heard = this.song?.time() ?? 0; if (heard !== this.heard) { this.heard = heard; if (Math.abs(heard - this.songT) > 0.2) this.songT = heard; } }
    // a song ends when its file does; the clock is only the net below it (no sound allowed yet, or the file is missing)
    const limit = song ? (s.sec || this.songs[s.song]?.sec || 200) + 4 : s.kind === 'arrive' ? (this.band.length && this.band.every(m => !m.walking) && this.t > ROLES.length * 1.1 + 1 ? 0 : s.sec) : s.sec;
    if (this.t >= limit) { this.next(); return; }
    const env = song ? this.songs[s.song] : undefined, i = Math.floor(this.songT * 20), level = (str?: string) => str ? Number(str[Math.min(str.length - 1, i)] ?? 0) / 9 : 0, bass = level(env?.bass);
    // a drum is hit: the drummer strikes. One stroke per sign of the song, however many frames it lasts
    if (song && i !== this.slot) { this.slot = i; const hit = Number(env?.hits?.[i] ?? 0); if (hit) { this.strokes++; this.kick = hit & 1 ? 1 : 0.6; } }
    this.kick = Math.max(0, this.kick - dt * 6); this.drumAt += (this.strokes * 2 - this.drumAt) * Math.min(1, dt * 28);
    // the voice: 0 = nobody sings, the mouth rests; otherwise closed, half open or wide open, and not faster than a mouth can move
    const sung = song ? Number(env?.sing?.[Math.min((env?.sing?.length ?? 1) - 1, i)] ?? 0) : 0, want = sung >= 7 ? 2 : sung >= 4 ? 1 : 0;
    this.mouthWait -= dt; if (want !== this.mouth && this.mouthWait <= 0) { this.mouth += Math.sign(want - this.mouth); this.mouthWait = 0.05; }   // Japanese lyrics: quick, even syllables
    this.light += ((song ? 1 : s.kind === 'pause' || s.kind === 'applause' || s.kind === 'wave' ? 0.35 : s.kind === 'check' || s.kind === 'greet' || s.kind === 'setup' ? 0.2 : 0) - this.light) * Math.min(1, dt * 2.2);
    this.lit.setAlpha(Math.min(0.92, this.light * 0.75 + (this.onStage ? 0.25 : 0)) * Math.min(1, this.night * 1.6 + 0.25));
    for (const p of this.spill) p.setAlpha(this.lit.alpha / 0.92 * SPILL.power);
    const beat = this.songT * (env?.bpm ?? 100) / 60;
    this.drawLights(song, bass, beat); this.moveFog(dt, song); this.moveBand(dt, s, beat, bass); this.moveCrowd(dt, s, beat, bass);
  }
  private cue(c: Cue): void { sfx(this.scene, sKey(c.sfx), c.sfx === 'cheer' ? 0.5 : 0.75, 'sound', c.detune ?? 0); this.playing = c.who ?? null; this.scene.time.delayedCall(2600, () => { if (this.playing === c.who) this.playing = null; }); }
  private lamp(i: number, n: number): Pt { const r = this.rig, f = n > 1 ? i / (n - 1) * 2 - 1 : 0; return { x: this.x + f * r.half * K, y: this.y - (r.top - r.sag * f * f) * K }; }
  private drawLights(song: boolean, bass: number, beat: number): void {
    const g = this.gfx.clear(), L = this.light, still = this.host.still, n = this.glow.length, T = this.clock;
    const warm = (i: number) => WARM[(i + Math.floor(beat / 4)) % WARM.length], wide = 2 * BEAM_LEN * Math.tan(BEAM_HALF);
    this.glow.forEach((im, i) => { const p = this.lamp(i, n); im.setPosition(p.x, p.y).setTint(warm(i)).setAlpha(L * (0.55 + 0.4 * bass)).setDisplaySize(70 + 40 * bass, 70 + 40 * bass); });
    // moving heads: shafts of warm light with soft edges that sweep over the crowd and on, out past the edge of the map.
    // Each has a wide soft body, thin rays of dust that flicker inside it, a bright core, and a pool of light where it meets the ground.
    this.air.setAlpha(L * (0.14 + 0.1 * bass)).setTint(warm(0));
    const plain = isLight(); for (const im of [...this.rays, ...this.cores]) if (im.visible === plain) im.setVisible(!plain);   // a weak device: the wide shafts and their pools, without the dust and the cores inside
    this.beams.forEach((im, i) => {
      const p = this.lamp(i, n), a = (i - (n - 1) / 2) * 0.3 + (still ? 0 : Math.sin(T * (0.42 + i * 0.06) + i * 1.3) * 0.62), c = warm(i), power = Math.min(1, L * (0.5 + 0.35 * bass)); this.aim[i] = a;
      im.setPosition(p.x, p.y).setRotation(-a).setDisplaySize(wide, BEAM_LEN).setTint(c).setAlpha(power * 0.4);
      this.rays[i].setPosition(p.x, p.y).setRotation(-a).setDisplaySize(wide * 1.05, BEAM_LEN).setTint(c).setAlpha(power * (still ? 0.3 : 0.24 + 0.2 * Math.sin(T * 5.3 + i * 2.1) * Math.sin(T * 1.7 + i)));
      this.cores[i].setPosition(p.x, p.y).setRotation(-a).setDisplaySize(wide * 0.16, BEAM_LEN * 0.45).setTint(0xffc878).setAlpha(power * 0.22);
      const far = (this.y + 190 + (i % 3) * 46 - p.y) / Math.cos(a); this.pools[i].setPosition(p.x + Math.sin(a) * far, p.y + Math.cos(a) * far).setDisplaySize(far * 0.3 + 120, far * 0.11 + 46).setTint(c).setAlpha(power * 0.4);
    });
    if (L < 0.05 || !song) return;
    // lasers: fans of thin lines from the tops of the two speaker towers: eight beats into the night sky, eight dark, eight out over the town, eight dark
    const part = still ? 0 : Math.floor(beat / 8) % 4; if (part % 2) return;
    for (const side of [-1, 1]) {
      const o = { x: this.x + side * this.rig.tx * K, y: this.y - this.rig.ty * K }, c = side < 0 ? 0x5dff8a : 0xff4fd8, sway = still ? 0 : Math.sin(T * 1.3 + side) * 0.22, ends: Pt[] = [];
      for (let j = 0; j < 7; j++) {
        const open = (j - 3) * 0.11 * (still ? 1 : 0.6 + 0.4 * Math.sin(T * 0.9 + side * 2)), a = part === 0 ? -Math.PI / 2 - side * 0.5 + open + sway : Math.PI / 2 + side * 1.02 + open * 0.8 + sway * 0.6;
        ends.push({ x: o.x + Math.cos(a) * LASER_LEN, y: o.y + Math.sin(a) * LASER_LEN });
      }
      // the haze between the lines glows as a thin sheet; every line has a halo around a bright core, and glitters where it crosses the fog
      for (let j = 1; j < ends.length; j++) g.fillStyle(c, (0.035 + 0.025 * Math.sin(T * 3 + j)) * L).fillTriangle(o.x, o.y, ends[j - 1].x, ends[j - 1].y, ends[j].x, ends[j].y);
      for (const [w, al] of plain ? [[1.8, 0.85]] as const : [[11, 0.05], [5, 0.14], [1.6, 0.85]] as const) { g.lineStyle(w, c, al * L); for (const e of ends) g.lineBetween(o.x, o.y, e.x, e.y); }
      if (!plain) ends.forEach((e, j) => { for (let k = 1; k <= 3; k++) { const f = (0.045 * k + ((T * 0.11 + j * 0.37 + k * 0.21) % 0.045)), tw = still ? 0.5 : 0.5 + 0.5 * Math.sin(T * 9 + j * 3 + k * 5); g.fillStyle(0xffffff, 0.5 * tw * L).fillCircle(o.x + (e.x - o.x) * f, o.y + (e.y - o.y) * f, 2.2); } });
      for (const [r, al] of [[26, 0.08], [14, 0.2], [6, 0.9]] as const) g.fillStyle(c, al * L).fillCircle(o.x, o.y, r);
    }
  }
  private moveFog(dt: number, song: boolean): void {
    const want = this.onStage ? (song ? 0.5 : 0.26) : 0, pal = PALETTES[Math.max(0, this.songNo) % PALETTES.length], r = this.rig, T = this.clock;
    const plain = isLight();
    this.fog.forEach((f, i) => {
      if (plain !== (f.getData('plain') ?? false)) { f.setData('plain', plain); f.setVisible(!plain || i < 8); this.fogLit[i].setVisible(!plain); } if (!f.visible) return;
      const s = f.getData('s') as number, drift = this.host.still ? 0 : T * 0.05, u = ((i / this.fog.length + drift * (i % 2 ? 1 : -1) + s) % 1 + 1) % 1, low = i % 2 === 1;
      f.setPosition(this.x + (u * 2 - 1) * (r.wide + 110) * K, this.y - (low ? -14 + 16 * Math.sin(T * 0.4 + s) : r.floor * K * 0.7 + 22 * Math.sin(T * 0.3 + s))).setDisplaySize(low ? 330 : 250, low ? 150 : 120)
        .setTint(Phaser.Display.Color.Interpolate.ColorWithColor(Phaser.Display.Color.ValueToColor(0xffffff), Phaser.Display.Color.ValueToColor(pal[i % pal.length]), 100, 35 * this.light).color)
        .setAlpha(f.alpha + (want * (0.6 + 0.4 * Math.sin(T * 0.7 + s * 3)) * Math.sin(u * Math.PI) - f.alpha) * Math.min(1, dt * 1.5));
      // a beam that passes through this cloud lights it from inside
      let best = 0, by = 0; for (let b = 0; b < this.aim.length; b++) { const p = this.lamp(b, this.aim.length), d = Math.atan2(f.x - p.x, f.y - p.y) - this.aim[b], hit = f.y > p.y ? Math.exp(-d * d / 0.02) : 0; if (hit > best) { best = hit; by = b; } }
      this.fogLit[i].setPosition(f.x, f.y).setDisplaySize(f.displayWidth * 0.9, f.displayHeight * 0.9).setTint(WARM[by % WARM.length]).setAlpha(Math.min(0.85, f.alpha * best * 1.6 * this.light));
    });
  }
  /** Where Snow Baby is, which picture of which move she shows and how high she is off the floor, `at` beats into the song. */
  private acts: Act[] = []; private act = 0;
  private roam(at: number): { x: number; y: number; move: number; body: number; lift: number; lean: number } {
    const home = this.floor('singer'), last = SINGER.bodies - 1;
    const spot = (i: number): Pt => ({ x: home.x + SPOTS[i].x * this.rig.wide * K * 0.5, y: home.y + SPOTS[i].front * 16 * K });
    if (this.act >= this.acts.length || at < this.acts[this.act].from) this.act = 0;
    while (this.act < this.acts.length - 1 && at >= this.acts[this.act].from + this.acts[this.act].len) this.act++;
    const a = this.acts[this.act] ?? { from: 0, len: 4, move: 'arm' as const, at: 0, to: 0 }, u = Math.max(0, at - a.from), f = Math.min(1, u / a.len), to = spot(a.to), from = spot(a.at);
    const p = a.move === 'walk' ? Phaser.Math.Easing.Sine.InOut(f) : 1, once = Math.min(last, Math.floor(f * SINGER.bodies));
    const body = a.move === 'arm' ? Math.round((1 - Math.cos(u * Math.PI * 2)) / 2 * last) : a.move === 'twirl' || a.move === 'jump' ? once : Math.floor((u / 2 % 1) * SINGER.bodies) % SINGER.bodies;
    // a jump really leaves the floor, steps and dance beats give a small bob, and she leans a little into her walk
    const lift = a.move === 'jump' ? Math.sin(f * Math.PI) * 13 : a.move === 'walk' ? Math.abs(Math.sin(u * Math.PI * 2)) * 2.5 : a.move === 'dance' ? Math.abs(Math.sin(u * Math.PI)) * 2 : 0;
    return { x: from.x + (to.x - from.x) * p, y: from.y + (to.y - from.y) * p, move: SINGER.moves.indexOf(a.move), body, lift, lean: a.move === 'walk' ? Math.sign(to.x - from.x) * Math.sin(f * Math.PI) * 3 : 0 };
  }
  private moveBand(dt: number, s: Step, beat: number, bass: number): void {
    const song = s.kind === 'song', still = this.host.still, env = song ? this.songs[s.song] : undefined, pace = 60 / (env?.bpm ?? 100) < 0.55 ? 0.5 : 1;   // a fast song: one move every two beats
    for (const m of this.band) {
      const hello = s.kind === 'greet' && !m.walking, no = ROLES.indexOf(m.role), singer = m.role === 'singer', n = singer ? SINGER.bodies : BAND_FRAMES - 1, first = singer ? 0 : 1;
      m.tick(dt, this.onStage || hello); if (m.jumping) continue;
      if (hello) {   // waving at everyone: swaying, a little hop, the paws busy
        m.pic.setFrame(first + sweep(this.clock * 9 + no * 3, n)); m.pic.setFlipX(false);
        if (!still) { m.pic.angle = Math.sin(this.clock * 9 + no) * 8; m.pic.y = -Math.abs(Math.sin(this.clock * 7 + no * 0.8)) * 7; }
        continue;
      }
      if (!this.onStage || m.walking) { if (!m.walking && !this.onStage) m.pic.setFrame(0); continue; }
      m.pic.angle = 0; m.pic.setFlipX(s.kind === 'wave' && Math.sin(this.clock * 4 + no) > 0);
      const busy = song || this.playing === m.role || s.kind === 'wave';
      if (singer && !(song && !still)) { const home = this.floor('singer'), k = Math.min(1, dt * 4); m.x += (home.x - m.x) * k; m.y += (home.y - m.y) * k; m.setDepth(this.deep(m.y)); }   // back to her spot after a song
      if (!busy) { m.pic.setFrame(0); m.pic.y = 0; continue; }
      if (singer) {
        // During a song she walks the stage and dances (ROAM); her mouth moves only while somebody sings, and her eyes stay open
        m.pic.y = 0;
        m.pic.angle = 0;
        if (song && !still) { const r = this.roam(beat * pace); m.setPosition(r.x, r.y).setDepth(this.deep(r.y)); m.pic.setFrame((r.move * SINGER.mouths + this.mouth) * SINGER.bodies + r.body); m.pic.y = -r.lift; m.pic.angle = r.lean; }
        else m.pic.setFrame((song ? this.mouth : 0) * SINGER.bodies + (still ? 0 : Math.round((1 - Math.cos(this.clock * 4)) / 2 * (SINGER.bodies - 1))));
      } else if (song && m.role !== 'drums' && m.pic.texture.frameTotal > ROUND.first + ROUND.count) {
          // the keys go round every two beats; the guitar is strummed once a beat and rests until the next one (owner: "he can strum less frequent and follow rythm of song")
        const v = ((beat * pace) % 1 + 1) % 1, part = m.role === 'guitar' ? (v < 0.55 ? v / 0.55 : 0) : ((beat * pace / 2) % 1 + 1) % 1;
        const i = still ? 0 : Math.floor(part * (ROUND.count + 1)) % (ROUND.count + 1), wink = m.role === 'guitar' && m.pic.texture.frameTotal > WINK.first + ROUND.count + 1 && winking(this.songT, this.songNo);
        m.pic.setFrame(wink ? WINK.first + i : i ? ROUND.first + i - 1 : 0);
        m.pic.y = still ? 0 : -Math.abs(Math.sin(beat * pace * Math.PI)) * (1 + 2 * bass);
      } else if (m.role === 'drums' && song) {
        // the sticks come down when a drum sounds: every hit moves the drummer two pictures on, and the kick drum gives a small dip
        m.pic.setFrame(1 + sweep(Math.round(this.drumAt), n)); m.pic.y = still ? 0 : this.kick * 3;
      } else {
        m.pic.setFrame(1 + sweep(song ? beat * pace * 2 * (n - 1) + no * 3 : this.clock * 8 + no * 3, n));
        m.pic.y = still ? 0 : -Math.abs(Math.sin(song ? beat * pace * Math.PI : this.clock * 6)) * (2 + 3 * bass);
      }
    }
  }
  private moveCrowd(dt: number, s: Step, beat: number, bass: number): void {
    this.order();
    const song = s.kind === 'song', clap = s.kind === 'applause' || s.kind === 'wave', pal = PALETTES[Math.max(0, this.songNo) % PALETTES.length], here = this.host.agents().filter(a => a.atShow), T = this.clock;
    for (const a of here) {
      const off = (a.info.seed % 17) * 0.37, v = a.view.sprite;
      if (this.host.still) { v.y = 0; v.angle = 0; }
      else if (song) { v.y = -Math.abs(Math.sin(beat * Math.PI + off)) * (5 + 8 * bass); v.angle = Math.sin(beat * Math.PI * 0.5 + off) * 6; }   // dancing
      else if (clap) { v.y = -Math.abs(Math.sin(T * 9 + off)) * 7; v.angle = 0; }   // cheering
      else { v.y = 0; v.angle = Math.sin(T * 1.5 + off) * 2; }
      let st = this.sticks.get(a); if (!st && (song || clap)) { st = this.scene.add.image(0, 0, sKey('stick')).setOrigin(0.5, 1).setBlendMode(Phaser.BlendModes.ADD).setDepth(LIT + 1).setTint(pal[a.info.seed % pal.length]); this.sticks.set(a, st); }
      st?.setVisible(song || clap).setPosition(a.x + (a.info.seed % 2 ? 24 : -24), a.y - 62 + v.y).setRotation(this.host.still ? 0.2 : Math.sin((song ? beat * Math.PI : T * 6) + off) * 0.6).setTint(pal[(a.info.seed + Math.floor(beat / 8)) % pal.length]);
    }
    // hearts above their heads; some sing along
    this.nextHeart -= dt; if ((song || clap) && here.length && this.nextHeart <= 0) { this.nextHeart = Math.max(0.05, 2.4 / here.length); const a = here[Math.floor(Math.random() * here.length)]; this.heart(a.x, a.y - 82, 0, song && Math.random() < 0.3); }
  }
}
