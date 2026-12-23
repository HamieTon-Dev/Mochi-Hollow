// What the writing of some languages needs from the engine (docs/TRANSLATION.md). main.ts calls setupScripts() once, before the first scene.
//  - Chinese, Japanese and Thai are written without spaces: a line breaks between characters (between words, in Thai). core/i18n.ts pieces() knows where.
//  - Arabic runs from right to left: every line is marked as such, so the numbers and names inside it stand in the right order, and the lines of a paragraph end on the right.
//  - Thai, Hindi, Arabic and Vietnamese stack marks above and below their letters: a line is measured with such letters, so nothing is cut off.
// English and the other languages with Latin, Cyrillic or Korean letters are left exactly as they were.
import Phaser from 'phaser';
import { glued, language, pieces } from '../core/i18n.ts';

const TALL: Record<string, string> = { th: 'ฝู้ปี่กุ๊ญ', hi: 'हिंदीकूँट्ठर्कीफ़', ar: 'ألإِيًّلُجژ', vi: 'ỘẨỮặỵẾ', 'zh-CN': '国', 'zh-TW': '國', ja: '国ぎ', ko: '뷁힣' };
type Style = Phaser.Types.GameObjects.Text.TextStyle;

/** The lines of a text: broken where the language allows it, and marked right-to-left for Arabic. */
export function wrapLines(text: string, width: number | null, measure: (s: string) => number, rtl = !!language().rtl): string {
  const sep = glued() ? '' : ' ', mark = (l: string) => rtl && l ? `\u202B${l}\u202C` : l;
  if (!width) return rtl ? text.split('\n').map(mark).join('\n') : text;
  const out: string[] = [];
  for (const line of text.split('\n')) {
    let now = '';
    for (const p of pieces(line)) {
      const next = now ? now + sep + p : p;
      if (now && measure(next.trimEnd()) > width) { out.push(mark(now.trimEnd())); now = p; } else now = next;
    }
    out.push(mark(now.trimEnd()));
  }
  return out.join('\n');
}

export function setupScripts(): void {
  const lang = language(), tall = TALL[lang.tag], rtl = !!lang.rtl, cut = glued();
  if (!tall && !rtl && !cut) return;
  const callback = (text: string, t: Phaser.GameObjects.Text) => wrapLines(text, t.style.wordWrapWidth, s => t.context.measureText(s).width);
  const F = Phaser.GameObjects.GameObjectFactory.prototype as unknown as { text(x: number, y: number, text: string | string[], style?: Style): Phaser.GameObjects.Text }, make = F.text;
  F.text = function (x, y, text, style) {
    const s: Style = { ...style };
    if (tall && !s.testString) s.testString = `|MÉqgy${tall}`;
    if (rtl || cut) s.wordWrap = { ...s.wordWrap, callback };
    if (rtl && (!s.align || s.align === 'left')) s.align = 'right';
    return make.call(this, x, y, text, s);
  };
}
