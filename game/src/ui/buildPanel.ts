// The building button's list: every building that can grow here, its price, and a quick way there. Rules: game/builds.ts.
import { tr } from '../core/i18n.ts';
import { game } from '../game/service.ts';
import { buildList, canPay, startBuild } from '../game/builds.ts';
import { duration, withCoin } from './format.ts';
import { fitText, markFrame, setFitted } from './fit.ts';
import { C, card, CSS, makeButton, paperDim } from './theme.ts';
import { deep, mix } from './jelly.ts';
import type { Kit, Rows } from './goalPanels.ts';

const PER = 7;
type Sel = { kind: 'builds'; page?: number };
export const buildsSig = (sel: Sel): string => `${sel.page ?? 0}:${buildList(game.state, game.biome).map(x => `${x.plot}${x.level}${!!x.timer}${canPay(game.state, x)}${x.cost}${x.sec}`).join()}`;

export function drawBuilds(k: Kit, rows: Rows, live: (() => void)[], sel: Sel, go: (plot: string | null) => void): string {
  const s = game.state, biome = game.biome, all = buildList(s, biome), pages = Math.max(1, Math.ceil(all.length / PER)), page = sel.page = Math.min(sel.page ?? 0, pages - 1);
  const ready = all.filter(x => canPay(s, x)).length, busy = all.filter(x => x.timer).length;
  k.line(rows, !all.length ? tr('Everything here is as good as it gets!') : `${ready ? tr`${ready} can be upgraded now` : tr('Save up a little more')}${busy ? tr` · ${busy} in progress` : ''}`, 22, ready ? CSS.mochi : CSS.shadow);
  const left = -k.width / 2 + 28, w = k.width - 56;
  for (const x of all.slice(page * PER, page * PER + PER)) rows.push({ h: 92, draw: y => {
    const can = canPay(s, x), g = k.scene.add.graphics(), text = w - 92 - 296;
    // the rim says how it stands: gold = being built, green = can be paid now, a soft rim = not yet
    card(g, left, y, w, 84, 18, undefined, { edge: x.timer ? C.honey : can ? 0x7fae74 : mix(deep(paperDim()), paperDim(), 0.5) });
    markFrame(g, left, y, w, 84, 2); k.put(g);
    if (k.scene.textures.exists(x.art)) { const pic = k.scene.add.image(left + 48, y + 42, x.art, 0); pic.setScale(66 / Math.max(pic.width, pic.height)); k.put(pic); }
    k.put(fitText(k.txt(left + 92, y + 26, x.name, 22).setOrigin(0, 0.5), { w: text, h: 30 }));
    const box = { w: text, h: 26 }, says = () => x.timer ? `${x.level ? tr`To level ${x.level + 1}` : tr('Building')} · ${duration(Math.max(0, x.timer.endsAt - game.state.clock.simNow))}`
      : `${x.level ? tr`Level ${x.level}` : tr('New building')} · ${x.sec ? duration(x.sec) : tr('at once')}`;
    const sub = fitText(k.txt(left + 92, y + 58, says(), 17, x.timer ? CSS.mochi : CSS.shadow).setOrigin(0, 0.5), box); k.put(sub);
    if (x.timer) live.push(() => setFitted(sub, says(), box));
    const pay = makeButton(k.scene, left + w - 196, y + 40, 172, 60, x.timer ? tr('In progress') : withCoin(x.cost), () => { k.tap(); if (k.act(startBuild(s, biome, x.plot), tr`${x.name}: work has started`)) k.redraw(); }, true, 22);
    pay.setEnabled(can, !x.timer); k.put(pay);
    k.put(makeButton(k.scene, left + w - 56, y + 40, 92, 60, tr('Go to'), () => { k.tap(); go(x.plot); }, false, 20));
  } });
  if (pages > 1) k.buttons(rows, [{ label: tr('‹ Prev'), fn: () => { sel.page = page - 1; k.redraw(); }, enabled: page > 0, primary: false }, { label: tr`Page ${page + 1}/${pages}`, fn: () => {}, enabled: false, primary: false },
    { label: tr('Next ›'), fn: () => { sel.page = page + 1; k.redraw(); }, enabled: page < pages - 1, primary: false }]);
  return tr('Build and upgrade');
}
