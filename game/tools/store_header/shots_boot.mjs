// Opens the game in the hidden browser at a phone's or tablet's size (points and pixel ratio) with the copied save, and walks into the town with all buttons showing.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { connect, clock } from './cdp.mjs';
export async function shotBoot(W, cw, ch, dsf) {
  const c = await connect();
  await c.send('Emulation.setDeviceMetricsOverride', { width: cw, height: ch, deviceScaleFactor: dsf, mobile: false });
  await c.send('Page.addScriptToEvaluateOnNewDocument', { source: clock(140 * 86400000) });
  await c.send('Page.navigate', { url: 'http://127.0.0.1:5191/hdr/tool/blank.html' }); await c.sleep(700);
  await c.run(`(async () => { for (const k of ['mh_save_main', 'mh_settings_v1']) { const r = await fetch('/hdr/save/' + k + '.txt'); if (r.ok) localStorage.setItem(k, await r.text()); } localStorage.removeItem('mh_save_backup'); return 1; })()`);
  await c.send('Page.navigate', { url: 'http://127.0.0.1:5191/' });
  await c.until(`!!(window.game && game.scene.getScenes(true).some(s => s.scene.key === 'Title'))`, 90000);
  await c.sleep(6000);
  await c.run(readFileSync(W + '/hdr/tool/film.js', 'utf8') + '; 1');
  c.snap = async file => { const o = await c.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(file, Buffer.from(o.data, 'base64')); return o.data.length; };
  c.enter = () => c.run(`(async () => { const t = game.scene.getScene('Title'); t.startGame(); for (let i = 0; i < 600; i++) { await new Promise(r => setTimeout(r, 100)); const w = game.scene.getScene('World'); if (w && w.scene.isActive() && w.cameras?.main) break; } await new Promise(r => setTimeout(r, 3500)); return game.scene.getScenes(true).map(s => s.scene.key).join(' '); })()`);
  return c;
}
