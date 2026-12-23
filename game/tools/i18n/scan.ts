// Finds every line for the player in the game's source: each tr('...') and each tr`...` (docs/TRANSLATION.md).
// Used by the tests (the catalogue i18n/en.properties) and by the tools that cut the catalogue up for translating.
import fs from 'node:fs';
import path from 'node:path';
import { parseAst } from 'rolldown/parseAst';
import { closed, englishOf, keyOf } from '../../src/core/i18n.ts';

export type Line = { key: string; english: string; /** file:line of every use, in reading order. */ at: string[] };
type Node = { type: string; start: number; end: number; [k: string]: unknown };

const files = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)
  .flatMap(e => e.isDirectory() ? files(path.join(dir, e.name)) : e.name.endsWith('.ts') && !e.name.endsWith('.d.ts') ? [path.join(dir, e.name)] : []);

/** Every line, in the order the source has them (folder by folder, top to bottom). `bad` lists tr() calls whose English is not a plain literal. */
export function scan(src: string): { lines: Line[]; bad: string[] } {
  const found = new Map<string, Line>(), bad: string[] = [];
  for (const file of files(src)) {
    const text = fs.readFileSync(file, 'utf8'), rel = path.relative(path.dirname(src), file).replace(/\\/g, '/');
    if (!/\btr[(`]/.test(text)) continue;
    const lineOf = (at: number) => text.slice(0, at).split('\n').length;
    const add = (english: string, at: number) => { const l = found.get(english); if (l) l.at.push(`${rel}:${lineOf(at)}`); else found.set(english, { key: keyOf(english), english, at: [`${rel}:${lineOf(at)}`] }); };
    const visit = (n: Node) => {
      const isTr = (c: unknown) => !!c && (c as Node).type === 'Identifier' && (c as { name?: string }).name === 'tr';
      if (n.type === 'CallExpression' && isTr(n.callee)) {
        const a = (n.arguments as Node[])[0];
        if (a?.type === 'Literal' && typeof a.value === 'string') add(a.value, n.start);
        else if (a?.type === 'TemplateLiteral' && !(a.expressions as Node[]).length) add(((a.quasis as { value: { cooked: string } }[])[0]).value.cooked, n.start);
        else bad.push(`${rel}:${lineOf(n.start)}`);
      } else if (n.type === 'TaggedTemplateExpression' && isTr(n.tag)) add(englishOf((((n.quasi as Node).quasis) as { value: { cooked: string } }[]).map(q => q.value.cooked)), n.start);
      for (const k in n) { const v = n[k]; if (Array.isArray(v)) { for (const c of v) if (c && typeof (c as Node).type === 'string') visit(c as Node); } else if (v && typeof (v as Node).type === 'string') visit(v as Node); }
    };
    visit(parseAst(text, { lang: 'ts', astType: 'ts' }) as unknown as Node);
  }
  return { lines: [...found.values()], bad };
}

/** The text of i18n/en.properties: every line once, sorted by key. Never edit that file by hand. */
export function catalogue(lines: Line[]): string {
  return ['# Mochi Hollow: every line the game shows, in English. Written by the tests (I18N_WRITE=1 npm test): never edit it by hand.',
    '# key = t_ + CRC-32 of the English line. docs/TRANSLATION.md says how the languages are made from this file.',
    ...[...lines].sort((a, b) => a.key < b.key ? -1 : 1).map(l => `${l.key}=${closed(l.english)}`)].join('\n') + '\n';
}

/** What a translated line has to keep from the English one: the places for numbers and names, the signs of the game, and the space at either end. */
export function kept(english: string, other: string): string | null {
  const count = (s: string, what: RegExp) => (s.match(what) ?? []).slice().sort().join(' ');
  if (count(english, /\{\d+\}/g) !== count(other, /\{\d+\}/g)) return `places differ: ${count(english, /\{\d+\}/g) || 'none'} / ${count(other, /\{\d+\}/g) || 'none'}`;
  for (const sign of ['◆', '\uE000', '\uE001', '🔒', '✓', '★', '‹', '›', '♪', '\n']) if (english.split(sign).length !== other.split(sign).length) return `the sign ${JSON.stringify(sign)} is not kept`;
  if ((/^\s*/.exec(english) as RegExpExecArray)[0] !== (/^\s*/.exec(other) as RegExpExecArray)[0] || (/\s*$/.exec(english) as RegExpExecArray)[0] !== (/\s*$/.exec(other) as RegExpExecArray)[0]) return 'the space at an end differs';
  if (english.trim() && !other.trim()) return 'empty';
  return null;
}
