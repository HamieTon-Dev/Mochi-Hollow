// The Mochi Crystal Shop: Crystals for coins or eggs. Prices: data/packs.ts. Nothing is ever bought without the player's yes. Engine-free.
import { tr } from '../core/i18n.ts';
import { COIN_PACKS, EGG_PACK } from '../data/packs.ts';
import { biomeScale } from '../data/biome_scale.ts';
import { RARITIES } from '../data/rarity.ts';
import { fest, finishedTiers, incomePerHour, newId, pickIndex, type GameState, type Result } from './economy.ts';
import { credit, debit } from './ledger.ts';

const fail = (why: string): Result => ({ ok: false, why });
export function coinPackAmount(s: GameState, id: string): number {
  const p = COIN_PACKS.find(x => x.id === id)!, best = Math.max(...Object.values(s.biomes).filter(b => b.unlocked).map(b => biomeScale(b.id)));
  return Math.round(Math.max(p.least * best, incomePerHour(s) * p.hours));
}
export function buyCoinPack(s: GameState, id: string): Result {
  const p = COIN_PACKS.find(x => x.id === id); if (!p) return fail(tr('No such pack'));
  const coins = coinPackAmount(s, id);
  if (!debit(s.ledger, 'crystals', p.crystals)) return fail(tr('Not enough Crystals'));
  credit(s.ledger, 'coins', coins); return { ok: true };
}
/** locked: the hatchery is too small. done: every Mochi of this rarity is home. */
export const eggPackState = (s: GameState, biome: string, tier: number, done = finishedTiers(s, biome)): 'open' | 'locked' | 'done' =>
  done.has(tier) ? 'done' : s.biomes[biome].hatchery.level < RARITIES[tier].unlockHatcheryLevel ? 'locked' : 'open';
export function buyEggPack(s: GameState, biome: string, tier: number): Result {
  if (!s.biomes[biome]?.unlocked || !RARITIES[tier]) return fail(tr('No such pack'));
  const at = eggPackState(s, biome, tier);
  if (at === 'locked') return fail(tr`Needs hatchery level ${RARITIES[tier].unlockHatcheryLevel}`);
  if (at === 'done') return fail(tr`You have every ${RARITIES[tier].name} Mochi here`);
  if (!debit(s.ledger, 'crystals', EGG_PACK.crystals[tier])) return fail(tr('Not enough Crystals'));
  for (let i = 0; i < EGG_PACK.eggs; i++) s.eggs.push({ id: newId(s, 'egg'), biome, source: 'pack', at: s.clock.simNow, prize: { tier, index: pickIndex(s, biome, tier) } });   // one by one, so each counts for the next
  return { ok: true };
}
export function buyWinterPack(s: GameState, biome: string): Result {
  if (fest(s) === null) return fail(tr('The fest is over for this year'));
  if (!s.biomes[biome]?.unlocked) return fail(tr('Town locked'));
  if (!debit(s.ledger, 'crystals', EGG_PACK.winter.crystals)) return fail(tr('Not enough Crystals'));
  for (let i = 0; i < EGG_PACK.winter.eggs; i++) s.eggs.push({ id: newId(s, 'egg'), biome, source: 'winter', winter: true, at: s.clock.simNow, atLeast: EGG_PACK.winter.atLeast });
  return { ok: true };
}
