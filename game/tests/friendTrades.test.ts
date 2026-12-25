// Trades with friends on the device (src/game/friendTrades.ts): only spares, set aside while a trade waits, and
// whatever happens, nothing is doubled and nothing is lost.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BIOMES } from '../src/data/biomes.ts';
import { CARDS, PRIZE_CARDS } from '../src/data/cards.ts';
import { indicesFor, mochiExists, speciesFor, starIndex, winterIndices } from '../src/data/roster.ts';
import { attrsFromSeed, capacity, newGame, residents, type GameState } from '../src/game/economy.ts';
import { cleanItems, friendRequest, MemoryFriends, TRADE_ITEMS_MAX, type FriendList, type TradeItem, type TradeRow } from '../src/game/friendsCore.ts';
import { heldTrades, holdTrade, itemName, pickWhy, releaseTrade, settleTrade, spareCards, spareMochi, syncTrades, takeWhy, tradeWaits, type TradePick } from '../src/game/friendTrades.ts';
import { migrate, validate } from '../src/game/save.ts';

const B = 'sprout_meadow', T0 = 5e6;
let made = 0;
/** A Mochi of this biome and rarity; `nth` picks the kind. */
function add(s: GameState, tier: number, nth: number, biome = B): string {
  const index = indicesFor(biome, tier)[nth], sp = speciesFor(biome, tier, index), uid = `m_test${made++}`, seed = 7000 + made;
  s.mochi[uid] = { uid, index, speciesId: sp.id, name: sp.name, biome, tier, seed, ...attrsFromSeed(seed), home: null, pinned: false, bornAt: T0, jobs: 0 };
  return uid;
}
/** Two kinds of a rarity that are really two different Mochi. */
const twoKinds = (tier: number): [number, number] => { const ix = indicesFor(B, tier), first = speciesFor(B, tier, ix[0]).id, n = ix.findIndex(i => speciesFor(B, tier, i).id !== first); return [0, n]; };
const game = (code: string, n: number): GameState => { const s = newGame(T0, n); s.social = { id: String(n).padStart(32, 'a'), key: String(n).padStart(48, 'b'), code, names: {} }; return s; };
const card = (n: number) => CARDS[B][n].id;
/** Everything a save has, wherever it is: in the town, in the card book, or set aside for a trade. */
function tally(...saves: GameState[]): Record<string, number> {
  const out: Record<string, number> = {}, put = (k: string, n = 1) => { out[k] = (out[k] ?? 0) + n; };
  for (const s of saves) {
    for (const m of Object.values(s.mochi)) put(`mochi ${m.speciesId} ${m.seed}`);
    for (const [id, n] of Object.entries(s.cards.own)) if (n) put(`card ${id}`, n);
    for (const h of Object.values(heldTrades(s))) { for (const m of h.mochi) put(`mochi ${m.speciesId} ${m.seed}`); for (const id of h.cards) put(`card ${id}`); }
  }
  return out;
}

test('trades: only spares may go, never the last of a kind, never a Star Mochi or Star card', () => {
  const s = game('AAAAAAAA', 1), [k0, k1] = twoKinds(0), x = [add(s, 0, k0), add(s, 0, k0), add(s, 0, k0)], y = add(s, 0, k1);
  const star = starIndex(0), sp = speciesFor(B, star.tier, star.index); s.mochi.m_star1 = { ...s.mochi[x[0]], uid: 'm_star1', index: star.index, speciesId: sp.id, name: sp.name, tier: star.tier }; s.mochi.m_star2 = { ...s.mochi.m_star1, uid: 'm_star2' };
  assert.deepEqual(spareMochi(s).map(m => m.uid).sort(), [...x].sort());   // the single one and the Star Mochi are not offered
  assert.equal(pickWhy(s, [{ k: 'm', uid: x[0] }, { k: 'm', uid: x[1] }]), null); assert.match(pickWhy(s, x.map(uid => ({ k: 'm' as const, uid })))!, /always stays with you/);
  assert.match(pickWhy(s, [{ k: 'm', uid: y }])!, /always stays/); assert.match(pickWhy(s, [{ k: 'm', uid: 'm_star1' }])!, /Star Mochi/); assert.match(pickWhy(s, [{ k: 'm', uid: x[0] }, { k: 'm', uid: x[0] }])!, /not here/);
  s.cards.own = { [card(0)]: 3, [card(1)]: 1, [PRIZE_CARDS[0].id]: 2 };
  assert.deepEqual(spareCards(s), [{ id: card(0), spare: 2 }]);
  assert.equal(pickWhy(s, [{ k: 'c', id: card(0) }, { k: 'c', id: card(0) }]), null); assert.match(pickWhy(s, [{ k: 'c', id: card(0) }, { k: 'c', id: card(0) }, { k: 'c', id: card(0) }])!, /card always stays/);
  assert.match(pickWhy(s, [{ k: 'c', id: card(1) }])!, /always stays/); assert.match(pickWhy(s, [{ k: 'c', id: PRIZE_CARDS[0].id }])!, /Star card/);
  assert.match(pickWhy(s, [...Array(TRADE_ITEMS_MAX + 1)].map(() => ({ k: 'c' as const, id: card(0) })))!, /At most/);
  s.journeys[B] = { ...(s.journeys[B] ?? {}), trip: { uids: [x[2]] } } as GameState['journeys'][string];   // away on a journey
  assert.deepEqual(spareMochi(s).map(m => m.uid).sort(), [x[0], x[1]].sort()); assert.match(pickWhy(s, [{ k: 'm', uid: x[2] }])!, /busy/);
});

test('trades: every real Mochi and card can be named to the server, and made-up ones are refused', () => {
  for (const b of BIOMES) for (const c of CARDS[b.id]) assert.ok(cleanItems([{ k: 'c', id: c.id }]), c.id);
  for (const b of BIOMES) for (let t = 0; t < 12; t++) for (const i of [...indicesFor(b.id, t).slice(0, 3), ...winterIndices(b.id, t).slice(0, 1)]) { assert.ok(cleanItems([{ k: 'm', b: b.id, t, i, s: 4294967295 }]), `${b.id} ${t} ${i}`); assert.ok(mochiExists(b.id, t, i)); }
  const i0 = indicesFor(B, 0)[0]; assert.equal(mochiExists(B, 1, i0), false); assert.equal(mochiExists('petal_creek', 0, i0), false); assert.equal(mochiExists(B, 0, 987654), false); assert.equal(mochiExists('nowhere', 0, i0), false);
  assert.equal(itemName({ k: 'm', b: B, t: 0, i: 987654, s: 1 }), null); assert.equal(itemName({ k: 'c', id: 'sprout_meadow.nobody' }), null); assert.equal(itemName({ k: 'c', id: card(0) })?.card, true);
  const s = game('AAAAAAAA', 1), star = starIndex(0);
  assert.match(takeWhy(s, [{ k: 'm', b: B, t: 0, i: 987654, s: 1 }])!, /does not know/); assert.match(takeWhy(s, [{ k: 'm', b: B, t: star.tier, i: star.index, s: 1 }])!, /does not know/); assert.match(takeWhy(s, [{ k: 'c', id: PRIZE_CARDS[0].id }])!, /does not know/);
  assert.match(takeWhy(s, [{ k: 'm', b: 'petal_creek', t: 0, i: indicesFor('petal_creek', 0)[0], s: 1 }])!, /not reached/);
  assert.equal(takeWhy(s, [{ k: 'm', b: B, t: 0, i: i0, s: 1 }, { k: 'c', id: card(3) }]), null);
  const room = capacity(s.biomes[B]); for (let n = residents(s, B).length; n < room; n++) add(s, 0, 0);
  assert.match(takeWhy(s, [{ k: 'm', b: B, t: 0, i: i0, s: 1 }])!, /No free home/);
  assert.equal(takeWhy(s, [{ k: 'm', b: B, t: 0, i: i0, s: 1 }], [{ k: 'm', uid: Object.keys(s.mochi)[0] }]), null);   // one of mine leaves in the same step
});

test('trades: what is set aside leaves the town and the book, comes back whole, or is swapped exactly once', () => {
  const s = game('AAAAAAAA', 1), [k0, k1] = twoKinds(2), x = [add(s, 2, k0), add(s, 2, k0)], keep = add(s, 2, k1); s.cards.own = { [card(0)]: 2 };
  const before = tally(s), picks: TradePick[] = [{ k: 'm', uid: x[0] }, { k: 'c', id: card(0) }], was = { ...s.mochi[x[0]] };
  assert.equal(holdTrade(s, 't1', 'BBBBBBBB', true, []), null); assert.equal(holdTrade(s, 't1', 'BBBBBBBB', true, [{ k: 'm', uid: keep }]), null);   // nothing, or the last of a kind: not set aside
  const items = holdTrade(s, 't1', 'BBBBBBBB', true, picks)!;
  assert.deepEqual(items, [{ k: 'm', b: B, t: 2, i: was.index, s: was.seed }, { k: 'c', id: card(0) }]);
  assert.equal(s.mochi[x[0]], undefined); assert.equal(s.cards.own[card(0)], 1); assert.deepEqual(tally(s), before); assert.deepEqual(validate(s), []);
  assert.equal(holdTrade(s, 't1', 'BBBBBBBB', true, [{ k: 'c', id: card(0) }]), null);   // one trade, one setting aside
  assert.match(pickWhy(s, [{ k: 'm', uid: x[1] }])!, /always stays/);   // the one left is now the last of its kind
  const loaded = migrate(JSON.parse(JSON.stringify(s))); assert.deepEqual(tally(loaded), before); assert.equal(heldTrades(loaded).t1.with, 'BBBBBBBB');   // a save keeps what is set aside
  assert.equal(releaseTrade(s, 't1'), true); assert.equal(releaseTrade(s, 't1'), false);
  assert.deepEqual(tally(s), before); assert.equal(s.mochi[x[0]].seed, was.seed); assert.deepEqual(s.mochi[x[0]].attrs, was.attrs); assert.deepEqual(heldTrades(s), {});
  // agreed: mine go for good, the friend's arrive, and a second telling changes nothing
  holdTrade(s, 't2', 'BBBBBBBB', true, picks); const j0 = indicesFor(B, 5)[0], get: TradeItem[] = [{ k: 'm', b: B, t: 5, i: j0, s: 424242 }, { k: 'c', id: card(7) }];
  const got = settleTrade(s, 't2', get)!; assert.equal(got.mochi.length, 1); assert.deepEqual(got.cards, [card(7)]);
  const m = got.mochi[0]; assert.equal(m.seed, 424242); assert.deepEqual({ attrs: m.attrs, specialty: m.specialty }, attrsFromSeed(424242)); assert.equal(m.name, speciesFor(B, 5, j0).name); assert.equal(s.mochi[m.uid], m);
  assert.equal(s.pedia[j0].count, 1); assert.ok(s.cards.fresh.includes(card(7))); assert.equal(s.cards.own[card(0)], 1); assert.equal(s.mochi[x[0]], undefined);
  assert.equal(settleTrade(s, 't2', get), null); assert.equal(Object.keys(s.mochi).length, 3); assert.deepEqual(validate(s), []);
});

test('trades: the save follows what the server says, also after an older save was put back', () => {
  const row = (r: Partial<TradeRow>): TradeRow => ({ id: 't1', code: 'BBBBBBBB', mine: true, state: 'asked', give: [], get: [], at: 1, ...r });
  const fresh = () => { const s = game('AAAAAAAA', 1), k = twoKinds(1)[0], x = [add(s, 1, k), add(s, 1, k)]; s.cards.own = { [card(0)]: 2 }; return { s, x }; };
  const get: TradeItem[] = [{ k: 'c', id: card(5) }];
  { const { s, x } = fresh(); holdTrade(s, 't1', 'BBBBBBBB', true, [{ k: 'm', uid: x[0] }]);
    assert.deepEqual(syncTrades(s, [row({})], []), { got: [], refuse: [], arrived: [], back: [] });   // waiting: nothing to do
    const n = syncTrades(s, [row({ state: 'agreed', get })], []); assert.deepEqual(n.got, ['t1']); assert.equal(n.arrived[0].with, 'BBBBBBBB'); assert.deepEqual(n.arrived[0].cards, [card(5)]); assert.equal(s.cards.own[card(5)], 1); assert.equal(s.mochi[x[0]], undefined);
    const again = syncTrades(s, [row({ state: 'agreed', get })], []); assert.deepEqual(again.arrived, []); assert.deepEqual(again.got, ['t1']); assert.equal(s.cards.own[card(5)], 1); }   // told twice: taken once
  { const { s } = fresh(), before = tally(s);   // an older save, from before the trade, was put back: it takes nothing and tells the server so
    const n = syncTrades(s, [row({ state: 'agreed', get })], []); assert.deepEqual(n, { got: ['t1'], refuse: [], arrived: [], back: [] }); assert.deepEqual(tally(s), before);
    assert.deepEqual(syncTrades(s, [row({ state: 'asked' })], []).refuse, ['t1']); assert.deepEqual(syncTrades(s, [row({ state: 'answered', mine: false })], []).refuse, ['t1']);
    assert.deepEqual(syncTrades(s, [row({ state: 'asked', mine: false })], []).refuse, []); }   // a friend's request I have not answered: that is normal
  { const { s, x } = fresh(); holdTrade(s, 't1', 'BBBBBBBB', false, [{ k: 'm', uid: x[0] }]);   // I answered, the server never got it: end the trade; my Mochi stays set aside until the server says it ended
    assert.deepEqual(syncTrades(s, [row({ state: 'asked', mine: false })], []), { got: [], refuse: ['t1'], arrived: [], back: [] }); assert.equal(s.mochi[x[0]], undefined); assert.deepEqual(syncTrades(s, [row({ state: 'answered', mine: false })], []).refuse, []); }
  for (const state of ['declined', 'expired'] as const) { const { s, x } = fresh(), before = tally(s); holdTrade(s, 't1', 'BBBBBBBB', false, [{ k: 'm', uid: x[0] }, { k: 'c', id: card(0) }]);
    assert.deepEqual(syncTrades(s, [row({ state, mine: false })], []), { got: ['t1'], refuse: [], arrived: [], back: ['BBBBBBBB'] }); assert.deepEqual(tally(s), before); assert.ok(s.mochi[x[0]]); }
  { const { s, x } = fresh(), before = tally(s); holdTrade(s, 't1', 'BBBBBBBB', true, [{ k: 'm', uid: x[0] }]);   // the request never reached the server
    assert.deepEqual(syncTrades(s, [], ['t1', 't9']), { got: [], refuse: [], arrived: [], back: ['BBBBBBBB'] }); assert.deepEqual(tally(s), before); }
  assert.equal(tradeWaits(row({ mine: false })), true); assert.equal(tradeWaits(row({})), false); assert.equal(tradeWaits(row({ state: 'answered' })), true); assert.equal(tradeWaits(row({ state: 'answered', mine: false })), false); assert.equal(tradeWaits(row({ state: 'agreed' })), false);
});

test('trades: two games and the server, start to end: the two saves together always hold the same things', async () => {
  const db = new MemoryFriends(); let now = 1000;
  const A = game('', 1), Bs = game('', 2), k = twoKinds(3)[0], ax = [add(A, 3, k), add(A, 3, k)], bx = [add(Bs, 4, 0), add(Bs, 4, 0)]; A.cards.own = { [card(2)]: 2 }; Bs.cards.own = { [card(9)]: 3 };
  const call = async (s: GameState, path: string, more: Record<string, unknown> = {}) => { const r = await friendRequest(db, path, { id: s.social!.id, key: s.social!.key, mine: Object.keys(heldTrades(s)), ...more }, now++); return r.status === 200 ? r.body as FriendList : null; };
  /** One look at the server, as the game does it: follow what it says, then tell it what was put away or refused. */
  const look = async (s: GameState) => { const r = (await call(s, 'friends'))!, n = syncTrades(s, r.trades, r.gone); for (const id of n.got) await call(s, 'got', { trade: id }); for (const id of n.refuse) await call(s, 'refuse', { trade: id }); return n; };
  A.social!.code = (await call(A, 'join'))!.code; Bs.social!.code = (await call(Bs, 'join'))!.code; await call(A, 'add', { code: Bs.social!.code }); await call(Bs, 'accept', { code: A.social!.code });
  const all = tally(A, Bs), same = () => assert.deepEqual(tally(A, Bs), all);
  // 1. agreed
  const give = holdTrade(A, 'c'.repeat(24), Bs.social!.code!, true, [{ k: 'm', uid: ax[0] }, { k: 'c', id: card(2) }])!; assert.ok(await call(A, 'trade', { code: Bs.social!.code, trade: 'c'.repeat(24), give })); same();
  const asked = (await call(Bs, 'friends'))!.trades[0]; assert.equal(tradeWaits(asked), true); assert.equal(takeWhy(Bs, asked.get, [{ k: 'm', uid: bx[0] }]), null);
  const back = holdTrade(Bs, asked.id, asked.code, false, [{ k: 'm', uid: bx[0] }, { k: 'c', id: card(9) }, { k: 'c', id: card(9) }])!; assert.ok(await call(Bs, 'answer', { trade: asked.id, give: back })); same();
  await look(A); await look(Bs); same();   // still waiting for A's yes
  assert.ok(await call(A, 'agree', { trade: asked.id }));
  const a1 = await look(A); assert.equal(a1.arrived[0].mochi[0].tier, 4); assert.deepEqual(a1.arrived[0].cards, [card(9), card(9)]);
  const b1 = await look(Bs); assert.equal(b1.arrived[0].mochi[0].tier, 3); assert.deepEqual(b1.arrived[0].cards, [card(2)]); same();
  assert.equal(residents(A, B).filter(m => m.tier === 4).length, 1); assert.equal(residents(Bs, B).filter(m => m.tier === 3).length, 1); assert.equal(A.cards.own[card(9)], 2); assert.equal(Bs.cards.own[card(2)], 1); assert.equal(Bs.cards.own[card(9)], 1);
  assert.deepEqual(await look(A), { got: [], refuse: [], arrived: [], back: [] }); assert.deepEqual((await call(Bs, 'friends'))!.trades, []); same();
  // 2. the asker looks at the answer and says no: everything goes home
  const Ac = A.social!.code!, Bc = Bs.social!.code!; add(Bs, 0, 0); add(Bs, 0, 0); const all2 = tally(A, Bs), same2 = () => assert.deepEqual(tally(A, Bs), all2);
  const t2 = 'd'.repeat(24); assert.ok(await call(A, 'trade', { code: Bc, trade: t2, give: holdTrade(A, t2, Bc, true, [{ k: 'c', id: card(9) }])! }));
  const spare = spareMochi(Bs)[0]; assert.ok(await call(Bs, 'answer', { trade: t2, give: holdTrade(Bs, t2, Ac, false, [{ k: 'm', uid: spare.uid }])! })); same2(); assert.equal(Bs.mochi[spare.uid], undefined);
  assert.ok(await call(A, 'refuse', { trade: t2 })); assert.deepEqual((await look(A)).back, [Bc]); assert.deepEqual((await look(Bs)).back, [Ac]);
  same2(); assert.deepEqual(heldTrades(A), {}); assert.deepEqual(heldTrades(Bs), {}); assert.ok(Bs.mochi[spare.uid]); assert.equal(A.cards.own[card(9)], 2);
  // 3. the request never reaches the server: the next look gives the things back
  holdTrade(A, 'e'.repeat(24), Bc, true, [{ k: 'c', id: card(9) }]); assert.equal(A.cards.own[card(9)], 1); assert.deepEqual((await look(A)).back, [Bc]); same2();
  // 4. the answer never reaches the server: the one who answered ends the trade, and both get their own things back
  const t4 = 'f'.repeat(24); assert.ok(await call(A, 'trade', { code: Bc, trade: t4, give: holdTrade(A, t4, Bc, true, [{ k: 'c', id: card(9) }])! })); holdTrade(Bs, t4, Ac, false, [{ k: 'm', uid: spare.uid }]);
  assert.deepEqual((await look(Bs)).refuse, [t4]); assert.deepEqual((await look(Bs)).back, [Ac]); assert.deepEqual((await look(A)).back, [Bc]); same2(); assert.deepEqual(heldTrades(A), {}); assert.deepEqual(heldTrades(Bs), {});
  // 5. the asker puts an older save back while the trade waits: that save ends the trade, and the friend's things come home
  const t5 = '9'.repeat(24), old = JSON.stringify(A); assert.ok(await call(A, 'trade', { code: Bc, trade: t5, give: holdTrade(A, t5, Bc, true, [{ k: 'c', id: card(9) }])! }));
  assert.ok(await call(Bs, 'answer', { trade: t5, give: holdTrade(Bs, t5, Ac, false, [{ k: 'm', uid: spare.uid }])! }));
  const A2 = migrate(JSON.parse(old)); assert.deepEqual((await look(A2)).refuse, [t5]); assert.deepEqual((await look(Bs)).back, [Ac]); assert.deepEqual(tally(A2, Bs), all2); assert.deepEqual((await look(A2)).got, [t5]); assert.deepEqual((await call(A2, 'friends'))!.trades, []);
  // 6. the yes arrives but its answer gets lost: the next look still brings the swap, once, on both sides
  const t6 = '8'.repeat(24); assert.ok(await call(A2, 'trade', { code: Bc, trade: t6, give: holdTrade(A2, t6, Bc, true, [{ k: 'c', id: card(9) }])! }));
  assert.ok(await call(Bs, 'answer', { trade: t6, give: holdTrade(Bs, t6, Ac, false, [{ k: 'm', uid: spare.uid }])! })); assert.ok(await call(A2, 'agree', { trade: t6 }));
  const a6 = await look(A2), b6 = await look(Bs); assert.equal(a6.arrived[0].mochi[0].seed, spare.seed); assert.deepEqual(b6.arrived[0].cards, [card(9)]); assert.deepEqual(tally(A2, Bs), all2);
  assert.deepEqual((await look(A2)).arrived, []); assert.deepEqual((await look(Bs)).arrived, []); assert.deepEqual(tally(A2, Bs), all2); assert.equal(A2.cards.own[card(9)], 1); assert.equal(Bs.cards.own[card(9)], 2);
});
