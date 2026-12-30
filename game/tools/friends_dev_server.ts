// A friends server for developing: the real rules (src/game/friendsCore.ts) with everything kept in memory.
//   node tools/friends_dev_server.ts [port]     then build the game with VITE_FRIENDS_URL=http://localhost:<port>
import { createServer } from 'node:http';
import { friendRequest, MemoryFriends } from '../src/game/friendsCore.ts';
const db = new MemoryFriends(), port = Number(process.argv[2] ?? 5190), CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'content-type' };
createServer((req, res) => {
  if (req.method !== 'POST') { res.writeHead(req.method === 'OPTIONS' ? 204 : 200, CORS).end(); return; }
  let raw = ''; req.on('data', d => { raw += d; }); req.on('end', () => { void (async () => {
    let body: Record<string, unknown>; try { body = JSON.parse(raw); } catch { res.writeHead(400, CORS).end('{"error":"bad"}'); return; }
    const r = await friendRequest(db, (req.url ?? '').replace(/^\/v1\//, ''), body, Date.now()); res.writeHead(r.status, { ...CORS, 'content-type': 'application/json' }).end(JSON.stringify(r.body));
  })(); });
}).listen(port, () => console.log('friends dev server on', port));
