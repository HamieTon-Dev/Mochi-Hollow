// Mochi Capsules rules. The prize is drawn, given and saved the moment the handle is turned; the rolling capsule only shows it.
import { tr } from '../core/i18n.ts';
import { CAPSULES, type CapsuleKind } from '../data/capsules.ts';
import { INGREDIENTS } from '../data/kitchen.ts';
import { MIN_COINS_PER_MINUTE } from '../data/goals.ts';
import { credit, debitEarned } from './ledger.ts';
import { FAMILY_EGG } from '../data/families.ts';
import { eggInside, finishedTiers, incomePerHour, machineEgg, newId, rand, without, type GameState } from './economy.ts';

export type Capsule = { kind: CapsuleKind; coins: number; crystals: number; fruit: number; gold: number; item: string; n: number; eggs: number[] };
/** Forged or rarer; a family egg does not count as one. */
const rareEgg = (t: number) => t >= CAPSULES.rareTier && t < FAMILY_EGG;
const refilled = (s: GameState) => s.caps.freeAt <= s.clock.simNow;
/** Free turns ready right now. */
export const capsuleFree = (s: GameState) => refilled(s) ? CAPSULES.freeTurns : Math.max(0, CAPSULES.freeTurns - s.caps.used);
/** Seconds until all free turns are back; 0 = none is missing. */
export const capsuleWait = (s: GameState) => refilled(s) ? 0 : Math.ceil(s.caps.freeAt - s.clock.simNow);

export function turnCapsule(s: GameState, biome: string, pay: 'free' | 'crystals'): { ok: true; got: Capsule } | { ok: false; why: string } {
  if (!s.biomes[biome]?.unlocked) return { ok: false, why: tr('Not open yet') };
  if (pay === 'free') { if (!capsuleFree(s)) return { ok: false, why: tr('No free turns left right now') }; if (refilled(s)) { s.caps.used = 0; s.caps.freeAt = s.clock.simNow + CAPSULES.freeEverySec; } s.caps.used++; }
  else if (!debitEarned(s.ledger, CAPSULES.turnCrystals)) return { ok: false, why: tr('Not enough earned Crystals') };
  s.caps.turns++;
  const pick = (odds: readonly number[]) => { let roll = rand(s) * odds.reduce((a, p) => a + p, 0), i = 0; while (i < odds.length - 1 && roll >= odds[i]) roll -= odds[i++]; return i; };
  const between = (lo: number, hi: number, skew = 1) => Math.min(hi, lo + Math.floor(Math.pow(rand(s), skew) * (hi - lo + 1)));
  if (!s.caps.due) s.caps.due = between(CAPSULES.rareMin, CAPSULES.rareMax);
  const sure = ++s.caps.dry >= s.caps.due;   // the promised Forged or rarer egg
  const kinds = Object.keys(CAPSULES.odds) as CapsuleKind[], kind = sure ? 'eggs' : kinds[pick(kinds.map(k => CAPSULES.odds[k]))];
  const got: Capsule = { kind, coins: 0, crystals: 0, fruit: 0, gold: 0, item: '', n: 0, eggs: [] };
  if (kind === 'coins') { const m = between(CAPSULES.coinsMin, CAPSULES.coinsMax); credit(s.ledger, 'coins', got.coins = Math.max(MIN_COINS_PER_MINUTE * m, Math.round(incomePerHour(s) * m / 60))); }
  else if (kind === 'crystals') credit(s.ledger, 'crystals', got.crystals = between(CAPSULES.crystalsMin, CAPSULES.crystalsMax, 2));
  else if (kind === 'fruit') {
    if (rand(s) * CAPSULES.goldIn < 1) s.fruit.gold += got.gold = between(1, 2); else s.fruit.common += got.fruit = between(CAPSULES.fruitMin, CAPSULES.fruitMax);
  } else if (kind === 'pantry') {
    const mine = INGREDIENTS.filter(i => i.biome === biome), low = (mine.length ? mine : INGREDIENTS).map(i => i.id).sort((a, b) => (s.kitchen.pantry[a] ?? 0) - (s.kitchen.pantry[b] ?? 0))[0];
    got.item = low; got.n = between(CAPSULES.pantryMin, CAPSULES.pantryMax, 2); s.kitchen.pantry[low] = (s.kitchen.pantry[low] ?? 0) + got.n;
  } else {
    const open = without(CAPSULES.eggOdds, finishedTiers(s, biome)), odds = open.some(p => p > 0) ? open : CAPSULES.eggOdds;
    for (let i = between(CAPSULES.eggsMin, CAPSULES.eggsMax); i > 0; i--) {
      const rare = odds.map((p, t) => t >= CAPSULES.rareTier ? p : 0), last = i === 1 && sure && !got.eggs.some(rareEgg);
      const tier = pick(last ? (rare.some(p => p > 0) ? rare : CAPSULES.eggOdds.map((p, t) => t >= CAPSULES.rareTier ? p : 0)) : odds), egg = last ? tier : machineEgg(s, biome, tier); got.eggs.push(egg);
      s.eggs.push({ id: newId(s, 'egg'), biome, source: 'machine', at: s.clock.simNow, ...eggInside(egg) });
    }
  }
  if (got.eggs.some(rareEgg)) { s.caps.dry = 0; s.caps.due = 0; }
  return { ok: true, got };
}
