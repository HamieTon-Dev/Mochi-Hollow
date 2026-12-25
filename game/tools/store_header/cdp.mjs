// A very small driver for the hidden Edge window (Chrome DevTools Protocol over Node's own WebSocket).
import { writeFileSync } from 'node:fs';
export async function connect(port = 9333) {
  const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json(), page = list.find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const wait = new Map(), hear = new Map();
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) { const w = wait.get(d.id); wait.delete(d.id); if (w) d.error ? w.j(new Error(`${w.method}: ${d.error.message}`)) : w.r(d.result); } else for (const fn of hear.get(d.method) ?? []) fn(d.params); };
  const send = (method, params = {}) => new Promise((r, j) => { wait.set(++id, { r, j, method }); ws.send(JSON.stringify({ id, method, params })); });
  const on = (method, fn) => { hear.set(method, [...(hear.get(method) ?? []), fn]); };
  const run = async (expression, awaitPromise = true) => {
    const o = await send('Runtime.evaluate', { expression, awaitPromise, returnByValue: true, userGesture: true });
    if (o.exceptionDetails) throw new Error('page: ' + (o.exceptionDetails.exception?.description ?? o.exceptionDetails.text));
    return o.result.value;
  };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async (expression, ms = 60000, every = 250) => { const t0 = Date.now(); for (;;) { const v = await run(expression).catch(() => null); if (v) return v; if (Date.now() - t0 > ms) throw new Error('waited too long for: ' + expression); await sleep(every); } };
  /** A look at the page, scaled down, as a JPEG file. */
  const look = async (file, w, h, scale = 0.3334) => { const o = await send('Page.captureScreenshot', { format: 'jpeg', quality: 88, clip: { x: 0, y: 0, width: w, height: h, scale } }); writeFileSync(file, Buffer.from(o.data, 'base64')); };
  await send('Page.enable'); await send('Runtime.enable');
  const said = [];
  on('Runtime.exceptionThrown', p => said.push('EXCEPTION ' + (p.exceptionDetails.exception?.description ?? p.exceptionDetails.text).slice(0, 300)));
  on('Runtime.consoleAPICalled', p => { if (p.type === 'error' || p.type === 'warning') said.push(p.type.toUpperCase() + ' ' + p.args.map(a => a.value ?? a.description ?? '').join(' ').slice(0, 300)); });
  return { send, on, run, sleep, until, look, said, close: () => ws.close() };
}
/** Put into every page before its own code: the page's clock and animation frames, which the filming can hold and step. */
export const clock = shiftMs => `(() => {
  if (window.__vt) return;
  const P = performance, realNow = P.now.bind(P), RD = Date, realRAF = window.requestAnimationFrame.bind(window);
  const V = window.__vt = { stepped: false, t: 0, off: 0, cbs: new Map(), next: 1, realRAF, realNow, frames: 0, pumping: false };
  const epoch0 = RD.now() - realNow(), SHIFT = ${shiftMs};
  const now = () => V.stepped ? V.t : realNow() - V.off;
  P.now = now;
  class FD extends RD { constructor(...a) { if (a.length) super(...a); else super(epoch0 + now() + SHIFT); } static now() { return epoch0 + now() + SHIFT; } }
  window.Date = FD;
  const run = t => { const cbs = V.cbs; V.cbs = new Map(); for (const fn of cbs.values()) { try { fn(t); } catch (e) { console.error(e); } } };
  const pump = () => { V.pumping = false; if (!V.stepped) run(now()); };
  const ask = () => { if (!V.stepped && !V.pumping) { V.pumping = true; realRAF(pump); } };
  window.requestAnimationFrame = fn => { const id = V.next++; V.cbs.set(id, fn); ask(); return id; };
  window.cancelAnimationFrame = id => { V.cbs.delete(id); };
  V.hold = () => { if (!V.stepped) { V.t = now(); V.stepped = true; } };
  V.free = () => { if (V.stepped) { V.off = realNow() - V.t; V.stepped = false; if (V.cbs.size) ask(); } };
  V.frame = dt => { V.t += dt; V.frames++; run(V.t); };
})();`;
