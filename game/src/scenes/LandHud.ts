// Over every place of Adventure Mode after the Beach: the card with the story, Hearts, talking with its people, the little games, the nest and the signpost.
import Phaser from 'phaser';
import { portraitKey } from '../core/pixelMochi.ts';
import { loadSettings } from '../core/settings.ts';
import { sfx } from '../core/sfx.ts';
import { ISLE } from '../data/isle.ts';
import { everyone, LAND, landDef, landKey, sidesOf } from '../data/lands.ts';
import { againOpen, againReady, againStep, againSteps, againWho, finishAgain, startAgain, bestFriend, eggGoals, finishWish, friendLevel, gameLevel, gameWon, landDone, landLines, landState, landStep, landTalked, nestBag, sideGameOpen, sideLevel, sideState, sideStep, sideTalked, sideWon, takeWish, wishOf, wishReady, wishWaiting, type LandGift } from '../game/lands.ts';
import { game } from '../game/service.ts';
import { tipDue } from '../game/tips.ts';
import { fitText, setFitted } from '../ui/fit.ts';
import { withCoin } from '../ui/format.ts';
import { heartKey, iconKey } from '../ui/kitchenArt.ts';
import { landGame, LAND_GAME_H, LAND_GAME_W } from '../ui/landGames.ts';
import { C, CSS, FONT, makeButton } from '../ui/theme.ts';
import type { LandScene } from './LandScene.ts';
import { WalkHud } from './WalkHud.ts';
import { biomeDef } from '../data/biomes.ts';
import { aPack } from '../data/cards.ts';

const TW = 660, TH = 560, FOLK = ['boilercrab', 'cherry_pufflet', 'capybay', 'beaniewhale'];
export class LandHud extends WalkHud {
  private hearts!: Phaser.GameObjects.Container; private heartText!: Phaser.GameObjects.Text; private count = -1; private hello = 0;
  constructor() { super('LandHud'); }
  private get land(): LandScene { return this.scene.get('Land') as LandScene; }
  private get area() { return this.land.area; }
  get eggsInHand(): number { return this.area.nest ? nestBag(game.state, this.area) : 0; }

  create(): void {
    this.count = -1; this.setup(this.area.name, landLines(game.state, this.area));
    this.heartText = this.txt(16, 0, '', 28).setOrigin(0.5);
    this.hearts = this.add.container(0, 0, [this.board(-66, -31, 132, 62, 28), this.add.image(-32, 1, heartKey(this)).setScale(4.4), this.heartText]); this.layout(); this.audit(this.area.name);
  }
  protected extra(k: number): void { const W = this.scale.width, e = this.inset; this.hearts?.setScale(k).setPosition(W - e.right - 12 - 66 * k, e.top + 12 + 112 * k); }
  protected onAct(): void { const a = this.land.act; if (a?.do === 'talk') this.talk(a.who); else if (a?.do === 'play') this.playGame(); else if (a?.do === 'nest') this.land.warm(); else if (a?.do === 'sign') this.sign(); }
  update(_t: number, delta: number): void {
    const l = this.land; if (!l.ready || !l.sys.isActive()) return;
    if (!this.modal && !this.tip('beach') && !this.tip('place') && tipDue(game.state, 'again') && this.area.people.some((_, i) => againOpen(game.state, this.area, i))) this.tip('again');
    const lines = landLines(game.state, this.area); if (lines.length !== this.rowCount) this.buildCard(this.area.name, lines); else this.paintLines(lines);
    const n = game.state.isle.hearts; if (n !== this.count) { const up = this.count >= 0; this.count = n; setFitted(this.heartText, String(n), { w: 62, h: 40 }); if (up && !loadSettings().reduceMotion) this.tweens.add({ targets: this.heartText, scale: { from: 1.7, to: 1 }, duration: 420, ease: 'Back.Out' }); }
    const a = l.act, eggs = this.eggsInHand; this.showAct(!a ? null : a.do === 'talk' ? 'Talk' : a.do === 'play' ? this.area.gameLabel : a.do === 'sign' ? 'Read the sign' : l.warming || !eggs ? null : eggs > 1 ? `Warm an egg (${eggs})` : 'Warm the egg');
    this.play?.(Math.min(delta, 50) / 1000);
  }
  private save(): void { game.commit(); game.save(); }

  // ---------------------------------------------------------------- talking
  private page(who: number, say: string, answers: { label: string; fn: () => void; main?: boolean }[]): void {
    const q = everyone(this.area)[who], p = this.window(TW, TH, '', true), top = -TH / 2, face = this.add.graphics(), have = friendLevel(game.state, q.id);
    face.fillStyle(C.plum, 0.35).fillCircle(-222, top + 73, 92).fillStyle(q.tone, 1).fillCircle(-222, top + 66, 92).lineStyle(5, C.plum, 1).strokeCircle(-222, top + 66, 92);
    const im = this.add.image(-222, top + 140, landKey(q.id)).setOrigin(0.5, 0.92).setScale(1.28); if (!loadSettings().reduceMotion) this.tweens.add({ targets: im, scaleY: 1.24, scaleX: 1.31, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    p.add([face, im, fitText(this.txt(-112, top + 62, q.name, 36, CSS.hollow, FONT.display).setOrigin(0, 0.5), { w: 330, h: 50 })]);
    for (let i = 0; i < ISLE.friendHearts; i++) p.add(this.add.image(-96 + i * 40, top + 112, heartKey(this)).setScale(4.4).setAlpha(i < have ? 1 : 0.25));
    p.add(makeButton(this, TW / 2 - 52, top + 50, 60, 56, '✕', () => { this.tap(); this.close(); }, false, 26));
    p.add(fitText(this.txt(-TW / 2 + 40, top + 276, say, 27).setOrigin(0, 0.5).setAlign('left'), { w: TW - 80, h: 210, wrap: true }));
    const n = answers.length, w = n > 1 ? 280 : 340; answers.forEach((a, i) => p.add(makeButton(this, n > 1 ? (i ? 148 : -148) : 0, TH / 2 - 76, w, 86, a.label, () => { this.tap(); a.fn(); }, a.main ?? i === 0, 29))); this.audit('talk');
  }
  private talk(who: number): void {
    if (who >= this.area.people.length) { this.sideTalk(who, who - this.area.people.length); return; }
    const a = this.area, s = () => game.state, st = landStep(s(), a), bye = () => this.close(), w = wishOf(s(), a), wait = wishWaiting(s(), a);
    if (st?.do === 'talk' && st.who === who) {
      const yes = { label: st.yes!, fn: () => { const g = landTalked(s(), a); this.save(); this.close(); this.land.changed(); this.land.heart(who); if (g) this.gift(g, 'Thank you!', landDone(s(), a) ? `${a.name} shines again, for good.` : `Chapter ${st.ch} of ${a.name} is done. It stays, for good.`); } };
      const open = () => this.page(who, st.say!, st.more ? [yes, { label: 'Tell me more', fn: more }] : [yes]), more = () => this.page(who, st.more!, [yes, { label: 'Back', fn: open }]); open(); return;
    }
    if (wishReady(s(), a) && w!.who === who) { this.page(who, w!.thanks, [{ label: 'You are welcome!', fn: () => { const g = finishWish(s(), a); this.save(); this.close(); this.land.heart(who); if (g) this.gift(g, 'Thank you!', 'There will be another wish tomorrow.'); } }]); return; }
    const mine = againWho(s(), a) === who, x = againStep(s(), a);
    if (mine && againReady(s(), a)) { this.thankAgain(who); return; }
    if (wait?.who === who) { this.page(who, wait.say, [{ label: 'I will help!', fn: () => { takeWish(s(), a); this.save(); this.close(); this.land.changed(); } }, { label: 'Later', fn: bye }]); return; }
    if (mine && x) { this.page(who, x.st.do === 'find' ? 'Follow the little arrow. You only have to walk up to things to pick them up.' : x.st.do === 'tend' ? 'Stand beside each one for a moment. Your Mochi does the rest.' : `${a.gameName} is waiting for you. The arrow shows where.`, [{ label: 'On my way!', fn: bye }]); return; }
    if (w && w.who === who && !landState(s(), a.id).wish!.done) { this.page(who, w.say, [{ label: 'On my way!', fn: bye }, ...(againOpen(s(), a, who) ? [{ label: 'Help again', fn: () => this.askAgain(who, { label: 'Later', fn: bye }) }] : [])]); return; }
    if (st) {
      const tip = st.do === 'talk' ? `Have a word with ${a.people[st.who!].name}. The little arrow shows the way.` : st.do === 'find' ? 'Follow the little arrow. You only have to walk up to things to pick them up.' : st.do === 'tend' ? 'Stand beside each one for a moment. Your Mochi does the rest.' : st.do === 'nest' ? 'Eggs lie in the grass. Bring them to the big nest and warm them, one after the other.' : `${a.gameName} is waiting for you. The arrow shows where.`;
      this.page(who, tip, [{ label: 'On my way!', fn: bye }]); return;
    }
    if (againOpen(s(), a, who)) { this.askAgain(who, { label: 'See you!', fn: bye }); return; }
    const h = a.people[who].hello; this.page(who, h[this.hello++ % h.length], [{ label: 'See you!', fn: bye }]);
  }
  // ---- helping again (owner, 2026-12-21): the blue "!"
  /** They ask whether you would do it once more: a word of theirs, and what it is this time. */
  private askAgain(who: number, other: { label: string; fn: () => void; main?: boolean }): void {
    const a = this.area, l = againSteps(game.state, a, who).map(x => x.st.list.charAt(0).toLowerCase() + x.st.list.slice(1)), what = l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}` : l[0], h = everyone(a)[who].hello;
    this.page(who, `${h[this.hello++ % h.length]}\n\nWould you help me once more: ${what}?`, [{ label: 'I will help!', fn: () => { startAgain(game.state, a, who); this.save(); this.close(); this.land.changed(); }, main: true }, { ...other, main: false }]);
  }
  /** It was all done again: thanks, and the gift. */
  private thankAgain(who: number): void {
    this.page(who, `You did it all again! Thank you. ${this.area.name} is lucky to have a friend like you. Come back whenever you like.`, [{ label: 'You are welcome!', fn: () => { const g = finishAgain(game.state, this.area); this.save(); this.close(); this.land.changed(); this.land.heart(who); if (g) this.gift(g, 'Thank you!', 'You can help again whenever you like.'); } }]);
  }
  /** One of the others who live here: their own little story, then their game whenever you like. */
  private sideTalk(who: number, n: number): void {
    const a = this.area, sd = sidesOf(a)[n], s = () => game.state, st = sideStep(s(), a, n), bye = () => this.close(), play = { label: sd.gameLabel, fn: () => { this.close(); this.playGame(n); }, main: true };
    if (st?.do === 'talk') {
      const yes = { label: st.yes!, fn: () => { const g = sideTalked(s(), a, n); this.save(); this.close(); this.land.changed(); this.land.heart(who); if (g) this.gift(g, 'Thank you!', `${sd.gameName} is open for you, for good.`); } };
      const open = () => this.page(who, st.say!, st.more ? [yes, { label: 'Tell me more', fn: more }] : [yes]), more = () => this.page(who, st.more!, [yes, { label: 'Back', fn: open }]); open(); return;
    }
    if (st?.do === 'play') { this.page(who, st.say!, [play, { label: 'Later', fn: bye }]); return; }
    if (st) { this.page(who, st.do === 'find' ? 'Follow the little arrow. You only have to walk up to things to pick them up.' : 'Stand beside each one for a moment. Your Mochi does the rest.', [{ label: 'On my way!', fn: bye }]); return; }
    const mine = againWho(s(), a) === who, x = againStep(s(), a);
    if (mine && againReady(s(), a)) { this.thankAgain(who); return; }
    if (mine && x) { if (x.st.do === 'play') this.page(who, 'Everything is ready. One more round of our game, and it is done!', [play, { label: 'Later', fn: bye }]); else this.page(who, x.st.do === 'find' ? 'Follow the little arrow. You only have to walk up to things to pick them up.' : 'Stand beside each one for a moment. Your Mochi does the rest.', [{ label: 'On my way!', fn: bye }]); return; }
    if (againOpen(s(), a, who)) { this.askAgain(who, play); return; }
    const h = sd.person.hello; this.page(who, h[this.hello++ % h.length], [play, { label: 'See you!', fn: bye }]);
  }
  /** What was given. Already paid. */
  private gift(g: LandGift, title: string, line: string): void {
    const list: { key: string; text: string; size: number; frame?: number }[] = [...(g.hearts ? [{ key: heartKey(this), text: `+${g.hearts} ${g.hearts === 1 ? 'Heart' : 'Hearts'}`, size: 58 }] : []), ...(g.coins ? [{ key: iconKey('shop_coins_c'), text: `+${withCoin(g.coins)}`, size: 72 }] : []), ...(g.fruit ? [{ key: iconKey('fruit_common'), text: g.fruit > 1 ? `${g.fruit} Mochi fruits` : 'A Mochi fruit', size: 62 }] : []),
      ...(g.pack !== undefined ? [this.packRow(g.pack)] : []), ...(g.keepsake ? [{ key: iconKey('fruit_common'), text: `Keepsake: ${g.keepsake.name}`, size: 0 }] : []), ...(g.egg ? [{ key: landKey(`egg_${g.egg}`), text: game.state.biomes[landDef(g.egg).home]?.unlocked ? `${landDef(g.egg).egg}! Hatch it in ${biomeDef(landDef(g.egg).home).name}.` : `${landDef(g.egg).egg}! It waits in your bag for ${biomeDef(landDef(g.egg).home).name}.`, size: 80 }] : [])];
    const say = g.keepsake?.say ?? (g.egg ? `A Mochi of ${landDef(g.egg).name} sleeps inside. It will come to live with you in ${biomeDef(landDef(g.egg).home).name}.` : line), H = 390 + list.length * 94, p = this.window(600, H, g.keepsake ? 'Best friends!' : title), calm = loadSettings().reduceMotion; sfx(this, 'mh_sfx_discover', 0.7);
    p.add(fitText(this.txt(0, -H / 2 + 134, say, 24, CSS.shadow).setOrigin(0.5), { w: 530, h: 100, wrap: true }));
    list.forEach((l, i) => {
      const y = -H / 2 + 244 + i * 94, b = this.add.graphics(); b.fillStyle(0xffffff, 0.75).fillRoundedRect(-250, y - 41, 500, 82, 24).lineStyle(3, C.honey, 1).strokeRoundedRect(-250, y - 41, 500, 82, 24);
      const im = this.add.image(-196, y, l.size ? l.key : heartKey(this), l.size ? l.frame : undefined), z = (l.size || 50) / Math.max(im.width, im.height); im.setScale(calm ? z : 0); p.add([b, im, fitText(this.txt(-136, y, l.text, 28).setOrigin(0, 0.5), { w: 366, h: 66, wrap: true })]); if (!calm) this.tweens.add({ targets: im, scale: z, delay: 160 + i * 150, duration: 320, ease: 'Back.Out' });
    });
    p.add(makeButton(this, 0, H / 2 - 72, 300, 86, 'Lovely!', () => { this.tap(); this.close(); }, true, 34)); this.audit('gift');
  }

  // ---------------------------------------------------------------- the little game of the place
  /** The game of the place, or the game of the n-th of the others who live here. */
  private playGame(n = -1): void {
    const a = this.area, s = game.state, sd = sidesOf(a)[n]; if (sd && !sideGameOpen(s, a, n)) return;
    const was = sd ? sideState(s, a, n) : landState(s, a.id), level = was.best >= LAND.levels ? LAND.levels - (was.plays % 4) : sd ? sideLevel(s, a, n) : gameLevel(s, a), p = this.window(LAND_GAME_W, LAND_GAME_H, sd ? sd.gameName : a.gameName);
    const arts = [...a.folk, ...(a.nest ? FOLK : [])].filter((x, i, l) => l.indexOf(x) === i && this.textures.exists(portraitKey(x)));
    let won: LandGift | null = null; const shut = () => { this.close(); this.land.changed(); if (won) this.gift(won, won.egg ? 'A new egg!' : 'Best friends!', ''); };
    this.play = landGame(this, p, sd ? sd.game : a.game, {
      txt: (x, y, t, size, color, font) => this.txt(x, y, t, size, color, font), tap: this.tap, calm: loadSettings().reduceMotion, level, helper: bestFriend(s, (sd ? sd.person : a.people[0]).id), lead: this.land.leadArt(), folk: arts, who: sd ? sd.person.id : '',
      won: () => { const r = sd ? sideWon(game.state, a, n, level) : gameWon(game.state, a, level); this.save(); if (r.gift?.egg || r.gift?.keepsake) won = r.gift; return (r.gift?.coins ? `+${withCoin(r.gift.coins)}   +${r.gift.hearts} ${r.gift.hearts === 1 ? 'Heart' : 'Hearts'}` : 'Played like a champion!') + (r.pack !== null ? `\n${aPack(r.pack)}, too!` : ''); },
      again: () => { if (won) shut(); else this.playGame(n); }, close: shut,
    }); this.audit(sd ? sd.gameName : a.gameName);
  }

  // ---------------------------------------------------------------- the signpost
  private sign(): void { this.signPost(this.area.land, this.area.id, id => { this.close(); void this.land.leave({ area: id }); }, eggGoals(game.state, this.area.land)); }

  // ---------------------------------------------------------------- pause
  handleBack(): boolean { if (this.mover) this.endMove(); else if (this.modal) { const g = this.play; this.close(); if (g) this.land.changed(); } else this.openPause(); return true; }
  protected openPause(): void {
    const p = this.window(560, 560, 'Paused'), go = (y: number, label: string, fn: () => void, main = false) => p.add(makeButton(this, 0, y, 430, 78, label, () => { this.tap(); fn(); }, main, 28));
    go(-150, 'Keep going', () => this.close(), true); go(-56, 'Move the joystick', () => this.moveStick());
    go(38, 'Adventure map', () => { this.close(); void this.land.leave('map'); }); go(132, 'Go home', () => { this.close(); void this.land.leave(); });
    p.add(fitText(this.txt(0, 222, 'Everything you did here stays, for good.', 20, CSS.shadow).setOrigin(0.5), { w: 480, h: 50, wrap: true }));
  }
}
