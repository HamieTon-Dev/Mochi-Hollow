import test from 'node:test';
import assert from 'node:assert/strict';
import { CloudSync, isFresh, playMark, type CloudDrive } from '../src/game/cloudSync.ts';
import { advance, newGame, SAVE_VERSION, type GameState } from '../src/game/economy.ts';
import { checksum, memoryStorage, packSave, unpackSave } from '../src/game/save.ts';
import { grantPurchase } from '../src/game/purchases.ts';

/** One cloud account. A device that is offline keeps what it wrote, and hears of a conflict later, as with Google. */
class Account { data = ''; }
class Drive implements CloudDrive {
  online = true; in = true; player = 'p1'; private waiting: string | null = null; private seen = '';
  a: Account; constructor(a: Account) { this.a = a; }
  async status() { return this.in ? { state: 'in' as const, player: this.player } : { state: 'out' as const }; }
  signIn() { this.in = true; return this.status(); }
  async load() {
    if (!this.online) return { data: this.waiting ?? this.seen, conflict: false };
    let conflict = false;
    if (this.waiting !== null) { if (this.a.data === this.seen) this.a.data = this.waiting; else conflict = true; this.waiting = null; }
    this.seen = this.a.data; return { data: this.seen, conflict };
  }
  async store(d: string) { if (this.online) this.a.data = this.seen = d; else this.waiting = d; return { conflict: false }; }
}
let n = 0;
function device(a: Account, state = newGame(1000 + n)) {
  const store = memoryStorage(), drive = new Drive(a), me = { state, wall: 2000, store, drive, adopted: 0, sync: null as unknown as CloudSync };
  me.sync = new CloudSync(drive, store, { state: () => me.state, wall: () => me.wall, adopt: s => { me.state = s; me.adopted++; }, commit: () => {} }, () => `id${++n}`);
  return me;
}
const play = (s: GameState, eggs = 1) => { s.stats.eggsHatched += eggs; };
const inCloud = (a: Account) => unpackSave(JSON.parse(a.data).save) as GameState;

test('cloud: phone and PC take turns without any question', async () => {
  const a = new Account(), phone = device(a), pc = device(a);
  play(phone.state, 5); assert.equal(await phone.sync.sync(), 'ok');
  assert.equal(await pc.sync.sync(), 'ok'); assert.equal(pc.state.stats.eggsHatched, 5); assert.equal(pc.adopted, 1);
  play(pc.state); await pc.sync.sync(); await phone.sync.sync(); assert.equal(phone.state.stats.eggsHatched, 6);
  play(phone.state); await phone.sync.sync(); await pc.sync.sync(); assert.equal(pc.state.stats.eggsHatched, 7);
  assert.ok(phone.store.get('mh_save_before_cloud'), 'the replaced save stays on the device');
});

test('cloud: time passing alone is not progress', async () => {
  const a = new Account(), phone = device(a), pc = device(a);
  play(phone.state); await phone.sync.sync(); await pc.sync.sync();
  play(phone.state); await phone.sync.sync();
  const before = playMark(pc.state); advance(pc.state, 3600); assert.equal(playMark(pc.state), before);
  assert.equal(await pc.sync.sync(), 'ok'); assert.equal(pc.state.stats.eggsHatched, 2);
});

test('cloud: both played apart: the player chooses, nothing changes before that', async () => {
  for (const which of ['here', 'cloud'] as const) {
    const a = new Account(), phone = device(a), pc = device(a);
    play(phone.state, 5); await phone.sync.sync(); await pc.sync.sync();
    play(phone.state, 10); await phone.sync.sync(); play(pc.state, 1);
    const cloud = a.data; assert.equal(await pc.sync.sync(), 'ask'); assert.equal(await pc.sync.sync(), 'ask');
    assert.equal(a.data, cloud); assert.equal(pc.state.stats.eggsHatched, 6); assert.equal(pc.sync.choice!.cloud.stats.eggsHatched, 15);
    assert.equal(await pc.sync.choose(which), 'ok'); assert.equal(pc.sync.choice, null);
    const want = which === 'here' ? 6 : 15; assert.equal(pc.state.stats.eggsHatched, want);
    await pc.sync.sync(); assert.equal(inCloud(a).stats.eggsHatched, want);
    assert.equal(await phone.sync.sync(), 'ok'); assert.equal(phone.state.stats.eggsHatched, want);
  }
});

test('cloud: progress made offline is never lost silently', async () => {
  const a = new Account(), phone = device(a), pc = device(a);
  play(phone.state, 5); await phone.sync.sync(); await pc.sync.sync();
  phone.drive.online = false; play(phone.state, 3); assert.equal(await phone.sync.sync(), 'ok');
  play(pc.state, 1); await pc.sync.sync();
  phone.drive.online = true; assert.equal(await phone.sync.sync(), 'ask'); assert.equal(phone.state.stats.eggsHatched, 8);
  // closed without an answer: asked again after a restart
  const again = new CloudSync(phone.drive, phone.store, { state: () => phone.state, wall: () => 1, adopt: () => {}, commit: () => {} }); assert.equal(await again.sync(), 'ask');
  // alone offline: no question at all
  const b = new Account(), solo = device(b); play(solo.state); await solo.sync.sync(); solo.drive.online = false; play(solo.state); await solo.sync.sync(); play(solo.state); await solo.sync.sync();
  solo.drive.online = true; assert.equal(await solo.sync.sync(), 'ok'); assert.equal(inCloud(b).stats.eggsHatched, 3);
});

test('cloud: an old game and a first sign-in', async () => {
  const a = new Account(), phone = device(a), pc = device(a);
  play(phone.state, 9); await phone.sync.sync(); play(pc.state, 2); assert.equal(await pc.sync.sync(), 'ask');
  const b = new Account(), empty = device(b), old = device(b);
  assert.ok(isFresh(empty.state)); await empty.sync.sync(); play(old.state, 4); assert.equal(await old.sync.sync(), 'ok'); assert.equal(inCloud(b).stats.eggsHatched, 4);
  // another person signs in on the same device: never taken for the same story
  const c = new Account(); play(device(c).state); const guest = device(c); play(guest.state); await guest.sync.sync(); guest.drive.player = 'p2'; play(phone.state); guest.drive.a = a; assert.equal(await guest.sync.sync(), 'ask');
});

test('cloud: paid Crystals survive whichever save is kept, once', async () => {
  for (const which of ['here', 'cloud'] as const) {
    const a = new Account(), phone = device(a), pc = device(a);
    play(phone.state); await phone.sync.sync(); await pc.sync.sync();
    const start = phone.state.ledger.wallet.crystals;
    const buy = (d: ReturnType<typeof device>, token: string) => { grantPurchase(d.state, 'crystals_150', token); d.sync.bought({ id: 'crystals_150', token, quantity: 1 }); };
    buy(phone, 'A'); const got = phone.state.ledger.wallet.crystals - start; assert.ok(got > 0);
    await phone.sync.sync(); buy(pc, 'B'); assert.equal(await pc.sync.sync(), 'ask'); await pc.sync.choose(which);
    assert.equal(pc.state.ledger.wallet.crystals, start + 2 * got);
    await pc.sync.sync(); await phone.sync.sync(); await phone.sync.sync(); assert.equal(phone.state.ledger.wallet.crystals, start + 2 * got);
  }
});

test('cloud: signed out, no internet, damaged and newer saves do no harm', async () => {
  const a = new Account(), d = device(a); play(d.state);
  d.drive.in = false; assert.equal(await d.sync.sync(), 'out'); assert.equal(a.data, '');
  await d.sync.signIn(); assert.equal(d.sync.state, 'ok'); assert.ok(a.data);
  d.drive.load = async () => { throw new Error('no internet'); }; assert.equal(await d.sync.sync(), 'failed');
  const b = new Account(), e = device(b); play(e.state); b.data = '{"v":1,"id":"x"'; assert.equal(await e.sync.sync(), 'ok'); assert.equal(inCloud(b).stats.eggsHatched, 1);
  const env = JSON.parse(b.data), data = JSON.stringify({ ...newGame(1), version: SAVE_VERSION + 1 });
  env.id = 'later'; env.save = JSON.stringify({ v: SAVE_VERSION + 1, savedAt: 1, sum: checksum(data), data }); const later = b.data = JSON.stringify(env);
  assert.equal(await e.sync.sync(), 'newer'); assert.equal(b.data, later, 'a save from a newer game is never written over');
  b.data = '{"v":2}'; assert.equal(await e.sync.sync(), 'newer'); assert.equal(b.data, '{"v":2}');
  assert.equal((unpackSave(packSave(e.state, 5)) as GameState).stats.eggsHatched, 1);
});
