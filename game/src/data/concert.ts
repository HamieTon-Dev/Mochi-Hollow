import { tr } from '../core/i18n.ts';
// The concert on the stage of a larger town: who plays, the songs, and the order of everything (owner, 2026-12-21).
// Numbers marked PROVISIONAL wait for the owner, who watches a show in the game and decides.
export type Role = 'singer' | 'guitar' | 'drums' | 'keys' | 'dj';
export const ROLES: Role[] = ['singer', 'guitar', 'drums', 'keys', 'dj'];
/** The band. Every member has several stage outfits and wears another one at each concert (owner: "love them all"). Snow Baby, the singer, also has a dress for each of the highest rarities. */
export const BAND: Record<Role, { outfits: string[]; /** Where the feet are in the 128 px picture. */ feet: number }> = {
  singer: { outfits: ['0', 'legendary', '1', 'forged', '2', 'voltaic', '3', 'celestial', 'abyssal', 'encrypted', 'glitched'], feet: 121 },
  guitar: { outfits: ['0', '1', '2', '3'], feet: 118 }, drums: { outfits: ['0', '1', '2', '3'], feet: 118 }, keys: { outfits: ['0', '1', '2', '3'], feet: 118 }, dj: { outfits: ['0', '1', '2', '3'], feet: 122 },
};
/** Snow Baby has 135 pictures per outfit: (move * 3 + mouth) * 9 + body. Every move begins in the same pose, so one can follow another.
 * arm: the arm with the microphone comes down and goes up again (played back and forth); dance, walk: round and round; twirl, jump: once.
 * Mouth: 0 closed, 1 half open, 2 wide open; her eyes are open. So her body can follow the beat and her mouth the voice, each on its own
 * (owner, 2026-12-21; made by tools/concert_singer_faces.py). */
export const SINGER = { bodies: 9, mouths: 3, moves: ['arm', 'dance', 'walk', 'twirl', 'jump'] } as const;
export type Move = typeof SINGER.moves[number];
/** Where Snow Baby may stand during a song (x: -1 left of her spot, 1 right; front 1: at the edge by the crowd). At the sides she stands
 * half a step forward, in front of the guitar and the keys. The first one is her own spot. */
export const SPOTS: readonly { x: number; front: number }[] = [
  { x: 0, front: 0 }, { x: -1, front: 0.5 }, { x: 1, front: 0.5 }, { x: 0, front: 1 }, { x: -0.55, front: 1 }, { x: 0.55, front: 1 }, { x: -0.45, front: 0.45 }, { x: 0.45, front: 0.45 },
];
/** One thing she does: from beat `from` for `len` beats, at spot `to` (a walk takes her there from spot `at`). */
export type Act = { from: number; len: number; move: Move; at: number; to: number };
/** What she does through a whole song (owner, 2026-12-21: "She could walk the stage and dance and look so free like a real K pop star",
 * then "Let her freely use all of her animations to be more life like" and "a mix of her different animations so she can do a variaty
 * of poses and dances"). No fixed round: every song of every concert gets its own order, drawn from `seed`.
 *  - She begins at her own spot. After a while at one place (6 to 14 beats) she walks to another, 2 beats for a short way, 4 for a long one.
 *  - Where she stands she mixes arm, dance, twirl and jump. While somebody sings (`sung`) she mostly sings with her arm or dances; the
 *    twirls and jumps come mostly where the voice rests. Never the same move three times in a row.
 *  - Every move starts and ends in the same pose, and everything stays on a grid of two beats (a twirl or jump takes one beat and is
 *    followed by one more one-beat move), so one move flows into the next without a jump in the picture. */
export function roamPlan(seed: number, beats: number, sung: (beat: number) => boolean = () => true): Act[] {
  let v = (seed | 0) + 0x6d2b79f5;
  const rnd = () => { v = Math.imul(v ^ (v >>> 15), v | 1) + 0x6d2b79f5 | 0; let t = v ^ (v >>> 7); t = Math.imul(t ^ (t >>> 12), t | 61) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pick = <T,>(list: readonly (readonly [T, number])[]): T => { let r = rnd() * list.reduce((a, x) => a + x[1], 0); for (const [x, w] of list) { r -= w; if (r < 0) return x; } return list[0][0]; };
  const acts: Act[] = [{ from: 0, len: 4, move: 'arm', at: 0, to: 0 }]; let here = 0, stay = 4, until = 6 + Math.floor(rnd() * 5) * 2;
  const add = (len: number, move: Move, to = here) => { const last = acts[acts.length - 1]; acts.push({ from: last.from + last.len, len, move, at: here, to }); here = to; };
  while (acts[acts.length - 1].from + acts[acts.length - 1].len < beats) {
    const last = acts[acts.length - 1], now = last.from + last.len, voice = sung(now) || sung(now + 1);
    if (stay >= until) {
      const to = pick(SPOTS.map((p, i) => [i, i === here ? 0 : i === 0 ? 1.6 : Math.abs(p.x - SPOTS[here].x) > 1.2 ? 0.6 : 1] as const));
      add(Math.abs(SPOTS[to].x - SPOTS[here].x) > 1.1 ? 4 : 2, 'walk', to); stay = 0; until = 6 + Math.floor(rnd() * 5) * 2; continue;
    }
    const twice = acts.length > 1 && acts[acts.length - 2].move === last.move, less = (m: Move, w: number) => [m, last.move === m ? (twice ? 0 : w * 0.45) : w] as const;
    const special = last.move === 'twirl' || last.move === 'jump' || (acts.length > 1 && (acts[acts.length - 2].move === 'twirl' || acts[acts.length - 2].move === 'jump'));
    const kind = pick<Move | 'show'>([less('arm', voice ? 5 : 1.5), less('dance', 4), ['show', special ? 0 : voice ? 1.2 : 4.5]]);
    if (kind === 'show') {   // a beat of show, then one more beat to land on the grid
      const first = pick<Move>([['twirl', 1], ['jump', 1.2]]); add(1, first); add(1, pick<Move>([['arm', 2], ['jump', first === 'jump' ? 0.5 : 1.5], ['twirl', first === 'twirl' ? 0 : 0.8]])); stay += 2;
    } else { const len = kind === 'arm' ? pick([[2, 3], [4, 2]]) : pick([[2, 2], [4, 3]]); add(len, kind); stay += len; }
  }
  return acts;
}
/** The cat at the keys and the fox with the guitar have eight more pictures after the first nine: a round of smooth playing with a calm
 * face, for the songs (owner: "piano cat is tweaking out too", "guitarist on left tweaks out too"; in the first nine the eyes and mouth
 * change with every picture). A strip without them plays the first nine as before. */
export const ROUND = { first: 9, count: 8 } as const;
/** The fox winks now and then (owner, 2026-12-21: "let the fox wink sometimes but not every time strum or every motion that way its not a
 * static wink"). His strip ends with a winking copy of the resting picture and of the round (tools/concert_fox_eyes.py), from `first` on.
 * A song is cut into stretches of `slot` seconds; in about `odds` of them he winks once for `long` seconds, at a moment that differs from
 * stretch to stretch and from song to song, so it never falls into step with the strumming. */
export const WINK = { first: 17, slot: 7, long: 0.55, odds: 0.55 } as const;
const chance = (n: number, salt: number) => { const v = Math.sin(n * 12.9898 + salt * 78.233) * 43758.5453; return v - Math.floor(v); };
/** Whether the fox winks `t` seconds into song number `song`. */
export function winking(t: number, song: number): boolean {
  const n = Math.floor(t / WINK.slot); if (t < 0 || chance(n + 1, song + 1) >= WINK.odds) return false;
  const from = n * WINK.slot + 1 + chance(n + 1, song + 7.5) * (WINK.slot - 2 - WINK.long); return t >= from && t < from + WINK.long;
}
/** Snow Baby's 135 pictures are kept as lossless WebP (a tenth of the PNG's size, the same pixels); the others are short PNG strips. */
export const bandFile = (role: Role, outfit: string): string => `band_${role}_${outfit}.${role === 'singer' ? 'webp' : 'png'}`;
/** The band and its members, as the poster at the stage shows them (owner, 2026-12-21: band name "Mochi Hollow J-pop Kraze").
 * Snow Baby is the owner's name; the other four names are provisional until the owner says. */
export const BAND_NAME = 'Mochi Hollow J-pop Kraze';
export const MEMBERS: Record<Role, { name: string; plays: string }> = {
  singer: { name: 'Snow Baby', plays: tr('Singer') }, guitar: { name: 'Ember', plays: tr('Guitar') }, drums: { name: 'Chestnut', plays: tr('Drums') }, keys: { name: 'Custard', plays: tr('Keys') }, dj: { name: 'DJ Midnight', plays: tr('DJ') },
};
/** How often concerts come; the player chooses in Settings. */
export type ConcertEvery = 'two' | 'four' | 'night';
export const CONCERT_EVERY: readonly { id: ConcertEvery; label: string }[] = [{ id: 'two', label: tr('Every 2 hours') }, { id: 'four', label: tr('Every 4 hours') }, { id: 'night', label: tr('Every 2 hours, at night only') }];
export const outfitOf = (role: Role, played: number): string => { const o = BAND[role].outfits; return o[(played + ROLES.indexOf(role) * (role === 'singer' ? 0 : 1)) % o.length]; };
export const bandKey = (role: Role, outfit: string) => `mh_band_${role}_${outfit}`;
export const BAND_FRAMES = 9;
/** No microphone stand: Snow Baby holds her own (owner, 2026-12-21). */
export const PROPS = ['drums', 'piano', 'booth', 'amp'] as const;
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
  /** Seconds between concerts, by the player's choice in Settings (owner, 2026-12-21: off, every 2 hours, every 4 hours, or every 2 hours
   * at night only; before that a concert came at random every 1.5 to 3.4 hours). 'night': a concert that is due waits for the night. */
  every: { two: 2 * 3600, four: 4 * 3600, night: 2 * 3600 },
  /** The secret: tap Mochi this often during the last applause and the band plays one more song (owner). */
  encoreTaps: 15,
  /** The owner listened to every song of the game and chose New Game+ (2026-12-21): "this one is so perfect". */
  encore: { id: 'new_game_plus', name: 'New Game+', choices: ['new_game_plus', 'new_game_remix'] },
  /** PROVISIONAL seconds: the news of the show, the longest walk in, the wave in front of the stage (2 s: the owner's number), jumping up and putting up the instruments, the last applause, the wave, the longest walk out. */
  announce: 6, arrive: 34, greet: 2, setup: 5, applause: 11, wave: 5, leave: 40,
  /** Owner, 2026-12-22: "Concert happens within 1-2 minutes of you expanding." Seconds from paying for the larger town to the news of the show,
   * so the band is walking in and playing by about the two minute mark. */
  welcome: [60, 75],
  /** PROVISIONAL: how long the game stays in a larger town before a concert that is due begins. */
  settle: 20,
  /** Seconds of quiet between two instruments at the soundcheck (owner, 2026-12-21: "reduce the pause ... to 0.25 seconds"). */
  checkGap: 0.25,
  /** The button at the top that moves the camera to the stage. Built, then the owner found it unnecessary (2026-12-21): kept, switched off. */
  stageButton: false as boolean,
};
export type Cue = { at: number; sfx: Sfx; who?: Role; detune?: number };
export type Step =
  | { kind: 'announce' | 'arrive' | 'greet' | 'setup' | 'wave' | 'leave'; sec: number }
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
  const P = CONCERT_PLAN, out: Step[] = [{ kind: 'announce', sec: P.announce }, { kind: 'arrive', sec: P.arrive }, { kind: 'greet', sec: P.greet }, { kind: 'setup', sec: P.setup }];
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
