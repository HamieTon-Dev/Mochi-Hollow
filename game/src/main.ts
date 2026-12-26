import { deviceAds } from './core/deviceAds.ts';
import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { SplashScene } from './scenes/SplashScene';
import { TitleScene } from './scenes/TitleScene';
import { WorldScene } from './scenes/WorldScene.ts';
import { HudScene } from './scenes/HudScene.ts';
import { SnowScene } from './scenes/SnowScene.ts';
import { AdventureScene } from './scenes/AdventureScene.ts';
import { AdventureHud } from './scenes/AdventureHud.ts';
import { AdvMapScene } from './scenes/AdvMapScene.ts';
import { IsleScene } from './scenes/IsleScene.ts';
import { IsleHud } from './scenes/IsleHud.ts';
import { LandScene } from './scenes/LandScene.ts';
import { LandHud } from './scenes/LandHud.ts';
import { FractalScene } from './scenes/FractalScene.ts';
import { FractalHud } from './scenes/FractalHud.ts';
import { CloudScene } from './scenes/CloudScene.ts';
import { DESIGN_H, DESIGN_W } from './ui/theme';
import { game as mochi, devSkip } from './game/service.ts';
import { setDevHour } from './game/daytime.ts';
import * as eco from './game/economy.ts';
import { setupKeys } from './core/keys.ts';
import { applyFrameRate, goBack, setupNative } from './core/native.ts';
import { deviceStore } from './core/purchases.ts';
import { loadSettings } from './core/settings.ts';
import { deviceDrive } from './core/cloud.ts';
import { setupScripts } from './ui/scripts.ts';

// Portrait 720x1280 design frame. EXPAND grows the canvas to fill tall or wide
// screens (phones, tablets, a future Steam window) while scenes keep their key
// content inside the centered 720x1280 safe frame.
// A phone held sideways gets a shorter frame, so buttons keep their size instead of shrinking.
const UNIT = 0.54;   // screen points per design unit on an upright phone
const frameHeight = () => window.innerWidth > window.innerHeight ? Math.round(Math.min(DESIGN_H, Math.max(DESIGN_W, window.innerHeight / UNIT))) : DESIGN_H;
const reframe = () => { (game.config as { height: number }).height = frameHeight(); };
window.addEventListener('resize', reframe, true); window.addEventListener('orientationchange', reframe, true);
setupScripts();   // what Chinese, Japanese, Thai, Arabic and Hindi writing needs from the engine
const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#bfe2f7',   // SPLASH_BLUE.flat: what shows while the fonts load
  scale: {
    mode: Phaser.Scale.EXPAND,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: DESIGN_W,
    height: frameHeight(),
  },
  render: { antialias: true },
  input: { activePointers: 2 },
  scene: [BootScene, SplashScene, TitleScene, WorldScene, AdventureScene, AdvMapScene, IsleScene, LandScene, FractalScene, SnowScene, HudScene, AdventureHud, IsleHud, LandHud, FractalHud, CloudScene],
});

setupNative(game); setupKeys(game, () => goBack(game));
game.events.once(Phaser.Core.Events.READY, () => {
  if (import.meta.env.DEV) void import('./core/testStore.ts').then(t => mochi.openShop(new t.TestStore()));
  else mochi.openShop(deviceStore());
  if (!import.meta.env.DEV) void deviceAds().then(a => { mochi.adNet = a; });
  if (import.meta.env.DEV && location.search.includes('cloud')) void import('./core/testDrive.ts').then(t => mochi.openCloud(new t.TestDrive(location.search.includes('cloud=apple') ? 'apple' : 'google')));
  else mochi.openCloud(deviceDrive());
});
game.events.once(Phaser.Core.Events.READY, () => applyFrameRate(game, loadSettings().saver));

// Handy for debugging in the browser console during development only.
if (import.meta.env.DEV) Object.assign(window as object, { game, mh: mochi, devSkip, devHour: setDevHour, eco, goBack: () => goBack(game) });
