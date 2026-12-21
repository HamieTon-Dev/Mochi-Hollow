// Paints special versions beside the game, so nothing stutters. Gets a PaintJob, gives back one 512x512 sheet.
import { paintSheet, type PaintJob } from './mochiPaint.ts';
self.onmessage = (e: MessageEvent<PaintJob & { id: number }>) => { const px = paintSheet(e.data); (self as unknown as Worker).postMessage({ id: e.data.id, px }, [px.buffer]); };
