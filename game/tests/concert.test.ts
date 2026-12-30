// The concert: when it comes, and the order of the evening.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BAND, BAND_NAME, bandFile, CONCERT_EVERY, CONCERT_PLAN, MEMBERS, WINK, winking, concertScript, encoreSteps, outfitOf, roamPlan, ROLES, SFX_SEC, SINGER, SONGS, SPOTS, type Step } from '../src/data/concert.ts';
import { beginConcert, concertDue, concertFine, concertOf, concertWait, retime, welcomeConcert } from '../src/game/concert.ts';
import { newGame } from '../src/game/economy.ts';
import { migrate, validate } from '../src/game/save.ts';

const cues = (s: Step) => 'cues' in s ? s.cues : [];
test('concert: the four songs in the owner\'s order, a pause between each two', () => {
  const sc = concertScript(() => 0.3), kinds = sc.map(s => s.kind);
  assert.deepEqual(sc.filter(s => s.kind === 'song').map(s => s.kind === 'song' && s.name), ['Wanna Trade?', 'Wanna team up?', '1508 Hours Played', 'Lost my GBA']);
  assert.deepEqual(kinds, ['announce', 'arrive', 'greet', 'setup', 'check', 'song', 'pause', 'song', 'pause', 'song', 'pause', 'song', 'applause', 'wave', 'leave']);
});
test('concert: the band waves for two seconds in front of the stage before it jumps up', () => {
  const sc = concertScript(), i = sc.findIndex(s => s.kind === 'greet'); assert.equal(sc[i].sec, 2); assert.equal(sc[i - 1].kind, 'arrive'); assert.equal(sc[i + 1].kind, 'setup');
});
test('concert: the soundcheck tries every instrument once, guitar cable first', () => {
  const check = concertScript().find(s => s.kind === 'check')!, list = cues(check).map(c => c.sfx);
  assert.equal(list[0], 'guitar_plug'); assert.equal(list[1], 'mic_tap');
  for (const k of ['guitar_plug', 'mic_tap', 'piano_test', 'guitar_test', 'drums_test', 'dj_scratch', 'dj_beat'] as const) assert.equal(list.filter(x => x === k).length, 1, k);
  assert.equal(list.at(-1), 'sticks');
  const c = cues(check); for (let i = 1; i < c.length; i++) assert.ok(c[i].at >= c[i - 1].at + SFX_SEC[c[i - 1].sfx] - 0.01, `${c[i].sfx} waits for ${c[i - 1].sfx}`);
  assert.ok(check.sec >= c.at(-1)!.at + SFX_SEC.sticks);
  for (let i = 1; i < 7; i++) assert.ok(Math.abs(c[i].at - c[i - 1].at - SFX_SEC[c[i - 1].sfx] - 0.25) < 0.011, `a quarter second after ${c[i - 1].sfx}`);
});
test('concert: between songs the keyboard and the DJ play something new each time, and nobody taps the microphone', () => {
  for (let seed = 0; seed < 20; seed++) {
    let n = seed; const rnd = () => (n = (n * 9301 + 49297) % 233280) / 233280, pauses = concertScript(rnd).filter(s => s.kind === 'pause'), heard = pauses.flatMap(p => cues(p).map(c => c.sfx));
    assert.equal(pauses.length, 3); assert.ok(!heard.includes('mic_tap')); for (const old of ['piano_test', 'dj_scratch', 'dj_beat', 'guitar_test', 'drums_test'] as const) assert.ok(!heard.includes(old));
    const keys = heard.filter(x => x.startsWith('keys_')), dj = heard.filter(x => x.startsWith('dj_'));
    assert.equal(new Set(keys).size, 3); assert.equal(new Set(dj).size, 3);
    for (const p of pauses) assert.equal(cues(p).at(-1)!.sfx, 'sticks');
  }
});
test('concert: the encore is one more song after the last applause', () => {
  const sc = concertScript(), last = sc.filter(s => s.kind === 'applause'); assert.equal(last.length, 1); assert.ok(last[0].kind === 'applause' && last[0].last);
  const e = encoreSteps(); assert.deepEqual(e.map(s => s.kind), ['pause', 'song', 'applause']); assert.ok(e[1].kind === 'song' && e[1].encore && CONCERT_PLAN.encore.choices.includes(e[1].song));
  assert.equal(CONCERT_PLAN.encoreTaps, 15); assert.ok(!SONGS.some(s => s.id === CONCERT_PLAN.encore.id));
});
test('concert: only with a larger town, and as often as the player chose in Settings', () => {
  const s = newGame(1e6, 5); assert.equal(concertOf(s), null); assert.equal(concertDue(s, 'sprout_meadow'), false);
  s.biomes.sprout_meadow.wide = true;
  const two = { on: true, every: 'two' } as const, four = { on: true, every: 'four' } as const, night = { on: true, every: 'night' } as const, off = { on: false, every: 'two' } as const;
  for (const [wish, hours] of [[two, 2], [four, 4], [night, 2]] as const) { delete s.concert; assert.equal(concertOf(s, wish)!.next - s.clock.simNow, hours * 3600); }
  delete s.concert; concertOf(s, two);
  assert.equal(concertDue(s, 'sprout_meadow', two), false); s.clock.simNow = s.concert!.next + 1; assert.equal(concertDue(s, 'sprout_meadow', two), true); assert.equal(concertDue(s, 'petal_creek', two), false, 'no stage there yet');
  assert.equal(concertDue(s, 'sprout_meadow', off), false, 'switched off in Settings: no concert, however late it is');
  // at night only: a concert that is due waits for the night (20 to 6 o'clock)
  for (const [hour, due] of [[12, false], [19.9, false], [20, true], [23, true], [3, true], [5.9, true], [6, false]] as const) assert.equal(concertDue(s, 'sprout_meadow', night, hour), due, `night only at ${hour}`);
  assert.equal(concertDue(s, 'sprout_meadow', two, 12), true, 'the other choices do not look at the hour');
  assert.equal(beginConcert(s, four), 0); assert.equal(concertDue(s, 'sprout_meadow', four), false); assert.equal(s.concert!.next - s.clock.simNow, 4 * 3600); assert.equal(s.concert!.played, 1);
  retime(s, two); assert.equal(s.concert!.next - s.clock.simNow, 2 * 3600, 'a shorter choice brings the next concert nearer'); retime(s, four); assert.equal(s.concert!.next - s.clock.simNow, 2 * 3600, 'a longer one never pushes it away');
  assert.equal(CONCERT_EVERY.length, 3); assert.deepEqual(CONCERT_EVERY.map(c => c.id), ['two', 'four', 'night']);
  assert.deepEqual(validate(s), []); assert.deepEqual(validate(migrate(JSON.parse(JSON.stringify(s)))), []);
  concertOf(s)!.next = -1; assert.ok(validate(s).includes('concert'));
});
test('concert: everybody wears another outfit at the next concert', () => {
  for (const r of ROLES) { const n = BAND[r].outfits.length, seen = new Set(Array.from({ length: n }, (_, i) => outfitOf(r, i))); assert.equal(seen.size, n, r); assert.notEqual(outfitOf(r, 0), outfitOf(r, 1)); }
  assert.equal(BAND.singer.outfits.length, 11);
});
test('concert: its songs, pictures and sounds are in the release, and the songs are not in the usual shuffle', async () => {
  const { plan } = await import('../tools/stage.ts'), { MUSIC } = await import('../src/data/music.ts'), { existsSync, readFileSync } = await import('node:fs'), files = new Set(plan().files);
  for (const s of SONGS) { assert.ok(files.has(`assets/mochi_hollow/music/${s.id}.ogg`), s.id); assert.ok(!MUSIC.some(m => m.id === s.id), `${s.id} only at the concert`); }
  assert.ok(MUSIC.some(m => m.id === CONCERT_PLAN.encore.id));
  for (const r of ROLES) for (const o of BAND[r].outfits) assert.ok(files.has(`assets/mochi_hollow/world/concert/${bandFile(r, o)}`), `${r} ${o}`);
  for (const k of Object.keys(SFX_SEC)) assert.ok(files.has(`assets/mochi_hollow/world/concert/sfx_${k}.ogg`), k);
  for (const p of ['drums', 'piano', 'booth', 'amp']) assert.ok(files.has(`assets/mochi_hollow/world/concert/prop_${p}.png`), p);
  assert.ok(!files.has('assets/mochi_hollow/world/concert/prop_mic.png'), 'Snow Baby holds her own microphone');
  assert.ok(files.has('assets/mochi_hollow/world/concert/songs.json')); assert.ok(existsSync('public/assets/mochi_hollow/world/concert/songs.json'));
  // every song and the encore: when somebody sings, when a drum is hit, and whether that was heard in separated tracks or estimated from the mix
  const data = JSON.parse(readFileSync('public/assets/mochi_hollow/world/concert/songs.json', 'utf8')) as Record<string, { from: string; sec: number; bass: string; sing: string; hits: string }>;
  for (const id of [...SONGS.map(s => s.id), CONCERT_PLAN.encore.id]) {
    const d = data[id]; assert.ok(d, id); const n = Math.floor(d.sec * 20);
    assert.ok(['stems', 'estimate'].includes(d.from), `${id} from`);
    for (const k of ['bass', 'sing', 'hits'] as const) assert.ok(Math.abs(d[k].length - n) <= 1, `${id} ${k}`);
    assert.match(d.sing, /^[0-9]+$/); assert.match(d.hits, /^[0-3]+$/);
    assert.ok(d.sing.includes('0000000000'), `${id}: she rests where nobody sings`); assert.ok(/[7-9]/.test(d.sing) && /[1-3]/.test(d.sing), `${id}: her mouth opens wide and closes`);
  }
});

test('Snow Baby mixes her moves freely: no fixed round, every move flows into the next, twirls and jumps mostly where the voice rests', () => {
  const sung = (b: number) => Math.floor(b / 16) % 3 !== 2;   // two lines sung, one line of band only
  let shows = 0, quiet = 0;
  for (const seed of [1, 98, 111, 4000, 5, 6]) {
    const acts = roamPlan(seed, 240, sung); assert.deepEqual(acts[0], { from: 0, len: 4, move: 'arm', at: 0, to: 0 }, 'a song begins at her own spot');
    let here = 0, show = 0, showQuiet = 0;
    acts.forEach((a, i) => {
      if (i) assert.equal(a.from, acts[i - 1].from + acts[i - 1].len, 'no gap between two moves'); assert.equal(a.at, here);
      assert.equal(a.move === 'walk', a.to !== a.at, 'her place changes exactly when she walks'); here = a.to;
      if (a.move === 'dance' || a.move === 'walk') assert.equal(a.len % 2, 0, 'a round of dancing or walking lasts two beats');
      if (a.len === 1) assert.ok(a.from % 2 === 1 ? acts[i - 1].len === 1 : acts[i + 1]?.len === 1 || i === acts.length - 1, 'one-beat moves come in pairs, so the grid of two beats holds');
      if (i > 1) assert.ok(!(a.move === acts[i - 1].move && a.move === acts[i - 2].move), 'never the same move three times in a row');
      if (a.move === 'twirl' || a.move === 'jump') { show++; if (!sung(a.from)) showQuiet++; }
    });
    assert.ok(acts.every(a => a.from % 2 === 0 || a.len === 1)); assert.equal(new Set(acts.map(a => a.move)).size, SINGER.moves.length, 'she uses every move');
    assert.ok(new Set(acts.map(a => a.to)).size >= 5, 'she gets around the stage'); assert.ok(acts.every(a => SPOTS[a.to] && Math.abs(SPOTS[a.to].x) <= 1 && SPOTS[a.to].front >= 0 && SPOTS[a.to].front <= 1));
    assert.ok(show >= 6, `seed ${seed}: ${show} twirls and jumps`); shows += show; quiet += showQuiet;
    const line = (from: number) => acts.filter(a => a.from >= from && a.from < from + 64).map(a => a.move + a.len + a.to).join(); assert.notEqual(line(0), line(64), 'no fixed round'); assert.notEqual(line(64), line(128));
  }
  assert.ok(quiet / shows > 0.45, `${quiet} of ${shows} twirls and jumps while the voice rests, which is a third of the song`);
  assert.notDeepEqual(roamPlan(1, 240, sung), roamPlan(14, 240, sung), 'another song, another order'); assert.deepEqual(roamPlan(7, 240, sung), roamPlan(7, 240, sung));
});

test('the poster at the stage: the band, every member by name, and the time until the next concert', () => {
  assert.equal(BAND_NAME, 'Mochi Hollow J-pop Kraze'); assert.equal(MEMBERS.singer.name, 'Snow Baby');
  for (const r of ROLES) { assert.ok(MEMBERS[r].name.length > 2 && MEMBERS[r].plays.length > 1, r); } assert.equal(new Set(ROLES.map(r => MEMBERS[r].name)).size, ROLES.length);
  const s = newGame(1e6, 5), two = { on: true, every: 'two' } as const, night = { on: true, every: 'night' } as const;
  assert.equal(concertWait(s, two), null, 'no larger town, no concert');
  s.biomes.sprout_meadow.wide = true; assert.equal(concertWait(s, two), 2 * 3600); assert.equal(concertWait(s, { on: false, every: 'two' }), null, 'switched off');
  s.clock.simNow += 3600; assert.equal(concertWait(s, two), 3600); s.clock.simNow += 7200; assert.equal(concertWait(s, two), 0, 'due: any moment');
  // at night only: a concert that falls into the day waits for 20 o'clock; one that falls into the night does not
  assert.equal(concertWait(s, night, () => 14), 6 * 3600); assert.equal(concertWait(s, night, () => 22), 0); assert.equal(concertWait(s, night, () => 3), 0);
});

test('the fox winks now and then, never in step with his strumming', () => {
  for (const song of [0, 1, 2, 3, 4]) {
    const starts: number[] = []; let on = false, lit = 0;
    for (let i = 0; i < 150 * 20; i++) { const w = winking(i / 20, song); if (w) lit++; if (w && !on) starts.push(i / 20); on = w; }
    assert.ok(starts.length >= 6 && starts.length <= 18, `song ${song}: ${starts.length} winks in 150 s`);
    assert.ok(lit / 20 < starts.length * (WINK.long + 0.06), 'each wink is short'); assert.ok(lit / (150 * 20) < 0.08, 'his eyes are open nearly all the time');
    const gaps = starts.slice(1).map((v, i) => +(v - starts[i]).toFixed(1)); assert.ok(Math.min(...gaps) >= 1.5, 'no two winks in a row'); assert.ok(new Set(gaps).size >= gaps.length - 1, 'the gaps differ');
  }
  assert.notDeepEqual([...Array(600)].map((_, i) => winking(i / 4, 0)), [...Array(600)].map((_, i) => winking(i / 4, 1)), 'another song, other moments');
});
test('concert: a town that just grew has its concert one to two minutes later, also in the day with "at night only", never when switched off', () => {
  const B = 'sprout_meadow', [a, b] = CONCERT_PLAN.welcome; assert.ok(a >= 60 && b <= 120 && a < b);
  for (const roll of [0, 0.5, 1]) {
    const s = newGame(1e6, 5); s.clock.simNow = 5000; s.biomes[B].wide = true; welcomeConcert(s, roll);
    assert.equal(s.concert!.next, 5000 + a + roll * (b - a)); assert.equal(s.concert!.played, 0); assert.ok(concertFine(s.concert));
    s.clock.simNow = 5000 + a - 1; assert.equal(concertDue(s, B, { on: true, every: 'two' }, 12), false);
    s.clock.simNow = 5000 + b; assert.ok(concertDue(s, B, { on: true, every: 'two' }, 12)); assert.ok(concertDue(s, B, { on: true, every: 'night' }, 12), 'the welcome does not wait for the night');
    assert.equal(concertWait(s, { on: true, every: 'night' }, () => 12), 0); assert.equal(concertDue(s, B, { on: false, every: 'two' }, 12), false);
    assert.equal(beginConcert(s, { on: true, every: 'night' }), 0); assert.equal(s.concert!.soon, undefined); assert.equal(s.concert!.next, s.clock.simNow + CONCERT_PLAN.every.night);
    assert.equal(concertDue(s, B, { on: true, every: 'night' }, 12), false);
  }
  // a second town grows while a concert is two hours away: the concert comes forward; one that is nearer stays
  const s = newGame(1e6, 5); s.clock.simNow = 100; s.concert = { next: 100 + 7200, played: 3 }; welcomeConcert(s, 0); assert.equal(s.concert.next, 100 + a); assert.equal(s.concert.played, 3);
  s.concert = { next: 110, played: 3 }; welcomeConcert(s, 1); assert.equal(s.concert.next, 110); assert.equal(concertFine({ next: 1, played: 0, soon: 'yes' }), false);
});
