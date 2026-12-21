// Angel, Fairy and Elemental Mochi (owner, 2026-12-21): about 20 of each family in every rarity of every biome.
// Four are drawn, sixteen are special versions that the phone paints itself from a drawn one (core/mochiPaint.ts), so the app stays small.
// The list is made by tools/make_families.py. ORDER IS SAVE DATA (it gives the egg numbers): never sort or remove, append only.
import raw from './species_families.json' with { type: 'json' };
import type { Species } from './species.ts';

export type Family = 'angel' | 'fairy' | 'elemental';
export const FAMILIES: readonly Family[] = ['angel', 'fairy', 'elemental'];
/** drawn: name, tier, feet, height, scale, blink frame, looks left. special, per tier: [look, drawn one] pairs. */
type Part = { drawn: [string, number, number, number, number, number, number][]; special: [number, number][][] };
const data = raw as unknown as { looks: [string, string, string, string][][]; biomes: Record<string, Partial<Record<Family, Part>>> };
/** First concept number of a family inside a rarity; the older Mochi use the numbers below 100. */
const FROM = 100, PER = 30;

export function familiesOf(biome: string): Species[] {
  return FAMILIES.flatMap((family, f) => {
    const part = data.biomes[biome]?.[family]; if (!part) return [];
    const next = Array.from({ length: 12 }, () => FROM + f * PER), concept = (t: number) => `T${String(t).padStart(2, '0')}-${next[t]++}`;
    const drawn: Species[] = part.drawn.map(([name, tier, feet, height, scale, blink, left]) => ({ id: name.toLowerCase(), name, concept: concept(tier), tier, family, front: { feet, height, scale, blink, frames: [0, 1, 2, 3, 4, 5, 6, 7], left: !!left } }));
    const special = part.special.flatMap((list, tier) => list.map(([look, base]): Species => {
      const b = drawn[base], [word, ...cols] = data.looks[tier][look];
      return { id: `${word.toLowerCase()}_${b.id}`, name: `${word} ${b.name}`, concept: concept(tier), tier, family, base: b.id, paint: { look: cols, seed: 500000 + f * 10000 + tier * 500 + look * 20 + base % 20, blink: b.front!.blink }, front: { ...b.front!, blink: 12, frames: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], cells: 16 } };
    }));
    return [...drawn, ...special];
  });
}
