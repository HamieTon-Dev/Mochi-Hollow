// Lucky Mochi Machine rules: every spin wins an egg that holds a known Mochi. The window only shows what these decide.
import { MACHINE } from '../data/machine.ts';
import { indicesFor, speciesFor, type SpeciesDef } from '../data/roster.ts';
import { debit, debitEarned } from './ledger.ts';
import { dayOf } from './goals.ts';
import { eggNumberFor, finishedTiers, newId, ownedSpecies, rand, sale, without, type EggItem, type GameState, type Result } from './economy.ts';

const fail = (why: string): Result => ({ ok: false, why });
export const mochiCount = (s: GameState) => Object.keys(s.mochi).length;
export type MachineStage = 'locked' | 'open' | 'building' | 'ready';
export const machineStage = (s: GameState): MachineStage => s.machine.readyAt !== null ? (s.clock.simNow >= s.machine.readyAt ? 'ready' : 'building')
  : mochiCount(s) >= MACHINE.needMochi ? 'open' : 'locked';

export function buildMachine(s: GameState): Result {
  const at = machineStage(s);
  if (at === 'locked') return fail(`Needs ${MACHINE.needMochi} Mochi`);
  if (at !== 'open') return fail('Already built');
  if (!debit(s.ledger, 'coins', sale(s, MACHINE.cost))) return fail('Not enough coins');
  s.machine.readyAt = s.clock.simNow + MACHINE.buildSec;
  return { ok: true };
}

export const freeSpins = (s: GameState) => machineStage(s) !== 'ready' ? 0 : dayOf(s) > s.machine.day ? MACHINE.freePerDay : Math.max(0, MACHINE.freePerDay - s.machine.used);
export const spinsLeft = (s: GameState) => machineStage(s) === 'ready' ? freeSpins(s) + s.machine.bought : 0;
/** Buying adds one spin to the machine. It waits there, saved, until the lever is pulled. */
export function buySpin(s: GameState): Result {
  if (machineStage(s) !== 'ready') return fail('Not built yet');
  if (!debitEarned(s.ledger, MACHINE.spinCrystals)) return fail('Not enough earned Crystals');
  s.machine.bought++;
  return { ok: true };
}

export type Prize = { tier: number; chance: number; species: SpeciesDef; isNew: boolean };
const hash = (text: string) => { let h = 0x811c9dc5; for (const c of text) { h ^= c.charCodeAt(0); h = Math.imul(h, 0x01000193); } h ^= h >>> 15; return Math.imul(h, 0x2c1b3c6d) >>> 0; };
/** Today's prize list: one Mochi per rarity, one the player does not have yet whenever there is one. */
export function prizes(s: GameState, biome: string): Prize[] {
  const owned = ownedSpecies(s, biome), day = dayOf(s), done = finishedTiers(s, biome);
  const open = without(MACHINE.odds, done);   // a finished rarity makes way for the next one
  return (open.some(p => p > 0) ? open : [...MACHINE.odds]).flatMap((chance, tier) => {
    if (!chance) return [];
    const kinds = new Map(indicesFor(biome, tier).map(i => { const x = speciesFor(biome, tier, i); return [x.id, x] as const; }));
    const order = [...kinds.values()].map(x => ({ x, k: hash(`${day}:${x.id}`) })).sort((a, b) => a.k - b.k).map(o => o.x);
    const fresh = order.find(x => !owned.has(x.id));
    return [{ tier, chance, species: fresh ?? order[0], isNew: !!fresh }];
  });
}

/** Pull the lever. The free spin goes first. The egg is in the bag before anything moves on screen. */
export function spin(s: GameState, biome: string): { prize: Prize; egg: EggItem; free: boolean } | null {
  if (!s.biomes[biome]?.unlocked || spinsLeft(s) < 1) return null;
  const list = prizes(s, biome), free = freeSpins(s) > 0, day = dayOf(s);
  if (free) { s.machine.used = day > s.machine.day ? 1 : s.machine.used + 1; s.machine.day = Math.max(day, s.machine.day); } else s.machine.bought--;
  let roll = rand(s) * list.reduce((a, p) => a + p.chance, 0), n = 0;
  while (n < list.length - 1 && roll >= list[n].chance) roll -= list[n++].chance;
  const prize = list[n];
  const egg: EggItem = { id: newId(s, 'egg'), biome, source: 'machine', at: s.clock.simNow, prize: { tier: prize.tier, index: eggNumberFor(s, biome, prize.tier, prize.species.id) } };
  s.eggs.push(egg); s.machine.spins++;
  return { prize, egg, free };
}
