"""Songs for the game: cover art and tags removed, silent ends trimmed, same loudness, Opus 64 kbps (any-time songs 48 kbps: there are many of them).

usage: py -3.13 tools/make_music.py <ffmpeg.exe> <folder with the original mp3 files> [concert | ios | names]     (concert: only the songs of the concert; names: only these; needs an ffmpeg with libopus)
       ios: makes nothing new for Android; it only fills ios/audio with the .m4a copy of every sound that has none yet (iPhones cannot play .ogg on every iOS version: tools/ios_audio.ts).
       A song's copy is made from its original, every other sound from its .ogg. A new song gets its copy at once, in the normal run too.
The originals are not kept in the repository. Track rules: src/data/music.ts
"""
import re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public/assets/mochi_hollow/music'
IOS = ROOT / 'ios/audio/assets/mochi_hollow/music'
TARGET = -18  # LUFS
SONGS = {
    'mochi_morning': 'Mochi Morning Loop.mp3',
    'link_cable': 'Link cable (1).mp3',
    'new_game_plus': 'New Game+ (1).mp3',
    'mochi_night_1': 'Mochi.mp3',
    'mochi_night_2': 'Mochi (1).mp3',
    'sprout_meadow': 'Mochi Hollow Sprout Meadow.mp3',
    # any time, any biome (owner, 2026-12-21). "Mochi (5)" is the same file as "Mochi (4)"; "Mochi (6)" is the song mochi_night_1
    'link': 'Link.mp3',
    'starlight_remix_1': 'Starlight Grotto 2(Remix).mp3',
    'starlight_remix_2': 'Starlight Grotto 2(Remix) (1).mp3',
    'starlight_remix_3': 'Starlight Grotto 2(Remix) (2).mp3',
    'new_game_remix': 'New Game+(Remix).mp3',
    'mochi_2': 'Mochi (2).mp3',
    'mochi_3': 'Mochi (3).mp3',
    'mochi_4': 'Mochi (4).mp3',
    # owner, 2026-12-22: a song of its own for every town, and calm songs that may play in any town.
    # "Bamboo calm.mp3" came as the very same file as "Petal Creek Mochi Hollow.mp3" (equal byte for byte), so it is in once, as Petal Creek's song, until the owner says otherwise.
    'sprout_meadow_2': 'Sprout Meadow Mochi Hollow.mp3',
    'petal_creek': 'Petal Creek Mochi Hollow.mp3',
    'honey_orchard': 'Honey Grotto Mochi Hollow.mp3',
    'tide_lagoon': 'Tide Lagoon Mochi Hollow.mp3',
    'starlight_grotto': 'Starlight Grotto Mochi Hollow.mp3',
    'dreamy_calm': 'Dreamy calm.mp3',
    # the four songs of Fractal Meadow (owner, 2026-12-26); they play there and nowhere else
    'floating_through_space': 'Floating Through Space.mp3',
    'mochi_in_space': 'Mochi in space.mp3',
    'fractal_mochi_memories': 'Fractal Mochi memories.mp3',
    'fractal_quiet_mochi_memories': 'Fractal Quiet mochi memories.mp3',
}
# The track list of the PC game (owner, 2026-12-25), from the folder "Mochi Hollow Music". The .wav files are bought (SYNERGY Sounds, docs/MUSIC_LICENSE.md); the .mp3 files are the owner's.
PC = {
    'endless_wandering': 'Endless Wandering.wav',
    'starlight_path': 'Starlight Path.wav',
    'long_dreaming_road': 'The Long Dreaming Road.wav',
    'weight_of_dunes': 'The Weight Of Dunes.wav',
    'veil_of_tomorrow': 'Veil of Tomorrow.wav',
    'calming_mochi': 'Calming Mochi.mp3',
    'mochi_meditation_time': 'Mochi meditation time.mp3',
    'mochi_reflections': 'Mochi reflections.mp3',
    'mochis_first_light': "Mochi's First Light.mp3",
    'sleepy_mochi_time': 'Sleepy Mochi time.mp3',
    'walking_around_mochi_town': 'Walking around Mochi Town.mp3',
    'drifting_beyond_time': 'Drifting Beyond Time.wav',
    'fragments_of_dawn': 'Fragments of Dawn.wav',
    'lonely_whispers': 'Lonely Whispers.wav',
    'lost_between_stars': 'Lost Between Stars.wav',
    'silent_loom': 'The Silent Loom.wav',
    'through_silent_valleys': 'Through Silent Valleys.wav',
    'cozy_quiet': 'Cozy Quiet.mp3',
    'deep_space_meditation': 'Deep Space Meditation.mp3',
    'drifting_through_the_fog': 'drifting through the fog.mp3',
    'mochi_town_night': 'Mochi town night time vibe.mp3',
}
SONGS.update(PC)
# Songs of the concert (owner, 2026-12-21): they play only during the concert, never in normal play. Kept outside the game's files until the concert is built, so that no release ships them unused.
CONCERT_OUT = Path(__file__).resolve().parent.parent.parent / 'work/music/concert'
CONCERT = {
    'wanna_trade': 'Wanna trade_ (1).mp3',
    'wanna_team_up': 'Wanna team up_ (1).mp3',
    'hours_played_1508': '1508 Hours Played.mp3',
    'lost_my_gba': 'Lost my GBA (1).mp3',
}
ANY_TIME = ('link', 'starlight_remix_1', 'starlight_remix_2', 'starlight_remix_3', 'new_game_remix', 'mochi_2', 'mochi_3', 'mochi_4', 'dreamy_calm', *PC)
# A long song gets a little less, so that no song is over 2 MB (tests/music.test.ts keeps watch).
RATE = {'petal_creek': '60k', 'floating_through_space': '56k', 'mochi_in_space': '60k', 'fractal_mochi_memories': '52k'}
TRIM = 'silenceremove=start_periods=1:start_threshold=-55dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-55dB:start_silence=0.2,areverse'

def make(ffmpeg, src, name, out=OUT, ios_only=False):
    if not src.exists(): return f'{name}: {src.name} is not in that folder, left as it is'
    run = lambda *a: subprocess.run([ffmpeg, '-hide_banner', '-y', *a], capture_output=True, text=True, encoding='utf-8', errors='replace')
    loud = float(re.findall(r'I:\s+(-?[\d.]+) LUFS', run('-i', str(src), '-vn', '-af', 'ebur128', '-f', 'null', '-').stderr)[-1])
    dst = out / f'{name}.ogg'; m4a = IOS / f'{name}.m4a'
    # the iPhone copy: AAC, the same trimming and loudness (songs for any time a little smaller, as with Opus)
    if out == OUT or ios_only:
        r = run('-i', str(src), '-map', '0:a', '-map_metadata', '-1', '-af', f'{TRIM},volume={TARGET - loud:.2f}dB', '-c:a', 'aac', '-ar', '48000', '-b:a', '72k' if name in ANY_TIME else '96k', '-movflags', '+faststart', '-fflags', '+bitexact', str(m4a))
        if r.returncode: raise SystemExit(r.stderr[-800:])
    if ios_only: return f'{name}: iPhone copy {m4a.stat().st_size / 1e6:.2f} MB'
    r = run('-i', str(src), '-map', '0:a', '-map_metadata', '-1', '-af', f'{TRIM},volume={TARGET - loud:.2f}dB', '-c:a', 'libopus', '-b:a', RATE.get(name, '48k' if name in ANY_TIME else '64k'), '-vbr', 'on', '-fflags', '+bitexact', str(dst))
    if r.returncode: raise SystemExit(r.stderr[-800:])
    return f'{name}: {src.stat().st_size / 1e6:.2f} MB -> {dst.stat().st_size / 1e6:.2f} MB, {loud} LUFS before'

def ios_copies(ffmpeg, folder):
    """Every sound of the game that has no .m4a copy in ios/audio yet gets one."""
    IOS.mkdir(parents=True, exist_ok=True); songs = {**SONGS, **CONCERT}; lines = []
    with ThreadPoolExecutor(4) as pool:
        lines += pool.map(lambda n: make(ffmpeg, folder / songs[n], n, OUT, True), [n for n in songs if (OUT / f'{n}.ogg').exists() and not (IOS / f'{n}.m4a').exists()])
    for ogg in sorted((ROOT / 'public/assets').rglob('*.ogg')):
        m4a = ROOT / 'ios/audio/assets' / ogg.relative_to(ROOT / 'public/assets').with_suffix('.m4a')
        if m4a.exists(): continue
        m4a.parent.mkdir(parents=True, exist_ok=True)
        r = subprocess.run([ffmpeg, '-hide_banner', '-y', '-i', str(ogg), '-map', '0:a', '-map_metadata', '-1', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', '-fflags', '+bitexact', str(m4a)], capture_output=True, text=True, encoding='utf-8', errors='replace')
        if r.returncode: raise SystemExit(r.stderr[-800:])
        lines.append(f'{ogg.name}: iPhone copy from the .ogg, {m4a.stat().st_size / 1e3:.0f} kB')
    return lines

if __name__ == '__main__':
    if 'ios' in sys.argv[3:]:
        for line in ios_copies(sys.argv[1], Path(sys.argv[2])): print(line, flush=True)
        raise SystemExit(0)
    OUT.mkdir(parents=True, exist_ok=True); IOS.mkdir(parents=True, exist_ok=True); CONCERT_OUT.mkdir(parents=True, exist_ok=True); only = set(sys.argv[3:]); jobs = ([] if 'concert' in sys.argv[3:] else [(n, f, OUT) for n, f in SONGS.items()]) + [(n, f, CONCERT_OUT) for n, f in CONCERT.items()]
    if only and only != {'concert'}: jobs = [j for j in jobs if j[0] in only]
    with ThreadPoolExecutor(4) as pool:
        for line in pool.map(lambda j: make(sys.argv[1], Path(sys.argv[2]) / j[1], j[0], j[2]), jobs): print(line, flush=True)
