// Runs inside the game's page while filming. Looks only: nothing here changes the game's rules or its save on disk.
window.__film = (() => {
  const V = window.__vt, F = { S: 1, w: 0, h: 0, dw: 0, dh: 1280 };
  const scene = k => game.scene.getScene(k);
  /** The canvas itself gets w x h pixels. S says how much larger that is than the game's own 1280-high picture. */
  F.size = (w, h) => { F.w = w; F.h = h; F.S = h / 1280; F.dw = Math.round(w / F.S); game.config.height = h; game.scale.refresh(); return [game.canvas.width, game.canvas.height]; };
  /** The layout believes the frame has the game's own size; the camera then draws it S times larger. */
  F.pretend = on => { if (on) { for (const [k, v] of [['width', F.dw], ['height', F.dh]]) Object.defineProperty(game.scale, k, { get: () => v, configurable: true }); } else { delete game.scale.width; delete game.scale.height; } };
  F.frame = (dt = 1000 / 30) => V.frame(dt);
  F.frames = (n, dt = 1000 / 30) => { for (let i = 0; i < n; i++) V.frame(dt); };
  /** Draws the next frame and keeps it as a file. The picture is taken in the same breath as the drawing: a moment later the canvas is empty again. */
  F.shot = (name, type = 'image/jpeg', q = 0.95, dt = 1000 / 30) => { V.frame(dt); return new Promise((res, rej) => game.canvas.toBlob(b => fetch('/put?name=' + encodeURIComponent(name), { method: 'POST', body: b }).then(() => res(b.size), rej), type, q)); };
  /** The title scene, arranged for a banner. All numbers in the game's own units (frame dw x 1280): where the name stands, where the friends stand (the spot of the nest's middle, on the ground), and how high the horizon is. */
  F.title = o => {
    const t = scene('Title'), m = t.meadow, w = F.dw, h = F.dh, K = 720 / 941;
    t.menu.setVisible(false); t.layout();
    const cam = t.cameras.main; cam.setZoom(F.S); cam.centerOn(w / 2, h / 2);
    const c = o.cast.k, sx = o.cast.x - 360 * c, sy = o.cast.y - 1046 * c, hz = sy + 592 * c;
    m.stage.setPosition(sx, sy).setScale(c);
    m.sky.setDisplaySize(w, hz + 60); m.hills.setPosition(w / 2, hz + 44); m.lawn.setPosition(w / 2, hz).setDisplaySize(w + 4, h - hz + 4);
    for (const cl of m.clouds) cl.img.y = hz - 592 + cl.y;
    for (const f of m.friends) { const key = f.img.texture.key; const nx = key === 'title_bunny' ? (o.bunny ?? 110 - sx) / c : key === 'title_fox' ? (o.fox ?? 790) : null; if (nx !== null) { f.x = nx; f.box.x = nx; if (f.shadow) f.shadow.x = nx; } }
    t.logo.setPosition(o.logo.x - t.root.x, o.logo.y - t.root.y).setScale(o.logo.k);
    if (o.tagline === false) t.logo.list[2].setVisible(false);
    return { hz, stage: [sx, sy, c], root: [t.root.x, t.root.y] };
  };
  F.scene = scene;
  return F;
})();
// ---- the town
Object.assign(window.__film, (() => {
  const F = window.__film, V = window.__vt, scene = F.scene;
  /** From the title into the game, with the buttons and bars put away. */
  const enter = async () => {
    F.pretend(false); const t = scene('Title'); t.cameras.main.setZoom(1); game.scale.refresh(); t.startGame();
    for (let i = 0; i < 600; i++) { await new Promise(r => setTimeout(r, 100)); const w = scene('World'); if (w && w.scene.isActive() && w.cameras?.main && (w.agents?.size ?? w.agents?.length ?? 1)) break; }
    await new Promise(r => setTimeout(r, 2500));
    const h = scene('Hud'); if (h) h.scene.setVisible(false);
    return game.scene.getScenes(true).map(s => s.scene.key);
  };
  /** The camera: middle of the picture in the town's own measure, and how many of its units fit across. Set again after every frame, because the game steers its camera itself. */
  let want = null, hooked = false;
  const cam = (x, y, across) => {
    want = { x, y, across }; const w = scene('World');
    const put = () => { if (!want) return; const c = w.cameras.main; c.setZoom(c.width / want.across); c.centerOn(want.x, want.y); };
    if (!hooked) { hooked = true; w.events.on('postupdate', put); w.events.on('preupdate', put); } put();
  };
  /** Names written on the ground and where they are, to find the places. */
  const places = () => { const w = scene('World'), out = []; const walk = (o, ox, oy) => { if (o.type === 'Text' && o.text && o.visible) out.push([o.text.replace(/\n/g, ' ').slice(0, 26), Math.round(ox + o.x), Math.round(oy + o.y)]); if (o.list) for (const k of o.list) walk(k, ox + o.x, oy + o.y); }; for (const o of w.children.list) walk(o, 0, 0); return out; };
  return { enter, cam, places, uncam: () => { want = null; } };
})());
// ---- recording: every frame is stepped, drawn, and handed to the browser's own H.264 encoder
Object.assign(window.__film, (() => {
  const F = window.__film, V = window.__vt;
  const R = { n: 0, chunks: [], sizes: [], keys: [], ts: [], desc: null, space: null, err: null };
  /** over: { img, alpha(i) } is laid on top of the game's picture (a dissolve). */
  const recStart = async (w, h, fps = 30, bitrate = 30e6, hw = 'prefer-hardware') => {
    Object.assign(R, { n: 0, chunks: [], sizes: [], keys: [], ts: [], desc: null, space: null, err: null, w, h, fps });
    R.cv = new OffscreenCanvas(w, h); R.ctx = R.cv.getContext('2d', { alpha: false });
    R.enc = new VideoEncoder({
      output: (chunk, meta) => {
        if (meta?.decoderConfig?.description) { R.desc = new Uint8Array(meta.decoderConfig.description.slice ? meta.decoderConfig.description.slice(0) : meta.decoderConfig.description); R.space = meta.decoderConfig.colorSpace ? JSON.parse(JSON.stringify(meta.decoderConfig.colorSpace)) : null; }
        const b = new Uint8Array(chunk.byteLength); chunk.copyTo(b); R.chunks.push(b); R.sizes.push(b.length); R.keys.push(chunk.type === 'key' ? 1 : 0); R.ts.push(chunk.timestamp);
      },
      error: e => { R.err = String(e); },
    });
    const cfg = { codec: 'avc1.640033', width: w, height: h, bitrate, framerate: fps, avc: { format: 'avc' }, hardwareAcceleration: hw, bitrateMode: 'variable', latencyMode: 'quality' };
    R.enc.configure(cfg); return (await VideoEncoder.isConfigSupported(cfg)).supported;
  };
  /** One frame: `before(i)` moves the camera and the clock's hands, then the game draws, then the picture is kept. */
  const recFrame = async (before, over) => {
    if (R.err) throw new Error(R.err);
    if (before) before(R.n);
    V.frame(1000 / R.fps);
    R.ctx.globalAlpha = 1; R.ctx.drawImage(game.canvas, 0, 0, R.w, R.h);
    if (over) { const a = over.alpha(R.n); if (a > 0.002) { R.ctx.globalAlpha = Math.min(1, a); R.ctx.drawImage(over.img, 0, 0, R.w, R.h); R.ctx.globalAlpha = 1; } }
    const vf = new VideoFrame(R.cv, { timestamp: Math.round(R.n * 1e6 / R.fps), duration: Math.round(1e6 / R.fps) });
    R.enc.encode(vf, { keyFrame: R.n % R.fps === 0 }); vf.close(); R.n++; await new Promise(r => setTimeout(r, 0));
    while (R.enc.encodeQueueSize > 3) await new Promise(r => R.enc.addEventListener('dequeue', r, { once: true }));
  };
  /** n frames with one programme; `prog` is the text of a function (i, n) => void, i counted from this call's first frame. */
  const recRun = async (n, prog, over) => { const fn = prog ? (0, eval)('(' + prog + ')') : null, n0 = R.n; for (let i = 0; i < n; i++) await recFrame(fn ? () => fn(i, n) : null, over ? { img: over.img, alpha: k => over.alpha(k - n0, n) } : null); return R.n; };
  /** What is on the recording canvas now, kept as a picture (for a dissolve later). */
  const recKeep = () => createImageBitmap(R.cv);
  const recEnd = async name => {
    await R.enc.flush(); R.enc.close(); if (R.err) throw new Error(R.err);
    const up = (n, body) => fetch('/put?name=' + encodeURIComponent(n), { method: 'POST', body });
    await up(name + '.bin', new Blob(R.chunks));
    let d = ''; for (const x of R.desc) d += String.fromCharCode(x);
    const info = { w: R.w, h: R.h, fps: R.fps, n: R.n, sizes: R.sizes, keys: R.keys, ts: R.ts, desc: btoa(d), space: R.space };
    await up(name + '.json', JSON.stringify(info));
    return { frames: R.n, chunks: R.sizes.length, bytes: R.sizes.reduce((a, b) => a + b, 0), keys: R.keys.reduce((a, b) => a + b, 0), profile: R.desc[1], level: R.desc[3], space: R.space, ordered: R.ts.every((t, i) => i === 0 || t > R.ts[i - 1]) };
  };
  return { recStart, recFrame, recRun, recKeep, recEnd, R };
})());
// ---- small looks for planning: the next frame, drawn small and kept as a JPEG
window.__film.peek = (name, w = 1280) => { const F = window.__film; window.__vt.frame(1000 / 30); const c = new OffscreenCanvas(w, Math.round(w * game.canvas.height / game.canvas.width)), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(game.canvas, 0, 0, c.width, c.height); return c.convertToBlob({ type: 'image/jpeg', quality: 0.86 }).then(b => fetch('/put?name=' + encodeURIComponent(name), { method: 'POST', body: b })).then(() => 1); };
// ---- stepping with pauses for the browser (pictures that are still loading get their turn)
window.__film.walk = async n => { for (let i = 0; i < n; i++) { window.__vt.frame(1000 / 30); await new Promise(r => setTimeout(r, 0)); } return n; };
// ---- the film's own helpers: title frames kept for the end, stills from the recording, the way out
Object.assign(window.__film, (() => {
  const F = window.__film, V = window.__vt, R = F.R; F.pre = []; F.last = null;
  /** n title frames, stepped and kept as pictures: they are shown again at the very end, so the last frame of the film is followed by its first. */
  const keepFrames = async n => { for (let i = 0; i < n; i++) { V.frame(1000 / R.fps); R.ctx.globalAlpha = 1; R.ctx.drawImage(game.canvas, 0, 0, R.w, R.h); F.pre.push(await R.cv.convertToBlob({ type: 'image/jpeg', quality: 0.95 })); } return F.pre.reduce((a, b) => a + b.size, 0); };
  /** The picture recorded last is remembered, to melt it into what comes next. */
  const hold = async () => { const b = await createImageBitmap(R.cv); if (F.last) F.last.close(); F.last = b; return 1; };
  /** The picture recorded last, kept as a file. */
  const still = async (name, type = 'image/png', q = 0.95) => { const b = await R.cv.convertToBlob({ type, quality: q }); await fetch('/put?name=' + encodeURIComponent(name), { method: 'POST', body: b }); return b.size; };
  /** n frames that start with the remembered picture melting away over `fade` frames. */
  const melt = (n, prog, fade) => F.recRun(n, prog, F.last ? { img: F.last, alpha: i => Math.max(0, 1 - (i + 1) / (fade + 1)) } : null);
  /** The way out: the kept title frames come in over `fade` frames while the game goes on underneath. */
  const out = async (prog, fade) => { const fn = prog ? (0, eval)('(' + prog + ')') : null, n = F.pre.length; for (let k = 0; k < n; k++) { const img = await createImageBitmap(F.pre[k]); await F.recFrame(fn ? () => fn(k, n) : null, { img, alpha: () => Math.min(1, (k + 1) / fade) }); img.close(); } return R.n; };
  /** Only windows are drawn from the layer of buttons and windows: whatever is on it now is left out by its camera. */
  const onlyWindows = () => { const h = F.scene('Hud'); h.cameras.main.ignore(h.children.list.filter(o => o !== h.modal)); return h.children.list.length; };
  return { keepFrames, hold, still, melt, out, onlyWindows };
})());
// ---- the hour of the day, applied at once: the town itself only looks at the clock a few times a second, which shows as steps when a day passes in seconds
window.__film.hour = h => { devHour(h); const w = window.__film.scene('World'); if (w?.sky) w.sky.setHour(w.skyHour(h)); };
