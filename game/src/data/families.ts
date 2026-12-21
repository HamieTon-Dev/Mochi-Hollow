// Angel, Fairy and Elemental Mochi (owner, 2026-12-21): about 20 of each family in every rarity of every biome.
// Four are drawn, sixteen are special versions that the phone paints itself from a drawn one (core/mochiPaint.ts), so the app stays small.
// The list is made by tools/make_families.py. ORDER IS SAVE DATA (it gives the egg numbers): never sort or remove, append only.
import raw from './species_families.json' with { type: 'json' };
import type { Species } from './species.ts';

export type Family = 'angel' | 'fairy' | 'elemental';
export const FAMILIES: readonly Family[] = ['angel', 'fairy', 'elemental'];
/** Their own eggs (owner, 2026-12-21): these Mochi hatch only from the egg of their family. An egg shown or won anywhere is one number: 0-11 a rarity, from FAMILY_EGG on a family. */
export const FAMILY_EGG = 12, EGG_KINDS = FAMILY_EGG + FAMILIES.length;
export const familyOfEgg = (egg: number): Family | null => FAMILIES[egg - FAMILY_EGG] ?? null;
export const eggOfFamily = (f: Family): number => FAMILY_EGG + FAMILIES.indexOf(f);
export const FAMILY_NAMES: Record<Family, { name: string; color: string }> = { angel: { name: 'Angel', color: '#f0c85a' }, fairy: { name: 'Fairy', color: '#7cc8a0' }, elemental: { name: 'Elemental', color: '#a07be8' } };
/** PROVISIONAL (the owner asked for "sometimes"). Chance that an egg won at a machine is a family egg. */
export const FAMILY_EGG_WIN = 0.08;
/** drawn: name, tier, feet, height, scale, blink frame, looks left. special, per tier: [look, drawn one] pairs. */
type Part = { drawn: [string, number, number, number, number, number, number][]; special: [number, number][][] };
const data = raw as unknown as { looks: [string, string, string, string][][]; biomes: Record<string, Partial<Record<Family, Part>>> };
/** First concept number of a family inside a rarity; the older Mochi use the numbers below 100. */
const FROM = 100, PER = 30;

/** Owner, 2026-12-21: these three are brown and never come in yellow, not as a special version either. */
const BROWN = new Set(['seraphpup', 'sunnypix', 'sunnypup']);
const yellowish = (hex: string) => { const [r, g, b] = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16)); return r > 200 && g > 160 && b < 150; };

export function familiesOf(biome: string): Species[] {
  return FAMILIES.flatMap((family, f) => {
    const part = data.biomes[biome]?.[family]; if (!part) return [];
    const next = Array.from({ length: 12 }, () => FROM + f * PER), concept = (t: number) => `T${String(t).padStart(2, '0')}-${next[t]++}`;
    const drawn: Species[] = part.drawn.map(([name, tier, feet, height, scale, blink, left]) => ({ id: name.toLowerCase(), name, concept: concept(tier), tier, family, front: { feet, height, scale, blink, frames: [0, 1, 2, 3, 4, 5, 6, 7], left: !!left } }));
    const special = part.special.flatMap((list, tier) => list.map(([look, base]): Species => {
      const b = drawn[base], [word, ...plain] = data.looks[tier][look], cols = BROWN.has(b.id) && yellowish(plain[0]) ? ['c8925c', 'f4e0c4', 'c8925c'] : plain;
      return { id: `${word.toLowerCase()}_${b.id}`, name: `${word} ${b.name}`, concept: concept(tier), tier, family, base: b.id, paint: { look: cols, seed: 500000 + f * 10000 + tier * 500 + look * 20 + base % 20, blink: b.front!.blink }, front: { ...b.front!, blink: 12, frames: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], cells: 16 } };
    }));
    return [...drawn, ...special];
  });
}
