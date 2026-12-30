import { FAMILIES, type Family } from '../data/families.ts';
import { FRACTAL_SPECIES } from '../data/fractal.ts';
import { CELL, FRAMES, PAD } from './fractalPaint.ts';
import Phaser from 'phaser';
import { oval } from './ovals.ts';
import { LAND_SPECIES, SPECIAL_SPECIES, SPECIES, STAR_SPECIES, WINTER_SPECIES, type FrontArt } from '../data/species.ts';
import { PaintedFile, type Painted } from './paintedPets.ts';

// Hybrid art rule: the WORLD is painted (illustrated backdrops, scenery, props,
// key art) and the MOCHI are pixel art (PixelLab 128px masters, feet anchor
// (64,114)). Pixel textures use nearest-neighbour filtering so they stay crisp
// on the smooth painted world. Motion beyond authored sheets is procedural
// (bob, waddle, squash), per the approved "front + idle, engine motion" plan.

export type Dir = 'south' | 'north' | 'east' | 'west';
const DIRS: Dir[] = ['south', 'north', 'east', 'west'];
const ROOT = 'assets/mochi_hollow/pets/';

export type Sheet = 'idle' | 'walk' | 'work' | 'nap' | 'bath';
export type PixelPetDef = { id: string; folder: string; sheets?: Partial<Record<Dir, Sheet[]>>; napFrames?: number[]; /** Front view + idle only: turning is a mirror, other motion is engine-driven. */ front?: FrontArt; /** A special version painted here from another Mochi's drawing. */ painted?: Painted; /** A further sheet of 128 px cells, loaded with the rest: `<name>_<file>` in the Mochi's folder, texture moreKey(id, name). ReaderGecko's reading. */ more?: { name: string; file: string }[] };

export const PIXEL_PETS: Record<string, PixelPetDef> = {
  // nap frames: only the eyes-closed frames of each drawn clip
  sproutbun: { id: 'sproutbun', folder: 'pet_00_sproutbun', sheets: { south: ['idle', 'walk', 'work', 'nap', 'bath'], east: ['walk'] }, napFrames: [2, 3, 4, 5, 6, 7] },
  bubblefin: { id: 'bubblefin', folder: 'pet_02_bubblefin', sheets: { south: ['work', 'nap', 'bath'] }, napFrames: [3, 4, 5, 6, 7] },
  honeybop: { id: 'honeybop', folder: 'pet_04_honeybop', sheets: { south: ['work', 'nap', 'bath'] }, napFrames: [0, 5, 6, 7] },
};
for (const [biome, list] of [...Object.entries(SPECIES), ...Object.entries(WINTER_SPECIES), ...Object.entries(LAND_SPECIES).map(([l, x]) => [`lands/${l}`, x] as const), ['lands/star', STAR_SPECIES] as const, ['special', SPECIAL_SPECIES] as const]) for (const s of list)
  if (s.front) PIXEL_PETS[s.id] = { id: s.id, folder: `${biome}/${s.id}`, sheets: { south: ['idle'] }, front: s.front,
    ...(s.paint ? { painted: { url: `${ROOT}${biome}/${s.base}/idle_4x2_128px.png`, still: `px_${s.id}_south`, sheet: `px_${s.id}_south_idle`, look: s.paint.look, tier: s.tier, seed: s.paint.seed, blink: s.paint.blink } } : {}) };

// the Mochi of Fractal Meadow: a drawn Mochi's shape, painted in lines of light
FRACTAL_SPECIES.forEach(x => { PIXEL_PETS[x.id] = { id: x.id, folder: `${x.town}/${x.body}`, sheets: { south: ['idle'] }, front: { feet: x.feet, height: x.height, scale: 1, blink: 0, frames: Array.from({ length: FRAMES }, (_, k) => k), left: x.left, cells: 16 },
  painted: { url: `${ROOT}${x.town}/${x.body}/idle_4x2_128px.png`, still: `px_${x.id}_south`, sheet: `px_${x.id}_south_idle`, look: [], tier: x.tier, seed: (x.winter ? 9000 : x.tier * 1000) + Number(x.id.replace(/\D/g, '')) % 1000 + 1, blink: 0, fractal: x.tier, winter: x.winter } }; });

PIXEL_PETS.readergecko.more = [{ name: 'read', file: '8x5_128px' }];   // sitting down, the eyes on the page, a blink, the page turn (game/reading.ts)
/** The texture of one of a Mochi's further sheets. */
export const moreKey = (id: string, name: string) => `px_${id}_${name}`;

/** Feet line as a 0..1 origin, and a still-image scale that fits the given height. */
export const petOriginY = (id: string) => PIXEL_PETS[id]?.painted?.fractal !== undefined ? (PIXEL_PETS[id].front!.feet + PAD.y) / CELL : (PIXEL_PETS[id]?.front?.feet ?? 114) / 128;
export const petFitScale = (id: string, maxH: number, max: number) => Math.min(max, maxH / (PIXEL_PETS[id]?.front?.height ?? 94));
/** A name that is no Mochi's must never stop the game (a card that shows an egg did, 2026-12-22): it is passed over, and said aloud while developing. */
const isPet = (id: string): boolean => { if (id in PIXEL_PETS) return true; if (import.meta.env.DEV) console.warn(`[art] no Mochi is called "${id}"`); return false; };

/** Free the art of drawn species that this world does not show (call before it loads). */
export function dropOtherPets(scene: Phaser.Scene, keep: readonly string[]): void {
  freePets(scene, Object.values(PIXEL_PETS).filter(d => d.front && !keep.includes(d.id)).map(d => d.id));
}
/** Takes these Mochi's pictures out of the memory. Nothing may be drawn with them any more. */
export function freePets(scene: Phaser.Scene, ids: readonly string[]): void {
  for (const d of ids.map(id => PIXEL_PETS[id])) {
    scene.anims.remove(sheetKey(d.id, 'south', 'idle')); scene.anims.remove(napKey(d.id));
    for (const k of [rotKey(d.id, 'south'), sheetKey(d.id, 'south', 'idle'), ...(d.more ?? []).map(m => moreKey(d.id, m.name))]) if (scene.textures.exists(k)) scene.textures.remove(k);
  }
}

export const PIXEL_EGGS = {
  sprout: { key: 'px_egg_0003', path: 'assets/mochi_hollow/eggs/128px/00_COMMON/egg_0003.png' },
  tide: { key: 'px_egg_0006', path: 'assets/mochi_hollow/eggs/128px/02_RARE/egg_0006.png' },
  honey: { key: 'px_egg_0010', path: 'assets/mochi_hollow/eggs/128px/04_LEGENDARY/egg_0010.png' },
  // one egg per rarity (owner, 2026-12-20): the nine rarities that shared a look got their own
  uncommon: { key: 'px_egg_uncommon', path: 'assets/mochi_hollow/eggs/128px/01_UNCOMMON/egg_uncommon.png' },
  epic: { key: 'px_egg_epic', path: 'assets/mochi_hollow/eggs/128px/03_EPIC/egg_epic.png' },
  glitched: { key: 'px_egg_glitched', path: 'assets/mochi_hollow/eggs/128px/05_GLITCHED/egg_glitched.png' },
  forged: { key: 'px_egg_forged', path: 'assets/mochi_hollow/eggs/128px/06_FORGED/egg_forged.png' },
  voltaic: { key: 'px_egg_voltaic', path: 'assets/mochi_hollow/eggs/128px/07_VOLTAIC/egg_voltaic.png' },
  celestial: { key: 'px_egg_celestial', path: 'assets/mochi_hollow/eggs/128px/08_CELESTIAL/egg_celestial.png' },
  abyssal: { key: 'px_egg_abyssal', path: 'assets/mochi_hollow/eggs/128px/09_ABYSSAL/egg_abyssal.png' },
  encrypted: { key: 'px_egg_encrypted', path: 'assets/mochi_hollow/eggs/128px/10_ENCRYPTED/egg_encrypted.png' },
  glitched_encrypted: { key: 'px_egg_glitched_encrypted', path: 'assets/mochi_hollow/eggs/128px/11_GLITCHED_ENCRYPTED/egg_glitched_encrypted.png' },
} as const;
/** The egg of each rarity, Common first. */
export const EGG_BY_TIER = ['sprout', 'uncommon', 'tide', 'epic', 'honey', 'glitched', 'forged', 'voltaic', 'celestial', 'abyssal', 'encrypted', 'glitched_encrypted'] as const satisfies readonly (keyof typeof PIXEL_EGGS)[];

/** The Angel, Fairy and Elemental egg: 32 frames each, drawn by tools/make_family_eggs.py. */
export const familyEggKey = (f: Family) => `px_egg_${f}`;
const rotKey = (id: string, d: Dir) => `px_${id}_${d}`;
const sheetKey = (id: string, d: Dir, s: string) => `px_${id}_${d}_${s}`;
const napKey = (id: string) => `${sheetKey(id, 'south', 'idle')}_nap`;
/** Texture and animation key of a Mochi's idle. */
export const idleKey = (id: string) => sheetKey(id, 'south', 'idle');
/** Is everything this Mochi needs to walk about loaded? */
export const petReady = (scene: Phaser.Scene, id: string): boolean => {
  if (!isPet(id)) return true;   // nothing to wait for
  const def = PIXEL_PETS[id];
  return scene.textures.exists(rotKey(id, 'south')) && (def.front ? ['south'] as const : DIRS).every(d => (def.sheets?.[d] ?? []).every(s => scene.textures.exists(sheetKey(id, d, s)))) && (def.more ?? []).every(m => scene.textures.exists(moreKey(id, m.name)));
};

export function queuePixelPets(scene: Phaser.Scene, ids: readonly string[]): void {
  for (const id of ids) {
    if (!isPet(id)) continue;
    const def = PIXEL_PETS[id];
    if (def.painted) { if (!petReady(scene, id)) scene.load.addFile(new PaintedFile(scene.load, def.painted, false)); continue; }
    for (const m of def.more ?? []) if (!scene.textures.exists(moreKey(id, m.name))) scene.load.spritesheet(moreKey(id, m.name), `${ROOT}${def.folder}/${m.name}_${m.file}.png`, { frameWidth: 128, frameHeight: 128 });
    for (const d of def.front ? (['south'] as const) : DIRS) {
      const k = rotKey(id, d);
      if (!scene.textures.exists(k)) scene.load.image(k, def.front ? `${ROOT}${def.folder}/front_128px.png` : `${ROOT}${def.folder}/${d}/rotation_128px.png`);
      for (const s of def.sheets?.[d] ?? []) {
        const sk = sheetKey(id, d, s);
        if (!scene.textures.exists(sk)) scene.load.spritesheet(sk, `${ROOT}${def.folder}/${def.front ? '' : `${d}/`}${s}_4x${def.front?.cells ? 4 : 2}_128px.png`, { frameWidth: 128, frameHeight: 128 });
      }
    }
  }
}

export const portraitKey = (id: string) => rotKey(id, 'south');
/** Front pictures only (Mochipedia): returns how many still have to load. */
export function queuePortraits(scene: Phaser.Scene, ids: readonly string[]): number {
  let n = 0;
  for (const id of ids) {
    if (!isPet(id)) continue;
    const k = rotKey(id, 'south'), def = PIXEL_PETS[id];
    if (scene.textures.exists(k)) { scene.textures.get(k).setFilter(Phaser.Textures.FilterMode.NEAREST); continue; }
    n++; if (def.painted) { scene.load.addFile(new PaintedFile(scene.load, def.painted, true)); continue; }
    scene.load.image(k, `${ROOT}${def.folder}/${def.front ? 'front_128px' : 'south/rotation_128px'}.png`);
  }
  return n;
}

export function queuePixelEggs(scene: Phaser.Scene): void {
  for (const e of Object.values(PIXEL_EGGS)) if (!scene.textures.exists(e.key)) scene.load.image(e.key, e.path);
  for (const f of FAMILIES) if (!scene.textures.exists(familyEggKey(f))) scene.load.spritesheet(familyEggKey(f), `assets/mochi_hollow/eggs/family/${f}_8x4_128px.png`, { frameWidth: 128, frameHeight: 128 });
}

/** Call after loading: crisp filtering + register authored sheet animations. */
export function preparePixelArt(scene: Phaser.Scene, ids: readonly string[]): void {
  const crisp = (k: string) => scene.textures.exists(k) && scene.textures.get(k).setFilter(Phaser.Textures.FilterMode.NEAREST);
  Object.values(PIXEL_EGGS).forEach(e => crisp(e.key));
  for (const k of FAMILIES.map(familyEggKey)) if (scene.textures.exists(k)) { crisp(k); if (!scene.anims.exists(k)) scene.anims.create({ key: k, frames: scene.anims.generateFrameNumbers(k, { start: 0, end: 31 }), frameRate: 9, repeat: -1 }); }
  crisp('px_incubator');
  for (const id of ids) {
    if (!isPet(id)) continue;
    const def = PIXEL_PETS[id];
    for (const m of def.more ?? []) crisp(moreKey(id, m.name));
    for (const d of DIRS) {
      crisp(rotKey(id, d));
      for (const s of def.sheets?.[d] ?? []) {
        const sk = sheetKey(id, d, s);
        crisp(sk);
        if (!scene.anims.exists(sk) && scene.textures.exists(sk)) {
          const frames = def.front ? scene.anims.generateFrameNumbers(sk, { frames: def.front.frames }) : s === 'nap' && def.napFrames ? scene.anims.generateFrameNumbers(sk, { frames: def.napFrames }) : scene.anims.generateFrameNumbers(sk, { start: 0, end: 7 });
          scene.anims.create({ key: sk, frames, frameRate: { idle: def.front?.cells ? 8 : 6, walk: 10, work: 9, nap: 3, bath: 5 }[s], repeat: -1, yoyo: s === 'nap' });
          if (def.front?.cells) scene.anims.create({ key: napKey(id), frames: scene.anims.generateFrameNumbers(sk, { start: 12, end: 15 }), frameRate: 3, repeat: -1 });
        }
      }
    }
  }
}

export class PixelMochi extends Phaser.GameObjects.Container {
  readonly def: PixelPetDef;
  readonly sprite: Phaser.GameObjects.Sprite;
  private shadow: Phaser.GameObjects.Image;
  private dir: Dir = 'south';
  private walking = false;
  private t = Math.random() * 10;
  private breathe?: Phaser.Tweens.Tween;
  private busy = false;
  readonly baseScale: number;
  /** When set, draw at this depth instead of feet-y (e.g. sitting inside a hot spring). */
  depthOverride: number | null = null;
  private moveTween?: Phaser.Tweens.Tween;

  private motion: boolean;
  constructor(scene: Phaser.Scene, x: number, y: number, id: string, scale = 1.25, motion = true) {
    super(scene, x, y);
    this.motion = motion;
    this.def = PIXEL_PETS[id];
    this.baseScale = scale * (this.def.front?.scale ?? 1);
    this.shadow = oval(scene, 0, -2, 84 * scale, 22 * scale, 0x3e3242, 0.22);
    this.sprite = scene.add.sprite(0, 0, rotKey(id, 'south')).setOrigin(0.5, petOriginY(id)).setScale(this.baseScale);
    this.add([this.shadow, this.sprite]);
    this.setSize(100 * scale, 110 * scale);
    scene.add.existing(this);
    this.face('south');
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.tick, this);
    this.once(Phaser.GameObjects.Events.DESTROY, () => scene.events.off(Phaser.Scenes.Events.UPDATE, this.tick, this));
  }

  private has(d: Dir, s: Sheet): boolean { return (this.def.sheets?.[d] ?? []).includes(s); }

  face(d: Dir): void {
    if (!this.sprite.active) return;   // a tween may finish after this Mochi was destroyed
    this.dir = d;
    const id = this.def.id, front = this.def.front;
    const s = this.walking ? 'walk' : 'idle';
    this.breathe?.stop(); this.breathe = undefined;
    this.sprite.setScale(this.baseScale);
    if (front) {
      if (this.motion && (!this.walking || front.cells)) this.sprite.play(sheetKey(id, 'south', 'idle'), true);   // animated textures never stop
      else { this.sprite.stop(); this.sprite.setTexture(rotKey(id, 'south')); }
      this.sprite.setFlipX(front.left ? d === 'east' : d === 'west');
      return;
    }
    if (this.motion && this.has(d, s)) {
      this.sprite.play(sheetKey(id, d, s), true);
    } else if (this.motion && d === 'west' && this.has('east', s)) {
      // west mirrors east, matching the pilot's symmetric bodies
      this.sprite.play(sheetKey(id, 'east', s), true);
    } else {
      this.sprite.stop();
      this.sprite.setTexture(rotKey(id, d));
      if (this.motion && !this.walking) {
        // procedural idle: gentle mochi "breathing" squash anchored at the feet
        this.breathe = this.scene.tweens.add({ targets: this.sprite, scaleY: this.baseScale * 0.95, scaleX: this.baseScale * 1.03,
          duration: 900 + Math.random() * 300, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      }
    }
    this.sprite.setFlipX(d === 'west' && this.sprite.anims.isPlaying && !!this.sprite.anims.currentAnim?.key.includes('_east_'));
  }

  private tick(_t: number, dt: number): void {
    this.setDepth(this.depthOverride ?? this.y);
    if (!this.walking || !this.motion) return;
    this.t += dt / 1000;
    // procedural waddle: hop-bob + side tilt (no authored walk needed)
    const animated = this.sprite.anims.isPlaying && !this.def.front;
    this.sprite.y = animated ? 0 : -Math.abs(Math.sin(this.t * 9)) * 7;
    this.sprite.angle = animated ? 0 : Math.sin(this.t * 9) * 4;
  }

  walkTo(x: number, y: number, speed = 70): Promise<void> {
    const dx = x - this.x, dy = y - this.y;
    this.walking = true;
    this.face(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'west' : 'east') : (dy < 0 ? 'north' : 'south'));
    this.moveTween?.stop();
    return new Promise(res => { this.moveTween = this.scene.tweens.add({
      targets: this, x, y, duration: Math.max(80, Math.hypot(dx, dy) * 1000 / speed), ease: 'Linear',
      onComplete: () => { this.walking = false; this.sprite.y = 0; this.sprite.angle = 0; this.face('south'); res(); },
      onStop: () => res(),
    }); });
  }

  /** Moved from outside (adventures): shows it walking that way, or standing. */
  step(dx: number, dy: number): void {
    const on = Math.abs(dx) + Math.abs(dy) > 0.01, d: Dir = !on ? 'south' : Math.abs(dx) > Math.abs(dy) * 0.8 ? (dx < 0 ? 'west' : 'east') : dy < 0 ? 'north' : 'south';
    if (on === this.walking && (!on || d === this.dir)) return;
    this.walking = on; if (!on) { this.sprite.y = 0; this.sprite.angle = 0; }
    this.face(d);
  }

  /** Walk through waypoints; resolves false if interrupted by stop(). */
  async walkPath(points: { x: number; y: number }[], speed = 70): Promise<boolean> {
    const token = ++this.pathToken;
    for (const p of points) {
      if (!this.active || token !== this.pathToken) return false;
      await this.walkTo(p.x, p.y, speed);
    }
    return this.active && token === this.pathToken;
  }
  private pathToken = 0;

  /** Cancel walking and any pose; back to a neutral idle. */
  stop(): void {
    this.pathToken++;
    this.moveTween?.stop();
    this.walking = false;
    this.scene.tweens.killTweensOf(this.sprite);
    this.busy = false;
    this.sprite.setPosition(0, 0).setAngle(0).setScale(this.baseScale);
    this.depthOverride = null;
  }

  /** Clear procedural idle so a pose tween can own the sprite. */
  clearPose(): void {
    this.breathe?.stop(); this.breathe = undefined;
    this.scene.tweens.killTweensOf(this.sprite);
    this.sprite.setPosition(0, 0).setAngle(0).setScale(this.baseScale);
  }
  get isWalking(): boolean { return this.walking; }

  /** Play a drawn action clip (front view). False if this species has none yet. */
  playAction(s: 'work' | 'nap' | 'bath'): boolean {
    // front-only species nap with their eyes-closed frame; the caller adds the sleepy squash
    if (s === 'nap' && this.def.front?.cells && this.motion) { this.sprite.play(napKey(this.def.id), true); return false; }
    if (s === 'nap' && this.def.front) { this.sprite.stop(); this.sprite.setTexture(sheetKey(this.def.id, 'south', 'idle'), this.def.front.blink); return false; }
    if (!this.motion || !this.has('south', s)) return false;
    this.breathe?.stop(); this.breathe = undefined;
    this.dir = 'south';
    this.sprite.setFlipX(false).play(sheetKey(this.def.id, 'south', s), true);
    return true;
  }

  /** Happy jump with squash-and-stretch. */
  cheer(): void {
    if (this.busy) return;
    this.busy = true;
    const s = this.baseScale;
    this.breathe?.pause();
    this.scene.tweens.chain({ targets: this.sprite, tweens: [
      { scaleX: s * 1.15, scaleY: s * 0.82, duration: 90, ease: 'Quad.Out' },
      { y: -46, scaleX: s * 0.9, scaleY: s * 1.12, duration: 200, ease: 'Quad.Out' },
      { y: 0, scaleX: s, scaleY: s, duration: 220, ease: 'Bounce.Out' },
    ], onComplete: () => { this.busy = false; this.face(this.dir); } });
  }

  /** "Less motion" was switched on or off while this Mochi is about. */
  setMotion(on: boolean): void {
    if (on === this.motion) return;
    this.motion = on; if (!on && this.walking) { this.sprite.y = 0; this.sprite.angle = 0; }
    if (!this.busy) this.face(this.dir);
  }
  get facing(): Dir { return this.dir; }
}
