// ReaderGecko's reading (owner, 2026-12-22): his eyes move the way a reader's do, he blinks at the end of a line, and every 20 to 45 seconds
// he turns a page with both hands. Engine-free: a row of pictures and how long each one shows. world/readerGecko.ts plays it.
// The pictures are the cells of pets/special/readergecko/read_8x5_128px.png, laid out by tools/gecko/install.py.
import { shopDecor } from '../data/decorShop.ts';

export const READ = {
  /** Cells 0-16: sitting down (0 stands, 16 sits). Standing up is the same backwards. */ sitDown: 17, sitMs: 70,
  /** Cells 17-26: the eyes, 17 + 2 * place in the line (0 its start, 4 its end) + half of the page (0 upper, 1 lower). */ look: 17, places: 5,
  /** Cells 27-29: a blink. */ blink: [27, 28, 29], blinkMs: 70, blinkAfter: [8000, 14000],
  /** Cells 30-38: the page turn. In the first five the hand that held the book at the bottom right is the one that turns the page (owner, 2026-12-23). */ turn: 30, turnCells: 9, turnFirstMs: 110, turnMs: 130,
  /** Cell 39: sitting with the book, eyes still. */ sit: 39,
  /** How long the eyes rest on one place. */ fixation: [200, 300],
  /** Now and then they go one place back for a moment, as a reader's do. */ back: 0.12, backMs: [200, 260],
  /** From a line's end to the start of the next: over place 1 on the way. */ sweepMs: 130,
  /** One page. */ page: [20000, 45000],
} as const;
export type Shot = { cell: number; ms: number };
export const lookCell = (place: number, half: number): number => READ.look + place * 2 + half;
export const SIT_DOWN: readonly Shot[] = Array.from({ length: READ.sitDown }, (_, cell) => ({ cell, ms: READ.sitMs }));
export const STAND_UP: readonly Shot[] = [...SIT_DOWN].reverse();
export const TURN_PAGE: readonly Shot[] = Array.from({ length: READ.turnCells }, (_, k) => ({ cell: READ.turn + k, ms: k ? READ.turnMs : READ.turnFirstMs }));

/** Reading without end: line after line down the page, then the page is turned. `rand` gives 0..1. `firstPage`: how long the first page lasts, in ms (the hatch reveal turns one early). */
export function* reading(rand: () => number, firstPage?: number): Generator<Shot, never, void> {
  const between = (r: readonly [number, number]) => Math.round(r[0] + rand() * (r[1] - r[0]));
  let since = 0, blinkAt = between(READ.blinkAfter);
  for (;;) {
    const page = firstPage ?? between(READ.page); firstPage = undefined;
    for (let t = 0; t < page;) {
      const half = t < page / 2 ? 0 : 1;
      for (let place = 0; place < READ.places; place++) {
        const ms = between(READ.fixation); yield { cell: lookCell(place, half), ms }; t += ms; since += ms;
        if (place > 0 && place < READ.places - 1 && rand() < READ.back) { const b = between(READ.backMs); yield { cell: lookCell(place - 1, half), ms: b }; t += b; since += b; }
      }
      if (since >= blinkAt) { for (const cell of READ.blink) yield { cell, ms: READ.blinkMs }; t += READ.blink.length * READ.blinkMs; since = 0; blinkAt = between(READ.blinkAfter); }
      yield { cell: lookCell(1, half), ms: READ.sweepMs }; t += READ.sweepMs; since += READ.sweepMs;
    }
    yield* TURN_PAGE;
  }
}

/** He sits down to read beside decorations with water, and beside wind chimes (owner, 2026-12-22). They are told by their names, which are never translated, and by the chime's sound. */
const CALM = /Fountain|Pond|Waterfall|Wishing Well|Water|Rain Barrel|Birdbath|Pool|Wind Chime/;
export const readsBeside = (id: string): boolean => { const d = shopDecor(id); return !!d && (CALM.test(d.name) || !!d.sound?.startsWith('chime')); };
