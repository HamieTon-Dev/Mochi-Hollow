// Mochi Hollow friends server: a Cloudflare Worker with a D1 database. The rules are in game/src/game/friendsCore.ts.
// Not deployed by anyone but the owner: see README.md.
import { friendRequest } from '../game/src/game/friendsCore.ts';
import { store, type D1 } from './store.ts';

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
