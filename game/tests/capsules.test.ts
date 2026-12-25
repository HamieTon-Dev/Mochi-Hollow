import test from 'node:test';
import assert from 'node:assert/strict';
import { CAPSULES } from '../src/data/capsules.ts';
import { capsuleFree, capsuleWait, turnCapsule } from '../src/game/capsules.ts';
import { MIN_COINS_PER_MINUTE } from '../src/data/goals.ts';
import { advance, incomePerHour, newGame, SAVE_VERSION } from '../src/game/economy.ts';
import { creditBought } from '../src/game/ledger.ts';
import { memoryStorage, migrate, readSave, validate, writeSave } from '../src/game/save.ts';
const T0 = 1_700_000_000_000, B = 'sprout_meadow';

test('five free turns every 3 hours, then earned Crystals only', () => {
  const s = newGame(T0); s.ledger.wallet.crystals = 0; assert.equal(capsuleFree(s), 5); assert.equal(capsuleWait(s), 0);
  for (let left = 4; left >= 0; left--) { assert.ok(turnCapsule(s, B, 'free').ok); assert.equal(capsuleFree(s), left); }
  assert.equal(capsuleWait(s), CAPSULES.freeEverySec); assert.deepEqual(turnCapsule(s, B, 'free'), { ok: false, why: 'No free turns left right now' });
  s.ledger.wallet.crystals = 0; creditBought(s.ledger, 50); assert.deepEqual(turnCapsule(s, B, 'crystals'), { ok: false, why: 'Not enough earned Crystals' }); assert.equal(s.caps.turns, 5);
  s.ledger.wallet.crystals = 50 + CAPSULES.turnCrystals; const r = turnCapsule(s, B, 'crystals'); assert.ok(r.ok); assert.equal(s.ledger.wallet.crystals, 50 + (r.ok ? r.got.crystals : 0));
  advance(s, s.clock.simNow + CAPSULES.freeEverySec - 1); assert.equal(capsuleWait(s), 1); assert.equal(capsuleFree(s), 0); advance(s, s.clock.simNow + 1); assert.equal(capsuleFree(s), 5);
  assert.equal(turnCapsule(s, 'nowhere', 'free').ok, false);
});
test('every prize is given at once and stays inside the owner\'s ranges', () => {
  const s = newGame(T0), N = 20000, seen: Record<string, number> = {}; let gems = 0, eggs = 0, forged = 0, big = 0, since = 0; const gaps: number[] = []; s.ledger.wallet.crystals = 1e9;
  assert.ok(Math.abs(Object.values(CAPSULES.odds).reduce((a, b) => a + b, 0) - 1) < 1e-9); assert.ok(Math.abs(CAPSULES.eggOdds.reduce((a, b) => a + b, 0) - 1) < 1e-3);
  for (let i = 0; i < N; i++) {
    const c = s.ledger.wallet.coins, f = s.fruit.common, g = s.fruit.gold, pantry = { ...s.kitchen.pantry }; s.eggs.length = 0;
    const r = turnCapsule(s, B, 'crystals'); assert.ok(r.ok); if (!r.ok) return; const o = r.got; since++; if (o.eggs.some(t => t >= 6 && t < 12)) { gaps.push(since); since = 0; } assert.ok(since < 20, 'never 20 turns without'); seen[o.kind] = (seen[o.kind] ?? 0) + 1;
    assert.equal(s.ledger.wallet.coins, c + o.coins); assert.equal(s.fruit.common, f + o.fruit); assert.equal(s.fruit.gold, g + o.gold); assert.equal(s.eggs.length, o.eggs.length);
    if (o.kind === 'eggs') { assert.ok(o.eggs.length >= 3 && o.eggs.length <= 7); eggs += o.eggs.length; forged += o.eggs.filter(t => t >= 6 && t < 12).length; }
    if (o.kind === 'pantry') { assert.ok(o.n >= 10 && o.n <= 180); if (o.n > 170) big++; assert.equal(s.kitchen.pantry[o.item], (pantry[o.item] ?? 0) + o.n); assert.equal(pantry[o.item] ?? 0, Math.min(...['berry', 'petal', 'wheat', 'honey', 'sugar'].map(k => pantry[k] ?? 0))); }
    if (o.kind === 'crystals') { assert.ok(o.crystals >= 1 && o.crystals <= 15); gems += o.crystals; }
    if (o.kind === 'coins') assert.ok(o.coins >= Math.max(MIN_COINS_PER_MINUTE * 30, Math.round(incomePerHour(s) / 2)) && o.coins <= Math.max(MIN_COINS_PER_MINUTE * 120, Math.round(incomePerHour(s) * 2))); if (o.kind === 'fruit') assert.ok(o.fruit + o.gold > 0);
  }
  for (const [k, p] of Object.entries(CAPSULES.odds)) assert.ok(Math.abs(seen[k] / N - p) < 0.05, k);
  assert.ok(gems / N < CAPSULES.turnCrystals * 0.25, 'turning is never a way to earn Crystals'); assert.ok(big > 0);
  const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length; assert.ok(mean > 12 && mean < 17, `${mean}`); assert.ok(Math.max(...gaps) <= 20);
  console.log('turns between Forged or rarer: mean', mean.toFixed(1), 'longest', Math.max(...gaps)); console.log('per turn: Crystals back', (gems / N).toFixed(2), 'eggs', (eggs / N).toFixed(2), 'Forged or rarer', (forged / N).toFixed(4));
});
test('the save keeps the timer; older saves get a free turn', () => {
  const s = newGame(T0); turnCapsule(s, B, 'free'); const store = memoryStorage(); writeSave(store, s, T0); const back = readSave(store, T0).state; assert.deepEqual(back.caps, s.caps); assert.deepEqual(validate(back), []);
  const old = JSON.parse(JSON.stringify(newGame(T0))); delete old.caps; old.version = 16; const up = migrate(old); assert.equal(up.version, SAVE_VERSION); assert.ok(capsuleFree(up)); assert.deepEqual(validate(up), []);
});
