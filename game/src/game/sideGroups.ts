// The two folded side buttons (owner, 2026-12-21): Machines holds all machines, Eggs holds the hatchery and the Egg Merchant.
// Closed, a group shows its members in turn, so every wait can be read without opening it. Engine-free, so it can be tested.
export type Says = { text: string; ready?: boolean } | null;
export type Face<K extends string> = { of: K | null; says: NonNullable<Says> };
/** An egg on sale shows up on the closed Eggs button from this rarity on (Legendary). */
export const EGG_CALL = 4;
/** What the closed button shows in turn: its own name first, then every member that has something to tell. */
export function faces<K extends string>(name: string, members: readonly { kind: K; says: Says; quiet?: boolean }[]): Face<K>[] {
  return [{ of: null, says: { text: name } }, ...members.flatMap(m => m.says && !m.quiet ? [{ of: m.kind, says: m.says }] : [])];
}
/** Something inside waits for the player: the closed button glows and shakes. */
export const calling = <K extends string>(list: readonly Face<K>[]): K[] => list.flatMap(f => f.of && f.says.ready ? [f.of] : []);
export type Box = { x: number; y: number; z: number };
/** Middle and size of the opened bar, on the screen. `at` is the group's button (middle, width and height as seen), `w` and `h` the bar at full size, `free` the usable screen. */
export function barPlace(at: { x: number; y: number; w: number; h: number }, w: number, h: number, free: { x0: number; y0: number; x1: number; y1: number }, row: boolean, gap = 10): Box {
  const clamp = (v: number, a: number, b: number) => a > b ? (a + b) / 2 : Math.min(b, Math.max(a, v)), midX = (free.x0 + free.x1) / 2, midY = (free.y0 + free.y1) / 2;
  if (row) { const z = Math.min(1, (free.x1 - free.x0) / w), down = at.y < midY ? 1 : -1; return { x: clamp(at.x, free.x0 + w * z / 2, free.x1 - w * z / 2), y: at.y + down * (at.h / 2 + gap + h * z / 2), z }; }
  const right = at.x < midX, room = right ? free.x1 - (at.x + at.w / 2 + gap) : at.x - at.w / 2 - gap - free.x0, z = Math.min(1, room / w);
  return { x: at.x + (right ? 1 : -1) * (at.w / 2 + gap + w * z / 2), y: clamp(at.y, free.y0 + h * z / 2, free.y1 - h * z / 2), z };
}
