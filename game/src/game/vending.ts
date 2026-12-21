// Mochi Vending rules. What a pack costs, whether it is in stock and what it gives are decided here and saved before anything moves on screen.
import { VENDING, vendItem, type VendItem } from '../data/vending.ts';
import { FRUIT, INGREDIENTS, type FruitId } from '../data/kitchen.ts';
import { MIN_COINS_PER_MINUTE } from '../data/goals.ts';
import { RARITIES } from '../data/rarity.ts';
import { credit, debit, debitEarned, canAfford, earnedCrystals } from './ledger.ts';
import { dayOf } from './goals.ts';
import { incomePerHour, eggInside, machineEgg, newId, type GameState } from './economy.ts';

export type Pay = 'free' | 'coins' | 'crystals';
/** What came out of the machine. */
export type VendGot = { item: string; coins: number; crystals: number; fruit: Partial<Record<FruitId, number>>; pantry: Record<string, number>; eggs: number[] };
export type VendSlot = { item: VendItem; /** How many are left in the lane. */ left: number; /** Sold out: seconds until the lane is full again; 0 = in stock. */ wait: number; /** Today's free pack, not taken yet. */ free: boolean; coins: number | null; crystals: number | null };

const hash = (text: string) => { let h = 0x811c9dc5; for (const c of text) { h ^= c.charCodeAt(0); h = Math.imul(h, 0x01000193); } h ^= h >>> 15; return Math.imul(h, 0x2c1b3c6d) >>> 0; };
const minutesOf = (s: GameState, minutes: number) => Math.max(MIN_COINS_PER_MINUTE * minutes, Math.round(incomePerHour(s) * minutes / 60));
const key = (biome: string, id: string) => `${biome}:${id}`;
export const vendFreeLeft = (s: GameState) => dayOf(s) > s.vend.day ? VENDING.freePerDay : Math.max(0, VENDING.freePerDay - s.vend.used);
/** Today's free pack in this biome's machine. */
export function freeItem(s: GameState, biome: string): string {
  const start = hash(`${dayOf(s)}:${biome}`) % VENDING.freeFrom, pool = VENDING.items.slice(0, VENDING.freeFrom), order = [...pool.slice(start), ...pool.slice(0, start)];
  return (order.find(i => lane(s, biome, i).left > 0) ?? order[0]).id;   // a sold-out lane hands the free pack on to the next one
}
/** What is left in a lane, and how long a sold-out one still waits. */
export function lane(s: GameState, biome: string, it: VendItem): { left: number; wait: number } {
  const l = s.vend.lanes[key(biome, it.id)];
  if (!l || (l.at > 0 && l.at <= s.clock.simNow)) return { left: it.stock, wait: 0 };
  return l.at > 0 ? { left: 0, wait: Math.ceil(l.at - s.clock.simNow) } : { left: Math.max(0, it.stock - l.n), wait: 0 };
}
export const coinPrice = (s: GameState, it: VendItem) => it.minutes === null ? null : minutesOf(s, it.minutes);

export function vendSlots(s: GameState, biome: string): VendSlot[] {
  const free = vendFreeLeft(s) > 0 ? freeItem(s, biome) : '';
  return VENDING.items.map(item => {
    const at = lane(s, biome, item);
    return { item, ...at, free: at.left > 0 && item.id === free, coins: coinPrice(s, item), crystals: item.crystals };
  });
}
/** In plain words, what a pack gives right now. */
export function vendGives(it: VendItem): string {
  const g = it.give;
  return g.kind === 'coins' ? `${g.minutes} minutes of coins` : g.kind === 'crystals' ? `${g.n} Crystals`
    : g.kind === 'fruit' ? `${g.n} ${FRUIT[g.fruit].name}` : g.kind === 'pantry' ? (g.sorts > 1 ? `${g.n} each of ${g.sorts} ingredients you are low on` : `${g.n} of an ingredient you are low on`)
    : g.atLeast > 0 ? `${g.n > 1 ? `${g.n} eggs` : 'An egg'}: ${RARITIES[g.atLeast].name} or better` : `${g.n} eggs`;
}
/** Can this way of paying be used right now? */
export function canPay(s: GameState, slot: VendSlot, pay: Pay): boolean {
  if (slot.left < 1) return false;
  return pay === 'free' ? slot.free : pay === 'coins' ? slot.coins !== null && canAfford(s.ledger, 'coins', slot.coins) : slot.crystals !== null && earnedCrystals(s.ledger) >= slot.crystals;
}

/** Buy one pack. The price is taken, the goods are given and the slot is empty before the machine moves. */
export function vendBuy(s: GameState, biome: string, id: string, pay: Pay): { ok: true; got: VendGot } | { ok: false; why: string } {
  const fail = (why: string) => ({ ok: false as const, why });
  const slot = s.biomes[biome]?.unlocked ? vendSlots(s, biome).find(o => o.item.id === id) : undefined, it = vendItem(id);
  if (!slot || !it) return fail('Not sold here');
  if (slot.left < 1) return fail('Sold out');
  if (pay === 'free') {
    if (!slot.free) return fail('Not free today');
    const day = dayOf(s); s.vend.used = day > s.vend.day ? 1 : s.vend.used + 1; s.vend.day = Math.max(day, s.vend.day);
  } else if (pay === 'coins') {
    if (slot.coins === null) return fail('Not sold for coins');
    if (!debit(s.ledger, 'coins', slot.coins)) return fail('Not enough coins');
  } else {
    if (slot.crystals === null) return fail('Not sold for Crystals');
    if (!debitEarned(s.ledger, slot.crystals)) return fail('Not enough earned Crystals');
  }
  const got: VendGot = { item: id, coins: 0, crystals: 0, fruit: {}, pantry: {}, eggs: [] }, g = it.give, now = s.clock.simNow;
  if (g.kind === 'coins') credit(s.ledger, 'coins', got.coins = minutesOf(s, g.minutes));
  else if (g.kind === 'crystals') credit(s.ledger, 'crystals', got.crystals = g.n);
  else if (g.kind === 'fruit') { s.fruit[g.fruit] += g.n; got.fruit[g.fruit] = g.n; }
  else if (g.kind === 'pantry') {
    const mine = INGREDIENTS.filter(i => i.biome === biome), list = (mine.length ? mine : INGREDIENTS).map(i => i.id).sort((a, b) => (s.kitchen.pantry[a] ?? 0) - (s.kitchen.pantry[b] ?? 0));
    for (const item of list.slice(0, g.sorts)) { s.kitchen.pantry[item] = (s.kitchen.pantry[item] ?? 0) + g.n; got.pantry[item] = g.n; }
  } else for (let i = 0; i < g.n; i++) { const egg = g.atLeast > 0 ? g.atLeast : machineEgg(s, biome, 0); s.eggs.push({ id: newId(s, 'egg'), biome, source: 'machine', at: now, ...eggInside(egg) }); got.eggs.push(egg); }
  for (const [k, l] of Object.entries(s.vend.lanes)) if (l.at > 0 && l.at <= now) delete s.vend.lanes[k];
  const l = s.vend.lanes[key(biome, id)] ??= { n: 0, at: 0 }; l.n++; if (slot.left === 1) l.at = now + it.restockSec;   // the last one: the timer starts
  s.vend.buys++;
  return { ok: true, got };
}
