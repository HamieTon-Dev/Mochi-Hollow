// A small window for typing a few letters (a friend's code, a nickname). The game is drawn on a canvas, and only a real text field brings up a phone's keyboard, so this one window is HTML laid over the game, in the game's colours and fonts.
import { tr } from '../core/i18n.ts';
import { CSS, FONT } from './theme.ts';

let open: (() => void) | null = null;
/** Closes the window if it is open (Back key, leaving the screen). True if there was one. */
export const closeAsk = (): boolean => { if (!open) return false; open(); return true; };
export function askText(o: { title: string; hint?: string; value?: string; max: number; ok: string; /** Tidies every keystroke, e.g. capitals only. */ tidy?: (t: string) => string }): Promise<string | null> {
  closeAsk();
  return new Promise(done => {
    const el = <K extends keyof HTMLElementTagNameMap>(tag: K, css: string, text = '') => { const e = document.createElement(tag); e.style.cssText = css; e.textContent = text; return e; };
    const pill = `font:700 17px ${FONT.body};color:${CSS.plum};border:3px solid ${CSS.plum};border-radius:999px;padding:10px 0;flex:1;cursor:pointer;`;
    const shade = el('div', 'position:fixed;inset:0;z-index:50;background:rgba(17,24,34,.55);display:flex;align-items:flex-start;justify-content:center;padding:18vh 16px 0;box-sizing:border-box;');
    const box = el('div', `width:min(340px,100%);background:${CSS.cream};border:4px solid ${CSS.plum};border-radius:22px;padding:18px 18px 16px;box-sizing:border-box;display:flex;flex-direction:column;gap:12px;`);
    const input = el('input', `font:700 22px ${FONT.body};color:${CSS.plum};background:#fff;border:3px solid ${CSS.plum};border-radius:14px;padding:10px 12px;width:100%;box-sizing:border-box;text-align:center;outline:none;`);
    const row = el('div', 'display:flex;gap:10px;'), no = el('button', `${pill}background:${CSS.cream};`, tr('Cancel')), yes = el('button', `${pill}background:#b9e1ae;`, o.ok);
    input.maxLength = o.max; input.value = o.value ?? ''; input.autocomplete = 'off'; input.spellcheck = false; input.setAttribute('aria-label', o.title);
    box.append(el('div', `font:700 22px ${FONT.display};color:${CSS.hollow};text-align:center;`, o.title)); if (o.hint) box.append(el('div', `font:600 15px ${FONT.body};color:${CSS.shadow};text-align:center;`, o.hint));
    row.append(no, yes); box.append(input, row); shade.append(box); document.body.append(shade);
    const end = (v: string | null) => { if (open !== cancel) return; open = null; shade.remove(); done(v); }, cancel = () => end(null);
    open = cancel;
    if (o.tidy) input.addEventListener('input', () => { const t = o.tidy!(input.value); if (t !== input.value) input.value = t; });
    input.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') end(input.value.trim()); else if (e.key === 'Escape') cancel(); });
    for (const type of ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'wheel'] as const) shade.addEventListener(type, e => e.stopPropagation());   // nothing reaches the game underneath
    shade.addEventListener('click', e => { if (e.target === shade) cancel(); }); no.addEventListener('click', cancel); yes.addEventListener('click', () => end(input.value.trim()));
    input.focus(); input.select();
  });
}
