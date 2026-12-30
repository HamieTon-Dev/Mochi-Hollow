// Talks to the friends server (server/worker.ts). Off, and the game shows nothing about friends, until a build is given VITE_FRIENDS_URL.
import { tr } from './i18n.ts';
import type { FriendError, FriendList, TradeItem } from '../game/friendsCore.ts';
import type { GameState } from '../game/economy.ts';

const BASE = String((import.meta.env as Record<string, unknown>).VITE_FRIENDS_URL ?? '').replace(/\/+$/, '');
export const friendsOn = (): boolean => BASE !== '';
const hex = (bytes: number): string => [...crypto.getRandomValues(new Uint8Array(bytes))].map(b => b.toString(16).padStart(2, '0')).join('');
/** A new trade's id: made here, so a request sent twice is still one trade. */
export const newTradeId = (): string => hex(12);
/** Who this save is to the server: a random id and a secret key, made once and kept in the save, so a save moved to another device stays the same player. */
export const socialOf = (s: GameState) => s.social ??= { id: hex(16), key: hex(24), names: {} };
export type FriendsReply = FriendList | { error: FriendError | 'offline' };
export type FriendPath = 'join' | 'friends' | 'add' | 'accept' | 'decline' | 'remove' | 'bag' | 'open' | 'trade' | 'answer' | 'agree' | 'refuse' | 'got';
/** `more`: for the trade paths, the trade's id and what I give. Every call also names the trades this save holds things for, so the reply tells what became of each. */
export async function friendCall(s: GameState, path: FriendPath, code?: string, more?: { trade: string; give?: TradeItem[] }): Promise<FriendsReply> {
  const { id, key, trades } = socialOf(s);
  try { const r = await fetch(`${BASE}/v1/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, key, code, ...more, mine: Object.keys(trades ?? {}) }) }); return await r.json() as FriendsReply; }
  catch { return { error: 'offline' }; }
}
export const FRIEND_SAYS: Record<FriendError | 'offline', string> = {
  offline: tr('Could not reach the friends server. Please try again later.'), bad: tr('That did not work. Please try again.'), key: tr('This save is not known to the friends server.'),
  self: tr('That is your own code!'), unknown: tr('Nobody has that code. Check the letters and try again.'), full: tr('Your friends list is full.'), theirs_full: tr('Their friends list is full.'), busy: tr('The friends server is busy. Please try again.'), gone: tr('That is no longer there.'), wait: tr('You already sent them a coin bag. Try again later.'), day_full: tr('You opened all your coin bags for today. The rest wait for you.'),
  trade_open: tr('You already have a trade with this friend. Finish that one first.'), trade_full: tr('You have too many trades waiting. Finish one first.'), trade_day: tr('You finished all your trades for today. Try again tomorrow.'), theirs_trade_day: tr('Your friend finished all their trades for today. Try again tomorrow.'), theirs_trade_full: tr('Your friend has too many trades waiting. Try again later.'), done: tr('That trade is already done.'),
};
