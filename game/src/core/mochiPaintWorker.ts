// Paints special versions beside the game, so nothing stutters. Gets a PaintJob, gives back one 512x512 sheet.
import { paintSheet, type PaintJob } from './mochiPaint.ts';
import { paintFractal, type FractalJob } from './fractalPaint.ts';
self.onmessage = (e: MessageEvent<(PaintJob | FractalJob) & { id: number }>) => { const px = 'fractal' in e.data ? paintFractal(e.data) : paintSheet(e.data); (self as unknown as Worker).postMessage({ id: e.data.id, px }, [px.buffer]); };
