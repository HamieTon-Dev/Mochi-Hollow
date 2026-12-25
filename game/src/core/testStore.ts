// Development only: a pretend store. No money, no network. It remembers unfinished purchases like a real one.
import { PRODUCTS, productDef } from '../data/products.ts';
import type { Bought, BuyAnswer, Offer, PurchaseProvider } from './purchases.ts';

export class TestStore implements PurchaseProvider {
  open: Bought[] = [];
  /** What the next purchase does; set it from the console or a test. */
  next: BuyAnswer = 'bought';
  private n = 0;
  private heard: (items: Bought[]) => void = () => {};
  async offers(ids: string[]): Promise<Offer[]> { return PRODUCTS.filter(p => ids.includes(p.id)).map(p => ({ id: p.id, price: p.guide })); }
  async buy(id: string): Promise<{ answer: BuyAnswer; items: Bought[] }> {
    if (this.next === 'cancelled' || this.next === 'failed') return { answer: this.next, items: [] };
    if (this.open.some(b => b.id === id)) return { answer: 'owned', items: [] };
    const b: Bought = { id, token: `test_${Date.now()}_${++this.n}`, quantity: 1, pending: this.next === 'pending' };
    this.open.push(b);
    return { answer: this.next, items: [{ ...b }] };
  }
  async owned(): Promise<Bought[]> { return this.open.map(b => ({ ...b })); }
  async finish(token: string, consume: boolean): Promise<void> { const b = this.open.find(x => x.token === token); if (!b) throw new Error('No such purchase'); if (consume && productDef(b.id)) this.open = this.open.filter(x => x !== b); }
  watch(fn: (items: Bought[]) => void): void { this.heard = fn; }
  /** A slow payment goes through. */
  pay(): void { for (const b of this.open) b.pending = false; this.heard(this.open.map(b => ({ ...b }))); }
}
