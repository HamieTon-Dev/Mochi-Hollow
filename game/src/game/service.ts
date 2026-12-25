import { Shopkeeper, type PurchaseProvider } from '../core/purchases.ts';
import { grantPurchase } from './purchases.ts';
import { CloudSync, type CloudDrive } from './cloudSync.ts';
import Phaser from 'phaser';
import { beginAd, grantAd, syncToWall, type AdOffer, type AdvanceReport, type GameState, newGame } from './economy.ts';
import { browserStorage, readSave, wipeSave, writeSave, type LoadResult } from './save.ts';
import { BIOMES } from '../data/biomes.ts';
import { beginPushAd, grantPushAd, type PushAd } from './pusher.ts';
import { beginShortcut, grantShortcut, type Shortcut, type ShortcutKind } from './journey.ts';
import { finishCook } from './kitchen.ts';
import { advanceTutorial, refreshGoals } from './goals.ts';
import { loadSettings, saveSettings } from '../core/settings.ts';
import { wallSeconds as realWall } from './clock.ts';
import { AdRunner, type AdOutcome, type AdProvider } from '../core/ads.ts';

/** Away at least this long without a restart: show the welcome-back report. */
const RESUME_REPORT_SEC = 300;
/** The cloud save is renewed this often while playing, and whenever the game is left. */
const CLOUD_SEC = 300;

/** Dev-only time travel: seconds added to the wall clock (always 0 in production). */
let devOffset = 0;
export const devSkip = (sec: number) => { if (import.meta.env?.DEV) devOffset += sec; };
const wallSeconds = () => realWall() + devOffset;

// Single owner of the live game state for the Phaser scenes.
class GameService extends Phaser.Events.EventEmitter {
  state!: GameState;
  loadedFrom: LoadResult['source'] = 'new';
  private lastSave = 0;
  /** The biome on screen. All unlocked biomes keep earning whichever one is shown. */
  biome: string = BIOMES[0].id;

  private ads = new AdRunner();
  /** The ad network of this device; null where there are no ads, and then no screen shows a Watch button. The development game draws its own stand-in. */
  adNet: (AdProvider & { readonly canChange: boolean; changeChoice(): Promise<boolean> }) | null = null;
  get hasAds(): boolean { return import.meta.env?.DEV || !!this.adNet; }
  get adPlaying(): boolean { return this.ads.busy; }
  /** Play one ad and pay it if it finished. The screen only shows the outcome. */
  watchAd(provider: AdProvider): Promise<AdOutcome<AdOffer>> {
    const s = this.state;
    return this.ads.run(provider, () => beginAd(s), offer => {
      if (this.state !== s) return false;   // the save was reset while the ad played
      this.tick();                          // bring the game clock up to now before the final check
      if (!grantAd(s, offer).ok) return false;
      this.commit();
      return true;
    });
  }

  /** An ad for one more play of Mochi Push. */
  watchPushAd(provider: AdProvider): Promise<AdOutcome<PushAd>> {
    const s = this.state;
    return this.ads.run(provider, () => beginPushAd(s), offer => {
      if (this.state !== s) return false;
      this.tick();
      if (!grantPushAd(s, offer).ok) return false;
      this.commit();
      return true;
    });
  }

  /** An optional ad ends a journey or the travellers' rest. Uses the same once-only runner as the coin ads. */
  watchShortcutAd(provider: AdProvider, biome: string, kind: ShortcutKind): Promise<AdOutcome<Shortcut>> {
    const s = this.state;
    return this.ads.run(provider, () => beginShortcut(s, biome, kind), offer => {
      if (this.state !== s) return false;
      this.tick();
      if (!grantShortcut(s, offer).ok) return false;
      this.commit();
      return true;
    });
  }

  /** The app store on this device; null where nothing can be bought. */
  shop: Shopkeeper | null = null;
  openShop(store: PurchaseProvider | null): void {
    this.shop = store && new Shopkeeper(store, b => {
      const r = grantPurchase(this.state, b.id, b.token, b.quantity, this.biome);
      if (r === 'unknown') return r;
      this.cloud?.bought({ id: b.id, token: b.token, quantity: b.quantity });
      this.commit();
      return readSave(browserStorage, wallSeconds()).state.store.done.includes(b.token) ? r : 'unsaved';   // only what is really on the phone counts
    }, id => { this.emit('purchased', id); void this.syncCloud(); });
    void this.shop?.open().then(() => this.emit('shop'));
  }

  /** The save in the player's cloud account; null where there is none. */
  cloud: CloudSync | null = null;
  private cloudAt = 0;
  /** Goes up when another save took over: the map must be drawn again. */
  saveNo = 0;
  openCloud(drive: CloudDrive | null): void {
    this.cloud = drive && new CloudSync(drive, browserStorage, { state: () => this.state, wall: wallSeconds, adopt: s => this.adopt(s), commit: () => this.commit() });
    drive?.watch?.(() => { void this.syncCloud(); });
    if (this.state) void this.syncCloud();
  }
  async syncCloud(): Promise<void> { if (!this.cloud) return; this.cloudAt = wallSeconds(); await this.cloud.sync(); }
  private adopt(s: GameState): void {
    this.state = s; this.saveNo++;
    this.start();
    this.emit('changed');
  }

  private known = new Set<string>();
  /** Tell the HUD once about each newly opened biome (a hatch, a timer or income can open one). */
  private announce(): void {
    for (const b of Object.values(this.state.biomes)) if (b.unlocked && !this.known.has(b.id)) { this.known.add(b.id); this.emit('unlocked', b.id); }
  }

  /** Switch the biome on screen. False if it is still locked. */
  visit(id: string): boolean {
    if (!this.state.biomes[id]?.unlocked) return false;
    this.biome = id;
    const st = loadSettings(); if (st.biome !== id) { st.biome = id; saveSettings(st); }
    return true;
  }

  boot(): void {
    const { state, source } = readSave(browserStorage, wallSeconds());
    this.state = state; this.loadedFrom = source;
    this.start();
    void this.syncCloud();
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => { if (document.hidden) this.save(); else this.resume(); void this.syncCloud(); });
      window.addEventListener('pagehide', () => this.save());
    }
  }

  /** Begin playing the save in `state`: open its biome and catch up the time away. */
  private start(): void {
    this.known.clear();
    if (!this.visit(loadSettings().biome)) this.biome = BIOMES[0].id;
    for (const b of Object.values(this.state.biomes)) if (b.unlocked) this.known.add(b.id);
    // Dev only: time skipped with the Dev tools stays skipped after the page is loaded again. Without this the game clock, then ahead of the device's, stands still for as long as was skipped.
    if (import.meta.env?.DEV) devOffset = Math.max(devOffset, this.state.clock.simNow - realWall());
    syncToWall(this.state, wallSeconds(), true);   // offline catch-up -> state.pendingOffline
    finishCook(this.state, 0);                     // closed while cooking: the dish is waiting on the shelf
    this.goals();
    this.save();
  }

  /** Roll goals over at midnight and move the tutorial along. True if something changed. */
  private goals(): boolean {
    const day = this.state.goals.daily.period, { paid } = refreshGoals(this.state);
    if (paid) this.emit('goals-paid', paid);
    const moved = advanceTutorial(this.state);
    if (moved) this.emit('tutorial');
    return moved || day !== this.state.goals.daily.period;
  }

  tick(): AdvanceReport {
    const rep = syncToWall(this.state, wallSeconds());
    this.announce();
    if (this.goals() || rep.finished.length || rep.unlocked.length || rep.drops) { this.emit('changed'); this.save(); }
    else if (wallSeconds() - this.lastSave > 10) this.save();
    if (wallSeconds() - this.cloudAt > CLOUD_SEC) void this.syncCloud();
    return rep;
  }

  /** Phones usually bring the game back instead of restarting it: long breaks get the welcome-back report too. */
  resume(): void {
    const away = wallSeconds() - this.state.clock.simNow;
    if (away < RESUME_REPORT_SEC) return;
    syncToWall(this.state, wallSeconds(), true);
    this.commit();
    this.emit('returned');
  }

  /** Call after any player action that mutated state. */
  commit(): void { this.announce(); this.goals(); this.save(); this.emit('changed'); }
  save(): void { writeSave(browserStorage, this.state, wallSeconds()); this.lastSave = wallSeconds(); }
  reset(): void { wipeSave(browserStorage); this.state = newGame(wallSeconds()); this.known = new Set([BIOMES[0].id]); this.visit(BIOMES[0].id); this.commit(); }
}

export const game = new GameService();
