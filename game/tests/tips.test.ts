// First-time cards (owner, 2026-12-21): one for every feature, once, when it first opens.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { TIPS } from '../src/data/tips.ts';
import { newGame, type GameState } from '../src/game/economy.ts';
import { migrate, validate } from '../src/game/save.ts';
import { markTip, resetTips, stopTips, TIP_IDS, tipDue, tipNews } from '../src/game/tips.ts';

const kept = (s: GameState): GameState => { const b = migrate(JSON.parse(JSON.stringify(s))); assert.deepEqual(validate(b), []); return b; };
test('tips: short pages that fit their card, and each card is asked for somewhere in the game', () => {
  const src = ['scenes/HudScene.ts', 'scenes/IsleHud.ts', 'scenes/LandHud.ts', 'scenes/AdvMapScene.ts', 'game/tips.ts'].map(f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8')).join('\n');
  for (const id of TIP_IDS) { const t = TIPS[id]; assert.ok(t.title.length <= 32, id); assert.ok(t.pages.length >= 1 && t.pages.length <= 4, id); for (const p of t.pages) assert.ok(p.length > 20 && p.length <= 300 && !/undefined|NaN|\$\{|Mochis\b(?!")/.test(p), `${id}: ${p}`); assert.ok(src.split(`'${id}'`).length > 1, `${id} is never shown`); }
});
test('tips: a new game gets the welcome first and everything else as it opens, once, also after loading', () => {
  let s = newGame(5e6, 1); assert.equal(tipNews(s), 'welcome'); markTip(s, 'welcome'); s = kept(s); assert.equal(tipNews(s), null); s.stats.eggsHatched = 1; assert.equal(tipNews(s), 'buttons'); markTip(s, 'buttons'); assert.equal(tipNews(s), null);
  assert.ok(tipDue(s, 'hatchery')); markTip(s, 'hatchery'); s = kept(s); assert.equal(tipDue(s, 'hatchery'), false); s.adv.done = 1; assert.equal(tipNews(s), 'advmode'); s.stats.eggsHatched = 50; assert.ok(tipDue(s, 'map'), 'growing never marks a card as read');
});
test('tips: an older save is told only what is new to it; no more tips, and all of them again', () => {
  let s = newGame(5e6, 2); s.stats.eggsHatched = 40; assert.equal(tipNews(s), null); assert.equal(tipDue(s, 'hatchery'), false); assert.ok(tipDue(s, 'cards')); assert.ok(tipDue(s, 'pack')); assert.ok(tipDue(s, 'again'));
  stopTips(s); s = kept(s); for (const id of TIP_IDS) assert.equal(tipDue(s, id), false); resetTips(s); s = kept(s); for (const id of TIP_IDS) assert.ok(tipDue(s, id), id); assert.equal(tipNews(s), 'welcome');
});
