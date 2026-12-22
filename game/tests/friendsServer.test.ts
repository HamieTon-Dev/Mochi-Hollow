// The friends server's rules for trades (src/game/friendsCore.ts), run twice: with the store in memory, and with the real
// server's own SQL (server/store.ts, server/schema.sql) on a real SQLite, which is what Cloudflare D1 is.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { BAG_EVERY, friendRequest, HOUR, MemoryFriends, TRADE_DAY_MAX, TRADE_ITEMS_MAX, TRADE_KEEP, TRADE_OPEN_MAX, cleanItems, type FriendList, type FriendStore, type TradeItem } from '../src/game/friendsCore.ts';
import { ready, store, TABLES, type D1 } from '../../server/store.ts';
import worker from '../../server/worker.ts';

type Arg = string | number | null;
/** Node's SQLite, spoken to the way a Worker speaks to D1. */
const SCHEMA = readFileSync(new URL('../../server/schema.sql', import.meta.url), 'utf8');
function sqlD1(schema = SCHEMA): D1 {
  const db = new DatabaseSync(':memory:'); if (schema) db.exec(schema);
  const d1: D1 = {
    // each statement is looked at only when it runs, as D1 does: a batch may make a table and then an index on it
    prepare: q => ({ bind: (...v) => { const a = v as Arg[], st = () => db.prepare(q); return Object.assign({
      first: async <T>() => { const r = st().get(...a); return r ? { ...r } as T : null; }, all: async <T>() => ({ results: st().all(...a).map(r => ({ ...r })) as T[] }),   // plain objects, as D1 gives them
      run: async () => ({ meta: { changes: Number(st().run(...a).changes) } }) }, { now: () => { st().run(...a); } }); } }),
    batch: async l => { db.exec('BEGIN'); try { for (const s of l as { now(): void }[]) s.now(); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } },
  };
  return d1;
}
const sqlStore = (): FriendStore => store(sqlD1());
const who = (n: number) => ({ id: String(n).padStart(32, 'a'), key: String(n).padStart(48, 'b') });
const tid = (n: number) => String(n).padStart(24, 'c');
const ok = (r: Awaited<ReturnType<typeof friendRequest>>) => { assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body as FriendList; };
const err = (r: Awaited<ReturnType<typeof friendRequest>>) => (r.body as { error: string }).error;
const M = (i: number): TradeItem => ({ k: 'm', b: 'sprout_meadow', t: 2, i, s: 1000 + i }), C = (id: string): TradeItem => ({ k: 'c', id });
/** n players who are all friends of player 1. */
async function party(db: FriendStore, n: number, t = 10) {
  const codes: string[] = []; for (let k = 1; k <= n; k++) codes.push(ok(await friendRequest(db, 'join', who(k), t)).code);
  for (let k = 2; k <= n; k++) { ok(await friendRequest(db, 'add', { ...who(1), code: codes[k - 1] }, t)); ok(await friendRequest(db, 'accept', { ...who(k), code: codes[0] }, t)); }
  return codes;
}

for (const [name, make] of [['in memory', () => new MemoryFriends()], ['the server\'s SQL', sqlStore]] as const) {
  test(`friends server, ${name}: codes, requests, coin bags and removing all work`, async () => {
    const db = make(), [a, b] = await party(db, 2);
    assert.deepEqual(ok(await friendRequest(db, 'friends', who(1), 20)).friends, [{ code: b, seen: 10 }]);
    assert.deepEqual(ok(await friendRequest(db, 'bag', { ...who(1), code: b }, 30)).bagged, [{ code: b, seen: 30 }]); assert.equal(err(await friendRequest(db, 'bag', { ...who(1), code: b }, 31)), 'wait');
    assert.deepEqual(ok(await friendRequest(db, 'friends', who(2), 40)).bags, [{ code: a, seen: 30 }]);
    const opened = ok(await friendRequest(db, 'open', { ...who(2), code: a }, 41)); assert.deepEqual(opened.bags, []); assert.equal(err(await friendRequest(db, 'open', { ...who(2), code: a }, 42)), 'gone');
    assert.deepEqual(ok(await friendRequest(db, 'bag', who(1), 30 + BAG_EVERY)).bagged.map(x => x.code), [b]);   // a new bag takes the place of the last one
    const c = ok(await friendRequest(db, 'join', who(3), 50)).code; assert.deepEqual(ok(await friendRequest(db, 'add', { ...who(3), code: a }, 51)).sent, [a]);
    assert.deepEqual(ok(await friendRequest(db, 'friends', who(1), 52)).requests, [{ code: c, seen: 51 }]); assert.deepEqual(ok(await friendRequest(db, 'decline', { ...who(1), code: c }, 53)).requests, []);
    assert.deepEqual(ok(await friendRequest(db, 'remove', { ...who(1), code: b }, 60)).friends, []); assert.deepEqual(ok(await friendRequest(db, 'friends', who(2), 61)).friends, []);
  });

  test(`friends server, ${name}: a trade is offered, answered, agreed, and put away by both`, async () => {
    const db = make(), [a, b] = await party(db, 2);
    const first = ok(await friendRequest(db, 'trade', { ...who(1), code: b, trade: tid(1), give: [M(5), C('sprout_meadow.sproutbun')] }, 100));
    assert.deepEqual(first.trades, [{ id: tid(1), code: b, mine: true, state: 'asked', give: [M(5), C('sprout_meadow.sproutbun')], get: [], at: 100 }]); assert.equal(first.tradesLeft, TRADE_DAY_MAX);
    assert.equal(ok(await friendRequest(db, 'trade', { ...who(1), code: b, trade: tid(1), give: [M(9)] }, 101)).trades[0].give.length, 2);   // sent twice: still the one trade, as first offered
    assert.deepEqual(ok(await friendRequest(db, 'friends', who(2), 110)).trades, [{ id: tid(1), code: a, mine: false, state: 'asked', give: [], get: [M(5), C('sprout_meadow.sproutbun')], at: 100 }]);
    assert.equal(err(await friendRequest(db, 'answer', { ...who(1), trade: tid(1), give: [M(1)] }, 111)), 'gone');   // the one who asked cannot answer
    assert.equal(err(await friendRequest(db, 'agree', { ...who(1), trade: tid(1) }, 111)), 'gone');   // nothing to agree to yet
    assert.equal(err(await friendRequest(db, 'got', { ...who(1), trade: tid(1) }, 111)), 'bad');   // nothing has ended
    assert.equal(ok(await friendRequest(db, 'answer', { ...who(2), trade: tid(1), give: [C('petal_creek.lilyfrog')] }, 120)).trades[0].state, 'answered');
    assert.equal(err(await friendRequest(db, 'answer', { ...who(2), trade: tid(1), give: [M(2)] }, 121)), 'gone');   // answered once
    assert.equal(err(await friendRequest(db, 'agree', { ...who(2), trade: tid(1) }, 121)), 'gone');   // only the one who asked says yes
    const seen = ok(await friendRequest(db, 'friends', who(1), 122)).trades[0]; assert.equal(seen.state, 'answered'); assert.deepEqual(seen.get, [C('petal_creek.lilyfrog')]);
    const done = ok(await friendRequest(db, 'agree', { ...who(1), trade: tid(1) }, 130)); assert.equal(done.trades[0].state, 'agreed'); assert.equal(done.tradesLeft, TRADE_DAY_MAX - 1);
    assert.equal(err(await friendRequest(db, 'refuse', { ...who(2), trade: tid(1) }, 131)), 'done');   // agreed stands
    assert.deepEqual(ok(await friendRequest(db, 'got', { ...who(1), trade: tid(1) }, 140)).trades, []);   // put away: no longer in my list
    assert.equal(ok(await friendRequest(db, 'friends', { ...who(1), mine: [tid(1)] }, 141)).trades[0].state, 'agreed');   // but a game that still holds things for it is told again
    const theirs = ok(await friendRequest(db, 'friends', who(2), 142)); assert.equal(theirs.trades[0].state, 'agreed'); assert.equal(theirs.tradesLeft, TRADE_DAY_MAX - 1);
    assert.deepEqual(ok(await friendRequest(db, 'got', { ...who(2), trade: tid(1) }, 143)).trades, []);
    // a new trade with the same friend may start now; long after both put the old one away the server forgets it
    ok(await friendRequest(db, 'trade', { ...who(2), code: a, trade: tid(2), give: [M(1)] }, 150)); ok(await friendRequest(db, 'refuse', { ...who(1), trade: tid(2) }, 151));
    const far = 130 + 61 * 24 * HOUR; ok(await friendRequest(db, 'got', { ...who(1), trade: tid(2) }, far));
    assert.deepEqual(ok(await friendRequest(db, 'friends', { ...who(1), mine: [tid(1), tid(7)] }, far + 1)).gone, [tid(1), tid(7)]);
  });

  test(`friends server, ${name}: who may trade, how much, and what ends a trade`, async () => {
    const db = make(), codes = await party(db, TRADE_OPEN_MAX + 3), [a, b, c] = codes, stranger = ok(await friendRequest(db, 'join', who(50), 10)).code;
    const offer = (from: number, to: string, n: number, t: number, give: unknown = [M(n)]) => friendRequest(db, 'trade', { ...who(from), code: to, trade: tid(n), give }, t);
    assert.equal(err(await offer(1, stranger, 1, 20)), 'gone'); assert.equal(err(await offer(1, a, 1, 20)), 'self'); assert.equal(err(await offer(1, 'ZZZZZZZZ', 1, 20)), 'unknown');
    for (const bad of [[], [M(1), M(2), M(3), M(4)], [{ k: 'x' }], [{ k: 'm', b: 'sprout_meadow', t: 1.5, i: 1, s: 1 }], [{ k: 'c', id: 'DROP TABLE' }], 'nothing', [null]]) assert.equal(err(await offer(1, b, 1, 20, bad)), 'bad');
    assert.equal(cleanItems([M(1), M(2), M(3)])?.length, TRADE_ITEMS_MAX); assert.equal(err(await friendRequest(db, 'trade', { ...who(1), code: b, trade: 'short', give: [M(1)] }, 20)), 'bad');
    ok(await offer(1, b, 1, 30)); assert.equal(err(await offer(1, b, 2, 31)), 'trade_open'); assert.equal(err(await offer(2, a, 2, 31)), 'trade_open');   // one trade between two friends at a time
    assert.equal(err(await friendRequest(db, 'refuse', { ...who(3), trade: tid(1) }, 32)), 'gone'); assert.deepEqual(ok(await friendRequest(db, 'friends', { ...who(3), mine: [tid(1)] }, 32)).gone, [tid(1)]);   // not c's trade: c learns nothing about it
    // saying no: either one, before it is agreed; both then see it ended
    assert.equal(ok(await friendRequest(db, 'refuse', { ...who(2), trade: tid(1) }, 40)).trades[0].state, 'declined'); assert.equal(ok(await friendRequest(db, 'friends', who(1), 41)).trades[0].state, 'declined');
    ok(await friendRequest(db, 'refuse', { ...who(1), trade: tid(1) }, 42)); assert.equal(err(await friendRequest(db, 'answer', { ...who(2), trade: tid(1), give: [M(3)] }, 43)), 'gone');
    ok(await offer(1, b, 2, 50)); assert.equal(ok(await friendRequest(db, 'refuse', { ...who(1), trade: tid(2) }, 51)).trades.find(x => x.id === tid(2))?.state, 'declined');   // taking my own offer back
    // removing a friend ends the trade between the two
    ok(await offer(1, c, 3, 60)); ok(await friendRequest(db, 'answer', { ...who(3), trade: tid(3), give: [M(8)] }, 61)); ok(await friendRequest(db, 'remove', { ...who(3), code: a }, 62));
    assert.equal(ok(await friendRequest(db, 'friends', who(1), 63)).trades.find(x => x.id === tid(3))?.state, 'declined'); assert.equal(err(await friendRequest(db, 'agree', { ...who(1), trade: tid(3) }, 64)), 'gone');
    // nobody answers for a week: ended, and it cannot be answered any more
    ok(await offer(1, b, 4, 100)); const late = 100 + TRADE_KEEP + 1;
    assert.equal(ok(await friendRequest(db, 'friends', who(2), late)).trades.find(x => x.id === tid(4))?.state, 'expired'); assert.equal(err(await friendRequest(db, 'answer', { ...who(2), trade: tid(4), give: [M(3)] }, late)), 'gone');
    ok(await friendRequest(db, 'got', { ...who(1), trade: tid(4) }, late)); ok(await friendRequest(db, 'got', { ...who(2), trade: tid(4) }, late));
    // at most TRADE_OPEN_MAX waiting, mine or theirs
    const t0 = late + 10; for (let k = 0; k < TRADE_OPEN_MAX; k++) ok(await offer(1, codes[3 + k], 10 + k, t0));
    assert.equal(err(await offer(1, b, 30, t0 + 1)), 'trade_full'); assert.equal(err(await offer(2, a, 30, t0 + 1)), 'theirs_trade_full');
  });

  test(`friends server, ${name}: at most TRADE_DAY_MAX trades a day, and two steps at once never both happen`, async () => {
    const db = make(), [a, b] = await party(db, 3); let t = 1000, n = 100;
    const whole = async () => { n++; ok(await friendRequest(db, 'trade', { ...who(1), code: b, trade: tid(n), give: [M(n)] }, t++)); ok(await friendRequest(db, 'answer', { ...who(2), trade: tid(n), give: [M(n + 500)] }, t++)); ok(await friendRequest(db, 'agree', { ...who(1), trade: tid(n) }, t++)); for (const p of [1, 2]) ok(await friendRequest(db, 'got', { ...who(p), trade: tid(n) }, t++)); };
    for (let k = 0; k < TRADE_DAY_MAX; k++) await whole();
    assert.equal(ok(await friendRequest(db, 'friends', who(1), t)).tradesLeft, 0);
    ok(await friendRequest(db, 'trade', { ...who(1), code: b, trade: tid(900), give: [M(1)] }, t)); assert.equal(err(await friendRequest(db, 'answer', { ...who(2), trade: tid(900), give: [M(2)] }, t)), 'trade_day');
    ok(await friendRequest(db, 'refuse', { ...who(1), trade: tid(900) }, t));
    // player 3 has trades left, player 1 has none: neither side can finish one with the other today
    const c = ok(await friendRequest(db, 'friends', who(3), t)).code; ok(await friendRequest(db, 'trade', { ...who(3), code: a, trade: tid(901), give: [M(1)] }, t)); assert.equal(err(await friendRequest(db, 'answer', { ...who(1), trade: tid(901), give: [M(2)] }, t)), 'trade_day');
    ok(await friendRequest(db, 'refuse', { ...who(3), trade: tid(901) }, t)); ok(await friendRequest(db, 'trade', { ...who(1), code: c, trade: tid(902), give: [M(1)] }, t)); ok(await friendRequest(db, 'answer', { ...who(3), trade: tid(902), give: [M(2)] }, t));
    assert.equal(err(await friendRequest(db, 'agree', { ...who(1), trade: tid(902) }, t)), 'trade_day');
    t += 24 * HOUR + 10; assert.equal(ok(await friendRequest(db, 'agree', { ...who(1), trade: tid(902) }, t)).trades.find(x => x.id === tid(902))?.state, 'agreed');   // a day later it goes through
    // the one step that decides a trade is taken by whoever finds it as expected; the other finds it changed
    ok(await friendRequest(db, 'trade', { ...who(1), code: b, trade: tid(950), give: [M(1)] }, t)); ok(await friendRequest(db, 'answer', { ...who(2), trade: tid(950), give: [M(2)] }, t));
    assert.equal(await db.moveTrade(tid(950), 'answered', 'agreed', t), true); assert.equal(await db.moveTrade(tid(950), 'answered', 'declined', t), false);
    assert.equal((await db.trade(tid(950)))?.state, 'agreed'); assert.deepEqual((await db.trade(tid(950)))?.giveB, [M(2)]);
    assert.equal(await db.addTrade({ id: tid(950), a: who(1).id, b: who(2).id, state: 'asked', giveA: [], giveB: [], made: t, at: t, gotA: false, gotB: false }), false);
  });
}

test('friends server: it makes its own tables, the same ones as schema.sql, and answers like the real thing', async () => {
  assert.deepEqual(SCHEMA.split('\n').filter(l => l.startsWith('CREATE')).map(l => l.replace(/;\s*$/, '')), [...TABLES]);
  const db = sqlD1(''), post = (path: string, body: unknown, env: { DB?: D1 } = { DB: db }) => worker.fetch(new Request(`https://friends.example/v1/${path}`, { method: 'POST', body: JSON.stringify(body) }), env);
  assert.match(await (await worker.fetch(new Request('https://friends.example/'), {})).text(), /NOT READY.*variable name DB/);   // opened in a browser before the database is connected
  assert.equal((await post('join', who(1), {})).status, 503);
  assert.match(await (await worker.fetch(new Request('https://friends.example/'), { DB: db })).text(), /friends server: ready\./);   // an empty database: the tables are made on the way
  const a = await post('join', who(1)); assert.equal(a.status, 200); assert.equal(a.headers.get('access-control-allow-origin'), '*');
  const code = (await a.json() as FriendList).code; assert.match(code, /^[A-Z0-9]{8}$/);
  const b = await (await post('join', who(2))).json() as FriendList; await post('add', { ...who(2), code }); const list = await (await post('accept', { ...who(1), code: b.code })).json() as FriendList;
  assert.deepEqual(list.friends.map(f => f.code), [b.code]);
  const t1 = await (await post('trade', { ...who(1), code: b.code, trade: tid(1), give: [M(3)] })).json() as FriendList; assert.equal(t1.trades[0].state, 'asked');
  assert.equal((await post('join', 'not json at all')).status, 400); assert.equal((await post('nothing', who(1))).status, 400);
  assert.equal((await worker.fetch(new Request('https://friends.example/v1/join', { method: 'OPTIONS' }), { DB: db })).status, 204);
  await ready(db); await ready(sqlD1(''));
});
