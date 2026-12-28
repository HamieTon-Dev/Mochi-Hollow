// Our own short way of drawing a plain picture (owner, 2026-12-28: "maybe we need our own engine ... so that all old phones can run it better").
// The engine sends every picture through a chain of general steps (crop, light, own shaders, filters). Nearly everything in a town is a plain picture:
// it is worked out here in one go and put into the engine's own list, and what lies outside the screen is not drawn at all. The same points reach the
// graphics chip as before. Anything that is not plain still takes the engine's way.
import Phaser from 'phaser';

type Matrix = { matrix: Float32Array };
type Frame = { x: number; y: number; u0: number; v0: number; u1: number; v1: number; cutWidth: number; cutHeight: number; realWidth: number; realHeight: number; customPivot: boolean; source: { glTexture: unknown; resolution: number } };
type Picture = Phaser.GameObjects.Image & { frame: Frame; _rotation?: number; lighting?: boolean; isCropped?: boolean; tintMode: number; tint2TopLeft: number; tint2TopRight: number; tint2BottomLeft: number; tint2BottomRight: number; vertexRoundMode?: string; texture: { smoothPixelArt: boolean | null };
  _alphaTL: number; _alphaTR: number; _alphaBL: number; _alphaBR: number; customRenderNodes: Record<string, unknown>; defaultRenderNodes: Record<string, unknown> };
type Ctx = { blendMode: number; getClone(): Ctx; setBlendMode(m: number): void; use(): void; release(): void; useCanvas: boolean; width: number; height: number; alphaStrategy: unknown; camera: { scrollX: number; scrollY: number; roundPixels: boolean; addToRenderList(o: unknown): void; getViewMatrix(external: boolean): Matrix } };
type Batch = { batchQuad(ctx: Ctx, tex: unknown, quad: Float32Array, uv: Frame, tints: Uint32Array, options: object): void };
type Draw = (r: unknown, src: Picture, ctx: Ctx, parent?: Matrix) => void;

type Part = { blendMode: number; scrollFactorX: number; scrollFactorY: number; willRender(c: unknown): boolean; renderWebGLStep(r: unknown, o: unknown, ctx: Ctx, parent: Matrix, step: undefined, list: Part[], i: number): void };
type Group = Omit<Part, 'willRender'> & { list: Part[]; x: number; y: number; rotation: number; scaleX: number; scaleY: number; alpha: number; localTransform: Matrix & { applyITRS(x: number, y: number, r: number, sx: number, sy: number): void } };
type DrawGroup = (r: unknown, src: Group, ctx: Ctx, parent: Matrix | undefined, step: number, list: unknown, i: number) => void;

/** For the measuring tools: pictures drawn the short way, left out because they are off the screen, and sent the engine's way. */
export const quick = { on: true, drawn: 0, off: 0, engine: 0 };
/** The corners of a picture: top left, bottom left, bottom right, top right. `m` is where it stands, x to xw and y to yh its own size. */
export function corners(m: ArrayLike<number>, x: number, y: number, xw: number, yh: number, out: Float32Array): void {
  const a = m[0], b = m[1], c = m[2], d = m[3], e = m[4], f = m[5];
  out[0] = x * a + y * c + e; out[1] = x * b + y * d + f; out[2] = x * a + yh * c + e; out[3] = x * b + yh * d + f;
  out[4] = xw * a + yh * c + e; out[5] = xw * b + yh * d + f; out[6] = xw * a + y * c + e; out[7] = xw * b + y * d + f;
}
/** Nothing of it can be seen on a screen of w by h. */
export function outside(q: ArrayLike<number>, w: number, h: number): boolean {
  return (q[0] < 0 && q[2] < 0 && q[4] < 0 && q[6] < 0) || (q[0] > w && q[2] > w && q[4] > w && q[6] > w) || (q[1] < 0 && q[3] < 0 && q[5] < 0 && q[7] < 0) || (q[1] > h && q[3] > h && q[5] > h && q[7] > h);
}
const tint = (rgb: number, a: number): number => (((((a * 255) | 0) & 0xff) << 24) | rgb) >>> 0;

const quad = new Float32Array(8), tints = new Uint32Array(8), m = new Float64Array(6), options = { multiTexturing: true, lighting: null, smoothPixelArt: false };
/** A Mochi with its shadow, ring and hearts is a group. The engine gives every part the group's transparency and takes it back afterwards; with a group that is neither
 *  transparent nor moving by itself that changes nothing, so the parts are drawn as they are. Groups inside groups keep the engine's way. */
function setupGroups(): void {
  const P = Phaser.GameObjects.Container.prototype as unknown as { renderWebGL: DrawGroup }, engine = P.renderWebGL, SKIP = Phaser.BlendModes.SKIP_CHECK as number;
  P.renderWebGL = function (renderer, src, ctx, parent, step, list, at) {
    if (!quick.on || parent || src.alpha !== 1 || src.scrollFactorX !== 1 || src.scrollFactorY !== 1 || src.blendMode !== SKIP || ctx.blendMode !== 0) { engine.call(this, renderer, src, ctx, parent, step, list, at); return; }
    const cam = ctx.camera, parts = src.list, t = src.localTransform; cam.addToRenderList(src); if (!parts.length) return;
    t.applyITRS(src.x, src.y, src.rotation, src.scaleX, src.scaleY); let now = ctx;
    for (let i = 0; i < parts.length; i++) {
      const o = parts[i]; if (!o.willRender(cam)) continue;
      const mode = o.blendMode === SKIP ? 0 : o.blendMode;
      if (mode !== now.blendMode) { if (now !== ctx) now.release(); if (mode === 0) { now = ctx; now.use(); } else { now = ctx.getClone(); now.setBlendMode(mode); now.use(); } }
      o.renderWebGLStep(renderer, o, now, t, undefined, parts, i);
    }
    if (now !== ctx) now.release();
  };
}
export function setupQuickDraw(game: Phaser.Game): void {
  const r = game.renderer; if (!(r instanceof Phaser.Renderer.WebGL.WebGLRenderer)) return;
  setupGroups();
  const smooth = !!(game.config as unknown as { smoothPixelArt?: boolean }).smoothPixelArt, std = (Phaser.Renderer.WebGL as unknown as { RenderNodes: { BatchHandlerQuad: { prototype: Batch } } }).RenderNodes.BatchHandlerQuad.prototype.batchQuad;
  for (const K of [Phaser.GameObjects.Image, Phaser.GameObjects.Sprite, Phaser.GameObjects.Text]) {
    const P = K.prototype as unknown as { renderWebGL: Draw }, engine = P.renderWebGL;
    P.renderWebGL = function (renderer, src, ctx, parent) {
      const f = src.frame, own = src.customRenderNodes, batch = src.defaultRenderNodes.BatchHandler as Batch, cam = ctx.camera;
      if (!quick.on || src.isCropped || src.lighting || own.Submitter || own.Texturer || own.Transformer || own.BatchHandler || batch.batchQuad !== std || !f.source.glTexture
        || src.vertexRoundMode === 'full' || src.vertexRoundMode === 'safe' || cam.roundPixels) { quick.engine++; engine.call(this, renderer, src, ctx, parent); return; }
      if (src.width === 0 || src.height === 0) return;
      cam.addToRenderList(src);   // touches are looked up in this list
      // the camera (with how far this picture follows it), then the group the picture is in, then the picture itself
      const v = cam.getViewMatrix(!ctx.useCanvas).matrix, sx = cam.scrollX * (1 - src.scrollFactorX), sy = cam.scrollY * (1 - src.scrollFactorY);
      let a = v[0], b = v[1], c = v[2], d = v[3], e = a * sx + c * sy + v[4], g = b * sx + d * sy + v[5];
      if (parent) {
        const p = parent.matrix, pa = p[0], pb = p[1], pc = p[2], pd = p[3], pe = p[4], pf = p[5], A = a, B = b, C = c, D = d;
        e = pe * A + pf * C + e; g = pe * B + pf * D + g; a = pa * A + pb * C; b = pa * B + pb * D; c = pc * A + pd * C; d = pc * B + pd * D;
      }
      const ox = src.displayOriginX, oy = src.displayOriginY, turn = src.rotation, kx = src.flipX ? -src.scaleX : src.scaleX, ky = src.flipY ? -src.scaleY : src.scaleY;
      let x = f.x - ox, y = f.y - oy; if (!f.customPivot) { if (src.flipX) x += ox * 2 - f.realWidth; if (src.flipY) y += oy * 2 - f.realHeight; }
      m[4] = src.x * a + src.y * c + e; m[5] = src.x * b + src.y * d + g;
      if (turn === 0) { m[0] = a * kx; m[1] = b * kx; m[2] = c * ky; m[3] = d * ky; }
      else { const co = Math.cos(turn), si = Math.sin(turn); m[0] = (co * a + si * c) * kx; m[1] = (co * b + si * d) * kx; m[2] = (co * c - si * a) * ky; m[3] = (co * d - si * b) * ky; }
      const size = f.source.resolution; corners(m, x, y, x + f.cutWidth / size, y + f.cutHeight / size, quad);
      if (ctx.useCanvas && outside(quad, ctx.width, ctx.height)) { quick.off++; return; }
      tints[0] = tint(src.tintTopLeft, src._alphaTL); tints[1] = tint(src.tintBottomLeft, src._alphaBL); tints[2] = tint(src.tintTopRight, src._alphaTR); tints[3] = tint(src.tintBottomRight, src._alphaBR);
      const mode = src.tintMode / 255;
      tints[4] = tint(src.tint2TopLeft, mode); tints[5] = tint(src.tint2BottomLeft, mode); tints[6] = tint(src.tint2TopRight, mode); tints[7] = tint(src.tint2BottomRight, mode);
      options.smoothPixelArt = src.texture.smoothPixelArt ?? smooth; batch.batchQuad(ctx, f.source.glTexture, quad, f, tints, options); quick.drawn++;
    };
  }
}
