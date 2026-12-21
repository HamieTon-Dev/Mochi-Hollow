"""Songs for the game: cover art and tags removed, silent ends trimmed, same loudness, Opus 64 kbps (any-time songs 48 kbps: there are many of them).

usage: py -3.13 tools/make_music.py <ffmpeg.exe> <folder with the original mp3 files> [concert | names]     (concert: only the songs of the concert; names: only these; needs an ffmpeg with libopus)
The originals are not kept in the repository. Track rules: src/data/music.ts
"""
import re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / 'public/assets/mochi_hollow/music'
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
}
# Songs of the concert (owner, 2026-12-21): they play only during the concert, never in normal play. Kept outside the game's files until the concert is built, so that no release ships them unused.
CONCERT_OUT = Path(__file__).resolve().parent.parent.parent / 'work/music/concert'
CONCERT = {
    'wanna_trade': 'Wanna trade_ (1).mp3',
    'wanna_team_up': 'Wanna team up_ (1).mp3',
    'hours_played_1508': '1508 Hours Played.mp3',
    'lost_my_gba': 'Lost my GBA (1).mp3',
}
ANY_TIME = ('link', 'starlight_remix_1', 'starlight_remix_2', 'starlight_remix_3', 'new_game_remix', 'mochi_2', 'mochi_3', 'mochi_4')
TRIM = 'silenceremove=start_periods=1:start_threshold=-55dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-55dB:start_silence=0.2,areverse'

def make(ffmpeg, src, name, out=OUT):
    if not src.exists(): return f'{name}: {src.name} is not in that folder, left as it is'
    run = lambda *a: subprocess.run([ffmpeg, '-hide_banner', '-y', *a], capture_output=True, text=True, encoding='utf-8', errors='replace')
    loud = float(re.findall(r'I:\s+(-?[\d.]+) LUFS', run('-i', str(src), '-vn', '-af', 'ebur128', '-f', 'null', '-').stderr)[-1])
    dst = out / f'{name}.ogg'
    r = run('-i', str(src), '-map', '0:a', '-map_metadata', '-1', '-af', f'{TRIM},volume={TARGET - loud:.2f}dB', '-c:a', 'libopus', '-b:a', '48k' if name in ANY_TIME else '64k', '-vbr', 'on', '-fflags', '+bitexact', str(dst))
    if r.returncode: raise SystemExit(r.stderr[-800:])
    return f'{name}: {src.stat().st_size / 1e6:.2f} MB -> {dst.stat().st_size / 1e6:.2f} MB, {loud} LUFS before'

if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True); CONCERT_OUT.mkdir(parents=True, exist_ok=True); only = set(sys.argv[3:]); jobs = ([] if 'concert' in sys.argv[3:] else [(n, f, OUT) for n, f in SONGS.items()]) + [(n, f, CONCERT_OUT) for n, f in CONCERT.items()]
    if only and only != {'concert'}: jobs = [j for j in jobs if j[0] in only]
    with ThreadPoolExecutor(4) as pool:
        for line in pool.map(lambda j: make(sys.argv[1], Path(sys.argv[2]) / j[1], j[0], j[2]), jobs): print(line, flush=True)
