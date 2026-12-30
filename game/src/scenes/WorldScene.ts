import { tidySoon } from '../core/tidy.ts';
import { tr } from '../core/i18n.ts';
import Phaser from 'phaser';
import { cardOf, cardPets } from '../data/cards.ts';
import { type Places, placesOf } from '../data/places.ts';
import { CONCERT } from '../data/venues.ts';
import { isWide, TOWN, townStage } from '../game/town.ts';
import { TownSign } from '../world/townSign.ts';
import { displayStage, shelfOf } from '../game/displays.ts';
import { queueCardArt } from '../ui/cardArt.ts';
import { DisplayView } from '../world/displays.ts';
import { queueDisplayArt } from '../ui/displayStand.ts';
import { queueStage, STAGE, stageKey, StageView } from '../world/stage.ts';
import { queueKeys } from '../core/assets.ts';
import { loadSettings } from '../core/settings.ts';
import { dropOtherPets, petReady, preparePixelArt, queuePixelEggs, queuePixelPets } from '../core/pixelMochi.ts';
import { game } from '../game/service.ts';
import { biomeLevel, crewCounts, fest, gatherRate, isAway, residents, sale, workRate, type Activity, type Mochi } from '../game/economy.ts';
import { type BiomeDef } from '../data/biomes.ts';
import { PIXEL_STATION_ART, type StationArt, workstationDef } from '../data/workstations.ts';
import { music } from '../core/music.ts';
import { hourAt, tastes, pickDesire, liking, type Desire } from '../game/daytime.ts';
import { SkyView, type Lamp } from '../world/sky.ts';
import { lightsOf } from '../world/life.ts';
import { addWater, queueWater } from '../world/water.ts';
import type { PixelMochi } from '../core/pixelMochi.ts';
import { MACHINES, type MachineKind } from '../data/machines.ts';
import { machineNote, machinesCalling, machinesOpen, mochiCount } from '../game/machines.ts';
import { sfx } from '../core/sfx.ts';
import { CART } from '../data/kitchen.ts';
import { EGG_SHOP } from '../data/eggShop.ts';
import { bestOffer, eggName, soldOut } from '../game/eggShop.ts';
import { canCookSomething, cartStage } from '../game/kitchen.ts';
import { crispKitchenArt, iconKey, queueKitchenArt } from '../ui/kitchenArt.ts';
import { indicesFor, isReader, speciesFor } from '../data/roster.ts';
import { readsBeside } from '../game/reading.ts';
import { buildWorld, Culler, dropOtherGround, type Obstacle, tileKeys, PROP_BASE, type WorldSize } from '../world/mapgen.ts';
import { footprint, NavGrid, type Pt } from '../world/nav.ts';
import { tickVisits, visitHere } from '../game/adventures.ts';
import { VISITORS } from '../data/adventures.ts';
import { roadsOf } from '../world/roads.ts';
import { ConcertShow, queueShow, type ShowHost } from '../world/concertShow.ts';
import { CONCERT_PLAN, concertScript } from '../data/concert.ts';
import { beginConcert, concertDue, type ConcertWish } from '../game/concert.ts';
/** What the player chose in Settings about concerts. */
const concertWish = (): ConcertWish => { const st = loadSettings(); return { on: st.concerts, every: st.concertEvery }; };
import { STAGE_NAMES } from '../world/stage.ts';
import { crispAdvArt, evenly, onRoad, paintRoads, queueAdvArt, VisitorView, paceOn } from '../world/visitors.ts';
import { MochiAgent, type AgentWorld, type Seat, type Sight } from '../world/agent.ts';
import { ADDON_KEYS, biomeKeys, FX, WORLD_SFX } from '../data/shipped.ts';
import { CLOUD_REACH, LAND_CLOUD_DEPTH, LandClouds, type Rect } from '../world/landClouds.ts';
import { crispLandEggs, queueLandEggs, CartView, EggCartView, HatcheryView, ArcadeView, queueArcadeArt, stationObstacles, StationView, tierColor } from '../world/views.ts';
import { boxesTouch, EGG_NO_WALK, EGG_ZONE, festSpot, HATCHERY_SEATS, WORLD_SCALE, worldPoint, spotDrop } from '../world/layout.ts';
import { crispWinterArt, drifts, FestCorner, isSnowy, queueWinterArt, setSnowy, snowed, startLights } from '../world/winter.ts';
import { num, withCoin } from '../ui/format.ts';
import { fitText } from '../ui/fit.ts';
import { C, CSS, FONT } from '../ui/theme.ts';
import { heldKeys } from '../core/keys.ts';
import { decorDef, decorIn, decorSlots, petMochi, shopBuilt, shopSite } from '../game/goals.ts';
import { shopDecor } from '../data/decorShop.ts';
import { restock } from '../game/decorShop.ts';
import { crispDecorShop, DecorHutView, DecoratorView, dropOtherDecorShop, hutKey, queueDecorShop, shopArtReady, ShopDecorView } from '../world/decorShop.ts';
import { duration } from '../ui/format.ts';
import { FRACTAL } from '../data/fractal.ts';
import { echoShows } from '../game/fractal.ts';
import { EchoEgg, withEchoArt } from '../world/echoEgg.ts';

const MOCHI_SCALE = 0.72;
const MAX_ZOOM = 2.2;

type Spot = { id: string; kind: Activity; x: number; y: number; taken: Set<string> };
export type Selection = { kind: 'station'; plot: string } | { kind: 'hatchery' } | { kind: 'land'; id: string } | { kind: 'mochi'; uid: string } | { kind: 'arcade'; at?: MachineKind } | { kind: 'cart' } | { kind: 'eggs' } | { kind: 'decorShop' } | { kind: 'display'; no: number } | { kind: 'town' } | { kind: 'echo' } | { kind: 'poster' } | { kind: 'visitor' } | { kind: 'fest'; page?: number };

/** Props that give light at night. */
const LAMP_PROP = /lantern|lamp|firefly|glow|crystal|moon/;
const orPlain = (own: Lamp[], plain: Lamp): Lamp[] => own.length ? own : [plain];

/** Height of a cart picture with room for its smoke. */
const CART_TOP = 250 + 45;

export class WorldScene extends Phaser.Scene {
  size!: WorldSize;
  biome!: BiomeDef;
  nav!: NavGrid;
  private culler!: Culler;
  stations = new Map<string, StationView>();
  hatchery!: HatcheryView;
  agents = new Map<string, MochiAgent>();
  private spots: Spot[] = [];
  private reduce = false;
  private lastTick = 0;
  private lastRefresh = 0;
  private navDebug?: Phaser.GameObjects.Graphics;
  private decor = new Map<string, { id: string; im: Phaser.GameObjects.Image; water: Phaser.GameObjects.Sprite | null; half: number; piece?: ShopDecorView }>();
  /** The Decoration shop (world/decorShop.ts): its hut and the Decorator. */
  private hut?: DecorHutView; decorator?: DecoratorView; private shopLooked = false; private shopGone = false;
  private marker?: Phaser.GameObjects.Graphics;
  // camera gesture state
  private drag = { down: false, moved: 0, vx: 0, vy: 0, startT: 0, pinch: 0, uiCapture: false };
  stats = { visible: 0, total: 0, agents: 0, fps: 0 };

  constructor() { super('World'); }

  // ---------------------------------------------------------------- coordinates
  toWorld(u: number, v: number): Pt { return worldPoint(this.size, u, v); }
  /** Territory rectangle in world space; edges on the content border extend to the map edge. */
  regionRect(reg: [number, number, number, number]) {
    const a = this.toWorld(reg[0], reg[1]), b = this.toWorld(reg[2], reg[3]);
    return { x0: reg[0] <= 0 ? 0 : a.x, y0: reg[1] <= 0 ? 0 : a.y, x1: reg[2] >= 1 ? this.size.w : b.x, y1: reg[3] >= 1 ? this.size.h : b.y };
  }

  private stationGround = new Map<string, Obstacle[]>();
  private arcade!: ArcadeView;
  private places!: Places; private sign?: TownSign;
  private shows: DisplayView[] = []; private cardArt = false;
  private cart?: CartView;
  private merchant!: EggCartView; private corner?: FestCorner;
  private sky!: SkyView;
  private sceneLamps: Lamp[] = [];
  /** Clouds over locked land end above the carts that stand just below it, so the whole cart and its smoke can be seen. */
  private cloudRect(r: Rect): Rect {
    const carts = [...(this.places.cart ? [this.places.cart] : []), this.places.shop].map(p => this.toWorld(p.u, p.v)).filter(p => p.y > r.y1 && p.x > r.x0 && p.x < r.x1);
    return { ...r, y1: Math.min(r.y1, ...carts.map(p => p.y - CART_TOP - CLOUD_REACH)) };
  }
  visitor?: VisitorView;
  private echo?: EchoEgg; private echoAsked = false;
  /** The egg nobody speaks of (data/fractal.ts). It comes by itself, also while the player looks. */
  private lookForEcho(): void {
    if (this.echoAsked || !echoShows(game.state, this.biome.id)) return; this.echoAsked = true;
    const d = FRACTAL.egg.at[this.places.wide ? 'large' : 'small'], born = this.bornAt;
    withEchoArt(this, () => { if (this.echo || !this.sys.isActive() || this.bornAt !== born) return; this.echo = new EchoEgg(this, this.hatchery.x + d.x, this.hatchery.y + d.y, this.reduce); this.echo.on('pointerup', () => this.wasTap() && this.select({ kind: 'echo' })); });
  }
  private landClouds: LandClouds[] = [];
  private turning = false;
  /** Locked land at the last build, as biome:land. Kept over a restart to know what was just bought. */
  private lockedLand = new Set<string>();

  preload(): void {
    this.reduce = loadSettings().reduceMotion;
    this.places = placesOf(game.biome, isWide(game.state, game.biome)); this.biome = this.places.def;
    dropOtherGround(this, this.biome.tiles);
    for (const t of tileKeys(this.biome.tiles)) if (!this.textures.exists(t.key)) this.load.image(t.key, t.url);
    queueWinterArt(this); queueLandEggs(this); queueWater(this); queueAdvArt(this);
    dropOtherDecorShop(this, this.biome.id); if (this.places.wide) queueDecorShop(this, this.biome.id, Object.values(decorIn(game.state, this.biome.id).placed));
    const art = this.stationArt();
    for (const k of Object.keys(PIXEL_STATION_ART)) if (!art.has(k) && this.textures.exists(k)) { this.anims.remove(`a_${k}`); this.textures.remove(k); }   // another biome's stations
    for (const [k, a] of art) if (!this.textures.exists(k)) {
      if (a.frames && a.size) this.load.spritesheet(k, a.url, { frameWidth: a.size[0], frameHeight: a.size[1] }); else this.load.image(k, a.url);
    }
    queueKeys(this, [...new Set([...biomeKeys(this.biome), ...ADDON_KEYS, ...FX, ...WORLD_SFX,
      ...Object.values(decorIn(game.state, this.biome.id).placed).map(id => decorDef(id)?.prop ?? '').filter(Boolean)])]);
    this.artAsked = new Set([...this.artNeeded(), EGG_SHOP.seller]);
    dropOtherPets(this, [...this.artAsked]);
    queuePixelPets(this, [...this.artAsked]);
    queuePixelEggs(this); queueArcadeArt(this); if (this.places.wide) { queueDisplayArt(this); queueStage(this, this.biome.id); } queueKitchenArt(this);
    if (!this.textures.exists('px_incubator')) this.load.image('px_incubator', 'assets/mochi_hollow/world/sprout_meadow/props/egg_incubator.png');
  }

  /** Drawn station pictures this biome can show, and the building site. */
  private stationArt(): Map<string, StationArt> {
    const keys = this.biome.territories.flatMap(t => t.plots.flatMap(p => workstationDef(p.station).stages.map(x => x.texture)));
    return new Map([...keys, 'px_st_construction'].flatMap(k => PIXEL_STATION_ART[k] ? [[k, PIXEL_STATION_ART[k]] as const] : []));
  }

  create(): void {
    this.size = { id: this.places.wide ? 'large' : 'small', ...this.places.size };
    this.show = null; this.stageView = undefined; this.stageAt = null; this.showComing = false; this.showNight = 0; this.bornAt = this.time.now;
    this.cardArt = false; this.echo = undefined; this.echoAsked = false;
    this.turning = false; this.stations.clear(); this.agents.clear(); this.spots = []; this.rewarded.clear(); this.nextSound = { any: 0, coin: 0, gather: 0 };
    preparePixelArt(this, [...this.artAsked]); crispKitchenArt(this); crispWinterArt(this); crispLandEggs(this); crispAdvArt(this); crispDecorShop(this);
    this.hut = undefined; this.decorator = undefined; this.shopLooked = false; this.shopGone = false;
    setSnowy(this, fest(game.state) !== null);
    for (const [k, a] of this.stationArt()) {
      this.textures.get(k).setFilter(Phaser.Textures.FilterMode.NEAREST);
      const look = snowed(this, k);
      if (a.frames && !this.anims.exists(`a_${look}`)) this.anims.create({ key: `a_${look}`, frames: this.anims.generateFrameNumbers(look, { start: 0, end: a.frames - 1 }), frameRate: 5, repeat: -1 });
    }
    for (const k of FX) if (!this.anims.exists(`a_${k}`) && this.textures.exists(k))
      this.anims.create({ key: `a_${k}`, frames: this.anims.generateFrameNumbers(k, { start: 0, end: 7 }), frameRate: 12 });

    const s = game.state, b = s.biomes[this.biome.id];
    const hub = this.toWorld(this.biome.hatchery.u, this.biome.hatchery.v);
    const plots = this.biome.territories.flatMap(t => t.plots.map(p => ({ ...p, t })));
    const spots = this.biome.territories.flatMap(t => t.spots.map((sp, i) => ({ ...sp, i, t })));
    const anchors = [...plots.map(p => this.toWorld(p.u, p.v)), ...spots.map(sp => this.toWorld(sp.u, sp.v))];

    this.sky = new SkyView(this, this.size, this.reduce);   // first: it also makes the soft glow the snow uses
    startLights(this, this.reduce);
    const tree = isSnowy() ? festSpot(this.biome.id, this.places.wide) : null;
    // ground, paths, scenery
    const L = this.places, stage = L.concert ? this.toWorld(L.concert.u, L.concert.v) : null, more = [L.arcade, ...(L.cart ? [L.cart] : []), L.shop, ...L.displays, ...(L.sign ? [L.sign] : [])], roadPts = roadsOf(this.biome.id, this.size).flatMap(r => evenly(r.way, 40));
    const built = buildWorld(this, this.biome, this.size, [...anchors, ...more.map(p => this.toWorld(p.u, p.v))], hub, roadPts, stage ? { x0: stage.x - CONCERT.w / 2, x1: stage.x + CONCERT.w / 2, y0: stage.y - CONCERT.h / 2, y1: stage.y + CONCERT.h / 2 } : undefined);
    this.culler = new Culler();
    // keep decoration spots free of random scenery
    this.decor.clear(); this.marker = undefined;
    const clearings = [...decorSlots(this.biome.id, this.places.wide), ...more, ...(tree ? [tree] : [])].map(d => this.toWorld(d.u, d.v));
    const hutSpot = this.places.wide ? shopSite(this.biome.id) : undefined, hutAt = hutSpot ? this.toWorld(hutSpot.u, hutSpot.v) : null;   // the Decoration shop's place: kept free whether it is built yet or not
    const inClearing = (x: number, y: number) => clearings.some(c => Math.hypot(c.x - x, (c.y - y) * 1.4) < 120) || (!!hutAt && Math.abs(x - hutAt.x) < 240 && y > hutAt.y - 175 && y < hutAt.y + 100) || (!!stage && Math.abs(x - stage.x) < CONCERT.w / 2 + 60 && y > stage.y - CONCERT.h / 2 && y < stage.y + CONCERT.h / 2 + 130);
    // and off the names under stations, carts and machines
    const names = [...[...plots, ...more].map(d => this.toWorld(d.u, d.v)), ...(hutAt ? [hutAt] : [])], gone: Pt[] = [];
    const onName = (o: Phaser.GameObjects.Image) => { const r = o.getBounds(); return names.some(n => r.right > n.x - 130 && r.x < n.x + 130 && r.bottom > n.y + 24 && r.y < n.y + 84); };
    // and away from the warming eggs
    const onEggs = (o: Phaser.GameObjects.Image) => { const r = o.getBounds(); return boxesTouch({ x0: r.x, y0: r.y, x1: r.right, y1: r.bottom }, { x0: hub.x + EGG_ZONE.x0, y0: hub.y + EGG_ZONE.y0, x1: hub.x + EGG_ZONE.x1, y1: hub.y + EGG_ZONE.y1 }); };
    // and off the roads that visitors walk in on
    for (const p of built.placed) {
      const o = p.obj as Phaser.GameObjects.Image;
      if (o.depth > 0 && (inClearing(o.x, o.y) || onName(o) || onEggs(o) || onRoad(roadPts, o.x, o.y, o.displayWidth * (p.detail ? 0.8 : 0.6), o.displayHeight))) { gone.push({ x: o.x, y: o.y }); o.destroy(); } else this.culler.add(p);
    }
    this.nav = new NavGrid(this.size.w, this.size.h);
    built.obstacles.filter(o => !inClearing(o.x, o.y + 12) && !gone.some(g => Math.abs(g.x - o.x) < 30 && Math.abs(g.y - o.y) < 40)).forEach(o => this.nav.mark(o));
    this.nav.blockOutside(250, 380, this.size.w - 250, this.size.h - 250);

    paintRoads(this, this.biome, this.size, this.nav).forEach(p => { this.culler.add(p); built.placed.push(p); }); this.visitor = undefined;

    this.sceneLamps = built.placed.flatMap(p => { const im = p.obj as Phaser.GameObjects.Image; return im.active && LAMP_PROP.test(im.texture?.key ?? '') ? orPlain(lightsOf(im.texture.key, im.x, im.y, im.scaleX, im.flipX), { x: im.x, y: im.y - im.displayHeight * 0.45, r: 105 }) : []; });

    // rest/play/sleep spots (props) in every territory; locked ones are hidden by clouds
    for (const sp of spots) {
      const p = this.toWorld(sp.u, sp.v); p.y += spotDrop(this.biome.id, sp.v);
      const im = this.add.image(p.x, p.y, snowed(this, sp.prop)).setOrigin(0.5, 232 / 256).setDepth(p.y);
      const big = sp.prop.includes('hot_spring') ? 0.85 : 0.5;
      im.setScale(big * WORLD_SCALE); drifts(this, p.x, p.y, 110 * big * WORLD_SCALE);
      const water = addWater(this, im, sp.prop, this.reduce);
      for (const obj of water ? [im, water] : [im]) this.culler.add({ obj, x: p.x, y: p.y - 60, r: 160, detail: false });
      this.nav.mark(footprint(p.x, p.y, PROP_BASE * big * WORLD_SCALE));
      this.spots.push({ id: `${sp.t.id}:${sp.i}`, kind: sp.kind as Activity, x: p.x, y: p.y, taken: new Set() });
    }

    // stations on plots
    for (const p of plots) {
      const at = this.toWorld(p.u, p.v);
      const v = new StationView(this, at.x, at.y, p.id, p.station);
      this.stations.set(p.id, v);
      this.stationGround.set(p.id, []);
      v.on('pointerup', () => this.wasTap() && this.select({ kind: 'station', plot: p.id }));
    }
    this.corner = undefined;
    if (tree) {
      const c = this.toWorld(tree.u, tree.v), corner = this.corner = new FestCorner(this, c.x, c.y, this.reduce);
      for (const [dx, r] of [[0, 90], [-128, 42], [124, 46]]) this.nav.mark(footprint(c.x + dx, c.y, r));
      corner.on('pointerup', () => this.wasTap() && this.select({ kind: 'fest' }));
    }
    this.hatchery = new HatcheryView(this, hub.x, hub.y);
    this.nav.mark(footprint(hub.x, hub.y, 80));
    this.nav.blockRect(hub.x + EGG_NO_WALK.x0, hub.y + EGG_NO_WALK.y0, hub.x + EGG_NO_WALK.x1, hub.y + EGG_NO_WALK.y1);
    this.hatchery.on('pointerup', () => this.wasTap() && this.select({ kind: 'hatchery' }));
    const home = this.toWorld(L.arcade.u, L.arcade.v); this.arcade = new ArcadeView(this, home.x, home.y, this.reduce);
    this.nav.mark(footprint(home.x, home.y, 125)); this.arcade.on('pointerup', () => this.wasTap() && this.select({ kind: 'arcade' }));
    this.arcade.setVisible(this.landOpen(home.x, home.y));   // under the clouds of a locked land it waits unseen

    this.shows = L.displays.map((spot, no) => {
      const at = this.toWorld(spot.u, spot.v), v = new DisplayView(this, at.x, at.y, no, this.reduce); this.nav.mark(footprint(at.x, at.y, 125));
      v.on('pointerup', () => this.wasTap() && this.select({ kind: 'display', no })); return v;
    });
    // the concert stage: Mochi walk around it, the ground in front stays open for the crowd
    if (stage && this.textures.exists(stageKey(this.biome.id))) { const sv = this.stageView = new StageView(this, stage.x, stage.y, this.biome.id), pw = sv.pic.width, ph = sv.pic.height;
      // a tap on the stage shows the band's poster (owner, 2026-12-21); the Mochi in front of it are tapped first
      sv.pic.setInteractive({ hitArea: new Phaser.Geom.Rectangle(pw * 0.12, ph * 0.22, pw * 0.76, ph * 0.76), hitAreaCallback: Phaser.Geom.Rectangle.Contains, useHandCursor: true }).on('pointerup', () => this.wasTap() && this.select({ kind: 'poster' }));
      this.stageAt = { x: stage.x, y: stage.y + STAGE.feet };
      // nobody walks where the stage and its speakers stand, in any biome and at any time: a Mochi there looked as if it stood under a speaker (owner, 2026-12-21)
      const half = sv.pic.displayWidth / 2 + STAGE.keep.side; this.nav.blockRect(stage.x - half, this.stageAt.y - sv.pic.displayHeight - STAGE.keep.back, stage.x + half, this.stageAt.y + STAGE.keep.front); }
    this.sign = undefined;
    if (L.sign) { const at = this.toWorld(L.sign.u, L.sign.v), v = this.sign = new TownSign(this, at.x, at.y); this.nav.mark(footprint(at.x, at.y, 70)); v.on('pointerup', () => this.wasTap() && this.select({ kind: 'town' })); }
    this.cart = undefined;
    const stall = L.cart;
    if (stall) {
      const c = this.toWorld(stall.u, stall.v);
      this.cart = new CartView(this, c.x, c.y, this.biome.id);
      this.nav.mark(footprint(c.x, c.y, 110));
      this.cart.on('pointerup', () => this.wasTap() && this.select({ kind: 'cart' }));
    }

    const m = this.toWorld(L.shop.u, L.shop.v);
    this.merchant = new EggCartView(this, m.x, m.y, EGG_SHOP.seller);
    this.nav.mark(footprint(m.x, m.y, 110));
    this.merchant.on('pointerup', () => this.wasTap() && this.select({ kind: 'eggs' }));

    // locked land: dark clouds + sign, blocked for walking; land bought a moment ago is uncovered
    const wasLocked = this.lockedLand;
    this.lockedLand = new Set(this.biome.territories.filter(t => !b.territories.includes(t.id)).map(t => `${this.biome.id}:${t.id}`));
    this.landClouds = [];
    let uncovered: Pt | undefined;
    const lockedRects = this.biome.territories.filter(t => !b.territories.includes(t.id)).map(t => ({ id: t.id, ...this.regionRect(t.region) }));
    for (const t of this.biome.territories) {
      const r = this.regionRect(t.region), id = `${this.biome.id}:${t.id}`;
      if (!this.lockedLand.has(id)) {
        if (!wasLocked.has(id)) continue;
        const clouds = new LandClouds(this, this.cloudRect(r), this.size, [], this.reduce);
        this.landClouds.push(clouds); uncovered = { x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2 };
        this.time.delayedCall(500, () => clouds.part());
        continue;
      }
      this.nav.blockRect(r.x0, r.y0, r.x1, r.y1);
      this.landClouds.push(new LandClouds(this, this.cloudRect(r), this.size, lockedRects.filter(x => x.id !== t.id), this.reduce));
      const cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
      const sign = this.add.container(cx, cy).setDepth(LAND_CLOUD_DEPTH + 100);
      const board = this.add.graphics();
      board.fillStyle(C.cream, 1).fillRoundedRect(-190, -70, 380, 140, 28).lineStyle(5, C.plum, 1).strokeRoundedRect(-190, -70, 380, 140, 28);
      const t1 = this.add.text(0, -28, `🔒 ${t.name}`, { fontFamily: FONT.display, fontSize: '36px', color: CSS.plum, fontStyle: 'bold' }).setOrigin(0.5);
      const t2 = this.add.text(0, 26, tr`Town Lv ${t.biomeLevel} · ${withCoin(sale(s, t.cost))}`, { fontFamily: FONT.body, fontSize: '26px', color: CSS.shadow, fontStyle: 'bold' }).setOrigin(0.5);
      fitText(t1, { w: 340, h: 50 }); fitText(t2, { w: 340, h: 40 });
      sign.add([board, t1, t2]).setSize(380, 140).setInteractive({ useHandCursor: true });
      sign.on('pointerup', () => this.wasTap() && this.select({ kind: 'land', id: t.id }));
    }

    // Mochi
    for (const m of residents(s, this.biome.id)) if (!isAway(s, m.uid)) this.spawnAgent(m, this.anywhere());

    this.setupCamera(uncovered ?? hub);
    this.refreshViews(true);
    game.on('changed', this.onChanged, this);
    game.on('hatched', this.onHatched, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { game.off('changed', this.onChanged, this); game.off('hatched', this.onHatched, this); this.show?.destroy(); });
    if (isSnowy()) { this.scene.launch('Snow'); this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scene.stop('Snow')); }
    music.place(this.biome.id);
    tidySoon(this.game, () => this.inShow || !!(this.scene.get('Hud') as unknown as { modal?: unknown }).modal);   // the painting of the title screen is not needed now
    if (!this.scene.isActive('Hud')) this.scene.launch('Hud'); else this.scene.get('Hud').events.emit('world-ready');
    this.cameras.main.fadeIn(300, 0xff, 0xf5, 0xdf);
  }

  // ---------------------------------------------------------------- agents
  agentWorld: AgentWorld = {
    nav: undefined as unknown as NavGrid,
    simNow: () => game.state.clock.simNow,
    seatFor: (a, act) => this.seatFor(a, act),
    wanderPoint: p => this.wanderPoint(p),
    sight: (a, last) => this.sight(a, last),
    builds: a => this.builds(a),
    readSpot: (a, last) => this.readSpot(a, last),
    fx: (k, x, y, o) => this.fx(k, x, y, o),
    reduceMotion: false,
  };

  /** Art asked for since this world opened. Only Mochi that live here or are warming are loaded, not the whole roster. */
  private artAsked = new Set<string>();
  private artNeeded(): string[] {
    const s = game.state, at = this.biome.id, art = (m: { tier: number; index: number }) => speciesFor(at, m.tier, m.index).art;
    return [...new Set([...[...residents(s, at), ...s.biomes[at].hatchery.slots.filter(x => x !== null)].map(art), ...cardPets((s.cards.shows?.[at] ?? []).flatMap(x => x ?? []))])];
  }
  /** Load art for new eggs in the background; `then` runs once when it is ready. */
  private loadArt(ids: string[], then: () => void): void {
    const want = ids.filter(id => !this.artAsked.has(id));
    if (!want.length) return;
    want.forEach(id => this.artAsked.add(id));
    const done = () => { preparePixelArt(this, want); then(); };
    if (want.every(id => petReady(this, id))) { done(); return; }
    queuePixelPets(this, want);
    this.load.once(Phaser.Loader.Events.COMPLETE, done);
    if (!this.load.isLoading()) this.load.start();
  }
  private artReady(m: { tier: number; index: number }): boolean { return petReady(this, speciesFor(this.biome.id, m.tier, m.index).art); }

  spawnAgent(m: Mochi | { uid: string; seed: number; tier: number; index: number; ghost: true }, at: Pt): MochiAgent {
    this.agentWorld.nav = this.nav; this.agentWorld.reduceMotion = this.reduce;
    const art = speciesFor(this.biome.id, m.tier, m.index).art;
    const a = new MochiAgent(this, this.agentWorld, { uid: m.uid, seed: m.seed, art, tier: m.tier, ghost: 'ghost' in m, reader: isReader(m.index) }, this.nav.nearestOpen(at), MOCHI_SCALE, tierColor(m.tier));
    a.view.on('pointerup', () => { if (!this.wasTap()) return; if (this.show?.crowd) this.show.tap(a); else if (!a.info.ghost) this.select({ kind: 'mochi', uid: m.uid }); });   // at a concert a tap is hearts
    this.agents.set(m.uid, a); this.show?.join(a);
    return a;
  }

  private seatFor(a: MochiAgent, act: Activity): Seat | null {
    for (const sp of this.spots) sp.taken.delete(a.info.uid);
    const s = game.state, rnd = Phaser.Math.RND;
    if (act === 'work') {
      let home = s.mochi[a.info.uid]?.home ?? null;
      if (a.info.ghost) {
        const built = [...this.stations.entries()].filter(([p]) => (s.biomes[this.biome.id].stations[p]?.level ?? 0) > 0);
        home = built.length ? `${this.biome.id}:${built[a.info.seed % built.length][0]}` : null;
      }
      if (!home) {
        // jobless Mochi help build: go to the site they were recorded on
        const b = s.biomes[this.biome.id];
        if (b.hatchery.timer?.builders?.includes(a.info.uid)) {
          const i = b.hatchery.timer.builders.indexOf(a.info.uid);
          const [dx, dy] = HATCHERY_SEATS[i % HATCHERY_SEATS.length]; return { x: this.hatchery.x + dx, y: this.hatchery.y + dy, action: 'craft' };
        }
        for (const [plot, v] of this.stations) {
          const t = b.stations[plot]?.timer;
          if (t?.builders?.includes(a.info.uid)) return { ...v.seat(t.builders.indexOf(a.info.uid) + 2), action: 'craft', stationId: plot };
        }
        return null;
      }
      const plot = home.split(':')[1], v = this.stations.get(plot);
      if (!v) return null;
      const crew = [...this.agents.values()].filter(x => (x.info.ghost ? null : s.mochi[x.info.uid]?.home) === home || (x === a)).map(x => x.info.uid).sort();
      const seat = v.seat(Math.max(0, crew.indexOf(a.info.uid)) + (a.info.ghost ? a.info.seed % 7 : 0));
      return { ...seat, action: v.def.action, motion: v.def.motion, fx: v.def.fx, stationId: plot };
    }
    const open = this.spots.filter(sp => sp.kind === act && this.landOpen(sp.x, sp.y));
    if (!open.length) return null;
    const sp = open.sort((x, y) => x.taken.size - y.taken.size || rnd.frac() - 0.5)[0];
    const n = sp.taken.size; sp.taken.add(a.info.uid);
    if (act === 'rest' && n < 4) {
      // inside the pool, behind its front rim
      return { x: sp.x + [-34, 34, -10, 14][n] * WORLD_SCALE, y: sp.y - [44, 44, 62, 30][n] * WORLD_SCALE, depth: sp.y - 1, inside: true };
    }
    const ang = (a.info.seed % 360) * Math.PI / 180 + n * 0.9, rad = (act === 'sleep' && n === 0 ? 0 : 70 + (n % 3) * 26) * WORLD_SCALE;
    return { x: sp.x + Math.cos(ang) * rad, y: sp.y + 20 + Math.sin(ang) * rad * 0.5, depth: act === 'sleep' && n === 0 ? sp.y + 1 : undefined };
  }

  private landOpen(x: number, y: number): boolean {
    const b = game.state.biomes[this.biome.id];
    return this.biome.territories.some(t => b.territories.includes(t.id) && (() => { const r = this.regionRect(t.region); return x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1; })());
  }

  /** Somewhere on the player's land: Mochi are spread over the whole map when it opens. */
  private anywhere(): Pt {
    for (let i = 0; i < 60; i++) { const p = { x: Phaser.Math.Between(300, this.size.w - 300), y: Phaser.Math.Between(480, this.size.h - 300) }; if (this.nav.isOpen(p.x, p.y) && this.landOpen(p.x, p.y)) return p; }
    return this.wanderPoint(this.hatchery);
  }
  /** Where a strolling Mochi goes next (owner, 2026-12-22: "natural movement and desires"): what this Mochi itself feels like.
   *  Its tastes are its own (game/daytime.ts): a decoration it likes, the eggs, its friend, its own quiet spot, or a corner of town a little way off.
   *  "Beside" is a step away, never on top: decorations and the hatchery are solid for walking anyway. */
  private sight(a: MochiAgent, last?: Sight): Sight {
    const seed = a.info.seed, decor = [...this.decor.entries()], pal = this.friendOf(a);
    const beside = (c: Pt, half: number, near = 70, far = 130): Pt => this.beside(c, half, near, far);
    const can: Desire[] = ['roam', 'spot', 'eggs', ...(decor.length ? ['decor' as const] : []), ...(pal ? ['friend' as const] : [])];
    const kind = pickDesire(tastes(seed).like, Math.random(), can, last?.kind);
    if (kind === 'decor') {
      // mostly one of its two favourites; not the one it has just left, and not one where three Mochi already stand
      const crowd = (im: Pt) => { let n = 0; for (const x of this.agents.values()) if (x !== a && x.strolls && Math.hypot(x.x - im.x, x.y - im.y) < 200) n++; return n; };
      const all = decor.map(([id, d]) => ({ id, im: d.im, like: liking(seed, id) })).sort((p, q) => q.like - p.like);
      const free = all.filter(o => o.id !== last?.id && crowd(o.im) < 3);
      if (free.length) {   // with every decoration busy it goes to see a corner of town instead: none is ever mobbed
        const pick = free[Math.floor(Math.random() * (Math.random() < 0.65 ? Math.min(2, free.length) : free.length))], at = { x: pick.im.x, y: pick.im.y - 20 };
        return { ...beside(at, pick.im.displayWidth * 0.3), look: at, kind, id: pick.id };
      }
    }
    if (kind === 'eggs') { const at = { x: this.hatchery.x, y: this.hatchery.y }; return { ...beside(at, 110), look: at, kind }; }
    if (kind === 'friend' && pal) {
      const p = { x: pal.x + (Math.random() < 0.5 ? -1 : 1) * Phaser.Math.Between(64, 90), y: pal.y + Phaser.Math.Between(-8, 14) };
      return { ...(this.nav.isOpen(p.x, p.y) ? p : beside(pal, 0, 60, 90)), look: { x: pal.x, y: pal.y }, who: pal, kind };
    }
    if (kind === 'spot') return this.ownSpot(seed);
    // a corner of town a little way off: over a few walks it sees all of it
    for (let i = 0; i < 30; i++) {
      const ang = Phaser.Math.FloatBetween(0, Math.PI * 2), d = Phaser.Math.Between(380, 1000), p = { x: a.x + Math.cos(ang) * d, y: a.y + Math.sin(ang) * d * 0.8 };
      if (p.x > 300 && p.x < this.size.w - 300 && p.y > 480 && p.y < this.size.h - 300 && this.nav.isOpen(p.x, p.y) && this.landOpen(p.x, p.y)) return { ...p, kind: 'roam' };
    }
    return { ...this.anywhere(), kind: 'roam' };
  }
  /** A step away from something, never on top of it. */
  private beside(c: Pt, half: number, near = 70, far = 130): Pt {
    for (let i = 0; i < 24; i++) {
      const ang = Phaser.Math.FloatBetween(0, Math.PI * 2), d = half + Phaser.Math.Between(near, far), p = { x: c.x + Math.cos(ang) * d * 1.25, y: c.y + Math.sin(ang) * d * 0.7 + 10 };
      if (this.nav.isOpen(p.x, p.y)) return p;
    }
    return this.nav.nearestOpen({ x: c.x, y: c.y + half + 90 });
  }
  /** A Mochi's own quiet place: always the same one, wherever the town leaves room for it. */
  private ownSpot(seed: number): Sight {
    for (let i = 0; i < 40; i++) { const p = { x: 300 + liking(seed, `spot x ${i}`) * (this.size.w - 600), y: 480 + liking(seed, `spot y ${i}`) * (this.size.h - 780) }; if (this.nav.isOpen(p.x, p.y) && this.landOpen(p.x, p.y)) return { ...p, kind: 'spot' }; }
    return { ...this.wanderPoint(this.hatchery), kind: 'spot' };
  }
  /** Where ReaderGecko reads next (owner, 2026-12-22): beside a decoration with water or a wind chime, a step away and never on it; another one than last time when the town has two.
   *  A town without any: his own quiet place. */
  private readSpot(a: MochiAgent, last?: Sight): Sight {
    const calm = [...this.decor.entries()].filter(([, d]) => d.water || readsBeside(d.id)), other = calm.filter(([slot]) => slot !== last?.id), from = other.length ? other : calm;
    if (!from.length) return this.ownSpot(a.info.seed);
    const [slot, d] = from[Math.floor(Math.random() * from.length)], at = { x: d.im.x, y: d.im.y - 20 };
    return { ...this.beside(at, d.im.displayWidth * 0.3), look: at, kind: 'decor', id: slot };
  }
  /** Is this Mochi one of the builders of the hatchery or of a building right now? ReaderGecko puts his book down for it. */
  private builds(a: MochiAgent): boolean {
    const b = game.state.biomes[this.biome.id], uid = a.info.uid;
    return !!b.hatchery.timer?.builders?.includes(uid) || Object.values(b.stations).some(st => st.timer?.builders?.includes(uid));
  }
  /** The Mochi this one likes best among those living here: always the same one. Null while that friend is walking, asleep, at a concert or in a pool. */
  private friendOf(a: MochiAgent): MochiAgent | null {
    let best: MochiAgent | null = null, top = -1;
    for (const x of this.agents.values()) { if (x === a || x.info.ghost) continue; const l = liking(a.info.seed, x.info.uid); if (l > top) { top = l; best = x; } }
    return best && best.activity !== 'travel' && best.activity !== 'sleep' && !best.atShow && this.nav.isOpen(best.x, best.y) ? best : null;
  }
  wanderPoint(near: Pt): Pt {
    for (let i = 0; i < 40; i++) {
      const p = { x: near.x + Phaser.Math.Between(-520, 520), y: near.y + Phaser.Math.Between(-220, 260) };
      if (this.nav.isOpen(p.x, p.y)) return p;
    }
    return this.nav.nearestOpen(near);
  }

  fx(key: string, x: number, y: number, o: { scale?: number; rise?: number; depth?: number; tint?: number } = {}): void {
    if (!this.cameras.main.worldView.contains(x, y)) return;
    const sp = this.add.sprite(x, y, key, 0).setScale(o.scale ?? 1).setDepth(o.depth ?? 9e5);
    if (o.tint) sp.setTint(o.tint);
    if (this.anims.exists(`a_${key}`)) sp.play(`a_${key}`);
    this.tweens.add({ targets: sp, y: y - (o.rise ?? 40), alpha: { from: 1, to: 0 }, duration: 900, ease: 'Quad.Out', onComplete: () => sp.destroy() });
  }

  /** "+12" and a small picture of what was earned, floating up from a Mochi's head. */
  private rewardPop(x: number, y: number, amount: number, item: string | null): void {
    const t = this.add.text(0, 0, item ? `+${num(amount)}` : `+${withCoin(amount)}`, { fontFamily: FONT.body, fontSize: '26px', fontStyle: 'bold', color: item ? CSS.mochi : '#8a5a14', stroke: CSS.cream, strokeThickness: 6 }).setOrigin(0.5);
    const c = this.add.container(x, y, [t]).setDepth(9e5);
    if (item && this.textures.exists(iconKey(item))) { t.setX(-18); c.add(this.add.image(t.width / 2 + 4, 0, iconKey(item)).setScale(0.62)); }
    if (!this.reduce) this.tweens.add({ targets: c, y: y - 58, duration: 1400, ease: 'Quad.Out' });
    this.tweens.add({ targets: c, alpha: 0, delay: 800, duration: 600, onComplete: () => c.destroy() });
  }
  /** Soft reward sounds: far apart enough to stay pleasant with a hundred Mochi, and never both at once. */
  private rewardSound(kind: 'coin' | 'gather'): void {
    const now = this.time.now, key = `mh_k_${kind}`;
    if (now < this.nextSound.any || now < this.nextSound[kind]) return;
    this.nextSound.any = now + 700; this.nextSound[kind] = now + Phaser.Math.Between(1800, 3200);
    sfx(this, key, kind === 'coin' ? 0.16 : 0.2, 'gather', Phaser.Math.Between(-120, 120));
  }
  private nextSound = { any: 0, coin: 0, gather: 0 };

  // ---------------------------------------------------------------- state sync
  private onChanged(): void { this.refreshViews(true); }

  private onHatched(m: Mochi): void {
    if (m.biome !== this.biome.id || this.agents.has(m.uid) || !this.artReady(m)) return;   // late art: refreshViews adds it
    const a = this.spawnAgent(m, { x: this.hatchery.x, y: this.hatchery.y + 90 });
    a.view.cheer();
    this.fx('mh_fx_hatch_ring', a.x, a.y - 50, { scale: 2, rise: 0 });
  }

  /** Keep the walk grid in step with station levels, which grow while the map is open. */
  private refreshGround(): void {
    const b = game.state.biomes[this.biome.id];
    for (const [plot, v] of this.stations) {
      const want = stationObstacles(v.x, v.y, b.stations[plot]?.level ?? 0), have = this.stationGround.get(plot)!;
      if (want.length === have.length) continue;
      have.forEach(o => this.nav.unmark(o)); want.forEach(o => this.nav.mark(o));
      this.stationGround.set(plot, want);
    }
  }

  /** Everything that shines at night: the incubator, built stations, the pool, the machines and lanterns on open land. */
  private lampList(): Lamp[] {
    const s = game.state, b = s.biomes[this.biome.id], out: Lamp[] = [{ x: this.hatchery.x, y: this.hatchery.y - 90, r: 300 }];
    for (const [plot, v] of this.stations) if ((b.stations[plot]?.level ?? 0) > 0) out.push({ x: v.x, y: v.y - 60, r: v.def.id === 'mushroom_grove' ? 170 : 250, night: v.def.id === 'mushroom_grove' ? 0.45 : 1 }, ...v.lights());
    for (const sp of this.spots) if (sp.kind === 'rest') out.push({ x: sp.x + 30, y: sp.y - 70, r: 230 }, ...lightsOf('mh_b2_prop_hot_spring_pool', sp.x, sp.y, 0.85 * WORLD_SCALE));
    out.push(...this.arcade.lamps());
    for (const v of this.shows) out.push(...v.lamps());
    if (this.hut) out.push(...this.hut.lamps());
    for (const d of this.decor.values()) if (d.piece) out.push(...d.piece.lamps()); else if (LAMP_PROP.test(d.im.texture.key)) out.push(...orPlain(lightsOf(d.im.texture.key, d.im.x, d.im.y, d.im.scaleX), { x: d.im.x, y: d.im.y - 70, r: 200 }));
    if (this.corner) out.push({ x: this.corner.x, y: this.corner.y - 165, r: 250, day: 0.12, night: 0.9, sway: 0.1 });
    return [...out, ...this.sceneLamps].filter(l => this.landOpen(l.x, l.y));
  }

  refreshViews(full = false): void {
    if ((fest(game.state) !== null) !== isSnowy()) { if (!this.turning) { this.turning = true; this.time.delayedCall(200, () => this.scene.restart()); } return; }   // the fest begins or ends while playing
    const s = game.state, b = s.biomes[this.biome.id], now = s.clock.simNow, lv = biomeLevel(s, this.biome.id).level;
    for (const [plot, v] of this.stations) {
      const st = b.stations[plot];
      if (!st) { v.setVisible(false); continue; }
      v.setVisible(true);
      const need = workstationDef(st.type).unlock.biomeLevel;
      v.refresh(st, now, lv >= need ? 'ready' : 'locked', need, this.reduce);
    }
    this.hatchery.refresh(b.hatchery, now, this.reduce);
    const calls = machinesCalling(s), now4 = Math.floor(this.time.now / 4000);   // one after the other, four seconds each
    this.arcade.refresh(!machinesOpen(s) ? tr`${Math.min(MACHINES.needMochi, mochiCount(s))}/${MACHINES.needMochi} Mochi` : calls.length ? machineNote(s, calls[now4 % calls.length]) : '', calls.length > 0, this.reduce);
    this.sign?.refresh(townStage(s, this.biome.id) === 'ready', TOWN.level, this.reduce);
    this.refreshShows();
    const stall = cartStage(s, this.biome.id);
    const special = bestOffer(s, this.biome.id);
    this.merchant.refresh(special === null ? '' : eggName(special), soldOut(s, this.biome.id), this.reduce, m => void this.walkHome(m));
    if (stall !== 'none') this.cart?.refresh(stall, CART.level, 1 - ((s.kitchen.carts[this.biome.id] ?? now) - now) / CART.buildSec, canCookSomething(s, this.biome.id), this.reduce);
    this.sky.setHour(this.skyHour(hourAt(now)));
    // only a larger town has a stage, so only there a concert ever begins (owner)
    if (this.stageAt && this.places.wide && !this.show && !this.showComing && this.time.now - this.bornAt > CONCERT_PLAN.settle * 1000 && concertDue(s, this.biome.id, concertWish())) this.startConcert();
    this.refreshVisitor();
    if (this.refreshShop()) full = true;
    if (full) {
      this.refreshGround();
      this.refreshDecor();
      this.sky.setLamps(this.lampList());
      // homes may have changed: replan workers; add any Mochi missing a view
      this.loadArt(this.artNeeded(), () => this.refreshViews(true));
      for (const m of residents(s, this.biome.id)) if (!isAway(s, m.uid) && !this.agents.has(m.uid) && this.artReady(m)) this.spawnAgent(m, this.wanderPoint(this.hatchery));
      for (const [uid, a] of this.agents) if (!a.info.ghost && (!s.mochi[uid] || isAway(s, uid))) { a.destroy(); this.agents.delete(uid); }
      for (const a of this.agents.values()) if (a.activity === 'work' || a.activity === 'wander') a.replan();
    }
  }

  /** The card displays. Card pictures are fetched once a display stands here. */
  private refreshShows(): void {
    const s = game.state, at = this.biome.id, cards = this.shows.flatMap(v => shelfOf(s, at, v.no) ?? []).flatMap(c => cardOf(c ?? '') ?? []);
    if (cards.length && !this.cardArt && !this.load.isLoading()) { this.cardArt = queueCardArt(this); if (!this.cardArt) this.load.start(); }
    this.loadArt(cards.flatMap(c => c.art ?? []), () => this.refreshShows());
    for (const v of this.shows) { const shelf = shelfOf(s, at, v.no); v.refresh(displayStage(s, at, v.no), shelf, cardPets(shelf ?? []).every(id => petReady(this, id))); }
  }

  /** Someone walks in on a road, waits a while (ADV.stay) and goes home again. */
  private refreshVisitor(): void {
    const s = game.state, came = tickVisits(s, this.biome.id), v = visitHere(s, this.biome.id);
    if (this.visitor && !this.visitor.active) this.visitor = undefined;
    if (this.visitor && this.visitor.seed !== v?.seed) { void this.visitor.leave(); this.visitor = undefined; }
    if (v && !this.visitor) {
      const id = VISITORS[v.npc].art;
      if (!petReady(this, id)) { this.loadArt([id], () => undefined); return; }
      preparePixelArt(this, [id]);
      const all = roadsOf(this.biome.id, this.size), open = all.filter(r => r.way.slice(1).every(p => this.landOpen(p.x, p.y))), road = (open.length ? open : all)[v.road % (open.length || all.length)];
      this.visitor = new VisitorView(this, v, road, s.clock.simNow, this.reduce); this.visitor.on('pointerup', () => this.wasTap() && this.select({ kind: 'visitor' }));
    }
    if (came && v) { sfx(this, 'mh_sfx_discover', 0.5); this.scene.get('Hud').events.emit('visitor'); }
  }

  /** The Egg Merchant walks to the nearer side of the map and is gone. */
  private async walkHome(m: PixelMochi): Promise<void> {
    const right = m.x > this.size.w / 2, out = right ? this.size.w + 140 : -140, from = this.nav.nearestOpen({ x: m.x, y: m.y + 60 }), to = this.nav.nearestOpen({ x: right ? this.size.w - 270 : 270, y: from.y });
    await new Promise(r => this.time.delayedCall(1500, r));
    if (!m.active) return;
    const path = this.nav.find(from, to), last = path[path.length - 1] ?? from;
    const way = [from, ...path, { x: out, y: last.y }];
    await m.walkPath(way, this.reduce ? 60 : Math.max(85, paceOn(way)));
    if (m.active) m.destroy();
  }

  // ---------------------------------------------------------------- the Decoration shop
  /** Fetches shop pictures that are not here yet; the map is drawn again when they have come. */
  private shopAsked = new Set<string>();
  private shopArt(ids: string[]): void {
    const key = ids.join(); if (this.shopAsked.has(key)) return; this.shopAsked.add(key);   // asked once: a picture that cannot come is not asked for again and again
    if (!queueDecorShop(this, this.biome.id, ids)) return;
    this.load.once(Phaser.Loader.Events.COMPLETE, () => { crispDecorShop(this); this.refreshViews(true); }); if (!this.load.isLoading()) this.load.start();
  }
  /** The road the Decorator takes: from the edge of the map along the nearest open road, then over to his place at the hut. */
  private shopWay(to: Pt): Pt[] {
    const all = roadsOf(this.biome.id, this.size), open = all.filter(r => r.way.slice(1).every(p => this.landOpen(p.x, p.y))), far = (p: Pt) => Math.hypot(p.x - to.x, p.y - to.y);
    let best: { way: Pt[]; i: number } | undefined;
    for (const r of open.length ? open : all) for (let i = 1; i < r.way.length; i++) if (!best || far(r.way[i]) < far(best.way[best.i])) best = { way: r.way, i };
    if (!best) return [{ x: -140, y: to.y }, to];
    const off = this.nav.nearestOpen(best.way[best.i]), end = this.nav.nearestOpen(to);
    return [...best.way.slice(0, best.i + 1), off, ...this.nav.find(off, end), end];
  }
  /** The hut stands once it is built. The Decorator is there as long as he has something to sell: sold out, he walks home and a sign hangs at the hut;
   * with new things he walks in again. True when the hut was put up just now, so the map around it has to be drawn again. */
  private refreshShop(): boolean {
    const s = game.state, at = this.biome.id, live = this.shopLooked; this.shopLooked = true;
    const site = this.places.wide && shopBuilt(s, at) ? shopSite(at) : undefined; if (!site) return false;
    if (!this.textures.exists(hutKey(at))) { this.shopLooked = live; this.shopArt([]); return false; }
    const slots = restock(s, at), left = slots.filter(x => 'id' in x).length, due = slots.flatMap(x => 'until' in x && x.until > s.clock.simNow ? [x.until] : []), gone = left === 0;
    const note = left ? tr`${left} for sale` : due.length ? tr`New in ${duration(Math.min(...due) - s.clock.simNow)}` : tr('Every decoration found!');
    let built = false;
    if (!this.hut) {
      const p = this.toWorld(site.u, site.v), hut = this.hut = new DecorHutView(this, p.x, p.y, at), who = this.decorator = new DecoratorView(this, this.reduce); built = true;
      this.nav.mark(footprint(p.x, p.y, DecorHutView.half));
      hut.on('pointerup', () => this.wasTap() && this.select({ kind: 'decorShop' })); who.on('pointerup', () => this.wasTap() && this.select({ kind: 'decorShop' }));
      const stand = this.nav.nearestOpen(hut.stand);
      if (!gone) { if (live) { const way = this.shopWay(stand); who.come(way, Math.max(85, paceOn(way))); } else who.stand(stand); }
      hut.refresh(gone, note, false, this.reduce); this.shopGone = gone;
      if (live) { sfx(this, 'mh_sfx_place_decor', 0.6); this.fx('mh_fx_sparkle', p.x, p.y - 150, { scale: 1.6 }); }
      return built;
    }
    const who = this.decorator!, stand = this.nav.nearestOpen(this.hut.stand);
    if (gone !== this.shopGone) {
      this.shopGone = gone; const way = this.shopWay(stand), pace = this.reduce ? 60 : Math.max(85, paceOn(way));
      if (gone) who.leave([...way].reverse(), pace); else who.come(way, pace);
    }
    this.hut.refresh(gone, note, live, this.reduce);
    return false;
  }

  // ---------------------------------------------------------------- decorations
  /** Match the world to the saved decorations. Mochi walk around them. */
  private refreshDecor(): void {
    const want = decorIn(game.state, this.biome.id).placed, hutSpot = shopBuilt(game.state, this.biome.id) ? shopSite(this.biome.id)?.id : undefined;
    for (const slot of decorSlots(this.biome.id, this.places.wide)) {
      const have = this.decor.get(slot.id), id = slot.id === hutSpot ? undefined : want[slot.id], def = id ? decorDef(id) : undefined, sold = id ? shopDecor(id) : undefined;
      if (have?.id === id) continue;
      const p = this.toWorld(slot.u, slot.v);
      if (have) {
        if (have.piece) { for (const o of have.piece.parts) this.culler.remove(o as Phaser.GameObjects.Image); have.piece.destroy(); } else { this.culler.remove(have.im); if (have.water) { this.culler.remove(have.water); have.water.destroy(); } have.im.destroy(); }
        this.decor.delete(slot.id); this.nav.unmark(footprint(p.x, p.y, have.half));
      }
      if (sold) {   // from the Decoration shop: drawn from its own sheets, and many of them move or glow
        if (sold.biome !== this.biome.id) continue;
        if (!shopArtReady(this, sold)) { this.shopArt([sold.id]); continue; }
        const piece = new ShopDecorView(this, p.x, p.y, sold, this.reduce).setDepth(p.y);
        for (const o of piece.parts) this.culler.add({ obj: o as Phaser.GameObjects.Image, x: p.x, y: p.y - 60, r: 170, detail: false });
        this.nav.mark(footprint(p.x, p.y, piece.half)); this.decor.set(slot.id, { id: id!, im: piece.im, water: null, half: piece.half, piece });
        continue;
      }
      if (!def || !this.textures.exists(def.prop)) continue;
      const im = this.add.image(p.x, p.y, snowed(this, def.prop)).setOrigin(0.5, 232 / 256).setScale(def.scale * WORLD_SCALE).setDepth(p.y), water = addWater(this, im, def.prop, this.reduce), half = PROP_BASE * def.scale * WORLD_SCALE;
      for (const obj of water ? [im, water] : [im]) this.culler.add({ obj, x: p.x, y: p.y - 60, r: 160, detail: false });
      this.nav.mark(footprint(p.x, p.y, half)); this.decor.set(slot.id, { id: id!, im, water, half });
    }
  }
  /** Ring around the spot being decorated (null hides it). */
  showSpot(slotId: string | null): void {
    this.marker?.destroy(); this.marker = undefined;
    const slot = slotId ? decorSlots(this.biome.id, this.places.wide).find(x => x.id === slotId) : undefined;
    if (!slot) return;
    const p = this.toWorld(slot.u, slot.v);
    this.marker = this.add.graphics({ x: p.x, y: p.y - 6 }).setDepth(p.y - 200);
    this.marker.fillStyle(C.cream, 0.35).fillEllipse(0, 0, 190, 84).lineStyle(6, C.honey, 1).strokeEllipse(0, 0, 190, 84);
    this.focusOn(p.x, p.y + 170, 1.15);
  }

  // ---------------------------------------------------------------- dev helpers
  addGhosts(n: number): void {
    if (!import.meta.env.DEV) return;
    const list = Array.from({ length: n }, () => {
      const seed = (Math.random() * 2 ** 32) >>> 0, tier = Phaser.Math.Between(0, 11), pool = indicesFor(this.biome.id, tier);
      return { uid: `ghost_${seed}`, seed, tier, index: pool[seed % pool.length], ghost: true as const };
    });
    const put = () => { for (const g of list) if (!this.agents.has(g.uid) && this.artReady(g)) this.spawnAgent(g, this.wanderPoint(this.hatchery)); };
    this.loadArt([...new Set(list.map(g => speciesFor(this.biome.id, g.tier, g.index).art))], put); put();
  }
  clearGhosts(): void { for (const [uid, a] of this.agents) if (a.info.ghost) { a.destroy(); this.agents.delete(uid); } }
  toggleNavDebug(): void {
    if (!import.meta.env.DEV) return;
    if (this.navDebug) { this.navDebug.destroy(); this.navDebug = undefined; return; }
    const g = this.navDebug = this.add.graphics().setDepth(2e6);
    g.fillStyle(0xff3355, 0.28);
    for (const c of this.nav.blockedCells()) g.fillRect(c.x, c.y, this.nav.cell, this.nav.cell);
  }

  // ---------------------------------------------------------------- camera
  private minZoom(): number {
    const cam = this.cameras.main;
    return Math.max(cam.width / this.size.w, cam.height / this.size.h);
  }

  private setupCamera(hub: Pt): void {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.size.w, this.size.h).setBackgroundColor(this.biome.theme.sky);
    cam.setZoom(Phaser.Math.Clamp(1, this.minZoom(), MAX_ZOOM));
    cam.centerOn(hub.x, hub.y + 120);
    this.scale.on(Phaser.Scale.Events.RESIZE, this.onResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, this.onResize, this));
    const inp = this.input;
    inp.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const hud = this.scene.get('Hud') as Phaser.Scene & { hitsUI?(p: Phaser.Input.Pointer): boolean };
      this.drag.uiCapture = !!hud?.hitsUI?.(p);
      if (this.drag.uiCapture) return;
      this.drag.down = true; this.drag.moved = 0; this.drag.vx = this.drag.vy = 0; this.drag.startT = this.time.now;
      if (inp.pointer1.isDown && inp.pointer2.isDown) this.drag.pinch = Phaser.Math.Distance.BetweenPoints(inp.pointer1.position, inp.pointer2.position);
    });
    inp.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (this.drag.uiCapture || !p.isDown) return;
      const p1 = inp.pointer1, p2 = inp.pointer2;
      if (p1.isDown && p2.isDown) {
        const d = Phaser.Math.Distance.BetweenPoints(p1.position, p2.position);
        if (this.drag.pinch > 0) this.zoomAt(cam.zoom * d / this.drag.pinch, (p1.x + p2.x) / 2, (p1.y + p2.y) / 2);
        this.drag.pinch = d; this.drag.moved += 99;
        return;
      }
      const dx = p.position.x - p.prevPosition.x, dy = p.position.y - p.prevPosition.y;
      this.drag.moved += Math.abs(dx) + Math.abs(dy);
      if (this.drag.moved < 10) return;
      cam.stopFollow();
      cam.scrollX -= dx / cam.zoom; cam.scrollY -= dy / cam.zoom;
      this.drag.vx = dx / cam.zoom; this.drag.vy = dy / cam.zoom;
    });
    inp.on('pointerup', (_p: Phaser.Input.Pointer, over: unknown[]) => {
      if (!over.length && this.wasTap()) this.scene.get('Hud').events.emit('deselect');
      if (!inp.pointer1.isDown && !inp.pointer2.isDown) { this.drag.down = false; this.drag.pinch = 0; }
    });
    inp.on('wheel', (p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => {
      const hud = this.scene.get('Hud') as Phaser.Scene & { hitsUI?(p: Phaser.Input.Pointer): boolean };
      if (hud?.hitsUI?.(p)) return;
      this.zoomAt(cam.zoom * Math.pow(0.9985, dy), p.x, p.y);
    });
  }

  private onResize(): void { const cam = this.cameras.main; cam.setZoom(Phaser.Math.Clamp(cam.zoom, this.minZoom(), MAX_ZOOM)); }

  /** Zoom keeping the world point under (sx, sy) fixed on screen. */
  zoomAt(z: number, sx: number, sy: number): void {
    const cam = this.cameras.main;
    z = Phaser.Math.Clamp(z, this.minZoom(), MAX_ZOOM);
    const before = cam.getWorldPoint(sx, sy);
    cam.setZoom(z);
    cam.preRender();
    const after = cam.getWorldPoint(sx, sy);
    cam.scrollX += before.x - after.x; cam.scrollY += before.y - after.y;
  }

  /** A tap is a short press that barely moved (so drags never open panels). */
  wasTap(): boolean { return !this.drag.uiCapture && this.drag.moved < 12 && this.time.now - this.drag.startT < 600; }

  // ---------------------------------------------------------------- the concert
  /** The show on the stage of this town, while there is one. */
  show: ConcertShow | null = null;
  private stageAt: Pt | null = null; private stageView?: StageView; private showComing = false; private showNight = 0; private bornAt = 0;
  /** During a concert the sky turns to night, whatever the hour: the clock at the top still tells the real time. */
  private skyHour(h: number): number { const f = this.showNight, e = f * f * (3 - 2 * f); return f <= 0 ? h : h + ((h >= 12 ? 24 : 0) - h) * e; }
  /** The band is on its way. False where there is no stage: a town that has not been made larger never has a concert. */
  get inShow(): boolean { return this.sys.isActive() && (!!this.show || this.showComing); }
  startConcert(): boolean {
    if (!this.stageAt || !this.places.wide) return false; if (this.show || this.showComing) return true;
    const at = this.stageAt, played = beginConcert(game.state, concertWish()), hud = this.scene.get('Hud') as Phaser.Scene & { toast?(m: string): void };
    const far = (p: Pt) => Math.hypot(p.x - at.x, p.y - at.y), road = [...roadsOf(this.biome.id, this.size)].sort((a, b) => far(a.way[0]) - far(b.way[0]))[0];
    const host: ShowHost = {
      nav: this.nav, agents: () => [...this.agents.values()], road: road.way, still: this.reduce, toast: m => hud.toast?.(m),
      night: f => { if (f === this.showNight) return; this.showNight = f; this.sky.setHour(this.skyHour(hourAt(game.state.clock.simNow))); },
      phase: step => { if (step?.kind === 'announce') hud.toast?.(tr`A concert is starting at the ${STAGE_NAMES[this.biome.id] ?? tr('Concert Stage')}!`); },
    };
    const go = () => { this.showComing = false; this.show = new ConcertShow(this, host, this.biome.id, at.x, at.y, played, concertScript(), () => { this.show = null; this.stageView?.front(false); tidySoon(this.game, () => this.inShow); }); this.stageView?.front(true); };
    this.showComing = true;
    if (queueShow(this, played)) { this.load.once(Phaser.Loader.Events.COMPLETE, go); if (!this.load.isLoading()) this.load.start(); } else go();
    return true;
  }
  /** Is this place on the screen now? */
  sees(p: Pt): boolean { return this.cameras.main.worldView.contains(p.x, p.y); }

  focusOn(x: number, y: number, zoom = 1.15): void {
    const cam = this.cameras.main;
    cam.stopFollow();
    if (this.scale.height < 1000 && this.scale.width > this.scale.height * 1.3) { x += cam.width * 0.22 / zoom; y += 60; }   // held sideways, the sheet covers the right half
    cam.pan(x, y, 450, 'Sine.easeInOut');
    cam.zoomTo(Phaser.Math.Clamp(zoom, this.minZoom(), MAX_ZOOM), 450, 'Sine.easeInOut');
  }
  follow(uid: string): void {
    const a = this.agents.get(uid);
    if (!a) return;
    this.cameras.main.startFollow(a.view, false, 0.08, 0.08, 0, 60);
  }
  overview(): void { this.focusOn(this.size.w / 2, this.size.h / 2, this.minZoom()); }

  select(sel: Selection): void {
    sfx(this, 'mh_sfx_ui_tap', 0.5);
    if (sel.kind === 'station') { const v = this.stations.get(sel.plot)!; this.focusOn(v.x, v.y - 60); }
    if (sel.kind === 'hatchery') this.focusOn(this.hatchery.x, this.hatchery.y - 60);
    if (sel.kind === 'arcade') this.focusOn(this.arcade.x, this.arcade.y - 90);
    if (sel.kind === 'town' && this.sign) this.focusOn(this.sign.x, this.sign.y - 60);
    if (sel.kind === 'display') { const v = this.shows[sel.no]; this.focusOn(v.x, v.y - 60); }
    if (sel.kind === 'eggs') this.focusOn(this.merchant.x, this.merchant.y - 60);
    if (sel.kind === 'decorShop') { const site = this.places.wide ? shopSite(this.biome.id) : undefined, p = this.hut ?? (site ? this.toWorld(site.u, site.v) : undefined); if (p) this.focusOn(p.x, p.y + 120); }   // lower than the others: the hut and the Decorator stay in view above the panel
    if (sel.kind === 'echo' && this.echo) this.focusOn(this.echo.x, this.echo.y);
    if (sel.kind === 'visitor' && this.visitor) this.focusOn(this.visitor.x, this.visitor.y - 40);
    if (sel.kind === 'cart' && this.cart) this.focusOn(this.cart.x, this.cart.y - 60);
    if (sel.kind === 'mochi') {
      const a = this.agents.get(sel.uid);
      if (a) { petMochi(game.state); if (!a.reads) a.view.cheer(); this.fx('mh_fx_heart', a.x, a.y - 90, { scale: 0.8 }); }   // ReaderGecko stays sitting with his book
      this.follow(sel.uid); this.cameras.main.zoomTo(Phaser.Math.Clamp(1.4, this.minZoom(), MAX_ZOOM), 400); }
    this.scene.get('Hud').events.emit('select', sel);
  }

  // ---------------------------------------------------------------- loop
  update(time: number, delta: number): void {
    const cam = this.cameras.main; this.show?.update(delta);
    if (!this.drag.down && (Math.abs(this.drag.vx) > 0.05 || Math.abs(this.drag.vy) > 0.05)) {
      cam.scrollX -= this.drag.vx; cam.scrollY -= this.drag.vy;
      this.drag.vx *= 0.9; this.drag.vy *= 0.9;
    }
    const key = heldKeys();
    if ((key.x || key.y || key.zoom) && (this.scene.get('Hud') as Phaser.Scene & { mapFree?: boolean }).mapFree) {
      const s = Math.min(delta, 50) / 1000, step = 1100 * s / cam.zoom;
      cam.stopFollow(); cam.panEffect.reset(); cam.scrollX += key.x * step; cam.scrollY += key.y * step;
      if (key.zoom) { cam.zoomEffect.reset(); this.zoomAt(cam.zoom * (1 + key.zoom * 1.2 * s), cam.width / 2, cam.height / 2); }
    }
    if (time - this.lastTick > 250) { this.lastTick = time; game.tick(); }
    if (time - this.lastRefresh > 500) { this.lastRefresh = time; this.followMotion(); this.refreshViews(); this.rewards(); this.lookForEcho(); }
    for (const a of this.agents.values()) {
      a.update(time);
      const v = cam.worldView, on = a.x > v.x - 60 && a.x < v.right + 60 && a.y > v.y - 20 && a.y < v.bottom + 130;
      if (a.view.visible !== on) a.view.setVisible(on);
    }
    this.landClouds = this.landClouds.filter(l => l.update(time, delta, cam.worldView));
    this.decorator?.tick(delta); for (const d of this.decor.values()) d.piece?.tick(time, this.sky.dark);
    this.sky.update(time, cam.worldView); this.arcade.shine(this.sky.dark, time, this.reduce); for (const v of this.shows) v.shine(this.sky.dark, time, this.reduce);
    const c = this.culler.update(cam, false);   // plants and flowers stay at every zoom: the owner did not like them vanishing when zoomed out (2026-12-22)
    this.stats = { ...c, agents: this.agents.size, fps: Math.round(1000 / Math.max(1, delta)) };
  }

  /** "Less motion" counts at once for the Mochi (owner, 2026-12-28: they glided although it was off); lights and water follow with the next visit. */
  private followMotion(): void {
    const calm = loadSettings().reduceMotion; if (calm === this.reduce) return;
    this.reduce = this.agentWorld.reduceMotion = calm; for (const a of this.agents.values()) a.setMotion(!calm);
  }
  /** When each Mochi last showed a reward, and gathered amounts not shown yet. Only for show: the economy pays by time. */
  private rewarded = new Map<string, { at: number; item: boolean; rest: number }>();
  /** A Mochi that finishes a job shows what it earned. At a patch, coins and ingredients take turns. */
  private rewards(): void {
    const s = game.state, now = this.time.now, view = this.cameras.main.worldView, crews = crewCounts(s); let shown = 0;
    for (const a of this.agents.values()) {
      const m = s.mochi[a.info.uid], plot = a.seatInfo?.stationId;
      if (a.info.ghost || !m || !plot || a.activity !== 'work' || m.home !== `${this.biome.id}:${plot}`) { this.rewarded.delete(a.info.uid); continue; }
      const sec = Math.max(5, Math.min(45, workstationDef(s.biomes[this.biome.id].stations[plot].type).jobSec));
      const last = this.rewarded.get(m.uid);
      if (!last) { this.rewarded.set(m.uid, { at: now - Phaser.Math.Between(0, sec * 700), item: false, rest: 0 }); continue; }
      if (now - last.at < sec * 1000) continue;
      const span = (now - last.at) / 1000, got = gatherRate(s, m);
      last.at = now; if (got) last.rest += got.perSec * span;
      last.item = !!got && !last.item && last.rest >= 1;
      const n = last.item ? Math.floor(last.rest) : workRate(s, m, crews) * span * (got ? 2 : 1);
      if (last.item) last.rest -= n;
      if (n <= 0 || shown >= 4 || !view.contains(a.x, a.y - 60)) continue;
      shown++; this.rewardPop(a.x, a.y - 100, n, last.item ? got!.item : null); this.rewardSound(last.item ? 'gather' : 'coin');
    }
  }
}
