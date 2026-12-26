import { queueSymbols } from '../ui/symbols.ts';
import { queueNav } from '../ui/nav.ts';
import { COIN, PUSH_COIN } from '../ui/format.ts';
import Phaser from 'phaser';
import { preloadExpansionManifests } from '../expansion/mochiAssets';
import { ensureWordmarkTexture } from '../ui/wordmark';
import { game } from '../game/service.ts';

// Loads only what the first frames need: fonts and the asset
// manifests. Everything else streams in behind the studio card.
export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  preload(): void {
    preloadExpansionManifests(this); queueSymbols(this); queueNav(this);
  }

  async create(): Promise<void> {
    const fonts = ['700 40px Fraunces', '700 40px Nunito', '400 40px "DM Mono"'];
    const timeout = new Promise(res => setTimeout(res, 3000));
    try { await Promise.race([Promise.all(fonts.map(f => document.fonts.load(f)).concat(document.fonts.load('40px MochiIcons', COIN + PUSH_COIN))), timeout]); } catch { /* fall back */ }
    ensureWordmarkTexture(this);
    game.boot();   // load save (main/temp/backup), migrate, validate, offline catch-up
    if (import.meta.env.DEV && ['?egg', '?hatch'].includes(location.search)) { void import('../core/testEgg.ts').then(t => { if (location.search === '?hatch') t.readyForMeadow(); else t.readyForEgg(); this.scene.start('Splash'); }); return; }
    this.scene.start('Splash');
  }
}
