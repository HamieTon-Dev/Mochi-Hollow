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
}
/** No I, O, 0 or 1: nothing that reads two ways. */
export const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', CODE_LENGTH = 8, FRIEND_MAX = 50, /** Requests that may wait for one player's answer. */ REQUEST_MAX = 20;
/** Coin bags (provisional numbers, the owner has not seen them): one bag to each friend every BAG_EVERY, a bag waits BAG_KEEP, and a player opens at most BAG_DAY_MAX in any 24 hours. What is inside is worked out on the receiver's device from their own income (game/friendGifts.ts): the server never handles coins. */
export const HOUR = 3_600_000, BAG_EVERY = 20 * HOUR, BAG_KEEP = 7 * 24 * HOUR, BAG_DAY_MAX = 10;
export type FriendError = 'bad' | 'key' | 'self' | 'unknown' | 'full' | 'theirs_full' | 'busy' | 'gone' | 'wait' | 'day_full';
/** A friend counts as online while their game has asked the server within this time (the game asks every CHECK_MS while it is open). */
export const CHECK_MS = 180_000, ONLINE_MS = 2 * CHECK_MS + 60_000;
/** What to say about a friend last seen `ago` ms before now. Offline: "Last active within N hours", rounded up, then days. */
export function activeText(ago: number): { on: boolean; text: string } {
  if (ago <= ONLINE_MS) return { on: true, text: 'Online' };
  const h = Math.max(1, Math.ceil(ago / 3_600_000)); if (h <= 48) return { on: false, text: `Last active within ${h} ${h === 1 ? 'hour' : 'hours'}` };
  return { on: false, text: `Last active ${Math.floor(h / 24)} days ago` };
}
export type FriendList = { /** The server's clock, to tell how long ago a friend was seen whatever the device's clock says. */ now: number; code: string; friends: FriendRow[]; /** Waiting for my answer. */ requests: FriendRow[]; /** Codes I asked, still unanswered. */ sent: string[]; /** Coin bags that wait for me (seen = when sent). */ bags: FriendRow[]; /** Friends I sent a bag to and cannot send to again yet (seen = when sent). */ bagged: FriendRow[]; /** Bags I may still open today. */ opens: number };
export type FriendReply = { status: number; body: { error: FriendError } | FriendList };

/** A code as typed: any case, with or without the dash or spaces. */
export const cleanCode = (x: unknown): string => String(x ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
/** A code as shown: ABCD-EFGH. */
export const showCode = (c: string): string => c.length === CODE_LENGTH ? `${c.slice(0, 4)}-${c.slice(4)}` : c;
const okId = (x: unknown): x is string => typeof x === 'string' && /^[a-f0-9]{32,64}$/.test(x);
async function hashOf(key: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key)); return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
}
export function newCode(): string { const b = crypto.getRandomValues(new Uint8Array(CODE_LENGTH)); return [...b].map(x => CODE_LETTERS[x % CODE_LETTERS.length]).join(''); }

/** One call. path: join (make or find me), friends (my lists), add (ask a code to be friends; if they asked me first we are friends at once), accept, decline (their request, or take back mine), remove, bag (send a coin bag to one friend, or with no code to every friend who can get one), open (a friend's bag). */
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
    if (path === 'remove') { await store.unlink(id, other.id); await drop(); }   // bags between the two stay as rows, so removing and adding again does not give a second bag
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
  } else if (path !== 'join' && path !== 'friends') return fail(400, 'bad');
  const a = await store.asks(id), g = await store.bags(id, now - BAG_KEEP, now - BAG_EVERY);
  return { status: 200, body: { now, code: me.code, friends: await store.friendsOf(id), requests: a.in, sent: a.out, bags: g.in, bagged: g.out, opens: Math.max(0, BAG_DAY_MAX - await store.opened(id, now - 24 * HOUR)) } };
}

/** A store in memory: for the tests and for the server used while developing. */
export class MemoryFriends implements FriendStore {
  private p = new Map<string, { id: string; keyHash: string; code: string; seen: number }>(); private l = new Set<string>(); private q = new Map<string, number>();
  private g = new Map<string, { made: number; opened: number }>();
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
