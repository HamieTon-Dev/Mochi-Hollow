import Phaser from 'phaser';
import { cartArt, CART_SPOT, iconKey, smokePuff, softGlow } from '../ui/kitchenArt.ts';
import type { StationState, HatcheryState } from '../game/economy.ts';
import { eggSlots, visualStage } from '../game/economy.ts';
import { PIXEL_STATION_ART, workstationDef, type WorkstationDef } from '../data/workstations.ts';
import { familyOf, isLand, isWinter, landOf, STAR_LAND } from '../data/roster.ts';
import { AWARD_DECOR } from '../data/goals.ts';
import { LANDS, landKey } from '../data/lands.ts';
import { RARITIES } from '../data/rarity.ts';
import { C, CSS, FONT } from '../ui/theme.ts';
import { footprint } from './nav.ts';
import type { Obstacle } from './mapgen.ts';
import { EGG_SCALE, eggSpots, EXTRAS, PROP_OY, STATUS_DEPTH, STATUS_Y, WORLD_SCALE } from './layout.ts';
import { FAMILY_NAMES, familyOfEgg } from '../data/families.ts';
import { EGG_BY_TIER, familyEggKey, idleKey, PixelMochi, petFitScale, petOriginY, petReady, PIXEL_EGGS } from '../core/pixelMochi.ts';
import { loadSettings } from '../core/settings.ts';
import { festKey, roofLights, snowed } from './winter.ts';
import { bees, bubbles, lightsOf } from './life.ts';
import { brighten, type Lamp } from './sky.ts';
import { addWater } from './water.ts';
import { MACHINE_KINDS, MACHINES, type MachineKind } from '../data/machines.ts';

// World-space views for workstations and the hatchery. Pure presentation:
// they are redrawn from economy state and never change it.

/** The picture of a rarity's egg, or of a family's (the numbers of data/families.ts). */
export function eggKeyForTier(tier: number): string {
  const f = familyOfEgg(tier); if (f) return familyEggKey(f);
  return PIXEL_EGGS[EGG_BY_TIER[Math.max(0, Math.min(EGG_BY_TIER.length - 1, tier))]].key;
}
/** Frame colour of an egg card. */
export const eggHex = (tier: number): number => { const f = familyOfEgg(tier); return f ? Phaser.Display.Color.HexStringToColor(FAMILY_NAMES[f].color).color : tierColor(tier); };
/** The family eggs move, unless the player asked for less motion. */
export function stir(egg: Phaser.GameObjects.Sprite): Phaser.GameObjects.Sprite { const k = egg.texture.key; if (k.startsWith('px_egg_') && egg.scene.anims.exists(k) && !loadSettings().reduceMotion) egg.play(k); return egg; }
/** Any egg as a picture, standing on x, y. */
export const eggPic = (scene: Phaser.Scene, x: number, y: number, key: string): Phaser.GameObjects.Sprite => stir(scene.add.sprite(x, y, key).setOrigin(0.5, 114 / 128));
export const winterEggKey = (tier: number) => festKey(tier >= 4 ? 'egg_gold' : 'egg');
/** The picture of any egg: a land's own egg, a Winter egg, or the one of its rarity. */
export const eggKeyOf = (e: { tier: number; index: number }): string => isLand(e.index) ? landKey(`egg_${landOf(e.index)}`) : isWinter(e.index) ? winterEggKey(e.tier) : familyOf(e.index) ? familyEggKey(familyOf(e.index)!) : eggKeyForTier(e.tier);
/** The eggs of the lands and the star egg, and the decorations of the awards (few and small, so they are always at hand). */
const OWN_EGGS = [...LANDS.map(l => l.id), STAR_LAND];
export const queueLandEggs = (scene: Phaser.Scene): void => { for (const l of OWN_EGGS) { const k = landKey(`egg_${l}`); if (!scene.textures.exists(k)) scene.load.image(k, `assets/mochi_hollow/world/lands/egg_${l}.png`); } for (const d of AWARD_DECOR) if (!scene.textures.exists(d.prop)) scene.load.image(d.prop, `assets/mochi_hollow/world/awards/${d.prop.replace('mh_award_', '')}.png`); };
export const crispLandEggs = (scene: Phaser.Scene): void => { for (const k of [...OWN_EGGS.map(l => landKey(`egg_${l}`)), ...AWARD_DECOR.map(d => d.prop)]) { if (scene.textures.exists(k)) scene.textures.get(k).setFilter(Phaser.Textures.FilterMode.NEAREST); } };
export const tierColor = (tier: number) => Phaser.Display.Color.HexStringToColor(RARITIES[tier].color).color;

function label(scene: Phaser.Scene, y: number, text: string, size = 22) {
  return scene.add.text(0, y, text, { fontFamily: FONT.body, fontSize: `${size}px`, fontStyle: 'bold', color: CSS.plum, stroke: CSS.cream, strokeThickness: 6 }).setOrigin(0.5);
}

function bar(g: Phaser.GameObjects.Graphics, y: number, w: number, frac: number, col: number) {
  g.fillStyle(C.plumDeep, 0.55).fillRoundedRect(-w / 2 - 3, y - 3, w + 6, 18, 9);
  g.fillStyle(C.cream, 1).fillRoundedRect(-w / 2, y, w, 12, 6);
  if (frac > 0) g.fillStyle(col, 1).fillRoundedRect(-w / 2, y, Math.max(12, w * Math.min(1, frac)), 12, 6);
}

/** Progress bar of a building site or upgrade, with its words above it. It has its own layer on top of the map: never add a bar to a building. */
class BuildStatus {
  private readonly box: Phaser.GameObjects.Container;
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly words: Phaser.GameObjects.Text;
  constructor(scene: Phaser.Scene, x: number, y: number) {
    this.g = scene.add.graphics(); this.words = label(scene, -20, '', 21);
    this.box = scene.add.container(x, y, [this.g, this.words]).setDepth(STATUS_DEPTH).setVisible(false);
  }
  show(frac: number, words = ''): void { this.g.clear(); bar(this.g, 0, 130, frac, C.mint); this.words.setText(words); this.box.setVisible(true); }
  hide(): void { this.box.setVisible(false); }
}

export type BuildState = 'ready' | 'locked';

/** Ground a station covers at a level; grows with its fences and extras. */
export const stationObstacles = (x: number, y: number, level: number): Obstacle[] => [
  footprint(x, y, 95),
  ...(level >= 5 ? [-1, 1].map(d => footprint(x + d * 88, y - 17, 48)) : []),
  ...EXTRAS.filter(e => level >= e[0]).map(e => footprint(x + e[2] * WORLD_SCALE, y + e[3] * WORLD_SCALE, 100 * e[4] * WORLD_SCALE)),
];

export class StationView extends Phaser.GameObjects.Container {
  readonly def: WorkstationDef;
  private main?: Phaser.GameObjects.Sprite;
  private bits: Phaser.GameObjects.GameObject[] = [];
  private gfx: Phaser.GameObjects.Graphics;
  private title: Phaser.GameObjects.Text;
  private badge: Phaser.GameObjects.Text;
  private key = '';
  private glowTween?: Phaser.Tweens.Tween;
  private status: BuildStatus;

  readonly plot: string;
  constructor(scene: Phaser.Scene, x: number, y: number, plot: string, type: string) {
    super(scene, x, y);
    this.plot = plot;
    this.def = workstationDef(type);
    this.gfx = scene.add.graphics();
    this.status = new BuildStatus(scene, x, y + STATUS_Y.station);
    this.title = label(scene, 40, this.def.name, 22);
    this.badge = label(scene, -10, '', 20);
    this.add([this.gfx, this.title, this.badge]);
    // no setSize: Phaser shifts a sized container's tap area by half its size, which made build spots miss taps
    this.setDepth(y);
    this.setInteractive({ useHandCursor: true, hitArea: new Phaser.Geom.Rectangle(-this.def.footprint.w * 0.75, -190 * WORLD_SCALE, this.def.footprint.w * 1.5, 230 * WORLD_SCALE), hitAreaCallback: Phaser.Geom.Rectangle.Contains });
    scene.add.existing(this);
  }

  /** Worker seat in world space (seat index wraps over the anchors). */
  seat(i: number): { x: number; y: number } {
    const a = this.def.workerAnchors[i % this.def.workerAnchors.length];
    return { x: this.x + a[0] * WORLD_SCALE, y: this.y + a[1] * WORLD_SCALE };
  }

  /** Lanterns and glowing things that stand here now, in world space. */
  lights(): Lamp[] { return [this.main, ...this.bits].flatMap(o => o instanceof Phaser.GameObjects.Image || o instanceof Phaser.GameObjects.Sprite ? lightsOf(o.texture.key, this.x + o.x, this.y + o.y, Math.abs(o.scaleX), o.flipX) : []); }

  refresh(st: StationState, now: number, buildable: BuildState, unlockLevel: number, reduceMotion: boolean): void {
    const g = this.gfx; g.clear();
    const stage = visualStage(this.def, Math.max(1, st.level));
    const key = `${st.level > 0 ? stage.texture : 'site'}:${st.level}:${!!st.timer}:${buildable}`;
    if (key !== this.key) {
      this.key = key;
      this.bits.forEach(b => b.destroy()); this.bits = [];
      this.main?.destroy(); this.main = undefined;
      this.glowTween?.stop(); this.glowTween = undefined;
      const add = (k: string, x: number, y: number, s: number, flip = false, behind = true) => {
        const im = this.scene.add.image(x * WORLD_SCALE, y * WORLD_SCALE, snowed(this.scene, k)).setOrigin(0.5, PROP_OY).setScale(s * WORLD_SCALE).setFlipX(flip);
        if (behind) this.addAt(im, 1); else this.add(im);
        this.bits.push(im); return im;
      };
      if (st.level > 0) {
        const L = st.level;
        if (L >= 20) add('mh_b2_prop_flower_arch', 0, -18, 0.62);
        if (L >= 5) { add('mh_prop_picket_fence', -70, -14, 0.36); add('mh_prop_picket_fence', 70, -14, 0.36, true); }
        const px = PIXEL_STATION_ART[stage.texture];
        const look = snowed(this.scene, stage.texture);
        this.main = this.scene.add.sprite(0, 0, look, px?.frames ? 0 : undefined).setOrigin(0.5, px?.originY ?? PROP_OY)
          .setScale(px ? stage.scale : stage.scale * WORLD_SCALE * 1.35);
        this.addAt(this.main, this.list.length - 2);
        if (px?.frames && !reduceMotion) { this.main.play(`a_${look}`); this.main.anims.setProgress(Math.abs(Math.sin(this.x + this.y))); }   // patches sway, not all in step
        const k = this.main.scaleX, water = addWater(this.scene, this.main, stage.texture, reduceMotion);
        if (water) { this.addAt(water, this.getIndex(this.main) + 1); this.bits.push(water); }
        if (!reduceMotion && stage.texture === 'mh_prop_honey_beehive') this.bits.push(bees(this.scene, this, 0, -89 * k, 150 * k));
        if (!reduceMotion && stage.texture === 'px_st_laundry') this.bits.push(bubbles(this.scene, this, -10 * k, -42 * k, 20 * k));
        if (this.def.housing) this.bits.push(...roofLights(this.scene, this, this.main, stage.texture));
        for (const [lv, k, x, y, s] of EXTRAS) if (L >= lv) add(k, x, y, s, false, false);
        if (L >= 40 && !reduceMotion) {
          this.glowTween = this.scene.tweens.add({ targets: water ? [this.main, water] : this.main, scale: { from: this.main.scale, to: this.main.scale * 1.035 }, duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
        }
        if (L >= 50) this.main.setTint(0xfff1c4);
      } else {
        // empty plot or construction site
        if (st.timer) {
          const site = this.scene.add.image(0, 8, snowed(this.scene, 'px_st_construction')).setScale(1.5).setOrigin(0.5, PIXEL_STATION_ART.px_st_construction.originY);
          this.addAt(site, 1); this.bits.push(site);
        } else add('mh_prop_blank_signpost', 64, 0, 0.36);
      }
    }
    // dashed plot outline when not built
    if (st.level === 0) {
      const w = this.def.footprint.w * WORLD_SCALE, h = this.def.footprint.h * WORLD_SCALE;
      g.lineStyle(4, buildable === 'ready' ? C.honey : C.plum, buildable === 'ready' ? 0.9 : 0.4);
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 12) {   // dashed ring
        g.beginPath();
        for (let k = 0; k <= 4; k++) { const t = a + (k / 4) * (Math.PI / 20); const px = Math.cos(t) * w / 2, py = -6 + Math.sin(t) * h / 2; if (k) g.lineTo(px, py); else g.moveTo(px, py); }
        g.strokePath();
      }
      g.fillStyle(buildable === 'ready' ? C.honey : C.plum, 0.14).fillEllipse(0, -6, w, h);
    }
    if (!st.timer) this.status.hide();
    this.title.setText(this.def.name).setY(48 * WORLD_SCALE);
    if (st.timer) {
      const f = (now - st.timer.startedAt) / Math.max(1, st.timer.endsAt - st.timer.startedAt);
      this.status.show(f, st.level === 0 ? 'Building…' : `Upgrading → ${st.level + 1}`); this.badge.setText('');
    } else if (st.level === 0) {
      this.badge.setText(buildable === 'ready' ? `Build · ${this.def.build.cost ? '' : 'free'}`.replace(' · ', this.def.build.cost ? '' : ' · ') : `Unlocks at Lv ${unlockLevel}`).setY(-70);
      if (buildable === 'ready' && this.def.build.cost) this.badge.setText('Tap to build');
    } else {
      this.badge.setText(`Lv ${st.level} · ${stage.label}`).setY(-(this.main?.displayHeight ?? 200) * 0.72 - 8);
    }
  }
}

export class HatcheryView extends Phaser.GameObjects.Container {
  private eggs: Phaser.GameObjects.Image[] = [];
  private status: BuildStatus;
  private badge: Phaser.GameObjects.Text;
  private key = '';
  private ready: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y);
    scene.add.existing(this);
    const shadow = scene.add.ellipse(0, -4, 200, 50, C.plumDeep, 0.2);
    const inc = scene.add.image(0, 0, snowed(scene, 'px_incubator')).setOrigin(0.5, 114 / 128).setScale(1.7);
    this.status = new BuildStatus(scene, x, y + STATUS_Y.hatchery);
    this.badge = label(scene, -230, 'Hatchery', 24);
    this.ready = label(scene, -270, '', 26).setColor('#bc7b50');
    this.add([shadow, inc]); roofLights(scene, this, inc, 'px_incubator'); this.add([this.badge, this.ready]);
    this.setDepth(y);
    this.setInteractive({ useHandCursor: true, hitArea: new Phaser.Geom.Rectangle(-150, -240, 300, 360), hitAreaCallback: Phaser.Geom.Rectangle.Contains });
  }

  refresh(h: HatcheryState, now: number, reduceMotion: boolean): void {
    const n = eggSlots(h.level);
    const key = `${n}:${h.slots.map(s => s ? `${eggKeyOf(s)}:${s.readyAt <= now}` : '-').join(',')}`;
    if (key !== this.key) {
      this.key = key;
      this.eggs.forEach(e => e.destroy()); this.eggs = [];
      for (const [i, { x, y }] of eggSpots(n).entries()) {
        const inc = h.slots[i];
        const base = this.scene.add.ellipse(x, y, 50, 16, inc ? C.honey : C.cream, inc ? 0.5 : 0.7).setStrokeStyle(2, C.plum, 0.5);
        this.add(base); this.eggs.push(base as unknown as Phaser.GameObjects.Image);
        if (!inc) continue;
        const egg = eggPic(this.scene, x, y + 4, eggKeyOf(inc)).setScale(EGG_SCALE);
        this.add(egg); this.eggs.push(egg);
        if (inc.readyAt <= now && !reduceMotion) this.scene.tweens.add({ targets: egg, angle: { from: -8, to: 8 }, duration: 110, yoyo: true, repeat: 3, repeatDelay: 0, loop: -1, loopDelay: 1400 });
      }
    }
    const ready = h.slots.filter(s => s && s.readyAt <= now).length;
    this.ready.setText(ready ? `${ready} ready to hatch!` : '');
    if (h.timer) this.status.show((now - h.timer.startedAt) / Math.max(1, h.timer.endsAt - h.timer.startedAt), 'Hatchery · upgrading'); else this.status.hide();
    this.badge.setText(h.timer ? '' : `Hatchery · Lv ${h.level}`);
  }
}

/** The machines' map drawings: 8 frames each; the claw has 8 more in which the bunny says hello. */
export const machineArt = (kind: MachineKind) => `px_m_${kind}`;
export function queueMachineArt(scene: Phaser.Scene): void {
  for (const k of MACHINE_KINDS) for (const part of ['', '_lit']) if (!scene.textures.exists(machineArt(k) + part)) scene.load.spritesheet(machineArt(k) + part, `assets/mochi_hollow/world/machines/${k}${part}.png`, { frameWidth: 256, frameHeight: 256 });
}
export const MACHINE_SCALE = 0.77, MACHINE_OY = 251 / 256;
/** Lit letters, bulbs and windows lie above the night shade, below the progress bars. */
const LIT_DEPTH = 1.5e6 + 4;
/** Glows around a machine at night: colour, middle above the ground, width, height, strength. The MOCHI MART letters shine the most (owner, 2026-12-20). */
const HALO: Record<MachineKind, [number, number, number, number, number][]> = {
mart: [[0xff9a2a, -161, 420, 230, 0.8], [0xff7a00, -161, 330, 150, 0.6], [0xffa030, -161, 250, 90, 0.5]], capsule: [[0xff8fc0, -110, 230, 240, 0.24], [0xffe6f2, -155, 150, 56, 0.2]], claw: [[0xc79bff, -110, 220, 240, 0.24], [0xffe0c8, -110, 130, 150, 0.15]],
pusher: [[0xff9a2a, -143, 390, 220, 0.85], [0xff7a00, -143, 310, 145, 0.65], [0xffa030, -143, 235, 88, 0.55], [0xb79cff, -90, 240, 200, 0.16]] };
/** One of the machines. Its lights always run, and at night they shine; once the player has enough Mochi it says what is free. */
export class MachineView extends Phaser.GameObjects.Container {
  readonly kind: MachineKind;
  private art: Phaser.GameObjects.Image;
  private note: Phaser.GameObjects.Text;
  private key = '';
  private lit: Phaser.GameObjects.Image;
  private halo: Phaser.GameObjects.Image[];
  private beat = 0;
  constructor(scene: Phaser.Scene, x: number, y: number, kind: MachineKind, still: boolean) {
    super(scene, x, y); this.kind = kind;
    scene.add.existing(this);
    const tex = kind === 'mart' ? machineArt(kind) : snowed(scene, machineArt(kind), kind === 'pusher' ? [40, 40, 208, 90] : undefined);   // snow would hide the lit letters
    scene.textures.get(machineArt(kind)).setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.art = scene.add.image(0, 0, tex, 0).setOrigin(0.5, MACHINE_OY).setScale(MACHINE_SCALE);
    this.note = label(scene, 62, '', 22).setColor('#bc7b50');
    this.add([scene.add.ellipse(0, -4, kind === 'mart' ? 190 : kind === 'pusher' ? 165 : 140, 36, C.plumDeep, 0.2), this.art, label(scene, 34, MACHINES.names[kind], 24), this.note]);
    this.setDepth(y).setInteractive({ useHandCursor: true, hitArea: new Phaser.Geom.Rectangle(-90, -200, 180, 280), hitAreaCallback: Phaser.Geom.Rectangle.Contains });
    this.beat = kind === 'mart' ? 3 : 0;
    const lamp = machineArt(kind) + '_lit'; scene.textures.get(lamp).setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.halo = HALO[kind].map(([color, dy, w, h], i) => scene.add.image(x, y + dy, 'mh_soft_glow').setTint(color).setBlendMode((kind === 'mart' || kind === 'pusher') && i === 0 ? brighten(scene) : Phaser.BlendModes.ADD).setDisplaySize(w, h).setDepth(LIT_DEPTH - 1).setVisible(false));
    this.lit = scene.add.image(x, y, lamp, 0).setOrigin(0.5, MACHINE_OY).setScale(MACHINE_SCALE).setDepth(LIT_DEPTH).setVisible(false);
    if (still) { this.art.setFrame(4); this.lit.setFrame(4); }
    const t = scene.time.addEvent({ delay: kind === 'claw' ? 190 : 230, loop: true, callback: () => {
      if (still) return;
      this.beat++;   // the bunny speaks up every fourth round
      const round = Math.floor(this.beat / 8), f = this.kind === 'mart' ? round % 4 ? 4 + this.beat % 4 : this.beat % 8 : this.kind === 'claw' && Math.floor(this.beat / 8) % 4 === 3 || this.kind === 'pusher' && round % 3 === 2 ? 8 + this.beat % 8 : this.beat % 8;   // the coin of the pusher's sign turns every third round
      this.art.setFrame(f); this.lit.setFrame(f);
    } });
    this.once(Phaser.GameObjects.Events.DESTROY, () => { t.remove(); this.lit.destroy(); this.halo.forEach(o => o.destroy()); });
  }
  /** Every frame. dark: 0 by day, 1 at night. The letters of the vending sign light up one after the other, and their glow swells with them. */
  shine(dark: number, time: number, still: boolean): void {
    const on = dark > 0.02 && this.visible; this.lit.setVisible(on).setAlpha(dark);
    const swell = this.kind === 'mart' ? still || Math.floor(this.beat / 8) % 4 ? 0.93 + (still ? 0 : 0.07 * Math.sin(time / 300)) : [0.4, 0.55, 0.7, 0.85, 1, 1, 1, 1][this.beat % 8] : 0.9 + (still ? 0 : 0.1 * Math.sin(time / 420));
    this.halo.forEach((o, i) => o.setVisible(on).setAlpha(dark * HALO[this.kind][i][4] * swell));
  }
  refresh(open: boolean, have: number, need: number, free: string, reduceMotion: boolean): void {
    const key = `${open}:${have}:${free}`;
    if (key === this.key) return;
    this.key = key; this.scene.tweens.killTweensOf(this.note); this.note.setScale(1);
    this.note.setText(open ? free : `${have}/${need} Mochi`);
    if (open && free && !reduceMotion) this.scene.tweens.add({ targets: this.note, scale: 1.12, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  }
  /** Light at night: its own colour, and the floor in front of it. */
  lamps(): Lamp[] {
    const [color, x, y] = ({ capsule: [0xffa0c8, 0, -120], mart: [0xffc860, 0, -160], claw: [0xffb48a, 0, -120], pusher: [0xffc98a, 0, -125] } as const)[this.kind];
    return [{ x: this.x + x, y: this.y + y, r: 230, color, day: 0.1, night: this.kind === 'mart' ? 1 : 0.6 }, { x: this.x, y: this.y - 10, r: 130, color, night: 0.6 }];
  }
}

/** The food cart: a sign, then a building site, then the same cart the cooking game opens with. */
export class CartView extends Phaser.GameObjects.Container {
  private art: Phaser.GameObjects.Image;
  private status: BuildStatus;
  private note: Phaser.GameObjects.Text;
  private warm: Phaser.GameObjects.Graphics;
  private alive?: Phaser.Time.TimerEvent[];
  private key = '';
  private readonly pic: string;
  private lit = false;
  constructor(scene: Phaser.Scene, x: number, y: number, biome: string) {
    super(scene, x, y);
    this.pic = iconKey(cartArt('cart', biome));
    scene.add.existing(this);
    this.warm = scene.add.graphics().setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
    softGlow(this.warm, CART_SPOT.oven.x - 125, CART_SPOT.oven.y - 248, 38, 33, 0xff9a3a, 0.16);
    this.once(Phaser.GameObjects.Events.DESTROY, () => this.alive?.forEach(e => e.remove()));
    this.art = scene.add.image(0, 0, this.pic); this.status = new BuildStatus(scene, x, y + STATUS_Y.cart);
    this.note = label(scene, 62, '', 22).setColor('#bc7b50');
    this.add([scene.add.ellipse(0, -2, 230, 36, C.plumDeep, 0.2), this.art, this.warm, label(scene, 34, 'Food Cart', 24), this.note]);
    this.setDepth(y).setInteractive({ useHandCursor: true, hitArea: new Phaser.Geom.Rectangle(-125, -240, 250, 320), hitAreaCallback: Phaser.Geom.Rectangle.Contains });
  }
  refresh(stage: 'locked' | 'open' | 'building' | 'ready', level: number, frac: number, canCook: boolean, reduceMotion: boolean): void {
    if (stage === 'building') this.status.show(frac); else this.status.hide();
    const key = `${stage}:${canCook}`;
    if (key === this.key) return;
    this.key = key; this.scene.tweens.killTweensOf(this.note); this.note.setScale(1);
    if (stage === 'ready') this.art.setTexture(snowed(this.scene, this.pic)).setOrigin(0.49, 0.97).setScale(1);
    else this.art.setTexture(snowed(this.scene, stage === 'building' ? 'mh_b2_prop_supply_crate' : 'mh_prop_blank_signpost')).setOrigin(0.5, PROP_OY).setScale(0.5 * WORLD_SCALE);
    this.note.setText(stage === 'locked' ? `Unlocks at Lv ${level}` : stage === 'open' ? 'Tap to build' : stage === 'building' ? 'Building…' : canCook ? 'Ready to cook!' : '');
    if (stage === 'ready' && !this.lit) { this.lit = true; roofLights(this.scene, this, this.art, this.pic); }
    if (stage === 'ready' && !this.alive && !reduceMotion) this.wake();
    if ((stage === 'open' || canCook) && !reduceMotion) this.scene.tweens.add({ targets: this.note, scale: 1.12, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  }
  /** Smoke from the chimney, and the oven glowing up at random moments. */
  private wake(): void {
    const s = this.scene, seen = () => s.cameras.main.worldView.contains(this.x, this.y - 120);
    const glow = () => {
      if (seen()) s.tweens.chain({ targets: this.warm, tweens: [{ alpha: Phaser.Math.FloatBetween(0.5, 1), duration: 500, ease: 'Sine.Out' }, { alpha: 0.45, duration: 160, yoyo: true, repeat: Phaser.Math.Between(1, 4) }, { alpha: 0, duration: 900, ease: 'Sine.In' }] });
      this.alive![1] = s.time.delayedCall(Phaser.Math.Between(3200, 8000), glow);
    };
    this.alive = [s.time.addEvent({ delay: 620, loop: true, callback: () => { if (seen()) smokePuff(s, this, CART_SPOT.chimney.x - 125, CART_SPOT.chimney.y - 248, 1.5); } }), s.time.delayedCall(900, glow)];
  }
}

/** The Mochi Egg Merchant: open from the start, with a Mochi behind the counter. Sold out: a sign swings in the window and the Mochi has gone home. */
export class EggCartView extends Phaser.GameObjects.Container {
  private note: Phaser.GameObjects.Text;
  private key = '';
  private pet?: Phaser.GameObjects.Sprite;
  private front?: Phaser.GameObjects.Image;
  private sign?: Phaser.GameObjects.Container;
  private readonly seller: string;
  constructor(scene: Phaser.Scene, x: number, y: number, seller: string) {
    super(scene, x, y);
    scene.add.existing(this);
    this.seller = seller;
    const pic = iconKey('cart_eggs'), snowy = snowed(scene, pic), cart = () => scene.add.image(0, 0, snowy).setOrigin(129 / 256, 0.97), top = -0.97 * 256;
    const stall = cart(); this.add([scene.add.ellipse(0, -2, 230, 36, C.plumDeep, 0.2), stall]);
    if (petReady(scene, seller)) {   // stands between the dark window and the nests on the counter
      const pet = scene.add.sprite(10, top + 157, idleKey(seller)).setOrigin(0.5, petOriginY(seller)).setScale(petFitScale(seller, 56, 0.8));
      if (!loadSettings().reduceMotion && scene.anims.exists(idleKey(seller))) pet.play(idleKey(seller));
      this.pet = pet; this.front = cart().setCrop(0, 143, 256, 113); this.add([pet, this.front]);
    }
    roofLights(scene, this, stall, pic);
    this.note = label(scene, 62, '', 22).setColor('#bc7b50');
    this.add([label(scene, 34, 'Egg Merchant', 24), this.note]);
    this.setDepth(y).setInteractive({ useHandCursor: true, hitArea: new Phaser.Geom.Rectangle(-125, -240, 250, 320), hitAreaCallback: Phaser.Geom.Rectangle.Contains });
  }
  /** `best`: name of the best special egg on sale, or ''. `walkHome` takes the seller over when the last Mochi was found while the player is here. */
  refresh(best: string, gone: boolean, reduceMotion: boolean, walkHome: (seller: PixelMochi) => void): void {
    if (gone !== !!this.sign) {
      const live = this.key !== '';   // the first look at this map: the seller left long ago
      this.sign?.destroy(); this.sign = undefined; this.pet?.setVisible(!gone);
      if (gone) {
        this.hang(live, reduceMotion);
        if (live && this.pet) { const m = new PixelMochi(this.scene, this.x + 10, this.y + 14, this.seller, 0.62, !reduceMotion); m.cheer(); walkHome(m); }
      }
    }
    const key = `${gone}:${best}`;
    if (key === this.key) return;
    this.key = key; this.scene.tweens.killTweensOf(this.note); this.note.setScale(1).setText(gone ? 'Every Mochi found!' : best ? `${best} for sale!` : '');
    if (best && !gone && !reduceMotion) this.scene.tweens.add({ targets: this.note, scale: 1.12, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  }
  /** A wooden sign on two ropes: drops in, then sways in the wind. */
  private hang(drop: boolean, reduceMotion: boolean): void {
    const s = this.scene, g = s.add.graphics(), W = 124, H = 54, top = 16, words = s.add.text(0, top + H / 2 - 1, 'SOLD OUT', { fontFamily: FONT.display, fontSize: '23px', fontStyle: 'bold', color: '#fff5df', stroke: '#5a3a2c', strokeThickness: 4 }).setOrigin(0.5);
    g.lineStyle(4, 0x8a6a45, 1).lineBetween(-44, -6, -44, top + 4).lineBetween(44, -6, 44, top + 4);
    g.fillStyle(0x5a3a2c, 1).fillRoundedRect(-W / 2, top, W, H, 8).fillStyle(0xb07a4c, 1).fillRoundedRect(-W / 2 + 4, top + 4, W - 8, H - 8, 6);
    g.lineStyle(2, 0x93613a, 1).lineBetween(-W / 2 + 8, top + 19, W / 2 - 8, top + 19).lineBetween(-W / 2 + 8, top + 36, W / 2 - 8, top + 36);
    g.fillStyle(0xffd24a, 1).fillCircle(-44, top + 8, 3).fillCircle(44, top + 8, 3);
    const sign = this.sign = s.add.container(12, -156, [g, words]); this.add(sign);
    if (reduceMotion) return;
    const sway = () => { if (sign.active) s.tweens.add({ targets: sign, angle: { from: -3.5, to: 3.5 }, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.InOut' }); };
    if (!drop) { sway(); return; }
    sign.setScale(1, 0); s.tweens.add({ targets: sign, scaleY: 1, duration: 700, ease: 'Bounce.Out' });
    s.tweens.chain({ targets: sign, tweens: [{ angle: 13, duration: 260, ease: 'Sine.Out' }, { angle: -10, duration: 420, ease: 'Sine.InOut' }, { angle: 7, duration: 420, ease: 'Sine.InOut' }, { angle: -3.5, duration: 480, ease: 'Sine.InOut' }], onComplete: sway });
  }
}
