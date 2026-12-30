// Opens the game in the hidden browser at a given size with the copied save, and waits for the title screen.
import { readFileSync } from 'node:fs';
import { connect, clock } from './cdp.mjs';
export async function boot(W, vw, vh, { wait = 9000 } = {}) {
  const c = await connect();
  await c.send('Emulation.setDeviceMetricsOverride', { width: vw, height: vh, deviceScaleFactor: 1, mobile: false });
  await c.send('Page.addScriptToEvaluateOnNewDocument', { source: clock(140 * 86400000) });
  await c.send('Page.navigate', { url: 'http://127.0.0.1:5191/hdr/tool/blank.html' }); await c.sleep(700);
  await c.run(`(async () => { for (const k of ['mh_save_main', 'mh_settings_v1']) { const r = await fetch('/hdr/save/' + k + '.txt'); if (r.ok) localStorage.setItem(k, await r.text()); } localStorage.removeItem('mh_save_backup'); return 1; })()`);
  await c.send('Page.navigate', { url: 'http://127.0.0.1:5191/' });
  await c.until(`!!(window.game && game.scene.getScenes(true).some(s => s.scene.key === 'Title'))`, 90000);
  await c.sleep(wait);
  await c.run(readFileSync(W + '/hdr/tool/film.js', 'utf8') + '; 1');
  return c;
}
