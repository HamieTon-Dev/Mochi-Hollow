// Drawn shapes (panels, buttons, bars) are painted once and then reused as a picture (owner, 2026-12-28: the game must run smoothly on weak devices and not heat phones).
// The engine works out every curve of every shape again in every frame. On a slow tablet that was more than half of all the work, for panels that never change.
// A shape that has looked the same for a moment is painted into a picture of exactly its size on the screen; the moment it changes, it is drawn live again.
import Phaser from 'phaser';
import { isLight } from './speed.ts';

/** Frames a shape has to stay the same before it is painted; how many are painted in one frame; the largest one, and all of them together, in pixels. */
export const STILL = { frames: 10, perFrame: 3, one: 1_300_000, all: 6_000_000, forget: 900 };
type Ctx = Phaser.Renderer.WebGL.DrawingContext;
type Look = { ver: number; len: number; a: number; d: number; alpha: number };
type Shot = Look & { tex: Phaser.Textures.DynamicTexture; /** Top left corner on the screen when it was painted, and where the shape stood. */ x: number; y: number; tx: number; ty: number; w: number; h: number };
type Memo = Look & { same: number; seen: number; shot: Shot | null; /** Too large, or drawn in a way that cannot be kept. */ never: boolean };
type Shape = Phaser.GameObjects.Graphics & { commandBuffer: unknown[]; still?: Memo; stillVer?: number };
type Job = { src: Shape; look: Look; tx: number; ty: number; box: [number, number, number, number] };
/** The parts of the engine used here that its type file does not describe (Phaser 4.3.0; checked by tests/speed.test.ts). */
type Node = { vertexCount: number; instanceCount: number; vertexBufferLayout: { layout: { stride: number }; buffer: { viewF32: Float32Array } } };
type QuadNode = { batch(...a: unknown[]): void };
type Nodes = { getNode(name: string): unknown; finishBatch(): void; currentBatchNode: unknown };

export const sameLook = (p: Look, q: Look): boolean => p.ver === q.ver && p.len === q.len && p.a === q.a && p.d === q.d && p.alpha === q.alpha;
/** The corners of what was just drawn, from the engine's own list of points (four numbers of 4 bytes and more per point; the first two are x and y). */
export function boxOf(v: Float32Array, step: number, n: number): [number, number, number, number] | null {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0, k = 0; i < n; i++, k += step) { const x = v[k], y = v[k + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 > x0 && y1 > y0 ? [Math.floor(x0) - 1, Math.floor(y0) - 1, Math.ceil(x1) + 1, Math.ceil(y1) + 1] : null;
}

const options = { multiTexturing: true, lighting: null, smoothPixelArt: false };
let frame = 0, used = 0, serial = 0, painting = false, proved = false;
const kept = new Set<Shape>(), jobs: Job[] = [];
export const stillStats = () => ({ pictures: kept.size, pixels: used });

function forget(src: Shape): void { const m = src.still; if (m?.shot) { used -= m.shot.w * m.shot.h; m.shot.tex.destroy(); m.shot = null; } kept.delete(src); }

/** Everything is drawn live again, and painted anew after a moment. */
export function dropStill(): void { jobs.length = 0; for (const s of [...kept]) { forget(s); s.still!.same = 0; } }

export function setupStillShapes(game: Phaser.Game): void {
  const r = game.renderer; if (!(r instanceof Phaser.Renderer.WebGL.WebGLRenderer)) return;
  const nodes = (r as unknown as { renderNodes: Nodes }).renderNodes, P = Phaser.GameObjects.Graphics.prototype as unknown as { renderWebGL(r: unknown, src: Shape, ctx: Ctx, parent?: Phaser.GameObjects.Components.TransformMatrix): void; clear(): unknown };
  const live = P.renderWebGL, clear = P.clear, calc = (Phaser.GameObjects as unknown as { GetCalcMatrix(s: unknown, c: unknown, p: unknown, i: boolean): { calc: Phaser.GameObjects.Components.TransformMatrix } }).GetCalcMatrix;
  P.clear = function (this: Shape) { this.stillVer = (this.stillVer ?? 0) + 1; return clear.call(this); };
  P.renderWebGL = function (renderer, src, ctx, parent) {
    const len = src.commandBuffer.length;
    // only plain shapes, straight onto the screen: anything else keeps the engine's own way
    if (painting || !len || !ctx.useCanvas || src.blendMode !== Phaser.BlendModes.NORMAL) { live.call(this, renderer, src, ctx, parent); return; }
    const m = calc(src, ctx.camera, parent, false).calc, now: Look = { ver: src.stillVer ?? 0, len, a: m.a, d: m.d, alpha: src.alpha }, turned = Math.abs(m.b) > 1e-6 || Math.abs(m.c) > 1e-6, tx = m.tx, ty = m.ty;
    let q = src.still;
    if (!q) { q = src.still = { ...now, same: 0, seen: frame, shot: null, never: false }; src.once(Phaser.GameObjects.Events.DESTROY, () => forget(src)); }
    if (!sameLook(q, now) || turned) { if (q.shot) forget(src); Object.assign(q, now); q.same = 0; q.never = false; }
    q.seen = frame; const s = q.shot;
    if (s) {
      const x = s.x + tx - s.tx, y = s.y + ty - s.ty, f = s.tex.get(), white = 0xffffffff;
      (ctx.camera as unknown as { addToRenderList(o: unknown): void }).addToRenderList(src);
      (nodes.getNode('BatchHandlerQuad') as QuadNode).batch(ctx, f.source.glTexture, x, y, x, y + s.h, x + s.w, y, x + s.w, y + s.h, f.u0, f.v0, f.u1 - f.u0, f.v1 - f.v0, 0, white, white, white, white, options);
      return;
    }
    if (turned || q.never || ++q.same < STILL.frames || jobs.length >= STILL.perFrame) { live.call(this, renderer, src, ctx, parent); return; }
    // drawn by itself this once, so that the engine's list holds nothing but this shape: that gives its exact size
    nodes.finishBatch(); live.call(this, renderer, src, ctx, parent);
    const node = nodes.currentBatchNode as Node | null, shapes = nodes.getNode('BatchHandlerShape');
    const box = node && node === shapes ? boxOf(node.vertexBufferLayout.buffer.viewF32, node.vertexBufferLayout.layout.stride / 4, node.vertexCount) : null, size = box ? (box[2] - box[0]) * (box[3] - box[1]) : 0;
    if (!box || size > STILL.one || used + size > STILL.all / (isLight() ? 2 : 1)) { q.never = true; return; }
    jobs.push({ src, look: now, tx, ty, box });
  };
  const paint = (j: Job) => {
    const { src, look, box: [x0, y0, x1, y1] } = j, q = src.still; if (!src.active || !q || q.shot || !sameLook(q, look) || src.commandBuffer.length !== look.len || (src.stillVer ?? 0) !== look.ver) return;
    // For every new picture the engine asks the graphics chip whether it can be painted on, and waits until the chip has finished everything else.
    // They are all of the same kind, so the first answer is good for all (the wait was most of the work of painting, measured 2026-12-28).
    const gl = (r as Phaser.Renderer.WebGL.WebGLRenderer).gl, asks = gl as unknown as { checkFramebufferStatus?: unknown }; if (proved) asks.checkFramebufferStatus = () => gl.FRAMEBUFFER_COMPLETE;
    let tex: Phaser.Textures.DynamicTexture | null; try { tex = game.textures.addDynamicTexture(`still_${++serial}`, x1 - x0, y1 - y0, true); proved = true; } finally { delete asks.checkFramebufferStatus; }
    if (!tex) { q.never = true; return; }
    const g = new Phaser.GameObjects.Graphics(src.scene, { x: j.tx - x0, y: j.ty - y0 }) as Shape, own = g.commandBuffer; g.setScale(look.a, look.d).setAlpha(look.alpha);
    const from = src as unknown as Record<string, unknown>; for (const k of ['hardEdges', 'pathDetailThreshold', 'defaultMiterLimit', 'defaultLineJoin']) if (from[k] !== undefined) (g as unknown as Record<string, unknown>)[k] = from[k];
    g.commandBuffer = src.commandBuffer; painting = true;
    try { tex.draw(g); tex.render(); } finally { painting = false; g.commandBuffer = own; g.destroy(); }
    q.shot = { ...look, tex, x: x0, y: y0, tx: j.tx, ty: j.ty, w: tex.width, h: tex.height }; used += tex.width * tex.height; kept.add(src);
  };
  game.events.on(Phaser.Core.Events.CONTEXT_LOST, () => { proved = false; dropStill(); });
  game.events.on(Phaser.Core.Events.POST_RENDER, () => {
    frame++; for (const j of jobs.splice(0)) paint(j);
    if (frame % 120 === 0) for (const s of [...kept]) if (frame - s.still!.seen > STILL.forget) { forget(s); s.still!.same = 0; }   // hidden for a while: its picture leaves the memory
  });
}
