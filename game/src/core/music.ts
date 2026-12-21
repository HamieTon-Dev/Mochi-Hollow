// Background music. Songs are streamed by the browser's own player: Phaser would unpack a whole
// song into memory (about 60 MB each). One song plays; the old one fades out while the new one fades in.
import { allowed, MUSIC, MUSIC_DIR, MUSIC_MIX, nextTrack } from '../data/music.ts';
import { hourAt, isNight } from '../game/daytime.ts';
import { loadSettings } from './settings.ts';
import { onApple, playable } from './sound.ts';

const STEP = 100;
type Player = { el: HTMLAudioElement; id: string; level: number; leaving: boolean; /** iPhones ignore an <audio> element's own volume, so there the song runs through this. */ gain?: GainNode };

class Music {
  private ctx?: AudioContext;
  private loudness(p: Player, v: number): void { if (p.gain) p.gain.gain.value = v; else p.el.volume = v; }
  private players: Player[] = [];
  private biome: string | null = null;
  private now: () => number = () => Date.now() / 1000;
  private started = false;
  private last: string | null = null;
  private checked = 0;

  /** Call once, when the first splash shows. `now` is the game clock in seconds. */
  start(now: () => number): void {
    this.now = now;
    if (this.started) return;
    this.started = true;
    document.addEventListener('visibilitychange', () => this.apply());
    // browsers hold sound back until the first touch or key; phones (our app) do not
    for (const ev of ['pointerup', 'keydown']) window.addEventListener(ev, () => this.apply());
    window.setInterval(() => this.step(), STEP);
    this.change();
  }
  /** null = splash and main menu. */
  place(biome: string | null): void {
    if (biome === this.biome) return;
    this.biome = biome;
    if (!this.started) return;
    const id = this.current?.id ?? null, night = this.night;
    if (MUSIC.some(t => t.biome && t.biome === biome && t.id !== id) || !this.fits(night)) this.change();
  }
  /** Read the sound settings again. */
  apply(): void {
    if (this.ctx && this.on && this.ctx.state !== 'running') void this.ctx.resume().catch(() => { /* the next touch tries again */ });
    for (const p of this.players) {
      if (!this.on) p.el.pause();
      else if (p.el.paused && !p.el.ended) void p.el.play().catch(() => { /* not allowed yet: the next touch tries again */ });
    }
  }
  /** The song steps back for so many seconds, for example for a machine's own little tune. */
  hush(sec: number): void { this.quietUntil = performance.now() + sec * 1000; }
  private quietUntil = 0; private back = 1;
  /** For checks in the console. */
  get playing(): { id: string; at: number; volume: number; paused: boolean }[] {
    return this.players.map(p => ({ id: p.id, at: p.el.currentTime, volume: p.el.volume, paused: p.el.paused }));
  }

  private get on(): boolean { const s = loadSettings(); return s.music > 0 && !document.hidden; }
  private get night(): boolean { return isNight(hourAt(this.now())); }
  private get current(): Player | undefined { return this.players.find(p => !p.leaving); }
  private fits(night: boolean): boolean { const t = MUSIC.find(x => x.id === this.current?.id); return !!t && allowed(t, this.biome, night); }

  private change(): void {
    const t = nextTrack(this.current?.id ?? this.last, this.biome, this.night);
    for (const p of this.players) p.leaving = true;
    this.last = t.id;
    const el = new Audio(playable(`${MUSIC_DIR}${t.id}.ogg`));
    el.preload = 'auto';
    const p: Player = { el, id: t.id, level: 0, leaving: false };
    if (onApple()) {
      this.ctx ??= new AudioContext(); p.gain = this.ctx.createGain();
      this.ctx.createMediaElementSource(el).connect(p.gain).connect(this.ctx.destination);
    }
    this.loudness(p, 0);
    const next = () => { if (!p.leaving) this.change(); };
    el.addEventListener('ended', next);
    this.players.push(p);
    this.apply();
  }
  private step(): void {
    const d = STEP / 1000 / MUSIC_MIX.fadeSec, loud = loadSettings().music;
    this.back += Math.min(0.08, Math.max(-0.08, (performance.now() < this.quietUntil ? 0.15 : 1) - this.back));
    for (const p of this.players) {
      if (p.el.paused && !p.leaving) continue;   // waiting for the first touch: start the fade when it really plays
      p.level = Math.min(1, Math.max(0, p.level + (p.leaving ? -d : d)));
      this.loudness(p, p.level * p.level * MUSIC_MIX.volume * loud * this.back);
    }
    for (const p of this.players.filter(x => x.leaving && x.level <= 0)) { p.el.pause(); p.el.removeAttribute('src'); p.el.load(); p.gain?.disconnect(); }
    this.players = this.players.filter(x => !(x.leaving && x.level <= 0));
    // morning and evening: hand over to the songs of that time
    if (++this.checked % 50 === 0 && this.on && !this.fits(this.night)) this.change();
  }
}
export const music = new Music();
