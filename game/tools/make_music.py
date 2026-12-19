"""Songs for the game: cover art and tags removed, silent ends trimmed, same loudness, Opus 64 kbps.

usage: py -3.13 tools/make_music.py <ffmpeg.exe> <folder with the original mp3 files>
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
}
TRIM = 'silenceremove=start_periods=1:start_threshold=-55dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-55dB:start_silence=0.2,areverse'

def make(ffmpeg, src, name):
    run = lambda *a: subprocess.run([ffmpeg, '-hide_banner', '-y', *a], capture_output=True, text=True, encoding='utf-8', errors='replace')
    loud = float(re.findall(r'I:\s+(-?[\d.]+) LUFS', run('-i', str(src), '-vn', '-af', 'ebur128', '-f', 'null', '-').stderr)[-1])
    dst = OUT / f'{name}.ogg'
    r = run('-i', str(src), '-map', '0:a', '-map_metadata', '-1', '-af', f'{TRIM},volume={TARGET - loud:.2f}dB', '-c:a', 'libopus', '-b:a', '64k', '-vbr', 'on', '-fflags', '+bitexact', str(dst))
    if r.returncode: raise SystemExit(r.stderr[-800:])
    return f'{name}: {src.stat().st_size / 1e6:.2f} MB -> {dst.stat().st_size / 1e6:.2f} MB, {loud} LUFS before'

if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(3) as pool:
        for line in pool.map(lambda kv: make(sys.argv[1], Path(sys.argv[2]) / kv[1], kv[0]), SONGS.items()): print(line, flush=True)
