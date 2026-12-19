import Phaser from 'phaser';
import { CSS, FONT } from './theme';

// The Mochi Hollow™ wordmark, typeset at runtime (not painted into art) so the
// spelling stays exact and editable. Rendered once to a canvas texture and
// shared by the splash and the title. Treatment carried over from the startup
// pack: plum shadow, cream rim, sage "Mochi", toffee "Hollow".
export const WORDMARK_KEY = 'mh_wordmark';
export const WORDMARK_W = 720;
export const WORDMARK_H = 290;

function layer(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number,
  fill: string, rim: string, rimWidth: number) {
  ctx.font = `700 ${size}px ${FONT.display}`;
  ctx.lineJoin = 'round';
  ctx.lineWidth = rimWidth * 2;
  ctx.strokeStyle = rim;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

export function drawWordmark(ctx: CanvasRenderingContext2D, ox = 0, oy = 0): void {
  ctx.save();
  ctx.translate(ox, oy);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cx = WORDMARK_W / 2;
  layer(ctx, 'Mochi', cx, 84, 119, CSS.shadow, CSS.shadow, 14);
  layer(ctx, 'Mochi', cx, 76, 119, CSS.mochi, CSS.cream, 9);
  layer(ctx, 'Hollow', cx, 204, 108, CSS.shadow, CSS.shadow, 14);
  layer(ctx, 'Hollow', cx, 196, 108, CSS.hollow, CSS.cream, 9);
  // ™ sits after "Hollow"; measure so it tracks the real glyph width.
  ctx.font = `700 108px ${FONT.display}`;
  const right = cx + ctx.measureText('Hollow').width / 2;
  ctx.textAlign = 'left';
  layer(ctx, '™', right + 6, 150, 30, CSS.plum, CSS.cream, 3);
  ctx.restore();
}

export function ensureWordmarkTexture(scene: Phaser.Scene): string {
  if (scene.textures.exists(WORDMARK_KEY)) return WORDMARK_KEY;
  const tex = scene.textures.createCanvas(WORDMARK_KEY, WORDMARK_W, WORDMARK_H)!;
  drawWordmark(tex.getContext());
  tex.refresh();
  return WORDMARK_KEY;
}
