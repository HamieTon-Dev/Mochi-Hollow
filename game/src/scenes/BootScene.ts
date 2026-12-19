import { COIN } from '../ui/format.ts';
import Phaser from 'phaser';
import { preloadExpansionManifests } from '../expansion/mochiAssets';
import { ensureWordmarkTexture } from '../ui/wordmark';
import { game } from '../game/service.ts';

// Loads only what the first frames need: fonts, the intro illustration and the
// asset manifests. Everything else streams in behind the studio splash.
export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  preload(): void {
    this.load.image('mh_intro_art', 'assets/startup/mochi_hollow_intro.png');
    preloadExpansionManifests(this);
  }

  async create(): Promise<void> {
    const fonts = ['700 40px Fraunces', '700 40px Nunito', '400 40px "DM Mono"'];
    const timeout = new Promise(res => setTimeout(res, 3000));
    try { await Promise.race([Promise.all(fonts.map(f => document.fonts.load(f)).concat(document.fonts.load('40px MochiIcons', COIN))), timeout]); } catch { /* fall back */ }
    ensureWordmarkTexture(this);
    game.boot();   // load save (main/temp/backup), migrate, validate, offline catch-up
    this.scene.start('Splash');
  }
}
