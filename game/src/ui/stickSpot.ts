// Where the joystick lies, without the engine. The place is kept as two parts of the free room, so it fits every screen.
export type Spot = { x: number; y: number };
export type Inset = { top: number; bottom: number; left: number; right: number };
export const STICK_R = 96, USUAL_STICK: Spot = { x: 1, y: 1 };
/** Room for the task card and the Pause button above it. */
export const CARD_H = 330;
export function stickAt(w: number, h: number, e: Inset, s: Spot, ui: number): Spot & { k: number } {
  const k = Math.min(ui, (h - e.top - e.bottom) / 620, 1.25), pad = STICK_R * k + 26, top = e.top + CARD_H * Math.min(1, h / 1000) + pad, a = e.left + pad, b = w - e.right - pad, d = h - e.bottom - pad;
  return { x: a + (b - a) * s.x, y: Math.min(top, d) + (d - Math.min(top, d)) * s.y, k };
}
