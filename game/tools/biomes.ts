// How long each biome takes to open, per player type.
//   node tools/biomes.ts [--step N] [--seeds 12] [--days 60] [--profiles active,casual,offline]
// Every simulated player runs in its own process (12 at a time), so a full check takes about a minute.
// Prices are baked when stations load, so --step is applied BEFORE the rules are imported.
import { execFile } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { BIOME_SCALE, BIOME_TIME } from '../src/data/biome_scale.ts';
const opt = (n: string, d: string) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : process.argv[i + 1]; };
const step = Number(opt('step', '0')), days = Number(opt('days', '60')), one = opt('one', '');
if (step) Object.keys(BIOME_SCALE).forEach((k, i) => { BIOME_SCALE[k] = step ** i; });
// Try other times without editing the game:  TIMES='{"build":[1,3,8,20,40]}' node tools/biomes.ts --dry 1
if (process.env.TIMES) Object.assign(BIOME_TIME, JSON.parse(process.env.TIMES));
const { PROFILES, runOnce, pct, fmtN } = await import('./simcore.ts');
const { BIOMES } = await import('../src/data/biomes.ts');
type R = { p: string; biomes: ReturnType<typeof runOnce>['biomes']; maxIdle: number };
if (one) {
  const [id, seed] = one.split(':'), r = runOnce(PROFILES.find(x => x.id === id)!, Number(seed), days);
  console.log(JSON.stringify({ p: id, biomes: r.biomes, maxIdle: r.maxIdle }));
} else {
  const profiles = opt('profiles', 'active,casual,offline').split(','), seeds = Number(opt('seeds', '12'));
  const jobs = profiles.flatMap(p => Array.from({ length: seeds }, (_, i) => `${p}:${1000 + i * 7919}`)), out: R[] = [];
  const work = async () => { for (let j = jobs.shift(); j; j = jobs.shift()) out.push(JSON.parse(await new Promise<string>((ok, no) =>
    execFile(process.execPath, ['tools/biomes.ts', '--one', j!, '--days', String(days), '--step', String(step)], (e, so) => e ? no(e) : ok(so))))); };
  await Promise.all(Array.from({ length: Number(opt('par', '12')) }, work));
  const L = [`# Biome pacing (Phase 5)`, '', `${seeds} simulated players per type, ${days} days. Day each biome opens: typical (unlucky 1 in 10).`, '',
    `| Player | ${BIOMES.slice(1).map(b => b.name).join(' | ')} | Longest wait |`, `|---|${'---:|'.repeat(BIOMES.length)}`];
  for (const p of profiles) {
    const rs = out.filter(r => r.p === p);
    const day = (id: string, q: number) => { const v = pct(rs.map(r => r.biomes[id]?.at ?? Infinity), q); return Number.isFinite(v) ? (v / 86400).toFixed(1) : `>${days}`; };
    L.push(`| ${p} | ${BIOMES.slice(1).map(b => `${day(b.id, 0.5)} (${day(b.id, 0.9)})`).join(' | ')} | ${(pct(rs.map(r => r.maxIdle), 0.5) / 3600).toFixed(0)} h |`);
  }
  L.push('', `State on day ${days}, typical active player:`, '', '| Biome | Level | Mochi | Coins/h |', '|---|---:|---:|---:|');
  const a = out.filter(r => r.p === profiles[0]);
  for (const b of BIOMES) { const m = (f: 'level' | 'pop' | 'ihr') => pct(a.map(r => r.biomes[b.id]?.[f] ?? 0), 0.5); L.push(`| ${b.name} | ${m('level')} | ${m('pop')} | ${fmtN(m('ihr'))} |`); }
  if (!step && !opt('dry', '')) writeFileSync('docs/biome_pacing.md', L.join('\n') + '\n');
  console.log(L.join('\n'));
}
