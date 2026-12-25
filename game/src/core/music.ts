// Background music. Songs are streamed by the browser's own player: Phaser would unpack a whole
// song into memory (about 60 MB each). One song plays; the old one fades out while the new one fades in.
import { allowed, MUSIC, MUSIC_DIR, MUSIC_MIX, nextTrack } from '../data/music.ts';
import { hourAt, isNight } from '../game/daytime.ts';
import { loadSettings } from './settings.ts';
import { onApple, playable } from './sound.ts';

const STEP = 100;
/** The band is a little louder than the game's own music. */
const SHOW_MIX = Math.min(1, MUSIC_MIX.volume * 1.25);
type Player = { el: HTMLAudioElement; id: string; level: number; leaving: boolean; /** iPhones ignore an <audio> element's own volume, so there the song runs through this. */ gain?: GainNode };

class Music {
  private ctx?: AudioContext;
  private loudness(p: Player, v: number): void { if (p.gain) p.gain.gain.value = v; else p.el.volume = v; }
  private players: Player[] = [];
  private biome: string | null = null;
  private now: () => number = () => Date.now() / 1000;
  private started = false;
  /** Songs of this round, oldest first. */
  private heard: string[] = [];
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
    this.change();   // every place that loads begins with another song
  }
  /** Read the sound settings again. */
  apply(): void {
    if (this.ctx && this.on && this.ctx.state !== 'running') void this.ctx.resume().catch(() => { /* the next touch tries again */ });
    for (const p of [...this.players, ...this.live]) {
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

  /** The concert: 1 = as always, less = the game's music steps back, 0 = silent while the band plays. Back at 1 another song begins. */
  show(level: number): void { const was = this.stage; this.stage = Math.min(1, Math.max(0, level)); if (was < 1 && this.stage >= 1 && this.started) this.change(); }
  private stage = 1; private live: Player[] = [];
  /** A song of the band, as loud as the music is set. `time` is how far it is, for the lights and the singer's mouth. */
  song(id: string, onEnd: () => void): { time(): number; stop(): void } {
    const el = new Audio(playable(`${MUSIC_DIR}${id}.ogg`)), p: Player = { el, id, level: 1, leaving: false }; el.preload = 'auto';
    if (onApple()) { this.ctx ??= new AudioContext(); p.gain = this.ctx.createGain(); this.ctx.createMediaElementSource(el).connect(p.gain).connect(this.ctx.destination); }
    const stop = () => { if (!this.live.includes(p)) return; this.live = this.live.filter(x => x !== p); el.pause(); el.removeAttribute('src'); el.load(); p.gain?.disconnect(); };
    el.addEventListener('ended', () => { stop(); onEnd(); }); this.loudness(p, SHOW_MIX * loadSettings().music); this.live.push(p); this.apply();
    return { time: () => el.currentTime, stop };
  }
  /** DEV: listen to one song of the game now (null: back to the usual choice). */
  preview(id: string | null): void { this.change(id ?? undefined); }

  private change(only?: string): void {
    const t = MUSIC.find(x => x.id === only) ?? nextTrack(this.heard, this.biome, this.night);
    for (const p of this.players) p.leaving = true;
    if (this.heard.includes(t.id)) this.heard = [];
    this.heard.push(t.id);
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
    this.back += Math.min(0.08, Math.max(-0.08, Math.min(performance.now() < this.quietUntil ? 0.15 : 1, this.stage) - this.back));
    for (const p of this.live) this.loudness(p, SHOW_MIX * loud);
    for (const p of this.players) {
      if (p.el.paused && !p.leaving) continue;   // waiting for the first touch: start the fade when it really plays
      p.level = Math.min(1, Math.max(0, p.level + (p.leaving ? -d : d)));
      this.loudness(p, p.level * p.level * MUSIC_MIX.volume * loud * this.back);
    }
    for (const p of this.players.filter(x => x.leaving && x.level <= 0)) { p.el.pause(); p.el.removeAttribute('src'); p.el.load(); p.gain?.disconnect(); }
    this.players = this.players.filter(x => !(x.leaving && x.level <= 0));
    // morning and evening: hand over to the songs of that time
    if (++this.checked % 50 === 0 && this.on && this.stage >= 1 && !this.fits(this.night)) this.change();
  }
}
export const music = new Music();
