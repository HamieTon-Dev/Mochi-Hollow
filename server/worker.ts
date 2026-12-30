// Mochi Hollow friends server: a Cloudflare Worker with a D1 database. The rules are in game/src/game/friendsCore.ts.
// Not deployed by anyone but the owner: see README.md.
import { friendRequest } from '../game/src/game/friendsCore.ts';
import { ready, store, type D1 } from './store.ts';

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'content-type' };
const say = (text: string, status = 200) => new Response(text, { status, headers: { ...CORS, 'content-type': 'text/plain; charset=utf-8' } });
export default {
  async fetch(req: Request, env: { DB?: D1 }): Promise<Response> {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    const db = env.DB;
    if (req.method !== 'POST') {   // opened in a browser: says whether everything is in place, so the one who puts it online can see it
      if (!db) return say('Mochi Hollow friends server: NOT READY. The database is not connected. Add a D1 database binding with the variable name DB.');
      try { await ready(db); } catch { return say('Mochi Hollow friends server: NOT READY. The database is connected but its tables could not be made.'); }
      return say('Mochi Hollow friends server: ready.');
    }
    if (!db) return Response.json({ error: 'busy' }, { status: 503, headers: CORS });
    const path = new URL(req.url).pathname.replace(/^\/v1\//, '');
    let body: Record<string, unknown>; try { body = await req.json(); } catch { return Response.json({ error: 'bad' }, { status: 400, headers: CORS }); }
    try { await ready(db); const r = await friendRequest(store(db), path, body, Date.now()); return Response.json(r.body, { status: r.status, headers: CORS }); }
    catch { return Response.json({ error: 'busy' }, { status: 503, headers: CORS }); }   // the database said no (a daily limit, a hiccup): the game shows "busy, try again"
  },
};
