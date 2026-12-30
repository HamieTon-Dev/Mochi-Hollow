import { oval } from '../core/ovals.ts';
import { tr } from '../core/i18n.ts';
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
import { soldOutSign } from './decorShop.ts';
import { ARCADE, type MachineKind } from '../data/machines.ts';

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
      this.status.show(f, st.level === 0 ? tr('Building…') : tr`Upgrading → ${st.level + 1}`); this.badge.setText('');
    } else if (st.level === 0) {
      this.badge.setText(buildable !== 'ready' ? tr`Unlocks at Lv ${unlockLevel}` : this.def.build.cost ? tr('Tap to build') : tr('Build · free')).setY(-70);
    } else {
      this.badge.setText(tr`Lv ${st.level} · ${stage.label}`).setY(-(this.main?.displayHeight ?? 200) * 0.72 - 8);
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
    const shadow = oval(scene, 0, -4, 200, 50, C.plumDeep, 0.2);
    const inc = scene.add.image(0, 0, snowed(scene, 'px_incubator')).setOrigin(0.5, 114 / 128).setScale(1.7);
    this.status = new BuildStatus(scene, x, y + STATUS_Y.hatchery);
    this.badge = label(scene, -230, tr('Hatchery'), 24);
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
    this.ready.setText(ready ? tr`${ready} ready to hatch!` : '');
    if (h.timer) this.status.show((now - h.timer.startedAt) / Math.max(1, h.timer.endsAt - h.timer.startedAt), tr('Hatchery · upgrading')); else this.status.hide();
    this.badge.setText(h.timer ? '' : tr`Hatchery · Lv ${h.level}`);
  }
}

/** The machines' drawings, for the arcade room: 8 frames each; the claw and the pusher have 8 more in which the bunny says hello and the coin turns. */
export const machineArt = (kind: MachineKind) => `px_m_${kind}`;
/** Which of its frames a machine shows at this beat: the letters of the vending sign light up one after the other every fourth round. */
export const machineFrame = (kind: MachineKind, beat: number): number => { const round = Math.floor(beat / 8), at = beat % 8; return kind === 'mart' ? round % 4 ? 4 + beat % 4 : at : kind === 'claw' && round % 4 === 3 || kind === 'pusher' && round % 3 === 2 ? 8 + at : at; };
const ARCADE_ART = 'px_arcade', ARCADE_DIR = 'assets/mochi_hollow/world/arcade/';
export function queueArcadeArt(scene: Phaser.Scene): void {
  for (const part of ['', '_lit']) if (!scene.textures.exists(ARCADE_ART + part)) scene.load.spritesheet(ARCADE_ART + part, `${ARCADE_DIR}arcade${part}.png`, { frameWidth: 256, frameHeight: 256 });
}
/** Lit letters, bulbs and windows lie above the night shade, below the progress bars. */
const LIT_DEPTH = 1.5e6 + 4;
/** Glows around the arcade at night: colour, middle above the ground, width, height, strength. Nearly as bright as the Christmas tree (owner, 2026-12-23), but light only: nothing on the map is hidden by it. */
const HALO: [number, number, number, number, number][] = [[0xff9a2a, -175, 470, 300, 0.8], [0xff7a00, -175, 330, 190, 0.6], [0xffa030, -175, 240, 120, 0.5], [0xffd38a, -40, 330, 190, 0.3], [0xb79cff, -100, 400, 330, 0.16]];
/** The Mochi Arcade (owner, 2026-12-23): all four machines in one building. The bulbs of its sign always run; at night the letters light up one after the other. */
export class ArcadeView extends Phaser.GameObjects.Container {
  private art: Phaser.GameObjects.Image; private lit: Phaser.GameObjects.Image; private halo: Phaser.GameObjects.Image[];
  private note: Phaser.GameObjects.Text; private key = ''; private beat = 0;
  constructor(scene: Phaser.Scene, x: number, y: number, still: boolean) {
    super(scene, x, y); scene.add.existing(this);
    for (const part of ['', '_lit']) scene.textures.get(ARCADE_ART + part).setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.art = scene.add.image(0, 0, snowed(scene, ARCADE_ART, [64, 44, 192, 108]), 0).setOrigin(0.5, ARCADE.ground).setScale(ARCADE.scale);   // snow would hide the letters
    this.note = label(scene, 62, '', 22).setColor('#bc7b50');
    this.add([this.art, label(scene, 34, ARCADE.name, 24), this.note]);   // no drawn shadow under a building (owner)
    this.setDepth(y).setInteractive({ useHandCursor: true, hitArea: new Phaser.Geom.Rectangle(-112, -245, 224, 325), hitAreaCallback: Phaser.Geom.Rectangle.Contains });
    this.halo = HALO.map(([color, dy, w, h], i) => scene.add.image(x, y + dy, 'mh_soft_glow').setTint(color).setBlendMode(i === 0 ? brighten(scene) : Phaser.BlendModes.ADD).setDisplaySize(w, h).setDepth(LIT_DEPTH - 1).setVisible(false));
    this.lit = scene.add.image(x, y, `${ARCADE_ART}_lit`, 4).setOrigin(0.5, ARCADE.ground).setScale(ARCADE.scale).setDepth(LIT_DEPTH).setVisible(false);
    const t = scene.time.addEvent({ delay: 260, loop: true, callback: () => { if (still) return; this.beat++; this.art.setFrame(this.beat % 8); this.lit.setFrame(this.spelling ? this.beat % 8 : 4 + this.beat % 4); } });
    this.once(Phaser.GameObjects.Events.DESTROY, () => { t.remove(); this.lit.destroy(); this.halo.forEach(o => o.destroy()); });
  }
  /** Every sixth round the letters light up one after the other. */
  private get spelling(): boolean { return Math.floor(this.beat / 8) % 6 === 0; }
  /** Every frame. dark: 0 by day, 1 at night. The glow swells with the letters. */
  shine(dark: number, time: number, still: boolean): void {
    const on = dark > 0.02 && this.visible; this.lit.setVisible(on).setAlpha(dark);
    const swell = still ? 0.95 : this.spelling ? [0.45, 0.6, 0.75, 0.9, 1, 1, 1, 1][this.beat % 8] : 0.93 + 0.07 * Math.sin(time / 420);
    this.halo.forEach((o, i) => o.setVisible(on).setAlpha(dark * HALO[i][4] * (i < 3 ? swell : 1)));
  }
  /** `free`: what waits inside, or how many Mochi are still missing. */
  refresh(free: string, calls: boolean, reduceMotion: boolean): void {
    const key = `${calls}:${free}`; if (key === this.key) return;
    this.key = key; this.scene.tweens.killTweensOf(this.note); this.note.setScale(1).setText(free);
    if (calls && !reduceMotion) this.scene.tweens.add({ targets: this.note, scale: 1.12, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  }
  /** Light at night: the sign's own, and the floor in front of the open door. */
  lamps(): Lamp[] { return [{ x: this.x, y: this.y - 165, r: 245, color: 0xffc860, day: 0.1, night: 0.86, sway: 0.08 }, { x: this.x, y: this.y - 6, r: 150, color: 0xffd9a0, night: 0.6 }]; }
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
    this.add([oval(scene, 0, -2, 230, 36, C.plumDeep, 0.2), this.art, this.warm, label(scene, 34, tr('Food Cart'), 24), this.note]);
    this.setDepth(y).setInteractive({ useHandCursor: true, hitArea: new Phaser.Geom.Rectangle(-125, -240, 250, 320), hitAreaCallback: Phaser.Geom.Rectangle.Contains });
  }
  refresh(stage: 'locked' | 'open' | 'building' | 'ready', level: number, frac: number, canCook: boolean, reduceMotion: boolean): void {
    if (stage === 'building') this.status.show(frac); else this.status.hide();
    const key = `${stage}:${canCook}`;
    if (key === this.key) return;
    this.key = key; this.scene.tweens.killTweensOf(this.note); this.note.setScale(1);
    if (stage === 'ready') this.art.setTexture(snowed(this.scene, this.pic)).setOrigin(0.49, 0.97).setScale(1);
    else this.art.setTexture(snowed(this.scene, stage === 'building' ? 'mh_b2_prop_supply_crate' : 'mh_prop_blank_signpost')).setOrigin(0.5, PROP_OY).setScale(0.5 * WORLD_SCALE);
    this.note.setText(stage === 'locked' ? tr`Unlocks at Lv ${level}` : stage === 'open' ? tr('Tap to build') : stage === 'building' ? tr('Building…') : canCook ? tr('Ready to cook!') : '');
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
    const stall = cart(); this.add([oval(scene, 0, -2, 230, 36, C.plumDeep, 0.2), stall]);
    if (petReady(scene, seller)) {   // stands between the dark window and the nests on the counter
      const pet = scene.add.sprite(10, top + 157, idleKey(seller)).setOrigin(0.5, petOriginY(seller)).setScale(petFitScale(seller, 56, 0.8));
      if (!loadSettings().reduceMotion && scene.anims.exists(idleKey(seller))) pet.play(idleKey(seller));
      this.pet = pet; this.front = cart().setCrop(0, 143, 256, 113); this.add([pet, this.front]);
    }
    roofLights(scene, this, stall, pic);
    this.note = label(scene, 62, '', 22).setColor('#bc7b50');
    this.add([label(scene, 34, tr('Egg Merchant'), 24), this.note]);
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
    this.key = key; this.scene.tweens.killTweensOf(this.note); this.note.setScale(1).setText(gone ? tr('Every Mochi found!') : best ? tr`${best} for sale!` : '');
    if (best && !gone && !reduceMotion) this.scene.tweens.add({ targets: this.note, scale: 1.12, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  }
  /** The wooden sign on two ropes (the same one hangs at the Decoration shop). */
  private hang(drop: boolean, reduceMotion: boolean): void { this.sign = soldOutSign(this.scene, 12, -156, drop, reduceMotion); this.add(this.sign); }
}
