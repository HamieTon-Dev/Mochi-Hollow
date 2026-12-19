// Real-money purchases: hands out what was bought, exactly once, and keeps a permanent record. Engine-free.
import { productDef } from '../data/products.ts';
import { creditBought } from './ledger.ts';
import type { GameState } from './economy.ts';

export type StoreState = { /** One-time products this player owns. */ owned: string[]; /** Every purchase already handed out, by the store's token. Never trimmed. */ done: string[] };
export const newStore = (): StoreState => ({ owned: [], done: [] });
export const owns = (s: GameState, id: string): boolean => s.store.owned.includes(id);

/** 'granted' once per token, 'known' for a repeat, 'unknown' for a product this version does not sell (nothing is taken). */
export function grantPurchase(s: GameState, productId: string, token: string, quantity = 1): 'granted' | 'known' | 'unknown' {
  const p = productDef(productId);
  if (!p || !token || !Number.isInteger(quantity) || quantity < 1) return 'unknown';
  if (s.store.done.includes(token)) return 'known';
  if (p.kind === 'once' && owns(s, p.id)) { s.store.done.push(token); return 'known'; }
  s.store.done.push(token);
  if (p.kind === 'once') s.store.owned.push(p.id);
  if (p.crystals) creditBought(s.ledger, p.crystals * (p.kind === 'pack' ? quantity : 1));
  return 'granted';
}
