import Phaser from 'phaser';
import { loadSettings } from '../core/settings';
import { music } from '../core/music.ts';
import { game as mochi } from '../game/service.ts';
import { TITLE_KEYS, TITLE_PIXEL_PETS, queueKeys } from '../core/assets';
import { queuePixelEggs, queuePixelPets } from '../core/pixelMochi';
import { C, CSS, DESIGN_W, FONT, safeOrigin } from '../ui/theme';
import { drawWordmark } from '../ui/wordmark';

// HamieTon.dev studio card -> Mochi Hollow(TM) illustrated splash -> the real
// Title scene is started underneath, then the splash melts away in liquid
// scallops (crossfade when reduced motion is on). Tap/Space/Enter/Esc skips a
// hold. Ported from the Godot startup module's timing and look.
const T = { studioLead: 220, studioHold: 1200, studioFade: 250, gameFade: 340, gameHold: 2000, melt: 1150 };
const MELT_KEY = 'mh_splash_melt';

export class SplashScene extends Phaser.Scene {
  private skip = false;
  private skippable = false;
  private titleReady = false;
  private sparkles?: Phaser.GameObjects.Graphics;
  private sparkleTime = 0;

  constructor() { super('Splash'); }

  create(): void {
    const { width: w, height: h } = this.scale;
    const o = safeOrigin(this);
    this.skip = false; this.titleReady = false;
    music.start(() => mochi.state.clock.simNow);

    // Start streaming title assets immediately; the studio card covers it.
    queueKeys(this, TITLE_KEYS);
    queuePixelPets(this, TITLE_PIXEL_PETS);
    queuePixelEggs(this);
    this.load.once(Phaser.Loader.Events.COMPLETE, () => { this.titleReady = true; });
    this.load.start();

    const advance = () => { if (this.skippable) this.skip = true; };
    this.input.on('pointerdown', advance);
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') advance();
    });

    // --- Studio card ---------------------------------------------------------
    const studio = this.add.container(0, 0);
    studio.add(this.add.rectangle(0, 0, w, h, C.night).setOrigin(0));
    const mark = this.add.graphics({ x: o.x + 270, y: o.y + 414 });
    mark.fillStyle(0x192932, 1).fillRoundedRect(0, 0, 180, 180, 44);
    mark.lineStyle(3, 0x35574f, 1).strokeRoundedRect(0, 0, 180, 180, 44);
    mark.lineStyle(11, C.mint, 1).beginPath();
    mark.moveTo(47, 61); mark.lineTo(83, 90); mark.lineTo(47, 119); mark.strokePath();
    mark.lineStyle(11, C.gold, 1).lineBetween(101, 119, 139, 119);
    mark.fillStyle(C.gold, 1).fillCircle(139, 45, 5);
    const word = this.add.text(o.x + DESIGN_W / 2, o.y + 668, 'HamieTon.dev', {
      fontFamily: FONT.mono, fontSize: '56px', color: CSS.paper,
    }).setOrigin(0.5);
    const presents = this.add.text(o.x + DESIGN_W / 2, o.y + 748, 'P R E S E N T S', {
      fontFamily: FONT.body, fontSize: '18px', color: CSS.mist, fontStyle: 'bold',
    }).setOrigin(0.5);
    const cursor = this.add.rectangle(o.x + 337, o.y + 795, 46, 4, 0x83d9b5).setOrigin(0);
    studio.add([mark, word, presents, cursor]);
    this.tweens.add({ targets: cursor, alpha: { from: 1, to: 0.3 }, duration: 600, yoyo: true, repeat: -1 });
    studio.setAlpha(0);
    this.tweens.add({ targets: studio, alpha: 1, duration: 200 });

    void this.run(studio);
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

  /** Pre-composite the illustration + wordmark into one canvas (used by the melt). */
  private buildSplashCanvas(): HTMLCanvasElement {
    const { width: w, height: h } = this.scale;
    const o = safeOrigin(this);
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d')!;
    const art = this.textures.get('mh_intro_art').getSourceImage() as HTMLImageElement;
    const s = Math.max(w / art.width, h / art.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(art, (w - art.width * s) / 2, (h - art.height * s) / 2, art.width * s, art.height * s);
    drawWordmark(ctx, o.x, o.y + 148);
    return cv;
  }

  private async run(studio: Phaser.GameObjects.Container): Promise<void> {
    const settings = loadSettings();
    const { width: w, height: h } = this.scale;
    const o = safeOrigin(this);

    await this.wait(T.studioLead);
    await this.hold(T.studioHold);
    await this.fade(studio, 0, T.studioFade);
    studio.destroy();

    // --- Game splash -----------------------------------------------------------
    const src = this.buildSplashCanvas();
    if (this.textures.exists(MELT_KEY)) this.textures.remove(MELT_KEY);
    const tex = this.textures.createCanvas(MELT_KEY, w, h)!;
    tex.getContext().drawImage(src, 0, 0); tex.refresh();
    const splash = this.add.image(0, 0, MELT_KEY).setOrigin(0).setAlpha(0);
    this.sparkles = this.add.graphics({ x: o.x, y: o.y });
    this.sparkles.setAlpha(0);
    await Promise.all([this.fade(splash, 1, T.gameFade), this.fade(this.sparkles, 1, T.gameFade)]);
    await this.hold(T.gameHold);
    while (!this.titleReady) await this.wait(50);   // never reveal a half-loaded title

    // Real title enters the scene list *underneath* before the reveal begins.
    this.scene.launch('Title');
    this.scene.bringToTop();
    await this.wait(50);
    this.input.removeAllListeners();

    this.tweens.add({ targets: this.sparkles, alpha: 0, duration: 300 });
    if (settings.reduceMotion) {
      await this.fade(splash, 0, 250);
    } else {
      await this.melt(tex, src);
    }
    this.textures.remove(MELT_KEY);
    this.scene.stop();
  }

  /** Liquid-edge reveal: the splash recedes downward behind a wavy cream glaze. */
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

  update(_t: number, dt: number): void {
    if (!this.sparkles || !this.sparkles.active) return;
    this.sparkleTime += dt / 1000;
    const g = this.sparkles; const e = this.sparkleTime;
    g.clear();
    const pts = [[90, 474], [630, 491], [156, 716], [576, 682], [350, 839], [666, 975], [62, 939]];
    pts.forEach(([x, y], i) => {
      const a = 0.2 + 0.48 * Math.pow(Math.max(0, Math.sin(e * 2.6 + i * 1.7)), 2);
      const py = y - 4 * Math.sin(e * 1.3 + i);
      const s = 5 + a * 5;
      g.lineStyle(2.5, 0xfffac7, a);
      g.lineBetween(x - s, py, x + s, py);
      g.lineBetween(x, py - s, x, py + s);
    });
  }
}

