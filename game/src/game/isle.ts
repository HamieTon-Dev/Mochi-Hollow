// Rules of Paradise Island, without the engine: Captain Coco's story, the favor of the day, fish, Island Hearts and friendship.
// Everything done here is noted in the save at once and stays for good.
import { packHome, winPack } from './cards.ts';
import { ASKS, BEACH, COCO, FISH, FISHING, ISLE, PLACES, type AskKind, type Fish, type IslandPlace, type Spot, type Step } from '../data/isle.ts';
import { AREAS, LAND, landDef, type LandId } from '../data/lands.ts';
import { landIndex } from '../data/roster.ts';
import { mix, rng } from './advMap.ts';
import { incomePerHour, newId, type GameState } from './economy.ts';
import { dayOf } from './goals.ts';
import { credit } from './ledger.ts';

export type IsleGift = { coins: number; hearts: number; fruit: number; /** The kind of a card pack that came with it. */ pack?: number; /** An egg of the island came with it (only for an errand done again). */ egg?: LandId };
export const isleOpen = (s: GameState): boolean => s.adv.done >= ISLE.needHelped;
export const stepOf = (s: GameState): Step | null => COCO[s.isle.step] ?? null;
export const storyDone = (s: GameState): boolean => s.isle.step >= COCO.length;
/** Has a step of this kind been finished? Then the beach looks that way for good. */
export const did = (s: GameState, what: Step['do']): boolean => s.isle.step > COCO.findIndex(x => x.do === what);
export const canFish = (s: GameState): boolean => did(s, 'logs');
export const friendHearts = (s: GameState): number => Math.min(ISLE.friendHearts, Math.floor(s.isle.points / ISLE.perHeart));
export const luckyFloat = (s: GameState): boolean => friendHearts(s) >= ISLE.friendHearts;
export const nextPlace = (s: GameState): IslandPlace | null => PLACES.find(p => !p.built || p.hearts > s.isle.hearts) ?? null;
const count = (n: number): number => { let k = 0; for (; n; n &= n - 1) k++; return k; };

/** The things that lie about for the step or the favor of now, as places on the beach. */
export function finds(s: GameState): { what: 'planks' | 'logs' | 'cargo' | 'shells'; at: Spot[]; got: number } | null {
  const w = stepOf(s)?.do, a = s.isle.ask, r = againStep(s)?.do;
  if (w === 'planks' || w === 'logs' || w === 'cargo') return { what: w, at: [...BEACH[w]], got: s.isle.got };
  if (r === 'planks' || r === 'logs' || r === 'cargo') return { what: r, at: [...BEACH[r]], got: s.isle.again!.got };
  if (a && a.kind === 'shells' && !a.done && a.day === dayOf(s)) return { what: 'shells', at: shellSpots(a.day), got: a.got };
  return null;
}
/** Five of the shell places, others every day. */
export function shellSpots(day: number): Spot[] { const r = rng(mix(day * 77 + 5)), all = [...BEACH.shells]; return Array.from({ length: ASKS.shells.n }, () => all.splice(Math.floor(r() * all.length), 1)[0]); }

const next = (s: GameState): void => { s.isle.step++; s.isle.got = 0; };
/** Picks up one thing. False if it was picked up before. */
export function pickUp(s: GameState, i: number): boolean {
  const f = finds(s); if (!f || !f.at[i] || f.got & (1 << i)) return false;
  if (f.what === 'shells') { s.isle.ask!.got |= 1 << i; return true; }
  const r = againNow(s); if (r && !stepOf(s)) { r.got |= 1 << i; if (count(r.got) >= f.at.length) { r.step++; r.got = 0; } return true; }
  s.isle.got |= 1 << i; if (count(s.isle.got) >= f.at.length) next(s);
  return true;
}
export function mendPier(s: GameState): boolean { if (stepOf(s)?.do !== 'mend') return false; next(s); return true; }
const pay = (s: GameState, minutes: number, hearts: number, fruit: number, points: number, why: 'chapter' | 'wish' | 'replay'): IsleGift => {
  const coins = Math.max(ISLE.minCoins, Math.round(incomePerHour(s) * minutes / 60)); credit(s.ledger, 'coins', coins);
  s.isle.hearts += hearts; s.fruit.common += fruit; s.isle.points += points; const pack = winPack(s, packHome(s), why); return { coins, hearts, fruit, ...(pack !== null ? { pack } : {}) };
};
/** The talk of now was read and answered. Returns the gift when it ended a chapter. */
export function talked(s: GameState): IsleGift | null {
  const t = stepOf(s); if (t?.do !== 'talk') return null;
  next(s); return t.hearts ? pay(s, ISLE.chapterMinutes, t.hearts, t.fruit ?? 0, ISLE.chapterPoints, 'chapter') : null;
}

// ---- the favor of the day, once the story is told
export const askToday = (s: GameState) => { const a = s.isle.ask; return a && a.day === dayOf(s) ? a : null; };
export const askHave = (s: GameState): number => { const a = askToday(s); return !a ? 0 : a.kind === 'shells' ? count(a.got) : a.got; };
/** What Captain Coco would like today, if it was not asked yet. */
export const askWaiting = (s: GameState): AskKind | null => storyDone(s) && !askToday(s) ? dayOf(s) % 2 ? 'shells' : 'fish' : null;
export function takeAsk(s: GameState): boolean { const kind = askWaiting(s); if (!kind) return false; s.isle.ask = { day: dayOf(s), kind, got: 0, done: false }; return true; }
export const askReady = (s: GameState): boolean => { const a = askToday(s); return !!a && !a.done && askHave(s) >= ASKS[a.kind].n; };
export function finishAsk(s: GameState): IsleGift | null { if (!askReady(s)) return null; s.isle.ask!.done = true; return pay(s, ISLE.askMinutes, ISLE.askHearts, 0, ISLE.askPoints, 'wish'); }

// ---- helping again (owner, 2026-12-21: "Once adventure quests are complete the ! becomes blue and you can replay the missions to earn prizes and possible eggs again")
/** Maybe an egg of a land for an errand done again there (chances: LAND.again…, PROVISIONAL). The first of the land's four Mochi can always be inside, the rarer three once their own egg was earned.
 * The chances have a stream of their own. The egg goes home like every egg of a land (LandDef.home). */
export function againEgg(s: GameState, land: LandId): LandId | null {
  const e = s.isle.reEggs ??= { rolls: 0, day: 0, today: 0 }, day = dayOf(s), r = rng(mix(mix(s.createdAt) ^ mix(++e.rolls * 104729 + 11)));
  if (e.day !== day) { e.day = day; e.today = 0; }
  if (e.today >= LAND.againEggsPerDay || r() >= LAND.againEgg) return null;
  const odds = LAND.againKinds.slice(0, Math.max(1, s.landEggs[land] ?? 0)); let roll = r() * odds.reduce((a, b) => a + b, 0), k = 0; while (k < odds.length - 1 && roll >= odds[k]) roll -= odds[k++];
  e.today++; s.eggs.push({ id: newId(s, 'egg'), biome: landDef(land).home, source: 'land', land, at: s.clock.simNow, prize: landIndex(land, k) }); return land;
}
/** Captain Coco's errands to do again: what was gathered and caught in each chapter of his story, chapter after chapter, round and round. The pier stays mended. */
const AGAIN: Step[][] = [...new Set(COCO.map(x => x.ch))].map(ch => COCO.filter(x => x.ch === ch && x.do !== 'talk' && x.do !== 'mend')).filter(l => l.length);
/** Is every story of a land told (owner, 2026-12-21: "make sure blue ! is only available when island is done", for all lands)? Only then its people ask again. */
export const landWhole = (s: GameState, land: LandId): boolean => AREAS.every(a => a.land !== land || (s.lands[a.id]?.step ?? 0) >= a.steps.length) && (land !== 'isle' || storyDone(s));
export const againNow = (s: GameState) => storyDone(s) ? s.isle.again ?? null : null;
/** Every story of the island is told and nothing is being done again: he would ask. */
export const againOpen = (s: GameState): boolean => landWhole(s, 'isle') && !s.isle.again;
/** What he would ask for next, or asks for now. */
export const againSteps = (s: GameState): Step[] => AGAIN[(againNow(s)?.k ?? s.isle.agains ?? 0) % AGAIN.length];
export const againStep = (s: GameState): Step | null => { const r = againNow(s); return r ? againSteps(s)[r.step] ?? null : null; };
export const againReady = (s: GameState): boolean => { const r = againNow(s); return !!r && r.step >= againSteps(s).length; };
export function startAgain(s: GameState): boolean { if (!againOpen(s)) return false; s.isle.again = { k: s.isle.agains ?? 0, step: 0, got: 0 }; return true; }
export function finishAgain(s: GameState): IsleGift | null {
  if (!againReady(s)) return null; s.isle.again = null; s.isle.agains = (s.isle.agains ?? 0) + 1;
  const g = pay(s, LAND.againMinutes, 0, 0, LAND.againPoints, 'replay'), egg = againEgg(s, 'isle'); return egg ? { ...g, egg } : g;
}

// ---- fishing. What bites is settled by the cast's own number, so closing the game never changes it.
/** Does the next cast belong to the kinds of the night (FISHING.shyEvery)? Never during Captain Coco's lesson. */
export const shyCast = (s: GameState): boolean => did(s, 'fish') && s.isle.casts % FISHING.shyEvery === FISHING.shyEvery - 1;
/** `night`: is it night on the player's clock? The kinds of the night bite by their weight only then.
 * Owner, 2026-12-22: "Players are unable to catch the last two fish". They are the two kinds of the night, and by day nothing could ever bring them.
 * Now a kind of the night that was never met takes every third cast (shyCast) at any hour. Every other cast, and every cast once both are met, is settled exactly as before. */
export function castLine(s: GameState, night: boolean): Fish | null {
  if (!canFish(s)) return null;
  if (s.isle.line) return FISH.find(f => f.id === s.isle.line)!;
  const shy = shyCast(s) ? FISH.filter(f => f.night && !s.isle.fish[f.id]) : [];
  const r = rng(mix(mix(s.createdAt) ^ mix(s.isle.casts++ * 13 + 7))), pool = shy.length ? shy : FISH.filter(f => night || !f.night);
  let roll = r() * pool.reduce((a, f) => a + f.weight, 0), i = 0; while (i < pool.length - 1 && roll >= pool[i].weight) roll -= pool[i++].weight;
  s.isle.line = pool[i].id; return pool[i];
}
/** The fish got away: the next cast brings another one. Nothing is lost. */
export const loseFish = (s: GameState): void => { s.isle.line = null; };
export function landFish(s: GameState): { fish: Fish; first: boolean; /** The kind of a card pack that came up with the fish, or null. */ pack: number | null } | null {
  const fish = FISH.find(f => f.id === s.isle.line); if (!fish) return null;
  const first = !s.isle.fish[fish.id]; s.isle.line = null; s.isle.fish[fish.id] = (s.isle.fish[fish.id] ?? 0) + 1; if (first) s.isle.hearts += ISLE.newFishHearts;
  const t = stepOf(s), a = askToday(s), r = againNow(s), rs = againStep(s);
  if (t?.do === 'fish' && ++s.isle.got >= t.n!) next(s);
  if (r && rs?.do === 'fish' && ++r.got >= rs.n!) { r.step++; r.got = 0; }
  if (a && a.kind === 'fish' && !a.done && a.got < ASKS.fish.n) a.got++;
  return { fish, first, pack: winPack(s, packHome(s), 'fish') };
}
export const fishKinds = (s: GameState): number => FISH.filter(f => s.isle.fish[f.id]).length;

// ---- the pull. The screen shows it, these lines decide it (numbers: FISHING). Nothing in it is random, and nothing is ever lost: outside the green the fish only waits.
/** A hooked fish: where the marker stands on the bar (0 to 1), how far the fish is pulled in (0 to 1), seconds of slack line left. */
export type Reel = { at: number; done: number; slack: number };
export const newReel = (): Reel => ({ at: FISHING.start, done: 0, slack: 0 });
/** How far the green reaches to each side of its middle. */
export const greenWide = (swimmer: boolean): number => swimmer ? FISHING.wideSwimmer : FISHING.wide;
export const inGreen = (r: Reel, swimmer: boolean): boolean => Math.abs(r.at - FISHING.mid) <= greenWide(swimmer);
/** Seconds the marker must spend in the green to land this fish. */
export const landSeconds = (fish: Fish): number => FISHING.landBase + fish.pull * FISHING.landPerPull;
/** One frame of the pull: `dt` seconds went by, `now` is the screen's own clock in seconds, `held` whether the finger is down.
 * Says whether the line went slack at the top just now, and whether the fish is landed. */
export function reelStep(r: Reel, fish: Fish, held: boolean, dt: number, now: number, o: { calm: boolean; swimmer: boolean }): { slacked: boolean; landed: boolean } {
  const [a, b] = [FISHING.tugSlow, FISHING.tugFast]; r.slack = Math.max(0, r.slack - dt);
  const tug = o.calm ? 0 : Math.sin(now * a[0]) * a[1] * fish.pull + Math.sin(now * b[0]) * b[1] * fish.pull;
  r.at = Math.max(0, Math.min(1, r.at + ((held && !r.slack ? FISHING.rise : -FISHING.sink) + tug) * dt));
  const slacked = r.at >= 1; if (slacked) { r.slack = FISHING.slackSeconds; r.at = FISHING.slackFrom; }
  if (inGreen(r, o.swimmer)) r.done = Math.min(1, r.done + dt / landSeconds(fish));
  return { slacked, landed: r.done >= 1 };
}

/** What the card says. */
export function isleLines(s: GameState): { text: string; done: boolean }[] {
  const now = stepOf(s), step = s.isle.step;
  if (now) return COCO.map((x, i) => ({ x, i })).filter(({ x }) => x.ch === now.ch).map(({ x, i }) => ({ done: i < step, text: x.n && i <= step ? `${x.list} ${i < step ? x.n : x.do === 'fish' ? s.isle.got : count(s.isle.got)}/${x.n}` : x.list }));
  const a = askToday(s), fish = { text: `Kinds of fish ${fishKinds(s)}/${FISH.length}`, done: fishKinds(s) >= FISH.length }, r = againNow(s), rs = againStep(s);
  // an errand that is done again: one line, what to do for it now
  const re = !r ? [] : [{ done: false, text: !rs ? 'Captain Coco is waiting' : rs.n ? `${rs.list} ${rs.do === 'fish' ? r.got : count(r.got)}/${rs.n}` : rs.list }];
  if (!a) return [...(askWaiting(s) ? [{ text: 'See Captain Coco', done: false }] : []), ...re, fish];
  const d = ASKS[a.kind], have = Math.min(d.n, askHave(s));
  return [{ text: `${d.list} ${have}/${d.n}`, done: a.done || have >= d.n }, { text: a.done ? 'Favor of today done' : 'Tell Captain Coco', done: a.done }, ...re, fish];
}
/** Checked when a save is read. */
export const isleOk = (s: GameState): boolean => {
  const i = s.isle, n = (x: unknown) => Number.isInteger(x) && (x as number) >= 0;
  return !!i && [i.hearts, i.points, i.step, i.got, i.casts].every(n) && i.step <= COCO.length && !!i.fish && Object.values(i.fish).every(n) && (i.line === null || FISH.some(f => f.id === i.line)) && (i.lead === null || typeof i.lead === 'string')
    && (i.pos === null || (Array.isArray(i.pos) && i.pos.length === 2 && i.pos.every(Number.isFinite))) && (i.ask === null || (n(i.ask.day) && i.ask.kind in ASKS && n(i.ask.got)))
    && (i.again == null || (typeof i.again === 'object' && [i.again.k, i.again.step, i.again.got].every(n) && i.again.step <= AGAIN[i.again.k % AGAIN.length].length)) && (i.agains === undefined || n(i.agains)) && (i.reEggs === undefined || (!!i.reEggs && [i.reEggs.rolls, i.reEggs.day, i.reEggs.today].every(n)));
};
