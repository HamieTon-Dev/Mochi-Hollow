import Phaser from 'phaser';
import { music } from '../core/music.ts';
import { TITLE_PIXEL_PETS } from '../core/assets';
import { PIXEL_EGGS, PixelMochi, preparePixelArt } from '../core/pixelMochi';
import { Settings, loadSettings, saveSettings } from '../core/settings';
import { C, CSS, DESIGN_H, DESIGN_W, FONT, coverImage, makeButton, safeOrigin } from '../ui/theme';
import { fitText, markFrame } from '../ui/fit';
import { ensureWordmarkTexture } from '../ui/wordmark';

const VERSION = 'v0.1.0';
type Petal = { img: Phaser.GameObjects.Image; vx: number; vy: number; spin: number; phase: number };

export class TitleScene extends Phaser.Scene {
  private settings!: Settings;
  private bg!: Phaser.GameObjects.Image;
  private root!: Phaser.GameObjects.Container;
  private petals: Petal[] = [];
  private modal?: Phaser.GameObjects.Container;
  private starting = false;

  constructor() { super('Title'); }

  create(): void {
    this.starting = false;
    this.modal = undefined;
    this.settings = loadSettings();
    this.sound.mute = !this.settings.sound;
    music.place(null);
    this.petals = [];
    preparePixelArt(this, TITLE_PIXEL_PETS);

    this.bg = this.add.image(0, 0, 'mh_bg_sprout_meadow');
    coverImage(this.bg, this);
    this.root = this.add.container(0, 0);
    this.layout();

    const motion = !this.settings.reduceMotion;

    // Soft cream wash behind the logo so it reads on the busy meadow.
    const wash = this.textures.exists('mh_title_wash') ? 'mh_title_wash' : this.makeWash();
    this.root.add(this.add.image(DESIGN_W / 2, -40, wash).setOrigin(0.5, 0).setDisplaySize(DESIGN_W + 400, 520));

    const logo = this.add.image(DESIGN_W / 2, 210, ensureWordmarkTexture(this));
    const tagline = this.add.text(DESIGN_W / 2, 372, 'hatch  ·  raise  ·  cozy up', {
      fontFamily: FONT.body, fontSize: '28px', color: CSS.plum, fontStyle: 'bold',
      stroke: CSS.cream, strokeThickness: 8,
    }).setOrigin(0.5);
    this.root.add([logo, tagline]);
    if (motion) this.tweens.add({ targets: logo, y: 200, duration: 2400, yoyo: true, repeat: -1, ease: 'Sine.InOut' });

    // --- Nest of eggs and the three pilot Mochi ------------------------------------
    const shadow = (x: number, y: number, w: number) =>
      this.root.add(this.add.ellipse(x, y, w, w * 0.3, C.plumDeep, 0.22));
    shadow(360, 872, 230);
    const basket = this.add.image(360, 880, 'mh_b2_prop_three_egg_basket_empty').setOrigin(0.5, 0.90625).setScale(1.05);
    const eggs = [[PIXEL_EGGS.sprout.key, 294, -8], [PIXEL_EGGS.tide.key, 360, 0], [PIXEL_EGGS.honey.key, 426, 8]] as const;
    const eggImgs = eggs.map(([k, x, a]) => this.add.image(x, 814, k).setOrigin(0.5, 114 / 128).setScale(0.6).setAngle(a));
    this.root.add([basket, ...eggImgs]);
    if (motion) {
      this.time.addEvent({ delay: 2600, loop: true, callback: () => {
        const egg = Phaser.Utils.Array.GetRandom(eggImgs);
        const base = egg.angle;
        this.tweens.add({ targets: egg, angle: { from: base - 7, to: base + 7 }, duration: 90, yoyo: true, repeat: 3,
          onComplete: () => egg.setAngle(base) });
      } });
    }

    // Pixel Mochi heroes on the painted meadow.
    const heroes: [string, number, number, number][] = [
      ['bubblefin', 150, 770, 1.35], ['sproutbun', 360, 660, 1.6], ['honeybop', 570, 770, 1.35],
    ];
    heroes.forEach(([id, x, y, sc], i) => {
      const pet = new PixelMochi(this, x, y, id, sc, motion);
      this.root.add(pet);
      pet.setInteractive({ useHandCursor: true });
      pet.on('pointerup', () => this.cheer(pet));
      if (motion) this.time.addEvent({ delay: 3800 + i * 1300, loop: true, callback: () => pet.cheer() });
    });

    // --- Menu ------------------------------------------------------------------
    const play = makeButton(this, 360, 1010, 400, 100, 'Play', () => this.startGame());
    const settingsBtn = makeButton(this, 245, 1128, 215, 72, 'Settings', () => this.openSettings(), false);
    const credits = makeButton(this, 475, 1128, 215, 72, 'Credits', () => this.openCredits(), false);
    const footer = this.add.text(360, 1222, `${VERSION}  ·  © 2026 HamieTon.dev`, {
      fontFamily: FONT.body, fontSize: '20px', color: CSS.cream, fontStyle: 'bold', stroke: CSS.plum, strokeThickness: 5,
    }).setOrigin(0.5);
    this.root.add([play, settingsBtn, credits, footer]);
    if (motion) this.tweens.add({ targets: play, scale: 1.04, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.InOut' });

    if (motion) for (let i = 0; i < 14; i++) this.spawnPetal(true);

    this.scale.on(Phaser.Scale.Events.RESIZE, this.onResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, this.onResize, this));
  }

  private onResize(): void { coverImage(this.bg, this); this.layout(); }
  private layout(): void { const o = safeOrigin(this); this.root.setPosition(o.x, o.y); }

  private makeWash(): string {
    const t = this.textures.createCanvas('mh_title_wash', 256, 256)!;
    const ctx = t.getContext();
    // Fade on all sides, including the top on extra-tall phones.
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,245,223,0.58)');
    g.addColorStop(0.50, 'rgba(255,245,223,0.39)');
    g.addColorStop(0.79, 'rgba(255,245,223,0.12)');
    g.addColorStop(1, 'rgba(255,245,223,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256); t.refresh();
    return 'mh_title_wash';
  }

  private tap(): void { if (this.cache.audio.exists('mh_sfx_ui_tap')) this.sound.play('mh_sfx_ui_tap', { volume: 0.6 }); }

  private cheer(pet: PixelMochi): void {
    if (this.modal) return;
    if (this.cache.audio.exists('mh_sfx_pet_affection')) this.sound.play('mh_sfx_pet_affection', { volume: 0.7 });
    pet.cheer();
    const heart = this.add.image(pet.x, pet.y - 150, 'mh_fx_heart', 0).setScale(0.9);
    this.root.add(heart);
    this.tweens.add({ targets: heart, y: heart.y - 70, alpha: 0, duration: 900, ease: 'Sine.Out', onComplete: () => heart.destroy() });
  }

  private spawnPetal(initial = false): void {
    const { width: w, height: h } = this.scale;
    const img = this.add.image(Phaser.Math.Between(-20, w), initial ? Phaser.Math.Between(-h * 0.2, h) : -30,
      'mh_fx_petal', Phaser.Math.Between(0, 7)).setScale(Phaser.Math.FloatBetween(0.35, 0.6)).setAlpha(0.9).setDepth(50);
    this.petals.push({ img, vx: Phaser.Math.FloatBetween(10, 28), vy: Phaser.Math.FloatBetween(38, 70),
      spin: Phaser.Math.FloatBetween(-60, 60), phase: Math.random() * 6 });
  }

  update(_t: number, dt: number): void {
    const s = dt / 1000; const h = this.scale.height;
    for (const p of this.petals) {
      p.phase += s * 1.6;
      p.img.x += (p.vx + Math.sin(p.phase) * 30) * s;
      p.img.y += p.vy * s;
      p.img.angle += p.spin * s;
      if (p.img.y > h + 40) { p.img.y = -30; p.img.x = Phaser.Math.Between(-20, this.scale.width); }
    }
  }

  private startGame(): void {
    if (this.modal || this.starting) return;
    this.starting = true;
    this.tap();
    this.cameras.main.fadeOut(350, 0xff, 0xf5, 0xdf);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('World'));
  }

  // --- Modal panels ----------------------------------------------------------------
  private openPanel(title: string, height: number): Phaser.GameObjects.Container {
    this.tap();
    this.modal?.destroy();
    const { width: w, height: h } = this.scale;
    const o = safeOrigin(this);
    const m = this.add.container(0, 0).setDepth(100);
    const dim = this.add.rectangle(0, 0, w, h, C.plumDeep, 0.55).setOrigin(0).setInteractive();
    const panel = this.add.container(o.x + DESIGN_W / 2, o.y + DESIGN_H / 2);
    const g = this.add.graphics();
    g.fillStyle(C.plum, 0.35).fillRoundedRect(-290, -height / 2 + 10, 580, height, 40);
    g.fillStyle(C.cream, 1).fillRoundedRect(-290, -height / 2, 580, height, 40);
    g.lineStyle(5, C.plum, 1).strokeRoundedRect(-290, -height / 2, 580, height, 40);
    markFrame(g, -290, -height / 2, 580, height, 8);
    const head = this.add.text(0, -height / 2 + 58, title, {
      fontFamily: FONT.display, fontSize: '50px', color: CSS.hollow, fontStyle: 'bold', stroke: CSS.cream, strokeThickness: 6,
    }).setOrigin(0.5);
    fitText(head, { w: 500, h: 70 });
    const close = makeButton(this, 0, height / 2 - 70, 240, 76, 'Close', () => this.closePanel(), true, 30);
    panel.add([g, head, close]);
    m.add([dim, panel]);
    panel.setScale(0.85).setAlpha(0);
    this.tweens.add({ targets: panel, scale: 1, alpha: 1, duration: 220, ease: 'Back.Out' });
    this.modal = m;
    return panel;
  }

  /** Android Back closes an open panel first. */
  handleBack(): boolean { if (!this.modal) return false; this.closePanel(); return true; }

  private closePanel(): void {
    if (this.cache.audio.exists('mh_sfx_ui_close')) this.sound.play('mh_sfx_ui_close', { volume: 0.6 });
    const m = this.modal; this.modal = undefined;
    if (m) this.tweens.add({ targets: m, alpha: 0, duration: 150, onComplete: () => m.destroy() });
  }

  private openSettings(): void {
    const panel = this.openPanel('Settings', 575);
    const row = (y: number, label: () => string, toggle: () => void) => {
      const b = makeButton(this, 0, y, 440, 84, label(), () => {
        toggle(); saveSettings(this.settings); music.apply();
        b.setLabel(label());
      }, false, 30);
      panel.add(b);
    };
    row(-130, () => `Sound: ${this.settings.sound ? 'On' : 'Off'}`, () => {
      this.settings.sound = !this.settings.sound; this.sound.mute = !this.settings.sound;
    });
    row(-25, () => `Music: ${this.settings.music ? 'On' : 'Off'}`, () => { this.settings.music = !this.settings.music; });
    row(80, () => `Reduce motion: ${this.settings.reduceMotion ? 'On' : 'Off'}`, () => {
      this.settings.reduceMotion = !this.settings.reduceMotion;
    });
  }

  private openCredits(): void {
    const panel = this.openPanel('Credits', 700);
    const body = [
      'A HamieTon.dev game',
      '',
      'Pixel Mochi: PixelLab  ·  Painted world: illustrated pack',
      'Fonts: Fraunces, Nunito, DM Mono (SIL OFL 1.1)',
      'Extra UI, foliage, particles, sounds:',
      'Kenney (CC0)  ·  thank you!',
      '',
      'Built with Phaser 4',
    ].join('\n');
    // between the title (top ~100 px) and the Close button (bottom ~110 px)
    panel.add(fitText(this.add.text(0, -20, body, {
      fontFamily: FONT.body, fontSize: '26px', color: CSS.plum, fontStyle: 'bold', align: 'center', lineSpacing: 10,
    }).setOrigin(0.5), { w: 520, h: 700 - 100 - 110 - 40, wrap: true }));
  }
}
