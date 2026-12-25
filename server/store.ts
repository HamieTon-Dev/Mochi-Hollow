// What the friends server remembers, in a Cloudflare D1 database (SQLite). The rules are in game/src/game/friendsCore.ts.
// In its own file so that the tests can run exactly these statements against a real SQLite (game/tests/friendsServer.test.ts).
import type { FriendStore, Trade, TradeItem, TradeState } from '../game/src/game/friendsCore.ts';

export type D1 = { prepare(q: string): { bind(...v: unknown[]): { first<T>(): Promise<T | null>; all<T>(): Promise<{ results: T[] }>; run(): Promise<{ meta?: { changes?: number } }> } }; batch(l: unknown[]): Promise<unknown> };
/** The tables, as in schema.sql (a test keeps the two the same). The server makes whatever is missing the first time it is used, so putting it online needs no SQL typed by hand, and an update that adds a table needs nothing at all. */
export const TABLES: readonly string[] = [
  'CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, key_hash TEXT NOT NULL, code TEXT NOT NULL UNIQUE, made INTEGER NOT NULL, seen INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS friends (a TEXT NOT NULL, b TEXT NOT NULL, made INTEGER NOT NULL, PRIMARY KEY (a, b))',
  'CREATE TABLE IF NOT EXISTS asks (a TEXT NOT NULL, b TEXT NOT NULL, made INTEGER NOT NULL, PRIMARY KEY (a, b))',
  'CREATE INDEX IF NOT EXISTS asks_to ON asks (b)',
  'CREATE TABLE IF NOT EXISTS bags (a TEXT NOT NULL, b TEXT NOT NULL, made INTEGER NOT NULL, opened INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (a, b))',
  'CREATE INDEX IF NOT EXISTS bags_to ON bags (b)',
  'CREATE TABLE IF NOT EXISTS trades (id TEXT PRIMARY KEY, a TEXT NOT NULL, b TEXT NOT NULL, state TEXT NOT NULL, give_a TEXT NOT NULL, give_b TEXT NOT NULL, made INTEGER NOT NULL, at INTEGER NOT NULL, got_a INTEGER NOT NULL DEFAULT 0, got_b INTEGER NOT NULL DEFAULT 0)',
  'CREATE INDEX IF NOT EXISTS trades_a ON trades (a)',
  'CREATE INDEX IF NOT EXISTS trades_b ON trades (b)',
];
const made = new WeakMap<object, Promise<unknown>>();
/** Makes the missing tables, once for as long as this copy of the server runs; a failure is tried again at the next call. */
export function ready(db: D1): Promise<unknown> {
  let p = made.get(db);
  if (!p) { p = db.batch(TABLES.map(q => db.prepare(q).bind())); made.set(db, p); p.catch(() => made.delete(db)); }
  return p;
}
type TradeSql = { id: string; a: string; b: string; state: TradeState; give_a: string; give_b: string; made: number; at: number; got_a: number; got_b: number };
const items = (x: string): TradeItem[] => { try { const v: unknown = JSON.parse(x); return Array.isArray(v) ? v as TradeItem[] : []; } catch { return []; } };
const tradeOf = (r: TradeSql): Trade => ({ id: r.id, a: r.a, b: r.b, state: r.state, giveA: items(r.give_a), giveB: items(r.give_b), made: r.made, at: r.at, gotA: !!r.got_a, gotB: !!r.got_b });
const changed = (r: { meta?: { changes?: number } }): boolean => (r.meta?.changes ?? 0) > 0;
export const store = (db: D1): FriendStore => ({
  async player(id) { const r = await db.prepare('SELECT id, key_hash, code FROM players WHERE id = ?').bind(id).first<{ id: string; key_hash: string; code: string }>(); return r ? { id: r.id, keyHash: r.key_hash, code: r.code } : null; },
  byCode: code => db.prepare('SELECT id, code FROM players WHERE code = ?').bind(code).first<{ id: string; code: string }>(),
  async addPlayer(p) { await db.prepare('INSERT INTO players (id, key_hash, code, made, seen) VALUES (?, ?, ?, ?, ?)').bind(p.id, p.keyHash, p.code, p.now, p.now).run(); },
  async touch(id, now) { await db.prepare('UPDATE players SET seen = ? WHERE id = ?').bind(now, id).run(); },
  async link(a, b, now) { await db.batch([db.prepare('INSERT OR IGNORE INTO friends (a, b, made) VALUES (?, ?, ?)').bind(a, b, now), db.prepare('INSERT OR IGNORE INTO friends (a, b, made) VALUES (?, ?, ?)').bind(b, a, now)]); },
  async unlink(a, b) { await db.batch([db.prepare('DELETE FROM friends WHERE a = ? AND b = ?').bind(a, b), db.prepare('DELETE FROM friends WHERE a = ? AND b = ?').bind(b, a)]); },
  bag: (a, b) => db.prepare('SELECT made, opened FROM bags WHERE a = ? AND b = ?').bind(a, b).first<{ made: number; opened: number }>(),
  async putBag(a, b, now) { await db.prepare('INSERT INTO bags (a, b, made, opened) VALUES (?, ?, ?, 0) ON CONFLICT (a, b) DO UPDATE SET made = excluded.made, opened = 0').bind(a, b, now).run(); },
  async openBag(a, b, now) { await db.prepare('UPDATE bags SET opened = ? WHERE a = ? AND b = ?').bind(now, a, b).run(); },
  async bags(id, since, sentSince) {
    const got = (await db.prepare('SELECT p.code AS code, g.made AS seen FROM bags g JOIN players p ON p.id = g.a WHERE g.b = ? AND g.opened = 0 AND g.made > ? ORDER BY g.made').bind(id, since).all<{ code: string; seen: number }>()).results;
    const out = (await db.prepare('SELECT p.code AS code, g.made AS seen FROM bags g JOIN players p ON p.id = g.b WHERE g.a = ? AND g.made > ?').bind(id, sentSince).all<{ code: string; seen: number }>()).results;
    return { in: got, out };
  },
  async opened(id, since) { return (await db.prepare('SELECT COUNT(*) AS n FROM bags WHERE b = ? AND opened > ?').bind(id, since).first<{ n: number }>())?.n ?? 0; },
  async ask(a, b, now) { await db.prepare('INSERT OR IGNORE INTO asks (a, b, made) VALUES (?, ?, ?)').bind(a, b, now).run(); },
  async unask(a, b) { await db.prepare('DELETE FROM asks WHERE a = ? AND b = ?').bind(a, b).run(); },
  async asks(id) {
    const got = (await db.prepare('SELECT p.code AS code, q.made AS seen FROM asks q JOIN players p ON p.id = q.a WHERE q.b = ? ORDER BY q.made').bind(id).all<{ code: string; seen: number }>()).results;
    const out = (await db.prepare('SELECT p.code AS code FROM asks q JOIN players p ON p.id = q.b WHERE q.a = ? ORDER BY q.made').bind(id).all<{ code: string }>()).results;
    return { in: got, out: out.map(r => r.code) };
  },
  async friendsOf(id) { return (await db.prepare('SELECT p.code AS code, p.seen AS seen FROM friends f JOIN players p ON p.id = f.b WHERE f.a = ? ORDER BY p.code').bind(id).all<{ code: string; seen: number }>()).results; },  async trade(id) { const r = await db.prepare('SELECT * FROM trades WHERE id = ?').bind(id).first<TradeSql>(); return r ? tradeOf(r) : null; },
  async addTrade(t) { return changed(await db.prepare('INSERT OR IGNORE INTO trades (id, a, b, state, give_a, give_b, made, at, got_a, got_b) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0)').bind(t.id, t.a, t.b, t.state, JSON.stringify(t.giveA), JSON.stringify(t.giveB), t.made, t.at).run()); },
  // the state is part of the WHERE: of two steps sent in the same moment only one finds the trade as it expects it
  async moveTrade(id, from, to, at, giveB) {
    return changed(giveB ? await db.prepare('UPDATE trades SET state = ?, at = ?, give_b = ? WHERE id = ? AND state = ?').bind(to, at, JSON.stringify(giveB), id, from).run()
      : await db.prepare('UPDATE trades SET state = ?, at = ? WHERE id = ? AND state = ?').bind(to, at, id, from).run());
  },
  async gotTrade(id, side) { await db.prepare(side === 'a' ? 'UPDATE trades SET got_a = 1 WHERE id = ?' : 'UPDATE trades SET got_b = 1 WHERE id = ?').bind(id).run(); },
  async tradesOf(id, also) {
    const named = also.length ? ` OR t.id IN (${also.map(() => '?').join(', ')})` : '';
    const rows = (await db.prepare(`SELECT t.*, pa.code AS code_a, pb.code AS code_b FROM trades t JOIN players pa ON pa.id = t.a JOIN players pb ON pb.id = t.b WHERE (t.a = ? AND (t.got_a = 0${named})) OR (t.b = ? AND (t.got_b = 0${named})) ORDER BY t.made`)
      .bind(id, ...also, id, ...also).all<TradeSql & { code_a: string; code_b: string }>()).results;
    return rows.map(r => ({ ...tradeOf(r), codeA: r.code_a, codeB: r.code_b }));
  },
  async tradesDone(id, since) { return (await db.prepare("SELECT COUNT(*) AS n FROM trades WHERE state = 'agreed' AND at > ? AND (a = ? OR b = ?)").bind(since, id, id).first<{ n: number }>())?.n ?? 0; },
  async sweepTrades(before, agreedBefore) { await db.prepare("DELETE FROM trades WHERE got_a = 1 AND got_b = 1 AND at < CASE WHEN state = 'agreed' THEN ? ELSE ? END").bind(agreedBefore, before).run(); },
});
