// Over Paradise Island: the card with the story, Island Hearts, talking with the islanders, mending and fishing.
import Phaser from 'phaser';
import { loadSettings } from '../core/settings.ts';
import { sfx } from '../core/sfx.ts';
import { ASKS, FRIEND_GIFT, HELLOS, ISLE, isleKey } from '../data/isle.ts';
import { isNight, hourAt } from '../game/daytime.ts';
import { againNow, againOpen, againReady, againStep, againSteps, finishAgain, startAgain, askReady, askToday, askWaiting, castLine, finishAsk, fishKinds, friendHearts, isleLines, landFish, loseFish, luckyFloat, stepOf, takeAsk, talked, type IsleGift } from '../game/isle.ts';
import { eggGoals, layEgg } from '../game/lands.ts';
import { landDef, landKey } from '../data/lands.ts';
import { game } from '../game/service.ts';
import { fitText, setFitted } from '../ui/fit.ts';
import { fishing, FISHING_H, FISHING_W } from '../ui/fishing.ts';
import { withCoin } from '../ui/format.ts';
import { heartKey, iconKey } from '../ui/kitchenArt.ts';
import { C, CSS, FONT, makeButton } from '../ui/theme.ts';
import type { IsleScene } from './IsleScene.ts';
import { WalkHud } from './WalkHud.ts';

const TITLE = 'Paradise Island', TW = 660, TH = 540;
export class IsleHud extends WalkHud {
  private hearts!: Phaser.GameObjects.Container; private heartText!: Phaser.GameObjects.Text; private count = -1; private hello = 0;
  constructor() { super('IsleHud'); }
  private get isle(): IsleScene { return this.scene.get('Isle') as IsleScene; }

  create(): void {
    this.count = -1; this.setup(TITLE, isleLines(game.state));
    this.heartText = this.txt(16, 0, '', 28).setOrigin(0.5);
    this.hearts = this.add.container(0, 0, [this.board(-66, -31, 132, 62, 28), this.add.image(-32, 1, heartKey(this)).setScale(4.4), this.heartText]); this.layout(); this.audit('island');
  }
  protected extra(k: number): void { const W = this.scale.width, e = this.inset; this.hearts?.setScale(k).setPosition(W - e.right - 12 - 66 * k, e.top + 12 + 112 * k); }
  protected onAct(): void { const a = this.isle.act; if (a === 'talk') this.talk(); else if (a === 'mend') this.hammer('Mend the pier', () => { sfx(this, 'mh_k_ding', 0.8); this.time.delayedCall(700, () => { this.close(); this.isle.mended(); }); }); else if (a === 'fish') this.fish(); else if (a === 'sign') this.sign(); }
  update(_t: number, delta: number): void {
    const a = this.isle; if (!a.ready || !a.sys.isActive()) return;
    if (!this.modal && !this.tip('beach') && againOpen(game.state)) this.tip('again');
    const lines = isleLines(game.state); if (lines.length !== this.rowCount) this.buildCard(TITLE, lines); else this.paintLines(lines);
    const n = game.state.isle.hearts; if (n !== this.count) { const up = this.count >= 0; this.count = n; setFitted(this.heartText, String(n), { w: 62, h: 40 }); if (up && !loadSettings().reduceMotion) this.tweens.add({ targets: this.heartText, scale: { from: 1.7, to: 1 }, duration: 420, ease: 'Back.Out' }); }
    this.showAct(a.act === 'talk' ? 'Talk' : a.act === 'mend' ? 'Mend the pier' : a.act === 'fish' ? 'Fish' : a.act === 'sign' ? 'Read the sign' : null);
    this.play?.(Math.min(delta, 50) / 1000);
  }

  // ---------------------------------------------------------------- talking
  /** One page of a talk: who speaks, how good friends you are, and what to answer. */
  private page(say: string, answers: { label: string; fn: () => void; main?: boolean }[]): void {
    const p = this.window(TW, TH, '', true), top = -TH / 2, face = this.add.graphics(), have = friendHearts(game.state);
    face.fillStyle(C.plum, 0.35).fillCircle(-222, top + 73, 92).fillStyle(0xbfeeea, 1).fillCircle(-222, top + 66, 92).fillStyle(0xf6e0b4, 1).slice(-222, top + 66, 92, Math.PI * 0.12, Math.PI * 0.88).fillPath().lineStyle(5, C.plum, 1).strokeCircle(-222, top + 66, 92);
    const coco = this.add.image(-222, top + 134, isleKey('coco')).setOrigin(0.5, 115 / 128).setScale(1.42); if (!loadSettings().reduceMotion) this.tweens.add({ targets: coco, scaleY: 1.38, scaleX: 1.45, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    p.add([face, coco, fitText(this.txt(-112, top + 62, 'Captain Coco', 36, CSS.hollow, FONT.display).setOrigin(0, 0.5), { w: 330, h: 50 })]);
    for (let i = 0; i < ISLE.friendHearts; i++) p.add(this.add.image(-96 + i * 40, top + 112, heartKey(this)).setScale(4.4).setAlpha(i < have ? 1 : 0.25));
    p.add(makeButton(this, TW / 2 - 52, top + 50, 60, 56, '✕', () => { this.tap(); this.close(); }, false, 26));
    p.add(fitText(this.txt(-TW / 2 + 40, top + 266, say, 27).setOrigin(0, 0.5).setAlign('left'), { w: TW - 80, h: 190, wrap: true }));
    const n = answers.length, w = n > 1 ? 280 : 340; answers.forEach((a, i) => p.add(makeButton(this, n > 1 ? (i ? 148 : -148) : 0, TH / 2 - 76, w, 86, a.label, () => { this.tap(); a.fn(); }, a.main ?? i === 0, 29)));
    this.audit('talk');
  }
  private talk(): void {
    const s = game.state, t = stepOf(s), ask = askToday(s), bye = () => this.close(), save = () => { game.commit(); game.save(); };
    if (t?.do === 'talk') {
      const yes = { label: t.yes!, fn: () => { const g = talked(game.state); layEgg(game.state, 'isle'); save(); this.close(); this.isle.changed(); if (g) this.gift(g, 'Thank you!', t.ch === 3 ? 'The harbor is open again, for good.' : t.ch === 2 ? 'The fish are back in the bay.' : 'The pier stands again, for good.'); } }, open = () => this.page(t.say!, t.more ? [yes, { label: 'Tell me more', fn: more }] : [yes]), more = () => this.page(t.more!, [yes, { label: 'Back', fn: open }]);
      open(); return;
    }
    const tips = { planks: 'Any plank yet? They washed up all over the beach. Follow the little arrow.', mend: 'That is all of them! Now go to the pier and give those nails a good bonk.', logs: 'Stand by the driftwood for a moment and your Mochi rolls it away.', fish: 'Go to the very end of the pier and cast your line. No hurry!', cargo: 'Look at the edges of the beach, behind the palms. The crates cannot be far.' };
    if (t) { this.page(tips[t.do], [{ label: 'On my way!', fn: bye }]); return; }
    if (askReady(s)) { const kind = ask!.kind; this.page(ASKS[kind].thanks, [{ label: 'You are welcome!', fn: () => { const was = luckyFloat(game.state), g = finishAsk(game.state); layEgg(game.state, 'isle'); save(); this.close(); if (g) this.gift(g, 'Thank you!', !was && luckyFloat(game.state) ? FRIEND_GIFT.say : 'Captain Coco will have another favor tomorrow.', !was && luckyFloat(game.state)); } }]); return; }
    // ---- helping again (owner, 2026-12-21): the blue "!"
    const again = () => { const l = againSteps(game.state).map(x => x.list.charAt(0).toLowerCase() + x.list.slice(1)); this.page(`${HELLOS[this.hello++ % HELLOS.length]}\n\nWould you lend me a paw once more: ${l.join(' and ')}?`, [{ label: 'Aye aye!', fn: () => { startAgain(game.state); save(); this.close(); this.isle.changed(); } }, { label: 'See you, Captain!', fn: bye }]); };
    if (againReady(s)) { this.page('All of it, once more! This harbor is lucky to have you. Come by whenever you like, there is always a little something to do.', [{ label: 'You are welcome!', fn: () => { const was = luckyFloat(game.state), g = finishAgain(game.state); layEgg(game.state, 'isle'); save(); this.close(); this.isle.changed(); if (g) this.gift(g, 'Thank you!', !was && luckyFloat(game.state) ? FRIEND_GIFT.say : g.egg ? 'A Mochi of Paradise Island sleeps inside the egg.' : 'You can help again whenever you like.', !was && luckyFloat(game.state)); } }]); return; }
    const kind = askWaiting(s); if (kind) { this.page(ASKS[kind].say, [{ label: 'I will help!', fn: () => { takeAsk(game.state); save(); this.close(); this.isle.changed(); } }, { label: 'Later', fn: bye }]); return; }
    const rs = againStep(s); if (againNow(s) && rs && rs.do !== 'talk') { this.page(tips[rs.do], [{ label: 'On my way!', fn: bye }]); return; }
    if (ask && !ask.done) { this.page(ASKS[ask.kind].say, [{ label: 'On my way!', fn: bye }, ...(againOpen(s) ? [{ label: 'Help again', fn: again }] : [])]); return; }
    if (againOpen(s)) { again(); return; }
    this.page(HELLOS[this.hello++ % HELLOS.length], [{ label: 'See you, Captain!', fn: bye }]);
  }
  /** What a chapter or a favor gives. Already paid. */
  private gift(g: IsleGift, title: string, line: string, float = false): void {
    const list: { key: string; text: string; size: number; frame?: number }[] = [...(g.hearts ? [{ key: heartKey(this), text: `+${g.hearts} Island ${g.hearts === 1 ? 'Heart' : 'Hearts'}`, size: 58 }] : []), ...(g.egg ? [{ key: landKey('egg_isle'), text: `${landDef('isle').egg}!`, size: 80 }] : []), { key: iconKey('shop_coins_c'), text: `+${withCoin(g.coins)}`, size: 72 }, ...(g.fruit ? [{ key: iconKey('fruit_common'), text: 'A Mochi fruit', size: 62 }] : []), ...(g.pack !== undefined ? [this.packRow(g.pack)] : []), ...(float ? [{ key: isleKey('fish_golden'), text: FRIEND_GIFT.name, size: 76 }] : [])];
    const H = 360 + list.length * 94, p = this.window(600, H, title), calm = loadSettings().reduceMotion; sfx(this, 'mh_sfx_discover', 0.7);
    p.add(fitText(this.txt(0, -H / 2 + 122, line, 25, CSS.shadow).setOrigin(0.5), { w: 520, h: 72, wrap: true }));
    list.forEach((l, i) => {
      const y = -H / 2 + 216 + i * 94, b = this.add.graphics(); b.fillStyle(0xffffff, 0.75).fillRoundedRect(-250, y - 41, 500, 82, 24).lineStyle(3, C.honey, 1).strokeRoundedRect(-250, y - 41, 500, 82, 24);
      const im = this.add.image(-196, y, l.key, l.frame), z = l.size / Math.max(im.width, im.height); im.setScale(calm ? z : 0); p.add([b, im, fitText(this.txt(-136, y, l.text, 28).setOrigin(0, 0.5), { w: 366, h: 60, wrap: true })]); if (!calm) this.tweens.add({ targets: im, scale: z, delay: 160 + i * 150, duration: 320, ease: 'Back.Out' });
    });
    p.add(makeButton(this, 0, H / 2 - 76, 300, 86, 'Lovely!', () => { this.tap(); this.close(); }, true, 34)); this.audit('island gift');
  }
  private fish(): void {
    if (this.tip('fishing', () => this.fish())) return;
    const p = this.window(FISHING_W, FISHING_H, 'Fishing'), m = game.state.mochi[this.isle.leadId];
    this.play = fishing(this, p, {
      txt: (x, y, s, size, color, font) => this.txt(x, y, s, size, color, font), tap: this.tap, calm: loadSettings().reduceMotion, night: isNight(hourAt(game.state.clock.simNow)), lucky: luckyFloat(game.state), swimmer: m?.biome === 'tide_lagoon' || m?.biome === 'petal_creek',
      cast: () => { const f = castLine(game.state, isNight(hourAt(game.state.clock.simNow))); game.save(); return f; }, lose: () => { loseFish(game.state); game.save(); }, land: () => { const r = landFish(game.state); game.commit(); game.save(); this.isle.changed(); return r; }, kinds: () => fishKinds(game.state), close: () => this.close(),
    });
  }
  /** The signpost to the other places. */
  private sign(): void { this.signPost('isle', 'beach', id => { this.close(); void this.isle.leave({ area: id }); }, eggGoals(game.state, 'isle')); }

  // ---------------------------------------------------------------- pause
  /** Android Back and Esc: closes one thing at a time. */
  handleBack(): boolean { if (this.mover) this.endMove(); else if (this.modal) this.close(); else this.openPause(); return true; }
  protected openPause(): void {
    const p = this.window(560, 560, 'Paused'), go = (y: number, label: string, fn: () => void, main = false) => p.add(makeButton(this, 0, y, 430, 78, label, () => { this.tap(); fn(); }, main, 28));
    go(-150, 'Keep going', () => this.close(), true); go(-56, 'Move the joystick', () => this.moveStick());
    go(38, 'Adventure map', () => { this.close(); void this.isle.leave(true); }); go(132, 'Go home', () => { this.close(); void this.isle.leave(); });
    p.add(fitText(this.txt(0, 222, 'Everything you did here stays, for good.', 20, CSS.shadow).setOrigin(0.5), { w: 480, h: 50, wrap: true }));
  }
}
