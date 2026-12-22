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
}
/** No I, O, 0 or 1: nothing that reads two ways. */
export const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', CODE_LENGTH = 8, FRIEND_MAX = 50, /** Requests that may wait for one player's answer. */ REQUEST_MAX = 20;
export type FriendError = 'bad' | 'key' | 'self' | 'unknown' | 'full' | 'theirs_full' | 'busy' | 'gone';
/** A friend counts as online while their game has asked the server within this time (the game asks every CHECK_MS while it is open). */
export const CHECK_MS = 180_000, ONLINE_MS = 2 * CHECK_MS + 60_000;
/** What to say about a friend last seen `ago` ms before now. Offline: "Last active within N hours", rounded up, then days. */
export function activeText(ago: number): { on: boolean; text: string } {
  if (ago <= ONLINE_MS) return { on: true, text: 'Online' };
  const h = Math.max(1, Math.ceil(ago / 3_600_000)); if (h <= 48) return { on: false, text: `Last active within ${h} ${h === 1 ? 'hour' : 'hours'}` };
  return { on: false, text: `Last active ${Math.floor(h / 24)} days ago` };
}
export type FriendList = { /** The server's clock, to tell how long ago a friend was seen whatever the device's clock says. */ now: number; code: string; friends: FriendRow[]; /** Waiting for my answer. */ requests: FriendRow[]; /** Codes I asked, still unanswered. */ sent: string[] };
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

/** One call. path: join (make or find me), friends (my lists), add (ask a code to be friends; if they asked me first we are friends at once), accept, decline (their request, or take back mine), remove. */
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
    if (path === 'remove') { await store.unlink(id, other.id); await drop(); }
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
  } else if (path !== 'join' && path !== 'friends') return fail(400, 'bad');
  const a = await store.asks(id);
  return { status: 200, body: { now, code: me.code, friends: await store.friendsOf(id), requests: a.in, sent: a.out } };
}

/** A store in memory: for the tests and for the server used while developing. */
export class MemoryFriends implements FriendStore {
  private p = new Map<string, { id: string; keyHash: string; code: string; seen: number }>(); private l = new Set<string>(); private q = new Map<string, number>();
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
