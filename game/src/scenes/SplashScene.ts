import Phaser from 'phaser';
import { loadSettings } from '../core/settings';
import { queueMeadow } from '../ui/meadow.ts';
import { music } from '../core/music.ts';
import { game as mochi } from '../game/service.ts';
import { TITLE_KEYS, queueKeys } from '../core/assets';
import { CSS, FONT, SPLASH_BLUE } from '../ui/theme';

// Maker's card ("A game made by: Melissa Hamilton" on pastel blue) -> the painted meadow is started underneath -> the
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

  /** The maker's card as one picture, so it can melt: pastel sky blue, "A game made by:" and the name in the logo's style. */
  private drawStudio(w: number, h: number): HTMLCanvasElement {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const c = cv.getContext('2d')!, sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, SPLASH_BLUE.top); sky.addColorStop(1, SPLASH_BLUE.bottom); c.fillStyle = sky; c.fillRect(0, 0, w, h);
    // soft light, a few pastel bubbles and sparkles, spread over any screen shape
    const glow = c.createRadialGradient(w / 2, h * 0.45, 0, w / 2, h * 0.45, Math.max(w, h) * 0.6);
    glow.addColorStop(0, 'rgba(255,255,255,0.55)'); glow.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = glow; c.fillRect(0, 0, w, h);
    const r0 = Math.min(w, h) / 720, bubbles: [number, number, number][] = [[0.13, 0.2, 70], [0.86, 0.26, 46], [0.2, 0.76, 54], [0.82, 0.82, 84], [0.06, 0.5, 28], [0.94, 0.6, 34]];
    for (const [x, y, r] of bubbles) { c.beginPath(); c.arc(w * x, h * y, r * r0, 0, Math.PI * 2); c.fillStyle = 'rgba(255,255,255,0.32)'; c.fill(); }
    // the words: centred, a little larger where the screen has room
    const k = Math.min(1.45, w / 620, h / 900);
    c.translate(w / 2, h / 2); c.scale(k, k);
    const spark = (x: number, y: number, r: number) => { c.save(); c.translate(x, y); c.fillStyle = '#ffffff'; c.beginPath();
      for (let n = 0; n < 8; n++) { const a = n * Math.PI / 4, d = n % 2 ? r * 0.28 : r; c.lineTo(Math.cos(a) * d, Math.sin(a) * d); } c.closePath(); c.fill(); c.restore(); };
    spark(-220, -200, 16); spark(230, -150, 11); spark(-180, 230, 10); spark(210, 200, 18);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.font = `700 34px ${FONT.body}`; c.fillStyle = CSS.shadow; c.fillText('A game made by:', 0, -160);
    // the name like the Mochi Hollow logo: warm letters, a cream outline and a soft drop shadow
    for (const [line, y] of [['Melissa', -38], ['Hamilton', 82]] as const) {
      c.font = `700 104px ${FONT.display}`;
      c.lineWidth = 22; c.strokeStyle = 'rgba(83,68,86,0.35)'; c.strokeText(line, 0, y + 8);
      c.lineWidth = 16; c.strokeStyle = CSS.cream; c.strokeText(line, 0, y);
      c.fillStyle = CSS.hollow; c.fillText(line, 0, y);
    }
    c.beginPath(); c.moveTo(-90, 172); c.lineTo(90, 172); c.lineWidth = 5; c.lineCap = 'round'; c.strokeStyle = 'rgba(255,255,255,0.85)'; c.stroke();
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
