// Text never spills out of its box (owner rule, 2026-12-18).
// Every UI label is given a box; fitText wraps it (if allowed) and shrinks the
// font until it fits. Live labels re-fit on every setText via fitLive.
// In DEV, auditOverlaps() reports any text that touches another UI element.
import Phaser from 'phaser';
import { glued, pieces } from '../core/i18n.ts';

export type Box = { w: number; h: number; wrap?: boolean; min?: number };

const baseSize = new WeakMap<Phaser.GameObjects.Text, number>();

/**
 * Fit text into w×h without ever overlapping its neighbours.
 * Prefers one line; if wrapping is allowed it breaks only BETWEEN words (never mid-word),
 * then shrinks the font (never above its original size) until it fits.
 */
export function fitText(t: Phaser.GameObjects.Text, box: Box): Phaser.GameObjects.Text {
  const base = baseSize.get(t) ?? (parseFloat(String(t.style.fontSize)) || 24);
  baseSize.set(t, base);
  const min = box.min ?? 10;
  const fits = () => t.width <= box.w + 0.5 && t.height <= box.h + 0.5;
  const longestWord = () => Math.max(...(glued() ? pieces(t.text) : t.text.split(/\s+/)).map(w => t.context.measureText(w).width));   // Chinese, Japanese and Thai break between characters
  const tryAt = (size: number, wrap: boolean) => {
    t.setFontSize(size);
    t.setWordWrapWidth(wrap ? box.w : (null as unknown as number), false);
    t.updateText();
    return fits() && (!wrap || longestWord() <= box.w);
  };
  // 1) one line, shrinking no further than 80% of the design size
  for (let size = base; size >= Math.max(min, base * 0.8); size = Math.floor(size * 0.94)) if (tryAt(size, false)) return t;
  // 2) word-wrapped lines, then smaller until the minimum
  for (let size = base; size >= min; size = Math.floor(size * 0.92)) {
    if (box.wrap && tryAt(size, true)) return t;
    if (tryAt(size, false)) return t;
    if (size === min) break;
    if (Math.floor(size * 0.92) < min) size = Math.ceil(min / 0.92);
  }
  // 3) last resort at minimum size: clip with an ellipsis rather than overlap
  tryAt(min, !!box.wrap);
  if (!fits()) {
    const full = t.text;
    let lo = 0, hi = full.length;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; t.setText(full.slice(0, mid) + '…'); if (fits()) lo = mid; else hi = mid - 1; }
    t.setText(full.slice(0, lo) + '…');
  }
  return t;
}

/** setText that keeps the label inside its box. */
export function setFitted(t: Phaser.GameObjects.Text, s: string, box: Box): void {
  if (t.text === s && t.getData('fitW') === box.w) return;
  t.setText(s); t.setData('fitW', box.w);
  fitText(t, box);
}

// ------------------------------------------------------------------ DEV overlap audit
/** Mark a drawn panel (pill, sheet, modal) so the audit checks text against its edges. Local coords. */
export function markFrame(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, pad = 3): void {
  const list = (g.getData('uiFrames') as number[][] | undefined) ?? [];
  list.push([x, y, w, h, pad]); g.setData('uiFrames', list);
}
type Hit = { a: string; b: string };
const visibleDeep = (o: Phaser.GameObjects.GameObject): boolean => {
  let c: Phaser.GameObjects.GameObject | null = o;
  while (c) { const v = c as unknown as { visible?: boolean; alpha?: number }; if (v.visible === false || v.alpha === 0) return false; c = c.parentContainer; }
  return true;
};
/** Top-level object an element belongs to: a modal, a sheet, the top bar… Only same-layer items are compared. */
const layerOf = (o: Phaser.GameObjects.GameObject) => { let c = o; while (c.parentContainer) c = c.parentContainer; return c; };
const label = (o: Phaser.GameObjects.GameObject) => o instanceof Phaser.GameObjects.Text ? `"${o.text.slice(0, 40)}"` : o.type;

/**
 * Report text that overlaps other text or crosses the edge of a button it sits in.
 * Buttons are Containers carrying a `setEnabled` (see makeButton); their own label is
 * checked to stay inside the button. Cheap enough to run after every sheet rebuild.
 */
export function auditOverlaps(scene: Phaser.Scene, inset = 1): Hit[] {
  const texts: { o: Phaser.GameObjects.Text; r: Phaser.Geom.Rectangle }[] = [];
  const buttons: { o: Phaser.GameObjects.Container; r: Phaser.Geom.Rectangle }[] = [];
  const frames: { o: Phaser.GameObjects.GameObject; r: Phaser.Geom.Rectangle; pad: number }[] = [];
  const walk = (list: Phaser.GameObjects.GameObject[]) => {
    for (const o of list) {
      if (!visibleDeep(o)) continue;
      if (o instanceof Phaser.GameObjects.Text && o.text.trim()) {
        const r = o.getBounds(); Phaser.Geom.Rectangle.Inflate(r, -inset, -inset); texts.push({ o, r });
      } else if (o instanceof Phaser.GameObjects.Graphics && o.getData('uiFrames')) {
        const m = o.getWorldTransformMatrix();
        for (const [x, y, w, h, pad] of o.getData('uiFrames') as number[][]) {
          const p0 = m.transformPoint(x, y), p1 = m.transformPoint(x + w, y + h);
          frames.push({ o, r: new Phaser.Geom.Rectangle(p0.x, p0.y, p1.x - p0.x, p1.y - p0.y), pad });
        }
      } else if (o instanceof Phaser.GameObjects.Container) {
        if ('setEnabled' in o) buttons.push({ o, r: o.getBounds() });
        walk(o.list);
      }
    }
  };
  walk(scene.children.list);
  const hits: Hit[] = [];
  const inButton = (t: Phaser.GameObjects.Text) => buttons.find(b => b.o.list.includes(t));
  for (let i = 0; i < texts.length; i++) {
    const vw = scene.scale.width, vh = scene.scale.height, tr0 = texts[i].r;
    if (tr0.left < 0 || tr0.top < 0 || tr0.right > vw || tr0.bottom > vh) hits.push({ a: label(texts[i].o), b: 'screen edge' });
    for (const f of frames) {
      if (layerOf(f.o) !== layerOf(texts[i].o)) continue;
      const tr = texts[i].r, fr = f.r;
      if (!Phaser.Geom.Intersects.RectangleToRectangle(tr, fr)) continue;
      const inside = tr.left >= fr.left + f.pad && tr.right <= fr.right - f.pad && tr.top >= fr.top + f.pad && tr.bottom <= fr.bottom - f.pad;
      if (!inside) hits.push({ a: label(texts[i].o), b: 'panel edge' });
    }
    const own = inButton(texts[i].o);
    if (own) {
      const br = own.r, tr = texts[i].r;
      if (tr.left < br.left || tr.right > br.right || tr.top < br.top || tr.bottom > br.bottom) hits.push({ a: label(texts[i].o), b: 'its button edge' });
    } else {
      for (const b of buttons) if (layerOf(b.o) === layerOf(texts[i].o) && Phaser.Geom.Intersects.RectangleToRectangle(texts[i].r, b.r)) hits.push({ a: label(texts[i].o), b: `button ${label(b.o.list.find(x => x instanceof Phaser.GameObjects.Text) ?? b.o)}` });
    }
    for (let j = i + 1; j < texts.length; j++) {
      if (inButton(texts[j].o) && inButton(texts[j].o) === own) continue;
      if (layerOf(texts[i].o) !== layerOf(texts[j].o)) continue;
      if (Phaser.Geom.Intersects.RectangleToRectangle(texts[i].r, texts[j].r)) hits.push({ a: label(texts[i].o), b: label(texts[j].o) });
    }
  }
  return hits;
}
