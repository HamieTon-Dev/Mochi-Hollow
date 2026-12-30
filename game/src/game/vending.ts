// Mochi Vending rules. What a pack costs, whether it is in stock and what it gives are decided here and saved before anything moves on screen.
import { tr } from '../core/i18n.ts';
import { VENDING, vendItem, type VendItem } from '../data/vending.ts';
import { FRUIT, INGREDIENTS, type FruitId } from '../data/kitchen.ts';
import { MIN_COINS_PER_MINUTE } from '../data/goals.ts';
import { RARITIES } from '../data/rarity.ts';
import { credit, debit, debitEarned, canAfford, earnedCrystals } from './ledger.ts';
import { dayOf } from './goals.ts';
import { incomePerHour, eggInside, machineEgg, newId, type GameState } from './economy.ts';
import { PACK, packKind, packWord } from '../data/cards.ts';
import { familyOfEgg } from '../data/families.ts';
import { rng } from './advMap.ts';
import { givePack } from './cards.ts';

export type Pay = 'free' | 'coins' | 'crystals';
/** What came out of the machine. */
export type VendGot = { item: string; coins: number; crystals: number; fruit: Partial<Record<FruitId, number>>; pantry: Record<string, number>; eggs: number[]; /** The kind of the card pack that came out. */ pack?: number };
export type VendSlot = { item: VendItem; /** How many are left in the lane. */ left: number; /** Sold out: seconds until the lane is full again; 0 = in stock. */ wait: number; /** Today's free pack, not taken yet. */ free: boolean; coins: number | null; crystals: number | null;
  /** A card lane: the kind of pack it holds now, how many of this filling can still be paid with coins, and the seconds until it is filled anew. */ pack?: number; coinLeft?: number; refill?: number };

const hash = (text: string) => { let h = 0x811c9dc5; for (const c of text) { h ^= c.charCodeAt(0); h = Math.imul(h, 0x01000193); } h ^= h >>> 15; return Math.imul(h, 0x2c1b3c6d) >>> 0; };
const minutesOf = (s: GameState, minutes: number) => Math.max(MIN_COINS_PER_MINUTE * minutes, Math.round(incomePerHour(s) * minutes / 60));
const key = (biome: string, id: string) => `${biome}:${id}`;
export const vendFreeLeft = (s: GameState) => dayOf(s) > s.vend.day ? VENDING.freePerDay : Math.max(0, VENDING.freePerDay - s.vend.used);
/** Today's free pack in this biome's machine. */
export function freeItem(s: GameState, biome: string): string {
  const pool = VENDING.items.slice(0, VENDING.freeFrom).filter(i => i.give.kind !== 'cards'), start = hash(`${dayOf(s)}:${biome}`) % pool.length, order = [...pool.slice(start), ...pool.slice(0, start)];
  return (order.find(i => lane(s, biome, i).left > 0) ?? order[0]).id;   // a sold-out lane hands the free pack on to the next one
}
/** What is left in a lane, and how long a sold-out one still waits. */
export function lane(s: GameState, biome: string, it: VendItem): { left: number; wait: number } {
  const l = s.vend.lanes[key(biome, it.id)];
  if (it.give.kind === 'cards') { if (!l || l.at <= s.clock.simNow) return { left: it.stock, wait: 0 }; const left = Math.max(0, it.stock - l.n); return { left, wait: left ? 0 : Math.ceil(l.at - s.clock.simNow) }; }
  if (!l || (l.at > 0 && l.at <= s.clock.simNow)) return { left: it.stock, wait: 0 };
  return l.at > 0 ? { left: 0, wait: Math.ceil(l.at - s.clock.simNow) } : { left: Math.max(0, it.stock - l.n), wait: 0 };
}
// ---- card packs: a lane is filled anew on every half hour of the clock, with a pack of another rarity
const filling = (s: GameState, it: VendItem) => Math.floor(s.clock.simNow / it.restockSec);
/** The kind of pack a card lane holds right now; -1 for any other lane. Settled by the filling, never by a roll of the player. */
export function lanePack(s: GameState, biome: string, it: VendItem): number { const g = it.give; return g.kind === 'cards' ? packKind(rng(hash(`${filling(s, it)}:${biome}:${it.id}:${s.createdAt}`)), g.atLeast) : -1; }
/** Seconds until the next free card pack; 0 = it is ready. */
export const packFreeWait = (s: GameState) => Math.max(0, Math.ceil((s.vend.packAt ?? 0) - s.clock.simNow));
export const coinPrice = (s: GameState, it: VendItem) => it.minutes === null ? null : minutesOf(s, it.minutes);

export function vendSlots(s: GameState, biome: string): VendSlot[] {
  const free = vendFreeLeft(s) > 0 ? freeItem(s, biome) : '';
  return VENDING.items.map(item => {
    const at = lane(s, biome, item);
    if (item.give.kind !== 'cards') return { item, ...at, free: at.left > 0 && item.id === free, coins: coinPrice(s, item), crystals: item.crystals };
    const l = s.vend.lanes[key(biome, item.id)], coinLeft = Math.max(0, VENDING.cards.coinPacks - (l && l.at > s.clock.simNow ? l.c ?? 0 : 0));
    return { item, ...at, free: at.left > 0 && packFreeWait(s) === 0, coins: coinLeft ? coinPrice(s, item) : null, crystals: item.crystals, pack: lanePack(s, biome, item), coinLeft, refill: (filling(s, item) + 1) * item.restockSec - s.clock.simNow };
  });
}
/** In plain words, what a pack gives right now. */
export function vendGives(it: VendItem, pack = -1): string {
  const g = it.give;
  if (g.kind === 'cards') return pack < 0 ? tr`${PACK.cards} trading cards of the town; the rarity changes with every filling` : familyOfEgg(pack) ? tr`${PACK.cards} ${packWord(pack)} cards of this town` : tr`${PACK.cards} cards, one ${RARITIES[pack].name} or better`;
  return g.kind === 'coins' ? tr`${g.minutes} minutes of coins` : g.kind === 'crystals' ? tr`${g.n} Crystals`
    : g.kind === 'fruit' ? `${g.n} ${FRUIT[g.fruit].name}` : g.kind === 'pantry' ? (g.sorts > 1 ? tr`${g.n} each of ${g.sorts} ingredients you are low on` : tr`${g.n} of an ingredient you are low on`)
    : g.atLeast > 0 ? (g.n > 1 ? tr`${g.n} eggs: ${RARITIES[g.atLeast].name} or better` : tr`An egg: ${RARITIES[g.atLeast].name} or better`) : tr`${g.n} eggs`;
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
  if (!slot || !it) return fail(tr('Not sold here'));
  if (slot.left < 1) return fail(tr('Sold out'));
  if (pay === 'free' && it.give.kind === 'cards') {
    if (!slot.free) return fail(tr('No free pack right now'));
    s.vend.packAt = s.clock.simNow + VENDING.cards.freeEverySec;
  } else if (pay === 'free') {
    if (!slot.free) return fail(tr('Not free today'));
    const day = dayOf(s); s.vend.used = day > s.vend.day ? 1 : s.vend.used + 1; s.vend.day = Math.max(day, s.vend.day);
  } else if (pay === 'coins') {
    if (slot.coins === null) return fail(tr('Not sold for coins'));
    if (!debit(s.ledger, 'coins', slot.coins)) return fail(tr('Not enough coins'));
  } else {
    if (slot.crystals === null) return fail(tr('Not sold for Crystals'));
    if (!debitEarned(s.ledger, slot.crystals)) return fail(tr('Not enough earned Crystals'));
  }
  const got: VendGot = { item: id, coins: 0, crystals: 0, fruit: {}, pantry: {}, eggs: [] }, g = it.give, now = s.clock.simNow;
  if (g.kind === 'coins') credit(s.ledger, 'coins', got.coins = minutesOf(s, g.minutes));
  else if (g.kind === 'crystals') credit(s.ledger, 'crystals', got.crystals = g.n);
  else if (g.kind === 'fruit') { s.fruit[g.fruit] += g.n; got.fruit[g.fruit] = g.n; }
  else if (g.kind === 'cards') givePack(s, biome, got.pack = slot.pack!);
  else if (g.kind === 'pantry') {
    const mine = INGREDIENTS.filter(i => i.biome === biome), list = (mine.length ? mine : INGREDIENTS).map(i => i.id).sort((a, b) => (s.kitchen.pantry[a] ?? 0) - (s.kitchen.pantry[b] ?? 0));
    for (const item of list.slice(0, g.sorts)) { s.kitchen.pantry[item] = (s.kitchen.pantry[item] ?? 0) + g.n; got.pantry[item] = g.n; }
  } else for (let i = 0; i < g.n; i++) { const egg = g.atLeast > 0 ? g.atLeast : machineEgg(s, biome, 0); s.eggs.push({ id: newId(s, 'egg'), biome, source: 'machine', at: now, ...eggInside(egg) }); got.eggs.push(egg); }
  for (const [k, l] of Object.entries(s.vend.lanes)) if (l.at > 0 && l.at <= now) delete s.vend.lanes[k];
  const l = s.vend.lanes[key(biome, id)] ??= { n: 0, at: 0 }; l.n++;
  if (g.kind === 'cards') { l.at = now + slot.refill!; if (pay === 'coins') l.c = (l.c ?? 0) + 1; }   // this filling ends with the half hour
  else if (slot.left === 1) l.at = now + it.restockSec;   // the last one: the timer starts
  s.vend.buys++;
  return { ok: true, got };
}
