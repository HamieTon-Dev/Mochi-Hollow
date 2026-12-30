// The header film, 3840 x 1646 at 30 frames a second, every picture drawn by the game itself:
// title, town by day, an egg hatching, the card book, sunset into night, the concert, and back to the title so the loop closes.
import { boot } from './boot.mjs';
const W = process.argv[2], name = process.argv[3] ?? 'header', vw = 3840, vh = 1646, FPS = 30, PRE = 60;
const LAY = { logo: { x: 1148, y: 590, k: 0.8 }, cast: { x: 1768, y: 870, k: 0.85 } };
const t0 = Date.now(), log = (...a) => console.log(String(Math.round((Date.now() - t0) / 1000)).padStart(4) + 's', ...a);
const c = await boot(W, vw, vh);
const H = `__film.scene('Hud')`, WD = `__film.scene('World')`;
const fn = f => JSON.stringify(f.toString());
try {
  // A: the title
  await c.run(`__film.size(${vw}, ${vh}); __film.pretend(true); __film.title(${JSON.stringify(LAY)}); __vt.hold(); __film.frames(20); 1`);
  log('encoder ready:', await c.run(`__film.recStart(${vw}, ${vh}, ${FPS}, 24e6)`));
  log('title frames kept for the end, bytes:', await c.run(`__film.keepFrames(${PRE})`));
  log('A title, frames so far:', await c.run(`__film.recRun(90)`));
  await c.run(`__film.still('out/${name}_still_title.png')`); await c.run(`__film.hold()`);
  // into the town
  await c.run(`__vt.free(); 1`);
  log('in the game:', (await c.run(`__film.enter()`)).join(' '));
  await c.run(`mh.state.pendingOffline = null; try { ${H}.closeModal(); } catch (e) {} __film.hour(11); __film.cam(3000, 1750, 2700); 1`);
  await c.sleep(1500);
  await c.run(`__vt.hold(); __film.walk(8)`);
  log('left out of the windows layer:', await c.run(`__film.onlyWindows()`));
  // B: the town by day, drifting towards the hatchery
  log('B town by day:', await c.run(`__film.melt(120, ${fn((i, n) => { const t = i / (n - 1), e = t * t * (3 - 2 * t); __film.cam(3000 + 265 * e, 1750 - 150 * e, 2700 - 400 * e); __film.hour(11 + 2 * t); })}, 18)`));
  await c.run(`__film.still('out/${name}_still_town.png')`); await c.run(`__film.hold()`);
  // C: an egg hatches (the first second of waiting is shown at double speed)
  await c.run(`${H}.scene.setVisible(true); ${H}.cameras.main.setZoom(1.9); ${H}.cameras.main.centerOn(${vw / 2}, 743); 1`);
  log('hatch window:', await c.run(`(() => { ${H}.hatch(0); return !!${H}.modal; })()`));
  log('C hatching:', await c.run(`__film.melt(135, ${fn((i, n) => { if (i < 30) __vt.frame(1000 / 30); __film.hour(13 + i / n); })}, 8)`));
  await c.run(`__film.still('out/${name}_still_hatch.png')`); await c.run(`__film.hold()`);
  // C2: the card book
  await c.run(`(() => { for (let k = 0; k < 3 && ${H}.modal; k++) ${H}.closeModal(); mh.state.pendingOffline = null; ${H}.cameras.main.setZoom(1.2); ${H}.cameras.main.centerOn(${vw / 2}, ${vh / 2}); ${H}.openCards(); return !!${H}.modal; })()`).then(v => log('card book:', v));
  log('C2 cards:', await c.run(`__film.melt(60, ${fn((i, n) => { __film.hour(14 + i / n); })}, 8)`));
  await c.run(`__film.still('out/${name}_still_cards.png')`); await c.run(`__film.hold()`);
  await c.run(`(() => { for (let k = 0; k < 3 && ${H}.modal; k++) ${H}.closeModal(); mh.state.pendingOffline = null; ${H}.scene.setVisible(false); ${H}.cameras.main.setZoom(1); ${H}.cameras.main.centerOn(${vw / 2}, ${vh / 2}); return 1; })()`);
  // D: the afternoon turns into sunset and night while the picture glides across the machines
  log('D sunset into night:', await c.run(`__film.melt(135, ${fn((i, n) => { const t = i / (n - 1), e = t * t * (3 - 2 * t); __film.cam(3265 - 565 * e, 1600 + 550 * e, 2300 + 400 * e); __film.hour(15 + 6.3 * t); })}, 12)`));
  await c.run(`__film.still('out/${name}_still_night.png')`); await c.run(`__film.hold()`);
  // the concert is called and gets ready, unseen
  await c.run(`__vt.free(); 1`);
  log('concert called:', await c.run(`${WD}.startConcert()`));
  await c.until(`!!${WD}.show`, 60000); await c.sleep(800); await c.run(`__vt.hold(); 1`);
  let kind = '', steps = 0; while (kind !== 'song' && steps < 60) { kind = await c.run(`__film.walk(90).then(() => ${WD}.show?.step?.kind ?? 'none')`); steps++; }
  if (kind !== 'song') throw new Error('the concert did not reach its first song: ' + kind);
  await c.run(`__film.walk(150)`); await c.run(`for (let k = 0; k < 3 && ${H}.modal; k++) ${H}.closeModal(); 1`);
  log('the band is playing after', steps * 90 + 150, 'unseen frames');
  // E: the concert at night, pushing in to the stage
  const push = (i, n) => { const t = Math.min(1, i / 170), e = t * t * (3 - 2 * t), z = i > 170 ? (i - 170) * 0.4 : 0; __film.cam(2700 - 957 * e, 2150 - 140 * e, 2700 - 1100 * e - z); };
  log('E concert:', await c.run(`__film.melt(105, ${fn(push)}, 20)`));
  log('E concert:', await c.run(`(() => { const f = ${push.toString()}; return __film.recRun(105, ${fn((i, n) => { window.__push(i + 105, 210); })}); })()`.replace('const f =', 'window.__push =')));
  await c.run(`__film.still('out/${name}_still_concert.png')`);
  // F: the way out, the title comes back
  log('F back to the title:', await c.run(`__film.out(${fn((k, n) => { __film.cam(1743, 2010, 1584 - k * 0.4); })}, 40)`));
  log('written:', JSON.stringify(await c.run(`__film.recEnd('out/${name}')`)));
} catch (e) { console.log('STOPPED:', e.message); process.exitCode = 1; }
finally { await c.run(`__vt.free(); 1`).catch(() => {}); console.log(c.said.filter(x => !/favicon/.test(x)).slice(0, 10).join('\n')); c.close(); }
