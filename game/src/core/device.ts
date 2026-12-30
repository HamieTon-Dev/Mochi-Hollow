// Screen edges covered by the phone (status bar, camera cut-out, gesture bar), in CSS pixels.
// Android reports them as CSS variables (Capacitor) or env(); desktop browsers report 0.
export type Insets = { top: number; bottom: number; left: number; right: number };
let probe: HTMLElement | undefined;
export function safeInsets(): Insets {
  if (!probe) {
    probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;' + ['top', 'bottom', 'left', 'right']
      .map(s => `padding-${s}:var(--safe-area-inset-${s}, env(safe-area-inset-${s}, 0px))`).join(';');
    document.body.appendChild(probe);
  }
  const c = getComputedStyle(probe), n = (v: string) => parseFloat(v) || 0;
  return { top: n(c.paddingTop), bottom: n(c.paddingBottom), left: n(c.paddingLeft), right: n(c.paddingRight) };
}
