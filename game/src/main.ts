import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { SplashScene } from './scenes/SplashScene';
import { TitleScene } from './scenes/TitleScene';
import { WorldScene } from './scenes/WorldScene.ts';
import { HudScene } from './scenes/HudScene.ts';
import { CloudScene } from './scenes/CloudScene.ts';
import { DESIGN_H, DESIGN_W } from './ui/theme';
import { game as mochi, devSkip } from './game/service.ts';
import { setDevHour } from './game/daytime.ts';
import * as eco from './game/economy.ts';
import { applyFrameRate, goBack, setupNative } from './core/native.ts';
import { loadSettings } from './core/settings.ts';

// Portrait 720x1280 design frame. EXPAND grows the canvas to fill tall or wide
// screens (phones, tablets, a future Steam window) while scenes keep their key
// content inside the centered 720x1280 safe frame.
const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#111822',
  scale: {
    mode: Phaser.Scale.EXPAND,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: DESIGN_W,
    height: DESIGN_H,
  },
  render: { antialias: true },
  input: { activePointers: 2 },
  scene: [BootScene, SplashScene, TitleScene, WorldScene, HudScene, CloudScene],
});

setupNative(game);
game.events.once(Phaser.Core.Events.READY, () => applyFrameRate(game, loadSettings().saver));

// Handy for debugging in the browser console during development only.
if (import.meta.env.DEV) Object.assign(window as object, { game, mh: mochi, devSkip, devHour: setDevHour, eco, goBack: () => goBack(game) });
