// Writes src/i18n/es-419.properties (Latin American Spanish) from src/i18n/es.properties with the word list of es419.ts.
// Run it from game/ after every change to the Spanish file or to the list (tests/i18n.test.ts fails until you do):
//   node tools/i18n/derive.ts                 writes the file; reports rules that found nothing and Spain-only words left over
//   node tools/i18n/derive.ts show [regex]    also prints the changed lines, before and after (only those the regex finds, if given)
import fs from 'node:fs';
import { closed, parseLines } from '../../src/core/i18n.ts';
import { kept, scan } from './scan.ts';
import { RULES, spainOnly, toLatinAmerican } from './es419.ts';

const DIR = 'src/i18n', FROM = 'es', TO = 'es-419';
const [, , cmd, only] = process.argv;
const es = parseLines(fs.readFileSync(`${DIR}/${FROM}.properties`, 'utf8'));
const out = new Map<string, string>(), changed: [string, string][] = [], wrong: string[] = [];
for (const l of scan('src').lines) {
  const from = es.get(l.key);
  if (from === undefined) { wrong.push(`${l.key}: ${FROM} does not have this line yet`); continue; }
  const to = toLatinAmerican(from); out.set(l.key, to);
  if (to !== from) changed.push([from, to]);
  const why = kept(l.english, to); if (why) wrong.push(`${l.key}: ${why}`);
  if (spainOnly(to)) wrong.push(`${l.key}: a Spain-only word is left: ${to}`);
}
fs.writeFileSync(`${DIR}/${TO}.properties`, [`# ${TO}: Mochi Hollow translation of i18n/en.properties (same keys).`,
  ...[...out].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([k, v]) => `${k}=${closed(v)}`)].join('\n') + '\n');

const all = [...es.values()].join('\n');
const unused = RULES.filter(r => typeof r.find === 'string' ? !all.includes(r.find) : all.search(r.find) < 0).map(r => r.from);
if (cmd === 'show') for (const [from, to] of changed) if (!only || new RegExp(only, 'iu').test(to)) console.log(`- ${closed(from)}\n+ ${closed(to)}`);
console.log(`${TO}: ${out.size} lines written, ${changed.length} differ from ${FROM}`);
if (unused.length) console.log(`rules that found nothing (remove them): ${unused.join(', ')}`);
if (wrong.length) { console.log(wrong.join('\n')); process.exitCode = 1; }
