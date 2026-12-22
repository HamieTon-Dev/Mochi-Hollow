// Talks to the friends server (server/worker.ts). Off, and the game shows nothing about friends, until a build is given VITE_FRIENDS_URL.
import type { FriendError, FriendList } from '../game/friendsCore.ts';
import type { GameState } from '../game/economy.ts';

const BASE = String((import.meta.env as Record<string, unknown>).VITE_FRIENDS_URL ?? '').replace(/\/+$/, '');
export const friendsOn = (): boolean => BASE !== '';
const hex = (bytes: number): string => [...crypto.getRandomValues(new Uint8Array(bytes))].map(b => b.toString(16).padStart(2, '0')).join('');
/** Who this save is to the server: a random id and a secret key, made once and kept in the save, so a save moved to another device stays the same player. */
export const socialOf = (s: GameState) => s.social ??= { id: hex(16), key: hex(24), names: {} };
export type FriendsReply = FriendList | { error: FriendError | 'offline' };
export type FriendPath = 'join' | 'friends' | 'add' | 'accept' | 'decline' | 'remove' | 'bag' | 'open';
export async function friendCall(s: GameState, path: FriendPath, code?: string): Promise<FriendsReply> {
  const { id, key } = socialOf(s);
  try { const r = await fetch(`${BASE}/v1/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, key, code }) }); return await r.json() as FriendsReply; }
  catch { return { error: 'offline' }; }
}
export const FRIEND_SAYS: Record<FriendError | 'offline', string> = {
  offline: 'Could not reach the friends server. Please try again later.', bad: 'That did not work. Please try again.', key: 'This save is not known to the friends server.',
  self: 'That is your own code!', unknown: 'Nobody has that code. Check the letters and try again.', full: 'Your friends list is full.', theirs_full: 'Their friends list is full.', busy: 'The friends server is busy. Please try again.', gone: 'That is no longer there.', wait: 'You already sent them a coin bag. Try again later.', day_full: 'You opened all your coin bags for today. The rest wait for you.',
};
