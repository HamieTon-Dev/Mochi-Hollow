// Versioned, validated, recoverable saves.
// Write order: temp -> main, and the previous good main rotates into backup.
// Load order: main -> temp (interrupted write) -> backup -> new game.
import { EGG_KINDS, FAMILIES } from '../data/families.ts';
import { ADV } from '../data/adventures.ts';
import { PILE_MAX } from '../data/pusher.ts';
import { isleOk } from './isle.ts';
import { landsOk } from './lands.ts';
import { fractalFine } from './fractal.ts';
import { SAVE_VERSION, assignHomes, freshBiome, newAds, newAdv, newIsle, newCaps, newPush, newClaw, newFruit, newGame, newKitchen, newGoals, newVend, newWinter, newFractal, type GameState, newCards } from './economy.ts';
import { CARDS, cardOf } from '../data/cards.ts';
import { showsFine } from './displays.ts';
import { concertFine } from './concert.ts';
import { LANDS } from '../data/lands.ts';
import { BIOMES, biomeDef } from '../data/biomes.ts';
import { newStore } from './purchases.ts';
import { speciesFor } from '../data/roster.ts';
import { workstationDef } from '../data/workstations.ts';
import { TUTORIAL } from '../data/goals.ts';

export type Storage = { get(k: string): string | null; set(k: string, v: string): void; remove(k: string): void };
export const browserStorage: Storage = {
  get: k => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* quota: keep previous */ } },
  remove: k => { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};
export const memoryStorage = (): Storage & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, get: k => data.get(k) ?? null, set: (k, v) => void data.set(k, v), remove: k => void data.delete(k) };
};

const KEYS = { main: 'mh_save_main', temp: 'mh_save_temp', backup: 'mh_save_backup' } as const;
type Envelope = { v: number; savedAt: number; sum: string; data: string };

/** FNV-1a 32-bit checksum: detects truncated or hand-edited saves. */
export function checksum(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** Empty build spots for plots the map has and the save does not. Only adds; on land already owned. */
function addPlots(s: GameState): void {
  for (const d of BIOMES) { const b = s.biomes[d.id]; for (const t of d.territories) if (b?.territories.includes(t.id))
    for (const p of t.plots) b.stations[p.id] ??= { id: `${d.id}:${p.id}`, plot: p.id, type: p.station, level: 0, timer: null }; }
}

// ------------------------------------------------------------ migrations
type Migration = (old: Record<string, unknown>) => Record<string, unknown>;
/** MIGRATIONS[n] upgrades a version-n save to n+1. Never edit a shipped migration. */
const MIGRATIONS: Record<number, Migration> = {
  // v1 was the pre-Phase-1 draft (never shipped): its shape is not compatible, start fresh but keep coins.
  1: old => {
    const fresh = newGame(Number(old.now) || 0) as unknown as Record<string, unknown>;
    const coins = Number(old.coins);
    if (Number.isFinite(coins) && coins > 0) (fresh.ledger as { wallet: { coins: number } }).wallet.coins = coins;
    return fresh;
  },
  // v2 -> v3 (Phase 3): new build plots (homes, Honey Hive, Orange Orchard) in land already owned.
  // Additive only: existing station ids, levels and timers are untouched.
  2: old => {
    const s = old as unknown as GameState;
    for (const b of Object.values(s.biomes ?? {})) {
      if (b.id !== BIOMES[0].id) continue;   // later biomes were empty shells, rebuilt in v4 -> v5
      for (const t of biomeDef(b.id).territories) if (b.territories.includes(t.id))
        for (const p of t.plots) b.stations[p.id] ??= { id: `${b.id}:${p.id}`, plot: p.id, type: p.station, level: 0, timer: null };
    }
    return old;
  },
  // v3 -> v4: pity counters start at zero. Additive only.
  3: old => {
    for (const b of Object.values((old as unknown as GameState).biomes ?? {})) b.hatchery.pity ??= { rare: 0, high: 0 };
    return old;
  },
  // v4 -> v5 (Phase 5): biomes 2-5 were unplayable shells holding Sprout Meadow's plots.
  // Swap in their real plots; keep unlocks, scores, hatchery and any Mochi. Sprout Meadow is untouched.
  4: old => {
    const s = old as unknown as GameState;
    for (const d of BIOMES.slice(1)) {
      const b = s.biomes[d.id], fresh = freshBiome(d);
      if (!b) { s.biomes[d.id] = fresh; continue; }
      b.stations = fresh.stations; b.territories = fresh.territories;
      for (const m of Object.values(s.mochi)) if (m.biome === d.id) { m.home = null; m.pinned = false; }
      assignHomes(s, d.id);
    }
    return old;
  },
  // v5 -> v6 (Phase 5 roster): Sprout Meadow's stand-ins become the drawn species of their egg index.
  // Rarity, traits, jobs and egg index never change.
  5: old => {
    const s = old as unknown as GameState, isOld = (id: string) => id.endsWith('.placeholder');
    for (const m of Object.values(s.mochi)) if (isOld(m.speciesId)) {
      const sp = speciesFor(m.biome, m.tier, m.index); m.speciesId = sp.id; m.name = sp.name;
    }
    for (const [id, b] of Object.entries(s.biomes)) for (const i of b.hatchery.slots) if (i && isOld(i.speciesId)) i.speciesId = speciesFor(id, i.tier, i.index).id;
    return old;
  },
  // v6 -> v7: reward ads start unused, and biomes 2-5 get their drawn species (same rule as v5 -> v6).
  6: old => {
    const s = old as unknown as GameState, isOld = (id: string) => id.endsWith('.placeholder');
    s.ads ??= newAds();
    for (const m of Object.values(s.mochi)) if (isOld(m.speciesId)) {
      const sp = speciesFor(m.biome, m.tier, m.index); m.speciesId = sp.id; m.name = sp.name;
    }
    for (const [id, b] of Object.entries(s.biomes)) for (const i of b.hatchery.slots) if (i && isOld(i.speciesId)) i.speciesId = speciesFor(id, i.tier, i.index).id;
    return old;
  },
  // v7 -> v8 (Phase 6): goals, awards, tutorial and decorations start empty. Past upgrades are counted from
  // today's levels. Anyone who already hatched an egg knows the game, so the tutorial counts as finished.
  7: old => {
    const s = old as unknown as GameState;
    const built = Object.values(s.biomes).reduce((n, b) => n + b.hatchery.level - 1 + (b.hatchery.timer ? 1 : 0) + Object.values(b.stations)
      .reduce((m, st) => m + Math.max(0, st.level - (workstationDef(st.type).build.cost === 0 ? 1 : 0)) + (st.timer ? 1 : 0), 0), 0);
    s.stats.upgrades ??= built; s.stats.pets ??= 0;
    if (!s.goals) { s.goals = newGoals(); if (s.stats.eggsHatched > 0) s.goals.tutorial.step = TUTORIAL.length; }
    return old;
  },
  // v8 -> v9: the tutorial gained a zoom-and-drag tip as step 2. Anyone at or past that point moves along by one,
  // so they stay on the step they were on.
  8: old => {
    const t = (old as unknown as GameState).goals.tutorial;
    if (t.step >= 2) t.step = Math.min(t.step + 1, TUTORIAL.length);
    return old;
  },
  // v9 -> v10: the Lucky Mochi Machine starts unbuilt. Bag eggs may now hold a known Mochi; old ones stay surprises.
  9: old => { old.machine ??= { readyAt: null, day: -1, used: 0, bought: 0, spins: 0 }; return old; },
  // v10 -> v11: pantry, food cart, journeys and hatching fruit start empty. Every biome gets its new build spots on land already owned.
  10: old => {
    const s = old as unknown as GameState;
    s.kitchen ??= newKitchen(); s.journeys ??= {}; s.fruit ??= newFruit();
    addPlots(s);
    return old;
  },
  // v11 -> v12: the egg merchant opens with every spot full. Eggs, prices and guarantees stay as they are.
  11: old => { (old as unknown as GameState).shop ??= {}; return old; },
  // v12 -> v13: room for shop purchases. Every Crystal so far was earned by playing.
  12: old => { const s = old as unknown as GameState; s.store ??= newStore(); s.ledger.bought ??= 0; return old; },
  // v13 -> v14: Winter Mochi Fest. Nobody has taken its gift yet.
  13: old => { (old as unknown as GameState).winter ??= newWinter(); return old; },
  // v14 -> v15: the Bunny Claw starts with its free play and an empty pit.
  14: old => { (old as unknown as GameState).claw ??= newClaw(); return old; },
  15: old => { (old as unknown as GameState).vend ??= newVend(); return old; },
  16: old => { (old as unknown as GameState).caps ??= newCaps(); return old; },
  // v17 -> v18: the three machines took the place of the slot machine. What it cost and spins bought but not used are paid back, as earned Crystals.
  17: old => {
    const s = old as unknown as GameState, slot = old.machine as { readyAt?: number | null; bought?: number } | undefined;
    if (slot) { s.ledger.wallet.crystals += 10 * Math.max(0, slot.bought ?? 0); if (typeof slot.readyAt === 'number') s.ledger.wallet.coins += 2500; }
    s.caps = { ...newCaps(), ...s.caps }; delete old.machine; return old;
  },
  // v18 -> v19: Mochi Push starts full, with all its coin plays.
  18: old => { (old as unknown as GameState).push ??= newPush(); return old; },
  // v19 -> v20: Adventures. Nobody has visited yet.
  19: old => { (old as unknown as GameState).adv ??= newAdv(); return old; },
  // v20 -> v21 let duplicates come along on adventures; v21 -> v22 took that out again. An open adventure goes on with its leader.
  20: old => { const t = (old as unknown as GameState).adv.trip as { team?: number } | null; if (t) delete t.team; return old; },
  21: old => { const a = (old as unknown as GameState).adv as GameState['adv'] & { settled?: unknown }; delete a.settled; if (a.trip) delete (a.trip as { crew?: unknown }).crew; return old; },
  // v22 -> v23: Paradise Island. Nobody has been there yet.
  22: old => { (old as unknown as GameState).isle ??= newIsle(); return old; },
  // v23 -> v24: the other places of Adventure Mode
  23: old => { const s = old as unknown as GameState; s.lands ??= {}; s.friends ??= {}; s.landEggs ??= {}; return old; },
  // v24 -> v25: family eggs (nothing to change, but older versions of the game would not know them). Boltcorgi became Neonpup: the same Mochi with a new look.
  24: old => { for (const m of Object.values((old as unknown as GameState).mochi)) if (m.name.endsWith('Boltcorgi')) m.name = m.name.replace('Boltcorgi', 'Neonpup'); return old; },
  // v25 -> v26: trading cards. Nobody has any yet. Eggs of the adventure lands still in the bag go to the home biome of their land (owner, 2026-12-21); eggs already warming and hatched Mochi stay where they are.
  // v27 -> v28: Fractal Meadow. Nobody has found it yet.
  27: old => { (old as unknown as GameState).fractal ??= newFractal(); return old; },
  // v28 -> v29: the meadow has a hatchery and Mochi of its own.
  28: old => { const s = old as unknown as GameState; s.fractal = { ...newFractal(), ...s.fractal }; return old; },
  // v29 -> v30: machines of the meadow. None is built yet.
  29: old => { const s = old as unknown as GameState; s.fractal = { ...newFractal(), ...s.fractal }; return old; },
  // v26 -> v27: the tutorial learned to buy and hatch a second egg, as steps 8 and 9 before the goodbye. Anyone at the goodbye, or done, stays there.
  26: old => { const t = (old as unknown as GameState).goals.tutorial; if (t.step >= 8) t.step = Math.min(t.step + 2, TUTORIAL.length); return old; },
  25: old => { const s = old as unknown as GameState; s.cards ??= newCards(); for (const e of s.eggs ?? []) { const home = e.land ? LANDS.find(l => l.id === e.land)?.home : undefined; if (home) e.biome = home; } return old; },
};
export function migrate(raw: Record<string, unknown>): GameState {
  let cur = raw, v = Number(raw.version) || 1;
  while (v < SAVE_VERSION) {
    const step = MIGRATIONS[v];
    if (!step) throw new Error(`No migration from v${v}`);
    cur = step(cur); v++; cur.version = v;
  }
  if (v > SAVE_VERSION) throw new Error(`Save is from a newer game version (v${v})`);
  return cur as unknown as GameState;
}

// ------------------------------------------------------------ validation
export function validate(s: GameState): string[] {
  const errs: string[] = [];
  const num = (x: unknown, name: string) => { if (typeof x !== 'number' || !Number.isFinite(x)) errs.push(`${name} not a number`); };
  if (s.version !== SAVE_VERSION) errs.push('version');
  num(s.clock?.simNow, 'clock.simNow');
  num(s.ledger?.wallet?.coins, 'coins'); num(s.ledger?.wallet?.crystals, 'crystals');
  if ((s.ledger?.wallet?.coins ?? 0) < 0 || (s.ledger?.wallet?.crystals ?? 0) < 0) errs.push('negative balance');
  const amount = (x: unknown) => typeof x === 'number' && Number.isFinite(x) && x >= 0;
  const count = (x: unknown) => Number.isInteger(x) && (x as number) >= 0;
  if (!amount(s.ledger?.bought)) errs.push('bought Crystals');
  if (!Array.isArray(s.store?.owned) || !Array.isArray(s.store?.done)) errs.push('store');
  for (const b of Object.values(s.biomes ?? {})) if (b.wide !== undefined && b.wide !== true) errs.push(`${b.id} town size`);
  if (!count(s.ads?.used)) errs.push('ads.used');
  if (!count(s.ads?.watched)) errs.push('ads.watched');
  if (s.ads?.readyAt !== null) num(s.ads?.readyAt, 'ads.readyAt');
  if (!amount(s.caps?.freeAt) || ![s.caps?.used, s.caps?.turns, s.caps?.dry, s.caps?.due].every(count)) errs.push('caps');
  const ad = s.adv, tr = ad?.trip, whole = (x: unknown) => count(x) && (x as number) <= 0xffffffff;
  if (!count(ad?.visits) || !count(ad?.done) || !ad.next || !Object.values(ad.next).every(amount) || !ad.here || !Object.values(ad.here).every(v => whole(v?.npc) && whole(v?.village) && whole(v?.seed) && count(v?.road) && amount(v?.until))) errs.push('adventures');
  else if (tr && !(typeof tr.biome === 'string' && tr.biome in s.biomes && whole(tr.npc) && whole(tr.village) && whole(tr.seed) && typeof tr.lead === 'string' && amount(tr.at) && (tr.pos === null || (Array.isArray(tr.pos) && tr.pos.length === 2 && tr.pos.every(Number.isFinite)))
    && Array.isArray(tr.got) && tr.got.length === ADV.tasks && tr.got.every(whole) && Array.isArray(tr.made) && tr.made.length === ADV.tasks)) errs.push('adventure');
  if (!isleOk(s)) errs.push('island');
  if (!landsOk(s)) errs.push('lands');
  const pu = s.push;
  if (!amount(pu?.full) || !amount(pu?.stackAt ?? 0) || ![pu?.coins, pu?.dropped, pu?.plays, pu?.stacks ?? 0].every(count) || !(pu.pile === null || (Array.isArray(pu.pile) && pu.pile.length <= PILE_MAX && pu.pile.every(r => Array.isArray(r) && r.length === 5 && r.every(Number.isFinite) && count(r[0]) && r[0] < 7 && count(r[4]) && r[4] < EGG_KINDS)))) errs.push('push');
  const ve = s.vend;
  num(ve?.day, 'vend.day');
  if (![ve?.used, ve?.buys].every(count) || !amount(ve.packAt ?? 0) || !ve?.lanes || typeof ve.lanes !== 'object' || !Object.values(ve.lanes).every(l => count(l?.n) && amount(l?.at))) errs.push('vend');
  const cl = s.claw, cp = cl?.play, kinds = ['egg', 'coins', 'fruit', 'gold'];
  num(cl?.day, 'claw.day');
  if (![cl?.used, cl?.bought, cl?.plays].every(count)) errs.push('claw counters');
  if (cp && !(typeof cp.biome === 'string' && count(cp.left) && Array.isArray(cp.won) && cp.won.every(w => kinds.includes(w.kind) && count(w.tier) && w.tier < EGG_KINDS && amount(w.n)) && Array.isArray(cp.eggs)
    && cp.eggs.every(e => count(e.id) && kinds.includes(e.kind) && count(e.n) && count(e.tier) && e.tier < EGG_KINDS && amount(e.x) && e.x <= 1.1 && amount(e.z) && e.z <= 1.1 && count(e.col) && count(e.row) && count(e.lvl)))) errs.push('claw play');
  if (!concertFine(s.concert)) errs.push('concert');
  if (!fractalFine(s.fractal)) errs.push('fractal');
  const cs = s.cards; if (!cs || !count(cs.opened) || !showsFine(cs.shows) || ![cs.rolls ?? 0, cs.today ?? 0].every(count) || !Array.isArray(cs.packs) || !Array.isArray(cs.fresh) || Object.entries(cs.own ?? { x: -1 }).some(([k, n]) => !cardOf(k) || !count(n) || n < 1) || cs.packs.some(p => !CARDS[p.biome] || !count(p.kind) || p.kind >= EGG_KINDS)) errs.push('cards');
  for (const e of s.eggs ?? []) if (e.prize && !(count(e.prize.tier) && e.prize.tier < 12 && count(e.prize.index))) errs.push(`egg ${e.id} prize`); else if (e.atLeast !== undefined && !(count(e.atLeast) && e.atLeast < 12)) errs.push(`egg ${e.id} rarity`); else if (e.family !== undefined && !FAMILIES.includes(e.family)) errs.push(`egg ${e.id} family`);
  const k = s.kitchen;
  if (!k || ![k.pantry, k.foods, k.carts, k.cooked].every(o => o && typeof o === 'object') || !amount(k.earned)) errs.push('kitchen');
  else if (!Object.values(k.pantry).every(amount) || !Object.values(k.carts).every(amount) || !Object.values(k.foods).every(f => Array.isArray(f) && f.every(amount))) errs.push('kitchen stock');
  if (!s.fruit || ![s.fruit.common, s.fruit.gold, s.fruit.glitched].every(count)) errs.push('fruit');
  if (!s.shop || !Object.values(s.shop).every(b => b && Object.values(b).every(x => count(x.sold) && amount(x.readyAt)))) errs.push('shop');
  if (!count(s.winter?.gift) || !s.winter.shop || !Object.values(s.winter.shop).every(amount)) errs.push('winter');
  if (!s.journeys || typeof s.journeys !== 'object') errs.push('journeys');
  else for (const [id, j] of Object.entries(s.journeys)) {
    if (j.rest && !(typeof j.rest === 'object' && Object.values(j.rest).every(amount))) errs.push(`journey ${id} rest`);
    if (j.trip && !(Array.isArray(j.trip.uids) && [j.trip.startedAt, j.trip.endsAt, j.trip.coins, j.trip.crystals, ...Object.values(j.trip.fruit)].every(amount))) errs.push(`journey ${id} trip`);
  }
  if (!count(s.stats?.upgrades)) errs.push('stats.upgrades');
  if (!count(s.stats?.pets)) errs.push('stats.pets');
  const g = s.goals;
  if (!count(g?.gift?.count)) errs.push('goals.gift'); num(g?.gift?.day, 'goals.gift.day');
  for (const span of ['daily', 'weekly'] as const) {
    num(g?.[span]?.period, `goals.${span}`);
    if (!Array.isArray(g?.[span]?.list)) errs.push(`goals.${span}.list`); else for (const x of g[span].list) { num(x.target, 'goal.target'); num(x.base, 'goal.base'); }
  }
  if (!Array.isArray(g?.awards)) errs.push('goals.awards');
  if (!count(g?.tutorial?.step) || !Array.isArray(g?.tutorial?.seen)) errs.push('goals.tutorial');
  if (!g?.decor || typeof g.decor !== 'object') errs.push('goals.decor');
  else for (const [biome, d] of Object.entries(g.decor)) { const sh = d?.shop; if (sh !== undefined && !(sh && amount(sh.built) && Array.isArray(sh.slots) && sh.slots.length <= 8 && sh.slots.every(x => x && (typeof (x as { id?: unknown }).id === 'string' || amount((x as { until?: unknown }).until))))) errs.push(`decoration shop ${biome}`);
    const fr = d?.fresh; if (fr !== undefined && !(Array.isArray(fr) && fr.length <= 400 && fr.every(x => typeof x === 'string'))) errs.push(`new decorations ${biome}`); }
  if (!s.biomes || typeof s.biomes !== 'object') errs.push('biomes');
  for (const b of Object.values(s.biomes ?? {})) { num(b.hatchery?.pity?.rare, `${b.id} pity.rare`); num(b.hatchery?.pity?.high, `${b.id} pity.high`); }
  if (!s.mochi || typeof s.mochi !== 'object') errs.push('mochi');
  for (const [k, m] of Object.entries(s.mochi ?? {})) if (m.uid !== k) errs.push(`mochi key ${k}`);
  for (const b of Object.values(s.biomes ?? {})) for (const inc of b.hatchery?.slots ?? []) {
    if (inc && (inc.readyAt < inc.startedAt)) errs.push(`incubation ${inc.id} times`);
    if (inc && s.mochi[inc.id.replace('inc_', 'm_')]) errs.push(`incubation ${inc.id} already hatched`);
  }
  return errs;
}

// ------------------------------------------------------------ read / write
/** A roster can ship independently of a save schema. Only replace unresolved IDs;
 * keep the saved egg index, rarity, traits, assignments and simulation unchanged. */
function refreshPlaceholderSpecies(state: GameState): void {
  for (const m of Object.values(state.mochi)) {
    if (!m.speciesId.endsWith('.placeholder')) continue;
    const sp = speciesFor(m.biome, m.tier, m.index);
    if (!sp.placeholder) { m.speciesId = sp.id; m.name = sp.name; }
  }
  for (const [biome, b] of Object.entries(state.biomes)) for (const inc of b.hatchery.slots) {
    if (!inc?.speciesId.endsWith('.placeholder')) continue;
    const sp = speciesFor(biome, inc.tier, inc.index);
    if (!sp.placeholder) inc.speciesId = sp.id;
  }
}

/** The state in a packed save. 'newer': written by a later version of the game. null: damaged. */
export function unpackSave(text: string): GameState | 'newer' | null {
  try {
    const env = JSON.parse(text) as Envelope;
    if (checksum(env.data) !== env.sum) return null;
    if (env.v > SAVE_VERSION) return 'newer';
    const state = migrate(JSON.parse(env.data));
    if (validate(state).length) return null;
    refreshPlaceholderSpecies(state); addPlots(state);
    return state;
  } catch { return null; }
}

function read(store: Storage, key: string): GameState | null {
  const text = store.get(key), s = text ? unpackSave(text) : null;
  return s === 'newer' ? null : s;
}

export function packSave(s: GameState, wall: number): string {
  const data = JSON.stringify(s), env: Envelope = { v: SAVE_VERSION, savedAt: wall, sum: checksum(data), data };
  return JSON.stringify(env);
}

export function writeSave(store: Storage, s: GameState, wall: number): void {
  const text = packSave(s, wall);
  store.set(KEYS.temp, text);              // 1. if we crash now, temp is recoverable
  const prev = store.get(KEYS.main);
  if (prev && read(store, KEYS.main)) store.set(KEYS.backup, prev);   // 2. keep the last good main
  store.set(KEYS.main, text);              // 3. commit
  store.remove(KEYS.temp);
}

export type LoadResult = { state: GameState; source: 'main' | 'temp' | 'backup' | 'new' };
export function readSave(store: Storage, wall: number): LoadResult {
  for (const source of ['main', 'temp', 'backup'] as const) {
    const s = read(store, KEYS[source]);
    if (s) return { state: s, source };
  }
  return { state: newGame(wall), source: 'new' };
}

export function wipeSave(store: Storage): void { for (const k of Object.values(KEYS)) store.remove(k); }
