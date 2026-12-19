// What the shop sells for real money. PROVISIONAL: amounts and contents wait for the owner's approval.
// The price a player sees always comes from the app store. `guide` is only the price to enter in Play Console.
// Ids are permanent once created in a store: never rename one, never reuse one.
export type Product = { id: string; kind: 'pack' | 'once'; name: string; note: string; crystals: number; decor: string[]; guide: string; /** Not offered yet. */ hidden?: boolean };
export const PRODUCTS: Product[] = [
  { id: 'starter_pack', kind: 'once', name: 'Starter Pack', note: 'One time only', crystals: 300, decor: ['blossom_basket'], guide: '$2.99' },
  { id: 'crystals_100', kind: 'pack', name: '100 Crystals', note: 'A little sparkle', crystals: 100, decor: [], guide: '$0.99' },
  { id: 'crystals_550', kind: 'pack', name: '550 Crystals', note: 'Good value', crystals: 550, decor: [], guide: '$4.99' },
  { id: 'crystals_1200', kind: 'pack', name: '1,200 Crystals', note: 'Great value', crystals: 1200, decor: [], guide: '$9.99' },
  { id: 'crystals_2600', kind: 'pack', name: '2,600 Crystals', note: 'Best value', crystals: 2600, decor: [], guide: '$19.99' },
  { id: 'supporter_pack', kind: 'once', name: 'Supporter Pack', note: 'Just for looks, and a big thank you', crystals: 0, decor: ['golden_dome', 'crystal_dome'], guide: '$4.99' },
  { id: 'remove_ads', kind: 'once', name: 'No ads', note: 'Waits until the game has real ads', crystals: 0, decor: [], guide: '$3.99', hidden: true },
];
export const productDef = (id: string): Product | undefined => PRODUCTS.find(p => p.id === id);
