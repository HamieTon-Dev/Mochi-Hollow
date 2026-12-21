// A biome begins as a small town. From biome level 25 the player can make it a larger one: 2.5 times as wide, with the concert area, two card displays and more decoration spots.
// Owner, 2026-12-21: 1.5 days of coin earnings, or 1,000 Crystals; always the player's choice. Saved as BiomeState.wide, which older saves simply do not have.
import { biomeLevel, incomePerHour, type GameState } from './economy.ts';
import { debit } from './ledger.ts';

export const TOWN = { level: 25, days: 1.5, crystals: 1000 };
export const isWide = (s: GameState, biome: string): boolean => !!s.biomes[biome]?.wide;
export const townStage = (s: GameState, biome: string): 'locked' | 'ready' | 'large' => isWide(s, biome) ? 'large' : s.biomes[biome]?.unlocked && biomeLevel(s, biome).level >= TOWN.level ? 'ready' : 'locked';
/** What all Mochi earn in a day and a half, as they earn now. */
export const townCost = (s: GameState): number => Math.max(1, Math.ceil(incomePerHour(s) * 24 * TOWN.days));
export function growTown(s: GameState, biome: string, pay: 'coins' | 'crystals'): { ok: true } | { ok: false; reason: string } {
  const at = townStage(s, biome); if (at !== 'ready') return { ok: false, reason: at === 'large' ? 'This town is large already' : `Opens at biome level ${TOWN.level}` };
  if (!debit(s.ledger, pay, pay === 'coins' ? townCost(s) : TOWN.crystals)) return { ok: false, reason: pay === 'coins' ? 'Not enough coins' : 'Not enough Crystals' };
  s.biomes[biome].wide = true; return { ok: true };
}
