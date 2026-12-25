// Over Paradise Island: the card with the story, Island Hearts, talking with the islanders, mending and fishing.
import { tr } from '../core/i18n.ts';
import Phaser from 'phaser';
import { loadSettings } from '../core/settings.ts';
import { sfx } from '../core/sfx.ts';
import { ASKS, FRIEND_GIFT, HELLOS, ISLE, isleKey } from '../data/isle.ts';
import { isNight, hourAt } from '../game/daytime.ts';
import { againNow, againOpen, againReady, againStep, againSteps, finishAgain, startAgain, askReady, askToday, askWaiting, castLine, finishAsk, fishKinds, friendHearts, isleLines, landFish, loseFish, luckyFloat, stepOf, takeAsk, talked, type IsleGift } from '../game/isle.ts';
import * as L from '../game/lands.ts';
import { eggGoals, layEgg } from '../game/lands.ts';
import { BEACH_AREA, LAND, landDef, landKey, sidesOf, type Person } from '../data/lands.ts';
import { aPack } from '../data/cards.ts';
import { portraitKey } from '../core/pixelMochi.ts';
import { landGame, LAND_GAME_H, LAND_GAME_W } from '../ui/landGames.ts';
import { game } from '../game/service.ts';
import { fitText, setFitted } from '../ui/fit.ts';
import { fishing, FISHING_H, FISHING_W } from '../ui/fishing.ts';
import { withCoin } from '../ui/format.ts';
import { heartKey, iconKey } from '../ui/kitchenArt.ts';
import { C, CSS, FONT, makeButton } from '../ui/theme.ts';
import type { IsleScene } from './IsleScene.ts';
import { WalkHud } from './WalkHud.ts';

const TITLE = 'Paradise Island', TW = 660, TH = 540, B = BEACH_AREA;
/** Captain Coco's story, then what the three others ask for; never longer than the card of any other place. */
const lines = () => L.withSides(isleLines(game.state), game.state, B);
export class IsleHud extends WalkHud {
  private hearts!: Phaser.GameObjects.Container; private heartText!: Phaser.GameObjects.Text; private count = -1; private hello = 0;
  constructor() { super('IsleHud'); }
  private get isle(): IsleScene { return this.scene.get('Isle') as IsleScene; }

  create(): void {
    this.count = -1; this.setup(TITLE, lines());
    this.heartText = this.txt(16, 0, '', 28).setOrigin(0.5);
    this.hearts = this.add.container(0, 0, [this.board(-66, -31, 132, 62, 28), this.add.image(-32, 1, heartKey(this)).setScale(4.4), this.heartText]); this.layout(); this.audit('island');
  }
  protected extra(k: number): void { const W = this.scale.width, e = this.inset; this.hearts?.setScale(k).setPosition(W - e.right - 12 - 66 * k, e.top + 12 + 112 * k); }
  protected onAct(): void { const a = this.isle.act; if (a === 'talk') { if (this.isle.who >= 0) this.sideTalk(this.isle.who); else this.talk(); } else if (a === 'mend') this.hammer(tr('Mend the pier'), () => { sfx(this, 'mh_k_ding', 0.8); this.time.delayedCall(700, () => { this.close(); this.isle.mended(); }); }); else if (a === 'fish') this.fish(); else if (a === 'sign') this.sign(); }
  update(_t: number, delta: number): void {
    const a = this.isle; if (!a.ready || !a.sys.isActive()) return;
    if (!this.modal && !this.tip('beach') && againOpen(game.state)) this.tip('again');
    const now = lines(); if (now.length !== this.rowCount) this.buildCard(TITLE, now); else this.paintLines(now);
    const n = game.state.isle.hearts; if (n !== this.count) { const up = this.count >= 0; this.count = n; setFitted(this.heartText, String(n), { w: 62, h: 40 }); if (up && !loadSettings().reduceMotion) this.tweens.add({ targets: this.heartText, scale: { from: 1.7, to: 1 }, duration: 420, ease: 'Back.Out' }); }
    this.showAct(a.act === 'talk' ? tr('Talk') : a.act === 'mend' ? tr('Mend the pier') : a.act === 'fish' ? tr('Fish') : a.act === 'sign' ? tr('Read the sign') : null);
    this.play?.(Math.min(delta, 50) / 1000);
  }

  // ---------------------------------------------------------------- talking
  /** One page of a talk: who speaks, how good friends you are, and what to answer. */
  private page(say: string, answers: { label: string; fn: () => void; main?: boolean }[], /** One of the three others speaks, not Captain Coco. */ q?: Person): void {
    const p = this.window(TW, TH, '', true), top = -TH / 2, face = this.add.graphics(), have = q ? L.friendLevel(game.state, q.id) : friendHearts(game.state);
    face.fillStyle(C.plum, 0.35).fillCircle(-222, top + 73, 92).fillStyle(q ? q.tone : 0xbfeeea, 1).fillCircle(-222, top + 66, 92); if (!q) face.fillStyle(0xf6e0b4, 1).slice(-222, top + 66, 92, Math.PI * 0.12, Math.PI * 0.88).fillPath(); face.lineStyle(5, C.plum, 1).strokeCircle(-222, top + 66, 92);
    const coco = q ? this.add.image(-222, top + 138, landKey(q.id)).setOrigin(0.5, 0.92).setScale(1.28) : this.add.image(-222, top + 134, isleKey('coco')).setOrigin(0.5, 115 / 128).setScale(1.42); if (!loadSettings().reduceMotion) this.tweens.add({ targets: coco, scaleY: 1.38, scaleX: 1.45, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    p.add([face, coco, fitText(this.txt(-112, top + 62, q ? q.name : 'Captain Coco', 36, CSS.hollow, FONT.display).setOrigin(0, 0.5), { w: 330, h: 50 })]);
    for (let i = 0; i < ISLE.friendHearts; i++) p.add(this.add.image(-96 + i * 40, top + 112, heartKey(this)).setScale(4.4).setAlpha(i < have ? 1 : 0.25));
    p.add(makeButton(this, TW / 2 - 52, top + 50, 60, 56, '✕', () => { this.tap(); this.close(); }, false, 26));
    p.add(fitText(this.txt(-TW / 2 + 40, top + 266, say, 27).setOrigin(0, 0.5).setAlign('left'), { w: TW - 80, h: 190, wrap: true }));
    const n = answers.length, w = n > 1 ? 280 : 340; answers.forEach((a, i) => p.add(makeButton(this, n > 1 ? (i ? 148 : -148) : 0, TH / 2 - 76, w, 86, a.label, () => { this.tap(); a.fn(); }, a.main ?? i === 0, 29)));
    this.audit('talk');
  }
  private talk(): void {
    const s = game.state, t = stepOf(s), ask = askToday(s), bye = () => this.close(), save = () => { game.commit(); game.save(); };
    if (t?.do === 'talk') {
      const yes = { label: t.yes!, fn: () => { const g = talked(game.state); layEgg(game.state, 'isle'); save(); this.close(); this.isle.changed(); if (g) this.gift(g, tr('Thank you!'), t.ch === 3 ? tr('The harbor is open again, for good.') : t.ch === 2 ? tr('The fish are back in the bay.') : tr('The pier stands again, for good.')); } }, open = () => this.page(t.say!, t.more ? [yes, { label: tr('Tell me more'), fn: more }] : [yes]), more = () => this.page(t.more!, [yes, { label: tr('Back'), fn: open }]);
      open(); return;
    }
    const tips = { planks: tr('Any plank yet? They washed up all over the beach. Follow the little arrow.'), mend: tr('That is all of them! Now go to the pier and give those nails a good bonk.'), logs: tr('Stand by the driftwood for a moment and your Mochi rolls it away.'), fish: tr('Go to the very end of the pier and cast your line. No hurry!'), cargo: tr('Look at the edges of the beach, behind the palms. The crates cannot be far.') };
    if (t) { this.page(tips[t.do], [{ label: tr('On my way!'), fn: bye }]); return; }
    if (askReady(s)) { const kind = ask!.kind; this.page(ASKS[kind].thanks, [{ label: tr('You are welcome!'), fn: () => { const was = luckyFloat(game.state), g = finishAsk(game.state); layEgg(game.state, 'isle'); save(); this.close(); if (g) this.gift(g, tr('Thank you!'), !was && luckyFloat(game.state) ? FRIEND_GIFT.say : tr('Captain Coco will have another favor tomorrow.'), !was && luckyFloat(game.state)); } }]); return; }
    // ---- helping again (owner, 2026-12-21): the blue "!"
    const again = () => { const l = againSteps(game.state).map(x => x.list.charAt(0).toLowerCase() + x.list.slice(1)); this.page(tr`${HELLOS[this.hello++ % HELLOS.length]}\n\nWould you lend me a paw once more: ${l.join(tr(' and '))}?`, [{ label: tr('Aye aye!'), fn: () => { startAgain(game.state); save(); this.close(); this.isle.changed(); } }, { label: tr('See you, Captain!'), fn: bye }]); };
    if (againReady(s)) { this.page(tr('All of it, once more! This harbor is lucky to have you. Come by whenever you like, there is always a little something to do.'), [{ label: tr('You are welcome!'), fn: () => { const was = luckyFloat(game.state), g = finishAgain(game.state); layEgg(game.state, 'isle'); save(); this.close(); this.isle.changed(); if (g) this.gift(g, tr('Thank you!'), !was && luckyFloat(game.state) ? FRIEND_GIFT.say : g.egg ? tr('A Mochi of Paradise Island sleeps inside the egg.') : tr('You can help again whenever you like.'), !was && luckyFloat(game.state)); } }]); return; }
    const kind = askWaiting(s); if (kind) { this.page(ASKS[kind].say, [{ label: tr('I will help!'), fn: () => { takeAsk(game.state); save(); this.close(); this.isle.changed(); } }, { label: tr('Later'), fn: bye }]); return; }
    const rs = againStep(s); if (againNow(s) && rs && rs.do !== 'talk') { this.page(tips[rs.do], [{ label: tr('On my way!'), fn: bye }]); return; }
    if (ask && !ask.done) { this.page(ASKS[ask.kind].say, [{ label: tr('On my way!'), fn: bye }, ...(againOpen(s) ? [{ label: tr('Help again'), fn: again }] : [])]); return; }
    if (againOpen(s)) { again(); return; }
    this.page(HELLOS[this.hello++ % HELLOS.length], [{ label: tr('See you, Captain!'), fn: bye }]);
  }
  // ---------------------------------------------------------------- the three others who live on the Beach (their rules are those of the other places: game/lands.ts)
  /** Their own little story, then their game whenever you like. */
  private sideTalk(n: number): void {
    const sd = sidesOf(B)[n], q = sd.person, s = () => game.state, st = L.sideStep(s(), B, n), bye = () => this.close(), save = () => { game.commit(); game.save(); }, play = { label: sd.gameLabel, fn: () => { this.close(); this.playGame(n); }, main: true };
    const how = tr('Follow the little arrow. You only have to walk up to things to pick them up.');
    if (st?.do === 'talk') {
      const yes = { label: st.yes!, fn: () => { const g = L.sideTalked(s(), B, n); save(); this.close(); this.isle.changed(); this.isle.heart(n); if (g) this.landGift(g, tr('Thank you!'), tr`${sd.gameName} is open for you, for good.`); } };
      const open = () => this.page(st.say!, st.more ? [yes, { label: tr('Tell me more'), fn: more }] : [yes], q), more = () => this.page(st.more!, [yes, { label: tr('Back'), fn: open }], q); open(); return;
    }
    if (st?.do === 'play') { this.page(st.say!, [play, { label: tr('Later'), fn: bye }], q); return; }
    if (st) { this.page(how, [{ label: tr('On my way!'), fn: bye }], q); return; }
    const mine = L.againWho(s(), B) === n, x = L.againStep(s(), B);
    if (mine && L.againReady(s(), B)) { this.page(tr(`You did it all again! Thank you. The Beach is lucky to have a friend like you. Come back whenever you like.`), [{ label: tr('You are welcome!'), fn: () => { const g = L.finishAgain(game.state, B); save(); this.close(); this.isle.changed(); this.isle.heart(n); if (g) this.landGift(g, tr('Thank you!'), tr('You can help again whenever you like.')); } }], q); return; }
    if (mine && x) { if (x.st.do === 'play') this.page(tr('Everything is ready. One more round of our game, and it is done!'), [play, { label: tr('Later'), fn: bye }], q); else this.page(how, [{ label: tr('On my way!'), fn: bye }], q); return; }
    const hello = q.hello[this.hello++ % q.hello.length];
    if (L.againOpen(s(), B, n)) {
      const l = L.againSteps(s(), B, n).map(e => e.st.list.charAt(0).toLowerCase() + e.st.list.slice(1)), what = l.length > 1 ? tr`${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}` : l[0];
      this.page(tr`${hello}\n\nWould you help me once more: ${what}?`, [{ label: tr('I will help!'), fn: () => { L.startAgain(game.state, B, n); save(); this.close(); this.isle.changed(); }, main: true }, { ...play, main: false }], q); return;
    }
    this.page(hello, [play, { label: tr('See you!'), fn: bye }], q);
  }
  /** The game of the n-th of them. */
  private playGame(n: number): void {
    const s = game.state, sd = sidesOf(B)[n]; if (!sd || !L.sideGameOpen(s, B, n)) return;
    const was = L.sideState(s, B, n), level = was.best >= LAND.levels ? LAND.levels - (was.plays % 4) : L.sideLevel(s, B, n), p = this.window(LAND_GAME_W, LAND_GAME_H, sd.gameName);
    let won: L.LandGift | null = null; const shut = () => { this.close(); this.isle.changed(); if (won) this.landGift(won, tr('Best friends!'), ''); };
    this.play = landGame(this, p, sd.game, {
      txt: (x, y, t, size, color, font) => this.txt(x, y, t, size, color, font), tap: this.tap, calm: loadSettings().reduceMotion, level, helper: L.bestFriend(s, sd.person.id), lead: this.isle.leadArt(), folk: B.folk.filter(x => this.textures.exists(portraitKey(x))), who: sd.person.id,
      won: () => { const r = L.sideWon(game.state, B, n, level); game.commit(); game.save(); if (r.gift?.keepsake) won = r.gift; return (r.gift?.coins ? `+${withCoin(r.gift.coins)}   ${r.gift.hearts === 1 ? tr('+1 Heart') : tr`+${r.gift.hearts} Hearts`}` : tr('Played like a champion!')) + (r.pack !== null ? tr`\n${aPack(r.pack)}, too!` : ''); },
      again: () => { if (won) shut(); else this.playGame(n); }, close: shut,
    }); this.audit(sd.gameName);
  }

  /** What a chapter or a favor gives. Already paid. */
  private gift(g: IsleGift, title: string, line: string, float = false): void {
    const list: { key: string; text: string; size: number; frame?: number }[] = [...(g.hearts ? [{ key: heartKey(this), text: g.hearts === 1 ? tr('+1 Island Heart') : tr`+${g.hearts} Island Hearts`, size: 58 }] : []), ...(g.egg ? [{ key: landKey('egg_isle'), text: `${landDef('isle').egg}!`, size: 80 }] : []), { key: iconKey('shop_coins_c'), text: `+${withCoin(g.coins)}`, size: 72 }, ...(g.fruit ? [{ key: iconKey('fruit_common'), text: tr('A Mochi fruit'), size: 62 }] : []), ...(g.pack !== undefined ? [this.packRow(g.pack)] : []), ...(float ? [{ key: isleKey('fish_golden'), text: FRIEND_GIFT.name, size: 76 }] : [])];
    const H = 360 + list.length * 94, p = this.window(600, H, title), calm = loadSettings().reduceMotion; sfx(this, 'mh_sfx_discover', 0.7);
    p.add(fitText(this.txt(0, -H / 2 + 122, line, 25, CSS.shadow).setOrigin(0.5), { w: 520, h: 72, wrap: true }));
    list.forEach((l, i) => {
      const y = -H / 2 + 216 + i * 94, b = this.prize(-250, y - 41, 500, 82);
      const im = this.add.image(-196, y, l.key, l.frame), z = l.size / Math.max(im.width, im.height); im.setScale(calm ? z : 0); p.add([b, im, fitText(this.txt(-136, y, l.text, 28).setOrigin(0, 0.5), { w: 366, h: 60, wrap: true })]); if (!calm) this.tweens.add({ targets: im, scale: z, delay: 160 + i * 150, duration: 320, ease: 'Back.Out' });
    });
    p.add(makeButton(this, 0, H / 2 - 76, 300, 86, tr('Lovely!'), () => { this.tap(); this.close(); }, true, 34)); this.audit('island gift');
  }
  private fish(): void {
    if (this.tip('fishing', () => this.fish())) return;
    const p = this.window(FISHING_W, FISHING_H, tr('Fishing')), m = game.state.mochi[this.isle.leadId];
    this.play = fishing(this, p, {
      txt: (x, y, s, size, color, font) => this.txt(x, y, s, size, color, font), tap: this.tap, calm: loadSettings().reduceMotion, night: isNight(hourAt(game.state.clock.simNow)), lucky: luckyFloat(game.state), swimmer: m?.biome === 'tide_lagoon' || m?.biome === 'petal_creek',
      cast: () => { const f = castLine(game.state); game.save(); return f; }, lose: () => { loseFish(game.state); game.save(); }, land: () => { const r = landFish(game.state); game.commit(); game.save(); this.isle.changed(); return r; }, kinds: () => fishKinds(game.state), close: () => this.close(),
    });
  }
  /** The signpost to the other places. */
  private sign(): void { this.signPost('isle', 'beach', id => { this.close(); void this.isle.leave({ area: id }); }, eggGoals(game.state, 'isle')); }

  // ---------------------------------------------------------------- pause
  /** Android Back and Esc: closes one thing at a time. */
  handleBack(): boolean { if (this.mover) this.endMove(); else if (this.modal) { const g = this.play; this.close(); if (g) this.isle.changed(); } else this.openPause(); return true; }
  protected openPause(): void {
    const p = this.window(560, 560, tr('Paused')), go = (y: number, label: string, fn: () => void, main = false) => p.add(makeButton(this, 0, y, 430, 78, label, () => { this.tap(); fn(); }, main, 28));
    go(-150, tr('Keep going'), () => this.close(), true); go(-56, tr('Move the joystick'), () => this.moveStick());
    go(38, tr('Adventure map'), () => { this.close(); void this.isle.leave(true); }); go(132, tr('Go home'), () => { this.close(); void this.isle.leave(); });
    p.add(fitText(this.txt(0, 222, tr('Everything you did here stays, for good.'), 20, CSS.shadow).setOrigin(0.5), { w: 480, h: 50, wrap: true }));
  }
}
