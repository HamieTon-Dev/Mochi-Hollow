import Phaser from 'phaser';
import { loadSettings, saveSettings } from '../core/settings.ts';
import { music } from '../core/music.ts';
import { sfx } from '../core/sfx.ts';
import { fitText, setFitted } from './fit.ts';
import { C, CSS, FONT } from './theme.ts';

/** Label, level and a draggable bar, centred on (x, y). 74 high. `moved` runs while dragging, `done` on release. */
export function makeSlider(scene: Phaser.Scene, x: number, y: number, w: number, label: string, value: number, moved: (v: number) => void, done?: (v: number) => void): Phaser.GameObjects.Container {
  const c = scene.add.container(x, y), g = scene.add.graphics(), X = -w / 2 + 18, W = w - 36, BAR = 17;
  const txt = (tx: number, s: string, ox: number) => scene.add.text(tx, -20, s, { fontFamily: FONT.body, fontSize: '24px', fontStyle: 'bold', color: CSS.plum }).setOrigin(ox, 0.5);
  const name = fitText(txt(-w / 2, label, 0), { w: w - 110, h: 32 }), level = txt(w / 2, '', 1);
  const hit = scene.add.zone(0, BAR, w, 50).setInteractive({ useHandCursor: true });
  let held = false;
  const draw = () => {
    setFitted(level, value ? `${Math.round(value * 100)}%` : 'Off', { w: 90, h: 32 });
    g.clear().fillStyle(C.plumDeep, 0.25).fillRoundedRect(X - 8, BAR - 8, W + 16, 16, 8).fillStyle(C.leaf, 1).fillRoundedRect(X - 8, BAR - 8, 16 + W * value, 16, 8);
    g.fillStyle(C.cream, 1).lineStyle(4, C.plum, 1).fillCircle(X + W * value, BAR, 17).strokeCircle(X + W * value, BAR, 17);
  };
  const set = (p: Phaser.Input.Pointer) => {
    const m = c.getWorldTransformMatrix(), v = Phaser.Math.Clamp(((p.x - m.tx) / (m.scaleX || 1) - X) / W, 0, 1), next = Math.round(v * 20) / 20;   // steps of 5%
    if (next !== value) { value = next; draw(); moved(value); }
  };
  const move = (p: Phaser.Input.Pointer) => { if (held) set(p); }, up = () => { if (held) { held = false; done?.(value); } };
  hit.on('pointerdown', (p: Phaser.Input.Pointer) => { held = true; set(p); });
  scene.input.on('pointermove', move); scene.input.on('pointerup', up); scene.input.on('pointerupoutside', up);
  c.once(Phaser.GameObjects.Events.DESTROY, () => { scene.input.off('pointermove', move); scene.input.off('pointerup', up); scene.input.off('pointerupoutside', up); });
  draw(); c.add([g, name, level, hit]);
  return c;
}

const LEVELS = [['music', 'Music'], ['sound', 'Sounds'], ['gather', 'Gathering and coin sounds']] as const;
/** The three sound sliders, one per 84 units from y down. Each saves at once and plays a sample when let go. */
export function soundSliders(scene: Phaser.Scene, x: number, y: number, w: number): Phaser.GameObjects.Container[] {
  return LEVELS.map(([key, label], i) => makeSlider(scene, x, y + i * 84, w, label, loadSettings()[key],
    v => { const s = loadSettings(); s[key] = v; saveSettings(s); if (key === 'music') music.apply(); },
    () => { if (key === 'sound') sfx(scene, 'mh_sfx_ui_tap', 0.5); else if (key === 'gather') sfx(scene, 'mh_k_coin', 0.16, 'gather'); }));
}
