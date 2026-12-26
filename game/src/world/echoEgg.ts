// The hidden egg of Starlight Grotto: a doorway of broken shell with another sky inside. It says nothing; it only floats there, faintly.
import Phaser from 'phaser';
import { FRACTAL_DIR, fracKey } from '../data/fractal.ts';

const KEY = fracKey('echo_egg'), FADE = 1600;
/** Loads the picture when the egg is needed, not before: most players never see it. */
export function withEchoArt(scene: Phaser.Scene, then: () => void): void {
  if (scene.textures.exists(KEY)) { then(); return; }
  scene.load.spritesheet(KEY, `${FRACTAL_DIR}echo_egg.webp`, { frameWidth: 230, frameHeight: 250 });
  scene.load.once(Phaser.Loader.Events.COMPLETE, () => { if (scene.textures.exists(KEY)) then(); }); if (!scene.load.isLoading()) scene.load.start();
}
export class EchoEgg extends Phaser.GameObjects.Sprite {
  constructor(scene: Phaser.Scene, x: number, y: number, reduce: boolean) {
    super(scene, x, y, KEY, 0); scene.add.existing(this); this.setScale(0.85).setDepth(y + 80).setAlpha(0);
    if (!scene.anims.exists(`a_${KEY}`)) scene.anims.create({ key: `a_${KEY}`, frames: scene.anims.generateFrameNumbers(KEY, { start: 0, end: 15 }), frameRate: 8, repeat: -1 });
    if (!reduce) { this.play(`a_${KEY}`); scene.tweens.add({ targets: this, y: y - 12, duration: 3200, yoyo: true, repeat: -1, ease: 'Sine.InOut' }); }
    scene.tweens.add({ targets: this, alpha: 0.78, duration: reduce ? 0 : FADE });
    // the light around it: soft, breathing slowly
    const glow = scene.add.image(x, y, 'mh_soft_glow').setTint(0x9a8cff).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(330, 360).setDepth(y + 79).setAlpha(reduce ? 0.6 : 0);
    if (!reduce) scene.tweens.add({ targets: glow, alpha: { from: 0, to: 0.75 }, duration: FADE, onComplete: () => scene.tweens.add({ targets: glow, alpha: 0.4, duration: 3200, yoyo: true, repeat: -1, ease: 'Sine.InOut' }) });
    // only the egg itself takes a tap, not the light around it
    this.setInteractive({ hitArea: new Phaser.Geom.Ellipse(115, 125, 130, 160), hitAreaCallback: Phaser.Geom.Ellipse.Contains, useHandCursor: true });
  }
}
