// Reward ads: the provider interface, a stand-in, and the once-only run logic. Engine-free.
//
// A REAL PROVIDER PLUGS IN HERE LATER: write a class with the same show() around the ad network's
// rewarded-video SDK and pass it to game.watchAd() in HudScene instead of TestAdProvider.
// Until then nothing here uses a network, an SDK, an account or real money.

export type AdResult = 'finished' | 'closed' | 'failed';
export interface AdProvider { show(): Promise<AdResult> }

export const TEST_AD_SEC = 5;

/** Stand-in: the HUD draws a modal labelled "Test ad" and calls `done` when it ends or is closed. */
export class TestAdProvider implements AdProvider {
  private present: (seconds: number, done: (r: AdResult) => void) => void;
  constructor(present: (seconds: number, done: (r: AdResult) => void) => void) { this.present = present; }
  show(): Promise<AdResult> { return new Promise(resolve => this.present(TEST_AD_SEC, resolve)); }
}

export type AdOutcome<T> = { result: 'granted'; offer: T } | { result: 'busy' | 'unavailable' | 'closed' | 'failed' };

/** Runs one ad at a time. `grant` is called only after 'finished', once, and has the last word. */
export class AdRunner {
  private running = false;
  get busy(): boolean { return this.running; }

  async run<T>(provider: AdProvider, begin: () => T | null, grant: (offer: T) => boolean): Promise<AdOutcome<T>> {
    if (this.running) return { result: 'busy' };   // set before any await, so a double tap stops here
    const offer = begin();
    if (!offer) return { result: 'unavailable' };
    this.running = true;
    try {
      let r: AdResult;
      try { r = await provider.show(); } catch { r = 'failed'; }
      if (r !== 'finished') return { result: r };
      return grant(offer) ? { result: 'granted', offer } : { result: 'unavailable' };
    } finally { this.running = false; }
  }
}

/** Countdown as minutes:seconds, e.g. "24:59". */
export function countdown(sec: number): string {
  const n = Math.max(0, Math.ceil(sec));
  return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
}
