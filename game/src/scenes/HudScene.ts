import { tidySoon } from '../core/tidy.ts';
import { tr } from '../core/i18n.ts';
import Phaser from 'phaser';
import { aPack, cardOf, cardPets } from '../data/cards.ts';
import { coinBag, openCoinBag } from '../game/friendGifts.ts';
import { activeText, BAG_EVERY, CHECK_MS, HOUR, cleanCode, CODE_LENGTH, FRIEND_MAX, showCode, TRADE_ITEMS_MAX, type FriendList, type FriendRow, type TradeItem, type TradeRow } from '../game/friendsCore.ts';
import { heldTrades, holdTrade, pickWhy, releaseTrade, spareCards, spareMochi, syncTrades, takeWhy, tradeWaits, type TradeNews, type TradePick } from '../game/friendTrades.ts';
import { thingLine, thingOf, tileArt, TILE, tradeTile, type TileThing } from '../ui/tradeTiles.ts';
import { askText, closeAsk } from '../ui/askText.ts';
import type { MailCall } from '../ui/friendMail.ts';
import { FRIEND_SAYS, type FriendPath, friendCall, friendsOn, newTradeId, socialOf } from '../core/friendsApi.ts';
import { landKey } from '../data/lands.ts';
import { DISPLAY } from '../data/venues.ts';
import { queueDisplayArt } from '../ui/displayStand.ts';
import { growTown, isWide, TOWN, townCost, townStage } from '../game/town.ts';
import { welcomeConcert } from '../game/concert.ts';
import { EXPAND_H, ExpandButton, fillTown, queueTownPics, TOWN_H, TOWN_W, BUILD_SFX } from '../ui/townWindow.ts';
/** How long the clouds stay closed while a town is made larger. */
const BUILD_MS = 4600;
import { buildDisplay, displayStage, shelfOf, showCard } from '../game/displays.ts';
import { fillDisplay } from '../ui/displayWindow.ts';
import { game, devSkip } from '../game/service.ts';
import {
  biomeLevel, capacity, claim, crewCounts, eggSlots, hatcheryUpgradeCost,
  hatcheryUpgradeSec, sale, incomePerHour, bagFor, builderPower, incubate, incubationTime, pinMochi, residents, rhythmOf, skipCost, skipWithCrystals,
  stationUpgradeCost, stationUpgradeSec, stationWorkers, unlockTerritory, upgradeHatchery, upgradeStation, workRate,
  adReward, adStatus, buildPlan, gatherRate, housingOf, isAway, isQuickHatch, finishedTiers, nextEggOdds, noEggsWhy, openOdds, pityLeft, tierComplete, type GameState, type Mochi, type Result, type Incubation, type Timer,
  fest, scoreForLevel,
  newFractal,
} from '../game/economy.ts';
import { credit } from '../game/ledger.ts';
import { BIOME_BLURB, BIOMES, biomeDef } from '../data/biomes.ts';
import { RARITIES } from '../data/rarity.ts';
import { workstationDef } from '../data/workstations.ts';
import { isLand, isReader, isWinter, READER_GECKO, readerIndex, speciesFor } from '../data/roster.ts';
import { Reader } from '../world/readerGecko.ts';
import { setDevWinter } from '../data/winter.ts';
import { drawFest, festSig } from '../ui/festPanel.ts';
import { callButton } from '../ui/callButton.ts';
import { PediaBook, type BookAt } from '../ui/pediaBook.ts';
import { CardBook, PACK_BOOK } from '../ui/cardBook.ts';
import { PackWindow, packSize, type PackState } from '../ui/packWindow.ts';
import { drawCard, queueCardArt } from '../ui/cardArt.ts';
import { givePack, openPack, packPiles } from '../game/cards.ts';
import { SideButtons, SIDE_H, SIDE_W } from '../ui/sideButtons.ts';
import { VERSION_LABEL } from '../core/version';
import { isRow, arrange, riding, type Dock, type Pair, type Rect, type Screen, touch } from '../ui/dock.ts';
import { ArrangeScreen } from '../ui/arrange.ts';
import { StickMover } from '../ui/stick.ts';
import { TASKS, VISITORS, villageName } from '../data/adventures.ts';
import { tasksOf } from '../game/advMap.ts';
import { combine, combineTier, combineWhy, duplicates } from '../game/combine.ts';
import { leaders, startTrip, visitHere } from '../game/adventures.ts';
import { advKey } from '../world/visitors.ts';
import { buildsSig, drawBuilds } from '../ui/buildPanel.ts';
import { ADS, HATCHERY, PITY } from '../data/economy.ts';
import { TestAdProvider, countdown, type AdProvider, type AdResult } from '../core/ads.ts';
import { loadSettings, view } from '../core/settings.ts';
import { queueBand } from '../world/concertShow.ts';
import { petFitScale, petOriginY, portraitKey } from '../core/pixelMochi.ts';
import { HatchShow } from '../ui/hatchShow.ts';
import { eggKeyForTier, eggKeyOf, eggPic } from '../world/views.ts';
import { clockText, coins as fmt, duration, timer, withCoin } from '../ui/format.ts';
import { fitText, setFitted, auditOverlaps, markFrame } from '../ui/fit.ts';
import { C, card as jellyCard, CSS, FONT, makeButton, panel as jellyPanel, paper, tint, type Button } from '../ui/theme.ts';
import { deep, glass, jelly, jellyBar, jellyDisc, mix } from '../ui/jelly.ts';
import { closePick } from '../ui/pickList.ts';
import { BAR_MIN, BOTTOM, NavBar, navIcon, TAB, type BarCell, type NavCell } from '../ui/nav.ts';
import type { Selection, WorldScene } from './WorldScene.ts';
import { machineArt } from '../world/views.ts';
import { ArcadeWindow, arcadeWide, layRoom, queueRoom } from '../ui/arcadeWindow.ts';
import { isleOpen } from '../game/isle.ts';
import { CloudScene } from './CloudScene.ts';
import { FRACTAL } from '../data/fractal.ts';
import type { Door } from '../world/fractalMachines.ts';
import { fractalHome, fractalOpen, fractalPrice, fractalReady, openFractal, settleFractal } from '../game/fractal.ts';
import { drawEggs, drawPanel, rarityHex, panelSig, type Kit, type PanelSel, type Rows } from '../ui/goalPanels.ts';
import { decorDef, decorNews, seenDecor, type Reward, landPedia, pediaFor, winterPedia, claimable, featureOpen, skipTutorial, tutorialSeen, tutorialStep } from '../game/goals.ts';
import { TUTORIAL, TUTORIAL_REWARD } from '../data/goals.ts';
import type { TipId } from '../data/tips.ts';
import { markTip, stopTips, tipDue, tipNews } from '../game/tips.ts';
import { fillTip, TIP_H, TIP_W } from '../ui/firstTip.ts';
import { hourAt, isNight, seenActivityAt } from '../game/daytime.ts';
import { music } from '../core/music.ts';
import { CONCERT_PLAN } from '../data/concert.ts';
import { ARCADE, MACHINES, type MachineKind } from '../data/machines.ts';
import { anEgg } from '../game/eggShop.ts';
import { EGG_KINDS, FAMILIES } from '../data/families.ts';
import { drawEggShop, eggShopSig } from '../ui/eggShopPanel.ts';
import { decorShopSig, drawDecorShop } from '../ui/decorShopPanel.ts';
import { shopStage } from '../game/decorShop.ts';
import { machinesCalling, machinesOpen, machineUses, mochiCount } from '../game/machines.ts';
import { VENDING_WINDOW_H, VENDING_WINDOW_W, VendingWindow } from '../ui/vendingWindow.ts';
import { CAPSULE_WINDOW_H, CAPSULE_WINDOW_W, CapsuleWindow } from '../ui/capsuleWindow.ts';
import { PUSHER } from '../data/pusher.ts';
import { PusherWindow } from '../ui/pusherWindow.ts';
import { CLAW_WINDOW_H, CLAW_WINDOW_W, ClawWindow } from '../ui/clawWindow.ts';
import { taskWords } from '../data/tasks.ts';
import { CELL, cellAt, mochiCell } from '../ui/mochiCell.ts';
import { EGG_BY_TIER, idleKey, petReady, PIXEL_EGGS, preparePixelArt, queuePixelPets, queuePortraits } from '../core/pixelMochi.ts';
import { sfx, tapSfx } from '../core/sfx.ts';
import { drawKitchen, isKitchen, kitchenSig, type KitchenSel } from '../ui/kitchenPanels.ts';
import { eggPiles } from '../ui/eggPiles.ts';
import { drawShop, shopSig, shopTitle, type ShopTab } from '../ui/shopPanel.ts';
import { productDef } from '../data/products.ts';
import { owns, packEggTown } from '../game/purchases.ts';
import { CookWindow, KITCHEN_WIDE, KITCHEN_WINDOW_H } from '../ui/cookWindow.ts';
import { crispKitchenArt, iconKey, queueKitchenArt } from '../ui/kitchenArt.ts';
import { cartStage, stock } from '../game/kitchen.ts';
import { journeysOpen, journeyStage, restLeft, welcomeJourney, type JourneyGift } from '../game/journey.ts';
import { FRUIT, FRUIT_IDS, itemName, JOURNEY } from '../data/kitchen.ts';
import { queueKeys } from '../core/assets.ts';
import { safeInsets } from '../core/device.ts';

const PANELS = new Set(['goals', 'awards', 'pedia', 'friend', 'decor', 'decorSpot', 'settings', 'poster']);
const isPanel = (sel: Sheet['sel']): sel is PanelSel => PANELS.has(sel.kind);
const SHEET_W = 680;
/** The top of the screen (owner's picture, 2026-12-22): on the left one plate of glass with all that is no button, in three rows (the clock, coins | Crystals,
 *  the town with its level); on the right one bar of jelly with the places: Friends, Adventure, Mochi, Menu.
 *  half: half the width of it all. panel: the plate. rows: the heights of its first two rows. coins: the width of the coins' part.
 *  bar: its least distance from the plate, the largest width of a cell and the room between cells. Its words stay (owner, 2026-12-22).
 *  The two are not one piece (owner, 2026-12-22): the plate keeps to the left edge of the screen and the bar to the right edge, so with smaller buttons, or on a wide screen, the middle is free. */
const NUM = { half: 345, panel: { w: 262, h: 148 }, rows: [46, 50], coins: 150, bar: { gap: 10, cell: 132, between: 4 } };
/** Text boxes inside the top pills. */
const BOX = { coins: { w: NUM.coins - 48 - 8, h: 36 }, crystals: { w: NUM.panel.w - NUM.coins - 44 - 10, h: 36 }, town: { w: NUM.panel.w - 18 - 14 - 62 - 10, h: 26 }, level: { w: 62, h: 28 }, info: { w: TAB.w - 36, h: 38 } };
/** The line of numbers (coins a minute, Mochi, eggs in the bag). Owner, 2026-12-22: it "can live at the bottom above the buttons, but below the testing text
 *  that is only there in the dev tool". It is no button, so it is flat. It rides on the bar; with the bar at a side of the screen it lies at the bottom by itself.
 *  w, h: the plate; gap: between it and the bar. */
const LINE = { w: TAB.w, h: 48, gap: 7 }, ALONE = { w: LINE.w, h: LINE.h + LINE.gap * 2 };
/** While the bar lies at the bottom, the line is a tab on top of it, one piece with the bar (owner's picture, 2026-12-22): ui/nav.ts draws it. */
/** What Mochi do at a building, as it stands in "Mochi {1} here for coins". */
const DOES: Record<string, string> = { harvest: tr('harvest'), gather: tr('gather'), garden: tr('garden'), craft: tr('craft'), bake: tr('bake'), fish: tr('fish'), mine: tr('mine'), refine: tr('refine'), stargaze: tr('stargaze') };
const RIDER = { w: TAB.w, h: TAB.h }, TAB_BOX = { w: TAB.w - 36, h: TAB.h - 14 };
/** The cells of the navigation: the four of the bar, and the two at the top. */
type NavId = 'cards' | 'goals' | 'towns' | 'decor' | 'adventure' | 'mochi';

/** The trade part of the Friends page: with which friend, which trade on the server (none yet for a new request), what I chose to give, and whether the list to choose from is open. */
type TradeSel = { code: string; id?: string; picks: TradePick[]; choose?: boolean };
type Sheet = { sel: Selection | { kind: 'dev' } | { kind: 'size' } | { kind: 'roster' } | { kind: 'biomes' } | { kind: 'menu' } | { kind: 'friends'; who?: string; sure?: boolean; trade?: TradeSel } | { kind: 'shop'; tab?: ShopTab; sure?: string } | { kind: 'builds'; page?: number } | { kind: 'bag'; slot: number } | PanelSel | KitchenSel; root: Phaser.GameObjects.Container; sig: string; live: (() => void)[]; /** A list longer than the screen (the bag): the first row shown, the height of every row, and the last row that may be first. */ top?: number; scroll?: { h: number[]; last: number } };

/** The drawn part of an egg picture: size, and how far its middle lies from the picture's middle. */
function eggBox(scene: Phaser.Scene, key: string): { w: number; h: number; cx: number; cy: number } {
  const f = scene.textures.get(key).get(), W = f.width, H = f.height; let x0 = W, x1 = 0, y0 = H, y1 = 0;
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if ((scene.textures.getPixelAlpha(x, y, key) ?? 0) > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return x1 > x0 ? { w: x1 - x0, h: y1 - y0, cx: (x0 + x1 - W) / 2, cy: (y0 + y1 - H) / 2 } : { w: W, h: H, cx: 0, cy: 0 };
}

/** Top of the clock, measured from the top of the coin pills. */
/** The top edge of it all, seen from the place the top is hung at (what lies under the top is measured from there). */
const CLOCK_Y = -54;


/** The card that comes before a sheet is opened for the first time. */
const SHEET_TIPS: Partial<Record<string, TipId>> = { hatchery: 'hatchery', eggs: 'eggs', station: 'station', builds: 'builds', land: 'land', biomes: 'map', roster: 'roster', goals: 'goals', bag: 'bag', items: 'bag', cart: 'cart', shop: 'shop', decor: 'decor', pedia: 'pedia' };
export class HudScene extends Phaser.Scene {
  private top!: Phaser.GameObjects.Container;
  private coinsText!: Phaser.GameObjects.Text;
  private crystalText!: Phaser.GameObjects.Text;
  private levelText!: Phaser.GameObjects.Text;
  private infoText!: Phaser.GameObjects.Text;
  private numLine!: Phaser.GameObjects.Container; private lineBox?: Rect; private tabbed = false; private infoBox: { w: number; h: number } = BOX.info;
  private clockLabel!: Phaser.GameObjects.Text;
  private clockFace!: Phaser.GameObjects.Graphics;
  private clockShown = '';
  private levelBar!: Phaser.GameObjects.Graphics;
  private bottom!: NavBar;
  private docks!: Pair; private arranging?: ArrangeScreen; private mover?: StickMover; private sheetBox?: Rect;
  private side!: SideButtons; private expand!: ExpandButton;
  private townText!: Phaser.GameObjects.Text; private lvBar = { x: 0, y: 0, w: 0 };
  /** The two cells at the top: Adventure and Mochi. */
  private topBar!: NavBar; private block!: Phaser.GameObjects.Container; private mailCall: MailCall = 'none';
  /** The page of the Mochipedia the Duplicate Mochis window was opened from: its X goes back there. */
  private twinsFrom?: BookAt;
  private sheet?: Sheet;
  private modal?: Phaser.GameObjects.Container;
  private toasts: Phaser.GameObjects.Text[] = [];
  private devText?: Phaser.GameObjects.Text;
  private lastLive = 0;
  private confirmSkip: string | null = null;
  private rosterPage = 0;
  private bagPage = 0;
  private travelling = false;
  private tripEnding = false;
  private tripToken = 0;
  private tripTimer?: number;
  private coach?: Phaser.GameObjects.Container;
  private coachStep = -1;
  private lastDots = 0;
  edge = { top: 0, bottom: 0, left: 0, right: 0 };

  constructor() { super('Hud'); }

  get world(): WorldScene { return this.scene.get('World') as WorldScene; }

  /** World asks this before starting a drag/zoom: is the pointer over HUD UI? */
  hitsUI(p: Phaser.Input.Pointer): boolean { return this.travelling || !!this.modal || !!this.arranging || !!this.mover || this.input.hitTestPointer(p).length > 0; }

  create(): void {
    this.travelling = this.tripEnding = false;
    if (import.meta.env.DEV && location.search === '?hatch') { const go = this.time.addEvent({ delay: 500, loop: true, callback: () => { if (this.world.sys.isActive()) { go.remove(); void this.enterFractal(); } } }); }
    this.sheet = this.modal = undefined; this.sheetScrolling();
    this.toasts = [];
    this.coach = undefined; this.coachStep = -1;
    this.arranging = undefined; this.mover = undefined; this.sheetBox = undefined;
    this.buildTop();
    this.bottom = new NavBar(this, { tap: id => this.pressNav(id as NavId), resized: () => { if (this.docks) { this.placeDocks(); this.refreshDots(); } }, busy: () => !!this.modal || !!this.sheet || !!this.arranging || !!this.mover || this.travelling || !this.world.sys.isActive() }).setDepth(10);
    this.devText = this.txt(0, 0, '', 16, CSS.plum, FONT.mono).setOrigin(0.5, 1).setStroke(CSS.cream, 4).setDepth(10);
    this.buildSide();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.events.on('select', this.openSheet, this);
    this.events.on('deselect', this.closeSheet, this);
    this.events.on('world-ready', this.onWorldReady, this);
    this.events.on('visitor', this.onVisitor, this); this.events.on('adventure-over', this.onAdventureOver, this);
    game.on('changed', this.onChanged, this);
    game.on('unlocked', this.onUnlocked, this);
    game.on('goals-paid', this.onGoalsPaid, this);
    game.on('returned', this.onReturned, this);
    game.on('purchased', this.onPurchased, this); game.on('shop', this.onShop, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      game.off('changed', this.onChanged, this); game.off('unlocked', this.onUnlocked, this); game.off('goals-paid', this.onGoalsPaid, this); game.off('returned', this.onReturned, this); game.off('purchased', this.onPurchased, this); game.off('shop', this.onShop, this);
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
      this.events.off('select', this.openSheet, this);
      this.events.off('deselect', this.closeSheet, this);
      this.events.off('world-ready', this.onWorldReady, this);
      this.events.off('visitor', this.onVisitor, this); this.events.off('adventure-over', this.onAdventureOver, this);
      this.clearTripTimer();
      ++this.tripToken;
      this.travelling = this.tripEnding = false;
      const clouds = CloudScene.of(this);
      if (clouds.busy || clouds.sys.isActive()) this.game.scene.stop('Clouds');
    });
    this.layout();
    this.checkOffline();
  }

  // ---------------------------------------------------------------- top / bottom bars
  /** A pill of jelly in the player's colour; `color`: a round badge at its left end. */
  private txt(x: number, y: number, s: string, size = 28, color: string = CSS.plum, font: string = FONT.body) {
    return this.add.text(x, y, s, { fontFamily: font, fontSize: `${size * view.text}px`, color, fontStyle: 'bold' });
  }

  private buildTop(): void {
    this.top = this.add.container(0, 0).setDepth(10);
    // the plate of glass with all that is no button
    const P = NUM.panel, x0 = -NUM.half, x1 = x0 + P.w, y0 = CLOCK_Y, [r1, r2] = NUM.rows, ya = y0 + r1, yb = ya + r2, xk = x0 + NUM.coins, fine = deep(tint().fill);
    const plate = this.add.graphics(); glass(plate, x0, y0, P.w, P.h, 24, tint().fill); markFrame(plate, x0 + 4, y0, P.w - 8, P.h);
    plate.fillStyle(fine, 0.2).fillRoundedRect(x0 + 14, ya - 1, P.w - 28, 2, 1).fillRoundedRect(x0 + 14, yb - 1, P.w - 28, 2, 1).fillRoundedRect(xk - 1, ya + 9, 2, r2 - 18, 1);   // the fine lines between its parts
    plate.setInteractive(new Phaser.Geom.Rectangle(x0, y0, P.w, P.h), Phaser.Geom.Rectangle.Contains);   // a tap on the numbers is no tap on the town
    // row one: the clock, and the version at the right, large enough to read on a phone (owner, 2026-12-23; some phones draw their home button over the bottom of the screen)
    this.clockFace = this.add.graphics({ x: x0 + 29, y: y0 + r1 / 2 + 1 }); this.clockShown = '';
    this.clockLabel = this.txt(x0 + 100, y0 + r1 / 2 + 1, '', 25).setOrigin(0.5);
    const version = fitText(this.txt(x1 - 14, y0 + r1 / 2 + 1, VERSION_LABEL, 21, CSS.plum).setOrigin(1, 0.5), { w: 84, h: 28 });
    // row two: coins | Crystals
    const my = ya + r2 / 2;
    jellyDisc(plate, x0 + 28, my, 14, C.honey, { rim: 2.5 });
    const cIcon = this.txt(x0 + 28, my, '¢', 19, CSS.plum).setOrigin(0.5);
    const kIcon = navIcon(this, 'gem', 30)?.setPosition(xk + 24, my + 1) ?? this.txt(xk + 24, my, '◆', 20, CSS.plum).setOrigin(0.5);
    this.coinsText = this.txt(x0 + 48, my, '0', 26).setOrigin(0, 0.5);
    this.crystalText = this.txt(xk + 44, my, '0', 26).setOrigin(0, 0.5);
    // row three: the town, its level bar under the name, the level beside them
    this.townText = this.txt(x0 + 18, yb + 17, '', 20).setOrigin(0, 0.5);
    this.levelText = this.txt(x1 - 14, yb + (P.h - r1 - r2) / 2, tr('Lv 1'), 22).setOrigin(1, 0.5);
    this.levelBar = this.add.graphics(); this.lvBar = { x: x0 + 18, y: yb + 33, w: P.w - 18 - 14 - BOX.level.w - 10 };
    this.block = this.add.container(0, 0, [plate, this.clockFace, this.clockLabel, version, cIcon, kIcon, this.coinsText, this.crystalText, this.townText, this.levelText, this.levelBar]);   // layout() moves it to the left edge
    this.top.add(this.block);
    // the line of numbers (coins a minute, Mochi, eggs in the bag): a tab on the bottom bar, or a plate of its own at the bottom (placeDocks decides)
    this.bottom?.ride(); this.infoText?.destroy(); this.numLine?.destroy();
    const lp = this.add.graphics(); glass(lp, -LINE.w / 2, -LINE.h / 2, LINE.w, LINE.h, LINE.h / 2, tint().fill, 0.92); markFrame(lp, -LINE.w / 2 + 4, -LINE.h / 2, LINE.w - 8, LINE.h);
    this.infoText = this.txt(0, 0, '', BOTTOM.word, CSS.plum).setOrigin(0.5);   // owner, 2026-12-23: as large as the words of the buttons under it
    this.numLine = this.add.container(0, 0, [lp, this.infoText]).setDepth(10);
    // the bar of places, in the middle of the plate's height, at the right edge. Its words stay.
    this.topBar = new NavBar(this, { tap: id => this.pressTop(id), resized: () => this.layTop(), busy: () => this.busy() });
    this.top.add(this.topBar); this.layTop();
    if (friendsOn()) this.watchFriends();   // only in a build that knows a friends server
    this.expand = new ExpandButton(this, 122 + EXPAND_H / 2, () => { if (this.travelling) return; if (this.expandDue()) { this.tap(); this.openTown(); } else if (this.shopDue()) this.world.select({ kind: 'decorShop' }); }); this.top.add(this.expand); this.expand.setVisible(false);
    this.gig = new ExpandButton(this, 122 + EXPAND_H / 2, () => { const sh = this.world.show; if (this.travelling || !sh) return; this.tap(); this.closeSheet(); this.world.focusOn(sh.centre.x, sh.centre.y, 0.85); this.gig.setVisible(false); }, true); this.gig.say(tr('♪ Concert! Go to the stage ♪')); this.top.add(this.gig); this.gig.setVisible(false);
    this.fitTop();
  }

  /** Real hands on a small face: yellow by day, blue at night. */
  private drawClock(hour: number, party: number | null = null): void {
    const text = clockText(hour), was = this.clockParty; this.clockParty = party !== null;
    if (text === this.clockShown && party === null && !was) return;
    if (text !== this.clockShown) { this.clockShown = text; setFitted(this.clockLabel, text, { w: 104, h: 32 }); }
    const g = this.clockFace.clear(), hand = (turn: number, len: number, w: number) => { const a = (turn - 0.25) * Math.PI * 2; g.lineStyle(w, C.plum, 1).lineBetween(0, 0, Math.cos(a) * len, Math.sin(a) * len); };
    if (party !== null) {   // a concert: the face turns through the rainbow and the hands spin; the time beside it stays right (owner)
      const hue = (n: number) => Phaser.Display.Color.HSVToRGB(((n % 1) + 1) % 1, 0.75, 1).color, turn = loadSettings().reduceMotion ? 0 : party / 1400;
      for (let i = 0; i < 12; i++) g.fillStyle(hue(i / 12 + party / 2400), 1).slice(0, 0, 18, (i / 12 + turn) * Math.PI * 2, ((i + 1) / 12 + turn) * Math.PI * 2 + 0.02).fillPath();
      g.fillStyle(hue(party / 2400 + 0.5), 1).fillCircle(0, 0, 12).lineStyle(3, C.plum, 1).strokeCircle(0, 0, 12); hand(hour / 12 + turn, 6, 3); hand(hour % 1 + turn * 3, 9, 2); return;
    }
    // a plain yellow face with two plum hands (owner's picture); pale blue by night
    g.fillStyle(isNight(hour) ? 0x9fd8ff : 0xf8d05c, 1).fillCircle(0, 0, 15).lineStyle(2.5, C.plum, 1).strokeCircle(0, 0, 15);
    hand(hour / 12, 7, 3); hand(hour % 1, 10.5, 2.5); g.fillStyle(C.plum, 1).fillCircle(0, 0, 2.4);
  }

  private fitTop(): void {
    fitText(this.coinsText, BOX.coins); fitText(this.crystalText, BOX.crystals); fitText(this.levelText, BOX.level);
  }

  /** DEV: warn about any text touching another UI element (runs after each sheet/modal build). */
  devAudit(where: string): { a: string; b: string }[] {
    if (!import.meta.env.DEV) return [];
    const hits = auditOverlaps(this);
    if (hits.length) console.warn(`[ui-overlap] ${where}:`, hits.map(h => `${h.a} × ${h.b}`).join(' | '));
    return hits;
  }

  /** Number keys on a PC: 1 Mochi, 2 Mochi Cards, 3 Goals, 4 Mochi Towns, 5 Decorate, 6 Adventure, 7 Menu. A key for a place that has not opened yet does nothing. */
  pressMenu(i: number): void {
    if (this.travelling || this.modal || this.arranging || this.mover) return;
    const id = (['mochi', 'cards', 'goals', 'towns', 'decor', 'adventure'] as const)[i];
    if (id) { if (this.navCellOf(id)?.visible) this.pressNav(id); }
    else if (i === 6) { this.tap(); if (this.sheet?.sel.kind === 'menu') this.closeSheet(); else this.openSheet({ kind: 'menu' }); }
  }
  /** Keys may move the map: no window lies over it. */
  get mapFree(): boolean { return !this.travelling && !this.modal && !this.arranging && !this.mover; }
  private navCellOf(id: NavId): NavCell | undefined { return this.topBar.cell(id) ?? this.bottom.cell(id); }
  /** A window, a sheet or a journey covers the screen: the bars wait with hiding their words. */
  private busy(): boolean { return !!this.modal || !!this.sheet || !!this.arranging || !!this.mover || this.travelling || !this.world.sys.isActive(); }
  /** The places of the bar at the top. Friends only in a build that knows a friends server; Adventure and Mochi come with the first Mochi. */
  private topBarCells(): BarCell[] {
    const mochi = featureOpen(game.state, 'mochi');
    return [...(friendsOn() ? [{ id: 'friends', label: tr('Friends'), icon: 'friends' as const }] : []), ...(mochi ? [{ id: 'adventure', label: tr('Adventure'), icon: 'adventure' as const }, { id: 'mochi', label: tr('Mochi'), icon: 'mochi' as const }] : []), { id: 'menu', label: tr('Menu'), icon: 'menu' as const }];
  }
  /** Lays the bar at the top: its right end at the right edge of the screen (held sideways: at the end of the left half, where the windows begin). Few cells are wider, up to a limit. */
  private layTop(): void {
    const f = this.frame(), cells = this.topBarCells(), n = cells.length, B = NUM.bar, room = NUM.half * 2 - NUM.panel.w - B.gap, w = Math.min(B.cell, (room - (n - 1) * B.between) / n), len = n * w + (n - 1) * B.between;
    this.topBar.setWords(view.words);
    this.topBar.lay({ x: (f.r - f.bar) / f.k - len / 2, y: CLOCK_Y + NUM.panel.h / 2, scale: 1, row: true, step: w + B.between, w, still: true, keep: true, r: 46, look: { body: 0.86, rim: 4, drop: 6 } }, cells, 1);
  }
  private pressTop(id: string): void {
    if (this.travelling) return;
    if (id === 'menu') { this.tap(); if (this.sheet?.sel.kind === 'menu') this.closeSheet(); else this.openSheet({ kind: 'menu' }); }
    else if (id === 'friends') { this.tap(); if (this.sheet?.sel.kind === 'friends') this.closeSheet(); else this.openFriends(); }
    else this.pressNav(id as NavId);
  }
  /** A tap on a cell of the navigation: it opens its place, or closes it when that place is the one that is open. */
  private pressNav(id: NavId): void {
    if (this.travelling) return;
    this.tap();
    const kind = this.sheet?.sel.kind, flip = (open: boolean, sel: Sheet['sel']) => { if (open) this.closeSheet(); else this.openSheet(sel); };
    if (id === 'goals') flip(kind === 'goals' || kind === 'awards', { kind: 'goals' });
    else if (id === 'towns') flip(kind === 'biomes', { kind: 'biomes' });
    else if (id === 'decor') flip(kind === 'decor' || kind === 'decorSpot', { kind: 'decor' });
    else if (id === 'cards') this.openCards();
    else if (id === 'mochi') this.openSheet({ kind: 'pedia', biome: game.biome });   // the Mochi button opens the Mochipedia (owner, 2026-12-22)
    else if (isleOpen(game.state)) void this.openAdvMap();
    else this.toast(tr('Adventure Mode opens when you have helped one visitor.'));
  }
  /** The cells of the bar right now. A place comes into the bar when the player has reached it. */
  private barCells(): BarCell[] {
    const s = game.state, mochi = featureOpen(s, 'mochi'), goals = featureOpen(s, 'goals');
    return [...(mochi ? [{ id: 'cards', label: tr('Mochi Cards'), icon: 'cards' as const }] : []), ...(goals ? [{ id: 'goals', label: tr('Goals'), icon: 'goals' as const }] : []), { id: 'towns', label: tr('Mochi Towns'), icon: 'towns' as const }, ...(goals ? [{ id: 'decor', label: tr('Decorate'), icon: 'decorate' as const }] : [])];
  }
  /** Only the place that is open is marked in the bar. */
  private markOpen(): void {
    const k = this.sheet?.sel.kind;
    this.bottom.cell('goals')?.setOpen(k === 'goals' || k === 'awards'); this.bottom.cell('towns')?.setOpen(k === 'biomes'); this.bottom.cell('decor')?.setOpen(k === 'decor' || k === 'decorSpot');
    this.topBar.cell('menu')?.setOpen(k === 'menu'); this.topBar.cell('friends')?.setOpen(k === 'friends'); this.topBar.cell('mochi')?.setOpen(k === 'pedia');
  }
  private buildSide(): void {
    if (!this.textures.exists(iconKey('backpack'))) { queueKitchenArt(this); this.load.once(Phaser.Loader.Events.COMPLETE, () => crispKitchenArt(this)); if (!this.load.isLoading()) this.load.start(); }
    this.side?.destroy();
    this.side = new SideButtons(this, (kind, at) => {
      if (this.travelling) return;
      if (kind === 'fest' || kind === 'shop' || kind === 'builds') { this.tap(); this.openSheet({ kind }); }
      else if (kind === 'bag') { this.tap(); this.openSheet({ kind: 'items' }); }
      else if (kind === 'adventure') { if (game.state.adv.trip) { this.tap(); this.closeSheet(); this.openTrip(); } else this.world.select({ kind: 'visitor' }); }
      else this.world.select(kind === 'arcade' ? { kind, at } : { kind });
    }, () => this.tap());
  }
  /** Buttons in the menu bar right now. */
  /** Cells in the bar right now. */
  private menuCount(): number { return this.barCells().length; }
  private usual(): { menu: Dock; side: Dock } { return { menu: { edge: 'bottom', along: 0.5, gap: 0.1 }, side: { edge: 'right', along: 1, gap: 0.1 } }; }
  /** Works out both groups. A wish that does not fit this screen (the phone was turned, say) falls back to the usual place. */
  private planDocks(wish: { menu?: Dock; side?: Dock } = loadSettings().docks, strict = false): Pair {
    const f = this.frame(), { width: w, height: h } = this.scale, usual = this.usual(), n = this.menuCount();
    const top = { x0: f.l, x1: f.r, y0: 0, y1: this.topY() + this.topRoom() * f.k };
    // with the bar at a side, the line of numbers lies at the bottom by itself: that room is taken before anything is placed
    const scr = (d: Dock): Screen => ({ w, h, inset: this.edge, taken: d.edge === 'bottom' ? [top] : [top, this.lineAlone()] });
    this.bottom.setWords(view.words);   // the player's choice in Settings
    const bar = (d: Dock, words?: boolean) => ({ n, ...this.bottom.cellSize(isRow(d.edge), n, f.tall, words), scale: f.k * view.bar, dock: d, ...(d.edge === 'bottom' ? { rider: RIDER, min: BAR_MIN } : {}) }), sides = (d: Dock) => ({ n: this.side.shown, w: SIDE_W, h: SIDE_H, scale: f.k * f.tall, dock: d });
    // The side buttons are placed as if the bar showed its words, so they stay where they are when the bar squishes down to its symbols.
    const plan = (d: { menu: Dock; side: Dock }): Pair => { const screen = scr(d.menu), now = arrange(screen, bar(d.menu), sides(d.side)); if (this.bottom.words) return now; const full = arrange(screen, bar(d.menu, true), sides(d.side)); return { menu: now.menu, side: full.side, ok: now.ok && full.ok }; };
    const first = plan({ menu: wish.menu ?? usual.menu, side: wish.side ?? usual.side });
    return strict || first.ok ? first : plan(usual);
  }
  private placeDocks(plan = this.planDocks()): void {
    this.docks = plan;
    const { menu, side } = plan, h = this.scale.height - this.edge.bottom - 10;
    // the line of numbers: a tab on the bar while the bar lies at the bottom; with the bar elsewhere, a plate of its own at the bottom. The testing text of the dev tool stands above it.
    const tabbed = this.tabbed = menu.row && menu.y > this.scale.height / 2;
    if (tabbed) this.bottom.ride(this.infoText); else { this.bottom.ride(); if (this.infoText.parentContainer !== this.numLine) { this.numLine.add(this.infoText); this.infoText.setPosition(0, 0); } }
    this.bottom.lay({ ...menu, tab: tabbed, keep: true, h: BOTTOM.h, sym: BOTTOM.sym, word: BOTTOM.word, slim: BOTTOM.slim, big: BOTTOM.big }, this.barCells(), this.frame().tall);   // owner, 2026-12-23: larger, and the words stay for good
    const box = this.lineBox = tabbed ? riding({ w: this.scale.width, h: this.scale.height, inset: this.edge, taken: [] }, menu, RIDER) : this.lineAlone();
    this.infoBox = tabbed ? TAB_BOX : BOX.info;
    this.numLine.setPosition((box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2).setScale(this.frame().k);
    this.devText?.setPosition((box.x0 + box.x1) / 2, box.y0 - 6);
    this.side.lay(side.row, side.step).setPosition(side.x, side.y).setScale(side.scale).room(this.edge.left + 10, this.edge.top + 10, this.scale.width - this.edge.right - 10, h);
    this.arranging?.follow(plan);
  }
  /** The place of the line of numbers when no bar lies under it: the middle of the bottom of the screen. */
  private lineAlone(): Rect { const f = this.frame(), half = LINE.w * f.k / 2, y1 = this.scale.height - this.edge.bottom - 6; return { x0: f.bar - half, x1: f.bar + half, y0: y1 - ALONE.h * f.k, y1 }; }
  /** The top of the bar with all that rides on it: a sheet ends above it. */
  private barTop(): number { return this.tabbed && this.lineBox ? this.lineBox.y0 : this.docks.menu.rect.y0; }
  /** The joystick of the adventures, moved from Settings. */
  private moveStick(): void {
    if (this.mover || this.arranging || this.modal || this.travelling) return;
    this.closeSheet(); this.mover = new StickMover(this, () => ({ w: this.scale.width, h: this.scale.height, inset: this.edge }), () => this.tap(), () => this.endMove());
    this.time.delayedCall(300, () => { if (this.mover) this.devAudit('move joystick'); });
  }
  private endMove(): void { this.mover?.destroy(); this.mover = undefined; this.openSheet({ kind: 'settings' }); }
  private rearrange(): void {
    if (this.arranging || this.modal || this.travelling) return;
    this.closeSheet(); this.side.unfold(null);
    const high = (d: number) => { this.bottom.setDepth(d); this.side.setDepth(d); };
    this.arranging = new ArrangeScreen(this, {
      screen: () => ({ w: this.scale.width, h: this.scale.height, inset: this.edge, taken: [{ x0: 0, x1: 0, y0: 0, y1: this.topY() + this.topRoom() * this.frame().k }] }),
      usual: () => this.usual(), plan: d => this.planDocks(d, true), show: p => this.placeDocks(p), tap: () => this.tap(), scale: () => this.frame().k,
      recolor: () => { this.refit(); high(70); },
      done: () => { this.arranging?.destroy(); this.arranging = undefined; high(10); this.layout(); this.openSheet({ kind: 'settings' }); },
    });
    high(70); this.placeDocks();
    if (import.meta.env.DEV) this.time.delayedCall(0, () => this.devAudit('arrange buttons'));
  }
  /** Where things go on this screen. Held sideways, the bars stand left and the sheets right, at full height. `k` scales them, `tall` makes buttons higher where there is no room to widen. */
  private frame(): { side: boolean; k: number; tall: number; bar: number; sheet: number; /** The left and the right end of what lies at the top: the edges of the screen, or of the left half when held sideways. */ l: number; r: number } {
    const { width: W, height: H } = this.scale, e = this.edge, side = H < 1000 && W > H * 1.3, room = W - e.left - e.right;
    const k = Math.min(view.ui, side ? (room - 48) / 1380 : (room - 24) / 690), half = 345 * k;
    const bar = side ? e.left + 16 + half : W / 2;
    return { side, k, tall: Math.max(1, view.ui / k), bar, sheet: side ? W - e.right - 16 - half : W / 2, l: side ? bar - half : e.left + 12, r: side ? bar + half : W - e.right - 12 };
  }
  private layout(): void {
    const h = this.scale.height;
    const px = h / Math.max(1, this.scale.displaySize.height), safe = safeInsets();
    this.edge = { top: safe.top * px, bottom: safe.bottom * px, left: safe.left * px, right: safe.right * px };
    const f = this.frame();
    this.top.setPosition(f.bar, this.topY()).setScale(f.k);
    this.block.setX((f.l - f.bar) / f.k + NUM.half); this.layTop();   // the plate to the left edge, the bar to the right one
    this.placeDocks();
    if (this.sheet) { this.sheet.root.setPosition(f.sheet, this.sheetY()); this.renderSheet(true); }
    this.coach?.setPosition(f.bar, this.coachY()).setScale(f.k);
    this.fitModal();
  }
  /** Sizes or the screen changed: draw the bars and the open sheet again. */
  private refit(): void { this.top.destroy(); this.buildTop(); this.bottom.fresh(); this.buildSide(); this.coachStep = -1; this.refreshCoach(); this.layout(); }

  /** Height of everything at the top of the screen. */
  private topRoom(): number { return this.coach ? 224 : this.expandDue() || this.shopDue() || this.gig?.visible ? 190 : 112; }
  private gig!: ExpandButton; private clockParty = false;
  /** The biome on screen can become a larger town now. The first steps of the tutorial go first. */
  private expandDue(): boolean { return !this.coach && townStage(game.state, game.biome) === 'ready'; }
  /** In the larger town the same button says "Build the Decoration shop", until the hut stands (the owner: it is built from the Expand button's place). */
  private shopDue(): boolean { return !this.coach && shopStage(game.state, game.biome) === 'ready'; }
  private topY(): number { return 12 + this.edge.top - CLOCK_Y * this.frame().k; }
  private sheetY(): number { const f = this.frame(); return this.scale.height - this.edge.bottom - (f.side || !this.docks.menu.row || this.docks.menu.y < this.scale.height / 2 ? 16 : this.scale.height - this.edge.bottom - this.barTop() + 15); }
  private coachY(): number { return this.topY() + 166 * this.frame().k; }

  // ---------------------------------------------------------------- first-time cards (data/tips.ts)
  /** Shows a card; whatever it introduces opens when it was read (or closed). */
  private openTip(id: TipId, then?: () => void): void {
    const panel = this.openModal(TIP_H, () => { markTip(game.state, id); game.commit(); game.save(); then?.(); }, false, TIP_W), m = this.modal, shut = () => { if (this.modal === m) this.closeModal(); };
    fillTip(this, panel, id, { txt: (x, y, s, size, color, font) => this.txt(x, y, s, size, color, font), tap: () => this.tap(), done: shut, skipAll: () => { stopTips(game.state); shut(); } });
    if (import.meta.env.DEV) this.time.delayedCall(400, () => { if (this.modal === m) this.devAudit(`tip ${id}`); });
  }
  /** True when the card has to be read first; it opens the rest itself. */
  private tipFirst(id: TipId, then: () => void): boolean { if (!tipDue(game.state, id)) return false; this.openTip(id, then); return true; }
  private tipAt = 0;
  /** Cards that come by themselves: the welcome, and what has just opened. */
  private tipNews(time: number): void {
    if (time < this.tipAt) return; this.tipAt = time + 700;
    if (this.modal || this.sheet || this.arranging || this.mover || this.travelling || game.state.pendingOffline || !this.world.sys.isActive()) return;
    const id = tipNews(game.state); if (id) this.openTip(id);
  }

  // ---------------------------------------------------------------- tutorial banner and badges
  /** One short hint under the top bar until the tutorial is done or skipped. */
  private refreshCoach(): void {
    const s = game.state, step = tutorialStep(s);
    if (this.coachStep === s.goals.tutorial.step) return;
    if (this.coachStep >= 0 && s.goals.tutorial.step >= TUTORIAL.length && s.ledger.applied.includes('tutorial_done')) this.toast(tr`Tutorial done! +${TUTORIAL_REWARD.crystals} ◆`, '#4d7a45');
    this.coachStep = s.goals.tutorial.step;
    this.coach?.destroy(); this.coach = undefined;
    if (!step) return;
    const c = this.coach = this.add.container(this.frame().bar, this.coachY()).setDepth(9).setScale(this.frame().k), g = this.add.graphics();
    jelly(g, -340, -50, 680, 100, 26, 0xfffbef, { body: 0.97, rim: 4, edge: C.honey, drop: 4, shine: 0.6 });
    g.setInteractive(new Phaser.Geom.Rectangle(-340, -50, 680, 100), Phaser.Geom.Rectangle.Contains);
    markFrame(g, -340, -50, 680, 100, 6);
    const label = step.id === 'move' ? tr('OK') : step.id === 'offline' ? tr('Got it') : tr('Show me');
    const text = fitText(this.txt(-316, 0, step.text, 22).setOrigin(0, 0.5), { w: 390, h: 84, wrap: true });
    const main = makeButton(this, 170, 0, 150, 60, label, () => { if (this.travelling) return; this.tap(); this.showStep(step.id); }, true, 22);
    const skip = makeButton(this, 292, 0, 76, 52, tr('Skip'), () => { this.tap(); skipTutorial(game.state); game.commit(); }, false, 18);
    c.add([g, text, main, skip]);
    if (import.meta.env.DEV) this.time.delayedCall(0, () => { if (this.coach === c) this.devAudit(`tutorial ${step.id}`); });
  }
  private showStep(id: typeof TUTORIAL[number]['id']): void {
    if (id === 'offline' || id === 'move') { tutorialSeen(game.state, id); game.commit(); return; }
    if (id === 'biomes') { this.openSheet({ kind: 'biomes' }); return; }
    if (game.biome !== BIOMES[0].id) { this.toast(tr`Visit ${BIOMES[0].name} for this step.`); return; }
    this.world.select(id === 'buy' ? { kind: 'eggs' } : id === 'egg' || id === 'hatch' || id === 'raise' ? { kind: 'hatchery' } : { kind: 'station', plot: id === 'second' ? 'p_flower' : 'p_berry' });
  }
  /** Red dots: an egg is ready, or something can be claimed. */
  private refreshDots(): void {
    const s = game.state, c = claimable(s), now = s.clock.simNow;
    const ready = (b: typeof s.biomes[string]) => b.unlocked && b.hatchery.slots.some(x => x && x.readyAt <= now);
    this.bottom.cell('goals')?.setBadge(c.goals + c.awards);
    this.bottom.cell('cards')?.setBadge(s.cards.packs.length);
    this.bottom.cell('decor')?.setBadge(decorNews(s, game.biome).length);   // decorations that were bought and not looked at yet
    this.bottom.cell('towns')?.setBadge(Object.values(s.biomes).some(b => b.id !== game.biome && (ready(b) || journeyStage(s, b.id) === 'back')));
    this.layTop(); this.topBar.cell('adventure')?.setLocked(!isleOpen(s)); this.topBar.cell('friends')?.setBadge(this.mailCall !== 'none');
  }
  private onPurchased(id: string): void { const p = productDef(id); if (!p) return; sfx(this, 'mh_sfx_discover', 0.6); this.toast(tr`Thank you! ${p.name} is yours.${p.eggs ? tr` Your ${p.eggs.n} eggs are in the egg bag of ${biomeDef(packEggTown(game.state, game.biome)).name}.` : ''}`, '#4d7a45'); }
  private onShop(): void { if (this.sheet?.sel.kind === 'shop') this.renderSheet(true); }
  private onReturned(): void { if (!this.travelling && !this.modal) this.checkOffline(); }
  /** Android Back: close the open window or panel. The test ad and reports close like their own button does. */
  handleBack(): boolean {
    if (this.travelling) return true;
    if (closePick()) return true;
    if (closeAsk()) return true;
    if (this.modal) { this.closeModal(); return true; }
    if (this.arranging) { this.arranging.close(); return true; }
    if (this.mover) { this.endMove(); return true; }
    if (this.sheet) { this.closeSheet(); return true; }
    return this.side.unfold(null);
  }
  private onGoalsPaid(n: number): void { this.toast(n > 1 ? tr`${n} finished goals from before: reward paid!` : tr('1 finished goal from before: reward paid!'), '#4d7a45'); }

  // ---------------------------------------------------------------- what the Phase 6 panels may use
  private kit: Kit = {
    scene: this, width: SHEET_W,
    line: (...a) => this.line(...a), buttons: (...a) => this.buttons(...a),
    txt: (x, y, s, size, color) => this.txt(x, y, s, size, color),
    put: o => { this.sheet!.root.add(o); },
    open: sel => this.openSheet(sel), go: sel => sel.kind === 'hatchery' || sel.kind === 'eggs' || sel.kind === 'decorShop' ? this.world.select(sel) : this.openSheet(sel), rearrange: () => this.rearrange(), moveStick: () => this.moveStick(), askCloud: () => this.askCloud(), welcome: () => this.welcomeTeam(), ad: kind => void this.watchShortcut(kind), redraw: () => { if (this.sheet) this.renderSheet(true); },
    toast: (m, c) => this.toast(m, c), act: (r, ok) => this.act(r, ok), tap: () => this.tap(),
    cardArt: () => this.withCards(() => { if (this.sheet) this.renderSheet(true); }), packs: () => this.openCards({ biome: PACK_BOOK }), gift: r => this.goalGift(r),
    chime: key => { sfx(this, key, 0.6); }, refit: () => this.refit(),
    need: (what, keys) => {
      const missing = () => keys.filter(k => what === 'pets' ? !petReady(this, k) : !this.textures.exists(what === 'props' || what === 'band' ? k : `px_${k}_south`)).length;
      if (what === 'portraits') queuePortraits(this, keys); else if (what === 'pets') queuePixelPets(this, keys); else if (what === 'band') queueBand(this, game.state.concert?.played ?? 0); else queueKeys(this, keys);
      if (!missing()) { if (what === 'pets') preparePixelArt(this, keys); return true; }
      const sheet = this.sheet;
      this.load.once(Phaser.Loader.Events.COMPLETE, () => { if (this.sheet === sheet && sheet && !missing()) this.renderSheet(true); });
      if (!this.load.isLoading()) this.load.start();
      return false;
    },
  };

  private tap(): void { tapSfx(this); }

  toast(msg: string, color: string = CSS.plum): void {
    const at = this.frame(), t = this.txt(at.bar, 150, msg, 26, color).setOrigin(0.5, 0).setAlign('center').setStroke(CSS.cream, 8).setDepth(50);
    fitText(t, { w: Math.min(this.scale.width, 720) - 60, h: 70, wrap: true });
    this.toasts.push(t);
    let ty = Math.max(this.topY() + (this.coach ? 230 : 110) * at.k, ...[this.docks.menu, this.docks.side].filter(d => d.row && d.y < this.scale.height / 2).map(d => d.rect.y1 + 10));   // below the info line and the tutorial hint; newest on top, stacked by real height
    for (let i = this.toasts.length - 1; i >= 0; i--) { this.toasts[i].setY(ty); ty += this.toasts[i].height + 6; }
    this.tweens.add({ targets: t, alpha: 0, delay: 1800, duration: 500, onComplete: () => { t.destroy(); this.toasts = this.toasts.filter(x => x !== t); } });
  }

  private act(r: Result, okMsg?: string): boolean {
    if (r.ok) { game.commit(); if (okMsg) this.toast(okMsg, '#4d7a45'); return true; }
    this.toast(r.why, CSS.short); return false;
  }

  private onChanged(): void { this.refreshCoach(); this.side.refresh(); this.placeDocks(); this.lastDots = 0; if (this.sheet) this.renderSheet(this.sheet.sel.kind !== 'settings'); }   // a slider in use stays put

  // ---------------------------------------------------------------- cloud saves
  private shownSave = game.saveNo;
  private askCloudAt = 0;
  /** Another device's save took over: draw the map again. Two different saves: ask, as soon as nothing else is open. */
  private watchCloud(time: number): void {
    if (this.travelling || !this.world?.sys.isActive()) return;
    if (this.shownSave !== game.saveNo) {
      this.shownSave = game.saveNo;
      this.arranging?.close(); if (this.mover) this.endMove(); this.closeModal(); this.closeSheet(); this.bottom.fresh();
      this.toast(tr`Loaded your newer progress from ${game.cloud?.name ?? 'Google Play'}.`, '#4d7a45');
      this.restartWorld(); return;
    }
    if (game.cloud?.choice && !this.modal && !this.arranging && time > this.askCloudAt) this.askCloud();
  }
  askCloud(): void {
    const c = game.cloud?.choice; if (!c || this.modal) return;
    this.closeSheet();
    const p = this.openModal(880, () => { this.askCloudAt = this.time.now + 600_000; }), m = this.modal;   // closed without an answer: asked again later
    const t = (x: number, y: number, str: string, size: number, color: string = CSS.plum, font: string = FONT.body, w = 520, h = size + 14) => p.add(fitText(this.txt(x, y, str, size, color, font).setOrigin(0.5).setAlign('center'), { w, h, wrap: h > size + 14 }));
    t(0, -380, tr('Which save?'), 48, CSS.hollow, FONT.display, 520, 66);
    t(0, -306, tr('You played on two devices. Choose the one to keep. The other is replaced.'), 24, CSS.shadow, FONT.body, 520, 70);
    const card = (y: number, name: string, s: GameState, when: string, which: 'here' | 'cloud') => {
      const open = BIOMES.filter(b => s.biomes[b.id]?.unlocked), best = open[open.length - 1] ?? BIOMES[0];
      { const b = this.add.graphics(); jellyCard(b, -264, y - 130, 528, 262, 26, undefined, { edge: C.honey }); p.add(b); }
      t(0, y - 98, name, 30, CSS.plum, FONT.display, 490, 42);
      t(0, y - 60, when, 20, CSS.shadow, FONT.body, 490, 30);
      t(0, y - 22, tr`${best.name} level ${biomeLevel(s, best.id).level}  ·  ${fmt(Object.keys(s.mochi).length)} Mochi`, 25, CSS.plum, FONT.body, 490, 36);
      t(0, y + 16, `${withCoin(s.ledger.wallet.coins)}  ·  ${fmt(s.ledger.wallet.crystals)} ◆`, 25, CSS.mochi, FONT.body, 490, 36);
      p.add(makeButton(this, 0, y + 82, 330, 72, tr('Keep this one'), () => { this.tap(); if (this.modal === m) { this.closeModal(); this.askCloudAt = 0; void this.keepSave(which); } }, true, 28));
    };
    card(-120, tr('This device'), game.state, tr('Playing now'), 'here');
    card(164, game.cloud?.name ?? 'Google Play', c.cloud, tr`Saved ${duration(Math.max(0, Date.now() / 1000 - c.savedAt))} ago`, 'cloud');
    p.add(makeButton(this, 0, 366, 240, 66, tr('Later'), () => { this.tap(); if (this.modal === m) this.closeModal(); }, false, 26));
    if (import.meta.env.DEV) this.time.delayedCall(400, () => { if (this.modal === m) this.devAudit('cloud'); });
  }
  private async keepSave(which: 'here' | 'cloud'): Promise<void> {
    const r = await game.cloud?.choose(which);
    if (this.sys.isActive() && which === 'here') this.toast(r === 'ok' ? tr`Saved to ${game.cloud?.name ?? 'Google Play'}.` : tr`${game.cloud?.name ?? 'Google Play'} did not answer. It will be tried again.`, r === 'ok' ? '#4d7a45' : CSS.short);
  }

  // ---------------------------------------------------------------- per-frame
  private numAt = 0; private numFor?: Phaser.GameObjects.Text; private barShown = ''; private clockAt = 0; private calm = false;
  update(time: number): void {
    this.watchCloud(time);
    this.tipNews(time);
    const s = game.state, lv = biomeLevel(s, game.biome), b = s.biomes[game.biome];
    if (time - this.numAt > 120 || time < this.numAt || this.numFor !== this.coinsText) { this.numAt = time; this.numFor = this.coinsText;   // eight times a second is as good as sixty, and new texts are filled at once
    setFitted(this.coinsText, fmt(s.ledger.wallet.coins), BOX.coins);
    setFitted(this.crystalText, fmt(s.ledger.wallet.crystals), BOX.crystals);
    setFitted(this.townText, biomeDef(game.biome).name, BOX.town); setFitted(this.levelText, tr`Lv ${lv.level}`, BOX.level);
    const f = lv.next > lv.prev ? (lv.score - lv.prev) / (lv.next - lv.prev) : 1;
    const bar = `${this.lvBar.x},${this.lvBar.y},${this.lvBar.w},${f.toFixed(4)}`;
    if (bar !== this.barShown || !this.levelBar.commandBuffer.length) { this.barShown = bar; jellyBar(this.levelBar.clear(), this.lvBar.x, this.lvBar.y, this.lvBar.w, 9, Math.max(0.001, f), C.honey); }
    setFitted(this.infoText, tr`${withCoin(incomePerHour(s) / 60)}/min  ·  Mochi ${residents(s, game.biome).length}/${capacity(b)}  ·  Eggs ${s.eggs.length}`, this.infoBox); }
    const show = this.scene.isActive('World') ? this.world.show : null, party = !!show?.crowd;
    if (party || this.clockParty || !this.clockShown || time - this.clockAt > 500 || time < this.clockAt) { this.clockAt = time; this.drawClock(hourAt(s.clock.simNow), party ? time : null); }
    // the way to the stage: only while a concert is on and the stage is not on the screen (owner)
    const gig = CONCERT_PLAN.stageButton && party && !this.coach && !this.travelling && !this.world.sees(show!.centre); if (gig !== this.gig.visible) { this.gig.setVisible(gig); this.lastDots = 0; }
    this.gig.live(time, this.calm);
    if (import.meta.env.DEV && this.devText) {
      const st = this.world?.stats;
      this.devText.setText(st ? `FPS ${this.game.loop.actualFps.toFixed(0)} · Mochi views ${st.agents} · zoom ${this.world.cameras.main.zoom.toFixed(2)} · ${this.world.size?.id}` : '');
    }
    if (this.lastDots === 0 || time - this.lastDots > 1000) { this.lastDots = time || 1; this.calm = loadSettings().reduceMotion; this.refreshCoach(); this.side.refresh(); const due = this.expandDue(), shop = !due && this.shopDue(); this.expand.setVisible(due || shop); if (due) this.expand.show(game.biome); else if (shop) this.expand.say(tr('Build the Decoration shop')); this.placeDocks(); this.refreshDots(); }
    this.expand.live(time, this.calm);
    this.side.setVisible(!this.sheet); this.side.live(time, this.calm);
    this.bottom.setVisible(!this.sheet || !this.sheetBox || !touch(this.sheetBox, this.docks.menu.rect));   // a sheet never lies over the menu
    const lineOn = !this.sheet || !this.sheetBox || !this.lineBox || !touch(this.sheetBox, this.lineBox); this.numLine.setVisible(!this.tabbed && lineOn); this.devText?.setVisible(!this.sheet);   // nor over the line of numbers
    this.markOpen();
    if (time - this.lastLive > 250) { this.lastLive = time; this.sheet?.live.forEach(fn => fn()); if (this.sheet) this.renderSheet(false); }
  }

  // ---------------------------------------------------------------- sheets (bottom panels)
  private closeSheet(): void {
    if (!this.sheet) return;
    closeAsk();
    const r = this.sheet.root, was = this.sheet.sel.kind; this.sheet = undefined; this.confirmSkip = null;
    if (this.world?.sys.isActive()) this.world.showSpot(null);
    this.leftDecor(was);
    this.tweens.add({ targets: r, y: r.y + 60, alpha: 0, duration: 140, onComplete: () => r.destroy() });
  }

  /** The Decorate menu (its list and a spot's list) was open and is left now: what was marked "New" there has been seen. */
  private leftDecor(was: string | undefined, now?: string): void {
    const menu = (k?: string) => k === 'decor' || k === 'decorSpot';
    if (menu(was) && !menu(now) && seenDecor(game.state, game.biome)) { game.commit(); game.save(); }
  }
  private openSheet(sel: Sheet['sel']): void {
    if (this.travelling) return;
    const card = SHEET_TIPS[sel.kind]; if (card && !this.modal && tipDue(game.state, card)) { this.closeSheet(); this.openTip(card, () => this.openSheet(sel)); return; }
    if (sel.kind === 'pedia' || sel.kind === 'friend') { this.closeSheet(); this.openBook(sel); return; }
    if (sel.kind === 'visitor') { this.closeSheet(); this.openVisitor(); return; }
    if (sel.kind === 'town') { this.closeSheet(); this.openTown(); return; }
    if (sel.kind === 'display') { this.closeSheet(); this.openDisplay(sel.no); return; }
    if (sel.kind === 'arcade' && machinesOpen(game.state)) { this.closeSheet(); this.openArcade(sel.at); return; }
    if (sel.kind === 'cart' && cartStage(game.state, game.biome) === 'ready') { this.closeSheet(); this.openCart(); return; }
    const was = this.sheet?.sel.kind; this.sheet?.root.destroy();
    this.confirmSkip = null;
    const root = this.add.container(this.frame().sheet, this.sheetY()).setDepth(20);
    this.sheet = { sel, root, sig: '', live: [] };
    this.leftDecor(was, sel.kind);
    this.renderSheet(true);
    root.setAlpha(0).setY(root.y + 40);
    this.tweens.add({ targets: root, y: root.y - 40, alpha: 1, duration: 180, ease: 'Back.Out' });
    if (this.world?.sys.isActive()) this.world.showSpot(sel.kind === 'decorSpot' ? sel.slot : null);
    const step = tutorialStep(game.state)?.id;
    if ((sel.kind === 'station' && step === 'crew') || (sel.kind === 'biomes' && step === 'biomes')) { tutorialSeen(game.state, step!); game.commit(); }
  }

  /** Rebuild sheet content when its signature changes (so buttons are not recreated mid-press). */
  private scrollFrom: number | null = null; private sheetDragged = false;
  private inSheet(p: Phaser.Input.Pointer): boolean { const b = this.sheetBox; return !!this.sheet?.scroll && !this.modal && !!b && p.x >= b.x0 && p.x <= b.x1 && p.y >= b.y0 && p.y <= b.y1; }
  /** Scrolling the bag: a finger drags the list, the mouse wheel steps through it. */
  private sheetScrolling(): void {
    this.scrollFrom = null; this.sheetDragged = false;
    const step = (n: number): boolean => { const sh = this.sheet, sc = sh?.scroll; if (!sh || !sc) return false; const to = Math.max(0, Math.min(sc.last, (sh.top ?? 0) + n)); if (to === sh.top) return false; sh.top = to; return true; };
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => { this.scrollFrom = this.inSheet(p) ? p.y : null; });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      const sh = this.sheet, sc = sh?.scroll; if (!sh || !sc || this.scrollFrom === null || !p.isDown) return;
      const z = sh.root.scaleY; let moved = false;
      for (;;) {
        const d = (this.scrollFrom - p.y) / z, top = sh.top ?? 0, down = sc.h[top], up = sc.h[top - 1] ?? 0;
        if (d >= Math.max(down * 0.6, 16 / z) && step(1)) { this.scrollFrom -= down * z; moved = true; }
        else if (-d >= Math.max(up * 0.6, 16 / z) && step(-1)) { this.scrollFrom += up * z; moved = true; }
        else break;
      }
      if (moved) { this.sheetDragged = true; this.renderSheet(true); }
    });
    this.input.on('pointerup', () => { this.scrollFrom = null; if (this.sheetDragged) this.time.delayedCall(0, () => { this.sheetDragged = false; if (this.sheet) this.renderSheet(true); }); });
    this.input.on('wheel', (p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => { if (this.inSheet(p) && step(dy > 0 ? 1 : -1)) this.renderSheet(true); });
  }
  private renderSheet(force: boolean): void {
    const sh = this.sheet!;
    const sig = this.sheetSig(sh.sel);
    if (!force && sig === sh.sig) return;
    sh.sig = sig; sh.live = [];
    sh.root.removeAll(true);
    const rows: Rows = [];
    const title = this.sheetContent(sh.sel, rows, sh.live);
    // The bag is one long list: when it is higher than the screen it scrolls, row by row, in a window that keeps its size.
    const bag = sh.sel.kind === 'items', long = bag || sh.sel.kind === 'friends' || sh.sel.kind === 'decor', full = rows.reduce((a, r) => a + r.h, 0), room = Math.floor((this.sheetY() - this.edge.top - 12) / this.frame().k) - 110, scrolls = long && full > room;
    let shown = rows, first = 0; sh.scroll = undefined;
    if (scrolls) {
      let last = rows.length, sum = 0; while (last > 0 && sum + rows[last - 1].h <= room) sum += rows[--last].h;
      last = Math.min(last, rows.length - 1); first = Math.max(0, Math.min(sh.top ?? 0, last));
      let n = first, hh = 0; do hh += rows[n++].h; while (n < rows.length && hh + rows[n].h <= room);
      shown = rows.slice(first, n); sh.scroll = { h: rows.map(r => r.h), last };
    }
    sh.top = first;
    const H = 110 + (scrolls ? Math.max(room, shown.reduce((a, r) => a + r.h, 0)) : full);
    const g = this.add.graphics();
    jellyPanel(g, -SHEET_W / 2, -H, SHEET_W, H, 34);
    g.setInteractive(new Phaser.Geom.Rectangle(-SHEET_W / 2, -H, SHEET_W, H), Phaser.Geom.Rectangle.Contains);
    markFrame(g, -SHEET_W / 2, -H, SHEET_W, H, 8);
    sh.root.add(g);
    const who = sh.sel.kind === 'mochi' ? game.state.mochi[sh.sel.uid] : undefined, pic = who ? this.mochiPicture(-SHEET_W / 2 + 62, -H + 49, speciesFor(who.biome, who.tier, who.index).art) : [], left = pic.length ? 112 : 34;
    sh.root.add(pic);
    if (bag) { sh.root.add(this.add.image(-SHEET_W / 2 + 58, -H + 48, iconKey('backpack')).setScale(0.62)); sh.root.add(fitText(this.txt(0, -H + 26, title, 36, CSS.hollow, FONT.display).setOrigin(0.5, 0), { w: SHEET_W - 260, h: 50 })); }
    else sh.root.add(fitText(this.txt(-SHEET_W / 2 + left, -H + 26, title, 36, CSS.hollow, FONT.display), { w: SHEET_W - left - 82 - 16, h: 50 }));
    if (sh.scroll) {   // the bar at the right edge shows where in the list this is
      const y0 = -H + 96, len = H - 96 - 18, before = sh.scroll.h.slice(0, first).reduce((a, n) => a + n, 0), seen = shown.reduce((a, r) => a + r.h, 0);
      g.fillStyle(C.plum, 0.15).fillRoundedRect(SHEET_W / 2 - 20, y0, 8, len, 4).fillStyle(C.plum, 0.6).fillRoundedRect(SHEET_W / 2 - 20, y0 + len * before / full, 8, Math.max(24, len * seen / full), 4);
    }
    const x = makeButton(this, SHEET_W / 2 - 50, -H + 46, 64, 56, '✕', () => { this.tap(); this.closeSheet(); }, false, 26);
    sh.root.add(x);
    const z = Math.min(this.frame().k, (this.sheetY() - this.edge.top - 12) / H), sx = this.frame().sheet; sh.root.setScale(z); this.sheetBox = { x0: sx - SHEET_W / 2 * z, x1: sx + SHEET_W / 2 * z, y0: this.sheetY() - H * z, y1: this.sheetY() };   // a very full menu shrinks a little instead of leaving the screen
    let y = -H + 92;
    for (const r of shown) { r.draw(y); y += r.h; }
    for (const r of rows) if (!shown.includes(r)) r.drop?.();   // rows outside the window: what they made ahead of time goes away
    if (this.sheetDragged) sh.root.add(this.add.zone(0, -H / 2, SHEET_W, H).setInteractive());   // the finger that scrolls does not also tap what lands under it
    if (import.meta.env.DEV) this.time.delayedCall(0, () => { if (this.sheet?.root === sh.root) this.devAudit(`sheet ${sh.sel.kind}`); });
  }

  /** The chosen Mochi, moving, in a small frame beside its name. */
  private mochiPicture(x: number, y: number, art: string): Phaser.GameObjects.GameObject[] {
    if (!petReady(this, art)) return [];
    const S = 76, g = this.add.graphics();
    jellyCard(g, x - S / 2, y - S / 2, S, S, 18, mix(paper(), C.mint, 0.5), { rim: 4 });
    const pet = this.add.sprite(x, y + S / 2 - 9, idleKey(art)).setOrigin(0.5, petOriginY(art)).setScale(petFitScale(art, 50, 0.55));
    if (!loadSettings().reduceMotion && this.anims.exists(idleKey(art))) pet.play(idleKey(art));
    return [g, pet];
  }

  private sheetSig(sel: Sheet['sel']): string {
    if (isPanel(sel)) return panelSig(sel);
    if (isKitchen(sel)) return kitchenSig(sel);
    if (sel.kind === 'friends') return JSON.stringify([sel.who, sel.sure, sel.trade, this.friends, game.state.social?.code, game.state.social?.names, Object.keys(heldTrades(game.state))]);
    const s = game.state, b = s.biomes[game.biome], now = s.clock.simNow;
    const coinsBucket = Math.floor(Math.log10(1 + s.ledger.wallet.coins) * 20);
    switch (sel.kind) {
      case 'station': { const st = b.stations[sel.plot]; return `${st.level}:${!!st.timer}:${coinsBucket}:${this.confirmSkip}:${s.ledger.wallet.crystals}`; }
      case 'hatchery': return `${b.hatchery.level}:${!!b.hatchery.timer}:${b.hatchery.slots.map(x => x ? `${x.id}${x.readyAt <= now}${x.fed}` : '-').join()}:${s.eggs.length}:${coinsBucket}:${residents(s, game.biome).length}:${this.confirmSkip}:${journeyStage(s, game.biome)}`;
      case 'roster': return `${residents(s, game.biome).map(m => m.uid + m.home + m.pinned).join()}:${this.rosterPage}`;
      case 'biomes': return `${isleOpen(s)}${s.fractal.openedAt}` + BIOMES.map(d => { const x = s.biomes[d.id]; return `${x.unlocked}:${biomeLevel(s, d.id).level}:${residents(s, d.id).length}:${x.hatchery.slots.filter(i => i && i.readyAt <= now).length}`; }).join();
      case 'echo': return `${s.fractal.openedAt}:${coinsBucket}:${s.fractal.price}:${fest(s) === null}`;
      case 'builds': return buildsSig(sel);
      case 'shop': { const shop = shopSig(sel), r = adReward(s); return `${shop}:${adStatus(s).left}:${fmt(r.coins)}:${game.adPlaying}`; }
      case 'bag': return `${s.eggs.map(e => e.id).join()}:${coinsBucket}`;
      case 'eggs': return eggShopSig();
      case 'decorShop': return decorShopSig();
      case 'fest': return festSig(sel.page);
      case 'arcade': return `${mochiCount(s)}`;
      case 'land': return `${b.territories.join()}:${coinsBucket}`;
      case 'mochi': { const m = s.mochi[sel.uid]; return m ? `${m.home}:${m.pinned}:${seenActivityAt(m.seed, now).act}` : 'gone'; }
      default: return 'static';
    }
  }

  // row helpers
  private line(rows: Rows, text: string | (() => string), size = 24, color: string = CSS.plum, live?: (() => void)[]) {
    // create now so wrapped text is measured before layout
    const t = this.txt(-SHEET_W / 2 + 36, 0, typeof text === 'string' ? text : text(), size, color).setWordWrapWidth(SHEET_W - 72);
    const box = { w: SHEET_W - 72, h: Math.max(size + 8, t.height), wrap: true };
    rows.push({ h: box.h + 8, drop: () => t.destroy(), draw: y => {
      t.setY(y);
      this.sheet!.root.add(t);
      if (typeof text === 'function' && live) live.push(() => setFitted(t, text(), box));
    } });
  }
  private buttons(rows: { h: number; draw: (y: number) => void }[], defs: { label: string; fn: () => void; enabled?: boolean; primary?: boolean; short?: boolean; /** Glows and shakes: something waits there. */ call?: boolean; /** The money symbol of the top bar before the label. */ icon?: 'coin' | 'crystal' | 'egg' | /** A friend: a lit green dot, or an empty ring. */ 'on' | 'off'; /** It makes a sound of its own: no tap sound. */ mute?: boolean }[]) {
    const tall = Math.min(view.ui, 1) * this.frame().tall / Math.min(1, this.frame().k), high = 70 * Math.max(0.86, tall);
    rows.push({ h: high + 22, draw: y => {
      const w = (SHEET_W - 72 - (defs.length - 1) * 14) / defs.length;
      defs.forEach((d, i) => {
        const b: Button = makeButton(this, -SHEET_W / 2 + 36 + w / 2 + i * (w + 14), y + 3 + high / 2, w, high, d.label, () => { if (!this.travelling) { if (!d.mute) this.tap(); d.fn(); } }, d.primary ?? i === 0, defs.length > 2 ? 20 : 24);
        b.setEnabled(d.enabled ?? true, d.short);
        if (d.icon) {   // the same round badge as in the top bar, so Crystals and coins are never mixed up
          const t = b.list[1] as Phaser.GameObjects.Text, r = Math.min(16, high * 0.24), gap = 8; fitText(t, { w: w - r * 2 - gap - 40, h: high - 14 }); const half = t.displayWidth / 2;
          t.x = r + gap / 2;
          if (d.icon === 'egg') {   // the Celestial egg (owner, 2026-12-20), feet and top measured from its picture
            const egg = this.add.image(0, -2, eggKeyForTier(8)), e = eggBox(this, eggKeyForTier(8)), z = Math.min(44, high * 0.6) / e.h, ew = e.w * z; fitText(t, { w: w - ew - gap - 40, h: high - 14 }); t.x = (ew + gap) / 2;
            egg.setScale(z).setPosition(t.x - t.displayWidth / 2 - gap - ew / 2 - e.cx * z, -2 - e.cy * z); b.addAt(egg, 2); this.sheet!.root.add(b); return;
          }
          if (d.icon === 'on' || d.icon === 'off') {
            const q = 10, x = t.x - half - gap - q, dot = this.add.graphics(); if (d.icon === 'on') dot.fillStyle(0x6fe08a, 0.35).fillCircle(x, -1, q + 5).fillStyle(0x39c35c, 1).fillCircle(x, -1, q).lineStyle(3, 0x1f7f3a, 1).strokeCircle(x, -1, q); else dot.fillStyle(0xffffff, 0.7).fillCircle(x, -1, q).lineStyle(3, C.plum, 0.8).strokeCircle(x, -1, q);
            b.addAt(dot, 2); if (d.call) callButton(this, b, w, high, true); this.sheet!.root.add(b); return;
          }
          const at = t.x - half - gap - r, badge = this.add.graphics().fillStyle(d.icon === 'crystal' ? 0x9fd8ff : C.honey, 1).fillCircle(at, -2, r).lineStyle(3, C.plum, 1).strokeCircle(at, -2, r);
          b.addAt([badge, this.txt(at, -2, d.icon === 'crystal' ? '◆' : '¢', d.icon === 'crystal' ? r * 1.05 : r * 1.3, CSS.plum).setOrigin(0.5)], 2);
        }
        if (d.call) callButton(this, b, w, high, true);
        this.sheet!.root.add(b);
      });
    } });
  }

  /** What a Mochi is doing now. Looks like a label, not a button: nothing happens on a tap. */
  private taskRow(rows: { h: number; draw: (y: number) => void }[], text: () => string, live: (() => void)[]) {
    const W = SHEET_W - 72, h = 64;
    rows.push({ h: h + 18, draw: y => {
      const g = this.add.graphics(), box = { w: W - 48, h: h - 14, min: 14 };
      jellyCard(g, -W / 2, y, W, h, 18, mix(paper(), C.mint, 0.4));
      markFrame(g, -W / 2, y, W, h, 4);
      const t = fitText(this.txt(0, y + h / 2, text(), 27, CSS.plum).setOrigin(0.5), box);
      this.sheet!.root.add([g, t]); live.push(() => setFitted(t, text(), box));
    } });
  }

  private skipRow(rows: { h: number; draw: (y: number) => void }[], key: string, timer: Timer | null, egg = false) {
    if (!timer) return;
    const s = game.state, cost = skipCost(s, timer, egg);
    if (this.confirmSkip === key) {
      this.line(rows, cost === 1 ? tr`Spend 1 Crystal to finish now? You have ${fmt(s.ledger.wallet.crystals)}.` : tr`Spend ${fmt(cost)} Crystals to finish now? You have ${fmt(s.ledger.wallet.crystals)}.`, 22, CSS.shadow);
      this.buttons(rows, [
        { label: tr`Yes, spend ${fmt(cost)} ◆`, fn: () => { this.confirmSkip = null; this.act(skipWithCrystals(s, timer, cost, egg), tr('Finished!')); }, enabled: s.ledger.wallet.crystals >= cost, short: true },
        { label: tr('Cancel'), fn: () => { this.confirmSkip = null; this.renderSheet(true); }, primary: false },
      ]);
    } else {
      this.buttons(rows, [{ label: tr`Finish now · ${cost} ◆`, fn: () => { this.confirmSkip = key; this.renderSheet(true); }, primary: false }]);
    }
  }

  private sheetContent(sel: Sheet['sel'], rows: { h: number; draw: (y: number) => void }[], live: (() => void)[]): string {
    if (isPanel(sel)) return drawPanel(this.kit, sel, rows, live);
    if (isKitchen(sel)) return drawKitchen(this.kit, sel, rows, live);
    const s = game.state, b = s.biomes[game.biome], lv = biomeLevel(s, game.biome).level;
    const now = () => game.state.clock.simNow;
    const builderLine = (t: Timer) => {
      const names = (t.builders ?? []).map(u => s.mochi[u]?.name).filter(Boolean);
      return names.length ? tr`Builders: ${names.join(', ')} (${(t.speed ?? 1).toFixed(1)}× faster)` : tr('No free builders: Mochi without a job seat help build faster.');
    };
    const timeWith = (base: number) => {
      const p = buildPlan(s, game.biome, base);
      return p.crew.length ? p.crew.length > 1 ? tr`${duration(p.sec)} with ${p.crew.length} builders` : tr`${duration(p.sec)} with 1 builder` : duration(p.sec);
    };
    if (sel.kind === 'station') {
      const st = b.stations[sel.plot], d = workstationDef(st.type), crews = crewCounts(s), home = !!d.housing;
      const crew = residents(s, game.biome).filter(m => m.home === st.id);
      const perHour = crew.reduce((a, m) => { const rh = rhythmOf(m.seed); return a + workRate(s, m, crews) * 3600 * rh.workPerCycle / rh.cycle; }, 0);
      if (st.level === 0) {
        this.line(rows, home ? tr`${d.name}: a home for ${housingOf(st.type, 1)} more Mochi (${d.housing!.perLevel} or more per upgrade).`
          : tr`${d.name}: Mochi ${DOES[d.action]} here for coins. ${stationWorkers(d, 1)} worker seat(s), one job every ${d.jobSec}s.`);
        if (st.timer) { this.line(rows, () => tr`Building… ${duration(st.timer!.endsAt - now())} left`, 26, CSS.mochi, live); this.line(rows, builderLine(st.timer), 20, CSS.shadow); this.skipRow(rows, sel.plot, st.timer); }
        else if (lv < d.unlock.biomeLevel) this.line(rows, tr`Unlocks at town level ${d.unlock.biomeLevel} (now ${lv}).`, 24, CSS.shadow);
        else this.buttons(rows, [{ label: tr`Build · ${withCoin(sale(s, stationUpgradeCost(d, 0)))} · ${timeWith(stationUpgradeSec(d, 0))}`, fn: () => this.act(upgradeStation(s, game.biome, sel.plot), tr`${d.name} construction started`), enabled: s.ledger.wallet.coins >= sale(s, stationUpgradeCost(d, 0)), short: true }]);
        return d.name;
      }
      if (home) {
        this.line(rows, tr`Level ${st.level} of ${d.maxLevel}  ·  houses ${housingOf(st.type, st.level)} Mochi  ·  town homes ${residents(s, game.biome).length}/${capacity(b)}`);
      } else {
        const seats = stationWorkers(d, st.level);
        this.line(rows, tr`Level ${st.level} of ${d.maxLevel}  ·  ${seats} seat(s)  ·  job every ${d.jobSec}s`);
        this.line(rows, crew.length ? tr`Crew: ${crew.map(m => `${m.name} (${RARITIES[m.tier].name})${m.pinned ? ' 📌' : ''}`).join(', ')}` : tr('No workers yet: hatch more Mochi.'), 22, CSS.shadow);
        this.line(rows, tr`Earns about ${fmt(perHour)} coins/hour.`, 22, CSS.mochi);
        if (d.yields) {
          const item = d.yields, rate = crew.reduce((a, m) => { const rh = rhythmOf(m.seed); return a + (gatherRate(s, m)?.perSec ?? 0) * 3600 * rh.workPerCycle / rh.cycle; }, 0);
          this.line(rows, () => tr`Gathers about ${fmt(rate)} ${itemName(item)} an hour · ${fmt(stock(s, item))} in your bag`, 22, '#8a5a14', live);
        }
      }
      if (st.timer) { this.line(rows, () => tr`Upgrading to ${st.level + 1}… ${duration(st.timer!.endsAt - now())} left`, 24, CSS.mochi, live); this.line(rows, builderLine(st.timer), 20, CSS.shadow); this.skipRow(rows, sel.plot, st.timer); }
      else if (st.level < d.maxLevel) {
        const cost = sale(s, stationUpgradeCost(d, st.level));
        const gain = home ? tr`+${housingOf(st.type, st.level + 1) - housingOf(st.type, st.level)} homes` : tr`+${Math.round((d.incomeGrowth - 1) * 100)}% pay${stationWorkers(d, st.level + 1) > stationWorkers(d, st.level) ? tr(', +1 seat') : ''}`;
        this.line(rows, tr`Next: ${gain}. Looks improve at 5, 10, 20, 40 and 50.`, 20, CSS.shadow);
        this.buttons(rows, [{ label: tr`Upgrade · ${withCoin(cost)} · ${timeWith(stationUpgradeSec(d, st.level))}`, fn: () => this.act(upgradeStation(s, game.biome, sel.plot), tr('Upgrade started')), enabled: s.ledger.wallet.coins >= cost, short: true }]);
      }
      return d.name;
    }
    if (sel.kind === 'biomes') {
      this.line(rows, tr(`Tap a place to travel there. Each has its own Mochi that hatch nowhere else. Raise a town's level to open the next one.`), 20, CSS.shadow);
      for (const d of BIOMES) {
        const x = s.biomes[d.id], here = d.id === game.biome, mochi = pediaFor(s, d.id);
        this.line(rows, tr`${BIOME_BLURB[d.id] ?? ''} ${mochi.filter(e => e.hatched > 0).length}/${mochi.length} Mochi found.`, 20, CSS.mochi);
        if (!x.unlocked) {
          const prev = d.unlock!.biome, open = s.biomes[prev].unlocked;
          this.buttons(rows, [{ label: open ? tr`🔒 ${d.name} · needs ${biomeDef(prev).name} Lv ${d.unlock!.level} (now ${biomeLevel(s, prev).level})` : tr`🔒 ${d.name} · after ${biomeDef(prev).name}`, fn: () => {}, enabled: false, primary: false }]);
          continue;
        }
        const eggs = x.hatchery.slots.filter(i => i && i.readyAt <= now()).length;
        this.buttons(rows, [{ label: tr`${here ? '● ' : ''}${d.name} · Lv ${biomeLevel(s, d.id).level} · ${residents(s, d.id).length}/${capacity(x)} Mochi · ${withCoin(incomePerHour(s, d.id))}/h${eggs ? tr` · ${eggs} ready` : ''}`,
          fn: () => this.travel(d.id), enabled: !here, primary: !here }]);
      }
      if (fractalOpen(s)) { settleFractal(s); this.line(rows, tr('A quiet planet among the stars.'), 20, CSS.mochi); this.buttons(rows, [{ label: tr`${FRACTAL.name} · Lv ${s.fractal.level} · ${fractalHome(s)} Mochi${fractalReady(s) ? tr` · ${fractalReady(s)} ready` : ''}`, fn: () => void this.enterFractal() }]); }
      this.buttons(rows, [{ label: tr`See all of ${biomeDef(game.biome).name}`, fn: () => { this.closeSheet(); this.world.overview(); }, primary: false }]);
      return tr('Mochi Towns');
    }
    if (sel.kind === 'echo') {   // the first word anybody hears of the hidden town
      if (fractalOpen(s)) { this.line(rows, tr('The way between the stars stands open.'), 24, CSS.shadow); this.buttons(rows, [{ label: tr`Go to ${FRACTAL.name}`, fn: () => void this.enterFractal() }]); return FRACTAL.name; }
      const cost = fractalPrice(s); this.line(rows, tr('It hums very softly. Between its shards shines a sky you have never seen.'), 24, CSS.shadow);
      this.line(rows, tr`Do you want to unlock the ${FRACTAL.name}?`, 24, CSS.plum);
      this.buttons(rows, [{ label: tr`Unlock · ${withCoin(cost)}`, fn: () => { if (this.act(openFractal(s))) { game.save(); this.closeSheet(); this.fractalNews(); } }, enabled: s.ledger.wallet.coins >= cost, short: true }]);
      return tr('A faint echo');
    }
    if (sel.kind === 'menu') {
      if (owns(s, 'supporter_pack')) this.line(rows, tr('♥ Mochi Hollow Supporter. Thank you!'), 24, CSS.hollow);
      // Decorate has its own place in the bar; only a save that has no Goals yet (nothing hatched) finds it here.
      // The Mochi button at the top opens the Mochipedia, so the list of the Mochi who live here, with what each one earns, is here: "Mochi on map" (owner, 2026-12-22). Before the first Mochi the Mochipedia is here instead.
      const bar = featureOpen(s, 'goals'), first = featureOpen(s, 'mochi') ? { label: tr('Mochi on map'), fn: () => { this.rosterPage = 0; this.openSheet({ kind: 'roster' }); } } : { label: tr('Mochipedia'), fn: () => this.openSheet({ kind: 'pedia', biome: game.biome }) };
      this.buttons(rows, [first, bar ? { label: tr('Shop'), fn: () => this.openSheet({ kind: 'shop' }), primary: false } : { label: tr('Decorate'), fn: () => this.openSheet({ kind: 'decor' }), primary: true }]);
      this.buttons(rows, bar ? [{ label: tr('Settings'), fn: () => this.openSheet({ kind: 'settings' }), primary: false }] : [{ label: tr('Shop'), fn: () => this.openSheet({ kind: 'shop' }), primary: false }, { label: tr('Settings'), fn: () => this.openSheet({ kind: 'settings' }) }]);
      if (import.meta.env.DEV) this.buttons(rows, [{ label: 'Dev tools', fn: () => this.openSheet({ kind: 'dev' }), primary: false }]);
      this.buttons(rows, [{ label: tr('Back to title'), fn: () => { this.scene.stop(); this.scene.stop('World'); this.scene.start('Title'); }, primary: false }]);
      return tr('Menu');
    }
    if (sel.kind === 'friends') {
      const f = this.friends, me = s.social, list = f.list ?? [], names = me?.names ?? {}, nameOf = (c: string) => names[c] ?? tr`Friend ${showCode(c)}`;
      const now = () => (f.now ?? Date.now()) + (performance.now() - (f.at ?? performance.now())), act = (t: number) => activeText(now() - t);
      const one = sel.who ? list.find(x => x.code === sel.who) : undefined, waits = (f.trades ?? []).filter(x => x.state === 'asked' || x.state === 'answered');
      if (sel.trade) return this.tradeRows(rows, sel.trade);
      if (one) {   // one friend's card: everything that can be done with a friend goes here, so the list stays one button each
        this.line(rows, nameOf(one.code), 34, CSS.hollow);
        { const a = act(one.seen); this.buttons(rows, [{ label: a.on ? a.text : tr`Offline · ${a.text}`, fn: () => undefined, primary: false, icon: a.on ? 'on' : 'off' }]); }
        if (names[one.code]) this.line(rows, tr`Code ${showCode(one.code)}`, 22, CSS.shadow);
        if (sel.sure) { this.line(rows, tr('Remove this friend? You will leave their list too.'), 22, CSS.short); this.buttons(rows, [{ label: tr('Keep'), fn: () => this.openSheet({ kind: 'friends', who: one.code }), primary: false }, { label: tr('Yes, remove'), fn: () => { this.openSheet({ kind: 'friends' }); void this.friendDo('remove', one.code); }, primary: false }]); }
        else this.buttons(rows, [{ label: tr('Give a nickname'), fn: () => { void askText({ title: tr('A nickname for this friend'), hint: tr('Only you see it.'), value: names[one.code] ?? '', max: 16, ok: tr('Save') }).then(n => { if (n === null || !this.scene.isActive()) return; const to = socialOf(s).names; if (n) to[one.code] = n; else delete to[one.code]; game.commit(); game.save(); this.renderSheet(true); }); }, primary: false },
          { label: tr('Remove friend'), fn: () => this.openSheet({ kind: 'friends', who: one.code, sure: true }), primary: false, enabled: !f.busy }]);
        if (!sel.sure) { const sentAt = f.bagged?.find(x => x.code === one.code)?.seen, left = sentAt === undefined ? 0 : Math.max(1, Math.ceil((sentAt + BAG_EVERY - now()) / HOUR));
          this.buttons(rows, [{ label: sentAt === undefined ? tr('Send a coin bag') : tr`Coin bag sent · next in ${left} h`, fn: () => void this.friendDo('bag', one.code), enabled: sentAt === undefined && !f.busy }]);
          const ours = waits.find(x => x.code === one.code); this.buttons(rows, [{ label: ours ? tr('Look at our trade') : tr('Trade Mochi and cards'), fn: () => this.openSheet({ kind: 'friends', trade: { code: one.code, id: ours?.id, picks: [] } }), call: !!ours && tradeWaits(ours) }]); }
        this.buttons(rows, [{ label: tr('Back to friends'), fn: () => this.openSheet({ kind: 'friends' }), primary: false }]);
        return tr('Friend');
      }
      this.line(rows, tr('Your friend code'), 22, CSS.shadow);
      this.line(rows, me?.code ? showCode(me.code) : f.busy ? tr('Asking for your code…') : tr('No code yet'), 44, CSS.hollow);
      this.line(rows, tr('Give this code to a friend, or type in theirs. When the other one says yes, you are friends.'), 20, CSS.shadow);
      this.buttons(rows, [{ label: tr('Copy my code'), fn: () => { void navigator.clipboard?.writeText(showCode(me?.code ?? '')).then(() => this.toast(tr('Code copied!'), '#4d7a45'), () => this.toast(tr('Could not copy. Please write it down.'), CSS.short)); }, enabled: !!me?.code, primary: false },
        { label: tr('Add a friend'), fn: () => { void askText({ title: tr('Your friend\'s code'), hint: tr('8 letters and numbers'), max: CODE_LENGTH + 1, ok: tr('Add'), tidy: t => { const c = cleanCode(t).slice(0, CODE_LENGTH); return c.length > 4 ? `${c.slice(0, 4)}-${c.slice(4)}` : c; } }).then(c => { if (c && this.scene.isActive()) void this.friendDo('add', cleanCode(c)); }); }, enabled: !!me?.code && !f.busy }]);
      if (f.error) { this.line(rows, f.error, 22, CSS.short); if (!me?.code) this.buttons(rows, [{ label: tr('Try again'), fn: () => void this.friendDo('join'), enabled: !f.busy, primary: false }]); }
      for (const x of f.requests ?? []) {
        this.line(rows, tr`${showCode(x.code)} wants to be your friend`, 24, CSS.mochi);
        this.buttons(rows, [{ label: tr('Yes, be friends'), fn: () => void this.friendDo('accept', x.code), enabled: !f.busy }, { label: tr('No thanks'), fn: () => void this.friendDo('decline', x.code), enabled: !f.busy, primary: false }]);
      }
      for (const x of waits) { const mine = tradeWaits(x); this.buttons(rows, [{ label: mine ? x.mine ? tr`${nameOf(x.code)} made an offer back` : tr`${nameOf(x.code)} wants to trade` : tr`Trade with ${nameOf(x.code)} · waiting for them`, fn: () => this.openSheet({ kind: 'friends', trade: { code: x.code, id: x.id, picks: [] } }), primary: mine, call: mine }]); }
      for (const [id, h] of Object.entries(heldTrades(s))) if (f.trades && !f.trades.some(x => x.id === id)) this.buttons(rows, [{ label: tr`Trade with ${nameOf(h.with)} · not sent yet. Try again`, fn: () => void this.friendDo('friends'), enabled: !f.busy, primary: false }]);   // the connection broke on the way: what was set aside waits until the server tells what it knows
      if (f.bags?.length) {
        const can = (f.opens ?? 0) > 0;
        this.line(rows, can ? tr`Coin bags from friends · ${fmt(coinBag(s))} coins each` : tr('You opened all your coin bags for today. These wait for you.'), 22, can ? CSS.mochi : CSS.shadow);
        for (const x of f.bags) this.buttons(rows, [{ label: tr`Open ${nameOf(x.code)}'s coin bag`, icon: 'coin', fn: () => void this.friendDo('open', x.code), enabled: can && !f.busy }]);
      }
      for (const c of f.sent ?? []) this.buttons(rows, [{ label: tr`Asked ${showCode(c)}`, fn: () => undefined, enabled: false, primary: false }, { label: tr('Take back'), short: true, fn: () => void this.friendDo('decline', c), enabled: !f.busy, primary: false }]);
      this.line(rows, list.length ? tr`Friends: ${list.length} of ${FRIEND_MAX}` : f.busy ? tr('Looking for your friends…') : me?.code ? tr('No friends yet. Add one with their code!') : '', 24, CSS.plum);
      if (list.length) { const free = list.filter(x => !f.bagged?.some(b => b.code === x.code)).length; this.buttons(rows, [{ label: !free ? tr('Coin bags sent to every friend') : free === list.length ? tr('Send a coin bag to every friend') : free === 1 ? tr('Send a coin bag to 1 friend') : tr`Send a coin bag to ${free} friends`, fn: () => void this.friendDo('bag'), enabled: free > 0 && !f.busy }]); }
      for (const x of [...list].sort((p, q) => q.seen - p.seen)) this.buttons(rows, [{ label: `${nameOf(x.code)} · ${act(x.seen).text}`, icon: act(x.seen).on ? 'on' : 'off', fn: () => this.openSheet({ kind: 'friends', who: x.code }), primary: false }]);
      return tr('Friends');
    }
    if (sel.kind === 'shop') {
      drawShop(this.kit, rows, sel);
      // mhNoAds: set by the store picture tools, whose pictures must look like the released game (which has no ad row)
      if (!game.hasAds || (sel.tab ?? 'crystals') !== 'crystals' || (globalThis as { mhNoAds?: boolean }).mhNoAds) return shopTitle;
      const r = adReward(s), left = adStatus(s).left;
      this.line(rows, tr('Watch an ad'), 28);
      this.line(rows, r.crystals === 1 ? tr`You get ${fmt(r.coins)} coins and 1 Crystal.` : tr`You get ${fmt(r.coins)} coins and ${fmt(r.crystals)} Crystals.`, 24, CSS.mochi);
      if (left) this.line(rows, tr`Ads left: ${left} of ${ADS.perRound}`, 22, CSS.shadow);
      else this.line(rows, () => tr`More ads in ${countdown(adStatus(game.state).wait)}`, 22, CSS.shadow, live);
      this.buttons(rows, [{ label: tr('Watch'), fn: () => void this.watchAd(), enabled: left > 0 && !game.adPlaying }]);
      return shopTitle;
    }
    if (sel.kind === 'roster') {
      const all = residents(s, game.biome).sort((x, y) => y.tier - x.tier || x.uid.localeCompare(y.uid));
      const per = 7, pages = Math.max(1, Math.ceil(all.length / per)), page = Math.min(this.rosterPage, pages - 1);
      const jobless = all.filter(m => !m.home).length;
      this.line(rows, tr`${all.length}/${capacity(b)} Mochi · ${all.length - jobless} working · ${jobless} without a seat (they build)`, 22, CSS.shadow);
      const crews2 = crewCounts(s);
      for (const m of all.slice(page * per, page * per + per)) {
        const job = isAway(s, m.uid) ? tr('On a journey') : isReader(m.index) ? tr('Reading a book') : m.home ? workstationDef(b.stations[m.home.split(':')[1]].type).name : tr('Builder / free');
        const rh = rhythmOf(m.seed), ph = workRate(s, m, crews2) * 3600 * rh.workPerCycle / rh.cycle;
        this.buttons(rows, [{ label: `${m.name} · ${RARITIES[m.tier].name} · ${job}${m.pinned ? ' 📌' : ''} · ${withCoin(ph)}/h`, fn: () => this.world.select({ kind: 'mochi', uid: m.uid }), primary: false }]);
      }
      if (!all.length) this.line(rows, tr('No Mochi yet: warm an egg at the hatchery!'));
      this.buttons(rows, [{ label: tr('Open the Mochipedia'), fn: () => this.openSheet({ kind: 'pedia', biome: game.biome }) }]);
      if (pages > 1) this.buttons(rows, [
        { label: tr('‹ Prev'), fn: () => { this.rosterPage = Math.max(0, page - 1); this.renderSheet(true); }, enabled: page > 0, primary: false },
        { label: tr`Page ${page + 1}/${pages}`, fn: () => {}, enabled: false, primary: false },
        { label: tr('Next ›'), fn: () => { this.rosterPage = Math.min(pages - 1, page + 1); this.renderSheet(true); }, enabled: page < pages - 1, primary: false },
      ]);
      return tr('Mochi on map');
    }
    if (sel.kind === 'hatchery') {
      const h = b.hatchery, n = eggSlots(h.level), full = residents(s, game.biome).length + h.slots.filter(Boolean).length >= capacity(b);
      const done = finishedTiers(s, game.biome), odds = nextEggOdds(b, done), any = odds.some(p => p > 0), left = pityLeft(b), missing = (from: number) => openOdds(s, game.biome).some((p, t) => t >= from && p > 0);
      this.line(rows, tr`Level ${h.level}  ·  ${n} egg slot(s)  ·  homes ${residents(s, game.biome).length}/${capacity(b)}`);
      if (!any) this.line(rows, noEggsWhy(s, game.biome), 22, CSS.mochi);
      else this.line(rows, tr('Next egg: ') + odds.map((p, i) => [p, i] as const).filter(([p]) => p > 0.0005).map(([p, i]) => `${RARITIES[i].name} ${(p * 100).toFixed(p < 0.01 ? 2 : 1)}%`).join(' · '), 18, CSS.shadow);
      const within = (name: string, k: number | null) => k === null ? '' : k === 1 ? tr`${name} or better: guaranteed next egg!` : tr`${name} or better within ${k} eggs`;
      const pity = [missing(PITY.rareTier) && within(RARITIES[PITY.rareTier].name, left.rare), missing(PITY.highTier) && within(RARITIES[PITY.highTier].name, left.high)].filter(Boolean).join('  ·  ');
      if (pity) this.line(rows, pity, 20, CSS.mochi);
      if (done.size && any) this.line(rows, tr`Finished here: ${[...done].map(t => RARITIES[t].name).join(', ')} ✓`, 18, CSS.mochi);
      if (any) this.line(rows, tr`Hatch within ${PITY.quickSec / 60} min of an egg being ready and it counts double.`, 18, CSS.shadow);
      for (let i = 0; i < n; i++) {
        const inc = h.slots[i];
        if (!inc) {
          const eggs = bagFor(s, game.biome), special = eggs.some(e => e.prize || e.winter || e.family), nothing = !any && !special, pick = special || eggs.some(e => e.atLeast), bag = tr`${eggs.length} in bag`;
          const [label, go, primary]: [string, (() => void) | null, boolean] = full ? [tr('Town full'), null, false] : nothing ? [tr('Nothing new to hatch'), null, false]
            : pick ? [tr`Choose an egg · ${bag}`, () => { this.bagPage = 0; this.openSheet({ kind: 'bag', slot: i }); }, true]
            : eggs.length ? [tr`Warm an egg · ${bag}`, () => this.act(incubate(s, game.biome, i), tr('Egg is warming up…')), true]
            : [tr('Visit the Egg Merchant'), () => this.world.select({ kind: 'eggs' }), false];
          this.slotLine(rows, i, null, '', '', live, () => { const b = makeButton(this, 88, 0, 432, 68, label, () => { this.tap(); go?.(); }, primary, 23); b.setEnabled(!!go); return [b]; });
        } else if (inc.readyAt <= now()) {
          this.slotLine(rows, i, inc, tr('Ready!'), inc.fed ? tr`Ate ${FRUIT[inc.fed].name}` : tr('Wants to come out'), live, () => [makeButton(this, 174, 0, 260, 68, tr('Hatch!'), () => { this.tap(); this.hatch(i); }, true, 25)]);
        } else {
          const egg: Timer = { startedAt: inc.startedAt, get endsAt() { return inc.readyAt; }, set endsAt(v: number) { inc.readyAt = v; } };
          if (this.confirmSkip === `slot${i}`) { this.skipRow(rows, `slot${i}`, egg, true); continue; }
          this.slotLine(rows, i, inc, () => tr`${duration(Math.max(0, inc.readyAt - now()))} left`, inc.fed ? tr`Ate ${FRUIT[inc.fed].name}` : tr('Egg is warming up'), live, () => {
            const skip = makeButton(this, 118, 0, 154, 68, tr`Finish · ${skipCost(s, egg, true)}\u00a0◆`, () => { this.tap(); this.confirmSkip = `slot${i}`; this.renderSheet(true); }, false, 21);
            const feed = makeButton(this, 254, 0, 100, 68, inc.fed ? tr('Fed ✓') : tr('Feed'), () => { this.tap(); this.openSheet({ kind: 'feed', slot: i }); }, true, 21);
            feed.setEnabled(!inc.fed && FRUIT_IDS.some(k => s.fruit[k] > 0));
            return [skip, feed];
          });
        }
      }
      const trip = journeyStage(s, game.biome);
      if (trip === 'home' && !journeysOpen(s)) this.line(rows, tr`Journeys open at ${JOURNEY.needMochi} Mochi. You have ${mochiCount(s)}.`, 20, CSS.shadow);
      else if (residents(s, game.biome).length) this.buttons(rows, [{ label: trip === 'home' ? tr('Send Mochi on a journey') : trip === 'back' ? tr('Your travellers are home!') : tr('Mochi on a journey'), fn: () => this.openSheet({ kind: 'journey' }), primary: trip !== 'away' }]);
      if (h.timer) { this.line(rows, () => tr`Upgrading to ${h.level + 1}… ${duration(h.timer!.endsAt - now())} left`, 24, CSS.mochi, live); this.line(rows, builderLine(h.timer), 20, CSS.shadow); this.skipRow(rows, 'hatch', h.timer); }
      else if (h.level < HATCHERY.maxLevel) {
        const cost = sale(s, hatcheryUpgradeCost(h.level, game.biome));
        this.line(rows, tr`Next level: better odds, faster eggs (${duration(incubationTime(0, h.level + 1, game.biome))} for Common)${eggSlots(h.level + 1) > n ? tr(', +1 slot') : ''}.`, 20, CSS.shadow);
        this.buttons(rows, [{ label: tr`Upgrade hatchery · ${withCoin(cost)} · ${timeWith(hatcheryUpgradeSec(h.level, game.biome))}`, fn: () => this.act(upgradeHatchery(s, game.biome), tr('Hatchery upgrade started')), enabled: s.ledger.wallet.coins >= cost, short: true, primary: false }]);
      }
      return tr('Hatchery');
    }
    if (sel.kind === 'bag') {
      const eggs = bagFor(s, game.biome), other = s.eggs.length - eggs.length;
      const warm = (id: string) => { if (this.act(incubate(s, game.biome, sel.slot, id), tr('Egg is warming up…'))) this.openSheet({ kind: 'hatchery' }); };
      const list = eggPiles(eggs, game.biome, b.hatchery.level);
      this.line(rows, tr`Which egg should warm up in slot ${sel.slot + 1}?`, 24);
      const per = 8, pages = Math.ceil(list.length / per), page = Math.min(this.bagPage, Math.max(0, pages - 1)), here = list.slice(page * per, page * per + per);
      const turn = (n: number) => { this.bagPage = n; this.renderSheet(true); };
      if (this.kit.need('portraits', here.filter(x => x.art).map(x => x.art))) drawEggs(this.kit, rows, here, x => warm(x.id)); else this.line(rows, tr('Looking in your bag…'), 24, CSS.shadow);
      if (pages > 1) this.buttons(rows, [{ label: tr('‹ Prev'), fn: () => turn(page - 1), enabled: page > 0, primary: false }, { label: tr`Page ${page + 1}/${pages}`, fn: () => {}, enabled: false, primary: false },
        { label: tr('Next ›'), fn: () => turn(page + 1), enabled: page < pages - 1, primary: false }]);
      const shut = BIOMES.filter(x => !s.biomes[x.id]?.unlocked).map(x => ({ x, n: s.eggs.filter(e => e.biome === x.id).length })).filter(q => q.n), away = other - shut.reduce((a, q) => a + q.n, 0);
      if (away > 0) this.line(rows, tr`Eggs for other towns: ${away}. Travel there to warm them.`, 20, CSS.shadow);
      if (shut.length) this.line(rows, tr`Waiting for ${shut.map(q => `${q.x.name} (${q.n})`).join(', ')} to open.`, 20, CSS.shadow);
      this.buttons(rows, [{ label: tr('Egg Merchant'), fn: () => this.world.select({ kind: 'eggs' }), primary: false }, { label: tr('Back'), fn: () => this.openSheet({ kind: 'hatchery' }), primary: false }]);
      return tr('Choose an egg');
    }
    if (sel.kind === 'builds') return drawBuilds(this.kit, rows, live, sel, plot => this.world.select(plot === null ? { kind: 'hatchery' } : { kind: 'station', plot }));
    if (sel.kind === 'fest') return drawFest(this.kit, rows, live, sel.page);
    if (sel.kind === 'eggs') return drawEggShop(this.kit, rows, live);
    if (sel.kind === 'decorShop') return drawDecorShop(this.kit, rows, live);
    if (sel.kind === 'arcade') {
      this.line(rows, tr`Four machines in one place: ${MACHINES.names.capsule}, ${MACHINES.names.mart}, ${MACHINES.names.claw} and ${MACHINES.names.pusher}.`);
      this.line(rows, tr`The arcade opens when you have ${MACHINES.needMochi} Mochi. You have ${mochiCount(s)}.`, 24, CSS.shadow);
      return ARCADE.name;
    }
    if (sel.kind === 'land') {
      const t = biomeDef(game.biome).territories.find(x => x.id === sel.id)!;
      if (b.territories.includes(t.id)) { this.line(rows, tr('Already yours!')); return t.name; }
      this.line(rows, tr`New land: +${t.population} Mochi homes, ${t.plots.length} build plot(s) (${t.plots.map(p => workstationDef(p.station).name).join(', ')}), and ${t.spots.length} play/rest spot(s).`);
      if (lv < t.biomeLevel) this.line(rows, tr`Needs town level ${t.biomeLevel} (now ${lv}).`, 24, CSS.shadow);
      this.buttons(rows, [{ label: tr`Unlock · ${withCoin(sale(s, t.cost))}`, fn: () => { if (this.act(unlockTerritory(s, game.biome, t.id), tr`${t.name} unlocked!`)) { this.closeSheet(); this.restartWorld(); } }, enabled: lv >= t.biomeLevel && s.ledger.wallet.coins >= sale(s, t.cost), short: lv >= t.biomeLevel }]);
      return t.name;
    }
    if (sel.kind === 'mochi') {
      const m = s.mochi[sel.uid];
      if (!m) return tr('Mochi');
      const r = RARITIES[m.tier], rh = rhythmOf(m.seed);
      const reader = isReader(m.index);
      this.line(rows, reader ? `${r.name} · ${biomeDef(m.biome).name}` : tr`${r.name} · ${biomeDef(m.biome).name} · ${fmt(r.production)}× coins`, 24, r.color);
      const away = () => isAway(s, m.uid);
      this.line(rows, () => { const r = restLeft(game.state, m); return away() ? tr('Exploring right now') : !journeysOpen(game.state) ? tr`Journeys open at ${JOURNEY.needMochi} Mochi` : r ? tr`Can go on a journey again in ${timer(r)}` : tr('Rested: can go on a journey'); }, 20, '#8a5a14', live);
      this.line(rows, tr`Traits: productivity ${m.attrs.productivity.toFixed(2)} · building ${(reader ? builderPower(m) / r.construction : m.attrs.construction).toFixed(2)} · speed ${m.attrs.speed.toFixed(2)} · luck ${m.attrs.luck.toFixed(2)} · loves ${m.specialty}`, 18, CSS.shadow);
      if (reader) this.line(rows, tr('Earns no coins. Reads beside water and wind chimes. Builds when no other Mochi is free, and far faster than anyone else.'), 20, CSS.plum);
      else this.line(rows, tr`Earns about ${fmt(workRate(s, m) * 3600 * rh.workPerCycle / rh.cycle)} coins/hour · works ${Math.round(rh.workPerCycle / rh.cycle * 100)}% of the day`, 20, CSS.plum);
      this.taskRow(rows, () => {
        const a = seenActivityAt(m.seed, now()), st = m.home ? workstationDef(s.biomes[game.biome].stations[m.home.split(':')[1]].type) : null;
        const building = [b.hatchery.timer, ...Object.values(b.stations).map(x => x.timer)].some(t => t?.builders?.includes(m.uid));
        const agent = this.world.agents.get(m.uid), strolling = !!agent?.strolls, walking = agent?.activity === 'travel', words = taskWords({ act: a.act, station: st?.id ?? null, stationName: st?.name, building, away: away(), walking, strolling, mood: agent?.strollMood, reader });
        return away() || walking || strolling || reader ? words : tr`${words} · ${duration(a.end - now())} more`;
      }, live);
      // pinning is gone from the panel; a Mochi pinned in an older version can still be set free
      if (m.pinned) this.buttons(rows, [{ label: tr('Let it choose its own job'), fn: () => { this.act(pinMochi(s, m.uid, null)); this.world.agents.get(m.uid)?.replan(); }, enabled: !away(), primary: false }]);
      return m.name;
    }
    if (import.meta.env.DEV && sel.kind === 'dev') {
      this.line(rows, 'Development tools (hidden in release builds).', 20, CSS.shadow);
      const grant = (cur: 'coins' | 'crystals', n: number) => { credit(s.ledger, cur, n, `dev_${Date.now()}_${Math.random()}`); game.commit(); };
      this.buttons(rows, [{ label: '+1K coins', fn: () => grant('coins', 1e3) }, { label: '+1M coins', fn: () => grant('coins', 1e6) }, { label: '+50 ◆', fn: () => grant('crystals', 50), primary: false }]);
      this.buttons(rows, [{ label: 'Skip 10 min', fn: () => { devSkip(600); game.tick(); } }, { label: 'Skip 1 h', fn: () => { devSkip(3600); game.tick(); } }, { label: 'Skip 8 h', fn: () => { devSkip(8 * 3600); game.tick(); }, primary: false }]);
      this.buttons(rows, [{ label: '+10 test Mochi', fn: () => this.world.addGhosts(10) }, { label: '+50 test Mochi', fn: () => this.world.addGhosts(50) }, { label: 'Clear test', fn: () => this.world.clearGhosts(), primary: false }]);
      this.buttons(rows, [{ label: 'Walk grid', fn: () => this.world.toggleNavDebug(), primary: false }, { label: 'Reset save', fn: () => { game.reset(); this.closeSheet(); this.restartWorld(); }, primary: false }]);
      this.buttons(rows, [...([['Winter on', true], ['Winter off', false], ['Real date', null]] as const).map(([label, on]) => ({ label, fn: () => { setDevWinter(on); game.tick(); }, primary: false }))]);
      this.buttons(rows, [{ label: 'One pack of each', fn: () => { for (let k = 0; k < EGG_KINDS; k++) givePack(s, game.biome, k); game.commit(); this.toast('15 card packs (dev)'); } }, { label: '+3 Common packs', fn: () => { for (let i = 0; i < 3; i++) givePack(s, game.biome, 0); game.commit(); }, primary: false }]);
      this.buttons(rows, [{ label: 'Start a concert', fn: () => { this.closeSheet(); if (!this.world.startConcert()) this.toast('Expand this town first: the stage comes with the larger town'); } }, { label: 'Next part', fn: () => this.world.show?.skip(), primary: false }]);
      // one button per stage: goes there, makes the town larger for the test if it is not yet (the test save only), and starts a concert
      const gig = (b: string) => { const x = s.biomes[b]; if (!x.unlocked) { x.unlocked = true; x.unlockedAt = now(); } x.wide = true; game.visit(b); game.commit(); this.restartWorld(); this.time.delayedCall(2200, () => { if (game.biome !== b) return; if (this.world.agents.size < 12) this.world.addGhosts(16); this.world.startConcert(); }); };
      this.line(rows, 'Test concert on each stage:', 20, CSS.shadow);
      this.buttons(rows, BIOMES.slice(0, 3).map(d => ({ label: d.name.split(' ')[0], fn: () => gig(d.id) })));
      this.buttons(rows, BIOMES.slice(3, 5).map(d => ({ label: d.name.split(' ')[0], fn: () => gig(d.id) })));
      this.line(rows, 'Listen, to choose the encore song:', 20, CSS.shadow);
      this.buttons(rows, [{ label: '♪ New Game+', fn: () => music.preview('new_game_plus') }, { label: '♪ NG+ Remix', fn: () => music.preview('new_game_remix') }, { label: 'Usual music', fn: () => music.preview(null), primary: false }]);
      this.buttons(rows, [{ label: 'ReaderGecko egg', fn: () => {   // an egg that holds him, ready to hatch at this town's hatchery: to see his reveal and his reading
        const slots = s.biomes[game.biome].hatchery.slots, free = Array.from({ length: eggSlots(s.biomes[game.biome].hatchery.level) }, (_, i) => i).find(i => !slots[i]);
        if (free === undefined) { this.toast('Hatch an egg first: every hatchery slot is taken'); return; }
        slots[free] = { id: `inc_dev${Date.now()}`, tier: READER_GECKO.tier, index: readerIndex(game.biome), speciesId: speciesFor(game.biome, READER_GECKO.tier, readerIndex(game.biome)).id, seed: Math.floor(Math.random() * 1e9), startedAt: now(), readyAt: now(), prize: true };
        game.commit(); this.closeSheet(); this.toast('A ReaderGecko egg is ready at the hatchery (dev)');
      } }]);
      // the hidden egg: Starlight Grotto at level 25, coins for it, and a way to find it again for the first time
      this.buttons(rows, [{ label: 'Hidden egg', fn: () => { const b = FRACTAL.egg.biome, x = s.biomes[b]; if (!x.unlocked) { x.unlocked = true; x.unlockedAt = now(); } x.bestScore = Math.max(x.bestScore, scoreForLevel(FRACTAL.egg.level)); s.fractal = newFractal(); grant('coins', fractalPrice(s) * 1.5); game.visit(b); game.commit(); this.restartWorld(); } }]);
      this.buttons(rows, [{ label: 'Visitor now', fn: () => { s.adv.next[game.biome] = s.clock.simNow; s.adv.here = {}; this.closeSheet(); }, primary: false }]);
      this.buttons(rows, [{ label: 'Unlock next town', fn: () => {
        const d = BIOMES.find(x => !s.biomes[x.id].unlocked);
        if (d) { s.biomes[d.id].unlocked = true; s.biomes[d.id].unlockedAt = now(); game.commit(); this.toast(`${d.name} unlocked (dev)`); }
      }, primary: false }]);
      return 'Dev panel';
    }
    return '';
  }

  /** Cover the old map, then switch. World-ready (or a timeout) reveals it. */
  private async travel(id: string): Promise<void> {
    if (!this.world.sys.isActive() || this.travelling || this.modal ||
        id === game.biome || !game.state.biomes[id]?.unlocked) return;
    this.travelling = true;
    const token = ++this.tripToken;
    this.closeSheet();
    try {
      await CloudScene.of(this).cover(biomeDef(id).name);
      // A scene shutdown during the animation must not switch maps afterwards.
      if (token !== this.tripToken || !this.sys.isActive()) return;
      if (!game.visit(id)) throw new Error('Destination is no longer unlocked');
      this.tripTimer = window.setTimeout(() => void this.endTrip(token, false), 30_000);
      this.restartWorld();
    } catch (err) {
      console.error('Town travel failed', err);
      await this.endTrip(token, false);
    }
  }

  /** Behind the clouds. A window opened late (its pictures had to load first) closes: a new map frees pictures a book may still show. */
  private restartWorld(): void { if (this.modal) this.closeModal(); this.closeSheet(); this.world.scene.restart(); }

  private clearTripTimer(): void {
    if (this.tripTimer !== undefined) window.clearTimeout(this.tripTimer);
    this.tripTimer = undefined;
  }

  private onWorldReady(): void {
    this.closeSheet();
    if (this.travelling) { const token = this.tripToken, wait = this.buildUntil - this.time.now; this.buildUntil = 0; if (wait > 0) this.time.delayedCall(wait, () => void this.endTrip(token, true)); else void this.endTrip(token, true); }
    else this.checkOffline();
  }

  private async endTrip(token: number, arrived: boolean): Promise<void> {
    if (token !== this.tripToken || !this.travelling || this.tripEnding) return;
    this.tripEnding = true;
    this.clearTripTimer();
    try {
      await CloudScene.of(this).reveal();
    } catch (err) {
      console.error('Town reveal failed', err);
      this.game.scene.stop('Clouds');
    } finally {
      if (token === this.tripToken && this.sys.isActive()) {
        this.travelling = this.tripEnding = false;
        if (this.world.sys.isActive()) {
          if (arrived) this.toast(tr`Welcome to ${biomeDef(game.biome).name}`, '#4d7a45');
          this.checkOffline();
        }
      }
    }
  }
  private onUnlocked(id: string): void {
    this.toast(tr`New town unlocked: ${biomeDef(id).name}! Open Mochi Towns to visit.`, '#8a5a14');
  }

  // ---------------------------------------------------------------- modals
  /** `onClose` runs once, however the window is closed (button or Android Back). */
  private openModal(h: number, onClose?: () => void, bare = false, w = 600): Phaser.GameObjects.Container {
    this.modal?.destroy(); this.modalFree = false;
    this.modalClosed = onClose;
    const { width: W, height: H } = this.scale;
    const m = this.add.container(0, 0).setDepth(100);
    const dim = this.add.rectangle(0, 0, W, H, C.plumDeep, 0.6).setOrigin(0).setInteractive();
    const panel = this.add.container(W / 2, H / 2);
    const g = this.add.graphics();
    jellyPanel(g, -w / 2, -h / 2, w, h, 40, { body: 1 });
    markFrame(g, -w / 2, -h / 2, w, h, 8);
    if (bare) g.destroy(); else panel.add(g);
    m.add([dim, panel]);
    this.modal = m; this.modalSize = { w: bare ? Math.max(700, w) : w, h };
    const z = this.modalScale(); panel.setScale(0.85 * z).setAlpha(0);
    this.tweens.add({ targets: panel, scale: z, alpha: 1, duration: 220, ease: 'Back.Out' });
    return panel;
  }
  /** The Mochipedia. It has its own window: the pages turn, everything else stays still. */
  private book?: PediaBook;
  private bookSpread(): boolean { const { width: W, height: H } = this.scale, e = this.edge, w = W - e.left - e.right - 16, h = H - e.top - e.bottom - 16, z = (bw: number, bh: number) => Math.min(view.ui, w / bw, h / bh); return z(1508, 752) >= z(700, 908) * 0.9; }
  private openBook(at: BookAt): void {
    const spread = this.bookSpread(), book = new PediaBook(this, spread, { close: () => { this.tap(); if (this.book === book) this.closeModal(); }, tap: () => this.tap(), twins: () => { if (this.book !== book) return; this.twinsFrom = book.place; this.closeModal(); this.openTwins(); }, rustle: () => sfx(this, 'mh_k_page', 0.4), audit: () => { if (import.meta.env.DEV) this.time.delayedCall(300, () => { if (this.book === book) this.devAudit('mochipedia'); }); } }, at);
    const p = this.openModal(book.h, () => { this.book = undefined; }, true, book.w); this.book = book; book.build(p);
  }
  /** Mochi Cards: the book of trading cards, with the packs in front. */
  openCards(at: BookAt = { biome: game.state.cards.packs.length ? PACK_BOOK : game.biome }): void {
    if (!this.withCards(() => this.openCards(at))) return;
    if (this.tipFirst('cards', () => this.openCards(at))) return;
    this.closeSheet(); const spread = this.bookSpread(), mine = () => this.book === book, book: CardBook = new CardBook(this, spread, { close: () => { this.tap(); if (mine()) this.closeModal(); }, tap: () => this.tap(), rustle: () => sfx(this, 'mh_k_page', 0.4),
      audit: () => { if (import.meta.env.DEV) this.time.delayedCall(300, () => { if (mine()) this.devAudit('cards'); }); }, open: q => { if (mine()) { this.closeModal(); this.openPackWindow({ pack: q, pulled: null, open: [] }); } } }, at);
    const p = this.openModal(book.h, () => { this.book = undefined; }, true, book.w); this.book = book; book.build(p);
  }
  /** A card display on the map: build it, then choose what stands in its slots. */
  // ---------------------------------------------------------------- the larger town (game/town.ts)
  openTown(): void {
    const s = game.state, at = game.biome; if (this.modal || this.travelling || isWide(s, at)) return;
    if (queueTownPics(this, at)) { this.load.once(Phaser.Loader.Events.COMPLETE, () => { if (!this.modal && !this.travelling && game.biome === at) this.openTown(); }); if (!this.load.isLoading()) this.load.start(); return; }
    const p = this.openModal(TOWN_H, () => undefined, false, TOWN_W), m = this.modal, mine = () => this.modal === m;
    fillTown(this, p, at, { txt: (x, y, t, size, color, font) => this.txt(x, y, t, size, color, font), tap: () => this.tap(), close: () => { if (mine()) this.closeModal(); }, level: biomeLevel(s, at).level, ready: townStage(s, at) === 'ready', still: loadSettings().reduceMotion,
      coins: () => townCost(game.state), can: pay => pay === 'coins' ? game.state.ledger.wallet.coins >= townCost(game.state) : game.state.ledger.wallet.crystals >= TOWN.crystals,
      buy: pay => { if (mine() && !this.travelling) void this.expandTown(at, pay); } });
    if (import.meta.env.DEV) this.time.delayedCall(400, () => { if (mine()) this.devAudit('expand town'); });
  }
  /** Paid and saved first; then the clouds close, and the larger map is built behind them. */
  /** The clouds stay closed until then, so the building sounds are heard out. */
  private buildUntil = 0;
  private async expandTown(id: string, pay: 'coins' | 'crystals'): Promise<void> {
    const r = growTown(game.state, id, pay); if (!r.ok) { this.toast(r.reason); return; }
    welcomeConcert(game.state); game.commit(); game.save(); this.closeModal(); this.closeSheet(); sfx(this, 'mh_sfx_discover', 0.6); this.expand.setVisible(false);
    this.travelling = true; const token = ++this.tripToken;
    try {
      await CloudScene.of(this).cover(biomeDef(id).name, tr('Upgrading')); if (token !== this.tripToken || !this.sys.isActive()) return;
      // behind the clouds: hammer, saw, hammer; the larger town is built meanwhile and shown when the work is done
      this.buildUntil = this.time.now + BUILD_MS; [0, 1, 0].forEach((k, i) => this.time.delayedCall(i * 1500, () => { if (token === this.tripToken && this.travelling) sfx(this, BUILD_SFX[k], 0.55); }));
      this.tripTimer = window.setTimeout(() => void this.endTrip(token, false), 30_000); this.restartWorld();
      this.time.delayedCall(BUILD_MS + 1800, () => this.toast(tr`${biomeDef(id).name} is a larger town now!`, '#4d7a45'));
    } catch (err) { console.error('Expanding the town failed', err); await this.endTrip(token, false); }
  }

  openDisplay(no: number): void {
    const s = game.state, at = game.biome, stage = displayStage(s, at, no);
    if (stage === 'locked') { this.toast(tr`Card displays open at town level ${DISPLAY.level}. ${biomeDef(at).name} is level ${biomeLevel(s, at).level}.`); return; }
    if (this.modal || this.tipFirst('display', () => this.openDisplay(no))) return;
    if (stage === 'ready') { if (buildDisplay(s, at, no)) { game.commit(); game.save(); sfx(this, 'mh_sfx_discover', 0.5); this.world.refreshViews(); } }
    if (!this.withCards(() => this.openDisplay(no))) return;
    const shelf = shelfOf(s, at, no); if (!shelf) return;
    if (queuePortraits(this, cardPets(shelf)) + (queueDisplayArt(this) ? 1 : 0)) { this.load.once(Phaser.Loader.Events.COMPLETE, () => { if (!this.modal && !this.travelling) this.openDisplay(no); }); if (!this.load.isLoading()) this.load.start(); return; }
    // the window covers the screen, like Mochi Push (owner, 2026-12-21); turning the phone opens it anew in the other shape
    const e = this.edge, sw = (this.scale.width - e.left - e.right - 16) / view.ui, sh = (this.scale.height - e.top - e.bottom - 16) / view.ui;
    const p = this.openModal(sh, () => { this.displayOpen = null; }, false, sw), m = this.modal, mine = () => this.modal === m, put = (slot: number, card: string | null) => { if (showCard(s, at, no, slot, card)) { game.commit(); game.save(); this.world.refreshViews(); } };
    fillDisplay(this, p, shelf, tr`${biomeDef(at).name} Card Display ${no + 1}`, { txt: (x, y, t, size, color, font) => this.txt(x, y, t, size, color, font), tap: () => this.tap(), close: () => { if (mine()) this.closeModal(); },
      down: slot => { if (mine()) { put(slot, null); this.closeModal(); this.openDisplay(no); } },
      pick: slot => { if (!mine()) return; if (!Object.keys(s.cards.own).length) { this.toast(tr('You have no cards yet. Open a pack first!')); return; } this.closeModal(); this.chooseCard(at, card => { if (card) { put(slot, card); sfx(this, 'mh_c_flip', 0.5); } this.openDisplay(no); }); } }, sw, sh); this.displayOpen = no;
    if (import.meta.env.DEV) this.time.delayedCall(400, () => { if (mine()) this.devAudit('card display'); });
  }
  /** The card book with only the player's own cards: the one that is tapped is the answer, null when it was closed. */
  private chooseCard(biome: string, then: (card: string | null) => void, start?: BookAt): void {
    const own = Object.keys(game.state.cards.own), first = start ?? { biome: own.some(c => cardOf(c)?.biome === biome) ? biome : cardOf(own[0])?.biome ?? biome }, spread = this.bookSpread(), mine = () => this.book === book, end = (card: string | null) => { if (mine()) { this.closeModal(); then(card); } };
    const book: CardBook = new CardBook(this, spread, { close: () => { this.tap(); end(null); }, tap: () => this.tap(), rustle: () => sfx(this, 'mh_k_page', 0.4), audit: () => { if (import.meta.env.DEV) this.time.delayedCall(300, () => { if (mine()) this.devAudit('choose a card'); }); }, open: () => undefined, pick: end }, first);
    const p = this.openModal(book.h, () => { this.book = undefined; this.bookAgain = undefined; }, true, book.w); this.book = book; this.bookAgain = at => this.chooseCard(biome, then, at); book.build(p);
  }
  /** Opens a choosing book again after the phone was turned. */
  private bookAgain?: (at: BookAt) => void;
  /** The card pictures are fetched the first time they are needed. */
  private withCards(then: () => void): boolean {
    if (queueCardArt(this)) return true;
    this.load.once(Phaser.Loader.Events.COMPLETE, () => { if (!this.modal && !this.travelling && this.cache.audio.exists('mh_c_flip')) then(); }); if (!this.load.isLoading()) this.load.start(); return false;
  }
  packWin?: PackWindow;
  private packWide(): boolean { return this.scale.width > this.scale.height; }
  /** Tearing a pack open. The cards are given and saved the moment the strip comes off. */
  openPackWindow(state: PackState): void {
    if (this.modal || this.tipFirst('pack', () => this.openPackWindow(state))) return;
    const wide = this.packWide(), z = packSize(wide), p = this.openModal(z.h, () => { this.packWin = undefined; }, true, z.w), m = this.modal;
    this.packWin = new PackWindow(this, p, { txt: (x, y, str, size, color, font) => this.txt(x, y, str, size, color, font), tap: () => this.tap(), sound: (k, v, tune) => sfx(this, k, v, 'sound', tune ?? 0), reduce: loadSettings().reduceMotion,
      close: () => { if (this.modal === m) { this.closeModal(); this.openCards({ biome: PACK_BOOK }); } }, audit: () => { if (this.modal === m) this.devAudit('card pack'); },
      grant: id => { const got = openPack(game.state, id); if (got) game.commit(); return got; }, next: like => { const all = packPiles(game.state, game.biome); return all.find(q => q.kind === like.kind && q.biome === like.biome) ?? all[0] ?? null; } }, wide, state);
  }
  private modalSize = { w: 600, h: 600 }; /** A machine without a window: as large as the screen lets it be. */ private modalFree = false; private displayOpen: number | null = null;
  /** Windows shrink to fit a short screen and follow the button size where there is room. */
  private modalScale(): number { if (this.pushWin || this.arcadeWin) return 1; const { width: W, height: H } = this.scale, e = this.edge, z = this.modalSize; return Math.min(this.modalFree ? 1.3 : view.ui, (W - e.left - e.right - 16) / z.w, (H - e.top - e.bottom - 16) / z.h); }
  /** The whole screen with its safe edges, for a window that fills it. */
  private wholeScreen() { return { w: this.scale.width, h: this.scale.height, ...this.edge }; }
  private fitModal(): void {
    if (!this.modal) return;
    this.pushWin?.resize(this.wholeScreen()); if (this.arcadeBack) this.showRoom();
    if (this.arcadeWin) { const wide = arcadeWide(this.wholeScreen()); if (this.arcadeWin.wide !== wide && !queueRoom(this, wide)) { const at = this.arcadeWin.kind; this.closeModal(); this.openArcade(at); return; } this.arcadeWin.resize(this.wholeScreen()); }
    if (this.displayOpen !== null) { const no = this.displayOpen; this.closeModal(); this.openDisplay(no); return; }
    if (this.packWin && this.packWin.wide !== this.packWide()) { const at = this.packWin.state; this.closeModal(); this.openPackWindow(at); }
    if (this.book && this.bookAgain && this.book.spread !== this.bookSpread()) { const at = this.book.place, again = this.bookAgain; this.closeModal(); again(at); }
    if (this.book instanceof CardBook && this.book.spread !== this.bookSpread()) { const at = this.book.place; this.closeModal(); this.openCards(at); }
    if (this.book && this.book.spread !== this.bookSpread()) { const at = this.book.place; this.closeModal(); this.openBook(at); }
    const [dim, panel] = this.modal.list as [Phaser.GameObjects.Rectangle, Phaser.GameObjects.Container], { width: W, height: H } = this.scale;
    this.tweens.killTweensOf(panel); dim.setSize(W, H); dim.input?.hitArea.setTo(0, 0, W, H); panel.setPosition(W / 2, H / 2).setScale(this.modalScale()).setAlpha(1);
  }
  // ---------------------------------------------------------------- the Mochi Arcade
  arcadeWin?: ArcadeWindow;
  /** The machine being played: closing its window leads back into the arcade. */ private arcadeBack?: MachineKind;
  /** The room behind a machine's own window. */ private arcadeRoom?: Phaser.GameObjects.Container;
  /** Into the arcade, in front of one of its machines; without one, a machine with something waiting. */
  openArcade(at?: MachineKind): void {
    if (this.modal || this.travelling) return;
    if (!queueRoom(this, arcadeWide(this.wholeScreen()))) { this.load.once(Phaser.Loader.Events.COMPLETE, () => this.openArcade(at)); if (!this.load.isLoading()) this.load.start(); return; }
    const p = this.openModal(600, () => { this.arcadeWin = undefined; }, true), m = this.modal, mine = () => this.modal === m;
    this.arcadeWin = new ArcadeWindow(this, p, { txt: (x, y, str, size, color, font) => this.txt(x, y, str, size, color, font), tap: () => this.tap(), chime: key => this.kit.chime(key),
      close: () => { if (mine()) this.closeModal(); }, toHatchery: () => undefined, reduce: loadSettings().reduceMotion, audit: w => { if (mine()) this.devAudit(w); } }, this.wholeScreen(), at ?? machinesCalling(game.state)[0] ?? 'capsule', kind => { if (mine()) { this.closeModal(); this.openMachine(kind); } });
    this.fitModal();
  }
  /** The arcade stays in sight around a machine's window. */
  private showRoom(): void {
    if (!queueRoom(this, arcadeWide(this.wholeScreen()))) { this.load.once(Phaser.Loader.Events.COMPLETE, () => { if (this.arcadeBack) this.showRoom(); }); if (!this.load.isLoading()) this.load.start(); return; }
    this.arcadeRoom?.destroy(); const r = this.wholeScreen(), im = this.add.image(0, 0, '__DEFAULT'); layRoom(im, r); this.arcadeRoom = this.add.container(r.w / 2, r.h / 2, [im]).setDepth(99);
  }
  /** Around a machine the room is only a little darker, so it stays in sight while playing. */
  private lightRoom(): void { (this.modal?.list[0] as Phaser.GameObjects.Rectangle | undefined)?.setFillStyle(C.plumDeep, 0.28); }
  /** A machine without a window around it (owner, 2026-12-23): it stands free in the arcade room. */
  private openFree(h: number, w: number): Phaser.GameObjects.Container { const p = this.openModal(h, undefined, true, w); this.modalSize = { w, h }; this.modalFree = true; this.fitModal(); this.lightRoom(); return p; }
  /** Leaves a machine's window for its game, not for the arcade. */
  private stay(kind: MachineKind): void { this.arcadeBack = undefined; this.closeModal(); this.arcadeBack = kind; this.showRoom(); }
  /** A machine's own mini game. Until it was used once, a card first shows how it works. */
  openMachine(kind: MachineKind): void {
    if (this.modal) return;
    if (!this.textures.exists(machineArt(kind))) {   // it left the memory (core/tidy.ts)
      queueRoom(this, arcadeWide(this.wholeScreen())); this.load.once(Phaser.Loader.Events.COMPLETE, () => { if (this.textures.exists(machineArt(kind))) this.openMachine(kind); }); if (!this.load.isLoading()) this.load.start(); return;
    }
    this.arcadeBack = kind; this.showRoom();
    const go = () => kind === 'capsule' ? this.openCapsules() : kind === 'mart' ? this.openVending() : kind === 'claw' ? this.openClaw() : this.openPusher();
    if (machineUses(game.state, kind) > 0) { go(); return; }
    const h = 700, p = this.openModal(h), m = this.modal, tips = MACHINES.tips[kind], top = -h / 2;
    const art = this.add.image(0, top + 190, machineArt(kind), 4).setScale(0.8); p.add(art);
    p.add(fitText(this.txt(0, top + 52, MACHINES.names[kind], 44, CSS.hollow, FONT.display).setOrigin(0.5), { w: 420, h: 62 }));
    tips.forEach((t, i) => {
      const y = top + 344 + i * 74, dot = this.add.graphics().fillStyle(C.honey, 1).fillCircle(-246, y, 22).lineStyle(4, C.plum, 1).strokeCircle(-246, y, 22);
      p.add([dot, this.txt(-246, y, String(i + 1), 24).setOrigin(0.5), fitText(this.txt(-208, y, t, 21).setOrigin(0, 0.5), { w: 470, h: 68, wrap: true })]);
    });
    p.add(makeButton(this, 0, h / 2 - 76, 300, 84, tr("Let's go!"), () => { this.tap(); if (this.modal === m) { this.stay(kind); go(); } }, true, 34));
    p.add(makeButton(this, 252, top + 48, 60, 56, '✕', () => { this.tap(); if (this.modal === m) this.closeModal(); }, false, 26));
    this.time.delayedCall(400, () => { if (this.modal === m) this.devAudit(`how to: ${kind}`); });
  }
  // ---------------------------------------------------------------- adventures
  private onVisitor(): void { const v = visitHere(game.state, game.biome); this.side.refresh(); this.placeDocks(); if (v && !this.travelling) this.toast(tr`${VISITORS[v.npc].name} is here and needs help!`, '#8a5a14'); }
  private leadPick = 0;
  /** Someone asks for help: who they are, what the village needs, and who leads the way. */
  private openVisitor(): void {
    const s = game.state, v = visitHere(s, game.biome); if (this.modal || this.travelling) return;
    if (s.adv.trip) { this.openTrip(); return; }
    if (!v) { this.toast(tr('The visitor has left.')); return; }
    if (this.tipFirst('visitor', () => this.openVisitor())) return;
    const who = VISITORS[v.npc], kinds = tasksOf(v.seed).kinds, crew = leaders(s, game.biome).filter(m => petReady(this, speciesFor(m.biome, m.tier, m.index).art)); if (!crew.length) return;
    const h = 930, top = -h / 2, p = this.openModal(h, () => clock.remove()), m = this.modal, shut = () => { if (this.modal === m) this.closeModal(); }, small = (x: number, y: number, str: string, size: number, box: { w: number; h: number; wrap?: boolean }, color: string = CSS.plum) => fitText(this.txt(x, y, str, size, color).setOrigin(0.5), box);
    const seen = (x: number, y: number, art: string, high: number) => this.add.sprite(x, y, portraitKey(art)).setOrigin(0.5, petOriginY(art)).setScale(petFitScale(art, high, 2.2));
    const left = small(0, 0, '', 22, { w: 180, h: 32 }, CSS.shadow), tell = () => { const now = visitHere(game.state, game.biome); if (now?.seed !== v.seed) { shut(); this.toast(tr('The visitor has left.')); return; } const n = Math.ceil(now.until - game.state.clock.simNow); setFitted(left, tr`Leaves in ${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`, { w: 240, h: 32 }); };
    const clock = this.time.addEvent({ delay: 500, loop: true, callback: tell }); left.setPosition(0, top + 148);
    p.add([fitText(this.txt(0, top + 56, tr`${who.name} needs help!`, 42, CSS.hollow, FONT.display).setOrigin(0.5), { w: 440, h: 60 }), small(0, top + 108, tr`from ${villageName(v.village)}`, 26, { w: 500, h: 38 }), left,
      makeButton(this, 252, top + 48, 60, 56, '✕', () => { this.tap(); shut(); }, false, 26)]);
    const box = this.add.graphics(); jellyCard(box, -120, top + 184, 384, 176, 26, undefined, { edge: C.honey }); box.fillStyle(C.honey, 1).fillTriangle(-120, top + 262, -120, top + 290, -142, top + 278);
    p.add([box, seen(-206, top + 352, who.art, 140), this.add.image(-150, top + 356, advKey('bindle')).setOrigin(0.5, 0.8).setScale(1.5), small(72, top + 272, TASKS[kinds[0]].ask, 25, { w: 340, h: 150, wrap: true })]);
    kinds.forEach((k, i) => { const y = top + 398 + i * 36; p.add([this.add.graphics().fillStyle(C.honey, 1).fillCircle(-190, y, 9).lineStyle(3, C.plum, 1).strokeCircle(-190, y, 9), fitText(this.txt(-164, y, k === 'kids' ? TASKS[k].find : TASKS[k].make ?? TASKS[k].find, 23).setOrigin(0, 0.5), { w: 380, h: 32 })]); });
    // who goes: one Mochi, the best of every kind that lives here
    this.leadPick = Math.min(this.leadPick, crew.length - 1); const name = small(0, top + 786, '', 27, { w: 340, h: 38 }); let pic: Phaser.GameObjects.Sprite | undefined;
    const show = () => {
      const c = crew[this.leadPick], art = speciesFor(c.biome, c.tier, c.index).art; pic?.destroy();
      pic = seen(0, top + 756, art, 124); p.add(pic);
      setFitted(name, c.name, { w: 340, h: 38 });
    };
    const turn = (d: number) => { this.tap(); this.leadPick = (this.leadPick + d + crew.length) % crew.length; show(); };
    p.add([small(0, top + 600, tr('Who goes along?'), 26, { w: 420, h: 38 }, CSS.shadow), name]);
    if (crew.length > 1) p.add([makeButton(this, -222, top + 692, 74, 84, '‹', () => turn(-1), false, 40), makeButton(this, 222, top + 692, 74, 84, '›', () => turn(1), false, 40)]);
    show(); tell();
    p.add([makeButton(this, -132, h / 2 - 66, 230, 84, tr('Later'), () => { this.tap(); shut(); }, false, 30), makeButton(this, 132, h / 2 - 66, 230, 84, tr("Let's go!"), () => { this.tap(); const r = startTrip(game.state, game.biome, crew[this.leadPick].uid); if (!this.act(r)) return; shut(); void this.enterAdventure(); }, true, 32)]);
    this.time.delayedCall(400, () => { if (this.modal === m) this.devAudit('visitor'); });
  }
  /** An adventure is still open: go on with it, or give it up. */
  private openTrip(): void {
    const t = game.state.adv.trip; if (!t || this.modal || this.travelling) return;
    const p = this.openModal(400), m = this.modal, shut = () => { if (this.modal === m) this.closeModal(); };
    p.add([fitText(this.txt(0, -136, tr('Your adventure waits'), 40, CSS.hollow, FONT.display).setOrigin(0.5), { w: 520, h: 58 }), fitText(this.txt(0, -46, tr`${VISITORS[t.npc].name} from ${villageName(t.village)} still needs your help.`, 26).setOrigin(0.5).setAlign('center'), { w: 500, h: 90, wrap: true }),
      makeButton(this, -132, 112, 230, 84, tr('Later'), () => { this.tap(); shut(); }, false, 30), makeButton(this, 132, 112, 230, 84, tr('Continue'), () => { this.tap(); shut(); void this.enterAdventure(); }, true, 32)]);
    this.time.delayedCall(400, () => { if (this.modal === m) this.devAudit('open adventure'); });
  }
  /** Through the clouds to the village. The map sleeps until the player is back. */
  private async enterAdventure(): Promise<void> {
    const t = game.state.adv.trip; if (!t || this.travelling || !this.world.sys.isActive()) return;
    this.travelling = true; this.closeSheet();
    await CloudScene.of(this).cover(villageName(t.village));
    if (!this.sys.isActive() || game.state.adv.trip !== t) { this.travelling = false; await CloudScene.of(this).reveal(); return; }
    this.scene.sleep('World'); this.scene.launch('Adventure'); this.scene.sleep();
  }
  /** Through the clouds to the Adventure map. */
  private async openAdvMap(): Promise<void> {
    if (this.travelling || !this.world.sys.isActive() || !isleOpen(game.state)) return;
    this.travelling = true; this.closeSheet(); await CloudScene.of(this).cover(tr('Adventure map'));
    if (!this.sys.isActive()) { this.travelling = false; await CloudScene.of(this).reveal(); return; }
    this.scene.sleep('World'); this.scene.launch('AdvMap'); this.scene.sleep();
  }
  /** The hidden town was opened: said once, in the middle of the screen. */
  private fractalNews(): void {
    const p = this.openModal(440), m = this.modal, shut = () => { if (this.modal === m) this.closeModal(); }; sfx(this, 'mh_sfx_discover', 0.6);
    p.add([fitText(this.txt(0, -146, tr`${FRACTAL.name} is open!`, 40, CSS.hollow, FONT.display).setOrigin(0.5), { w: 520, h: 58 }), fitText(this.txt(0, -36, tr('A new Mochi Town lies between the stars. You find it in your list of Mochi Towns from now on.'), 26).setOrigin(0.5).setAlign('center'), { w: 500, h: 130, wrap: true }),
      makeButton(this, -132, 132, 230, 84, tr('Later'), () => { this.tap(); shut(); }, false, 30), makeButton(this, 132, 132, 230, 84, tr('Go there'), () => { this.tap(); shut(); void this.enterFractal(); }, true, 32)]);
    this.time.delayedCall(400, () => { if (this.modal === m) this.devAudit('fractal news'); });
  }
  /** Through the clouds to Fractal Meadow. The town sleeps until the player is back. */
  private async enterFractal(): Promise<void> {
    if (this.travelling || !this.world.sys.isActive() || !fractalOpen(game.state)) return;
    this.travelling = true; this.closeSheet(); await CloudScene.of(this).cover(FRACTAL.name);
    if (!this.sys.isActive()) { this.travelling = false; await CloudScene.of(this).reveal(); return; }
    this.scene.sleep('World'); this.scene.launch('Fractal'); this.scene.sleep();
  }
  private onAdventureOver(): void {
    this.layout(); this.world.refreshViews(true); this.onChanged();
    void CloudScene.of(this).reveal().then(() => { this.travelling = false; const go = this.toOpen; this.toOpen = undefined; if (go && !this.modal && !this.sheet) this.world.select({ kind: go }); });
  }
  /** A shop of the town the player chose in Fractal Meadow: opened as soon as the town is there. */
  toOpen?: Door;

  /** Duplicate Mochis: every Mochi the player owns more than once. Two of them become an egg, shown on top of this window; the player stays here until they tap the X, which goes back to the Mochipedia (the window is opened from there since 2026-12-22).
   *  `made`: the rarity of the egg that was just made. `still`: the window is already open, so it changes in place without a bounce. */
  private openTwins(page = 0, picked: string[] = [], still = false, made?: number): void {
    if (this.modal || this.tipFirst('twins', () => this.openTwins(page, picked, still, made))) return;
    const s = game.state, all = duplicates(s, game.biome), per = CELL.cols * CELL.rows, pages = Math.max(1, Math.ceil(all.length / per)), at = Math.min(page, pages - 1), shown = all.slice(at * per, at * per + per), crews = crewCounts(s), h = all.length || made !== undefined ? 940 : 280, top = -h / 2;
    const p = this.openModal(h, undefined, false, 620), m = this.modal, two = [...picked], line = this.txt(0, top + 752, '', 25).setOrigin(0.5), back = () => { this.tap(); this.closeModal(); const at = this.twinsFrom; this.twinsFrom = undefined; this.openSheet({ kind: 'pedia', ...(at ?? { biome: game.biome }) }); };
    if (still) { this.tweens.killTweensOf(p); p.setScale(this.modalScale()).setAlpha(1); }
    p.add([fitText(this.txt(-30, top + 54, tr('Duplicate Mochis'), 40, CSS.hollow, FONT.display).setOrigin(0.5), { w: 450, h: 58 }), makeButton(this, 262, top + 50, 60, 56, '✕', back, false, 26),
      fitText(this.txt(0, top + 124, all.length ? tr('Select two. Together they become an egg.') : tr('No duplicates here yet. When you own two of the same Mochi, they show up here.'), 25, CSS.shadow).setOrigin(0.5).setAlign('center'), { w: 540, h: 76, wrap: true })]);
    const go = makeButton(this, 0, h / 2 - 72, 400, 88, tr('Combine into an egg'), () => { this.tap(); const r = combine(game.state, game.biome, two); if (!r.ok) { tell(r.why); return; } game.commit(); game.save(); this.closeModal(); this.openTwins(at, [], true, r.tier); }, true, 32);
    const tell = (why?: string | null) => {
      const tier = two.length === 2 ? combineTier(s, game.biome, two) : 0;
      setFitted(line, why ?? (!all.length ? '' : two.length < 2 ? tr`${two.length} of 2 selected` : tier === null ? noEggsWhy(s, game.biome) : tr`Makes ${anEgg(tier)}`), { w: 540, h: 60, wrap: true }); go.setEnabled(two.length === 2 && tier !== null);
    };
    shown.forEach((d, i) => {
      const c = cellAt(i, shown.length), rh = rhythmOf(d.seed), pay = workRate(s, d, crews) * 3600 * rh.workPerCycle / rh.cycle;
      p.add(mochiCell(this, (x, y, str, size, color) => this.txt(x, y, str, size, color), c.x, top + 246 + c.y, d, d.home ? `${withCoin(pay)}/h` : RARITIES[d.tier].name, two.includes(d.uid), () => {
        this.tap(); let why: string | null = null; const k = two.indexOf(d.uid);
        if (k >= 0) two.splice(k, 1); else if (two.length > 1) why = tr('Two are selected. Tap one of them to change it.'); else { why = combineWhy(s, game.biome, [...two, d.uid]); if (!why) two.push(d.uid); }
        tell(why); return two.includes(d.uid); }));
    });
    if (pages > 1) { for (const [x, sign, d] of [[-160, '‹', -1], [160, '›', 1]] as const) p.add(makeButton(this, x, top + 672, 92, 64, sign, () => { this.tap(); this.closeModal(); this.openTwins((at + d + pages) % pages, two, true); }, false, 36)); p.add(fitText(this.txt(0, top + 672, tr`${at + 1} of ${pages}`, 24, CSS.shadow).setOrigin(0.5), { w: 180, h: 36 })); }
    p.add([line, go]); go.setVisible(all.length > 0); tell();
    if (made !== undefined) this.twinEgg(p, made, h, () => { if (this.modal === m && !all.length) { this.closeModal(); this.openTwins(0, [], true); } });
    else this.time.delayedCall(400, () => { if (this.modal === m) this.devAudit('duplicate mochis'); });
  }
  /** The egg two duplicates became, on a card over the Duplicate Mochis window. A tap puts it away, and so does a short wait. The X of the window stays free. */
  private twinEgg(p: Phaser.GameObjects.Container, tier: number, h: number, gone: () => void): void {
    const m = this.modal, top = -h / 2, y = 30, w = 480, ch = 480, still = loadSettings().reduceMotion;
    const veil = this.add.graphics().fillStyle(C.plumDeep, 0.55).fillRoundedRect(-305, top + 90, 610, h - 95, { tl: 0, tr: 0, bl: 36, br: 36 }), zone = this.add.zone(0, top + 90 + (h - 95) / 2, 610, h - 95).setInteractive({ useHandCursor: true });
    const back = this.add.graphics(); jellyPanel(back, -w / 2, -ch / 2, w, ch, 36, { body: 1, drop: 0 });
    const egg = this.add.image(0, 0, PIXEL_EGGS[EGG_BY_TIER[tier]].key), glow = this.add.image(0, 0, 'mh_soft_glow').setTint(0xffe9a8).setDisplaySize(340, 340); egg.setScale(180 / Math.max(egg.width, egg.height));
    const card = this.add.container(0, y, [back, glow, egg, fitText(this.txt(0, -ch / 2 + 58, `${anEgg(tier, true)}!`, 40, CSS.hollow, FONT.display).setOrigin(0.5), { w: w - 50, h: 58 }), fitText(this.txt(0, ch / 2 - 54, tr('It waits in your bag.'), 25, CSS.shadow).setOrigin(0.5), { w: w - 50, h: 40 })]);
    p.add([veil, zone, card]); this.kit.chime('mh_k_ding'); if (!still) { card.setScale(0); this.tweens.add({ targets: card, scale: 1, duration: 320, ease: 'Back.Out' }); }
    let open = true; const shut = () => { if (!open || this.modal !== m) return; open = false; veil.destroy(); zone.destroy(); card.destroy(); gone(); };
    zone.on('pointerup', shut); this.time.delayedCall(2200, shut);
  }

  clawWin?: ClawWindow;
  /** The Bunny Claw mini game. */
  openClaw(): void {
    if (this.modal) return;
    const p = this.openFree(CLAW_WINDOW_H, CLAW_WINDOW_W), m = this.modal;
    this.clawWin = new ClawWindow(this, p, { txt: (x, y, str, size, color, font) => this.txt(x, y, str, size, color, font), tap: () => this.tap(), chime: key => this.kit.chime(key),
      close: () => { if (this.modal === m) this.closeModal(); }, toHatchery: () => { if (this.arcadeWin) this.closeModal(); this.world.select({ kind: 'hatchery' }); }, reduce: loadSettings().reduceMotion, audit: w => { if (this.modal === m) this.devAudit(w); } });
  }
  pushWin?: PusherWindow;
  /** The Mochi Push mini game. */
  openPusher(): void {
    if (this.modal) return;
    const p = this.openModal(600, () => { this.pushWin = undefined; }, true), m = this.modal; this.lightRoom();
    this.pushWin = new PusherWindow(this, p, { txt: (x, y, str, size, color, font) => this.txt(x, y, str, size, color, font), tap: () => this.tap(), chime: key => this.kit.chime(key),
      close: () => { if (this.modal === m) this.closeModal(); }, toHatchery: () => { if (this.arcadeWin) this.closeModal(); this.world.select({ kind: 'hatchery' }); }, reduce: loadSettings().reduceMotion, audit: w => { if (this.modal === m) this.devAudit(w); } }, this.wholeScreen(), game.hasAds ? () => void this.watchPushAd() : undefined);
    this.fitModal(); if (!loadSettings().reduceMotion) this.tweens.add({ targets: p, alpha: { from: 0, to: 1 }, duration: 260 });
  }
  vendWin?: VendingWindow;
  /** Mochi Vending, zoomed in. */
  openVending(): void {
    if (this.modal) return;
    const p = this.openFree(VENDING_WINDOW_H, VENDING_WINDOW_W), m = this.modal;
    this.vendWin = new VendingWindow(this, p, { txt: (x, y, str, size, color, font) => this.txt(x, y, str, size, color, font), tap: () => this.tap(), chime: key => this.kit.chime(key),
      close: () => { if (this.modal === m) this.closeModal(); }, toHatchery: () => { if (this.arcadeWin) this.closeModal(); this.world.select({ kind: 'hatchery' }); }, reduce: loadSettings().reduceMotion, audit: w => { if (this.modal === m) this.devAudit(w); } });
  }
  capsWin?: CapsuleWindow;
  /** Mochi Capsules, zoomed in. */
  openCapsules(): void {
    if (this.modal) return;
    const p = this.openFree(CAPSULE_WINDOW_H, CAPSULE_WINDOW_W), m = this.modal;
    this.capsWin = new CapsuleWindow(this, p, { txt: (x, y, str, size, color, font) => this.txt(x, y, str, size, color, font), tap: () => this.tap(), chime: key => this.kit.chime(key),
      close: () => { if (this.modal === m) this.closeModal(); }, toHatchery: () => { if (this.arcadeWin) this.closeModal(); this.world.select({ kind: 'hatchery' }); }, reduce: loadSettings().reduceMotion, audit: w => { if (this.modal === m) this.devAudit(w); } });
  }
  private openCart(): void {
    if (this.modal) return;
    const wide = this.frame().side, p = wide ? this.openModal(KITCHEN_WIDE.h, undefined, false, KITCHEN_WIDE.w) : this.openModal(KITCHEN_WINDOW_H), m = this.modal;
    new CookWindow(this, p, { wide, txt: (x, y, str, size, color, font) => this.txt(x, y, str, size, color, font), tap: () => this.tap(), chime: key => this.kit.chime(key), toast: t => this.cartNote(t),
      close: () => { if (this.modal === m) this.closeModal(); }, reduce: loadSettings().reduceMotion, audit: w => { if (this.modal === m) this.devAudit(w); } });
  }
  /** One line of the hatchery page (owner's layout, 2026-12-20): slot and time with the fruit under it, the egg itself, then the buttons.
   * An empty slot shows the bare spot from the map right after its number. */
  private slotLine(rows: { h: number; draw: (y: number) => void }[], i: number, inc: Incubation | null, time: string | (() => string), sub: string, live: (() => void)[], buttons: () => Phaser.GameObjects.GameObject[]): void {
    const h = 96;   // a card per slot, with air between them; a menu with six slots shrinks to fit a small screen
    rows.push({ h: h + 14, draw: y => {
      const X = -SHEET_W / 2 + 36, at = inc ? -16 : X + 118, mid = y + h / 2, foot = mid + (inc ? 30 : 4), root = this.sheet!.root, box = { w: inc ? 240 : 76, h: 32 }, says = () => tr`Slot ${i + 1}${time ? ` · ${typeof time === 'string' ? time : time()}` : ''}`;
      const card = this.add.graphics(); if (inc) jellyCard(card, -SHEET_W / 2 + 18, y, SHEET_W - 36, h, 22, undefined, { edge: rarityHex(inc.tier) }); else jellyCard(card, -SHEET_W / 2 + 18, y, SHEET_W - 36, h, 22, undefined, { shine: 0, rim: 1.5 });
      markFrame(card, -SHEET_W / 2 + 18, y, SHEET_W - 36, h, 3); root.add(card);
      const t = fitText(this.txt(X, mid - (inc ? 16 : 0), says(), 25, inc ? CSS.mochi : CSS.plum).setOrigin(0, 0.5), box); root.add(t);
      if (typeof time !== 'string') live.push(() => setFitted(t, says(), box));
      if (sub) root.add(fitText(this.txt(X, mid + 17, sub, 19, CSS.shadow).setOrigin(0, 0.5), { w: 240, h: 26 }));
      const spot = this.add.graphics(); spot.fillStyle(inc ? C.honey : 0xffffff, inc ? 0.5 : 0.9).fillEllipse(at, foot, 66, 21).lineStyle(3, C.plum, 0.5).strokeEllipse(at, foot, 66, 21); root.add(spot);
      if (inc) {
        const egg = eggPic(this, at, foot + 4, eggKeyOf(inc)).setScale(0.7); root.add(egg);
        if (inc.readyAt <= game.state.clock.simNow && !loadSettings().reduceMotion) {
          this.tweens.add({ targets: egg, angle: { from: -8, to: 8 }, duration: 110, yoyo: true, repeat: 3, loop: -1, loopDelay: 1400 });
          egg.once('destroy', () => this.tweens.killTweensOf(egg));
        }
      }
      root.add(buttons().map(b => (b as Phaser.GameObjects.Container).setY(mid)));
    } });
  }
  /** Toasts sit under an open window, so lift this one above it. */
  private cartNote(t: string): void { this.toast(t, '#4d7a45'); this.toasts[this.toasts.length - 1]?.setDepth(120); }

  /** The rules hand everything over first; this window only shows it. */
  private welcomeTeam(): void {
    if (this.modal) return;
    const gift = welcomeJourney(game.state, game.biome);
    if (!gift) return;
    game.commit(); this.closeSheet(); this.showGift(gift);
  }
  private showGift(gift: JourneyGift): void {
    const chest = gift.chest, CHEST = 'mh_prop_treasure_chest', calm = loadSettings().reduceMotion, h = chest ? 960 : 600, p = this.openModal(h), m = this.modal;
    const t = (y: number, str: string, size: number, color: string = CSS.plum, font: string = FONT.body, high = size + 14) => { const o = fitText(this.txt(0, y, str, size, color, font).setOrigin(0.5).setAlign('center'), { w: 520, h: high, wrap: high > size * 2 }); p.add(o); return o; };
    const icons = (y: number, list: [string, number][]) => list.forEach(([id, n], i) => {
      const x = (i - (list.length - 1) / 2) * Math.min(130, 520 / list.length);
      p.add(this.add.image(x, y, iconKey(id)).setScale(1.2)); p.add(fitText(this.txt(x, y + 56, `×${fmt(n)}`, 24).setOrigin(0.5), { w: 96, h: 32 }));
    });
    const top = -h / 2;
    t(top + 66, tr('Welcome home!'), 48, CSS.hollow, FONT.display, 66);
    t(top + 118, tr`${gift.uids.length} Mochi came back from their journey`, 24, CSS.shadow);
    t(top + 185, `+${withCoin(gift.coins)}`, 46, '#8a5a14', FONT.display, 62);
    t(top + 240, `+${gift.crystals} ◆`, 32, CSS.mochi);
    icons(top + 320, FRUIT_IDS.filter(k => gift.fruit[k]).map(k => [`fruit_${k}`, gift.fruit[k]]));
    if (chest) {
      const y = top + 450;
      t(y, tr('They found a treasure chest!'), 34, CSS.hollow, FONT.display, 48);
      const art = () => {
        if (this.modal !== m || !this.textures.exists(CHEST)) return;
        const box = this.add.image(0, y + 100, CHEST); box.setScale(150 / box.height); p.add(box);
        if (!calm) this.tweens.add({ targets: box, angle: { from: -6, to: 6 }, duration: 90, yoyo: true, repeat: 7, onComplete: () => { box.setAngle(0); this.kit.chime('mh_k_ding'); } });
      };
      if (this.textures.exists(CHEST)) art(); else { queueKeys(this, [CHEST]); this.load.once(Phaser.Loader.Events.COMPLETE, art); if (!this.load.isLoading()) this.load.start(); }
      t(y + 205, `+${withCoin(chest.coins)}`, 42, '#8a5a14', FONT.display, 56);
      icons(y + 278, [...Object.entries(chest.items), ...FRUIT_IDS.filter(k => chest.fruit[k]).map(k => [`fruit_${k}`, chest.fruit[k]] as [string, number])]);
    }
    this.kit.chime('mh_sfx_discover');
    p.add(makeButton(this, 0, h / 2 - 76, 300, 84, tr('Lovely!'), () => { this.tap(); this.closeModal(); }, true, 34));
    this.time.delayedCall(400, () => { if (this.modal === m) this.devAudit('journey gift'); });
  }
  private async watchShortcut(kind: 'home' | 'rest'): Promise<void> {
    const ad = this.adSource(); if (!ad) return;
    const out = await game.watchShortcutAd(ad, game.biome, kind);
    if (out.result === 'busy' || !this.scene.isActive()) return;
    if (this.sheet) this.renderSheet(true);
    if (out.result === 'granted') this.toast(kind === 'home' ? tr('Your Mochi hurried home!') : tr('Everyone is rested and ready!'), '#4d7a45');
    else this.toast(out.result === 'closed' ? tr('Ad closed early, so nothing changed.') : tr('That ad did not play. Please try again.'), CSS.short);
  }
  /** What a goal or an award gave, drawn over the open Goals window, which stays open (owner, 2026-12-22). Everything is already paid. A star egg does not say who is inside. */
  private goalGift(r: Reward): void {
    const list: { text: string; key?: string; sign?: string; hue?: number }[] = [
      ...(r.coins ? [{ text: tr`+${fmt(r.coins)} coins`, sign: '¢', hue: C.honey }] : []), ...(r.crystals ? [{ text: r.crystals === 1 ? tr('+1 Crystal') : tr`+${r.crystals} Crystals`, sign: '◆', hue: 0x9fd8ff }] : []),
      ...(r.star !== undefined ? [{ text: tr('A Star egg'), key: landKey('egg_star') }] : []), ...(r.card ? [{ text: tr`The card ${cardOf(r.card)?.name ?? ''}`, sign: '★', hue: 0xffd76a }] : []),
      ...(r.decor ? [{ text: tr`Decoration: ${decorDef(r.decor)?.name ?? ''}`, key: decorDef(r.decor)?.prop }] : []), ...(r.pack !== undefined ? [{ text: aPack(r.pack), sign: '▮', hue: 0xf8c9d4 }] : []),
      ...(r.egg !== undefined ? [{ text: anEgg(r.egg, true), key: eggKeyForTier(r.egg) }] : []), ...(r.fruit ? [{ text: `${r.fruit[1]} ${FRUIT[r.fruit[0]].name}`, key: iconKey(`fruit_${r.fruit[0]}`) }] : [])];
    if (list.length) this.giftWindow(list.length > 1 ? tr('Gifts for you!') : tr('A gift for you!'), list);
  }
  /** A window that lists what just arrived, with "Lovely!" to close it. `from`: a small line under the title. */
  private giftWindow(title: string, list: { text: string; key?: string; sign?: string; hue?: number; /** A card to show as itself. */ card?: string }[], from?: string): void {
    const top = from ? 44 : 0, H = 270 + top + list.length * 92, p = this.openModal(H), m = this.modal, calm = loadSettings().reduceMotion;
    p.add(fitText(this.txt(0, -H / 2 + 70, title, 46, CSS.hollow, FONT.display).setOrigin(0.5), { w: 520, h: 64 }));
    if (from) p.add(fitText(this.txt(0, -H / 2 + 122, from, 26, CSS.shadow).setOrigin(0.5), { w: 500, h: 34 }));
    list.forEach((l, i) => {
      const y = -H / 2 + 172 + top + i * 92, b = this.add.graphics(); jellyCard(b, -250, y - 40, 500, 80, 24, undefined, { edge: C.honey }); p.add(b);
      let pic: Phaser.GameObjects.Image | Phaser.GameObjects.Container;
      const card = l.card ? cardOf(l.card) : undefined;
      if (card && queueCardArt(this)) pic = drawCard(this, card, 50, true).setPosition(-196, y).setData('z', 1);
      else if (l.key && this.textures.exists(l.key)) { const im = this.add.image(-196, y, l.key); im.setData('z', 68 / Math.max(im.width, im.height)); pic = im; }
      else pic = this.add.container(-196, y, [this.add.graphics().fillStyle(l.hue ?? C.honey, 1).fillCircle(0, 0, 28).lineStyle(3, C.plum, 1).strokeCircle(0, 0, 28), this.txt(0, 0, l.sign ?? '★', 32, CSS.plum).setOrigin(0.5)]).setData('z', 1);
      const z = pic.getData('z') as number; pic.setScale(calm ? z : 0); p.add([pic, fitText(this.txt(-136, y, l.text, 28).setOrigin(0, 0.5), { w: 366, h: 66, wrap: true })]);
      if (!calm) this.tweens.add({ targets: pic, scale: z, delay: 140 + i * 130, duration: 300, ease: 'Back.Out' });
    });
    p.add(makeButton(this, 0, H / 2 - 70, 300, 84, tr('Lovely!'), () => { this.tap(); this.closeModal(); }, true, 34));
    this.time.delayedCall(900, () => { if (this.modal === m) this.devAudit('goal gift'); });
  }
  // ------------------------------------------------------------ friends
  /** What the friends server last said. Never saved: the list is asked for again every time the page opens. */
  private friends: { busy: boolean; list?: FriendRow[]; requests?: FriendRow[]; sent?: string[]; bags?: FriendRow[]; bagged?: FriendRow[]; opens?: number; trades?: TradeRow[]; tradesLeft?: number; error?: string; /** The server's clock at the last answer, and this device's running clock then. */ now?: number; at?: number } = { busy: false };
  private friendName(code: string): string { return game.state.social?.names[code] ?? tr`Friend ${showCode(code)}`; }
  private openFriends(): void { this.openSheet({ kind: 'friends' }); void this.friendDo('join'); }
  /** Looks for news from friends now and then, but only for a player who has a friend code: nobody is told to a server before they open Friends themself. */
  private watchFriends(): void {
    const look = () => { if (game.state.social?.code && !document.hidden) void this.friendDo('friends', undefined, true); };   // this is also what shows me as Online to my friends
    this.time.delayedCall(4000, look); this.time.addEvent({ delay: CHECK_MS, loop: true, callback: look });
  }
  /** The calls to the friends server go one after another; a quiet look is on its way. */
  private friendTurn: Promise<void> = Promise.resolve(); private friendLooks = false;
  /** quiet: the look from time to time. It lights the letter, and leaves the save alone unless the Friends page is open.
   *  prep: for a step of a trade. It runs right before the call is sent, after every earlier answer was taken in, and says which trade and what I give; null stops the call. */
  private async friendDo(path: FriendPath, code?: string, quiet = false, prep?: () => { trade: string; give?: TradeItem[] } | null): Promise<boolean> {
    const f = this.friends, draw = () => { if (this.scene.isActive() && this.sheet?.sel.kind === 'friends') this.renderSheet(true); };
    if (quiet ? f.busy || this.friendLooks : f.busy) return false;   // a tap is left out only while another tap's call runs (its button is grey then), never because of a quiet look
    if (quiet) this.friendLooks = true; else { f.busy = true; f.error = undefined; draw(); }
    const before = this.friendTurn; let free!: () => void; this.friendTurn = new Promise<void>(done => { free = done; });
    try {
      await before;
      const more = prep?.(); if (more === null) { f.error = FRIEND_SAYS.bad; return false; }
      let r = await friendCall(game.state, path, code, more);
      if ('error' in r) {
        // The server said no: nothing was sent, so what I set aside comes back at once. With no answer at all it stays set aside, because the request may have arrived: the next answer of the server tells.
        if (more?.give && r.error !== 'offline' && releaseTrade(game.state, more.trade)) game.commit();
        if (!quiet) f.error = FRIEND_SAYS[r.error] ?? FRIEND_SAYS.bad;
        return false;
      }
      const brings = !quiet || (this.scene.isActive() && !this.travelling && this.sheet?.sel.kind === 'friends');   // a quiet look changes the save only while the Friends page is open
      if (brings) r = await this.tradeNews(r);
      const me = socialOf(game.state), fresh = me.code !== r.code, c = cleanCode(code), was = f.bagged?.length ?? 0, bag = path === 'open' ? f.bags?.find(x => x.code === c) : undefined, held = heldTrades(game.state);
      me.code = r.code; f.now = r.now; f.at = performance.now(); f.list = r.friends; f.requests = r.requests; f.sent = r.sent; f.bags = r.bags; f.bagged = r.bagged; f.opens = r.opens; f.trades = r.trades; f.tradesLeft = r.tradesLeft; if (fresh) { game.commit(); game.save(); }
      if (!quiet && (path === 'add' || path === 'accept')) this.toast(r.friends.some(x => x.code === c) ? tr('You are friends now!') : tr('Request sent!'), '#4d7a45');
      if (path === 'bag') { const n = r.bagged.length - was; this.toast(n > 1 ? tr`Coin bags sent to ${n} friends!` : n === 1 ? tr('Coin bag sent!') : tr('Nobody can get a coin bag right now.'), n > 0 ? '#4d7a45' : CSS.shadow); }
      if (bag) { const coins = openCoinBag(game.state, bag.code, bag.seen); if (coins) { game.commit(); game.save(); sfx(this, 'mh_sfx_discover', 0.6); draw(); this.goalGift({ coins, crystals: 0 }); } }   // the server has marked it opened; the ledger pays this bag once only
      // A friend request, a trade that waits for me, or a trade that has ended and has something for me: often. A coin bag: calm.
      const tradeCall = r.trades.some(x => tradeWaits(x) || (x.state !== 'asked' && x.state !== 'answered' && !!held[x.id]));
      this.mailCall = r.requests.length || tradeCall ? 'often' : r.bags.length && r.opens > 0 ? 'calm' : 'none'; this.lastDots = 0;   // a red dot on Friends
      if (brings) this.time.delayedCall(60, () => this.tradeTold());
      return true;
    } finally { if (quiet) this.friendLooks = false; else f.busy = false; free(); draw(); }
  }

  // ------------------------------------------------------------ trades with friends
  /** What arrived from finished trades, and the friends whose trade ended without a swap: told once the page is free. */
  private tradeGot: TradeNews['arrived'] = []; private tradeBack = new Set<string>();
  /** Takes in what the server says about my trades, then tells the server what I put away and what has to end. The save is written before the server hears "I have it". */
  private async tradeNews(r: FriendList): Promise<FriendList> {
    for (let round = 0; round < 4; round++) {
      const news = syncTrades(game.state, r.trades, r.gone);
      if (news.arrived.length || news.back.length) game.commit();
      this.tradeGot.push(...news.arrived); for (const c of news.back) this.tradeBack.add(c);
      let last: FriendList | undefined;
      for (const [path, ids] of [['got', news.got], ['refuse', news.refuse]] as const) for (const id of ids) { const x = await friendCall(game.state, path, undefined, { trade: id }); if (!('error' in x)) last = x; }
      if (!last) break;
      r = last;
    }
    return r;
  }
  /** Says what came of my trades: a line for the ones that ended, a window for what arrived. */
  private tradeTold(tries = 0): void {
    if (!this.scene.isActive() || (!this.tradeBack.size && !this.tradeGot.length)) return;
    if (this.modal || this.travelling) { if (tries < 40) this.time.delayedCall(1500, () => this.tradeTold(tries + 1)); return; }
    if (this.tradeBack.size) { const who = [...this.tradeBack].map(c => this.friendName(c)); this.tradeBack.clear(); this.toast(tr`The trade with ${who.join(tr(' and '))} ended.\nYour Mochi and cards are back.`, CSS.shadow); }
    const got = this.tradeGot.splice(0); if (!got.length) return;
    const show = () => {
      if (this.modal || this.travelling) { this.tradeGot.unshift(...got); this.time.delayedCall(1500, () => this.tradeTold()); return; }
      sfx(this, 'mh_sfx_discover', 0.6);
      this.giftWindow(got.length > 1 ? tr('Trades done!') : tr('Trade done!'), got.flatMap(g => [
        ...g.mochi.map(m => ({ text: tr`${m.name}, ${RARITIES[m.tier].name}, moved into ${biomeDef(m.biome).name}`, key: portraitKey(speciesFor(m.biome, m.tier, m.index).art), sign: '♥', hue: C.mint })),
        ...g.cards.map(id => ({ text: tr`The card ${cardOf(id)?.name ?? ''}`, sign: '★', hue: 0xffd76a, card: id }))]), tr`From ${[...new Set(got.map(g => this.friendName(g.with)))].join(tr(' and '))}`);
    };
    if (queuePortraits(this, got.flatMap(g => g.mochi.map(m => speciesFor(m.biome, m.tier, m.index).art)))) { this.load.once(Phaser.Loader.Events.COMPLETE, show); if (!this.load.isLoading()) this.load.start(); } else show();
  }
  /** One step of a trade. For a request or an answer, what I give is set aside and saved right before the call goes out. */
  private tradeDo(path: 'trade' | 'answer' | 'agree' | 'refuse', code: string, id: string, picks: readonly TradePick[] = []): void {
    const gives = path === 'trade' || path === 'answer';
    void this.friendDo(path, path === 'trade' ? code : undefined, false, () => {
      if (!gives) return { trade: id };
      const give = holdTrade(game.state, id, code, path === 'trade', picks); if (!give) return null;
      game.commit(); return { trade: id, give };
    }).then(ok => {
      if (!this.scene.isActive() || this.sheet?.sel.kind !== 'friends') return;
      if (ok && gives) { this.toast(tr('Offer sent!'), '#4d7a45'); this.openSheet({ kind: 'friends', trade: { code, id, picks: [] } }); }
      else this.openSheet({ kind: 'friends' });   // done, ended, or it did not go out: the list shows what is true now
    });
  }
  /** Front pictures the trade tiles asked for: each is asked for once, and the page is drawn again when they are there. */
  private tileAsked = new Set<string>();
  private wantTileArt(arts: readonly (string | undefined)[]): void {
    const need = [...new Set(arts)].filter((a): a is string => !!a && !this.tileAsked.has(a) && !this.textures.exists(portraitKey(a))), cards = !this.tileAsked.has('cards') && !queueCardArt(this);
    if (!need.length && !cards) return;
    for (const a of need) this.tileAsked.add(a); if (cards) this.tileAsked.add('cards');
    queuePortraits(this, need);
    this.load.once(Phaser.Loader.Events.COMPLETE, () => { queueCardArt(this); if (this.scene.isActive() && this.sheet?.sel.kind === 'friends' && this.sheet.sel.trade) this.renderSheet(true); });
    if (!this.load.isLoading()) this.load.start();
  }
  /** The trade part of the Friends page: one trade with one friend, or the list of what I can spare. Wording (owner, 2026-12-22): nothing is "given" in a trade. You are offering, the other player offers back, and the one who asked accepts the trade. */
  private tradeRows(rows: Rows, t: TradeSel): string {
    const s = game.state, f = this.friends, name = this.friendName(t.code), again = () => this.renderSheet(true);
    const tiles = (list: { thing: TileThing; line?: string; tap?: () => void; out?: boolean }[]) => rows.push({ h: TILE.h + 14, draw: y => {
      this.wantTileArt(list.map(c => tileArt(c.thing)));
      list.forEach((c, i) => this.sheet!.root.add(tradeTile(this, (x, ty, str, size, color) => this.txt(x, ty, str, size, color), -SHEET_W / 2 + 36 + TILE.w / 2 + i * TILE.dx, y + TILE.h / 2 + 4, c.thing, c.line ?? thingLine(c.thing), c.tap && (() => { if (!this.travelling) { this.tap(); c.tap!(); } }), c.out)));
    } });
    const mine = (p: TradePick): TileThing => { if (p.k === 'c') return { k: 'c', id: p.id }; const m = s.mochi[p.uid]; return m ? { k: 'm', art: speciesFor(m.biome, m.tier, m.index).art, name: m.name, tier: m.tier } : { k: 'unknown' }; };
    if (t.choose) {   // everything I can spare, biome by biome: a tap puts it into the trade
      const add = (p: TradePick) => { t.picks.push(p); t.choose = false; this.sheet!.top = 0; again(); };
      this.buttons(rows, [{ label: tr('Back to the trade'), fn: () => { t.choose = false; this.sheet!.top = 0; again(); }, primary: false }]);
      const mochi = spareMochi(s).filter(m => !pickWhy(s, [...t.picks, { k: 'm', uid: m.uid }])), cards = spareCards(s).map(c => ({ id: c.id, spare: c.spare - t.picks.filter(p => p.k === 'c' && p.id === c.id).length })).filter(c => c.spare > 0);
      if (!mochi.length && !cards.length) this.line(rows, tr('Nothing to spare right now. One of every kind always stays with you, so only doubles can be traded.'), 22, CSS.shadow);
      for (const b of BIOMES) {
        const here = mochi.filter(m => m.biome === b.id); if (!here.length) continue;
        this.line(rows, tr`${b.name} · ${here.length} spare Mochi`, 24, CSS.plum);
        for (let i = 0; i < here.length; i += TILE.cols) tiles(here.slice(i, i + TILE.cols).map(m => ({ thing: mine({ k: 'm', uid: m.uid }), tap: () => add({ k: 'm', uid: m.uid }) })));
      }
      for (const b of BIOMES) {
        const here = cards.filter(c => cardOf(c.id)?.biome === b.id); if (!here.length) continue;
        this.line(rows, here.length === 1 ? tr`${b.name} · 1 spare card` : tr`${b.name} · ${here.length} spare cards`, 24, CSS.plum);
        for (let i = 0; i < here.length; i += TILE.cols) tiles(here.slice(i, i + TILE.cols).map(c => ({ thing: { k: 'c', id: c.id }, line: c.spare > 1 ? tr`${c.spare} to spare` : undefined, tap: () => add({ k: 'c', id: c.id }) })));
      }
      return tr('Choose what to offer');
    }
    const row = t.id ? f.trades?.find(x => x.id === t.id) : undefined, mode = !t.id ? 'new' : !row ? 'over' : row.state === 'asked' ? row.mine ? 'wait' : 'answer' : row.state === 'answered' ? row.mine ? 'decide' : 'wait' : 'over';
    const picking = mode === 'new' || mode === 'answer', left = f.tradesLeft ?? 1;
    if (f.error) this.line(rows, f.error, 22, CSS.short);
    if (mode === 'over' || !row && mode !== 'new') { this.line(rows, f.busy ? tr('One moment…') : tr('This trade is over.'), 24, CSS.shadow); this.buttons(rows, [{ label: tr('Back to friends'), fn: () => this.openSheet({ kind: 'friends' }), primary: false }]); return tr`Trade with ${name}`; }
    if (picking) while (t.picks.length && pickWhy(s, t.picks)) t.picks.pop();   // something chosen is no longer free: it leaves the trade
    this.line(rows, mode === 'new' ? tr`Choose up to ${TRADE_ITEMS_MAX} of your spare Mochi and cards to offer. ${name} then chooses what to offer back, and you accept the trade or say no thanks.` : mode === 'answer' ? tr`${name} wants to trade. Choose up to ${TRADE_ITEMS_MAX} of your spare Mochi and cards to offer back.`
      : mode === 'decide' ? tr`${name} made an offer back. Accept the trade, or say no thanks.` : row!.state === 'asked' ? tr`Waiting for ${name} to choose what to offer back.` : tr`Waiting for ${name} to accept the trade.`, 22, CSS.shadow);
    if (row?.get.length) { this.line(rows, tr`${name} offers you`, 24, CSS.plum); tiles(row.get.map(x => ({ thing: thingOf(x) }))); }
    this.line(rows, tr('You are offering'), 24, CSS.plum);
    if (picking) tiles([...t.picks.map((p, i) => ({ thing: mine(p), out: true, tap: () => { t.picks.splice(i, 1); again(); } })), ...(t.picks.length < TRADE_ITEMS_MAX ? [{ thing: { k: 'add' } as TileThing, tap: () => { t.choose = true; this.sheet!.top = 0; again(); } }] : [])]);
    else tiles(row!.give.map(x => ({ thing: thingOf(x) })));
    const why = mode === 'answer' ? takeWhy(s, row!.get, t.picks) : mode === 'decide' ? takeWhy(s, row!.get) : null, spent = left < 1 && (mode === 'answer' || mode === 'decide');
    if (why || spent) this.line(rows, why ? `${why}.` : tr('You finished all your trades for today. Come back tomorrow.'), 22, CSS.short);
    const back = { label: tr('Back to friends'), fn: () => this.openSheet({ kind: 'friends' }), primary: false }, no = (label: string) => ({ label, fn: () => this.tradeDo('refuse', t.code, t.id!), enabled: !f.busy, primary: false });
    if (mode === 'new') this.buttons(rows, [{ label: tr('Send offer'), fn: () => this.tradeDo('trade', t.code, newTradeId(), t.picks), enabled: t.picks.length > 0 && !f.busy }, back]);
    else if (mode === 'answer') { this.buttons(rows, [{ label: tr('Send offer'), fn: () => this.tradeDo('answer', t.code, t.id!, t.picks), enabled: t.picks.length > 0 && !why && !spent && !f.busy }, no(tr('No thanks'))]); this.buttons(rows, [back]); }
    else if (mode === 'decide') { this.buttons(rows, [{ label: tr('Accept trade'), fn: () => this.tradeDo('agree', t.code, t.id!), enabled: !why && !spent && !f.busy }, no(tr('No thanks'))]); this.buttons(rows, [back]); }
    else this.buttons(rows, [no(tr('Take back my offer')), back]);
    return tr`Trade with ${name}`;
  }
  private modalClosed?: () => void;
  private closeModal(): void {
    const m = this.modal, done = this.modalClosed;
    this.modal = this.modalClosed = undefined;
    if (!m) return;
    this.tweens.add({ targets: m, alpha: 0, duration: 150, onComplete: () => m.destroy() });
    done?.(); tidySoon(this.game, () => !!this.modal || this.world.inShow);
    // out of a machine's game: back into the arcade
    const back = this.arcadeBack, seen = this.arcadeRoom; this.arcadeBack = this.arcadeRoom = undefined; if (seen) this.tweens.add({ targets: seen, alpha: 0, delay: back ? 200 : 0, duration: 150, onComplete: () => seen.destroy() });
    if (back) this.openArcade(back);
    if (game.state.pendingOffline) this.time.delayedCall(200, () => { if (!this.modal && !this.travelling) this.checkOffline(); });
  }

  private checkOffline(): void {
    const s = game.state, rep = s.pendingOffline;
    if (!rep) return;
    if (rep.coins < 1 && !rep.eggsReady && !rep.finished.length) { s.pendingOffline = null; game.commit(); return; }   // nothing to report
    const p = this.openModal(560, () => { if (game.state.pendingOffline?.id === rep.id) { game.state.pendingOffline = null; game.commit(); } });
    const t = (y: number, str: string, size: number, color: string = CSS.plum, font: string = FONT.body, h = size + 14) => p.add(fitText(this.txt(0, y, str, size, color, font).setOrigin(0.5).setAlign('center'), { w: 520, h, wrap: true }));
    t(-210, tr('Welcome back!'), 50, CSS.hollow, FONT.display, 70);
    t(-130, tr`You were away ${duration(rep.away)}.`, 28, CSS.plum, FONT.body, 50);
    t(-50, tr`+${fmt(rep.coins)} coins`, 56, '#8a5a14', FONT.display, 70);
    t(20, tr`from ${fmt(rep.jobs)} jobs${rep.away > 12 * 3600 ? tr(' (earnings are capped at 12 h away)') : ''}`, 24, CSS.shadow, FONT.body, 56);
    t(80, rep.eggsReady ? tr`${rep.eggsReady} egg(s) ready to hatch!` : rep.finished.length ? tr`${rep.finished.length} upgrade(s) finished` : tr('Your Mochi kept the meadow cozy.'), 26, CSS.mochi, FONT.body, 56);
    p.add(makeButton(this, 0, 200, 300, 84, tr('Lovely!'), () => { this.tap(); this.closeModal(); }, true, 34));
  }

  // ---------------------------------------------------------------- reward ads
  /** The service decides and pays the reward; this only plays the ad and shows what happened. */
  /** This device's ads, or the drawn stand-in of the development game. `before` makes room for the stand-in. */
  private adSource(before?: () => void): AdProvider | null {
    return game.adNet ?? (import.meta.env.DEV ? new TestAdProvider((sec, done) => { before?.(); this.openTestAd(sec, done); }) : null);
  }
  private async watchAd(): Promise<void> {
    const ad = this.adSource(); if (!ad) return;
    const out = await game.watchAd(ad);
    if (out.result === 'busy' || !this.scene.isActive()) return;
    if (this.sheet) this.renderSheet(true);
    if (out.result === 'granted') this.toast(tr`Thank you! +${fmt(out.offer.coins)} coins, +${fmt(out.offer.crystals)} ◆`, '#4d7a45');
    else if (out.result === 'closed') this.toast(tr('Ad closed early, so no reward this time.'), CSS.short);
    else if (out.result === 'failed') this.toast(tr('That ad did not play. Please try again.'), CSS.short);
    else this.toast(tr('No ads left right now.'), CSS.short);
  }

  /** One more play of Mochi Push. The ad takes the machine's place on screen; the machine opens again after it, just as it was. */
  private async watchPushAd(): Promise<void> {
    const ad = this.adSource(() => this.closeModal()); if (!ad) return;
    const out = await game.watchPushAd(ad);
    if (out.result === 'busy' || !this.scene.isActive()) return;
    if (out.result !== 'unavailable' && !this.modal) this.openPusher();
    if (out.result === 'granted') this.toast(tr`Thank you! +${PUSHER.coinsPerPlay} coins to drop`, '#4d7a45');
    else this.toast(out.result === 'closed' ? tr('Ad closed early, so no coins this time.') : out.result === 'failed' ? tr('That ad did not play. Please try again.') : tr('No ads left right now.'), CSS.short);
  }

  /** Stand-in ad: a plain modal with a short count. Being destroyed for any reason counts as closed. */
  private openTestAd(seconds: number, done: (r: AdResult) => void): void {
    if (!import.meta.env.DEV) return;
    const p = this.openModal(460), modal = this.modal!;
    let left = seconds, over = false;
    const finish = (r: AdResult) => {
      if (over) return;
      over = true; timer.remove();
      if (this.modal === modal) this.closeModal();
      done(r);
    };
    const t = (y: number, str: string, size: number, color: string, font: string, h: number) => {
      const o = fitText(this.txt(0, y, str, size, color, font).setOrigin(0.5).setAlign('center'), { w: 520, h, wrap: true });
      p.add(o); return o;
    };
    t(-160, 'Test ad', 50, CSS.hollow, FONT.display, 70);
    t(-85, 'A real ad will play here later.', 24, CSS.shadow, FONT.body, 40);
    const n = t(10, String(left), 80, CSS.plum, FONT.display, 110);
    p.add(makeButton(this, 0, 150, 420, 76, 'Close (no reward)', () => { this.tap(); finish('closed'); }, false, 26));
    const timer = this.time.addEvent({ delay: 1000, loop: true, callback: () => {
      left--;
      if (left <= 0) finish('finished'); else setFitted(n, String(left), { w: 520, h: 110 });
    } });
    modal.once(Phaser.GameObjects.Events.DESTROY, () => finish('closed'));
    if (import.meta.env.DEV) this.time.delayedCall(260, () => { if (this.modal === modal) this.devAudit('test ad'); });
  }


  /** The last missing Mochi of a rarity moved in. */
  private showComplete(biome: string, tier: number): void {
    if (this.travelling || game.biome !== biome) return;
    if (this.modal) { this.time.delayedCall(400, () => this.showComplete(biome, tier)); return; }
    const s = game.state, r = RARITIES[tier], list = pediaFor(s, biome).filter(e => e.tier === tier && !e.family), place = biomeDef(biome).name, all = RARITIES.every((_, t) => tierComplete(s, biome, t)), kin = !FAMILIES.every(f => RARITIES.every((_, t) => tierComplete(s, biome, t, f)));
    const cols = Math.min(5, list.length), step = cols < 5 ? 150 : 108, lines = Math.ceil(list.length / cols), h = 430 + lines * 104, top = -h / 2, p = this.openModal(h), m = this.modal;
    const t = (y: number, str: string, size: number, color: string, font: string = FONT.body, high = size + 14) => p.add(fitText(this.txt(0, y, str, size, color, font).setOrigin(0.5).setAlign('center'), { w: 520, h: high, wrap: high > size * 2 }));
    t(top + 66, all ? kin ? tr('All normal eggs found!') : tr`${place} is complete!` : tr`${r.name}: all found!`, 44, CSS.hollow, FONT.display, 62);
    t(top + 130, all ? kin ? tr`Every Mochi of ${place}'s normal eggs lives with you.` : tr`Every Mochi of ${place} lives with you.` : tr`You have all ${list.length} ${r.name} Mochi of the normal eggs.`, 25, CSS.plum, FONT.body, 40);
    list.forEach((e, i) => {
      const x = (i % cols - (cols - 1) / 2) * step, y = top + 212 + Math.floor(i / cols) * 104, g = this.add.graphics();
      jellyCard(g, x - 48, y - 48, 96, 96, 18, undefined, { edge: Phaser.Display.Color.HexStringToColor(r.color).color, rim: 4 }); p.add(g);
      if (petReady(this, e.art)) p.add(this.add.image(x, y + 38, portraitKey(e.art)).setOrigin(0.5, petOriginY(e.art)).setScale(petFitScale(e.art, 80, 1.2)));
    });
    t(h / 2 - 182, all ? kin ? tr('Angel, Fairy and Elemental eggs still hold new friends!') : tr('There is nothing left to hatch here.') : tr`No more ${r.name} eggs will show up here: the next rarity takes their place, and eggs cost more.`, 22, CSS.shadow, FONT.body, 70);
    p.add(makeButton(this, 0, h / 2 - 80, 300, 84, tr('Hooray!'), () => { this.tap(); this.closeModal(); }, true, 34));
    this.kit.chime('mh_sfx_discover');
    this.time.delayedCall(400, () => { if (this.modal === m) this.devAudit('rarity complete'); });
  }
  /** Hatch reveal: the reward is granted first (claim), the animation only shows it. */
  private hatch(slot: number): void {
    const s = game.state, inc = s.biomes[game.biome].hatchery.slots[slot];
    if (!inc) return;
    const had = tierComplete(s, game.biome, inc.tier), quick = isQuickHatch(s, inc), m = claim(s, game.biome, slot);
    if (!m) return;
    if (quick) this.toast(tr('Quick hatch! Guarantees fill faster'), '#4d7a45');
    game.commit();
    const reduce = loadSettings().reduceMotion;
    const r = RARITIES[m.tier], art = speciesFor(game.biome, m.tier, m.index).art, first = (isLand(m.index) ? landPedia(s) : (isWinter(m.index) ? winterPedia : pediaFor)(s, game.biome)).find(e => e.art === art)?.hatched === 1;
    const whole = !had && tierComplete(s, game.biome, m.tier);
    const p = this.openModal(820, () => { game.emit('hatched', m); if (whole) this.time.delayedCall(260, () => this.showComplete(m.biome, m.tier)); });
    const glow = this.add.circle(0, -90, 170, Phaser.Display.Color.HexStringToColor(r.color).color, 0.35);
    p.add(glow);
    const z = petFitScale(art, 226, 2.4), hue = Phaser.Display.Color.HexStringToColor(r.color).color, tap = this.add.zone(0, 0, 600, 820).setInteractive({ useHandCursor: true });
    const hint = this.txt(0, 330, tr('Tap to skip'), 22, CSS.shadow).setOrigin(0.5).setAlpha(0.8); p.add([tap, hint]);
    let waits = 0;   // the world loads a warming egg's picture; one finished at once may need a moment
    const picture = () => this.add.sprite(0, 0, `px_${art}_south`).setOrigin(0.5, petOriginY(art));
    const reveal = () => {
      tap.destroy(); hint.destroy();
      if (reduce) sfx(this, 'mh_sfx_pet_affection', 0.7);
      const pet = picture().setPosition(0, reduce ? -10 : 0).setScale(reduce ? z : z * 0.6);
      if (!reduce && this.anims.exists(idleKey(art))) pet.play(idleKey(art));
      p.add(pet);
      if (!reduce) this.tweens.chain({ targets: pet, tweens: [{ scaleX: z * 0.9, scaleY: z * 1.12, y: -80, duration: 230, ease: 'Quad.Out' }, { scaleX: z, scaleY: z, y: -10, duration: 260, ease: 'Bounce.Out' }] });
      if (isReader(m.index)) {   // he stands about a second, sits down with his book, reads, and soon turns a page (owner, 2026-12-22)
        const book = new Reader(this, pet, Math.random, reduce);
        this.time.delayedCall(reduce ? 700 : 1500, async () => { if (pet.active && await book.sit() && pet.active) book.read(5000); });
      }
      const t = (y: number, str: string, size: number, color: string, font: string, h: number) => p.add(fitText(this.txt(0, y, str, size, color, font).setOrigin(0.5).setAlign('center').setStroke(CSS.cream, 6), { w: 540, h, wrap: true }));
      t(-350, first ? tr('New Mochi discovered!') : tr('Your egg hatched!'), 40, CSS.hollow, FONT.display, 60);
      t(60, m.name, 50, CSS.plum, FONT.display, 56);
      t(118, isReader(m.index) ? r.name : tr`${r.name} · ${fmt(r.production)}× coins`, 26, r.color, FONT.body, 38);
      t(165, first ? tr('Added to your Mochipedia') : tr('Another friend joins the meadow'), 22, CSS.shadow, FONT.body, 34);
      p.add(makeButton(this, 0, 300, 300, 84, tr('Welcome!'), () => { this.tap(); this.closeModal(); }, true, 34));
    };
    const show = new HatchShow(this, eggKeyOf(m), { box: p, color: hue, sound: (k, v, tune) => sfx(this, k, v, 'sound', tune ?? 0), ready: () => petReady(this, art) || waits++ > 60, pet: () => ({ img: picture(), z }), done: reveal });
    tap.on('pointerup', () => show.skip());
  }
}

export type { Mochi };
