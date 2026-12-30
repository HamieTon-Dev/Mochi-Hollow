// How many lines and words of the game each source file holds: node tools/i18n/stats.ts
import { scan } from './scan.ts';
const { lines } = scan('src'), by = new Map<string, [number, number]>();
for (const l of lines) { const f = l.at[0].replace(/:\d+$/, ''), w = l.english.split(/\s+/).filter(Boolean).length, n = by.get(f) ?? [0, 0]; by.set(f, [n[0] + 1, n[1] + w]); }
let L = 0, Wd = 0; for (const [f, [n, w]] of [...by].sort((a, b) => b[1][1] - a[1][1])) { console.log(`${String(n).padStart(5)} ${String(w).padStart(6)}  ${f}`); L += n; Wd += w; }
console.log(`${String(L).padStart(5)} ${String(Wd).padStart(6)}  all`);
