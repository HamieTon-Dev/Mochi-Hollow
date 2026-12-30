// Prints the lines of the game in the order of the source. `node tools/i18n/list.ts` all; `frag` only lines that look like pieces of a sentence; `names` only short lines written like a name.
import { scan } from './scan.ts';
const { lines, bad } = scan('src'), how = process.argv[2];
const piece = (e: string) => /^\s|\s$/.test(e) || /^[a-z(]/.test(e) || /\{\d+\}s\b/.test(e) || /\(s\)/.test(e) || (/[:,]$/.test(e.trim()) && e.length < 14);
const name = (e: string) => { const w = e.replace(/\{\d+\}/g, '').trim().split(/\s+/).filter(Boolean); return w.length > 0 && w.length <= 4 && w.every(x => /^[A-Z0-9★♪+·&-]/.test(x)) && !/[.!?…:]$/.test(e.trim()); };
if (how === 'names') console.log(lines.filter(l => name(l.english)).map(l => `${l.english}  [${l.at[0].replace('src/', '').replace(/\.ts:\d+/, '')}]`).join(' ¦ '));
else for (const l of lines) if (how !== 'frag' || piece(l.english)) console.log(`${l.at[0]}${l.at.length > 1 ? ` (+${l.at.length - 1})` : ''}\t${JSON.stringify(l.english)}`);
if (bad.length) console.log('NOT PLAIN:', bad.join(' '));
