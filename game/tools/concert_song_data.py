"""Listens to the concert's songs and writes what the show follows: public/assets/mochi_hollow/world/concert/songs.json.
  py -3.13 -I tools/concert_song_data.py <ffmpeg.exe> [work folder]
Per song, 20 values a second, one digit each:
  bass  0-9  loudness of the low end (the lights breathe with it)
  sing  0    nobody sings: Snow Baby's mouth and eyes stay still (owner, 2026-12-21)
        1-9  she sings, mouth from nearly closed to wide open
  hits  0    no drum, 1 kick, 2 snare or cymbal, 3 both: the drummer strikes on these (owner, 2026-12-21)
and sec (length) and bpm (tempo).
Two ways to know what is voice and what is band (each song says which one it used, in "from"):
  stems     the song was taken apart into voice, drums, bass and the rest (tools/concert_stems.py; files <song>_vocals and
            <song>_drums, .ogg or .wav, in work/music/concert_stems, or the owner's own exports under the same names). The mouth follows the voice
            track alone and the drummer the drum track alone: this is the one to trust.
  estimate  no such files: a lead voice sits in the middle of the stereo picture and does not repeat the way the backing does
            (REPET-SIM: the backing of a moment is the median of the moments most like it elsewhere in the song). Other instruments
            in the middle leak in, so the mouth can move where nobody sings."""
import json, os, subprocess, sys, wave
import numpy as np
from scipy.signal import stft
from scipy.ndimage import median_filter, uniform_filter1d, minimum_filter1d, maximum_filter1d
SR, HOP = 16000, 800
SONGS = ['wanna_trade', 'wanna_team_up', 'hours_played_1508', 'lost_my_gba', 'new_game_plus']   # the last one is the encore
MUSIC, OUT = 'public/assets/mochi_hollow/music', 'public/assets/mochi_hollow/world/concert/songs.json'
STEMS = os.environ.get('MH_STEMS', '../work/music/concert_stems')

def stem(ff, work, name, part):
    """One separated track of a song as 16 kHz mono, or None when the song was not taken apart."""
    src = next((p for p in (f'{STEMS}/{name}_{part}.ogg', f'{STEMS}/{name}_{part}.wav') if os.path.exists(p)), None)
    if not src: return None
    wav = f'{work}/{name}_{part}_16k.wav'; subprocess.run([ff, '-y', '-loglevel', 'error', '-i', src, '-ac', '1', '-ar', str(SR), wav], check=True)
    w = wave.open(wav); return np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
def loud(x):
    """Loudness of a track, 20 values a second."""
    n = len(x) // HOP; return np.sqrt((x[:n * HOP].reshape(n, HOP) ** 2).mean(1))

def load(ff, work, name):
    wav = f'{work}/{name}.wav'
    if not os.path.exists(wav): subprocess.run([ff, '-y', '-loglevel', 'error', '-i', f'{MUSIC}/{name}.ogg', '-ac', '2', '-ar', str(SR), wav], check=True)
    w = wave.open(wav); return np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).reshape(-1, 2).astype(np.float32) / 32768
def spec(x, n=1024, hop=HOP):
    f, _, Z = stft(x, SR, nperseg=n, noverlap=n - hop, boundary=None); return f, np.abs(Z).astype(np.float32)

def voice(a):
    M, S = (a[:, 0] + a[:, 1]) / 2, (a[:, 0] - a[:, 1]) / 2; f, AM = spec(M); _, AS = spec(S)
    C = np.maximum(AM - 1.2 * AS, 0)[(f >= 200) & (f <= 3800)]
    n = C.shape[1]; U = C / (np.linalg.norm(C, axis=0, keepdims=True) + 1e-9); sim = U.T @ U
    i = np.arange(n); sim[np.abs(i[:, None] - i[None, :]) < 40] = -1
    top = np.argpartition(-sim, 24, axis=1)[:, :24]; bg = np.empty_like(C)
    for k in range(n): bg[:, k] = np.median(C[:, top[k]], axis=1)
    fg = np.maximum(C - np.minimum(bg, C), 0); H, P = median_filter(fg, size=(1, 5)), median_filter(fg, size=(7, 1))
    return (fg * (H * H / (H * H + P * P + 1e-12))).sum(0)
def sing(v, up=0.38, down=0.24):
    """0 where nobody sings; 1-9 the mouth. A phrase must last half a second; a breath shorter than 0.4 s does not end it."""
    s = uniform_filter1d(v, 8); hi = np.percentile(s, 92); on = np.zeros(len(s), bool); live = False
    for i, x in enumerate(s): live = x > hi * (down if live else up); on[i] = live
    def runs(b):
        out, i = [], 0
        while i < len(b):
            j = i
            while j < len(b) and b[j] == b[i]: j += 1
            out.append((i, j, b[i])); i = j
        return out
    for i, j, val in runs(on):
        if not val and j - i < 8 and i > 0 and j < len(on): on[i:j] = True
    for i, j, val in runs(on):
        if val and j - i < 10: on[i:j] = False
    # the mouth opens on every syllable and closes between them: the voice against its own lowest and highest around that moment
    # (a smooth loudness kept the mouth half open through a whole line: the owner missed the mouth opening for the lyrics)
    # The lyrics are Japanese (owner): short, even syllables, about six a second, so the window is a third of a second
    lo, hi = uniform_filter1d(minimum_filter1d(v, 7), 3), uniform_filter1d(maximum_filter1d(v, 7), 3); local = uniform_filter1d(v, 40) + 1e-9
    shape = np.clip(0.8 * (v - lo) / (hi - lo + 1e-9) + 0.2 * np.clip(v / (1.6 * local), 0, 1), 0, 1)
    return ''.join(str(1 + int(round(8 * shape[i]))) if on[i] else '0' for i in range(len(on))), float(on.mean())

def drums(a):
    M = (a[:, 0] + a[:, 1]) / 2; f, A = spec(M, 512, 200); A = np.log1p(40 * A)   # 12.5 ms
    flux = lambda lo, hi: np.maximum(np.diff(A[(f >= lo) & (f < hi)], axis=1), 0).sum(0)
    def peaks(x, gap, k):
        m = uniform_filter1d(x, 40); out = []
        for i in range(1, len(x) - 1):
            if x[i] > k * m[i] + 0.25 * x.std() and x[i] >= x[i - 1] and x[i] > x[i + 1] and (not out or i - out[-1] >= gap): out.append(i)
        return out
    kick = flux(40, 160); return kick, peaks(kick, 12, 1.7), peaks(flux(1800, 7600), 12, 1.9)
def tempo(kick):
    x = kick - kick.mean(); best, bpm = -1, 100
    for b in np.arange(60, 180.01, 0.5):
        lag = 60 / b / 0.0125; i = int(lag); fr = lag - i
        if i + 1 >= len(x): continue
        c = sum(((1 - fr) * np.dot(x[:-(i * m) - 1], x[i * m:-1]) + fr * np.dot(x[:-(i * m) - 1], x[i * m + 1:])) / m for m in (1, 2, 4) if i * m + 1 < len(x))
        if c > best: best, bpm = c, b
    while bpm > 140: bpm /= 2   # the pace a body moves at, not the pace of the hi-hat
    return float(bpm)

if __name__ == '__main__':
    ff = sys.argv[1]; work = sys.argv[2] if len(sys.argv) > 2 else '../work/tmp_concert_songs'; os.makedirs(work, exist_ok=True); out = {}
    for name in SONGS:
        a = load(ff, work, name); sec = len(a) / SR; n = int(sec * 20)
        M = (a[:, 0] + a[:, 1]) / 2; f, A = spec(M); low = uniform_filter1d((A[(f >= 40) & (f < 150)] ** 2).sum(0) ** 0.5, 3); low = np.clip(low / np.percentile(low, 97), 0, 1)
        vox, drm = stem(ff, work, name, 'vocals'), stem(ff, work, name, 'drums'); src = 'stems' if vox is not None and drm is not None else 'estimate'
        # a voice track alone is silent where nobody sings, so a low bar is enough; the estimate needs a high one against the leak
        s, share = sing(loud(vox), 0.12, 0.06) if vox is not None else sing(voice(a))
        kick, pk, ps = drums(a if drm is None else np.stack([drm, drm], 1)); hits = [0] * n
        for t in pk: hits[min(n - 1, int(t * 0.0125 * 20))] |= 1
        for t in ps: hits[min(n - 1, int(t * 0.0125 * 20))] |= 2
        fit = lambda z: (z + '0' * n)[:n]; bpm = tempo(kick)
        out[name] = {'from': src, 'sec': round(sec, 1), 'bpm': bpm, 'bass': fit(''.join(str(int(round(9 * x))) for x in low)), 'sing': fit(s), 'hits': ''.join(map(str, hits))}
        print(f"{name} ({src}): {sec:.1f} s, tempo {bpm}, sung {share * 100:.0f} % of the time, {sum(1 for h in hits if h)} drum hits ({sum(1 for h in hits if h) / sec:.1f} a second)")
        print('   sings (one sign per second): ' + ''.join('#' if s[i:i + 20].count('0') < 10 else '.' for i in range(0, len(s), 20)))
    json.dump(out, open(OUT, 'w'), separators=(',', ':')); print(os.path.getsize(OUT), 'bytes')
