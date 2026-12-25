// The roads of a map, and the visitor who walks in on one of them, waits, and walks away again.
import Phaser from 'phaser';
import { petFitScale, PixelMochi } from '../core/pixelMochi.ts';
import { ADV, VISITORS } from '../data/adventures.ts';
import type { AdvVisit } from '../game/economy.ts';
import type { BiomeDef } from '../data/biomes.ts';
import type { Placed, WorldSize } from './mapgen.ts';
import { footprint, type NavGrid, type Pt } from './nav.ts';
import { roadsOf, type Road } from './roads.ts';
import { snowed } from './winter.ts';

const DIR = 'assets/mochi_hollow/world/adventure/';
export const ADV_ART = ['gate', 'kitchen', 'bridge_broken', 'gem', 'bang', 'bang_blue', 'planks', 'bindle'] as const;
export const advKey = (id: typeof ADV_ART[number]) => `px_adv_${id}`;
export function queueAdvArt(scene: Phaser.Scene): void { for (const id of ADV_ART) if (!scene.textures.exists(advKey(id))) scene.load.image(advKey(id), `${DIR}${id}.png`); }
export function crispAdvArt(scene: Phaser.Scene): void { for (const id of ADV_ART) if (scene.textures.exists(advKey(id))) scene.textures.get(advKey(id)).setFilter(Phaser.Textures.FilterMode.NEAREST); }

/** Points on a road at even distances. */
export function evenly(way: Pt[], gap: number): Pt[] {
  const out = [way[0]]; let rest = gap;
  for (let i = 1; i < way.length; i++) { let a = way[i - 1]; const b = way[i]; for (let d = Math.hypot(b.x - a.x, b.y - a.y); d >= rest; d = Math.hypot(b.x - a.x, b.y - a.y)) { a = { x: a.x + (b.x - a.x) * rest / d, y: a.y + (b.y - a.y) * rest / d }; out.push(a); rest = gap; } rest -= Math.hypot(b.x - a.x, b.y - a.y); }
  return out;
}
/** Is this tree or flower in the way of a road or in front of someone walking there? */
export const onRoad = (roads: Pt[], x: number, y: number, wide: number, tall: number): boolean => roads.some(p => Math.abs(p.x - x) < wide * 0.5 + 24 && y > p.y - 46 && y - p.y < tall * 0.82 + 6);

/** Paths, and a gate or a signpost with two lanterns where each road leaves the map. */
export function paintRoads(scene: Phaser.Scene, biome: BiomeDef, size: WorldSize, nav: NavGrid): Placed[] {
  const out: Placed[] = [], rnd = new Phaser.Math.RandomDataGenerator([`${biome.id}:roads`]), seen: Pt[] = [];
  const prop = (key: string, x: number, y: number, scale: number, oy = 232 / 256) => { if (!scene.textures.exists(key)) return; const im = scene.add.image(x, y, snowed(scene, key)).setOrigin(0.5, oy).setScale(scale).setDepth(y); out.push({ obj: im, x, y: y - 90 * scale, r: 200 * scale, detail: false }); };
  for (const r of roadsOf(biome.id, size)) {
    for (const p of evenly(r.way, 52)) {
      if (seen.some(q => Math.hypot(q.x - p.x, q.y - p.y) < 30)) continue; seen.push(p);
      const s = rnd.realInRange(0.56, 0.66), im = scene.add.image(p.x, p.y, `mh_blob_${biome.tiles}_path_${rnd.between(0, 2)}`).setScale(s).setDepth(-8e5).setAlpha(0.95).setAngle(rnd.between(0, 359)); out.push({ obj: im, x: p.x, y: p.y, r: 128 * s, detail: false });
    }
    if (r.side === 'north' || r.side === 'south') { const s = r.side === 'north' ? 1.4 : 1.1; prop(advKey('gate'), r.post.x, r.post.y, s, 233 / 256); for (const d of [-1, 1]) nav.mark(footprint(r.post.x + d * 105 * s, r.post.y, 24)); }
    else { prop('mh_prop_blank_signpost', r.post.x, r.post.y, 0.62); for (const d of [-88, 88]) prop('mh_prop_garden_lantern', r.post.x + d, r.post.y + 8, 0.46); nav.mark(footprint(r.post.x, r.post.y, 30)); }
  }
  return out;
}

const PACE = 105;
/** Nobody needs longer than this for the way in, however far the edge of the map is: of the four minutes of a visit, more than three are left to meet them (owner, 2026-12-21). */
const WAY_IN = 40;
export const paceOn = (way: Pt[]): number => Math.max(PACE, way.reduce((a, p, i) => i ? a + Math.hypot(p.x - way[i - 1].x, p.y - way[i - 1].y) : 0, 0) / WAY_IN);
export class VisitorView extends PixelMochi {
  readonly seed: number;
  private road: Pt[]; private bubble: Phaser.GameObjects.Image; private bag: Phaser.GameObjects.Image; private gone = false;
  constructor(scene: Phaser.Scene, visit: AdvVisit, road: Road, now: number, still: boolean) {
    const way = road.way, id = VISITORS[visit.npc].art;
    super(scene, way[0].x, way[0].y, id, Math.min(0.95, petFitScale(id, 105, 0.95)), !still);
    this.seed = visit.seed; this.road = way; const top = -this.sprite.displayHeight * 0.86;
    this.bag = scene.add.image(-46, 4, advKey('bindle')).setOrigin(0.5, 77 / 96).setScale(1.15); this.bubble = scene.add.image(0, top - 34, advKey('bang')).setScale(1.35); this.addAt(this.bag, 1).add(this.bubble);
    if (!still) scene.tweens.add({ targets: this.bubble, y: top - 46, duration: 620, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    this.setInteractive({ useHandCursor: true, hitArea: new Phaser.Geom.Rectangle(-30, top - 40, 160, 80 - top), hitAreaCallback: Phaser.Geom.Rectangle.Contains });
    // someone who came a while ago is already on the way, or there
    let done = Math.max(0, now - (visit.until - ADV.stay)) * paceOn(way), i = 0; for (; i < way.length - 1; i++) { const d = Math.hypot(way[i + 1].x - way[i].x, way[i + 1].y - way[i].y); if (done < d) break; done -= d; }
    this.setPosition(way[i].x, way[i].y); void this.walkPath(way.slice(i + 1), paceOn(way)).then(ok => { if (ok) this.cheer(); });
  }
  /** Back along the road and out of the map. */
  async leave(): Promise<void> {
    if (this.gone) return; this.gone = true; this.disableInteractive(); this.bubble.setVisible(false); this.stop();
    const i = this.road.reduce((b, p, k) => Math.hypot(p.x - this.x, p.y - this.y) < Math.hypot(this.road[b].x - this.x, this.road[b].y - this.y) ? k : b, 0);
    await this.walkPath(this.road.slice(0, i + 1).reverse(), paceOn(this.road) * 1.2); if (this.active) this.destroy();
  }
  get leaving(): boolean { return this.gone; }
}
