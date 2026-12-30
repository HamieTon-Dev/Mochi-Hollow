"""Takes the concert's songs apart into voice, drums, bass and the rest, so the show knows what is sung and what is played
(owner, 2026-12-21: "develop a system to make sure you know what audio is lyrics and the other track").
  py -3.13 -I tools/concert_stems.py <ffmpeg.exe> <folder with the demucs and torch packages> [songs...]
Writes work/music/concert_stems/<song>_vocals.ogg and <song>_drums.ogg (and _bass, _other), which tools/concert_song_data.py reads.
The separation model (htdemucs, Demucs 4) is fetched once from dl.fbaipublicfiles.com into <packages>/../sep_models. Nothing of this
ships in the game: only the numbers in songs.json do."""
import os, subprocess, sys
ff, pk = sys.argv[1], os.path.abspath(sys.argv[2]); sys.path.insert(0, pk); os.environ['TORCH_HOME'] = os.path.join(os.path.dirname(pk), 'sep_models')
import numpy as np, torch
from demucs.pretrained import get_model
from demucs.apply import apply_model
SONGS = sys.argv[3:] or ['wanna_trade', 'wanna_team_up', 'hours_played_1508', 'lost_my_gba', 'new_game_plus']
MUSIC, OUT = 'public/assets/mochi_hollow/music', '../work/music/concert_stems'
os.makedirs(OUT, exist_ok=True); torch.set_num_threads(max(1, (os.cpu_count() or 4) - 2))
model = get_model('htdemucs'); model.eval(); sr = model.samplerate
for name in SONGS:
    raw = subprocess.run([ff, '-loglevel', 'error', '-i', f'{MUSIC}/{name}.ogg', '-f', 'f32le', '-ac', '2', '-ar', str(sr), '-'], check=True, capture_output=True).stdout
    wav = torch.from_numpy(np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).T.copy()); ref = wav.mean(0); mean, std = ref.mean(), ref.std()
    with torch.no_grad(): parts = apply_model(model, ((wav - mean) / std)[None], shifts=1, split=True, overlap=0.25, progress=False)[0] * std + mean
    for src, x in zip(model.sources, parts):
        pcm = x.mean(0).clamp(-1, 1).numpy().astype(np.float32).tobytes()   # one channel is enough for loudness
        subprocess.run([ff, '-y', '-loglevel', 'error', '-f', 'f32le', '-ac', '1', '-ar', str(sr), '-i', '-', '-c:a', 'libvorbis', '-q:a', '3', f'{OUT}/{name}_{src}.ogg'], input=pcm, check=True)
    print(name, 'apart:', ', '.join(model.sources), f'({wav.shape[1] / sr:.0f} s)', flush=True)
