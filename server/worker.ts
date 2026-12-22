// Mochi Hollow friends server: a Cloudflare Worker with a D1 database. The rules are in game/src/game/friendsCore.ts.
// Not deployed by anyone but the owner: see README.md.
import { friendRequest, type FriendStore } from '../game/src/game/friendsCore.ts';

type D1 = { prepare(q: string): { bind(...v: unknown[]): { first<T>(): Promise<T | null>; all<T>(): Promise<{ results: T[] }>; run(): Promise<unknown> } }; batch(l: unknown[]): Promise<unknown> };
const store = (db: D1): FriendStore => ({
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
  async friendsOf(id) { return (await db.prepare('SELECT p.code AS code, p.seen AS seen FROM friends f JOIN players p ON p.id = f.b WHERE f.a = ? ORDER BY p.code').bind(id).all<{ code: string; seen: number }>()).results; },
});
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'content-type' };
export default {
  async fetch(req: Request, env: { DB: D1 }): Promise<Response> {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    const path = new URL(req.url).pathname.replace(/^\/v1\//, '');
    if (req.method !== 'POST') return new Response('Mochi Hollow friends', { headers: CORS });
    let body: Record<string, unknown>; try { body = await req.json(); } catch { return Response.json({ error: 'bad' }, { status: 400, headers: CORS }); }
    const r = await friendRequest(store(env.DB), path, body, Date.now()); return Response.json(r.body, { status: r.status, headers: CORS });
  },
};
