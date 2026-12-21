// The concert on the stage of a larger town: who plays, the songs, and the order of everything (owner, 2026-12-21).
// Numbers marked PROVISIONAL wait for the owner, who watches a show in the game and decides.
export type Role = 'singer' | 'guitar' | 'drums' | 'keys' | 'dj';
export const ROLES: Role[] = ['singer', 'guitar', 'drums', 'keys', 'dj'];
/** The band. Every member has several stage outfits and wears another one at each concert (owner: "love them all"). Snow Baby, the singer, also has a dress for each of the highest rarities. */
export const BAND: Record<Role, { outfits: string[]; /** Where the feet are in the 128 px picture. */ feet: number }> = {
  singer: { outfits: ['0', 'legendary', '1', 'forged', '2', 'voltaic', '3', 'celestial', 'abyssal', 'encrypted', 'glitched'], feet: 121 },
  guitar: { outfits: ['0', '1', '2', '3'], feet: 118 }, drums: { outfits: ['0', '1', '2', '3'], feet: 118 }, keys: { outfits: ['0', '1', '2', '3'], feet: 118 }, dj: { outfits: ['0', '1', '2', '3'], feet: 122 },
};
/** Snow Baby's pictures 0 to 8, from mouth closed to mouth wide open (checked by eye; kept in work/raw/concert_band/bandmeta.json): the loudness of the voice picks one, so she sings along. */
export const MOUTH: Record<string, number[]> = {
  '0': [6, 3, 4, 7, 8, 5, 2, 1, 0],
  '1': [8, 7, 6, 0, 5, 4, 3, 1, 2],
  '2': [8, 0, 7, 4, 5, 6, 3, 1, 2],
  '3': [4, 7, 5, 3, 6, 8, 0, 1, 2],
  'abyssal': [2, 4, 8, 3, 5, 6, 1, 0, 7],
  'celestial': [4, 7, 8, 6, 3, 5, 2, 1, 0],
  'encrypted': [5, 6, 7, 8, 4, 3, 2, 1, 0],
  'forged': [3, 7, 8, 6, 4, 0, 1, 2, 5],
  'glitched': [2, 3, 8, 4, 5, 7, 1, 0, 6],
  'legendary': [8, 4, 7, 3, 5, 6, 0, 2, 1],
  'voltaic': [8, 4, 6, 2, 3, 5, 7, 1, 0],
};
export const outfitOf = (role: Role, played: number): string => { const o = BAND[role].outfits; return o[(played + ROLES.indexOf(role) * (role === 'singer' ? 0 : 1)) % o.length]; };
export const bandKey = (role: Role, outfit: string) => `mh_band_${role}_${outfit}`;
export const BAND_FRAMES = 9;
export const PROPS = ['drums', 'piano', 'booth', 'amp', 'mic'] as const;
export const SFX = ['guitar_plug', 'mic_tap', 'piano_test', 'guitar_test', 'drums_test', 'dj_scratch', 'dj_beat', 'cheer', 'keys_a', 'keys_b', 'keys_c', 'dj_a', 'dj_b', 'dj_c', 'sticks'] as const;
export type Sfx = typeof SFX[number];
/** Seconds until each sound is over: measured to its last audible moment, so the silence at the end of a file does not lengthen a pause. */
export const SFX_SEC: Record<Sfx, number> = { guitar_plug: 2.76, mic_tap: 2.78, piano_test: 3.04, guitar_test: 2.92, drums_test: 5.42, dj_scratch: 2.96, dj_beat: 4.52, cheer: 4.38, keys_a: 3.14, keys_b: 1.82, keys_c: 3.14, dj_a: 3.1, dj_b: 3, dj_c: 3.08, sticks: 1.8 };
export const DIR = 'assets/mochi_hollow/world/concert/';

/** The track list, in this order (owner). Seconds are those of the files. */
export const SONGS = [
  { id: 'wanna_trade', name: 'Wanna Trade?', sec: 154.4 }, { id: 'wanna_team_up', name: 'Wanna team up?', sec: 155.2 },
  { id: 'hours_played_1508', name: '1508 Hours Played', sec: 171.4 }, { id: 'lost_my_gba', name: 'Lost my GBA', sec: 228.9 },
] as const;
export const CONCERT_PLAN = {
  /** A concert every 1.5 to 3.4 hours of the game clock, at random (owner). */
  every: { min: 1.5 * 3600, max: 3.4 * 3600 },
  /** The secret: tap Mochi this often during the last applause and the band plays one more song (owner). */
  encoreTaps: 15,
  /** The owner listened to every song of the game and chose New Game+ (2026-12-21): "this one is so perfect". */
  encore: { id: 'new_game_plus', name: 'New Game+', choices: ['new_game_plus', 'new_game_remix'] },
  /** PROVISIONAL seconds: the news of the show, the longest walk in, putting up the instruments, the last applause, the wave, the longest walk out. */
  announce: 6, arrive: 34, setup: 5, applause: 11, wave: 5, leave: 40,
  /** PROVISIONAL: how long the game stays in a larger town before a concert that is due begins. */
  settle: 20,
  /** Seconds of quiet between two instruments at the soundcheck (owner, 2026-12-21: "reduce the pause ... to 0.25 seconds"). */
  checkGap: 0.25,
  /** The button at the top that moves the camera to the stage. Built, then the owner found it unnecessary (2026-12-21): kept, switched off. */
  stageButton: false as boolean,
};
export type Cue = { at: number; sfx: Sfx; who?: Role; detune?: number };
export type Step =
  | { kind: 'announce' | 'arrive' | 'setup' | 'wave' | 'leave'; sec: number }
  | { kind: 'check' | 'pause' | 'applause'; sec: number; cues: Cue[]; last?: boolean }
  | { kind: 'song'; sec: number; song: string; name: string; encore?: boolean };
/** One after the other, every sound waiting until the one before it is over. */
function inTurn(list: [Sfx, Role?, number?][], from = 0, gap = 0.35): { cues: Cue[]; end: number } {
  let at = from; const cues: Cue[] = [];
  for (const [sfx, who, detune] of list) { cues.push({ at: +at.toFixed(2), sfx, who, detune }); at += SFX_SEC[sfx] + gap; }
  return { cues, end: at };
}
const applause = (last: boolean): Step => ({ kind: 'applause', sec: last ? CONCERT_PLAN.applause : 6, last, cues: [{ at: 0, sfx: 'cheer' }, { at: 4.2, sfx: 'cheer', detune: 150 }, ...(last ? [{ at: 8, sfx: 'cheer' as const, detune: -100 }] : [])] });
/** What the band plays one more time when the crowd asks for it. */
export const encoreSteps = (): Step[] => [
  { kind: 'pause', sec: 5.4, cues: [{ at: 0, sfx: 'cheer' }, { at: 2.8, sfx: 'sticks', who: 'drums' }] },
  { kind: 'song', sec: 0, song: CONCERT_PLAN.encore.id, name: CONCERT_PLAN.encore.name, encore: true }, applause(false),
];
/** The whole evening. `rnd` shuffles what the keyboard and the DJ try out between the songs. */
export function concertScript(rnd: () => number = Math.random): Step[] {
  const P = CONCERT_PLAN, out: Step[] = [{ kind: 'announce', sec: P.announce }, { kind: 'arrive', sec: P.arrive }, { kind: 'setup', sec: P.setup }];
  // the soundcheck: the guitar is plugged in, the microphone is tapped, then everybody tries their instrument. Each sound once (owner, 2026-12-21, after watching: "they dont need to play them multiple times")
  const check = inTurn([['guitar_plug', 'guitar'], ['mic_tap', 'singer'], ['piano_test', 'keys'], ['guitar_test', 'guitar'], ['drums_test', 'drums'], ['dj_scratch', 'dj'], ['dj_beat', 'dj']], 1, CONCERT_PLAN.checkGap);
  const ready = inTurn([['cheer'], ['sticks', 'drums']], check.end, 0);
  out.push({ kind: 'check', sec: ready.end + 0.3, cues: [...check.cues, ...ready.cues] });
  const shuffle = <T,>(l: T[]): T[] => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const keys = shuffle<Sfx>(['keys_a', 'keys_b', 'keys_c']), dj = shuffle<Sfx>(['dj_a', 'dj_b', 'dj_c']);
  SONGS.forEach((s, i) => {
    out.push({ kind: 'song', sec: s.sec, song: s.id, name: s.name });
    if (i === SONGS.length - 1) return;
    // between two songs: applause, the keyboard and the DJ each try something else than at the beginning, no microphone tap (owner), then the count-in
    const quiet = inTurn([[keys[i], 'keys'], [dj[i], 'dj'], ['sticks', 'drums']], 3.4, 0.5);
    out.push({ kind: 'pause', sec: quiet.end, cues: [{ at: 0, sfx: 'cheer' }, ...quiet.cues] });
  });
  out.push(applause(true), { kind: 'wave', sec: P.wave }, { kind: 'leave', sec: P.leave });
  return out;
}
