// The translator's bench (docs/TRANSLATION.md). Lines get a number so a translation can be written as "number|text":
//   node tools/i18n/work.ts print 1 125          the English lines 1 to 125, in the order of the source ("123|English")
//   node tools/i18n/work.ts todo de              which numbers German still lacks
//   node tools/i18n/work.ts find "Settings"      the numbers of the lines that hold this text
//   node tools/i18n/work.ts row 1306 1624      how those lines read in every language so far (to keep a word the same everywhere)
//   node tools/i18n/work.ts files              which numbers come from which source file
//   node tools/i18n/work.ts take file.txt        reads blocks "### de" followed by "number|translation" lines, checks them and writes src/i18n/de.properties
// The numbers live in i18n/.work/index.json (not in git): a new line of the game gets the next free number, an old one keeps its own.
import fs from 'node:fs';
import { LANGUAGES, closed, parseLines } from '../../src/core/i18n.ts';
import { kept, scan } from './scan.ts';

const INDEX = 'i18n/.work/index.json', DIR = 'src/i18n';
const { lines } = scan('src');
const known: string[] = fs.existsSync(INDEX) ? JSON.parse(fs.readFileSync(INDEX, 'utf8')) as string[] : [];   // known[n - 1] = key
{ const has = new Set(known); let grew = false; for (const l of lines) if (!has.has(l.key)) { known.push(l.key); has.add(l.key); grew = true; }
  if (grew) { fs.mkdirSync('i18n/.work', { recursive: true }); fs.writeFileSync(INDEX, JSON.stringify(known)); } }
const byKey = new Map(lines.map(l => [l.key, l])), no = new Map(known.map((k, i) => [k, i + 1]));
const fileOf = (tag: string) => `${DIR}/${tag}.properties`;
const read = (tag: string) => fs.existsSync(fileOf(tag)) ? parseLines(fs.readFileSync(fileOf(tag), 'utf8')) : new Map<string, string>();
const write = (tag: string, has: Map<string, string>) => fs.writeFileSync(fileOf(tag), [`# ${tag}: Mochi Hollow translation of i18n/en.properties (same keys).`,
  ...[...has].filter(([k]) => byKey.has(k)).sort((a, b) => a[0] < b[0] ? -1 : 1).map(([k, v]) => `${k}=${closed(v)}`)].join('\n') + '\n');
const ranges = (ns: number[]) => { const out: string[] = []; for (let i = 0; i < ns.length; i++) { let j = i; while (ns[j + 1] === ns[j] + 1) j++; out.push(j > i ? `${ns[i]}-${ns[j]}` : `${ns[i]}`); i = j; } return out.join(' '); };
const lacks = (tag: string) => { const has = read(tag); return lines.filter(l => !has.has(l.key)).map(l => no.get(l.key)!).sort((a, b) => a - b); };

const [cmd, a, b] = process.argv.slice(2);
if (cmd === 'print') {
  const from = +a || 1, to = +b || known.length;
  for (let n = from; n <= Math.min(to, known.length); n++) { const l = byKey.get(known[n - 1]); if (l) console.log(`${n}|${closed(l.english)}`); }
  console.log(`# ${lines.length} lines in the game, numbers up to ${known.length}`);
} else if (cmd === 'todo') {
  for (const tag of a ? [a] : LANGUAGES.map(l => l.tag).filter(t => t !== 'en')) { const ns = lacks(tag); console.log(`${tag}: ${ns.length} missing${ns.length ? ': ' + ranges(ns).slice(0, 300) : ''}`); }
} else if (cmd === 'find') {
  for (const l of lines) if (l.english.toLowerCase().includes(a.toLowerCase())) console.log(`${no.get(l.key)}|${closed(l.english)}`);
} else if (cmd === 'take') {
  const open = (s: string) => s.replace(/\\(n|\\)/g, (_, c: string) => c === 'n' ? '\n' : '\\');
  let tag = '', has = new Map<string, string>(), took = 0, bad: string[] = [];
  const done = () => { if (!tag) return; write(tag, has); const left = lacks(tag); console.log(`${tag}: took ${took}, ${bad.length} wrong, ${left.length} still missing${bad.length ? '\n  ' + bad.join('\n  ') : ''}`); };
  for (const row of fs.readFileSync(a, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const head = /^###\s*([A-Za-z0-9-]+)\s*$/.exec(row);
    if (head) { done(); tag = head[1]; if (!LANGUAGES.some(l => l.tag === tag) || tag === 'en') throw new Error(`no such language: ${tag}`); has = read(tag); took = 0; bad = []; continue; }
    const m = /^(\d+)\|(.*)$/.exec(row); if (!m) { if (row.trim()) bad.push(`not a line: ${row.slice(0, 50)}`); continue; }
    const l = byKey.get(known[+m[1] - 1]); if (!l) { bad.push(`${m[1]}: no such line`); continue; }
    // the spaces at the ends are taken from the English line, so a slip there cannot happen
    // French puts a space before ! ? : ; that must not start a line: it becomes a no-break space
    // a number written with spaces (2 500) must not break in two either
    const plain = open(m[2]).trim().replace(/(\d) (?=\d{3}(?!\d))/g, '$1\u00A0');
    const body = tag === 'fr' ? plain.replace(/ ([!?:;»])/g, '\u00A0$1').replace(/« /g, '«\u00A0') : plain;
    const e = l.english, text = (/^\s*/.exec(e) as RegExpExecArray)[0] + body + (/\s*$/.exec(e) as RegExpExecArray)[0], why = kept(e, text);
    if (why) { bad.push(`${m[1]}: ${why} | ${closed(e).slice(0, 70)}`); continue; }
    has.set(l.key, text); took++;
  }
  done();
} else if (cmd === 'row') {
  // how one or more lines read in every language so far: node tools/i18n/work.ts row 1306 1624
  for (const n of process.argv.slice(3).map(Number)) { const l = byKey.get(known[n - 1]); if (!l) continue; console.log(`${n}|${closed(l.english)}`);
    console.log('  ' + LANGUAGES.map(x => x.tag).filter(t => t !== 'en').map(t => `${t}: ${closed(read(t).get(l.key) ?? '-')}`).join(' | ')); }
} else if (cmd === 'files') {
  // which numbers come from which source file (a line used in several files counts for the first), with the words they hold
  const by = new Map<string, number[]>();
  for (const l of lines) { const f = String(l.at[0]).replace(/:\d+$/, ''); by.set(f, [...(by.get(f) ?? []), no.get(l.key)!]); }
  for (const [f, ns] of by) console.log(`${f}: ${ns.length} lines, ${ns.map(n => byKey.get(known[n - 1])!.english.split(/\s+/).length).reduce((x, y) => x + y, 0)} words: ${ranges(ns.sort((x, y) => x - y)).slice(0, 160)}`);
} else console.log('print <from> <to> | todo [tag] | find <text> | take <file> | files');
