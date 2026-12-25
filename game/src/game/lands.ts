// Rules of the places of Adventure Mode (data/lands.ts), without the engine: stories, daily wishes, friendship, game levels, the nest of Palm Village and the eggs of the lands.
// Everything done is noted in the save at once and stays for good. Hearts are one purse for the whole Adventure Mode (state.isle.hearts).
import { tr } from '../core/i18n.ts';
import { packHome, winPack, type PackWhy } from './cards.ts';
import { ISLE } from '../data/isle.ts';
import { AREAS, areaDef, areasOf, BEACH_AREA, everyone, LAND, landDef, LANDS, sidesOf, type Area, type LandId, type LandStep, type Person, type Side, type Wish } from '../data/lands.ts';
import { landIndex } from '../data/roster.ts';
import { footprint, NavGrid, type Pt } from '../world/nav.ts';
import { mix, rng } from './advMap.ts';
import { type Again, incomePerHour, type EggItem, type GameState, type LandState, newId, newLand, type SideState } from './economy.ts';
import { dayOf } from './goals.ts';
import { againEgg, landWhole, storyDone } from './isle.ts';
import { credit } from './ledger.ts';

export type LandGift = { coins: number; hearts: number; fruit: number; /** The kind of a card pack that came with it. */ pack?: number; egg?: LandId; keepsake?: { name: string; say: string } };
export const hearts = (s: GameState): number => s.isle.hearts;
export const landOpen = (s: GameState, id: LandId): boolean => s.adv.done >= ISLE.needHelped && s.isle.hearts >= landDef(id).hearts;
export const areaOpen = (s: GameState, a: Area): boolean => landOpen(s, a.land) && s.isle.hearts >= (a.hearts ?? 0);
/** The next land still under the clouds. */
export const nextLand = (s: GameState) => LANDS.find(l => !landOpen(s, l.id)) ?? null;
/** What was done in a place; made when it is first needed. */
export const landState = (s: GameState, id: string): LandState => s.lands[id] ??= newLand();
const look = (s: GameState, id: string): LandState => s.lands[id] ?? newLand();
export const landStep = (s: GameState, a: Area): LandStep | null => a.steps[look(s, a.id).step] ?? null;
export const landDone = (s: GameState, a: Area): boolean => look(s, a.id).step >= a.steps.length;
const bits = (n: number): number => { let k = 0; for (; n; n &= n - 1) k++; return k; };

// ---------------------------------------------------------------- where things are. No engine here, so the tests can walk it too.
export function landNav(a: Area, steps: number): NavGrid {
  const nav = new NavGrid(a.w, a.h);
  nav.blockOutside(90, 420, a.w - 90, a.h - 70);
  for (const [x, y, rx, ry] of a.pools) nav.mark({ x, y, rx: rx * 0.96, ry: ry * 0.94 });
  for (const b of a.bigs) if (b.r && (b.from ?? 0) <= steps) nav.mark(footprint(b.x, b.y, b.r));
  for (const p of everyone(a)) { nav.mark(footprint(p.at.x, p.at.y, 24)); nav.mark(footprint(p.at.x, p.at.y + 58, 74)); }   // and the name on the ground
  nav.mark(footprint(a.sign.x, a.sign.y, 24));
  return nav;
}
const fixed = (a: Area): { x: number; y: number; r: number }[] => [...a.people.map(p => ({ ...p.at, r: 190 })), ...sidesOf(a).map(x => ({ ...x.person.at, r: 150 })), ...a.bigs.map(b => ({ x: b.x, y: b.y - b.r * 0.4, r: b.r + 90 })), { ...a.start, r: 130 }, { ...a.sign, r: 170 }, { ...a.gameAt, r: 170 }, ...(a.nest ? [{ ...a.nest, r: 200 }] : [])];
const inPool = (a: Area, x: number, y: number, by: number): boolean => a.pools.some(([X, Y, rx, ry]) => ((x - X) / (rx + by)) ** 2 + ((y - Y) / (ry + by)) ** 2 < 1);
/** n places that can be walked to, well apart, the same ones every time for the same number. */
export function spots(a: Area, seed: number, n: number, apart = 250, avoid: Pt[] = [], /** Also never behind a house or a cart or under the trees of the lower edge, where it could not be seen. */ inSight = false): Pt[] {
  const r = rng(mix(seed * 7919 + a.id.charCodeAt(0) * 131 + a.id.length)), nav = landNav(a, 99), keep = fixed(a), out: Pt[] = [];
  for (let gap = apart; out.length < n && gap > 60; gap *= 0.82) for (let t = 0; t < 260 && out.length < n; t++) {
    const x = 190 + r() * (a.w - 380), y = 560 + r() * (a.h - 760);
    if (inSight && (y > a.h - 340 && Math.abs(x - a.sign.x) > 200 || a.bigs.some(b => b.r && Math.abs(x - b.x) < b.r + 50 && y < b.y && y > b.y - b.r * 2.7))) continue;
    if (!nav.isOpen(x, y) || inPool(a, x, y, 50) || keep.some(k => Math.hypot(k.x - x, (k.y - y) * 1.3) < k.r) || [...out, ...avoid].some(p => Math.hypot(p.x - x, p.y - y) < gap)) continue;
    if (nav.find(a.start, { x, y }).length) out.push({ x: Math.round(x), y: Math.round(y) });
  }
  return out;
}
const memo = new Map<string, Pt[]>();
const spotsOnce = (key: string, make: () => Pt[]): Pt[] => { let v = memo.get(key); if (!v) { if (memo.size > 60) memo.clear(); memo.set(key, v = make()); } return v; };
/** Where the things of a step lie. The places that keep something for good stay clear of each other. */
export function stepSpots(a: Area, i: number): Pt[] {
  return spotsOnce(`${a.id}:${sidesOf(a).length}:${i}`, () => { const st = a.steps[i], before = a.steps.slice(0, i).flatMap((x, k) => x.do === 'tend' ? stepSpots(a, k) : []); return spots(a, i + 1, st.n ?? 0, 260, st.do === 'tend' ? before : []); });
}

// ---------------------------------------------------------------- wishes of the day
export const wishOf = (s: GameState, a: Area): Wish | null => { const w = look(s, a.id).wish; return w && w.day === dayOf(s) ? a.wishes[w.i] : null; };
/** Who has a wish today that was not heard yet. */
export const wishWaiting = (s: GameState, a: Area): Wish | null => landDone(s, a) && !wishOf(s, a) ? a.wishes[(dayOf(s) + a.id.length) % a.wishes.length] : null;
export function takeWish(s: GameState, a: Area): boolean { const w = wishWaiting(s, a); if (!w) return false; landState(s, a.id).wish = { day: dayOf(s), i: a.wishes.indexOf(w), got: 0, done: false }; return true; }
export const wishHave = (s: GameState, a: Area): number => { const w = wishOf(s, a), g = look(s, a.id).wish?.got ?? 0; return !w ? 0 : w.do === 'find' ? bits(g) : g; };
export const wishReady = (s: GameState, a: Area): boolean => { const w = wishOf(s, a); return !!w && !look(s, a.id).wish!.done && wishHave(s, a) >= w.n; };
export function finishWish(s: GameState, a: Area): LandGift | null {
  const w = wishOf(s, a); if (!w || !wishReady(s, a)) return null;
  const L = landState(s, a.id); L.wish!.done = true; L.wishes++; return pay(s, a, a.people[w.who], LAND.askMinutes, LAND.askHearts, 0, LAND.askPoints, 'wish');
}

// ---------------------------------------------------------------- finding and tending
export type Finds = { what: 'find' | 'tend' | 'wish'; item: string; at: Pt[]; got: number };
export function landFinds(s: GameState, a: Area): Finds | null {
  const L = look(s, a.id), st = landStep(s, a);
  if (st && (st.do === 'find' || st.do === 'tend')) return { what: st.do, item: st.item!, at: stepSpots(a, L.step), got: L.got };
  const w = wishOf(s, a); if (w?.do === 'find' && !L.wish!.done) return { what: 'wish', item: w.item!, at: spotsOnce(`${a.id}:w${L.wish!.day}`, () => spots(a, 1000 + L.wish!.day, w.n)), got: L.wish!.got };
  return null;
}
/** On to the next step. Neighbors who live here already count for the nest. */
const next = (L: LandState, a: Area): void => { do { L.step++; L.got = 0; } while (a.steps[L.step]?.do === 'nest' && L.pop >= a.steps[L.step].n!); };
export function landPick(s: GameState, a: Area, i: number): boolean {
  const f = landFinds(s, a), L = landState(s, a.id); if (!f || !f.at[i] || f.got & (1 << i)) return false;
  if (f.what === 'wish') { L.wish!.got |= 1 << i; return true; }
  L.got |= 1 << i; if (bits(L.got) >= f.at.length) next(L, a); return true;
}
/** What stands there for good: every finished or half finished tending. */
export function landKept(s: GameState, a: Area): { key: string; at: Pt }[] {
  const L = look(s, a.id); return [...a.steps.flatMap((st, i) => st.do !== 'tend' || i > L.step ? [] : stepSpots(a, i).filter((_, k) => i < L.step || L.got & (1 << k)).map(at => ({ key: st.leaves!, at }))),
    ...sidesOf(a).flatMap((sd, n) => { const S = sideState(s, a, n); return sd.steps.flatMap((st, i) => st.do !== 'tend' || i > S.step ? [] : sideSpots(a, n, i).filter((_, k) => i < S.step || S.got & (1 << k)).map(at => ({ key: st.leaves!, at }))); })];
}

// ---------------------------------------------------------------- talking and gifts
export const friendLevel = (s: GameState, id: string): number => Math.min(ISLE.friendHearts, Math.floor((s.friends[id] ?? 0) / ISLE.perHeart));
export const bestFriend = (s: GameState, id: string): boolean => friendLevel(s, id) >= ISLE.friendHearts;
function pay(s: GameState, a: Area, p: Person, minutes: number, h: number, fruit: number, points: number, why: PackWhy): LandGift {
  const coins = Math.max(ISLE.minCoins, Math.round(incomePerHour(s) * minutes / 60)), was = bestFriend(s, p.id);
  credit(s.ledger, 'coins', coins); s.isle.hearts += h; s.fruit.common += fruit; s.friends[p.id] = (s.friends[p.id] ?? 0) + points;
  const now = !was && bestFriend(s, p.id); if (now) s.fruit.common += 2;
  const egg = layEgg(s, a.land), pack = winPack(s, packHome(s), why); return { coins, hearts: h, fruit: fruit + (now ? 2 : 0), ...(pack !== null ? { pack } : {}), ...(egg ? { egg } : {}), ...(now ? { keepsake: { name: p.gift, say: p.giftSay } } : {}) };
}
/** The talk of now was read and answered. The gift when it ended a chapter. */
export function landTalked(s: GameState, a: Area): LandGift | null {
  const st = landStep(s, a); if (st?.do !== 'talk') return null;
  next(landState(s, a.id), a); if (!st.ends) return null;
  // the others in the story like you better, too
  a.people.forEach((p, i) => { if (i !== st.who) s.friends[p.id] = (s.friends[p.id] ?? 0) + LAND.chapterPoints / 2; });
  return pay(s, a, a.people[st.who!], LAND.chapterMinutes, LAND.chapterHearts, st.fruit ?? 0, LAND.chapterPoints, 'chapter');
}

// ---------------------------------------------------------------- little games
/** Level that is played next (from 1), and whether it is new. */
export const gameLevel = (s: GameState, a: Area): number => Math.min(LAND.levels, look(s, a.id).best + 1);
export function gameWon(s: GameState, a: Area, level: number): { first: boolean; gift: LandGift | null; /** The kind of a card pack the game gave, or null. */ pack: number | null } {
  const L = landState(s, a.id), st = landStep(s, a), w = wishOf(s, a), first = level > L.best && level <= LAND.levels; L.plays++; againPlayed(s, a, -1);
  if (st?.do === 'play' && ++L.got >= st.n!) next(L, a);
  if (w?.do === 'play' && !L.wish!.done && L.wish!.got < w.n) L.wish!.got++;
  if (!first) return { first, gift: null, pack: winPack(s, packHome(s), 'replay') };
  L.best = level; const coins = Math.max(ISLE.minCoins, Math.round(incomePerHour(s) * LAND.levelMinutes / 60)); credit(s.ledger, 'coins', coins); s.isle.hearts += LAND.levelHearts;
  const egg = layEgg(s, a.land); return { first, gift: { coins, hearts: LAND.levelHearts, fruit: 0, ...(egg ? { egg } : {}) }, pack: winPack(s, packHome(s), 'level') };
}

// ---------------------------------------------------------------- the others who live there (owner, 2026-12-21): a short story each, and a game that is played with them
// They count for nothing else: not for the story of the place, its wishes or the eggs of the land. What they give is in LAND (side…), PROVISIONAL.
const NO_SIDE: SideState = { step: 0, got: 0, best: 0, plays: 0 };
/** How far the story and the game of the n-th of the others are. */
export const sideState = (s: GameState, a: Area, n: number): SideState => look(s, a.id).sides?.[sidesOf(a)[n]?.person.id] ?? NO_SIDE;
const sideKeep = (s: GameState, a: Area, sd: Side): SideState => (landState(s, a.id).sides ??= {})[sd.person.id] ??= { ...NO_SIDE };
export const sideStep = (s: GameState, a: Area, n: number): LandStep | null => sidesOf(a)[n]?.steps[sideState(s, a, n).step] ?? null;
export const sideDone = (s: GameState, a: Area, n: number): boolean => !!sidesOf(a)[n] && sideState(s, a, n).step >= sidesOf(a)[n].steps.length;
/** Their game is open once their story has come to it. */
export const sideGameOpen = (s: GameState, a: Area, n: number): boolean => { const sd = sidesOf(a)[n]; return !!sd && sideState(s, a, n).step >= sd.steps.findIndex(x => x.do === 'play'); };
/** Where the things of a step of theirs lie: clear of everything the story of the place ever lays out, and of each other. */
export function sideSpots(a: Area, n: number, i: number): Pt[] {
  const fix = sidesOf(a)[n].steps[i].at; if (fix) return fix;
  return spotsOnce(`${a.id}:s${n}:${i}`, () => { const st = sidesOf(a)[n].steps[i], main = a.steps.flatMap((x, k) => x.do === 'find' || x.do === 'tend' ? stepSpots(a, k) : []), others = sidesOf(a).slice(0, n).flatMap((sd, m) => sd.steps.flatMap((x, k) => x.do === 'find' || x.do === 'tend' ? sideSpots(a, m, k) : [])); return spots(a, 2000 + n * 40 + i, st.n ?? 0, 240, [...main, ...others], true); });
}
export type SideFinds = Finds & { side: number };
export function sideFinds(s: GameState, a: Area): SideFinds[] {
  return sidesOf(a).flatMap((sd, n) => { const S = sideState(s, a, n), st = sd.steps[S.step]; return st && (st.do === 'find' || st.do === 'tend') ? [{ side: n, what: st.do, item: st.item!, at: sideSpots(a, n, S.step), got: S.got }] : []; });
}
export function sidePick(s: GameState, a: Area, n: number, i: number): boolean {
  const f = sideFinds(s, a).find(x => x.side === n); if (!f || !f.at[i] || f.got & (1 << i)) return false;
  const S = sideKeep(s, a, sidesOf(a)[n]); S.got |= 1 << i; if (bits(S.got) >= f.at.length) { S.step++; S.got = 0; } return true;
}
/** Their talk of now was read and answered. The gift when it ended their story. */
export function sideTalked(s: GameState, a: Area, n: number): LandGift | null {
  const sd = sidesOf(a)[n], st = sideStep(s, a, n); if (!sd || st?.do !== 'talk') return null;
  const S = sideKeep(s, a, sd); S.step++; S.got = 0; return st.ends ? pay(s, a, sd.person, LAND.sideMinutes, LAND.sideHearts, st.fruit ?? 0, LAND.sidePoints, 'wish') : null;
}
export const sideLevel = (s: GameState, a: Area, n: number): number => Math.min(LAND.levels, sideState(s, a, n).best + 1);
/** A level of their game was won. Every game played with them makes you better friends; the keepsake comes in the gift. */
export function sideWon(s: GameState, a: Area, n: number, level: number): { first: boolean; gift: LandGift | null; pack: number | null } {
  const sd = sidesOf(a)[n]; if (!sd || !sideGameOpen(s, a, n)) return { first: false, gift: null, pack: null };
  const S = sideKeep(s, a, sd), st = sd.steps[S.step], first = level > S.best && level <= LAND.levels, p = sd.person, was = bestFriend(s, p.id); S.plays++; againPlayed(s, a, n);
  if (st?.do === 'play' && ++S.got >= st.n!) { S.step++; S.got = 0; }
  s.friends[p.id] = (s.friends[p.id] ?? 0) + LAND.sidePlayPoints; const now = !was && bestFriend(s, p.id), keep = now ? { fruit: 2, keepsake: { name: p.gift, say: p.giftSay } } : null; if (now) s.fruit.common += 2;
  if (!first) return { first, gift: keep ? { coins: 0, hearts: 0, ...keep } : null, pack: winPack(s, packHome(s), 'replay') };
  S.best = level; const coins = Math.max(ISLE.minCoins, Math.round(incomePerHour(s) * LAND.levelMinutes / 60)); credit(s.ledger, 'coins', coins); s.isle.hearts += LAND.levelHearts;
  return { first, gift: { coins, hearts: LAND.levelHearts, fruit: 0, ...keep }, pack: winPack(s, packHome(s), 'level') };
}

// ---------------------------------------------------------------- helping again (owner, 2026-12-21: "Once adventure quests are complete the ! becomes blue and you can replay the missions to earn prizes and possible eggs again")
// Once every story of a land is told, a blue "!" stands over its people. What they asked for can be done again, as often as you like, one errand at a time in a place. What it gives is in LAND (again…), PROVISIONAL.
export type Errand = { st: LandStep; /** Its place among the steps it comes from. */ i: number }[];
const redo = (x: LandStep): boolean => x.do === 'find' || x.do === 'tend' || x.do === 'play';
/** The errands of somebody (who: their place in everyone(a)): for the people of the story every chapter that ended with them, for the others their own little story. Only what can be done again: gathering, tending, the game. */
export function errands(a: Area, who: number): Errand[] {
  const sd = sidesOf(a)[who - a.people.length], pick = (l: LandStep[], ok: (x: LandStep) => boolean): Errand => l.map((st, i) => ({ st, i })).filter(x => redo(x.st) && ok(x.st));
  if (who >= a.people.length) return sd ? [pick(sd.steps, () => true)].filter(e => e.length) : [];
  return a.steps.filter(x => x.do === 'talk' && x.ends && x.who === who).map(end => pick(a.steps, x => x.ch === end.ch)).filter(e => e.length);
}
/** The errand that is done again here now. */
export const againOf = (s: GameState, a: Area): Again | null => { const r = look(s, a.id).again; return r && everyone(a).some(p => p.id === r.who) ? r : null; };
/** Whose it is, as a place in everyone(a); -1 when nothing is done again. */
export const againWho = (s: GameState, a: Area): number => { const r = againOf(s, a); return r ? everyone(a).findIndex(p => p.id === r.who) : -1; };
/** Would they ask? Every story of their land is told (and their own little one), and nothing is being done again in this place. */
export const againOpen = (s: GameState, a: Area, who: number): boolean => !againOf(s, a) && errands(a, who).length > 0 && landWhole(s, a.land) && (who < a.people.length || sideDone(s, a, who - a.people.length));
/** What they ask for now, or would ask for next: their errands come round and round. */
export function againSteps(s: GameState, a: Area, who: number): Errand {
  const e = errands(a, who), r = againOf(s, a), id = everyone(a)[who]?.id; return e.length ? e[(r && r.who === id ? r.k : look(s, a.id).agains?.[id] ?? 0) % e.length] : [];
}
export const againStep = (s: GameState, a: Area): Errand[number] | null => { const r = againOf(s, a); return r ? againSteps(s, a, againWho(s, a))[r.step] ?? null : null; };
/** All of it is done: time to tell them. */
export const againReady = (s: GameState, a: Area): boolean => { const r = againOf(s, a); return !!r && r.step >= againSteps(s, a, againWho(s, a)).length; };
export function startAgain(s: GameState, a: Area, who: number): boolean {
  if (!againOpen(s, a, who)) return false; const L = landState(s, a.id), id = everyone(a)[who].id; L.again = { who: id, k: L.agains?.[id] ?? 0, step: 0, got: 0 }; return true;
}
/** What stands somewhere for good: nothing that is gathered again is laid on top of it. */
const keptSpots = (a: Area): Pt[] => spotsOnce(`${a.id}:kept`, () => [...a.steps.flatMap((x, i) => x.do === 'tend' ? stepSpots(a, i) : []), ...sidesOf(a).flatMap((sd, n) => sd.steps.flatMap((x, i) => x.do === 'tend' ? sideSpots(a, n, i) : []))]);
/** What lies about for it. Things to gather lie somewhere new every time, in the open; what was tended stands where it always stood and wants care again. */
export function againFinds(s: GameState, a: Area): Finds | null {
  const r = againOf(s, a), x = againStep(s, a); if (!r || !x || x.st.do === 'play') return null;
  const who = againWho(s, a), n = who - a.people.length;
  const at = x.st.at ?? (x.st.do === 'tend' ? n >= 0 ? sideSpots(a, n, x.i) : stepSpots(a, x.i) : spotsOnce(`${a.id}:a${who}:${r.k}:${x.i}`, () => spots(a, 5000 + who * 977 + r.k * 31 + x.i, x.st.n ?? 0, 240, keptSpots(a), true)));
  return { what: x.st.do as 'find' | 'tend', item: x.st.item!, at, got: r.got };
}
const onward = (r: Again): void => { r.step++; r.got = 0; };
export function againPick(s: GameState, a: Area, i: number): boolean {
  const f = againFinds(s, a), r = againOf(s, a); if (!f || !r || !f.at[i] || f.got & (1 << i)) return false;
  r.got |= 1 << i; if (bits(r.got) >= f.at.length) onward(r); return true;
}
/** A game was won (side: whose, -1 = the game of the place): it counts for the errand when that asks for this game now. */
function againPlayed(s: GameState, a: Area, side: number): void {
  const r = againOf(s, a), x = againStep(s, a); if (!r || x?.st.do !== 'play' || Math.max(-1, againWho(s, a) - a.people.length) !== side) return;
  if (++r.got >= x.st.n!) onward(r);
}
/** They were told. The gift: coins, a little friendship, maybe a card pack, maybe an egg of the land. */
export function finishAgain(s: GameState, a: Area): LandGift | null {
  const r = againOf(s, a); if (!r || !againReady(s, a)) return null;
  const L = landState(s, a.id), p = everyone(a)[againWho(s, a)]; L.again = null; (L.agains ??= {})[p.id] = (L.agains[p.id] ?? 0) + 1;
  const g = pay(s, a, p, LAND.againMinutes, 0, 0, LAND.againPoints, 'replay'), egg = g.egg ?? againEgg(s, a.land); return egg ? { ...g, egg } : g;
}

// ---------------------------------------------------------------- eggs of a land: four, each once, for four different kinds of care
export type EggGoal = { text: string; have: number; of: number };
export function eggGoals(s: GameState, land: LandId): EggGoal[] {
  const L = areasOf(land), people = L.flatMap(a => a.people), beach = land === 'isle';
  return [
    { text: L.length > 1 ? tr('Finish every story') : tr('Finish the story'), have: L.filter(a => landDone(s, a)).length + (beach && storyDone(s) ? 1 : 0), of: L.length + (beach ? 1 : 0) },
    { text: tr('Beat every game level'), have: L.reduce((n, a) => n + look(s, a.id).best, 0), of: L.length * LAND.levels },
    { text: tr('Be best friends with everyone'), have: people.filter(p => bestFriend(s, p.id)).length + (beach && s.isle.points >= ISLE.friendHearts * ISLE.perHeart ? 1 : 0), of: people.length + (beach ? 1 : 0) },
    { text: tr('Grant daily wishes'), have: Math.min(LAND.wishes, L.reduce((n, a) => n + look(s, a.id).wishes, 0)), of: LAND.wishes },
  ];
}
/** Lays an egg of a land for every goal reached since the last one. It is taken home to the biome of that land (LandDef.home) and waits in the bag until that biome is open. Its Mochi is settled: the four come in order, then never again. */
export function layEgg(s: GameState, land: LandId): LandId | null {
  const due = eggGoals(s, land).filter(g => g.have >= g.of).length, had = s.landEggs[land] ?? 0; if (had >= due) return null;
  const biome = landDef(land).home; for (let k = had; k < due; k++) s.eggs.push({ id: newId(s, 'egg'), biome, source: 'land', land, at: s.clock.simNow, prize: landIndex(land, k) } satisfies EggItem);
  s.landEggs[land] = due; return land;
}

// ---------------------------------------------------------------- the nest of Palm Village (owner's idea): eggs lie about, hatch in seconds, and the little ones stay in the village
export const nestLive = (s: GameState, a: Area): boolean => !!a.nest && (landStep(s, a)?.do === 'nest' || a.steps.slice(0, look(s, a.id).step).some(x => x.do === 'nest'));
export const neighbors = (s: GameState, a: Area): number => look(s, a.id).pop;
/** Eggs in the grass now. They come back once all are brought home. */
export function nestEggs(s: GameState, a: Area): { at: Pt[]; got: number } | null {
  const L = look(s, a.id); if (!nestLive(s, a) || L.pop >= LAND.neighbors) return null;
  const round = Math.floor(L.pop / LAND.eggs); return { at: spotsOnce(`${a.id}:n${round}`, () => spots(a, 500 + round, LAND.eggs)), got: L.eggs };
}
export function pickNestEgg(s: GameState, a: Area, i: number): boolean { const e = nestEggs(s, a); if (!e || !e.at[i] || e.got & (1 << i)) return false; landState(s, a.id).eggs |= 1 << i; return true; }
/** Eggs in the bag that still have to hatch in the nest. */
export const nestBag = (s: GameState, a: Area): number => { const L = look(s, a.id); return bits(L.eggs) - L.pop % LAND.eggs; };
export const nestSeconds = (s: GameState, a: Area): number => { const r = rng(mix(look(s, a.id).pop * 31 + 7))(); return bestFriend(s, 'pearl') ? LAND.nestMin : LAND.nestMin + r * (LAND.nestMax - LAND.nestMin); };
/** One hatched: a neighbor more, for good. */
export function nestHatched(s: GameState, a: Area): boolean {
  if (nestBag(s, a) <= 0) return false;
  const L = landState(s, a.id), st = landStep(s, a); L.pop++; if (L.pop % LAND.eggs === 0) L.eggs = 0;
  if (st?.do === 'nest' && L.pop >= st.n!) next(L, a);
  return true;
}

/** One line for the errand that is done again, and one for each of the others whose story was begun and is not over: what to do for them now. */
function sideLines(s: GameState, a: Area): { text: string; done: boolean }[] {
  const r = againOf(s, a), x = againStep(s, a), re = !r ? [] : [{ done: false, text: !x ? tr`${everyone(a)[againWho(s, a)].name} is waiting` : x.st.n ? `${x.st.list} ${x.st.do === 'play' ? r.got : bits(r.got)}/${x.st.n}` : x.st.list }];
  return [...re, ...sidesOf(a).flatMap((sd, n) => { const S = sideState(s, a, n), st = sd.steps[S.step]; return !st || !S.step ? [] : [{ done: false, text: st.n ? `${st.list} ${st.do === 'play' ? S.got : bits(S.got)}/${st.n}` : st.list }]; })];
}
/** The card stays short, so that it never hides much of the place: at most CARD_ROWS lines; what does not fit is counted in the last one. */
const CARD_ROWS = 7;
export function withSides(main: { text: string; done: boolean }[], s: GameState, a: Area): { text: string; done: boolean }[] {
  const side = sideLines(s, a), room = Math.max(1, CARD_ROWS - main.length); if (side.length <= room) return [...main, ...side];
  const rest = side.length - (room - 1); return [...main, ...side.slice(0, room - 1), { text: room > 1 ? tr`and ${rest} more little errands` : tr`${rest} little errands for friends`, done: false }];
}
/** What the card says. */
export function landLines(s: GameState, a: Area): { text: string; done: boolean }[] {
  const L = look(s, a.id), now = landStep(s, a);
  if (now) return withSides([...a.steps.map((x, i) => ({ x, i })).filter(({ x }) => x.ch === now.ch).map(({ x, i }) => { const have = i < L.step ? x.n! : i > L.step ? 0 : x.do === 'nest' ? Math.min(x.n!, L.pop) : x.do === 'play' ? L.got : bits(L.got); return { done: i < L.step, text: x.n && i <= L.step ? `${x.list} ${have}/${x.n}` : x.list }; })], s, a);
  const w = wishOf(s, a), wait = wishWaiting(s, a), out: { text: string; done: boolean }[] = [];
  if (wait) out.push({ text: tr`See ${a.people[wait.who].name}`, done: false });
  if (w) { const d = L.wish!.done; out.push({ text: `${w.list} ${Math.min(w.n, wishHave(s, a))}/${w.n}`, done: d || wishReady(s, a) }, { text: d ? tr('Wish of today granted') : tr`Tell ${a.people[w.who].name}`, done: d }); }
  const open = sidesOf(a).map((_, n) => n).filter(n => sideGameOpen(s, a, n)), best = L.best + open.reduce((k, n) => k + sideState(s, a, n).best, 0), of = (1 + open.length) * LAND.levels;
  out.push({ text: open.length ? tr`Game levels ${best}/${of}` : tr`Game level ${L.best}/${LAND.levels}`, done: best >= of });
  if (a.nest) out.push({ text: tr`Neighbors ${L.pop}/${LAND.neighbors}`, done: L.pop >= LAND.neighbors });
  return withSides(out, s, a);
}
/** Is there something to do here today? For the little marks on the map. */
export const landCalls = (s: GameState, a: Area): boolean => areaOpen(s, a) && (!landDone(s, a) || !!wishWaiting(s, a) || wishReady(s, a) || sidesOf(a).some((_, n) => !sideDone(s, a, n)));

/** Checked when a save is read. */
export const landsOk = (s: GameState): boolean => {
  const n = (x: unknown) => Number.isInteger(x) && (x as number) >= 0;
  return !!s.lands && !!s.friends && !!s.landEggs && Object.values(s.friends).every(n) && Object.values(s.landEggs).every(x => n(x) && x! <= 4) && Object.entries(s.lands).every(([id, L]) => {
    const a = id === BEACH_AREA.id ? BEACH_AREA : AREAS.find(x => x.id === id); return !a || ([L.step, L.got, L.best, L.plays, L.wishes, L.pop, L.eggs].every(n) && L.step <= a.steps.length && L.best <= LAND.levels && L.pop <= LAND.neighbors && (L.wish === null || (n(L.wish.day) && n(L.wish.got) && !!a.wishes[L.wish.i])) && (L.pos === null || (Array.isArray(L.pos) && L.pos.length === 2 && L.pos.every(Number.isFinite))) && (L.sides === undefined || (!!L.sides && typeof L.sides === 'object' && Object.entries(L.sides).every(([p, S]) => { const sd = sidesOf(a).find(x => x.person.id === p); return !!S && [S.step, S.got, S.best, S.plays].every(n) && S.best <= LAND.levels && (!sd || S.step <= sd.steps.length); })))
      && (L.again == null || (typeof L.again === 'object' && typeof L.again.who === 'string' && [L.again.k, L.again.step, L.again.got].every(n))) && (L.agains === undefined || (!!L.agains && typeof L.agains === 'object' && Object.values(L.agains).every(n))));
  });
};
export { areaDef };
