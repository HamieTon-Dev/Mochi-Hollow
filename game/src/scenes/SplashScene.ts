import Phaser from 'phaser';
import { loadSettings } from '../core/settings';
import { queueMeadow } from '../ui/meadow.ts';
import { music } from '../core/music.ts';
import { game as mochi } from '../game/service.ts';
import { TITLE_KEYS, queueKeys } from '../core/assets';
import { CSS, DESIGN_W, FONT, safeOrigin } from '../ui/theme';

// HamieTon.dev studio card -> the painted meadow is started underneath -> the
// card melts away in liquid scallops (a plain fade when reduced motion is on)
// and the Title scene plays its opening. Tap/Space/Enter/Esc skips the hold.
const T = { studioHold: 1300, melt: 1050 };
const MELT_KEY = 'mh_splash_melt';

export class SplashScene extends Phaser.Scene {
  private skip = false;
  private skippable = false;
  private titleReady = false;

  constructor() { super('Splash'); }

  create(): void {
    const { width: w, height: h } = this.scale;
    this.skip = false; this.titleReady = false;
    music.start(() => mochi.state.clock.simNow);

    // Start streaming title assets immediately; the studio card covers it.
    queueKeys(this, TITLE_KEYS);
    queueMeadow(this);
    this.load.once(Phaser.Loader.Events.COMPLETE, () => { this.titleReady = true; });
    this.load.start();

    const advance = () => { if (this.skippable) this.skip = true; };
    this.input.on('pointerdown', advance);
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') advance();
    });

    const src = this.drawStudio(w, h);
    if (this.textures.exists(MELT_KEY)) this.textures.remove(MELT_KEY);
    const tex = this.textures.createCanvas(MELT_KEY, w, h)!;
    tex.getContext().drawImage(src, 0, 0); tex.refresh();
    const card = this.add.image(0, 0, MELT_KEY).setOrigin(0).setAlpha(0);
    this.tweens.add({ targets: card, alpha: 1, duration: 200 });
    const cover = () => { if (card.active) card.setDisplaySize(this.scale.width, this.scale.height); };
    this.scale.on(Phaser.Scale.Events.RESIZE, cover);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, cover));
    void this.run(card, tex, src);
  }

  /** The studio card as one picture, so it can melt. */
  private drawStudio(w: number, h: number): HTMLCanvasElement {
    const o = safeOrigin(this), cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const c = cv.getContext('2d')!; c.fillStyle = CSS.night; c.fillRect(0, 0, w, h);
    c.translate(o.x + 270, o.y + 414); c.lineJoin = c.lineCap = 'round';
    c.beginPath(); c.roundRect(0, 0, 180, 180, 44); c.fillStyle = '#192932'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#35574f'; c.stroke();
    c.lineWidth = 11; c.strokeStyle = CSS.mint; c.beginPath(); c.moveTo(47, 61); c.lineTo(83, 90); c.lineTo(47, 119); c.stroke();
    c.strokeStyle = CSS.gold; c.beginPath(); c.moveTo(101, 119); c.lineTo(139, 119); c.stroke();
    c.fillStyle = CSS.gold; c.beginPath(); c.arc(139, 45, 5, 0, Math.PI * 2); c.fill();
    c.textAlign = 'center'; c.textBaseline = 'middle'; const x = DESIGN_W / 2 - 270;
    c.fillStyle = CSS.paper; c.font = `56px ${FONT.mono}`; c.fillText('HamieTon.dev', x, 254);
    c.fillStyle = CSS.mist; c.font = `700 18px ${FONT.body}`; c.fillText('P R E S E N T S', x, 334);
    return cv;
  }

  private wait(ms: number): Promise<void> {
    return new Promise(res => this.time.delayedCall(ms, () => res()));
  }

  private async hold(ms: number): Promise<void> {
    this.skip = false; this.skippable = true;
    const start = this.time.now;
    while (this.time.now - start < ms && !this.skip) await this.wait(16);
    this.skippable = false; this.skip = false;
  }

  private fade(target: object, to: number, ms: number): Promise<void> {
    return new Promise(res => this.tweens.add({ targets: target, alpha: to, duration: ms, onComplete: () => res() }));
  }

  private async run(card: Phaser.GameObjects.Image, tex: Phaser.Textures.CanvasTexture, src: HTMLCanvasElement): Promise<void> {
    await this.wait(200);
    await this.hold(T.studioHold);
    while (!this.titleReady) await this.wait(50);   // never reveal a half-loaded title

    // The title enters the scene list *underneath* before the reveal begins.
    this.scene.launch('Title', { opening: true });
    this.scene.bringToTop();
    await this.wait(50);
    this.input.removeAllListeners();
    if (loadSettings().reduceMotion) await this.fade(card, 0, 250); else await this.melt(tex, src);
    card.destroy();
    this.textures.remove(MELT_KEY);
    this.scene.stop();
  }

  /** Liquid-edge reveal: the card recedes downward behind a wavy cream glaze. */
  private melt(tex: Phaser.Textures.CanvasTexture, src: HTMLCanvasElement): Promise<void> {
    const { width: w, height: h } = this.scale;
    const ctx = tex.getContext();
    const wave = (u: number) => Math.sin(u * 27 + 0.9) * 0.035 + Math.sin(u * 11 - 0.8) * 0.058 + Math.sin(u * 51 + 1.7) * 0.011;
    const edgeAt = (x: number, p: number) => (Phaser.Math.Linear(-0.17, 1.18, p) + wave(x / w)) * h;
    return new Promise(res => {
      const state = { p: 0 };
      this.tweens.add({
        targets: state, p: 1, duration: T.melt, ease: 'Sine.InOut',
        onUpdate: () => {
          ctx.clearRect(0, 0, w, h);
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(0, h);
          for (let x = 0; x <= w; x += 6) ctx.lineTo(x, edgeAt(x, state.p));
          ctx.lineTo(w, edgeAt(w, state.p));
          ctx.lineTo(w, h);
          ctx.closePath();
          ctx.clip();
          ctx.drawImage(src, 0, 0);
          // cream glaze hugging the edge, clipped to the remaining splash
          ctx.beginPath();
          for (let x = 0; x <= w; x += 6) ctx.lineTo(x, edgeAt(x, state.p) + 6);
          ctx.strokeStyle = 'rgba(255,242,201,0.55)'; ctx.lineWidth = 22; ctx.stroke();
          ctx.strokeStyle = 'rgba(255,247,222,0.9)'; ctx.lineWidth = 7; ctx.stroke();
          ctx.restore();
          tex.refresh();
        },
        onComplete: () => res(),
      });
    });
  }
}
