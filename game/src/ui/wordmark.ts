import Phaser from 'phaser';
import { CSS, FONT } from './theme';

// The Mochi Hollow™ wordmark, typeset at runtime (not painted into art) so the
// spelling stays exact and editable. Same look as the store graphic: toffee
// letters, cream rim, plum edge with a little depth below.
export const WORDMARK_KEY = 'mh_wordmark';
export const WORDMARK_W = 720;
export const WORDMARK_H = 340;

export function drawWordmark(ctx: CanvasRenderingContext2D): void {
  const cx = WORDMARK_W / 2, size = 150, rows: [string, number][] = [['Mochi', 98], ['Hollow', 238]];
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.font = `700 ${size}px ${FONT.display}`;
  const tm = cx + ctx.measureText('Hollow').width / 2 + 8;
  const pass = (color: string, rim: number, dy: number) => {
    ctx.strokeStyle = ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.font = `700 ${size}px ${FONT.display}`;
    for (const [t, y] of rows) { if (rim) { ctx.lineWidth = rim * 2; ctx.strokeText(t, cx, y + dy); } ctx.fillText(t, cx, y + dy); }
    ctx.textAlign = 'left'; ctx.font = `700 30px ${FONT.display}`;
    if (rim) { ctx.lineWidth = rim * 0.62; ctx.strokeText('™', tm, 178 + dy * 0.4); } ctx.fillText('™', tm, 178 + dy * 0.4);
  };
  pass(CSS.plum, 21, 9); pass(CSS.plum, 21, 0); pass(CSS.cream, 12, 0); pass('#c4683e', 0, 0);
  ctx.restore();
}

export function ensureWordmarkTexture(scene: Phaser.Scene): string {
  if (scene.textures.exists(WORDMARK_KEY)) return WORDMARK_KEY;
  const tex = scene.textures.createCanvas(WORDMARK_KEY, WORDMARK_W, WORDMARK_H)!;
  drawWordmark(tex.getContext());
  tex.refresh();
  return WORDMARK_KEY;
}
