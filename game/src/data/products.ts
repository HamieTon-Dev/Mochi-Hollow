// What the shop sells for real money. PROVISIONAL: amounts and contents wait for the owner's approval.
// The price a player sees always comes from the app store. `guide` is only the price to enter in Play Console.
// Ids are permanent once created in a store: never rename one, never reuse one.
import { tr } from '../core/i18n.ts';
import { EGG_PACK } from './packs.ts';
import { rarityIndex } from './rarity.ts';
/** The privacy policy, opened from Settings in the phone's own browser. */
export const PRIVACY_URL = 'https://hamieton-dev.github.io/Mochi-Hollow-Privacy-Policy/';
export type Product = { id: string; kind: 'pack' | 'once'; name: string; note: string; crystals: number; decor: string[]; guide: string; /** Not offered. */ hidden?: boolean;
  /** Eggs in the pack: this many, each this rarity or better, for the town the player is in. */ eggs?: { n: number; atLeast: number } };
/** Crystals, price in US dollars: the owner's six packs (2026-12-19). Bigger packs give more Crystals for the money. */
const TIERS: [number, number, string][] = [[150, 0.99, tr('A little sparkle')], [500, 2.99, tr('A handful')], [1000, 4.99, tr('A pouch')], [2500, 9.99, tr('Good value')], [6000, 19.99, tr('Great value')], [18000, 49.99, tr('Best value')]];
export const PRODUCTS: Product[] = [
  { id: 'starter_pack', kind: 'once', name: 'Starter Pack', note: tr('One time only'), crystals: 300, decor: ['blossom_basket'], guide: '$2.99' },
  ...TIERS.map(([n, usd, note]): Product => ({ id: `crystals_${n}`, kind: 'pack', name: tr`${n.toLocaleString('en-US')} Crystals`, note, crystals: n, decor: [], guide: `$${usd}` })),
  // Half-price twins for the Winter Mochi Fest: taken out by the owner on 2026-12-22 (Crystals are never discounted). Not sold; one bought by a tester before that still arrives.
  ...TIERS.map(([n]): Product => ({ id: `winter_crystals_${n}`, kind: 'pack', name: tr`${n.toLocaleString('en-US')} Crystals`, note: '', crystals: n, decor: [], guide: '', hidden: true })),
  // 800 Crystals and Abyssal-or-better eggs: the owner, 2026-12-22. PROVISIONAL: the number of eggs (as many as an egg pack of the Crystal Shop holds).
  { id: 'supporter_pack', kind: 'once', name: 'Supporter Pack', note: tr('A big thank you'), crystals: 800, eggs: { n: EGG_PACK.eggs, atLeast: rarityIndex('ABYSSAL') }, decor: ['golden_dome', 'crystal_dome'], guide: '$4.99' },
  { id: 'remove_ads', kind: 'once', name: tr('No ads'), note: tr('Waits until the game has real ads'), crystals: 0, decor: [], guide: '$3.99', hidden: true },
  // the packs planned before the owner chose the six above: not sold, but one bought by a tester still arrives
  ...[100, 550, 1200, 2600].flatMap(n => ['', 'winter_'].map((w): Product => ({ id: `${w}crystals_${n}`, kind: 'pack', name: tr`${n} Crystals`, note: '', crystals: n, decor: [], guide: '', hidden: true }))),
];
export const productDef = (id: string): Product | undefined => PRODUCTS.find(p => p.id === id);
