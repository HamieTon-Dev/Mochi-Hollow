import test from 'node:test';
import assert from 'node:assert/strict';
import { appleDrive, type AppleCloud } from '../src/game/appleDrive.ts';
import { CloudSync } from '../src/game/cloudSync.ts';
import { newGame, type GameState } from '../src/game/economy.ts';
import { memoryStorage, unpackSave } from '../src/game/save.ts';

/** One iCloud account, as its key-value storage behaves: the last writer wins and nobody is told why. */
class ICloud { server = ''; }
/** The plugin on one device. Until iCloud has been reached once, the device has nothing; what it wrote before is then dropped. */
class Phone implements AppleCloud {
  online = true; local = ''; private dirty = false; private reached = false; private hear: (() => void)[] = [];
  /** When this device and iCloud both changed: does iCloud's value stay? */
  serverWins = false; usable = true; account = 0;
  cloud: ICloud; constructor(cloud: ICloud) { this.cloud = cloud; }
  async status() { return this.usable ? { state: 'in' as const, player: `icloud-${this.account}` } : { state: 'off' as const }; }
  async read() { this.reach(); return { data: this.local }; }
  async write(o: { data: string }) { if (!this.usable) return { kept: false }; this.local = o.data; this.dirty = true; this.reach(); return { kept: true, size: o.data.length }; }
  addListener(_e: 'changed', fn: (e: { reason?: string }) => void) { this.hear.push(() => fn({ reason: 'save' })); }
  /** What iCloud does in the background whenever the device is online. */
  reach(): void {
    if (!this.online) return;
    const c = this.cloud, before = this.local;
    if (!this.reached) { this.reached = true; if (c.server) { this.local = c.server; this.dirty = false; } }
    if (this.dirty && !(this.serverWins && c.server !== this.seenServer)) c.server = this.local; else this.local = c.server || this.local;
    this.dirty = false; this.seenServer = c.server;
    if (this.local !== before) for (const f of this.hear) f();
  }
  private seenServer = '';
}
let n = 0;
function device(cloud: ICloud, state: GameState = newGame(1000 + n)) {
  const store = memoryStorage(), phone = new Phone(cloud), drive = appleDrive(phone, store, () => `dev${++n}`);
  const me = { state, wall: 2000, store, phone, drive, adopted: 0, heard: 0, sync: null as unknown as CloudSync };
  me.sync = new CloudSync(drive, store, { state: () => me.state, wall: () => me.wall, adopt: s => { me.state = s; me.adopted++; }, commit: () => {} }, () => `id${++n}`);
  drive.watch?.(() => { me.heard++; });
  return me;
}
const play = (s: GameState, eggs = 1) => { s.stats.eggsHatched += eggs; };
const inCloud = (c: ICloud) => unpackSave(JSON.parse(JSON.parse(c.server).d).save) as GameState;

test('iCloud: a played game is saved, and a new phone gets it without being asked', async () => {
  const cloud = new ICloud(), a = device(cloud);
  assert.equal(a.sync.kind, 'apple'); assert.equal(a.sync.name, 'iCloud');
  assert.equal(await a.sync.sync(), 'ok'); assert.equal(cloud.server, '', 'a game nobody has played is not written');
  play(a.state, 5); assert.equal(await a.sync.sync(), 'ok');
  assert.equal(inCloud(cloud).stats.eggsHatched, 5);
  const b = device(cloud);                     // the same account on a new phone, nothing played yet
  assert.equal(await b.sync.sync(), 'ok'); assert.equal(b.adopted, 1); assert.equal(b.state.stats.eggsHatched, 5);
  assert.equal(b.sync.choice, null);
});

test('iCloud: a new phone that starts before iCloud answers never writes over the real save', async () => {
  const cloud = new ICloud(), a = device(cloud); play(a.state, 9); await a.sync.sync();
  const b = device(cloud); b.phone.online = false;          // first start without internet
  assert.equal(await b.sync.sync(), 'ok'); assert.equal(b.phone.local, '', 'the untouched game stays out of iCloud');
  b.phone.online = true; b.phone.reach();                    // iCloud brings the save and says so
  assert.equal(b.heard, 1);
  assert.equal(await b.sync.sync(), 'ok'); assert.equal(b.state.stats.eggsHatched, 9); assert.equal(inCloud(cloud).stats.eggsHatched, 9);
});

test('iCloud: played offline on a new phone, then iCloud brings another game: the player chooses, nothing is dropped', async () => {
  const cloud = new ICloud(), a = device(cloud); play(a.state, 9); await a.sync.sync();
  const b = device(cloud); b.phone.online = false; play(b.state, 2);
  assert.equal(await b.sync.sync(), 'ok');                   // written on the device only
  b.phone.online = true; b.phone.reach();                    // the first download drops what the device wrote
  assert.equal(inCloud(cloud).stats.eggsHatched, 9, 'the save in iCloud is untouched');
  assert.equal(await b.sync.sync(), 'ask'); assert.equal(b.sync.choice?.cloud.stats.eggsHatched, 9); assert.equal(b.state.stats.eggsHatched, 2);
  assert.equal(await b.sync.choose('cloud'), 'ok'); assert.equal(b.state.stats.eggsHatched, 9);
  // asked once: a later save of the other device comes in quietly
  play(a.state, 1); await a.sync.sync();
  b.phone.reach(); assert.equal(await b.sync.sync(), 'ok'); assert.equal(b.state.stats.eggsHatched, 10); assert.equal(b.sync.choice, null);
});

test('iCloud: two devices taking turns never see a question', async () => {
  const cloud = new ICloud(), a = device(cloud), b = device(cloud);
  play(a.state, 3); await a.sync.sync();
  assert.equal(await b.sync.sync(), 'ok'); assert.equal(b.state.stats.eggsHatched, 3);
  for (let i = 0; i < 60; i++) {                             // far more turns than the save remembers by name
    const [x, y] = i % 2 ? [a, b] : [b, a];
    play(x.state); assert.equal(await x.sync.sync(), 'ok');
    y.phone.reach(); assert.equal(await y.sync.sync(), 'ok'); assert.equal(y.state.stats.eggsHatched, x.state.stats.eggsHatched);
  }
  assert.equal(a.sync.choice, null); assert.equal(b.sync.choice, null); assert.equal(inCloud(cloud).stats.eggsHatched, 63);
});

for (const serverWins of [false, true]) {
  test(`iCloud: both devices played apart and ${serverWins ? 'iCloud keeps its own' : 'the returning device overwrites iCloud'}: exactly one of them asks`, async () => {
    const cloud = new ICloud(), a = device(cloud), b = device(cloud);
    play(a.state, 3); await a.sync.sync(); await b.sync.sync();
    a.phone.online = false; a.phone.serverWins = serverWins; play(a.state, 10); await a.sync.sync();   // A: 13 eggs, waiting on the device
    play(b.state, 1); assert.equal(await b.sync.sync(), 'ok');                                          // B: 4 eggs, in iCloud
    const taken = new Map([[a, a.adopted], [b, b.adopted]]);
    a.phone.online = true; a.phone.reach(); a.phone.serverWins = false;
    const ra = await a.sync.sync(); b.phone.reach(); const rb = await b.sync.sync();
    assert.deepEqual([ra, rb].sort(), ['ask', 'ok']);
    const asked = ra === 'ask' ? a : b, other = ra === 'ask' ? b : a;
    assert.equal(asked === a, serverWins, 'the device whose save was replaced is the one that asks');
    assert.equal(asked.adopted, taken.get(asked), 'nothing was taken before the player answered');
    assert.equal(asked.sync.choice?.cloud.stats.eggsHatched, other.state.stats.eggsHatched);
    // keeping the device's own game writes it over the other; that device then follows without a question
    assert.equal(await asked.sync.choose('here'), 'ok');
    other.phone.reach(); assert.equal(await other.sync.sync(), 'ok'); assert.equal(other.state.stats.eggsHatched, asked.state.stats.eggsHatched);
    assert.equal(other.sync.choice, null); assert.equal(inCloud(cloud).stats.eggsHatched, asked.state.stats.eggsHatched);
  });
}

test('iCloud: a save that holds nothing new is not written again; one more egg is', async () => {
  const cloud = new ICloud(), a = device(cloud); play(a.state, 3); await a.sync.sync();
  const first = cloud.server; a.wall += 600;
  assert.equal(await a.sync.sync(), 'ok'); assert.equal(cloud.server, first); assert.equal(a.sync.savedAt, a.wall, 'the cloud is known to be up to date');
  play(a.state); assert.equal(await a.sync.sync(), 'ok'); assert.notEqual(cloud.server, first); assert.equal(inCloud(cloud).stats.eggsHatched, 4);
});

test('iCloud: the player kept one game, but the other device had played on meanwhile: it asks too', async () => {
  const cloud = new ICloud(), a = device(cloud), b = device(cloud);
  play(a.state, 3); await a.sync.sync(); await b.sync.sync();
  a.phone.online = false; a.phone.serverWins = true; play(a.state, 10); await a.sync.sync();
  play(b.state, 1); await b.sync.sync();
  a.phone.online = true; a.phone.reach(); a.phone.serverWins = false;
  assert.equal(await a.sync.sync(), 'ask');                       // A sees B's 4 eggs
  play(b.state, 2); assert.equal(await b.sync.sync(), 'ok');      // B goes on to 6 eggs before A answers
  assert.equal(await a.sync.choose('here'), 'ok');                // A keeps its 13 eggs, never having seen the 6
  b.phone.reach(); assert.equal(await b.sync.sync(), 'ask'); assert.equal(b.state.stats.eggsHatched, 6); assert.equal(b.sync.choice?.cloud.stats.eggsHatched, 13);
});

test('iCloud: a save of a later version is left alone; a build without iCloud says off', async () => {
  const cloud = new ICloud(), a = device(cloud); play(a.state);
  cloud.server = JSON.stringify({ w: 2, c: {}, d: 'future' });
  assert.equal(await a.sync.sync(), 'newer'); assert.equal(JSON.parse(cloud.server).w, 2);
  cloud.server = 'not a save'; a.phone.reach();              // damaged text may be replaced
  assert.equal(await a.sync.sync(), 'ok'); assert.equal(inCloud(cloud).stats.eggsHatched, 1);
  const b = device(new ICloud()); b.phone.usable = false; play(b.state);
  assert.equal(await b.sync.sync(), 'off');
});

test('iCloud: another Apple Account on the device is a different player', async () => {
  const mine = new ICloud(), a = device(mine); play(a.state, 7); await a.sync.sync();
  const theirs = new ICloud(), other = device(theirs); play(other.state, 2); await other.sync.sync();
  a.phone.cloud = theirs; a.phone.account = 1; a.phone.local = theirs.server;   // signed in as somebody else
  assert.equal(await a.sync.sync(), 'ask', 'two games with progress: the player chooses');
  assert.equal(a.state.stats.eggsHatched, 7); assert.equal(inCloud(theirs).stats.eggsHatched, 2);
});
