// Balance scenario lab (Phase 4). Each scenario changes a few knobs, plays the
// real rules with bots, and is scored against the proposed pacing targets.
//   node tools/balance.ts --only <name>   -> docs/balance/<name>.json
//   node tools/balance.ts --report        -> docs/balance_report.md
//   node tools/balance.ts --list
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { CURRENT, PROFILES, applyKnobs, fmtN, fmtT, pct, runOnce, type Knobs } from './simcore.ts';
import { RARITIES } from '../src/data/rarity.ts';

/** Phase 3 values: the fixed baseline every scenario is compared with (the live game now uses r2_E). */
const BASELINE: Knobs = { ...CURRENT, eggGrowth: 1.1, upgradeGrowth: 1.6, pityRare: 0, pityHigh: 0, quickBonus: 0 };
const E = { eggGrowth: 1.2, upgradeGrowth: 1.9 };

export const SCENARIOS: { name: string; why: string; knobs: Partial<Knobs> }[] = [
  { name: 'current', why: 'Phase 3 values (before proposal E was applied).', knobs: {} },
  // one knob at a time
  { name: 'rarity_x1.8', why: 'Gentler rarity curve: top tier ≈ 640×.', knobs: { prodBase: 1.8 } },
  { name: 'rarity_x2.5', why: 'Steeper rarity curve: top tier ≈ 24,000×.', knobs: { prodBase: 2.5 } },
  { name: 'rarity_x3', why: 'Very steep: top tier ≈ 177,000×.', knobs: { prodBase: 3 } },
  { name: 'upgrades_1.75', why: 'Station upgrades cost +75% per level (was +60%).', knobs: { upgradeGrowth: 1.75 } },
  { name: 'upgrades_1.9', why: 'Station upgrades cost +90% per level.', knobs: { upgradeGrowth: 1.9 } },
  { name: 'eggs_1.15', why: 'Egg price +15% per Mochi (was +10%).', knobs: { eggGrowth: 1.15 } },
  { name: 'eggs_1.2', why: 'Egg price +20% per Mochi.', knobs: { eggGrowth: 1.2 } },
  { name: 'luck_0.015', why: 'Hatchery luck halved: rare tiers arrive later.', knobs: { luck: 0.015 } },
  { name: 'luck_0.05', why: 'Hatchery luck +65%: rare tiers sooner.', knobs: { luck: 0.05 } },
  { name: 'levels_x2', why: 'Biome levels need 2× the score.', knobs: { levelBase: 80 } },
  { name: 'levels_pow2.3', why: 'Biome levels get steeper with each level.', knobs: { levelPow: 2.3 } },
  // round 2: eggs drive the opening, upgrades remove long waits
  { name: 'r2_D', why: 'Eggs +20%/Mochi, upgrades +75%/level.', knobs: { eggGrowth: 1.2, upgradeGrowth: 1.75 } },
  { name: 'r2_E', why: 'Eggs +20%/Mochi, upgrades +90%/level.', knobs: { eggGrowth: 1.2, upgradeGrowth: 1.9 } },
  { name: 'r2_F', why: 'Eggs +22%, upgrades +80%, hatchery +70%.', knobs: { eggGrowth: 1.22, upgradeGrowth: 1.8, hatchGrowth: 1.7 } },
  { name: 'r2_G', why: 'Eggs +20%, upgrades +80%, slightly less luck.', knobs: { eggGrowth: 1.2, upgradeGrowth: 1.8, luck: 0.025 } },
  { name: 'r2_H', why: 'Eggs +18%, upgrades +85%.', knobs: { eggGrowth: 1.18, upgradeGrowth: 1.85 } },
  { name: 'r2_I', why: 'Eggs +20%, upgrades +85%, homes +65%, rarity 2.2×/tier.', knobs: { eggGrowth: 1.2, upgradeGrowth: 1.85, homeGrowth: 1.65, prodBase: 2.2 } },
  { name: 'r2_J', why: 'Eggs +20%, upgrades +85%, rarity 1.8×/tier.', knobs: { eggGrowth: 1.2, upgradeGrowth: 1.85, prodBase: 1.8 } },
  // pity rule on top of proposal E
  { name: 'pity_off', why: 'Proposal E, no pity.', knobs: E },
  { name: 'pity_15', why: 'Rare+ by egg 15 (first suggestion).', knobs: { ...E, pityRare: 15 } },
  { name: 'pity_8_40', why: 'Rare+ by 8, Legendary+ by 40, no quick bonus.', knobs: { ...E, pityRare: 8, pityHigh: 40 } },
  { name: 'pity_8_40_q1', why: 'Same, quick hatches count double.', knobs: { ...E, pityRare: 8, pityHigh: 40, quickBonus: 1 } },
  { name: 'pity_8_30_q1', why: 'Rare+ by 8, Legendary+ by 30, quick double.', knobs: { ...E, pityRare: 8, pityHigh: 30, quickBonus: 1 } },
  { name: 'pity_6_24_q1', why: 'Rare+ by 6, Legendary+ by 24, quick double.', knobs: { ...E, pityRare: 6, pityHigh: 24, quickBonus: 1 } },
  { name: 'pity_8_30_q2', why: 'Rare+ by 8, Legendary+ by 30, quick triple.', knobs: { ...E, pityRare: 8, pityHigh: 30, quickBonus: 2 } },
  { name: 'pity_6_20_q2', why: 'Rare+ by 6, Legendary+ by 20, quick triple.', knobs: { ...E, pityRare: 6, pityHigh: 20, quickBonus: 2 } },
  // candidate packages
  { name: 'proposal_A', why: 'Slower opening (eggs), steadier middle (upgrades), same rarity curve.',
    knobs: { eggGrowth: 1.16, upgradeGrowth: 1.75, hatchGrowth: 1.7, homeGrowth: 1.65, levelBase: 60 } },
  { name: 'proposal_B', why: 'Like A plus steeper rarity (2.3×/tier) so rare Mochi feel huge.',
    knobs: { eggGrowth: 1.16, upgradeGrowth: 1.8, hatchGrowth: 1.7, homeGrowth: 1.65, levelBase: 60, prodBase: 2.3 } },
  { name: 'proposal_C', why: 'Gentle: A with softer levels for casual players.',
    knobs: { eggGrowth: 1.15, upgradeGrowth: 1.7, hatchGrowth: 1.7, homeGrowth: 1.6, levelBase: 50, levelPow: 2.1 } },
];

/** Proposed pacing targets (owner to confirm). */
export const TARGETS = [
  { id: 'day1Mochi', label: 'Mochi after day 1 (active)', lo: 15, hi: 40 },
  { id: 'activeL10', label: 'Level 10, active (hours)', lo: 8, hi: 30 },
  { id: 'activeNext', label: 'Next biome, active (days)', lo: 8, hi: 14 },
  { id: 'casualNext', label: 'Next biome, casual (days)', lo: 12, hi: 21 },
  { id: 'offlineNext', label: 'Next biome, offline (days)', lo: 14, hi: 30 },
  { id: 'maxWait', label: 'Longest wait while playing, active (hours)', lo: 0, hi: 24 },
  { id: 'spendRatio', label: 'Coins spent by month 1, active (%)', lo: 50, hi: 100 },
] as const;

/** 8 luck seeds by default; `--only <name> 24` for a finer comparison. */
const SEEDS = Number(process.argv[4]) || 8, DAYS = 30;
const USE = ['active', 'casual', 'offline'];

function runScenario(name: string) {
  const sc = SCENARIOS.find(s => s.name === name);
  if (!sc) throw new Error(`unknown scenario ${name}`);
  const knobs: Knobs = { ...BASELINE, ...sc.knobs };
  applyKnobs(knobs);
  const out: Record<string, unknown> = { name, why: sc.why, knobs };
  for (const p of PROFILES.filter(x => USE.includes(x.id))) {
    const runs = Array.from({ length: SEEDS }, (_, i) => runOnce(p, 1000 + i * 7919, DAYS));
    const med = (f: (r: typeof runs[number]) => number) => pct(runs.map(f), 0.5);
    const month = runs.map(r => r.snaps['1 month']);
    out[p.id] = {
      L10: med(r => r.marks.L10 ?? Infinity), L20: med(r => r.marks.L20 ?? Infinity), next: med(r => r.marks.next ?? Infinity),
      nextUnlucky: pct(runs.map(r => r.marks.next ?? Infinity), 0.9),
      day1Mochi: med(r => r.snaps['1 day'].pop), weekMochi: med(r => r.snaps['1 week'].pop), monthMochi: med(r => r.snaps['1 month'].pop),
      maxWait: med(r => r.maxIdle),
      monthIncomeH: pct(month.map(x => x.ihr), 0.5), monthWallet: pct(month.map(x => x.coins), 0.5),
      spendRatio: pct(month.map(x => x.spent / Math.max(1, x.earned)), 0.5),
      bestTier: med(r => { let b = 0; r.snaps['1 month'].tiers.forEach((c, i) => { if (c) b = i; }); return b; }),
      weekBestTier: med(r => { let b = 0; r.snaps['1 week'].tiers.forEach((c, i) => { if (c) b = i; }); return b; }),
    };
  }
  mkdirSync('docs/balance', { recursive: true });
  writeFileSync(`docs/balance/${name}.json`, JSON.stringify(out, (_, v) => v === Infinity ? null : v, 1));
  console.log(`done ${name}`);
}

type Res = { name: string; why: string; knobs: Knobs; active: M; casual: M; offline: M };
type M = { L10: number | null; L20: number | null; next: number | null; nextUnlucky: number | null; day1Mochi: number; weekMochi: number; monthMochi: number; maxWait: number; monthIncomeH: number; monthWallet: number; spendRatio: number; bestTier: number; weekBestTier: number };

export function measure(r: Res): Record<string, number> {
  const d = (x: number | null) => x === null ? Infinity : x / 86400;
  return {
    day1Mochi: r.active.day1Mochi, activeL10: r.active.L10 === null ? Infinity : r.active.L10 / 3600,
    activeNext: d(r.active.next), casualNext: d(r.casual.next), offlineNext: d(r.offline.next),
    maxWait: r.active.maxWait / 3600, spendRatio: r.active.spendRatio * 100,
  };
}

function report() {
  const rows: Res[] = SCENARIOS.filter(s => existsSync(`docs/balance/${s.name}.json`)).map(s => JSON.parse(readFileSync(`docs/balance/${s.name}.json`, 'utf8')));
  const t = (x: number | null) => fmtT(x ?? undefined);
  const L: string[] = ['# Balance scenarios (Phase 4)', '', `8 luck seeds (24 for pity_*) × ${USE.length} player types × ${DAYS} days per scenario. Medians. Bots play the real rules.`, '',
    '## Proposed pacing targets', '', '| Target | Range |', '|---|---|', ...TARGETS.map(x => `| ${x.label} | ${x.lo}–${x.hi} |`), '',
    '## Results', '', '| Scenario | Mochi day 1 | Lv 10 active | Next biome active / casual / offline | Unlucky active | Longest wait | Spent by month | Best rarity week / month | Income/h month | Targets met |',
    '|---|---:|---:|---|---:|---:|---:|---|---:|---:|'];
  for (const r of rows) {
    const m = measure(r);
    const met = TARGETS.filter(x => m[x.id] >= x.lo && m[x.id] <= x.hi).length;
    L.push(`| **${r.name}** | ${r.active.day1Mochi} | ${t(r.active.L10)} | ${t(r.active.next)} / ${t(r.casual.next)} / ${t(r.offline.next)} | ${t(r.active.nextUnlucky)} | ${fmtT(r.active.maxWait)} | ${Math.round(r.active.spendRatio * 100)}% | ${RARITIES[r.active.weekBestTier].name} / ${RARITIES[r.active.bestTier].name} | ${fmtN(r.active.monthIncomeH)} | ${met}/${TARGETS.length} |`);
  }
  L.push('', '## What each scenario changes', '');
  for (const r of rows) L.push(`- **${r.name}**: ${r.why} \`${JSON.stringify(Object.fromEntries(Object.entries(r.knobs).filter(([k, v]) => v !== (BASELINE as Record<string, number>)[k])))}\``);
  writeFileSync('docs/balance_report.md', L.join('\n') + '\n');
  console.log(L.slice(10 + TARGETS.length).join('\n'));
}

const arg = process.argv[2];
if (arg === '--only') runScenario(process.argv[3]);
else if (arg === '--report') report();
else console.log(SCENARIOS.map(s => s.name).join('\n'));
