// Local helper for filming the game: serves the test build, takes frames the page sends, serves them back.
// Only listens on this computer (127.0.0.1).
import { createServer } from 'node:http';
import { createReadStream, createWriteStream, existsSync, statSync, mkdirSync } from 'node:fs';
import { extname, join, normalize, dirname } from 'node:path';
const [port, game, hdr] = [Number(process.argv[2]), process.argv[3], process.argv[4]];
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.txt': 'text/plain' };
const safe = (root, p) => { const f = normalize(join(root, decodeURIComponent(p))); return f.startsWith(normalize(root)) ? f : null; };
createServer((req, res) => {
  const u = new URL(req.url, 'http://x'); res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', '*'); res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') { res.writeHead(204).end(); return; }
  if (req.method === 'POST' && u.pathname === '/put') {
    const f = safe(hdr, u.searchParams.get('name') ?? ''); if (!f) { res.writeHead(400).end('bad name'); return; }
    mkdirSync(dirname(f), { recursive: true }); const out = createWriteStream(f); req.pipe(out); out.on('finish', () => res.writeHead(200).end('ok')); out.on('error', e => res.writeHead(500).end(String(e))); return;
  }
  let f = u.pathname.startsWith('/hdr/') ? safe(hdr, u.pathname.slice(5)) : safe(game, u.pathname === '/' ? '/index.html' : u.pathname);
  if (!f || !existsSync(f) || !statSync(f).isFile()) { res.writeHead(404).end('not found'); return; }
  const size = statSync(f).size, range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '');
  res.setHeader('Content-Type', TYPES[extname(f).toLowerCase()] ?? 'application/octet-stream'); res.setHeader('Accept-Ranges', 'bytes');
  if (range) { const a = Number(range[1]), b = range[2] ? Number(range[2]) : size - 1; res.writeHead(206, { 'Content-Range': `bytes ${a}-${b}/${size}`, 'Content-Length': b - a + 1 }); createReadStream(f, { start: a, end: b }).pipe(res); }
  else { res.writeHead(200, { 'Content-Length': size }); createReadStream(f).pipe(res); }
}).listen(port, '127.0.0.1', () => console.log('filming helper on', port));
