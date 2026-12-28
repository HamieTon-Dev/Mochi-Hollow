import { language, tr } from '../core/i18n.ts';
import { closePick, pickOpen } from '../ui/pickList.ts';
import { pickLanguage } from '../ui/language.ts';
import Phaser from 'phaser';
import { sfx, tapSfx } from '../core/sfx.ts';
import { sizeSliders, soundSliders } from '../ui/slider.ts';
import { music } from '../core/music.ts';
import { Settings, loadSettings, saveSettings } from '../core/settings';
import { Meadow, queueMeadow } from '../ui/meadow.ts';
import { freshInstall, view } from '../core/settings.ts';
import { canTurn, nextTurn, turnLabel } from '../core/turn.ts';
import { C, CSS, DESIGN_H, DESIGN_W, FONT, makeButton, safeOrigin } from '../ui/theme';
import { fitText, markFrame } from '../ui/fit';
import { ensureWordmarkTexture } from '../ui/wordmark';
import { VERSION_LABEL } from '../core/version';

const VERSION = VERSION_LABEL;
type Petal = { img: Phaser.GameObjects.Image; vx: number; vy: number; spin: number; phase: number };

export class TitleScene extends Phaser.Scene {
  private settings!: Settings;
  private meadow!: Meadow;
  private root!: Phaser.GameObjects.Container;
  private logo!: Phaser.GameObjects.Container;
  private menu!: Phaser.GameObjects.Container;
  private opening = false;
  private motion = true;
  private petals: Petal[] = [];
  private modal?: Phaser.GameObjects.Container;
  private starting = false;

  constructor() { super('Title'); }

  /** `opening`: the first showing after the studio card plays the little story; coming back from the game does not. */
  preload(): void { queueMeadow(this); }   // the painting leaves the memory during play (core/tidy.ts)
  create(data?: { opening?: boolean }): void {
    for (const k of ['keydown-ENTER', 'keydown-SPACE']) this.input.keyboard?.on(k, this.playKey);
    this.starting = false; this.skippedAt = -1;
    this.modal = undefined;
    this.settings = loadSettings();
    music.place(null);
    this.petals = [];
    this.motion = !this.settings.reduceMotion;
    this.opening = !!data?.opening && this.motion;
    this.sys.settings.data = {};   // Phaser keeps old data: without this the opening would replay after "Back to title"

    this.meadow = new Meadow(this, this.motion, (x, y) => this.cuddle(x, y));
    this.root = this.add.container(0, 0);

    // soft light behind the name
    const wash = this.textures.exists('mh_title_wash') ? 'mh_title_wash' : this.makeWash();
    this.logo = this.add.container(DESIGN_W / 2, 0);
    const name = this.add.image(0, 0, ensureWordmarkTexture(this));
    const tagline = this.add.text(0, 196, tr('hatch  ·  raise  ·  cozy up'), {
      fontFamily: FONT.body, fontSize: '29px', color: CSS.plum, fontStyle: 'bold', stroke: CSS.cream, strokeThickness: 8,
    }).setOrigin(0.5);
    this.logo.add([this.add.image(0, 10, wash).setDisplaySize(900, 560), name, tagline]);
    if (this.motion) this.tweens.add({ targets: name, y: -8, duration: 2400, yoyo: true, repeat: -1, ease: 'Sine.InOut' });

    this.menu = this.add.container(DESIGN_W / 2, 0);
    const play = makeButton(this, 0, 1104, 420, 104, tr('Play'), () => this.startGame(), true, 44);
    const settingsBtn = makeButton(this, -112, 1202, 208, 68, tr('Settings'), () => this.openSettings(), false);
    const credits = makeButton(this, 112, 1202, 208, 68, tr('Credits'), () => this.openCredits(), false);
    const footer = this.add.text(0, 1261, `${VERSION}  ·  © 2026 Melissa Hamilton`, {
      fontFamily: FONT.body, fontSize: '25px', color: CSS.cream, fontStyle: 'bold', stroke: CSS.plum, strokeThickness: 6,
    }).setOrigin(0.5);
    this.menu.add([play, settingsBtn, credits, footer]);
    this.root.add([this.logo, this.menu]);
    this.layout();
    if (this.motion) this.tweens.add({ targets: play, scale: 1.035, duration: 950, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    if (this.motion) for (let i = 0; i < 14; i++) this.spawnPetal(true);

    if (this.opening) void this.playOpening(); else { this.meadow.settle(); this.meadow.live(); }
    // a new install asks for the language once, with the language of the device marked (docs/TRANSLATION.md)
    if (freshInstall()) this.time.delayedCall(350, () => { if (freshInstall() && !pickOpen()) pickLanguage(this, () => this.tap(), undefined, true); });
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this));
  }

  /** On tall phones the name and the buttons use some of the extra room. */
  private spread(): { up: number; down: number } { const e = Math.max(0, safeOrigin(this).y); return { up: Math.min(e * 0.3, 70), down: Math.min(e * 0.4, 80) }; }
  /** Resting places. On a short, wide screen the name stands left, the friends in the middle and the buttons right. */
  private spots(): { logo: { x: number; y: number; k: number }; menu: { x: number; y: number } } {
    const { width: w, height: h } = this.scale, o = safeOrigin(this), s = this.spread();
    if (h >= DESIGN_H) return { logo: { x: DESIGN_W / 2, y: 226 - s.up, k: 1 }, menu: { x: DESIGN_W / 2, y: s.down } };
    return { logo: { x: Math.max(250, w * 0.19) - o.x, y: h * 0.36 - o.y, k: Math.min(0.8, w * 0.34 / 620) }, menu: { x: w - Math.max(245, w * 0.17) - o.x, y: h - DESIGN_H - o.y } };
  }
  private layout(): void {
    const o = safeOrigin(this), at = this.spots();
    this.meadow.layout(); this.root.setPosition(o.x, o.y);
    this.logo.x = at.logo.x; this.menu.x = at.menu.x; this.logo.setScale(at.logo.k);
    if (!this.opening) { this.logo.y = at.logo.y; this.menu.y = at.menu.y; }
    const [dim, panel] = (this.modal?.list ?? []) as [Phaser.GameObjects.Rectangle?, Phaser.GameObjects.Container?];
    if (dim && panel) { const { width: w, height: h } = this.scale; this.tweens.killTweensOf(panel); dim.setSize(w, h); dim.input?.hitArea.setTo(0, 0, w, h); panel.setPosition(w / 2, h / 2).setScale(this.panelScale()).setAlpha(1); }
  }
  private panelHeight = 700;
  private panelScale(): number { return Math.min(view.ui, (this.scale.width - 40) / 580, (this.scale.height - 24) / this.panelHeight); }

  /** Name drops in, eggs shake, friends leap out, buttons rise. A tap anywhere skips to the menu. */
  private async playOpening(): Promise<void> {
    const at = this.spots(), end = { logo: at.logo.y, menu: at.menu.y };
    this.meadow.hideCast(); this.logo.y = -420; this.menu.y = 420;
    const shield = this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0, 0).setOrigin(0).setDepth(90).setInteractive();
    const finish = () => {
      if (!this.opening) return;
      this.opening = false; this.skippedAt = this.time.now; shield.destroy(); this.tweens.killTweensOf([this.logo, this.menu]);
      this.meadow.settle(); this.layout(); this.meadow.live();
    };
    this.skipOpening = finish; shield.on('pointerdown', finish); this.input.keyboard?.once('keydown', finish);
    // a skipped opening leaves this promise waiting forever, which ends the story cleanly
    const wait = (ms: number) => new Promise<void>(res => this.time.delayedCall(ms, () => { if (this.opening) res(); }));
    await wait(800);
    this.tweens.add({ targets: this.logo, y: end.logo, duration: 760, ease: 'Bounce.Out' });
    await wait(1000);
    await this.meadow.popOut(wait, (x, y) => this.burst(x, y));
    this.tweens.add({ targets: this.menu, y: end.menu, duration: 460, ease: 'Back.Out', easeParams: [1.1] });
    await wait(520); finish();
  }
  private skipOpening?: () => void;

  private burst(x: number, y: number): void {
    sfx(this, 'mh_sfx_pet_affection', 0.4);
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI * (0.1 + 0.8 * i / 6), p = this.add.image(x, y, 'mh_fx_petal', i % 8).setScale(0.5);
      this.meadow.stage.add(p);
      this.tweens.add({ targets: p, x: x + Math.cos(a) * 170, y: y + Math.sin(a) * 150, angle: 180, alpha: 0, duration: 700, ease: 'Quad.Out', onComplete: () => p.destroy() });
    }
  }

  private makeWash(): string {
    const t = this.textures.createCanvas('mh_title_wash', 256, 256)!;
    const ctx = t.getContext();
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,250,232,0.62)'); g.addColorStop(0.5, 'rgba(255,250,232,0.36)'); g.addColorStop(1, 'rgba(255,250,232,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256); t.refresh();
    return 'mh_title_wash';
  }

  private tap(): void { tapSfx(this, 0.9); }

  private cuddle(x: number, y: number): void {
    if (this.modal) return;
    sfx(this, 'mh_sfx_pet_affection', 0.7);
    const heart = this.add.image(x, y - 10, 'mh_fx_heart', 0).setScale(0.9);
    this.meadow.stage.add(heart);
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
    this.meadow?.update(dt);
    for (const p of this.petals) {
      p.phase += s * 1.6;
      p.img.x += (p.vx + Math.sin(p.phase) * 30) * s;
      p.img.y += p.vy * s;
      p.img.angle += p.spin * s;
      if (p.img.y > h + 40) { p.img.y = -30; p.img.x = Phaser.Math.Between(-20, this.scale.width); }
    }
  }

  /** Enter or Space on a PC presses Play. */
  private playKey = (e: KeyboardEvent): void => { if (!e.repeat && !this.opening && this.time.now > this.skippedAt) this.startGame(); };   // the press that skips the opening does not also press Play
  private skippedAt = -1;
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
    const m = this.add.container(0, 0).setDepth(100);
    const dim = this.add.rectangle(0, 0, w, h, C.plumDeep, 0.55).setOrigin(0).setInteractive();
    const panel = this.add.container(w / 2, h / 2); this.panelHeight = height;
    const g = this.add.graphics();
    g.fillStyle(C.plum, 0.35).fillRoundedRect(-290, -height / 2 + 10, 580, height, 40);
    g.fillStyle(C.cream, 1).fillRoundedRect(-290, -height / 2, 580, height, 40);
    g.lineStyle(5, C.plum, 1).strokeRoundedRect(-290, -height / 2, 580, height, 40);
    markFrame(g, -290, -height / 2, 580, height, 8);
    const head = this.add.text(0, -height / 2 + 58, title, {
      fontFamily: FONT.display, fontSize: '50px', color: CSS.hollow, fontStyle: 'bold', stroke: CSS.cream, strokeThickness: 6,
    }).setOrigin(0.5);
    fitText(head, { w: 500, h: 70 });
    const close = makeButton(this, 0, height / 2 - 70, 240, 76, tr('Close'), () => this.closePanel(), true, 30);
    panel.add([g, head, close]);
    m.add([dim, panel]);
    const z = this.panelScale(); panel.setScale(0.85 * z).setAlpha(0);
    this.tweens.add({ targets: panel, scale: z, alpha: 1, duration: 220, ease: 'Back.Out' });
    this.modal = m;
    return panel;
  }

  /** Android Back closes an open panel first. */
  handleBack(): boolean {
    if (closePick()) return true;
    if (this.opening) { this.skipOpening?.(); return true; }
    if (!this.modal) return false; this.closePanel(); return true;
  }

  private closePanel(): void {
    sfx(this, 'mh_sfx_ui_close', 0.6);
    const m = this.modal; this.modal = undefined;
    if (m) this.tweens.add({ targets: m, alpha: 0, duration: 150, onComplete: () => {
      m.destroy(); if (this.settings.reduceMotion === this.motion) this.scene.restart({});   // the scene starts or stops moving
    } });
  }

  private openSettings(): void {
    const panel = this.openPanel(tr('Settings'), canTurn() ? 970 : 880), label = () => this.settings.reduceMotion ? tr('Less motion: on') : tr('Less motion: off');
    const top = canTurn() ? -330 : -285;
    panel.add(makeButton(this, 0, top + (canTurn() ? 628 : 535), 440, 76, tr`Language: ${language().own}`, () => pickLanguage(this, () => this.tap()), false, 28));   // drawn on top of this window
    panel.add(soundSliders(this, 0, top, 480));
    panel.add(sizeSliders(this, 0, top + 252, 480, () => { this.modal?.destroy(); this.modal = undefined; this.openSettings(); }));
    if (canTurn()) { const turn = makeButton(this, 0, top + 535, 440, 76, turnLabel(), () => { nextTurn(); turn.setLabel(turnLabel()); }, false, 28); panel.add(turn); }
    const b = makeButton(this, 0, top + 442, 440, 84, label(), () => {
      const s = loadSettings(); s.reduceMotion = this.settings.reduceMotion = !s.reduceMotion; saveSettings(s);
      b.setLabel(label());
    }, false, 30);
    panel.add(b);
  }

  private openCredits(): void {
    const panel = this.openPanel(tr('Credits'), 700);
    const body = [
      'A game made by Melissa Hamilton',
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
