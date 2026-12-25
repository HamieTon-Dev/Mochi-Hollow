// Friend codes: the rules of the friends server (src/game/friendsCore.ts), with a store in memory.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { activeText, cleanCode, CODE_LENGTH, ONLINE_MS, CODE_LETTERS, FRIEND_MAX, friendRequest, MemoryFriends, showCode } from '../src/game/friendsCore.ts';
import { BAG_DAY_MAX, BAG_EVERY, BAG_KEEP, HOUR } from '../src/game/friendsCore.ts';
import { coinBag, COIN_BAG_MINUTES, openCoinBag } from '../src/game/friendGifts.ts';
import { MIN_COINS_PER_MINUTE } from '../src/data/goals.ts';
import { incomePerHour } from '../src/game/economy.ts';
import { migrate, validate } from '../src/game/save.ts';
import { newGame } from '../src/game/economy.ts';

const who = (n: number) => ({ id: String(n).padStart(32, 'a'), key: String(n).padStart(48, 'b') });
const ok = (r: Awaited<ReturnType<typeof friendRequest>>) => { assert.equal(r.status, 200); return r.body as { code: string; friends: { code: string; seen: number }[]; requests: { code: string; seen: number }[]; sent: string[]; bags: { code: string; seen: number }[]; bagged: { code: string; seen: number }[]; opens: number }; };
const err = (r: Awaited<ReturnType<typeof friendRequest>>) => (r.body as { error: string }).error;

test('friends: a code is made once, kept, and only the right key gets in', async () => {
  const db = new MemoryFriends(), a = ok(await friendRequest(db, 'join', who(1), 10));
  assert.equal(a.code.length, CODE_LENGTH); assert.ok([...a.code].every(c => CODE_LETTERS.includes(c))); assert.deepEqual(a.friends, []);
  assert.equal(ok(await friendRequest(db, 'join', who(1), 20)).code, a.code);
  assert.equal(err(await friendRequest(db, 'join', { ...who(1), key: who(2).key }, 30)), 'key');
  assert.equal(err(await friendRequest(db, 'friends', who(9), 30)), 'key');   // never joined
  assert.equal(err(await friendRequest(db, 'join', { id: 'x', key: 'y' }, 30)), 'bad'); assert.equal(err(await friendRequest(db, 'nonsense', who(1), 30)), 'bad');
  assert.deepEqual(activeText(ONLINE_MS), { on: true, text: 'Online' }); assert.deepEqual(activeText(ONLINE_MS + 1), { on: false, text: 'Last active within 1 hour' }); assert.equal(activeText(3.2 * 3_600_000).text, 'Last active within 4 hours'); assert.equal(activeText(80 * 3_600_000).text, 'Last active 3 days ago');
  assert.equal(showCode('ABCDEFGH'), 'ABCD-EFGH'); assert.equal(cleanCode(' abcd-efgh '), 'ABCDEFGH');
});

test('friends: adding by code asks; the other says yes or no; removing ends it for both', async () => {
  const db = new MemoryFriends(), a = ok(await friendRequest(db, 'join', who(1), 10)), b = ok(await friendRequest(db, 'join', who(2), 11)), c = ok(await friendRequest(db, 'join', who(3), 11));
  assert.equal(err(await friendRequest(db, 'add', { ...who(1), code: a.code }, 12)), 'self'); assert.equal(err(await friendRequest(db, 'add', { ...who(1), code: 'ZZZZZZZZ' }, 12)), 'unknown');
  const typed = `${b.code.slice(0, 4).toLowerCase()}-${b.code.slice(4)}`;   // as a player types it
  const asked = ok(await friendRequest(db, 'add', { ...who(1), code: typed }, 50)); assert.deepEqual(asked.friends, []); assert.deepEqual(asked.sent, [b.code]);
  assert.deepEqual(ok(await friendRequest(db, 'add', { ...who(1), code: b.code }, 51)).sent, [b.code]);   // asking twice is one request
  const got = ok(await friendRequest(db, 'friends', who(2), 60)); assert.deepEqual(got.requests, [{ code: a.code, seen: 50 }]); assert.deepEqual(got.friends, []);
  assert.equal(err(await friendRequest(db, 'accept', { ...who(2), code: c.code }, 61)), 'gone');   // nobody can make themself a friend
  const yes = ok(await friendRequest(db, 'accept', { ...who(2), code: a.code }, 62)); assert.deepEqual(yes.friends.map(f => f.code), [a.code]); assert.deepEqual(yes.requests, []);
  const mine = ok(await friendRequest(db, 'friends', who(1), 63)); assert.deepEqual(mine.friends, [{ code: b.code, seen: 62 }]); assert.deepEqual(mine.sent, []);
  // two who ask each other are friends at once
  ok(await friendRequest(db, 'add', { ...who(1), code: c.code }, 70)); assert.deepEqual(ok(await friendRequest(db, 'add', { ...who(3), code: a.code }, 71)).friends.map(f => f.code), [a.code]);
  // no thanks, and taking a request back
  const d = ok(await friendRequest(db, 'join', who(4), 80)); ok(await friendRequest(db, 'add', { ...who(4), code: b.code }, 81));
  assert.deepEqual(ok(await friendRequest(db, 'decline', { ...who(2), code: d.code }, 82)).requests, []); assert.deepEqual(ok(await friendRequest(db, 'friends', who(4), 83)).sent, []);
  ok(await friendRequest(db, 'add', { ...who(4), code: b.code }, 84)); assert.deepEqual(ok(await friendRequest(db, 'decline', { ...who(4), code: b.code }, 85)).sent, []); assert.deepEqual(ok(await friendRequest(db, 'friends', who(2), 86)).requests, []);
  assert.deepEqual(ok(await friendRequest(db, 'remove', { ...who(2), code: a.code }, 90)).friends, []); assert.deepEqual(ok(await friendRequest(db, 'friends', who(1), 91)).friends.map(f => f.code), [c.code]);
});

test('friends: a list holds at most FRIEND_MAX, and the save keeps the player with or without friends', async () => {
  const db = new MemoryFriends(), me = ok(await friendRequest(db, 'join', who(0), 1));
  for (let n = 1; n <= FRIEND_MAX; n++) { const x = ok(await friendRequest(db, 'join', who(n), 1)); ok(await friendRequest(db, 'add', { ...who(0), code: x.code }, 2)); ok(await friendRequest(db, 'accept', { ...who(n), code: me.code }, 3)); }
  const late = ok(await friendRequest(db, 'join', who(99), 3));
  assert.equal(err(await friendRequest(db, 'add', { ...who(0), code: late.code }, 4)), 'full');
  ok(await friendRequest(db, 'add', { ...who(99), code: me.code }, 4)); assert.equal(err(await friendRequest(db, 'accept', { ...who(0), code: late.code }, 5)), 'full');
  const s = newGame(1e9, 3); assert.deepEqual(validate(s), []); s.social = { ...who(5), code: 'ABCDEFGH', names: { ABCDEFGH: 'Mel' } };
  assert.deepEqual(validate(s), []); assert.equal(migrate(JSON.parse(JSON.stringify(s))).social?.names.ABCDEFGH, 'Mel');
});

test('friends: coin bags go to friends only, one per friend every 20 hours, and at most BAG_DAY_MAX are opened in a day', async () => {
  const db = new MemoryFriends(), T = 1e9, me = ok(await friendRequest(db, 'join', who(0), T)), codes: string[] = [];
  const pair = async (n: number, at: number) => { const x = ok(await friendRequest(db, 'join', who(n), at)); ok(await friendRequest(db, 'add', { ...who(n), code: me.code }, at)); ok(await friendRequest(db, 'accept', { ...who(0), code: x.code }, at)); return x.code; };
  for (let n = 1; n <= 12; n++) codes.push(await pair(n, T));
  const stranger = ok(await friendRequest(db, 'join', who(50), T));
  assert.equal(err(await friendRequest(db, 'bag', { ...who(50), code: me.code }, T)), 'gone');   // not a friend: no bag
  assert.equal(ok(await friendRequest(db, 'bag', { ...who(50) }, T)).bagged.length, 0); assert.ok(stranger.code);
  // one friend sends: it waits for me, and they cannot send again for 20 hours
  const sent = ok(await friendRequest(db, 'bag', { ...who(1), code: me.code }, T + 5)); assert.deepEqual(sent.bagged, [{ code: me.code, seen: T + 5 }]);
  assert.equal(err(await friendRequest(db, 'bag', { ...who(1), code: me.code }, T + BAG_EVERY - 1)), 'wait');
  assert.deepEqual(ok(await friendRequest(db, 'friends', who(0), T + 6)).bags, [{ code: codes[0], seen: T + 5 }]);
  // I send to everyone at once; the second time nobody is left
  const all = ok(await friendRequest(db, 'bag', { ...who(0) }, T + 10)); assert.equal(all.bagged.length, 12); assert.equal(ok(await friendRequest(db, 'bag', { ...who(0) }, T + 11)).bagged.length, 12);
  assert.equal(ok(await friendRequest(db, 'friends', who(0), T + 10 + BAG_EVERY)).bagged.length, 0);   // after 20 hours all may get one again
  // opening: once each, ten in a day
  for (let n = 2; n <= 12; n++) ok(await friendRequest(db, 'bag', { ...who(n), code: me.code }, T + 20));
  let mine = ok(await friendRequest(db, 'friends', who(0), T + 30)); assert.equal(mine.bags.length, 12); assert.equal(mine.opens, BAG_DAY_MAX);
  for (let n = 0; n < BAG_DAY_MAX; n++) mine = ok(await friendRequest(db, 'open', { ...who(0), code: codes[n] }, T + 40 + n));
  assert.equal(mine.bags.length, 2); assert.equal(mine.opens, 0); assert.equal(err(await friendRequest(db, 'open', { ...who(0), code: codes[0] }, T + 60)), 'gone');
  assert.equal(err(await friendRequest(db, 'open', { ...who(0), code: codes[10] }, T + 61)), 'day_full');
  assert.equal(ok(await friendRequest(db, 'open', { ...who(0), code: codes[10] }, T + 41 + 24 * HOUR)).bags.length, 1);   // a day later the first openings no longer count
  assert.equal(err(await friendRequest(db, 'open', { ...who(0), code: codes[11] }, T + 21 + BAG_KEEP)), 'gone');   // a bag waits a week
});

test('friends: a coin bag is worth ten minutes of the receiver\'s own income, with a floor, and one bag pays once', () => {
  const s = newGame(1e9, 3), floor = MIN_COINS_PER_MINUTE * COIN_BAG_MINUTES; assert.equal(coinBag(s), Math.max(floor, Math.round(incomePerHour(s) * COIN_BAG_MINUTES / 60)));
  const before = s.ledger.wallet.coins, got = openCoinBag(s, 'ABCDEFGH', 123); assert.equal(got, coinBag(s)); assert.equal(s.ledger.wallet.coins, before + got);
  assert.equal(openCoinBag(s, 'ABCDEFGH', 123), 0); assert.equal(s.ledger.wallet.coins, before + got); assert.ok(openCoinBag(s, 'ABCDEFGH', 124) > 0); assert.deepEqual(validate(s), []);
});
