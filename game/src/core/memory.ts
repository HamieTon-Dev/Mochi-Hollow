// How much memory the device has, in GB. Android tells the page itself (rounded to 2, 4, 8; a 3 GB phone says 2). An iPhone or iPad does not:
// there the app passes it on (ios/App/App/GameViewController.swift). undefined: nobody tells, such as Safari on a website.
export function deviceMemory(): number | undefined {
  const told = typeof window === 'undefined' ? undefined : (window as Window & { __mochiMemory?: number }).__mochiMemory, own = typeof navigator === 'undefined' ? undefined : (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  return [told, own].find(n => typeof n === 'number' && Number.isFinite(n) && n > 0);
}
