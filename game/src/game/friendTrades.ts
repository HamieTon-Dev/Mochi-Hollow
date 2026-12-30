// Trades with friends, on this device: what may be given, setting it aside while a trade waits, and taking what the end of
// the trade brings. The friends server (friendsCore.ts) keeps only the list of what each side offers; the things themselves
// never leave a save except here. Nothing happens twice: a thing set aside is out of the town or the card book, and it either
// comes back (the trade was declined, ended, or the server never had it) or is gone for good in the same step that brings the friend's things.
import { tr } from '../core/i18n.ts';
import { BIOMES, biomeDef } from '../data/biomes.ts';
import { cardOf, STAR_ZONE } from '../data/cards.ts';
import { isStar, mochiExists, speciesFor } from '../data/roster.ts';
import { mochiBusy } from './combine.ts';
import { assignHomes, attrsFromSeed, capacity, incubating, newId, refreshProgress, residents, type GameState, type Mochi } from './economy.ts';
import { TRADE_ITEMS_MAX, type TradeItem, type TradeRow } from './friendsCore.ts';

/** A thing chosen to give: one of my Mochi, or one copy of a card. */
export type TradePick = { k: 'm'; uid: string } | { k: 'c'; id: string };
export type HeldTrade = NonNullable<NonNullable<GameState['social']>['trades']>[string];
export const heldTrades = (s: GameState): Record<string, HeldTrade> => s.social?.trades ?? {};
const UNKNOWN = tr('Your game does not know one of these yet. An update will bring it.');

/** Mochi that may be traded: every one whose kind I have more than once (one of every kind always stays), in my open biomes, not busy, never a Star Mochi. Biome by biome, plainest first. */
export function spareMochi(s: GameState): Mochi[] {
  const out: Mochi[] = [];
  for (const b of BIOMES) {
    if (!s.biomes[b.id]?.unlocked) continue;
    const here = residents(s, b.id), n = new Map<string, number>(); for (const m of here) n.set(m.speciesId, (n.get(m.speciesId) ?? 0) + 1);
    out.push(...here.filter(m => n.get(m.speciesId)! > 1 && !isStar(m.index) && !mochiBusy(s, m.uid)).sort((p, q) => p.tier - q.tier || p.speciesId.localeCompare(q.speciesId) || p.uid.localeCompare(q.uid)));
  }
  return out;
}
/** Cards that may be traded: every card I have more than one copy of, with the copies to spare. Never a Star card. In the order of the card book. */
export function spareCards(s: GameState): { id: string; spare: number }[] {
  const place = (id: string) => { const c = cardOf(id)!; return BIOMES.findIndex(b => b.id === c.biome) * 1e6 + c.tier * 1e3 + c.no; };
  return Object.entries(s.cards.own).filter(([id, n]) => n > 1 && !!cardOf(id) && cardOf(id)!.biome !== STAR_ZONE).map(([id, n]) => ({ id, spare: n - 1 })).sort((p, q) => place(p.id) - place(q.id));
}
/** Why these cannot all be given, or null. */
export function pickWhy(s: GameState, picks: readonly TradePick[]): string | null {
  if (picks.length > TRADE_ITEMS_MAX) return tr`At most ${TRADE_ITEMS_MAX} things in one trade`;
  const left = new Map<string, number>(), seen = new Set<string>();
  for (const p of picks) {
    if (p.k === 'm') {
      const m = s.mochi[p.uid]; if (!m || seen.has(p.uid)) return tr('That Mochi is not here'); seen.add(p.uid);
      if (isStar(m.index)) return tr('A Star Mochi stays with the one who earned it');
      if (mochiBusy(s, p.uid)) return tr`This ${m.name} is busy right now`;
      const n = (left.get(m.speciesId) ?? residents(s, m.biome).filter(x => x.speciesId === m.speciesId).length) - 1;
      if (n < 1) return tr`One ${m.name} always stays with you`; left.set(m.speciesId, n);
    } else {
      const c = cardOf(p.id); if (!c) return tr('That card is not here');
      if (c.biome === STAR_ZONE) return tr('A Star card stays with the one who earned it');
      const n = (left.get(`card ${p.id}`) ?? s.cards.own[p.id] ?? 0) - 1;
      if (n < 1) return tr`One ${c.name} card always stays with you`; left.set(`card ${p.id}`, n);
    }
  }
  return null;
}
/** The picks as the friend will be told them. */
export const itemsOf = (s: GameState, picks: readonly TradePick[]): TradeItem[] => picks.flatMap((p): TradeItem[] => { if (p.k === 'c') return [{ k: 'c', id: p.id }]; const m = s.mochi[p.uid]; return m ? [{ k: 'm', b: m.biome, t: m.tier, i: m.index, s: m.seed }] : []; });
/** The name of a thing in a trade, and what kind it is. */
export function itemName(x: TradeItem): { name: string; tier: number; card: boolean } | null {
  if (x.k === 'c') { const c = cardOf(x.id); return c ? { name: c.name, tier: c.tier, card: true } : null; }
  return mochiExists(x.b, x.t, x.i) ? { name: speciesFor(x.b, x.t, x.i).name, tier: x.t, card: false } : null;
}

/** Sets the picks aside for this trade: they leave the town and the card book until the trade ends. Returns what the friend is told, or null when it cannot be done. */
export function holdTrade(s: GameState, tid: string, friend: string, mine: boolean, picks: readonly TradePick[]): TradeItem[] | null {
  const me = s.social; if (!me || !picks.length || pickWhy(s, picks) || heldTrades(s)[tid]) return null;
  const items = itemsOf(s, picks), h: HeldTrade = { with: friend, mine, at: s.clock.simNow, mochi: [], cards: [] }, biomes = new Set<string>();
  for (const p of picks) {
    if (p.k === 'c') { s.cards.own[p.id]--; h.cards.push(p.id); continue; }
    const m = s.mochi[p.uid]; delete s.mochi[p.uid]; h.mochi.push({ ...m, home: null, pinned: false }); biomes.add(m.biome);
  }
  (me.trades ??= {})[tid] = h;
  for (const b of biomes) assignHomes(s, b);
  refreshProgress(s);
  return items;
}
/** The trade ended without a swap: what was set aside comes back. False when this save holds nothing for it. */
export function releaseTrade(s: GameState, tid: string): boolean {
  const h = heldTrades(s)[tid]; if (!h) return false;
  delete s.social!.trades![tid];
  const biomes = new Set<string>();
  for (const m of h.mochi) { const sp = speciesFor(m.biome, m.tier, m.index); s.mochi[m.uid] = { ...m, speciesId: sp.id, name: sp.name, home: null, pinned: false }; biomes.add(m.biome); }   // name and kind from today's roster: they may have changed while it was set aside
  for (const id of h.cards) s.cards.own[id] = (s.cards.own[id] ?? 0) + 1;
  for (const b of biomes) assignHomes(s, b);
  refreshProgress(s);
  return true;
}
/** Why these cannot come to me right now, or null. A Mochi needs its biome open here and a free home there. `leaving`: my own Mochi that go in the same step and so make room. */
export function takeWhy(s: GameState, items: readonly TradeItem[], leaving: readonly TradePick[] = []): string | null {
  const coming = new Map<string, number>();
  for (const x of items) {
    if (x.k === 'c') { const c = cardOf(x.id); if (!c || c.biome === STAR_ZONE) return UNKNOWN; continue; }
    if (!mochiExists(x.b, x.t, x.i) || isStar(x.i)) return UNKNOWN;
    if (!s.biomes[x.b]?.unlocked) return tr`${speciesFor(x.b, x.t, x.i).name} lives in ${biomeDef(x.b).name}. You have not reached it yet`;
    coming.set(x.b, (coming.get(x.b) ?? 0) + 1);
  }
  for (const [biome, n] of coming) {
    const b = s.biomes[biome], out = leaving.filter(p => p.k === 'm' && s.mochi[p.uid]?.biome === biome).length;
    if (residents(s, biome).length - out + incubating(b) + n > capacity(b)) return tr`No free home in ${biomeDef(biome).name}. Build or upgrade there first`;
  }
  return null;
}
/** The trade was agreed: what I set aside is gone for good and the friend's things arrive. Only for a trade this save holds things for, and so only once. */
export function settleTrade(s: GameState, tid: string, get: readonly TradeItem[]): { mochi: Mochi[]; cards: string[] } | null {
  if (!heldTrades(s)[tid]) return null;
  delete s.social!.trades![tid];
  const out = { mochi: [] as Mochi[], cards: [] as string[] }, biomes = new Set<string>(), now = s.clock.simNow;
  for (const x of get) {
    if (x.k === 'c') {
      const c = cardOf(x.id); if (!c || c.biome === STAR_ZONE) continue;
      if (!s.cards.own[x.id]) s.cards.fresh.push(x.id);
      s.cards.own[x.id] = (s.cards.own[x.id] ?? 0) + 1; out.cards.push(x.id); continue;
    }
    if (!mochiExists(x.b, x.t, x.i) || isStar(x.i) || !s.biomes[x.b]?.unlocked) continue;
    const sp = speciesFor(x.b, x.t, x.i), m: Mochi = { uid: newId(s, 'm'), index: x.i, speciesId: sp.id, name: sp.name, biome: x.b, tier: x.t, seed: x.s, ...attrsFromSeed(x.s), home: null, pinned: false, bornAt: now, jobs: 0 };   // the very same Mochi: its seed brings its traits along
    s.mochi[m.uid] = m; const p = s.pedia[x.i]; s.pedia[x.i] = { first: p?.first ?? now, count: (p?.count ?? 0) + 1 };
    out.mochi.push(m); biomes.add(x.b);
  }
  for (const b of biomes) assignHomes(s, b);
  refreshProgress(s);
  return out;
}
/** Does this trade wait for me to do something? */
export const tradeWaits = (r: TradeRow): boolean => (r.state === 'asked' && !r.mine) || (r.state === 'answered' && r.mine);

export type TradeNews = { /** To tell the server: I have put these away. */ got: string[]; /** To tell the server: no. This save holds nothing for them. */ refuse: string[]; /** Agreed trades whose things just arrived, with the friend's code. */ arrived: { with: string; mochi: Mochi[]; cards: string[] }[]; /** Friends whose trade ended without a swap: my things are back. */ back: string[] };
/** Brings this save in step with what the server says about my trades. `gone`: trades I asked about that the server does not have.
 *  What is set aside comes back only when the server says the trade ended without a swap, or does not know the trade at all: never on a guess, since a request whose answer got lost may still have arrived. */
export function syncTrades(s: GameState, rows: readonly TradeRow[], gone: readonly string[]): TradeNews {
  const news: TradeNews = { got: [], refuse: [], arrived: [], back: [] };
  for (const r of rows) {
    if (r.state === 'agreed') { const got = settleTrade(s, r.id, r.get); if (got) news.arrived.push({ with: r.code, ...got }); news.got.push(r.id); }
    else if (r.state === 'declined' || r.state === 'expired') { if (releaseTrade(s, r.id)) news.back.push(r.code); news.got.push(r.id); }
    else if (!heldTrades(s)[r.id] ? r.mine || r.state === 'answered' : !r.mine && r.state === 'asked') news.refuse.push(r.id);
    // ^ the server and this save do not agree about what I offered: either the server says I offered things and this save holds none (an older save was put back),
    //   or this save set things aside for an answer the server never got (the connection broke). Ending the trade is the safe way out: it comes back as declined, and only then is anything set aside given back.
  }
  for (const id of gone) { const h = heldTrades(s)[id]; if (h && releaseTrade(s, id)) news.back.push(h.with); }
  return news;
}
