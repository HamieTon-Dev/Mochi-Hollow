// Special Mochi whose pictures are painted on the phone: a loader file like any other, so every place that waits for pictures just works.
import Phaser from 'phaser';
import { MochiPainter, paintSheet, type PaintJob } from './mochiPaint.ts';
import { CELL, FractalPainter, paintFractal, type FractalJob } from './fractalPaint.ts';

type Job = PaintJob | FractalJob;
const sheetOf = (job: Job): Uint8ClampedArray<ArrayBuffer> => 'fractal' in job ? paintFractal(job) : paintSheet(job);

export type Painted = { url: string; /** Texture of the still picture and of the 4x4 sheet. */ still: string; sheet: string; look: readonly string[]; tier: number; seed: number; blink: number; /** A fractal Mochi (core/fractalPaint.ts) of this rarity: larger pictures. */ fractal?: number; /** One from a holiday egg. */ winter?: boolean };
type Worker1 = { w: Worker; busy: number };
let crew: Worker1[] | null = null, serial = 0; const wait = new Map<number, { ok: (px: Uint8ClampedArray<ArrayBuffer>) => void; job: Job; by: Worker1 }>();
function workers(): Worker1[] {
  if (crew) return crew; crew = [];
  try {
    for (let i = 0, n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 1)); i < n; i++) {
      const me: Worker1 = { w: new Worker(new URL('./mochiPaintWorker.ts', import.meta.url), { type: 'module' }), busy: 0 }; crew.push(me);
      const done = (id: number, px: Uint8ClampedArray<ArrayBuffer>) => { const q = wait.get(id); if (q) { wait.delete(id); q.by.busy--; q.ok(px); } };
      me.w.onmessage = (e: MessageEvent<{ id: number; px: Uint8ClampedArray<ArrayBuffer> }>) => done(e.data.id, e.data.px);
      me.w.onerror = () => { crew = crew!.filter(x => x !== me); for (const [id, q] of wait) if (q.by === me) done(id, sheetOf(q.job)); };   // no helper here: paint it ourselves
    }
  } catch { crew = []; }
  return crew;
}
function paint(job: Job): Promise<Uint8ClampedArray<ArrayBuffer>> {
  const by = [...workers()].sort((a, b) => a.busy - b.busy)[0]; if (!by) return Promise.resolve(sheetOf(job));
  return new Promise(ok => { const id = ++serial; by.busy++; wait.set(id, { ok, job, by }); by.w.postMessage({ ...job, id }); });
}
/** The eight drawn frames of the Mochi whose shape is used. */
async function framesOf(url: string): Promise<Uint8ClampedArray[]> {
  const im = new Image(); im.src = url; await im.decode(); const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const c = cv.getContext('2d', { willReadFrequently: true })!; c.drawImage(im, 0, 0);
  return Array.from({ length: 8 }, (_, n) => c.getImageData(n % 4 * 128, (n >> 2) * 128, 128, 128).data);
}
const canvas = (w: number, px: Uint8ClampedArray<ArrayBuffer>) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = w; cv.getContext('2d')!.putImageData(new ImageData(px, w, w), 0, 0); return cv; };

export class PaintedFile extends Phaser.Loader.File {
  private p: Painted; private stillOnly: boolean; private px: Uint8ClampedArray<ArrayBuffer> | null = null;
  constructor(loader: Phaser.Loader.LoaderPlugin, p: Painted, stillOnly: boolean) { super(loader, { type: 'paintedMochi', key: stillOnly ? p.still : p.sheet, url: p.url, cache: false }); this.p = p; this.stillOnly = stillOnly; }
  override load(): void { this.state = Phaser.Loader.FILE_LOADING; void this.make(); }
  private async make(): Promise<void> {
    const { p } = this; let ok = false;
    if (p.fractal !== undefined) {
      try { const job: FractalJob = { frame: (await framesOf(p.url))[0], fractal: p.fractal, seed: p.seed, winter: p.winter }; this.px = this.stillOnly ? new FractalPainter(job).cell(0) : await paint(job); ok = true; } catch (e) { console.warn('fractal Mochi', p.sheet, e); }
    } else try { const frames = await framesOf(p.url), job = { frames, blink: frames[p.blink], look: p.look, tier: p.tier, seed: p.seed }; this.px = this.stillOnly ? new MochiPainter({ ...job, frames: [frames[0]], blink: frames[0] }).cell(0) : await paint(job); ok = true; } catch (e) { console.warn('painted Mochi', p.sheet, e); }
    if (this.loader) { this.state = ok ? Phaser.Loader.FILE_LOADED : Phaser.Loader.FILE_ERRORED; this.loader.nextFile(this, ok); }
  }
  override onProcess(): void { this.state = Phaser.Loader.FILE_PROCESSING; this.onProcessComplete(); }
  override addToCache(): void {
    const { p, px } = this, T = this.loader.scene.textures, z = p.fractal === undefined ? 128 : CELL; if (!px) return;
    if (this.stillOnly) { if (!T.exists(p.still)) T.addCanvas(p.still, canvas(z, px)); return; }
    const all = canvas(z * 4, px); if (!T.exists(p.sheet)) { const t = T.addCanvas(p.sheet, all)!; for (let i = 0; i < 16; i++) t.add(i, 0, i % 4 * z, (i >> 2) * z, z, z); }
    if (!T.exists(p.still)) { const one = document.createElement('canvas'); one.width = one.height = z; one.getContext('2d')!.drawImage(all, 0, 0); T.addCanvas(p.still, one); }
  }
}
