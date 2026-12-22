// Real-money purchases: hands out what was bought, exactly once, and keeps a permanent record. Engine-free.
import { productDef } from '../data/products.ts';
import { BIOMES } from '../data/biomes.ts';
import { creditBought } from './ledger.ts';
import { eggsLeft, newId, type GameState } from './economy.ts';

export type StoreState = { /** One-time products this player owns. */ owned: string[]; /** Every purchase already handed out, by the store's token. Never trimmed. */ done: string[] };
export const newStore = (): StoreState => ({ owned: [], done: [] });
export const owns = (s: GameState, id: string): boolean => s.store.owned.includes(id);

/** Where the eggs of a bought pack go: the town asked for (the one the player is in), else the newest open town.
 * A town whose Mochi are all home is passed over while another still has some to find, so paid eggs can always be warmed. */
export function packEggTown(s: GameState, want?: string): string {
  const open = BIOMES.map(b => b.id).filter(id => s.biomes[id]?.unlocked).reverse(), order = want && open.includes(want) ? [want, ...open] : open;
  return order.find(id => eggsLeft(s, id)) ?? order[0] ?? BIOMES[0].id;
}

/** 'granted' once per token, 'known' for a repeat, 'unknown' for a product this version does not sell (nothing is taken). */
export function grantPurchase(s: GameState, productId: string, token: string, quantity = 1, biome?: string): 'granted' | 'known' | 'unknown' {
  const p = productDef(productId);
  if (!p || !token || !Number.isInteger(quantity) || quantity < 1) return 'unknown';
  if (s.store.done.includes(token)) return 'known';
  if (p.kind === 'once' && owns(s, p.id)) { s.store.done.push(token); return 'known'; }
  s.store.done.push(token);
  if (p.kind === 'once') s.store.owned.push(p.id);
  if (p.crystals) creditBought(s.ledger, p.crystals * (p.kind === 'pack' ? quantity : 1));
  if (p.eggs) { const town = packEggTown(s, biome); for (let i = 0; i < p.eggs.n; i++) s.eggs.push({ id: newId(s, 'egg'), biome: town, source: 'pack', at: s.clock.simNow, atLeast: p.eggs.atLeast }); }
  return 'granted';
}
