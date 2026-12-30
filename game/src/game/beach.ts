// Where a Mochi can walk on the Beach. No engine here, so the tests can walk it too.
import { BEACH, shoreY } from '../data/isle.ts';
import { BEACH_AREA, sidesOf } from '../data/lands.ts';
import { footprint, NavGrid } from '../world/nav.ts';

export function beachNav(pier: boolean): NavGrid {
  const { w, h } = BEACH, nav = new NavGrid(w, h), c = nav.cell;
  nav.blockOutside(50, 0, w - 50, h - 70);
  for (let x = 0; x < w; x += c) {
    const X = x + c / 2, on = pier && Math.abs(X - BEACH.pier.x + 22) < 62;   // the pier's picture leans a little to the left
    nav.blockRect(X, 0, X, on ? BEACH.end.y - 50 : shoreY(X) + 34);
  }
  // the two front posts
  for (const d of [-150, 122]) nav.mark(footprint(BEACH.pier.x + d, BEACH.pier.y, 14));
  nav.mark(footprint(BEACH.hut.x, BEACH.hut.y, 130)); nav.mark(footprint(BEACH.coco.x, BEACH.coco.y, 26)); nav.mark(footprint(BEACH.coco.x, BEACH.coco.y + 62, 72));   // and his name on the sand
  for (const p of BEACH.palms) nav.mark(footprint(p.x, p.y, 26));
  nav.mark(footprint(BEACH.sign.x, BEACH.sign.y, 26));
  for (const x of sidesOf(BEACH_AREA)) { const p = x.person.at; nav.mark(footprint(p.x, p.y, 26)); nav.mark(footprint(p.x, p.y + 62, 60)); }   // the three others, and their names
  return nav;
}
