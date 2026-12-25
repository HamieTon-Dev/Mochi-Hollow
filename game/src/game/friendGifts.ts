// Coin bags from friends. A friend only sends "a bag"; what is inside is worked out here, on the receiver's device,
// from the receiver's own income (owner: "their own personal coin bag that can be based on their income"), so a new
// player's bag is as welcome to a far player as the other way round, and nobody can send coins they made up.
import { MIN_COINS_PER_MINUTE } from '../data/goals.ts';
import { incomePerHour, type GameState } from './economy.ts';
import { credit } from './ledger.ts';

/** Provisional (the owner has not seen it): one bag is this many minutes of the receiver's income, the same as a daily goal. */
export const COIN_BAG_MINUTES = 10;
export const coinBag = (s: GameState): number => Math.max(MIN_COINS_PER_MINUTE * COIN_BAG_MINUTES, Math.round(incomePerHour(s) * COIN_BAG_MINUTES / 60));
/** Pays one bag, once: the same bag (sender and time sent) can never pay twice. Returns the coins, 0 if it was paid before. */
export function openCoinBag(s: GameState, from: string, sentAt: number): number { const n = coinBag(s); return credit(s.ledger, 'coins', n, `friendbag:${from}:${sentAt}`) ? n : 0; }
