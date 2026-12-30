// Tries the one-file server (dist/worker.js) exactly as it gets pasted into Cloudflare's editor, against a real, empty SQLite.
// Usage: node try_bundle.mjs dist/worker.js      (build.sh runs it)
import { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const worker = (await import(pathToFileURL(resolve(process.argv[2])).href)).default;
const db = new DatabaseSync(':memory:');
const d1 = {
  prepare: q => ({ bind: (...a) => { const st = () => db.prepare(q); return { first: async () => { const r = st().get(...a); return r ? { ...r } : null; }, all: async () => ({ results: st().all(...a).map(r => ({ ...r })) }), run: async () => ({ meta: { changes: Number(st().run(...a).changes) } }), now: () => { st().run(...a); } }; } }),
  batch: async l => { db.exec('BEGIN'); try { for (const s of l) s.now(); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } },
};
const who = n => ({ id: String(n).padStart(32, 'a'), key: String(n).padStart(48, 'b') });
const post = async (path, body) => { const r = await worker.fetch(new Request('https://friends.example/v1/' + path, { method: 'POST', body: JSON.stringify(body) }), { DB: d1 }); return [r.status, await r.json()]; };
const page = async env => (await worker.fetch(new Request('https://friends.example/'), env)).text();
const must = (ok, what) => { if (!ok) { console.error('FAILED: ' + what); process.exit(1); } };
must(/NOT READY.*variable name DB/.test(await page({})), 'the page without a database');
must(/friends server: ready\./.test(await page({ DB: d1 })), 'the page with an empty database');
const [s1, a] = await post('join', who(1)), [s2, b] = await post('join', who(2));
must(s1 === 200 && s2 === 200 && /^[A-Z0-9]{8}$/.test(a.code), 'two players join');
await post('add', { ...who(2), code: a.code }); const [s3, l] = await post('accept', { ...who(1), code: b.code });
must(s3 === 200 && l.friends.length === 1, 'they become friends');
const [s4, t] = await post('trade', { ...who(1), code: b.code, trade: 'c'.repeat(24), give: [{ k: 'c', id: 'sprout_meadow.breezebun' }] });
must(s4 === 200 && t.trades[0].state === 'asked', 'a trade is offered');
const [s5, bag] = await post('bag', { ...who(1), code: b.code });
must(s5 === 200 && bag.bagged.length === 1, 'a coin bag is sent');
must(db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table'").get().n === 5, 'five tables');
console.log('The one-file server works: page, join, friends, trade, coin bag, 5 tables.');
