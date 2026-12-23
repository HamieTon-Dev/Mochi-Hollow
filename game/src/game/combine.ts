// Duplicate Mochis (owner, 2026-12-20): two duplicates become one egg of a rarity that is not complete in this biome yet.
// One Mochi of every kind always stays, so combining never opens a hole in the collection.
import { tr } from '../core/i18n.ts';
import { assignHomes, crewCounts, isAway, newId, noEggsWhy, openOdds, refreshProgress, residents, workRate, type GameState, type Mochi } from './economy.ts';

/** Away, cooking or leading an adventure: such a Mochi cannot be given away or combined right now. */
export const mochiBusy = (s: GameState, uid: string) => isAway(s, uid) || s.kitchen.cooking?.cook === uid || s.adv.trip?.lead === uid;
/** Every Mochi of this biome whose kind the player owns more than once: plainest and lowest earning first. */
export function duplicates(s: GameState, biome: string): Mochi[] {
  const here = residents(s, biome), n = new Map<string, number>(); for (const m of here) n.set(m.speciesId, (n.get(m.speciesId) ?? 0) + 1);
  const crews = crewCounts(s), pay = new Map(here.map(m => [m.uid, workRate(s, m, crews)]));
  return here.filter(m => n.get(m.speciesId)! > 1).sort((a, b) => a.tier - b.tier || a.speciesId.localeCompare(b.speciesId) || pay.get(a.uid)! - pay.get(b.uid)! || a.uid.localeCompare(b.uid));
}
/** Why these (one or two) cannot be combined, or null. */
export function combineWhy(s: GameState, biome: string, uids: readonly string[]): string | null {
  if (new Set(uids).size !== uids.length || uids.length > 2) return tr('Select two');
  const left = new Map<string, number>(); for (const m of residents(s, biome)) left.set(m.speciesId, (left.get(m.speciesId) ?? 0) + 1);
  for (const u of uids) {
    const m = s.mochi[u]; if (!m || m.biome !== biome) return tr('That Mochi is not here');
    if (mochiBusy(s, u)) return tr`This ${m.name} is busy right now`;
    const n = left.get(m.speciesId)! - 1; if (n < 1) return tr`One ${m.name} always stays with you`; left.set(m.speciesId, n);
  }
  return null;
}
/** Rarity of the egg: the first one, from the plainer of the two upwards, that the hatchery can hatch and that still has Mochi to find. If there is none above, the best one below. Null: nothing left to find. */
export function combineTier(s: GameState, biome: string, uids: readonly string[]): number | null {
  const open = openOdds(s, biome).flatMap((p, t) => p > 0 ? [t] : []), from = Math.min(...uids.map(u => s.mochi[u]?.tier ?? 0));
  return open.find(t => t >= from) ?? open[open.length - 1] ?? null;
}
/** Two duplicates become an egg in the bag. */
export function combine(s: GameState, biome: string, uids: readonly string[]): { ok: true; tier: number } | { ok: false; why: string } {
  if (uids.length !== 2) return { ok: false, why: tr('Select two') };
  const why = combineWhy(s, biome, uids); if (why) return { ok: false, why };
  const tier = combineTier(s, biome, uids); if (tier === null) return { ok: false, why: noEggsWhy(s, biome) };
  for (const u of uids) delete s.mochi[u];
  s.eggs.push({ id: newId(s, 'egg'), biome, source: 'combine', at: s.clock.simNow, ...(tier > 0 ? { atLeast: tier } : {}) });
  assignHomes(s, biome); refreshProgress(s);
  return { ok: true, tier };
}
