// Reward ads: limits, countdown, once-only rewards, save migration.
import { test } from 'node:test';
import { warm } from './helpers.ts';
import assert from 'node:assert/strict';
import {
  adReward, adStatus, advance, beginAd, claim, grantAd, incomePerHour, newGame, syncToWall, SAVE_VERSION, type GameState,
} from '../src/game/economy.ts';
import { memoryStorage, migrate, readSave, validate, writeSave } from '../src/game/save.ts';
import { ADS, START } from '../src/data/economy.ts';
import { speciesFor } from '../src/data/roster.ts';
import { AdRunner, countdown, type AdResult } from '../src/core/ads.ts';

const B = 'sprout_meadow', T0 = 1000;
const fresh = (): GameState => newGame(T0, 42);
const watch = (s: GameState) => { const o = beginAd(s); return !!o && grantAd(s, o).ok; };
const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x));
function withMochi(): GameState {
  const s = fresh();
  warm(s, B, 0); advance(s, s.biomes[B].hatchery.slots[0]!.readyAt); claim(s, B, 0);
  return s;
}

test('ads: the owner limits are 3 ads and 25 minutes', () => {
  assert.equal(ADS.perRound, 3); assert.equal(ADS.waitSec, 1500);
});

test('ads: three pay out, the fourth is refused and changes nothing', () => {
  const s = fresh(), coins = s.ledger.wallet.coins;
  for (const left of [3, 2, 1]) { assert.deepEqual(adStatus(s), { left, wait: 0 }); assert.equal(watch(s), true); }
  assert.deepEqual(adStatus(s), { left: 0, wait: ADS.waitSec });
  assert.equal(s.ledger.wallet.coins, coins + 3 * ADS.minCoins); assert.equal(s.ledger.wallet.crystals, START.crystals + 3 * ADS.crystals);
  const before = copy(s);
  assert.equal(beginAd(s), null);
  assert.equal(grantAd(s, { txn: `ad_${s.createdAt}_4`, coins: 1, crystals: 1 }).ok, false);
  assert.deepEqual(s, before);
});

test('ads: the wait starts at the third ad and restores all three', () => {
  const s = fresh();
  watch(s); advance(s, T0 + 600); watch(s); advance(s, T0 + 5000);
  assert.equal(adStatus(s).left, 1);               // no wait while the round is open
  watch(s);
  assert.equal(s.ads.readyAt, T0 + 5000 + ADS.waitSec);
  advance(s, T0 + 5000 + ADS.waitSec - 1); assert.deepEqual(adStatus(s), { left: 0, wait: 1 });
  advance(s, T0 + 5000 + ADS.waitSec); assert.deepEqual(adStatus(s), { left: 3, wait: 0 });
  assert.equal(watch(s), true); assert.equal(adStatus(s).left, 2); assert.equal(s.ads.readyAt, null);
});

test('ads: the countdown follows the game clock: offline time counts, a rewound clock does not help', () => {
  const s = fresh(); for (let i = 0; i < 3; i++) watch(s);
  syncToWall(s, T0 - 9999); assert.equal(adStatus(s).wait, ADS.waitSec);
  const store = memoryStorage(); writeSave(store, s, T0);
  const { state, source } = readSave(store, T0 + 600); assert.equal(source, 'main');
  syncToWall(state, T0 + 600, true); assert.deepEqual(adStatus(state), { left: 0, wait: ADS.waitSec - 600 });
  syncToWall(state, T0 + ADS.waitSec, true); assert.equal(adStatus(state).left, 3);
});

test('ads: the reward is 5 minutes of total income with a floor', () => {
  const s = withMochi();
  assert.equal(adReward(fresh()).coins, ADS.minCoins);
  for (const st of Object.values(s.biomes[B].stations)) if (st.level) st.level = 40;
  assert.ok(incomePerHour(s) / 12 > ADS.minCoins);
  assert.equal(adReward(s).coins, Math.round(incomePerHour(s) / 12)); assert.equal(adReward(s).crystals, 1);
});

test('ads: one offer pays once, also when two were opened together', () => {
  const s = fresh(), a = beginAd(s)!, b = beginAd(s)!;
  assert.equal(grantAd(s, a).ok, true);
  const before = copy(s);
  assert.equal(grantAd(s, a).ok, false); assert.equal(grantAd(s, b).ok, false);
  assert.deepEqual(s, before);
});

test('ads: closed, failed and broken ads give nothing and use no ad', async () => {
  const s = fresh(), before = copy(s), run = new AdRunner();
  const go = (show: () => Promise<AdResult>) => run.run({ show }, () => beginAd(s), o => grantAd(s, o).ok);
  assert.equal((await go(async () => 'closed')).result, 'closed');
  assert.equal((await go(async () => 'failed')).result, 'failed');
  assert.equal((await go(async () => { throw new Error('no ad'); })).result, 'failed');
  assert.deepEqual(s, before); assert.equal(run.busy, false);
  assert.equal((await go(async () => 'finished')).result, 'granted'); assert.equal(adStatus(s).left, 2);
});

test('ads: a double tap starts one ad and nothing is paid before it finishes', async () => {
  const s = fresh(), run = new AdRunner(); let shown = 0, end!: (r: AdResult) => void;
  const go = () => run.run({ show: () => { shown++; return new Promise<AdResult>(r => { end = r; }); } }, () => beginAd(s), o => grantAd(s, o).ok);
  const first = go(), second = go();
  assert.equal((await second).result, 'busy'); assert.equal(shown, 1); assert.equal(s.ledger.wallet.crystals, START.crystals);
  end('finished'); end('finished');
  assert.equal((await first).result, 'granted'); assert.equal(s.ledger.wallet.crystals, START.crystals + 1);
});

test('ads: availability is checked again when the ad ends', async () => {
  const s = fresh(), run = new AdRunner();
  const out = await run.run({ show: async () => { for (let i = 0; i < 3; i++) watch(s); return 'finished'; } }, () => beginAd(s), o => grantAd(s, o).ok);
  assert.equal(out.result, 'unavailable'); assert.equal(s.ledger.wallet.crystals, START.crystals + 3);
});

test('ads: countdown text', () => {
  assert.equal(countdown(1500), '25:00'); assert.equal(countdown(1498.2), '24:59'); assert.equal(countdown(5), '0:05'); assert.equal(countdown(-1), '0:00');
});

test('migration v6 -> v7 adds ads, redraws stand-ins and keeps everything else', () => {
  const s = withMochi();
  warm(s, B, 0);
  // a Mochi and an egg in Petal Creek too: whatever its roster holds today, the result must match speciesFor
  const m0 = Object.values(s.mochi)[0], sp = speciesFor('petal_creek', 0, 4);
  s.biomes.petal_creek.unlocked = true;
  s.mochi.m_x = { ...copy(m0), uid: 'm_x', biome: 'petal_creek', tier: 0, index: 4, speciesId: sp.id, name: sp.name, home: null };
  s.biomes.petal_creek.hatchery.slots[0] = { id: 'inc_y', tier: 0, index: 4, speciesId: sp.id, seed: 1, startedAt: 1, readyAt: 2 };
  const old = copy(s) as unknown as Record<string, unknown> & GameState;
  old.version = 6; delete (old as { ads?: unknown }).ads;
  for (const m of Object.values(old.mochi)) { m.speciesId = `${m.biome}.t00.placeholder`; m.name = 'Bubblefin'; }
  for (const id of [B, 'petal_creek']) old.biomes[id].hatchery.slots[0]!.speciesId = `${id}.t00.placeholder`;
  const m = migrate(old);
  assert.equal(m.version, SAVE_VERSION); assert.deepEqual(m.ads, { used: 0, readyAt: null, watched: 0 });
  assert.deepEqual(m, s); assert.deepEqual(validate(m), []);
});

test('validate rejects broken ad state', () => {
  const bad = (ads: unknown) => validate({ ...fresh(), ads } as GameState).length > 0;
  assert.equal(bad({ used: 1, readyAt: null, watched: 1 }), false);
  for (const x of [undefined, null, { used: -1, readyAt: null, watched: 0 }, { used: 0, readyAt: 'soon', watched: 0 }, { used: 0, watched: 0 }, { used: 0, readyAt: null, watched: NaN }]) assert.equal(bad(x), true);
});
