// Economy & progression simulator. Plays the REAL rules with bots.
// Run: npm run sim            (writes docs/sim_report.md and prints a summary)
// Tune src/data/*.ts and re-run. Values are proposals until the owner approves.
import { writeFileSync, mkdirSync } from 'node:fs';
import { BIOMES, biomeDef } from '../src/data/biomes.ts';
import { RARITIES } from '../src/data/rarity.ts';
import { CHECKPOINTS, LEVEL_MARKS, MAIN, PROFILES, fmtN, fmtT, pct, runOnce, type Run } from './simcore.ts';
import { execFile } from 'node:child_process';

const SEEDS = 15, DAYS = 30;
// Each simulated player runs in its own process (12 at a time) to keep the full report fast.
if (process.argv[2] === '--one') {
  console.log(JSON.stringify(runOnce(PROFILES.find(p => p.id === process.argv[3])!, Number(process.argv[4])), (_, v) => v === Infinity ? null : v));
  process.exit(0);
}
const all: Record<string, Run[]> = Object.fromEntries(PROFILES.map(p => [p.id, []]));
const jobs = PROFILES.flatMap(p => Array.from({ length: SEEDS }, (_, i) => ({ id: p.id, i })));
await Promise.all(Array.from({ length: 12 }, async () => { for (let j = jobs.shift(); j; j = jobs.shift()) { const { id, i } = j;
  all[id][i] = JSON.parse(await new Promise<string>((ok, no) => execFile(process.execPath, ['tools/sim.ts', '--one', id, String(1000 + i * 7919)], { maxBuffer: 1e8 }, (e, so) => e ? no(e) : ok(so)))); } }));

const out: string[] = ['# Economy simulation report', '', `Generated ${new Date().toISOString()} · ${SEEDS} luck seeds per profile · ${DAYS} days · biome 1 = ${biomeDef(MAIN).name}`, '',
  'Median shown; "unlucky" = slowest 10% of seeds. All values are draft defaults from src/data/*.ts.', ''];
const flags: string[] = [];
for (const p of PROFILES) {
  const runs = all[p.id];
  out.push(`## ${p.name}`, '', '| Milestone | Median | Unlucky |', '|---|---:|---:|');
  for (const k of [...LEVEL_MARKS.map(m => `L${m}`), 'next']) {
    const xs = runs.map(r => r.marks[k] ?? Infinity);
    const label = k === 'next' ? `${biomeDef(BIOMES[1].id).name} unlocked` : `${biomeDef(MAIN).name} level ${k.slice(1)}`;
    out.push(`| ${label} | ${Number.isFinite(pct(xs, 0.5)) ? fmtT(pct(xs, 0.5)) : `> ${DAYS} d`} | ${Number.isFinite(pct(xs, 0.9)) ? fmtT(pct(xs, 0.9)) : `> ${DAYS} d`} |`);
  }
  out.push('', '| Checkpoint | Earned | Spent | Wallet | Income/h | Income/min | Mochi | Hatchery | Biome lvl | Best tier |', '|---|---:|---:|---:|---:|---:|---:|---:|---:|---|');
  for (const [name] of CHECKPOINTS) {
    const sn = runs.map(r => r.snaps[name]).filter(Boolean);
    if (!sn.length) continue;
    const med = (f: (x: typeof sn[number]) => number) => pct(sn.map(f), 0.5);
    const best = med(x => { let b = 0; x.tiers.forEach((c, i) => { if (c) b = i; }); return b; });
    out.push(`| ${name} | ${fmtN(med(x => x.earned))} | ${fmtN(med(x => x.spent))} | ${fmtN(med(x => x.coins))} | ${fmtN(med(x => x.ihr))} | ${fmtN(med(x => x.ihr / 60))} | ${med(x => x.pop)} | ${med(x => x.hatch)} | ${med(x => x.level)} | ${RARITIES[best].name} |`);
  }
  const month = runs.map(r => r.snaps['1 month']).filter(Boolean);
  const dist = RARITIES.map((_, i) => month.reduce((a, x) => a + x.tiers[i], 0) / Math.max(1, month.length));
  out.push('', `Average rarity mix after 1 month: ${dist.map((c, i) => `${RARITIES[i].name} ${c.toFixed(1)}`).filter(x => !x.endsWith(' 0.0')).join(' · ')}`);
  const idle = pct(runs.map(r => r.maxIdle), 0.5);
  out.push(`Longest wait between purchases while awake (median): ${fmtT(idle)}`, '');
  if (idle > 2 * 86400) flags.push(`${p.id}: waits over 2 days between purchases (possible wall/deadlock)`);
  if (runs.some(r => r.marks.L5 === undefined)) flags.push(`${p.id}: some seeds never reach level 5 (deadlock)`);
  const ihr = pct(month.map(x => x.ihr), 0.5);
  if (ihr > 1e15) flags.push(`${p.id}: income above 1e15/h (switch currency to big numbers, D10)`);
  console.log(`${p.name.padEnd(36)} lvl10 ${fmtT(pct(runs.map(r => r.marks.L10 ?? Infinity), 0.5)).padStart(7)}  lvl20 ${fmtT(pct(runs.map(r => r.marks.L20 ?? Infinity), 0.5)).padStart(7)}  next biome ${fmtT(pct(runs.map(r => r.marks.next ?? Infinity), 0.5)).padStart(7)}  month income/h ${fmtN(ihr)}`);
}
out.push('## Flags', '', ...(flags.length ? flags.map(f => `- ${f}`) : ['- none']));
mkdirSync('docs', { recursive: true });
writeFileSync('docs/sim_report.md', out.join('\n') + '\n');
console.log(flags.length ? `Flags:\n  ${flags.join('\n  ')}` : 'Flags: none');
console.log('Full report: docs/sim_report.md');
