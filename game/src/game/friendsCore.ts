import { tr } from '../core/i18n.ts';
// Friend codes and friend requests: the rules of the friends server. Engine-free and storage-free, so the same code runs in the
// Cloudflare Worker (server/worker.ts), in the tests and in the little server used while developing.
// The server keeps no names and nothing personal: a player is a random id, a secret key (only its hash is kept),
// a friend code and the day they were last seen. Nicknames for friends stay on the player's own device.

export type FriendRow = { code: string; seen: number };
export interface FriendStore {
  player(id: string): Promise<{ id: string; keyHash: string; code: string } | null>;
  byCode(code: string): Promise<{ id: string; code: string } | null>;
  addPlayer(p: { id: string; keyHash: string; code: string; now: number }): Promise<void>;
  touch(id: string, now: number): Promise<void>;
  /** Both ways at once. */
  link(a: string, b: string, now: number): Promise<void>;
  unlink(a: string, b: string): Promise<void>;
  friendsOf(id: string): Promise<FriendRow[]>;
  /** A request to be friends, from one player to another. */
  ask(from: string, to: string, now: number): Promise<void>;
  unask(from: string, to: string): Promise<void>;
  /** Requests that wait for this player's answer (seen = when it was asked), and the codes this player has asked. */
  asks(id: string): Promise<{ in: FriendRow[]; out: string[] }>;
  /** Coin bags. One row for each sender and receiver: a new bag takes the place of the last one. */
  bag(from: string, to: string): Promise<{ made: number; opened: number } | null>;
  putBag(from: string, to: string, now: number): Promise<void>;
  openBag(from: string, to: string, now: number): Promise<void>;
  /** Unopened bags for this player made after `since` (seen = when it was sent), and the bags this player sent after `since`. */
  bags(id: string, since: number, sentSince: number): Promise<{ in: FriendRow[]; out: FriendRow[] }>;
  /** How many bags this player opened after `since`. */
  opened(id: string, since: number): Promise<number>;
  /** Trades. */
  trade(id: string): Promise<Trade | null>;
  /** False when a trade with this id is already there. */
  addTrade(t: Trade): Promise<boolean>;
  /** One step of a trade, taken only if the trade is still in the state `from`: two steps at the same moment can never both happen. */
  moveTrade(id: string, from: TradeState, to: TradeState, at: number, giveB?: TradeItem[]): Promise<boolean>;
  /** This side has taken what the end of the trade gave them. */
  gotTrade(id: string, side: 'a' | 'b'): Promise<void>;
  /** Every trade of this player that they have not put away yet, and of the named ones those that are theirs; oldest first, with both friend codes. */
  tradesOf(id: string, also: readonly string[]): Promise<(Trade & { codeA: string; codeB: string })[]>;
  /** How many trades of this player were agreed after `since`. */
  tradesDone(id: string, since: number): Promise<number>;
  /** Trades both have put away may go: agreed ones last changed before `agreedBefore`, the others before `before`. */
  sweepTrades(before: number, agreedBefore: number): Promise<void>;
}
/** No I, O, 0 or 1: nothing that reads two ways. */
export const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', CODE_LENGTH = 8, FRIEND_MAX = 50, /** Requests that may wait for one player's answer. */ REQUEST_MAX = 20;
/** Coin bags (provisional numbers, the owner has not seen them): one bag to each friend every BAG_EVERY, a bag waits BAG_KEEP, and a player opens at most BAG_DAY_MAX in any 24 hours. What is inside is worked out on the receiver's device from their own income (game/friendGifts.ts): the server never handles coins. */
export const HOUR = 3_600_000, BAG_EVERY = 20 * HOUR, BAG_KEEP = 7 * 24 * HOUR, BAG_DAY_MAX = 10;
/** Trades (provisional numbers, the owner has not seen them): each side gives 1 to TRADE_ITEMS_MAX things; a player has at most TRADE_OPEN_MAX trades waiting, one with each friend, and finishes at most TRADE_DAY_MAX in any 24 hours; a trade nobody moved for TRADE_KEEP ends and both keep their own things. */
export const TRADE_ITEMS_MAX = 3, TRADE_OPEN_MAX = 5, TRADE_DAY_MAX = 5, TRADE_KEEP = 7 * 24 * HOUR;
/** What changes hands. A Mochi: its biome, rarity, egg number and the seed its traits come from. A card: its id. The server looks only at the shape and never holds the things themselves: each game sets its own aside (game/friendTrades.ts) and checks what it is offered. */
export type TradeItem = { k: 'm'; b: string; t: number; i: number; s: number } | { k: 'c'; id: string };
/** asked: a offered, b has not answered. answered: b offered back, a decides. agreed: both take the other's things. declined or expired: both take their own back. */
export type TradeState = 'asked' | 'answered' | 'agreed' | 'declined' | 'expired';
export type Trade = { id: string; a: string; b: string; state: TradeState; giveA: TradeItem[]; giveB: TradeItem[]; made: number; at: number; gotA: boolean; gotB: boolean };
/** A trade as one of the two sees it. */
export type TradeRow = { id: string; /** The friend's code. */ code: string; /** I asked. */ mine: boolean; state: TradeState; give: TradeItem[]; get: TradeItem[]; at: number };
export type FriendError = 'bad' | 'key' | 'self' | 'unknown' | 'full' | 'theirs_full' | 'busy' | 'gone' | 'wait' | 'day_full' | 'trade_open' | 'trade_full' | 'trade_day' | 'theirs_trade_day' | 'theirs_trade_full' | 'done';
/** A friend counts as online while their game has asked the server within this time (the game asks every CHECK_MS while it is open). */
export const CHECK_MS = 180_000, ONLINE_MS = 2 * CHECK_MS + 60_000;
/** What to say about a friend last seen `ago` ms before now. Offline: "Last active within N hours", rounded up, then days. */
export function activeText(ago: number): { on: boolean; text: string } {
  if (ago <= ONLINE_MS) return { on: true, text: tr('Online') };
  const h = Math.max(1, Math.ceil(ago / 3_600_000)); if (h <= 48) return { on: false, text: h === 1 ? tr('Last active within 1 hour') : tr`Last active within ${h} hours` };
  return { on: false, text: tr`Last active ${Math.floor(h / 24)} days ago` };
}
export type FriendList = { /** The server's clock, to tell how long ago a friend was seen whatever the device's clock says. */ now: number; code: string; friends: FriendRow[]; /** Waiting for my answer. */ requests: FriendRow[]; /** Codes I asked, still unanswered. */ sent: string[]; /** Coin bags that wait for me (seen = when sent). */ bags: FriendRow[]; /** Friends I sent a bag to and cannot send to again yet (seen = when sent). */ bagged: FriendRow[]; /** Bags I may still open today. */ opens: number; /** My trades that are not put away yet (and the ones I asked about). */ trades: TradeRow[]; /** Trades I asked about that the server does not have. */ gone: string[]; /** Trades I may still finish today. */ tradesLeft: number };
export type FriendReply = { status: number; body: { error: FriendError } | FriendList };

/** A code as typed: any case, with or without the dash or spaces. */
export const cleanCode = (x: unknown): string => String(x ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
/** A code as shown: ABCD-EFGH. */
export const showCode = (c: string): string => c.length === CODE_LENGTH ? `${c.slice(0, 4)}-${c.slice(4)}` : c;
const okId = (x: unknown): x is string => typeof x === 'string' && /^[a-f0-9]{32,64}$/.test(x);
/** A trade's id is made by the game that asks, so asking twice (after a lost answer) is still one trade. */
const okTrade = (x: unknown): x is string => typeof x === 'string' && /^[a-f0-9]{16,32}$/.test(x);
const whole = (x: unknown, max: number): x is number => typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= max;
/** What one side gives, as sent: 1 to TRADE_ITEMS_MAX things of the right shape, or null. */
export function cleanItems(x: unknown): TradeItem[] | null {
  if (!Array.isArray(x) || x.length < 1 || x.length > TRADE_ITEMS_MAX) return null;
  const out: TradeItem[] = [];
  for (const v of x as Record<string, unknown>[]) {
    if (!v || typeof v !== 'object') return null;
    if (v.k === 'm' && typeof v.b === 'string' && /^[a-z0-9_]{1,40}$/.test(v.b) && whole(v.t, 63) && whole(v.i, 9_999_999) && whole(v.s, 0xffffffff)) out.push({ k: 'm', b: v.b, t: v.t, i: v.i, s: v.s });
    else if (v.k === 'c' && typeof v.id === 'string' && /^[a-z0-9_.]{1,80}$/.test(v.id)) out.push({ k: 'c', id: v.id });
    else return null;
  }
  return out;
}
const waiting = (t: { state: TradeState }): boolean => t.state === 'asked' || t.state === 'answered';
/** Waiting for someone, and not for too long. */
const openAt = (t: { state: TradeState; at: number }, now: number): boolean => waiting(t) && now - t.at <= TRADE_KEEP;
async function hashOf(key: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key)); return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
}
export function newCode(): string { const b = crypto.getRandomValues(new Uint8Array(CODE_LENGTH)); return [...b].map(x => CODE_LETTERS[x % CODE_LETTERS.length]).join(''); }

/** One call. path: join (make or find me), friends (my lists), add (ask a code to be friends; if they asked me first we are friends at once), accept, decline (their request, or take back mine), remove, bag (send a coin bag to one friend, or with no code to every friend who can get one), open (a friend's bag),
 *  trade (offer things to a friend), answer (offer things back), agree (the asker says yes to the answer), refuse (either one, any time before it is agreed), got (I have taken what the end of the trade gave me).
 *  Every call may carry `mine`: the trades this game still has things set aside for. The reply tells about each of them, also when the server no longer has it. */
export async function friendRequest(store: FriendStore, path: string, body: Record<string, unknown>, now: number): Promise<FriendReply> {
  const fail = (status: number, error: FriendError): FriendReply => ({ status, body: { error } });
  const { id, key } = body; if (!okId(id) || !okId(key)) return fail(400, 'bad');
  const hash = await hashOf(key); let me = await store.player(id);
  if (!me) {
    if (path !== 'join') return fail(403, 'key');
    for (let n = 0; n < 8 && !me; n++) { const code = newCode(); if (!await store.byCode(code)) { await store.addPlayer({ id, keyHash: hash, code, now }); me = { id, keyHash: hash, code }; } }
    if (!me) return fail(503, 'busy');
  } else if (me.keyHash !== hash) return fail(403, 'key');
  await store.touch(id, now);
  if (path === 'add' || path === 'accept' || path === 'decline' || path === 'remove') {
    const other = await store.byCode(cleanCode(body.code)); if (!other) return fail(404, 'unknown'); if (other.id === id) return fail(400, 'self');
    const drop = async () => { await store.unask(id, other.id); await store.unask(other.id, id); };
    if (path === 'remove') {   // bags between the two stay as rows, so removing and adding again does not give a second bag
      await store.unlink(id, other.id); await drop();
      for (const t of await store.tradesOf(id, [])) if ((t.a === other.id || t.b === other.id) && waiting(t)) await store.moveTrade(t.id, t.state, 'declined', now);   // a trade between them ends: both take their own things back
    }
    else if (path === 'decline') await drop();
    else {
      const mine = await store.friendsOf(id), my = await store.asks(id), asked = my.in.some(r => r.code === other.code);
      if (!mine.some(f => f.code === other.code)) {
        if (path === 'accept' && !asked) return fail(404, 'gone');
        if (mine.length + (asked ? 0 : my.out.length) >= FRIEND_MAX) return fail(409, 'full');
        if (asked) { if ((await store.friendsOf(other.id)).length >= FRIEND_MAX) return fail(409, 'theirs_full'); await store.link(id, other.id, now); await drop(); }
        else if (!my.out.includes(other.code)) { if ((await store.asks(other.id)).in.length >= REQUEST_MAX) return fail(409, 'theirs_full'); await store.ask(id, other.id, now); }
      }
    }
  } else if (path === 'bag') {
    const mine = await store.friendsOf(id), one = body.code === undefined || body.code === null ? null : cleanCode(body.code), to = one === null ? mine : mine.filter(f => f.code === one);
    if (one !== null && !to.length) return fail(404, 'gone');
    for (const f of to) {
      const other = await store.byCode(f.code); if (!other) continue; const last = await store.bag(id, other.id);
      if (last && now - last.made < BAG_EVERY) { if (one !== null) return fail(409, 'wait'); continue; }
      await store.putBag(id, other.id, now);
    }
  } else if (path === 'open') {
    const other = await store.byCode(cleanCode(body.code)), b = other && await store.bag(other.id, id);
    if (!other || !b || b.opened || now - b.made > BAG_KEEP) return fail(404, 'gone');
    if (await store.opened(id, now - 24 * HOUR) >= BAG_DAY_MAX) return fail(409, 'day_full');
    await store.openBag(other.id, id, now);
  } else if (path === 'trade' || path === 'answer' || path === 'agree' || path === 'refuse' || path === 'got') {
    const tid = body.trade; if (!okTrade(tid)) return fail(400, 'bad');
    if (path === 'trade') {
      const give = cleanItems(body.give), other = await store.byCode(cleanCode(body.code));
      if (!give) return fail(400, 'bad'); if (!other) return fail(404, 'unknown'); if (other.id === id) return fail(400, 'self');
      const was = await store.trade(tid);
      if (was) { if (was.a !== id || was.b !== other.id) return fail(400, 'bad'); }   // sent twice because the first answer got lost on the way: still the one trade
      else {
        if (!(await store.friendsOf(id)).some(f => f.code === other.code)) return fail(404, 'gone');
        const mine = (await store.tradesOf(id, [])).filter(t => openAt(t, now));
        if (mine.some(t => t.a === other.id || t.b === other.id)) return fail(409, 'trade_open');
        if (mine.length >= TRADE_OPEN_MAX) return fail(409, 'trade_full');
        if ((await store.tradesOf(other.id, [])).filter(t => openAt(t, now)).length >= TRADE_OPEN_MAX) return fail(409, 'theirs_trade_full');
        if (!await store.addTrade({ id: tid, a: id, b: other.id, state: 'asked', giveA: give, giveB: [], made: now, at: now, gotA: false, gotB: false })) return fail(409, 'busy');
      }
    } else {
      let t = await store.trade(tid); if (!t || (t.a !== id && t.b !== id)) return fail(404, 'gone');
      if (waiting(t) && !openAt(t, now)) { await store.moveTrade(t.id, t.state, 'expired', t.at); t = (await store.trade(tid)) ?? t; }   // nobody moved in time: both take their own things back
      const asker = t.a === id;
      if (path === 'answer') {
        const give = cleanItems(body.give); if (!give) return fail(400, 'bad');
        if (asker || t.state !== 'asked') return fail(409, 'gone');
        if (await store.tradesDone(id, now - 24 * HOUR) >= TRADE_DAY_MAX) return fail(409, 'trade_day');
        if (!await store.moveTrade(t.id, 'asked', 'answered', now, give)) return fail(409, 'gone');
      } else if (path === 'agree') {
        if (!asker || t.state !== 'answered') return fail(409, 'gone');
        if (await store.tradesDone(id, now - 24 * HOUR) >= TRADE_DAY_MAX) return fail(409, 'trade_day');
        if (await store.tradesDone(t.b, now - 24 * HOUR) >= TRADE_DAY_MAX) return fail(409, 'theirs_trade_day');
        if (!await store.moveTrade(t.id, 'answered', 'agreed', now)) return fail(409, 'gone');
      } else if (path === 'refuse') {
        for (let n = 0; n < 3; n++) { const x = await store.trade(tid); if (!x || !waiting(x) || await store.moveTrade(x.id, x.state, 'declined', now)) break; }   // the other one may move in the same moment: look again
        if ((await store.trade(tid))?.state === 'agreed') return fail(409, 'done');   // they were faster: the trade stands
      } else {
        if (waiting(t)) return fail(409, 'bad');
        await store.gotTrade(t.id, asker ? 'a' : 'b'); await store.sweepTrades(now - 2 * 24 * HOUR, now - 60 * 24 * HOUR);
      }
    }
  } else if (path !== 'join' && path !== 'friends') return fail(400, 'bad');
  const a = await store.asks(id), g = await store.bags(id, now - BAG_KEEP, now - BAG_EVERY);
  const asked = Array.isArray(body.mine) ? [...new Set((body.mine as unknown[]).filter(okTrade))].slice(0, 40) : [];
  const rows = (await store.tradesOf(id, asked)).filter(t => t.a === id || t.b === id);
  const trades = rows.map((t): TradeRow => { const mine = t.a === id; return { id: t.id, code: mine ? t.codeB : t.codeA, mine, state: waiting(t) && !openAt(t, now) ? 'expired' : t.state, give: mine ? t.giveA : t.giveB, get: mine ? t.giveB : t.giveA, at: t.at }; });
  return { status: 200, body: { now, code: me.code, friends: await store.friendsOf(id), requests: a.in, sent: a.out, bags: g.in, bagged: g.out, opens: Math.max(0, BAG_DAY_MAX - await store.opened(id, now - 24 * HOUR)),
    trades, gone: asked.filter(x => !rows.some(t => t.id === x)), tradesLeft: Math.max(0, TRADE_DAY_MAX - await store.tradesDone(id, now - 24 * HOUR)) } };
}

/** A store in memory: for the tests and for the server used while developing. */
export class MemoryFriends implements FriendStore {
  private p = new Map<string, { id: string; keyHash: string; code: string; seen: number }>(); private l = new Set<string>(); private q = new Map<string, number>();
  private g = new Map<string, { made: number; opened: number }>(); private t = new Map<string, Trade>();
  async trade(id: string) { const x = this.t.get(id); return x ? { ...x } : null; }
  async addTrade(x: Trade) { if (this.t.has(x.id)) return false; this.t.set(x.id, { ...x }); return true; }
  async moveTrade(id: string, from: TradeState, to: TradeState, at: number, giveB?: TradeItem[]) { const x = this.t.get(id); if (!x || x.state !== from) return false; x.state = to; x.at = at; if (giveB) x.giveB = giveB; return true; }
  async gotTrade(id: string, side: 'a' | 'b') { const x = this.t.get(id); if (x) { if (side === 'a') x.gotA = true; else x.gotB = true; } }
  async tradesOf(id: string, also: readonly string[]) { return [...this.t.values()].filter(x => (x.a === id && (!x.gotA || also.includes(x.id))) || (x.b === id && (!x.gotB || also.includes(x.id)))).sort((p, q) => p.made - q.made).map(x => ({ ...x, codeA: this.p.get(x.a)!.code, codeB: this.p.get(x.b)!.code })); }
  async tradesDone(id: string, since: number) { return [...this.t.values()].filter(x => x.state === 'agreed' && x.at > since && (x.a === id || x.b === id)).length; }
  async sweepTrades(before: number, agreedBefore: number) { for (const [k, x] of this.t) if (x.gotA && x.gotB && x.at < (x.state === 'agreed' ? agreedBefore : before)) this.t.delete(k); }
  async bag(a: string, b: string) { return this.g.get(`${a}>${b}`) ?? null; }
  async putBag(a: string, b: string, now: number) { this.g.set(`${a}>${b}`, { made: now, opened: 0 }); }
  async openBag(a: string, b: string, now: number) { const x = this.g.get(`${a}>${b}`); if (x) x.opened = now; }
  async bags(id: string, since: number, sentSince: number) { const k = [...this.g], code = (x: string) => this.p.get(x)!.code; return { in: k.filter(([x, v]) => x.endsWith(`>${id}`) && !v.opened && v.made > since).map(([x, v]) => ({ code: code(x.split('>')[0]), seen: v.made })), out: k.filter(([x, v]) => x.startsWith(`${id}>`) && v.made > sentSince).map(([x, v]) => ({ code: code(x.split('>')[1]), seen: v.made })) }; }
  async opened(id: string, since: number) { return [...this.g].filter(([x, v]) => x.endsWith(`>${id}`) && v.opened > since).length; }
  async ask(a: string, b: string, now: number) { this.q.set(`${a}>${b}`, now); }
  async unask(a: string, b: string) { this.q.delete(`${a}>${b}`); }
  async asks(id: string) { const k = [...this.q]; return { in: k.filter(([x]) => x.endsWith(`>${id}`)).map(([x, at]) => ({ code: this.p.get(x.split('>')[0])!.code, seen: at })), out: k.filter(([x]) => x.startsWith(`${id}>`)).map(([x]) => this.p.get(x.split('>')[1])!.code) }; }
  async player(id: string) { return this.p.get(id) ?? null; }
  async byCode(code: string) { return [...this.p.values()].find(x => x.code === code) ?? null; }
  async addPlayer(x: { id: string; keyHash: string; code: string; now: number }) { this.p.set(x.id, { id: x.id, keyHash: x.keyHash, code: x.code, seen: x.now }); }
  async touch(id: string, now: number) { const x = this.p.get(id); if (x) x.seen = now; }
  async link(a: string, b: string) { this.l.add(`${a}>${b}`); this.l.add(`${b}>${a}`); }
  async unlink(a: string, b: string) { this.l.delete(`${a}>${b}`); this.l.delete(`${b}>${a}`); }
  async friendsOf(id: string) { return [...this.l].filter(x => x.startsWith(`${id}>`)).map(x => this.p.get(x.split('>')[1])!).map(x => ({ code: x.code, seen: x.seen })).sort((x, y) => x.code < y.code ? -1 : 1); }
}
