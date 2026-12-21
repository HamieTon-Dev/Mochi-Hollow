// Rules of Paradise Island, without the engine: Captain Coco's story, the favor of the day, fish, Island Hearts and friendship.
// Everything done here is noted in the save at once and stays for good.
import { packHome, winPack } from './cards.ts';
import { ASKS, BEACH, COCO, FISH, ISLE, PLACES, type AskKind, type Fish, type IslandPlace, type Spot, type Step } from '../data/isle.ts';
import { mix, rng } from './advMap.ts';
import { incomePerHour, type GameState } from './economy.ts';
import { dayOf } from './goals.ts';
import { credit } from './ledger.ts';

export type IsleGift = { coins: number; hearts: number; fruit: number; /** The kind of a card pack that came with it. */ pack?: number };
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
  const w = stepOf(s)?.do, a = s.isle.ask;
  if (w === 'planks' || w === 'logs' || w === 'cargo') return { what: w, at: [...BEACH[w]], got: s.isle.got };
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
  s.isle.got |= 1 << i; if (count(s.isle.got) >= f.at.length) next(s);
  return true;
}
export function mendPier(s: GameState): boolean { if (stepOf(s)?.do !== 'mend') return false; next(s); return true; }
const pay = (s: GameState, minutes: number, hearts: number, fruit: number, points: number, why: 'chapter' | 'wish'): IsleGift => {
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

// ---- fishing. What bites is settled by the cast's own number, so closing the game never changes it.
export function castLine(s: GameState, night: boolean): Fish | null {
  if (!canFish(s)) return null;
  if (s.isle.line) return FISH.find(f => f.id === s.isle.line)!;
  const r = rng(mix(mix(s.createdAt) ^ mix(s.isle.casts++ * 13 + 7))), pool = FISH.filter(f => night || !f.night);
  let roll = r() * pool.reduce((a, f) => a + f.weight, 0), i = 0; while (i < pool.length - 1 && roll >= pool[i].weight) roll -= pool[i++].weight;
  s.isle.line = pool[i].id; return pool[i];
}
/** The fish got away: the next cast brings another one. Nothing is lost. */
export const loseFish = (s: GameState): void => { s.isle.line = null; };
export function landFish(s: GameState): { fish: Fish; first: boolean; /** The kind of a card pack that came up with the fish, or null. */ pack: number | null } | null {
  const fish = FISH.find(f => f.id === s.isle.line); if (!fish) return null;
  const first = !s.isle.fish[fish.id]; s.isle.line = null; s.isle.fish[fish.id] = (s.isle.fish[fish.id] ?? 0) + 1; if (first) s.isle.hearts += ISLE.newFishHearts;
  const t = stepOf(s), a = askToday(s);
  if (t?.do === 'fish' && ++s.isle.got >= t.n!) next(s);
  if (a && a.kind === 'fish' && !a.done && a.got < ASKS.fish.n) a.got++;
  return { fish, first, pack: winPack(s, packHome(s), 'fish') };
}
export const fishKinds = (s: GameState): number => FISH.filter(f => s.isle.fish[f.id]).length;

/** What the card says. */
export function isleLines(s: GameState): { text: string; done: boolean }[] {
  const now = stepOf(s), step = s.isle.step;
  if (now) return COCO.map((x, i) => ({ x, i })).filter(({ x }) => x.ch === now.ch).map(({ x, i }) => ({ done: i < step, text: x.n && i <= step ? `${x.list} ${i < step ? x.n : x.do === 'fish' ? s.isle.got : count(s.isle.got)}/${x.n}` : x.list }));
  const a = askToday(s), fish = { text: `Kinds of fish ${fishKinds(s)}/${FISH.length}`, done: fishKinds(s) >= FISH.length };
  if (!a) return [{ text: 'See Captain Coco', done: false }, fish];
  const d = ASKS[a.kind], have = Math.min(d.n, askHave(s));
  return [{ text: `${d.list} ${have}/${d.n}`, done: a.done || have >= d.n }, { text: a.done ? 'Favor of today done' : 'Tell Captain Coco', done: a.done }, fish];
}
/** Checked when a save is read. */
export const isleOk = (s: GameState): boolean => {
  const i = s.isle, n = (x: unknown) => Number.isInteger(x) && (x as number) >= 0;
  return !!i && [i.hearts, i.points, i.step, i.got, i.casts].every(n) && i.step <= COCO.length && !!i.fish && Object.values(i.fish).every(n) && (i.line === null || FISH.some(f => f.id === i.line)) && (i.lead === null || typeof i.lead === 'string')
    && (i.pos === null || (Array.isArray(i.pos) && i.pos.length === 2 && i.pos.every(Number.isFinite))) && (i.ask === null || (n(i.ask.day) && i.ask.kind in ASKS && n(i.ask.got)));
};
