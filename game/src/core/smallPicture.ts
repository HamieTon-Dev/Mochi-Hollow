// The small picture (speed.ts, level 2): the whole game is laid out as always, but the screen's canvas holds fewer points and the browser stretches it.
// The engine has no setting for that. So the two things it tells the graphics chip about the screen (where to draw and where to cut off) are made smaller on the way.
// Pictures painted for later use (stillShapes.ts) keep their size: only what goes to the screen itself is changed.
import Phaser from 'phaser';

type Box = [number, number, number, number];
let want = 1, now = 1;
/** How many of its points across the screen's picture keeps, 1 for all. Takes effect with the next picture. */
export function setPoints(k: number): void { want = k; }
/** No screen gets more points than it has: a small tablet held sideways was painted with twice as many as it can show. `across`: points of the game, `real`: points of the glass. */
export const fitPoints = (k: number, across: number, real: number): number => { const f = real / across; return f > 0 && f < 0.97 ? k * f : k; };
/** The same box on a picture that keeps `k` of its points: never a point less than was asked for. */
export const shrink = ([x, y, w, h]: Box, k: number): Box => { const x0 = Math.floor(x * k), y0 = Math.floor(y * k); return [x0, y0, Math.ceil((x + w) * k) - x0, Math.ceil((y + h) * k) - y0]; };

export function setupSmallPicture(game: Phaser.Game): void {
  const r = game.renderer; if (!(r instanceof Phaser.Renderer.WebGL.WebGLRenderer)) return;
  const gl = r.gl, view = gl.viewport.bind(gl), cut = gl.scissor.bind(gl), bind = gl.bindFramebuffer.bind(gl);
  let screen = true, v = gl.getParameter(gl.VIEWPORT) as Box, s = gl.getParameter(gl.SCISSOR_BOX) as Box;
  const tell = () => { const k = screen ? now : 1; view(...(k === 1 ? v : shrink(v, k))); cut(...(k === 1 ? s : shrink(s, k))); };
  gl.viewport = (...b: Box) => { v = b; view(...(screen && now !== 1 ? shrink(b, now) : b)); };
  gl.scissor = (...b: Box) => { s = b; cut(...(screen && now !== 1 ? shrink(b, now) : b)); };
  gl.bindFramebuffer = (target, buffer) => { bind(target, buffer); const on = buffer === null; if (on !== screen) { screen = on; if (now !== 1) tell(); } };
  r.on(Phaser.Renderer.Events.PRE_RENDER_CLEAR, () => {
    // the engine gives the canvas its full size again whenever the screen turns or changes
    const c = game.canvas, k = fitPoints(want, r.width, game.scale.displaySize.width * window.devicePixelRatio), w = Math.ceil(r.width * k), h = Math.ceil(r.height * k);
    if (now === k && (k === 1 || (c.width === w && c.height === h))) return;
    now = k; c.width = w; c.height = h; tell();
  });
}
