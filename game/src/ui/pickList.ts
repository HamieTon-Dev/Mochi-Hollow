// A list to choose from, drawn ON TOP of the window it belongs to: nothing under it closes or opens again
// (owner, 2026-12-23: "the constant opening and closing of windows is annoying to some players"). Settings uses it for the Selection sounds and the languages.
import Phaser from 'phaser';
import { tr } from '../core/i18n.ts';
import { view } from '../core/settings.ts';
import { C, CSS, FONT, makeButton, panel as jellyPanel, type Button } from './theme.ts';
import { fitText, markFrame } from './fit.ts';

type Open = { close(): void };
let open: Open | null = null;
/** Closes the list that is open: true when there was one (the Back button of a phone). */
export const closePick = (): boolean => { if (!open) return false; open.close(); return true; };
export const pickOpen = (): boolean => !!open;

export type PickList = {
  title: string; items: readonly string[]; /** How many side by side. */ cols: number; /** The one that is chosen now. */ chosen: number;
  /** A choice was tapped. Return true to close the list, false to leave it open with the new choice marked (a sound to try out). */
  pick(i: number): boolean; /** A line of small writing under the choices. */ note?: string; /** The list was closed without a choice. */ closed?(): void; /** The sound of a tap; left out for choices that make a sound themselves. */ tap?(): void;
};

export function pickList(scene: Phaser.Scene, o: PickList): void {
  open?.close();
  const n = o.items.length, rows = Math.ceil(n / o.cols), gap = 8, w = 664, bw = Math.floor((w - 48 - (o.cols - 1) * gap) / o.cols), bh = 64, head = 98, foot = 108;
  const note = o.note ? fitText(scene.add.text(0, 0, o.note, { fontFamily: FONT.body, fontSize: `${21 * view.text}px`, color: CSS.shadow, fontStyle: 'bold', align: 'center' }).setOrigin(0.5).setWordWrapWidth(w - 80), { w: w - 80, h: 64, wrap: true }) : null;
  const noteH = note ? Math.min(64, note.height) + 14 : 0, h = head + rows * (bh + gap) + noteH + foot;
  const root = scene.add.container(0, 0).setDepth(400), dim = scene.add.rectangle(0, 0, 10, 10, C.plumDeep, 0.6).setOrigin(0).setInteractive();
  const panel = scene.add.container(0, 0), g = scene.add.graphics();
  jellyPanel(g, -w / 2, -h / 2, w, h, 40, { body: 1 }); markFrame(g, -w / 2, -h / 2, w, h, 8);
  const title = fitText(scene.add.text(0, -h / 2 + 54, o.title, { fontFamily: FONT.display, fontSize: `${40 * view.text}px`, color: CSS.hollow, fontStyle: 'bold', align: 'center' }).setOrigin(0.5), { w: w - 80, h: 62 });
  panel.add([g, title]); root.add([dim, panel]);
  if (note) panel.add(note.setY(-h / 2 + head + rows * (bh + gap) + noteH / 2 - 2));
  let chosen = o.chosen, made: Button[] = [];
  const place = () => { const W = scene.scale.width, H = scene.scale.height; dim.setSize(W, H); dim.input?.hitArea.setTo(0, 0, W, H); panel.setPosition(W / 2, H / 2).setScale(Math.min(view.ui, (W - 24) / w, (H - 24) / h)); };
  const close = (told = true) => { if (open !== me) return; open = null; scene.scale.off('resize', place); scene.events.off(Phaser.Scenes.Events.SHUTDOWN, quiet); root.destroy(); if (told) o.closed?.(); };
  const quiet = () => close(false), me: Open = { close: () => close() };
  const build = () => {
    for (const b of made) { scene.tweens.killTweensOf(b); b.destroy(); }
    made = o.items.map((label, i) => {
      const row = Math.floor(i / o.cols), inRow = Math.min(o.cols, n - row * o.cols), x = (i % o.cols - (inRow - 1) / 2) * (bw + gap), y = -h / 2 + head + row * (bh + gap) + bh / 2;   // a last row that is not full lies in the middle
      return makeButton(scene, x, y, bw, bh, label, () => { o.tap?.(); if (o.pick(i)) close(false); else { chosen = i; scene.time.delayedCall(0, () => { if (open === me) build(); }); } }, i === chosen, 25);
    });
    panel.add(made);
  };
  build();
  panel.add(makeButton(scene, 0, h / 2 - 62, 250, 74, tr('Close'), () => { o.tap?.(); close(); }, false, 30));
  place(); scene.scale.on('resize', place); scene.events.once(Phaser.Scenes.Events.SHUTDOWN, quiet);
  open = me;
}
