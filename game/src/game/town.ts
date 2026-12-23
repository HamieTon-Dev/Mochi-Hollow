// A biome begins as a small town. From biome level 25 the player can make it a larger one: 2.5 times as wide, with the concert area, two card displays and more decoration spots.
// Owner, 2026-12-21: 1.5 days of coin earnings, or 1,000 Crystals; always the player's choice. Owner, 2026-12-22: the coin price is 12 hours of earnings (as much as one full time away collects). Saved as BiomeState.wide, which older saves simply do not have.
import { tr } from '../core/i18n.ts';
import { biomeLevel, incomePerHour, type GameState } from './economy.ts';
import { debit } from './ledger.ts';

export const TOWN = { level: 25, hours: 12, crystals: 1000 };
export const isWide = (s: GameState, biome: string): boolean => !!s.biomes[biome]?.wide;
export const townStage = (s: GameState, biome: string): 'locked' | 'ready' | 'large' => isWide(s, biome) ? 'large' : s.biomes[biome]?.unlocked && biomeLevel(s, biome).level >= TOWN.level ? 'ready' : 'locked';
/** What all Mochi earn in twelve hours, as they earn now. */
export const townCost = (s: GameState): number => Math.max(1, Math.ceil(incomePerHour(s) * TOWN.hours));
export function growTown(s: GameState, biome: string, pay: 'coins' | 'crystals'): { ok: true } | { ok: false; reason: string } {
  const at = townStage(s, biome); if (at !== 'ready') return { ok: false, reason: at === 'large' ? tr('This town is large already') : tr`Opens at town level ${TOWN.level}` };
  if (!debit(s.ledger, pay, pay === 'coins' ? townCost(s) : TOWN.crystals)) return { ok: false, reason: pay === 'coins' ? tr('Not enough coins') : tr('Not enough Crystals') };
  s.biomes[biome].wide = true; return { ok: true };
}
