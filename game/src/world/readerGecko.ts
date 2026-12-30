// ReaderGecko with his book (owner, 2026-12-22): this plays game/reading.ts on one sprite, in a town and in the hatch reveal.
// Seen only: nothing of the game waits for it.
import Phaser from 'phaser';
import { moreKey } from '../core/pixelMochi.ts';
import { READ, SIT_DOWN, STAND_UP, reading, type Shot } from '../game/reading.ts';
import { READER_GECKO } from '../data/roster.ts';

export const READ_KEY = moreKey(READER_GECKO.art, 'read');

export class Reader {
  /** He sits (or is on his way down or up). */
  down = false;
  private timer?: Phaser.Time.TimerEvent;
  private run = 0;
  private end?: (ok: boolean) => void;
  readonly scene: Phaser.Scene;
  readonly sprite: Phaser.GameObjects.Sprite;
  private rand: () => number;
  /** Less movement was asked for: he sits and stands at once, and turns a page in one move. His eyes still read. */
  private quiet: boolean;
  constructor(scene: Phaser.Scene, sprite: Phaser.GameObjects.Sprite, rand: () => number, quiet = false) { this.scene = scene; this.sprite = sprite; this.rand = rand; this.quiet = quiet; }

  private show(cell: number): void { if (!this.sprite.active || !this.scene.textures.exists(READ_KEY)) return; this.sprite.anims.stop(); this.sprite.setTexture(READ_KEY, cell); }
  /** Shows the pictures one after the other; resolves true at the end, false when something else took over. */
  private play(shots: Iterator<Shot>): Promise<boolean> {
    this.stop(); const run = this.run;
    return new Promise(done => {
      this.end = done;
      const over = (ok: boolean) => { if (this.end === done) this.end = undefined; done(ok); };
      const step = () => {
        if (run !== this.run) return;
        if (!this.sprite.active) { over(false); return; }
        const next = shots.next(); if (next.done) { over(true); return; }
        this.show(next.value.cell); this.timer = this.scene.time.delayedCall(next.value.ms, step);
      };
      step();
    });
  }
  /** Sits down with his book. */
  sit(): Promise<boolean> { this.down = true; return this.play((this.quiet ? [{ cell: READ.sit, ms: 60 }] : SIT_DOWN)[Symbol.iterator]()); }
  /** Reads until something else is asked of him. `firstPage`: turn the first page after this many ms. */
  read(firstPage?: number): void {
    const pages = reading(this.rand, firstPage), quiet = this.quiet;
    const calm: Iterator<Shot> = { next: () => { let x = pages.next().value; while (quiet && x.cell > READ.turn && x.cell < READ.turn + READ.turnCells - 1) x = pages.next().value; return { value: x, done: false }; } };
    this.down = true; void this.play(calm);
  }
  /** Closes the book and stands up. The caller gives him his standing picture back. */
  async stand(): Promise<boolean> { const ok = await this.play((this.quiet ? [] : STAND_UP)[Symbol.iterator]()); if (ok) this.down = false; return ok; }
  /** Leaves the sprite to whoever comes next. */
  stop(): void { this.run++; this.timer?.remove(); this.timer = undefined; const end = this.end; this.end = undefined; end?.(false); }
}
