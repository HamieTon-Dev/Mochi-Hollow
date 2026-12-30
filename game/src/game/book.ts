// The Mochipedia as a book: which pages it has, in which order, and how a sheet of paper bends while it turns.
// Engine-free, so it can be tested.
import { BIOMES } from '../data/biomes.ts';
import { RARITIES } from '../data/rarity.ts';
import { chapterOf, LAND_BOOK, landPedia, pediaFor, winterPedia, type PediaEntry } from './goals.ts';
import type { GameState } from './economy.ts';
import { FRACTAL, FRACTAL_RARITIES } from '../data/fractal.ts';
import { fractalKinds, fractalOpen } from './fractal.ts';

/** Mochi on one page: 5 across, 4 down. */
export const PER_PAGE = 20;
export type Page = { kind: 'contents'; biome: string } | { kind: 'list'; biome: string; tier: number; part: number; parts: number; winter: boolean; from: number; to: number } | { kind: 'end'; biome: string };

/** Every page of the book. A biome is a chapter: its contents, then each rarity, then the Winter Mochi. `spread`: two pages lie open, so every chapter starts on a left page. */
export function bookPages(s: GameState, spread: boolean): Page[] {
  const out: Page[] = [];
  for (const b of BIOMES) {
    const all = pediaFor(s, b.id), start = out.length; out.push({ kind: 'contents', biome: b.id });
    const add = (n: number, tier: number, winter: boolean, base: number) => { const parts = Math.max(1, Math.ceil(n / PER_PAGE)); for (let part = 0; part < parts; part++) out.push({ kind: 'list', biome: b.id, tier, part, parts, winter, from: base + part * PER_PAGE, to: base + Math.min(n, (part + 1) * PER_PAGE) }); };
    RARITIES.forEach((_, t) => { const n = all.filter(e => e.tier === t).length; if (n) add(n, t, false, all.findIndex(e => e.tier === t)); });
    const w = winterPedia(s, b.id).length; if (w) add(w, 0, true, 0);
    if (spread && (out.length - start) % 2) out.push({ kind: 'end', biome: b.id });
  }
  // the last chapter: the Mochi of the adventure lands, land after land
  const all = landPedia(s).length, parts = Math.ceil(all / PER_PAGE), start = out.length; out.push({ kind: 'contents', biome: LAND_BOOK });
  for (let part = 0; part < parts; part++) out.push({ kind: 'list', biome: LAND_BOOK, tier: 0, part, parts, winter: false, from: part * PER_PAGE, to: Math.min(all, (part + 1) * PER_PAGE) });
  if (spread && (out.length - start) % 2) out.push({ kind: 'end', biome: LAND_BOOK });
  // the hidden town: no page tells of it before it is open (owner, 2026-12-26)
  if (fractalOpen(s)) {
    const first = out.length; let from = 0; out.push({ kind: 'contents', biome: FRACTAL.id });
    FRACTAL_RARITIES.forEach((_, tier) => { const n = fractalKinds(tier).length, of = Math.ceil(n / PER_PAGE); for (let part = 0; part < of; part++) out.push({ kind: 'list', biome: FRACTAL.id, tier, part, parts: of, winter: false, from: from + part * PER_PAGE, to: from + Math.min(n, (part + 1) * PER_PAGE) }); from += n; });
    const cold = winterPedia(s, FRACTAL.id).length, parts = Math.ceil(cold / PER_PAGE); for (let part = 0; part < parts; part++) out.push({ kind: 'list', biome: FRACTAL.id, tier: 0, part, parts, winter: true, from: part * PER_PAGE, to: Math.min(cold, (part + 1) * PER_PAGE) });
    if (spread && (out.length - first) % 2) out.push({ kind: 'end', biome: FRACTAL.id });
  }
  return out;
}
/** The page a Mochi is printed on. */
export function pageOf(pages: readonly Page[], biome: string, winter: boolean, index: number): number {
  return Math.max(0, pages.findIndex(p => p.kind === 'list' && p.biome === biome && p.winter === winter && index >= p.from && index < p.to));
}
/** What stands on a list page. */
export const entriesOf = (s: GameState, p: Page): PediaEntry[] => p.kind === 'list' ? (p.winter ? winterPedia(s, p.biome) : chapterOf(s, p.biome)).slice(p.from, p.to) : [];

/** One narrow strip of a turning sheet, seen from above. x0 to x1 from the spine (right is positive), tall: how much nearer it is, light: 0 to 1, back: the other side shows. */
export type Strip = { x0: number; x1: number; tall: number; light: number; back: boolean };
/** How far the free edge runs ahead of the spine. */
const LEAD = 0.55;
/** A sheet `w` wide in `n` strips at t (0 lies right, 1 lies left). The free edge lifts first and the rest follows, like paper pulled over by hand. */
export function bend(t: number, w: number, n: number): Strip[] {
  const out: Strip[] = [], ds = w / n; let x = 0, z = 0;
  for (let i = 0; i < n; i++) {
    const s = (i + 0.5) / n, u = Math.min(1, Math.max(0, t * (1 + LEAD) - LEAD * (1 - s))), a = Math.PI * (u * u * (3 - 2 * u)), x1 = x + Math.cos(a) * ds, z1 = z + Math.sin(a) * ds;
    out.push({ x0: x, x1, tall: 1 + (z + z1) / 2 / w * 0.13, light: 1 - 0.3 * Math.sin(a) ** 1.5, back: x1 < x }); x = x1; z = z1;
  }
  return out;
}
