import Phaser from 'phaser';
import type { ExpansionMap, NestSlot } from './mochiAssets';
import { drawHabitat } from './mochiAssets';
import type { Hatchery } from './hatcheryModel';
import { slotProgress } from './hatcheryModel';

export function renderHatchery(
  scene: Phaser.Scene, map: ExpansionMap, state: Hatchery,
  nowMs: number, onSlotTap: (id: string) => void
): Phaser.GameObjects.GameObject[] {
  // Example only: drawHabitat is intended to be called once per scene.
  // Destroy returned slot objects before redrawing slots; redraw slot state on events/timers.
  if (!map.slots) throw new Error('Select a Nest Nook layout');
  const nodes: Phaser.GameObjects.GameObject[] = [];
  for (const slot of map.slots) {
    const info = slotProgress(state, slot.id, nowMs);
    const nest = scene.add.image(slot.x, slot.y, slot.nestKey).setOrigin(.5,232/256)
      .setScale(slot.scale).setDepth(slot.y).setAlpha(info.status === 'locked' ? .50 : 1);
    nodes.push(nest);
    const job = state.slots[slot.id];
    if (job) {
      const egg = scene.add.image(slot.x + slot.eggCenterOffset[0], slot.y + slot.eggCenterOffset[1],
        job.egg.shellKey).setScale(.61).setDepth(slot.y+1);
      nodes.push(egg);
    }
    const badge = scene.add.image(slot.x + 40, slot.y - 70, 'mh_nest_'+info.status)
      .setScale(.60).setDepth(slot.y+2);
    nodes.push(badge);
    if (info.status === 'incubating') {
      const barBg = scene.add.rectangle(slot.x, slot.y + 12, 82, 9, 0x574553, .8).setDepth(slot.y+3);
      const bar = scene.add.rectangle(slot.x-39, slot.y+12, 78*info.progress, 5, 0xf2c865)
        .setOrigin(0,.5).setDepth(slot.y+4);
      nodes.push(barBg,bar);
    }
    // 108x120 logical tap target; distinct from visual nest and egg anchors.
    const hit = scene.add.zone(slot.x,slot.y-42,108,120).setDepth(slot.y+5).setInteractive();
    hit.on('pointerup',() => onSlotTap(slot.id));
    nodes.push(hit);
  }
  return nodes;
}
export { drawHabitat };
