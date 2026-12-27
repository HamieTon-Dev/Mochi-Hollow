// Fractal Meadow, the hidden town: when its egg shows, what it costs, and opening it.
import { tr } from '../core/i18n.ts';
import { REPEAT_CHANCE } from '../data/economy.ts';
import { FRACTAL, FRACTAL_HATCHERY, FRACTAL_MACHINES, FRACTAL_RARITIES, FRACTAL_SPECIES, FRACTAL_WORK, fractalSpecies, type FractalSpecies } from '../data/fractal.ts';
import { WINTER } from '../data/winter.ts';
import type { PediaEntry } from './goals.ts';
import { machineLevel } from './fractalWork.ts';
import { debit } from './ledger.ts';
import { biomeLevel, fest, incomePerHour, rand, sale, type FractalState, type GameState, type Result } from './economy.ts';

export const fractalOpen = (s: GameState): boolean => s.fractal.openedAt !== null;
/** The egg floats in Starlight Grotto. Once the meadow is open it stays there as the way in. */
export const echoShows = (s: GameState, biome: string): boolean =>
  biome === FRACTAL.egg.biome && !!s.biomes[biome]?.unlocked && (fractalOpen(s) || biomeLevel(s, biome).level >= FRACTAL.egg.level);
/** Two figures are enough for a price: 4.3e20, not 4.2873e20. */
const round = (n: number): number => { const k = Math.pow(10, Math.floor(Math.log10(n)) - 1); return Math.round(n / k) * k; };
/** The first touch sets the price; it does not run away while the player saves for it. */
export function askPrice(s: GameState): number { return s.fractal.price ??= round(Math.max(FRACTAL.least, incomePerHour(s) * FRACTAL.hours)); }
export const fractalPrice = (s: GameState): number => sale(s, askPrice(s));
export function openFractal(s: GameState): Result {
  if (fractalOpen(s) || !echoShows(s, FRACTAL.egg.biome)) return { ok: false, why: tr('Town locked') };
  if (!debit(s.ledger, 'coins', fractalPrice(s))) return { ok: false, why: tr('Not enough coins') };
  s.fractal.openedAt = s.clock.simNow; return { ok: true };
}

// ------------------------------------------------------------------ eggs and hatchery
// An egg here holds exactly the rarity it shows, never "or better" (owner, 2026-12-26). It goes straight into a free nest.
const HOUR = 3600, H = FRACTAL_HATCHERY, stepped = <T>(a: readonly T[], level: number): T => a[Math.min(a.length, Math.max(1, level)) - 1];
const KINDS = [false, true].map(w => FRACTAL_RARITIES.map((_, t) => FRACTAL_SPECIES.filter(x => x.tier === t && !!x.winter === w)));
/** The Mochi inside an egg of this rarity. winter: inside the holiday egg of that rank. */
export const fractalKinds = (tier: number, winter = false): readonly FractalSpecies[] => KINDS[winter ? 1 : 0][tier];
export const fractalFound = (s: GameState, tier: number, winter = false): number => fractalKinds(tier, winter).reduce((n, x) => n + (s.fractal.mochi[x.id] ? 1 : 0), 0);
export const fractalNests = (level: number): number => stepped(H.slots, level);
export const fractalOpens = (s: GameState, tier: number): boolean => s.fractal.level >= FRACTAL_RARITIES[tier].opens;
/** A holiday egg costs a normal one's price times the factor of the towns' Winter eggs. */
export const fractalEggPrice = (s: GameState, tier: number, winter = false): number => sale(s, FRACTAL_RARITIES[tier].price * (1 + fractalFound(s, tier) / H.priceStep) * (winter ? WINTER.egg.price : 1));
/** Seconds: twice the best time in a new hatchery, evenly shorter with every level. */
export const fractalHatchSec = (tier: number, level: number): number => Math.round(FRACTAL_RARITIES[tier].hours * HOUR * 2 * Math.max(0.5, 1 - 0.5 * (level - 1) / (H.max - 1)));
export const fractalUpgradeCost = (s: GameState): number => sale(s, H.cost * Math.pow(H.growth, s.fractal.level - 1));
export const fractalUpgradeSec = (level: number): number => Math.round(Math.min(H.time.most, H.time.first * Math.pow(H.time.growth, level - 1)) * HOUR);
/** A free place for every nest the hatchery has. The clocks themselves run in economy.ts (advance). */
export function settleFractal(s: GameState): boolean {
  const f = s.fractal; let changed = false;
  while (f.slots.length < fractalNests(f.level)) { f.slots.push(null); changed = true; }
  return changed;
}
const warming = (s: GameState): Set<string> => new Set(s.fractal.slots.flatMap(x => x ? [x.id] : []));
/** Is there still a Mochi of this rarity that neither lives here nor is warming? */
export const fractalLeft = (s: GameState, tier: number, winter = false): boolean => { const w = warming(s); return fractalKinds(tier, winter).some(x => !s.fractal.mochi[x.id] && !w.has(x.id)); };
export function buyFractalEgg(s: GameState, tier: number, winter = false): Result {
  settleFractal(s); const f = s.fractal, no = (why: string): Result => ({ ok: false, why });
  if (!fractalOpen(s) || !fractalOpens(s, tier)) return no(tr('Your hatchery is not ready for this egg yet'));
  if (winter && fest(s) === null) return no(tr('The fest is over for this year'));
  const nest = f.slots.indexOf(null); if (nest < 0) return no(tr('Every nest is taken'));
  if (!fractalLeft(s, tier, winter)) return no(tr('You have found all of them'));
  if (!debit(s.ledger, 'coins', fractalEggPrice(s, tier, winter))) return no(tr('Not enough coins'));
  const w = warming(s), all = fractalKinds(tier, winter), fresh = all.filter(x => !f.mochi[x.id] && !w.has(x.id)), again = all.filter(x => f.mochi[x.id] || w.has(x.id));
  const from = again.length && rand(s) < REPEAT_CHANCE ? again : fresh, now = s.clock.simNow;   // the same small chance of a repeat as in the towns
  f.slots[nest] = { id: from[Math.floor(rand(s) * from.length)].id, startedAt: now, readyAt: now + fractalHatchSec(tier, f.level) }; return { ok: true };
}
/** Hatches a ready egg exactly once. */
export function hatchFractal(s: GameState, nest: number): { id: string; first: boolean } | null {
  const f = s.fractal, egg = f.slots[nest]; if (!egg || s.clock.simNow < egg.readyAt) return null;
  f.slots[nest] = null; const had = f.mochi[egg.id]; f.mochi[egg.id] = { first: had?.first ?? s.clock.simNow, count: (had?.count ?? 0) + 1 }; s.stats.eggsHatched++; return { id: egg.id, first: !had };
}
export function upgradeFractal(s: GameState): Result {
  settleFractal(s); const f = s.fractal; if (!fractalOpen(s) || f.timer || f.level >= H.max) return { ok: false, why: tr('Already upgrading') };
  if (!debit(s.ledger, 'coins', fractalUpgradeCost(s))) return { ok: false, why: tr('Not enough coins') };
  f.timer = { startedAt: s.clock.simNow, endsAt: s.clock.simNow + fractalUpgradeSec(f.level) }; s.stats.upgrades++; return { ok: true };
}
export const fractalReady = (s: GameState): number => s.fractal.slots.filter(x => x && x.readyAt <= s.clock.simNow).length;
export const fractalHome = (s: GameState): number => Object.values(s.fractal.mochi).reduce((a, x) => a + x.count, 0);

// ------------------------------------------------------------------ machines
const M = FRACTAL_WORK;
/** The first machine can be built at once, each next one when the one before it is good enough. */
export const machineOpen = (s: GameState, no: number): boolean => no === 0 || machineLevel(s.fractal, no - 1) >= M.opens;
/** Building it, or its next level. */
export const machineCost = (s: GameState, no: number): number => sale(s, M.build * M.buildStep ** no * M.up ** machineLevel(s.fractal, no));
export const machineSec = (level: number): number => Math.round(Math.min(M.time.most, M.time.first * M.time.growth ** (level + 1)) * HOUR);
export function upgradeMachine(s: GameState, no: number): Result {
  const f = s.fractal, m = FRACTAL_MACHINES[no], x = m && f.machines[m.id]; if (!m || !fractalOpen(s) || !machineOpen(s, no)) return { ok: false, why: tr('Not open yet') };
  const level = x?.level ?? 0; if (x?.timer || level >= M.max) return { ok: false, why: tr('Already upgrading') };
  if (!debit(s.ledger, 'coins', machineCost(s, no))) return { ok: false, why: tr('Not enough coins') };
  f.machines[m.id] = { level, timer: { startedAt: s.clock.simNow, endsAt: s.clock.simNow + machineSec(level) } }; s.stats.upgrades++; return { ok: true };
}

/** The Fractal chapter of the Mochipedia. Only an open meadow has one. winter: its holiday Mochi. */
export const fractalPedia = (s: GameState, winter = false): PediaEntry[] => FRACTAL_SPECIES.filter(x => !!x.winter === winter).map(x => { const p = s.fractal.mochi[x.id]; return { art: x.id, name: x.name, biome: FRACTAL.id, tier: x.tier, hatched: p?.count ?? 0, owned: p?.count ?? 0, first: p?.first ?? null }; });

/** Is this part of a save in order? */
export function fractalFine(f: FractalState | undefined): boolean {
  const ok = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0; if (!f || ![f.price, f.openedAt].every(x => x === null || ok(x))) return false;
  return Number.isInteger(f.level) && f.level >= 1 && f.level <= H.max && (f.timer === null || (ok(f.timer?.startedAt) && ok(f.timer.endsAt))) && Array.isArray(f.slots) && f.slots.length <= Math.max(...H.slots)
    && f.slots.every(x => x === null || (!!fractalSpecies(x?.id) && ok(x.startedAt) && ok(x.readyAt))) && !!f.mochi && typeof f.mochi === 'object' && Object.entries(f.mochi).every(([id, x]) => !!fractalSpecies(id) && ok(x?.first) && Number.isInteger(x.count) && x.count > 0)
    && !!f.machines && typeof f.machines === 'object' && Object.entries(f.machines).every(([id, x]) => FRACTAL_MACHINES.some(m => m.id === id) && Number.isInteger(x?.level) && x.level >= 0 && x.level <= M.max && (x.timer === null || (ok(x.timer?.startedAt) && ok(x.timer.endsAt))));
}
