// Talks to an app store. Google Play and the App Store; another store needs only its own PurchaseProvider.
// The rules in game/purchases.ts decide what is handed out. Engine-free.
import { Capacitor, registerPlugin } from '@capacitor/core';
import { productDef, PRODUCTS } from '../data/products.ts';

export type Offer = { id: string; /** Ready to show, in the player's own currency. */ price: string };
export type Bought = { id: string; token: string; quantity: number; /** Still waiting for the payment: nothing may be handed out yet. */ pending: boolean };
export type BuyAnswer = 'bought' | 'pending' | 'cancelled' | 'owned' | 'failed';
export interface PurchaseProvider {
  offers(ids: string[]): Promise<Offer[]>;
  /** Opens the store's own payment screen. */
  buy(id: string): Promise<{ answer: BuyAnswer; items: Bought[] }>;
  /** Everything paid for and not used up: one-time products, and packs that were never finished. */
  owned(): Promise<Bought[]>;
  /** Tells the store the player has it. `consume` allows buying it again. Unfinished purchases are refunded by Google after 3 days. */
  finish(token: string, consume: boolean): Promise<void>;
  /** Purchases that complete on their own, such as a slow payment. */
  watch(fn: (items: Bought[]) => void): void;
}

interface StorePlugin {
  offers(o: { ids: string[] }): Promise<{ items: Offer[] }>;
  buy(o: { id: string }): Promise<{ answer: BuyAnswer; items: Bought[] }>;
  owned(): Promise<{ items: Bought[] }>;
  finish(o: { token: string; consume: boolean }): Promise<void>;
  addListener(event: 'purchases', fn: (d: { items: Bought[] }) => void): Promise<unknown>;
}
/** Both app shells answer the same messages (PlayStorePlugin.java, AppleStorePlugin.swift). */
class AppStore implements PurchaseProvider {
  private play: StorePlugin;
  constructor(name: 'PlayStore' | 'AppleStore') { this.play = registerPlugin<StorePlugin>(name); }
  async offers(ids: string[]) { return (await this.play.offers({ ids })).items; }
  buy(id: string) { return this.play.buy({ id }); }
  async owned() { return (await this.play.owned()).items; }
  finish(token: string, consume: boolean) { return this.play.finish({ token, consume }); }
  watch(fn: (items: Bought[]) => void) { void this.play.addListener('purchases', d => fn(d.items)); }
}
/** The store of this device, or null where nothing can be sold (a browser, or an app store not supported yet). */
export const deviceStore = (): PurchaseProvider | null => ({ android: () => new AppStore('PlayStore'), ios: () => new AppStore('AppleStore') } as Record<string, () => PurchaseProvider>)[Capacitor.getPlatform()]?.() ?? null;

/** 'granted' and 'known' mean the purchase is safely in the save. */
export type Grant = (b: Bought) => 'granted' | 'known' | 'unknown' | 'unsaved';
export type Outcome = BuyAnswer | 'busy';

export class Shopkeeper {
  offers = new Map<string, Offer>();
  busy = false;
  private store: PurchaseProvider;
  private grant: Grant;
  private told: (id: string) => void;
  /** An online check of the purchase can go here later. False = hand out nothing and try again next time. */
  private genuine: (b: Bought) => Promise<boolean>;
  constructor(store: PurchaseProvider, grant: Grant, told: (id: string) => void, genuine: (b: Bought) => Promise<boolean> = async () => true) {
    this.store = store; this.grant = grant; this.told = told; this.genuine = genuine;
    store.watch(items => void this.settle(items));
  }
  /** Prices, then anything paid for that never arrived. True if the store answered. */
  async open(): Promise<boolean> {
    try {
      this.offers = new Map((await this.store.offers(PRODUCTS.filter(p => !p.hidden).map(p => p.id))).filter(o => productDef(o.id)).map(o => [o.id, o]));
    } catch { return false; }
    return (await this.restore()) !== null;
  }
  /** How many purchases were handed out just now; null when the store could not be reached. */
  async restore(): Promise<number | null> { try { return await this.settle(await this.store.owned()); } catch { return null; } }
  async buy(id: string): Promise<Outcome> {
    if (this.busy) return 'busy';   // set before any await, so a double tap stops here
    if (!this.offers.has(id)) return 'failed';
    this.busy = true;
    try {
      const { answer, items } = await this.store.buy(id);
      const n = await this.settle(items);
      if (answer === 'owned') { await this.restore(); return 'owned'; }
      return answer === 'bought' && !n && !items.length ? 'failed' : answer;
    } catch { return 'failed'; } finally { this.busy = false; }
  }
  private queue: Promise<unknown> = Promise.resolve();
  /** One at a time: save it first, and only then tell the store it is finished. A crash in between repeats safely. */
  private settle(items: Bought[]): Promise<number> {
    const run = this.queue.then(async () => {
      let n = 0;
      for (const b of items) {
        if (b.pending) continue;
        try {
          if (!await this.genuine(b)) continue;
          const r = this.grant(b);
          if (r === 'granted') { n++; this.told(b.id); }
          if (r === 'granted' || r === 'known') await this.store.finish(b.token, productDef(b.id)!.kind === 'pack');
        } catch { /* stays open at the store and is tried again next time */ }
      }
      return n;
    });
    this.queue = run.catch(() => 0);
    return run;
  }
}
