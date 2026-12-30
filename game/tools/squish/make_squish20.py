# Soft, cute gel and squish sounds to choose the touch sounds of Mochi Hollow from (owner, 2026-12-22). The first 22 were the first list;
# the owner chose 1, 3 and 21 (in the game as tap_drop.wav, tap_bubble.wav, tap_drip.wav) and asked for about 20 more like those: 23 to 44.
# Everything is made here from sine waves and filtered noise: no samples, no downloads.
#   py -3.13 -X utf8 -I make_squish20.py <folder>     writes squish_01_....wav ... and list.json
import sys, os, json, wave
import numpy as np
SR = 44100
def T(d): return np.arange(int(SR * d)) / SR
def osc(f, harm=()):
    ph = 2 * np.pi * np.cumsum(f) / SR; y = np.sin(ph)
    for m, a in harm: y = y + a * np.sin(m * ph)
    return y
def env(n, attack=0.004, decay=0.05, hold=0.0):
    x = np.arange(n) / SR; e = np.exp(-np.maximum(0, x - hold) / decay); k = max(1, int(SR * attack)); e[:k] *= 0.5 - 0.5 * np.cos(np.pi * np.arange(k) / k); return e
def tone(f, decay, attack=0.004, harm=(), hold=0.0): return osc(f, harm) * env(len(f), attack, decay, hold)
def rise(f0, f1, d, bend=1.5): x = T(d); return f0 + (f1 - f0) * (x / d) ** bend
def fall(f0, f1, d, tau): x = T(d); return f1 + (f0 - f1) * np.exp(-x / tau)
def drop(f0, f1, d=0.07, decay=0.02, bend=1.6): return tone(rise(f0, f1, d, bend), decay, 0.003)
def noise(d, seed): return np.random.default_rng(seed).standard_normal(int(SR * d))
def bandpass(x, fc, q):
    fc = np.broadcast_to(np.asarray(fc, dtype=float), x.shape); low = band = 0.0; out = np.empty(len(x))
    for i in range(len(x)):
        f = 2 * np.sin(np.pi * min(fc[i], SR / 6.5) / SR); high = x[i] - low - band / q; band += f * high; low += f * band; out[i] = band
    return out
def lowpass(x, fc, times=2):
    a = np.exp(-2 * np.pi * fc / SR)
    for _ in range(times):
        y = np.empty(len(x)); s = 0.0
        for i in range(len(x)): s = (1 - a) * x[i] + a * s; y[i] = s
        x = y
    return x
def at(y, delay): return np.concatenate([np.zeros(int(SR * delay)), y])
def mix(*parts):
    y = np.zeros(max(len(p) for p in parts))
    for p in parts: y[:len(p)] += p
    return y
def finish(y, tail=0.02):
    y = lowpass(y - y.mean(), 6500, 1); k = int(SR * tail); y[-k:] *= 0.5 + 0.5 * np.cos(np.pi * np.arange(k) / k); y[0] = 0
    y = y * (10 ** (-21 / 20) / np.sqrt((y ** 2).mean())); p = np.abs(y).max(); lim = 10 ** (-8 / 20)
    return y * (lim / p) if p > lim else y
def squelch(d, f0, f1, seed, q=3.0, decay=0.035):
    x = T(d); return bandpass(noise(d, seed), f1 + (f0 - f1) * np.exp(-x / (d * 0.35)), q) * env(len(x), 0.004, decay)
def vib(base, depth, rate, d, calm): x = T(d); return base + depth * np.exp(-x / calm) * np.sin(2 * np.pi * rate * x)

S = []
def add(name, about, y): S.append((name, about, finish(y)))
add('Water drop', 'A clear little drop: plip.', drop(480, 1350, 0.085, 0.024))
add('Deep bloop', 'A round, low bubble.', drop(200, 600, 0.14, 0.045, 1.3))
add('Double bubble', 'Two quick bubbles, the second higher.', mix(drop(600, 1200, 0.06, 0.018), at(drop(800, 1550, 0.06, 0.018) * 0.85, 0.085)))
add('Bubble pop', 'One tiny soft pop.', mix(tone(fall(1100, 650, 0.07, 0.006), 0.014, 0.002), bandpass(noise(0.02, 4), 2500, 2) * env(int(SR * 0.02), 0.002, 0.004) * 0.12))
add('Jelly boing', 'Jelly that jiggles and settles.', tone(vib(315, 70, 28, 0.22, 0.07), 0.07, 0.005, [(2, 0.15)]))
add('Wobbly pudding', 'Lower and slower: a pudding wobble.', tone(vib(190, 45, 17, 0.25, 0.1), 0.09, 0.006, [(2, 0.2), (3, 0.08)]))
add('Squelch', 'A wet little press of gel.', mix(squelch(0.11, 2600, 500, 7), tone(fall(150, 100, 0.08, 0.03), 0.03) * 0.5))
add('Squish and squeak', 'A press, then a tiny squeak.', mix(squelch(0.08, 2200, 600, 8) * 0.9, at(tone(fall(700, 1500, 0.07, 0.02), 0.022) * 0.5, 0.08)))
add('Gummy press', 'A soft, low thump of a gummy bear.', mix(tone(fall(170, 85, 0.11, 0.03), 0.035, 0.004, [(2, 0.3)]), lowpass(noise(0.008, 9), 3000) * 0.15))
add('Marshmallow pat', 'A soft pat: puff.', mix(lowpass(noise(0.08, 10), 1100) * env(int(SR * 0.08), 0.004, 0.022), tone(np.full(int(SR * 0.06), 240.0), 0.02) * 0.4))
add('Tiny kiss', 'A very small, high pip.', tone(rise(1500, 2300, 0.04, 1.0), 0.012, 0.002))
add('Rubber duck', 'A small toy squeak, kept soft.', lowpass(tone(np.concatenate([rise(600, 950, 0.05, 0.8), fall(950, 700, 0.08, 0.03)]), 0.03, 0.006, [(3, 0.28), (5, 0.1)], 0.05), 3500))
add('Pudding plop', 'Something soft that drops in: plop.', mix(tone(fall(520, 140, 0.13, 0.03), 0.05), at(bandpass(noise(0.05, 13), 1800, 2) * env(int(SR * 0.05), 0.003, 0.02) * 0.25, 0.01)))
add('Mochi stretch', 'A stretch upward, like pulling mochi.', tone(250 * 2 ** (T(0.19) / 0.19), 0.2, 0.02, [(2, 0.12)]) * np.linspace(1, 0.2, int(SR * 0.19)))
add('Slime', 'A thick, wet "shlup".', mix(bandpass(noise(0.16, 15), rise(500, 1500, 0.16, 1.0), 4), bandpass(noise(0.16, 16), rise(1100, 2600, 0.16, 1.0), 4) * 0.7) * env(int(SR * 0.16), 0.015, 0.05))
add('Kalimba plink', 'A bright little pluck.', mix(tone(np.full(int(SR * 0.2), 784.0), 0.06, 0.002), tone(np.full(int(SR * 0.2), 2352.0), 0.015, 0.002) * 0.3))
add('Wood tok', 'A short, dry knock on soft wood.', mix(tone(np.full(int(SR * 0.12), 523.0), 0.03, 0.002), tone(np.full(int(SR * 0.12), 2092.0), 0.008, 0.001) * 0.4))
add('Bubble trio', 'Three tiny bubbles going up.', mix(drop(520, 900, 0.055, 0.016), at(drop(650, 1100, 0.055, 0.016) * 0.9, 0.07), at(drop(780, 1350, 0.055, 0.016) * 0.8, 0.14)))
add('Soft boop', 'One plain, friendly boop.', tone(fall(620, 587, 0.1, 0.01), 0.03, 0.006, [(3, 0.11), (5, 0.04)]))
add('Squishy toy', 'Squeeze, then let go.', mix(tone(fall(760, 330, 0.07, 0.018), 0.03) + bandpass(noise(0.07, 20), 1500, 1.5) * env(int(SR * 0.07), 0.004, 0.02) * 0.2, at(tone(fall(330, 640, 0.11, 0.03), 0.035) * 0.7, 0.1)))
add('Drip with echo', 'A drop, and its small echo.', mix(drop(560, 1300, 0.07, 0.02), at(drop(560, 1300, 0.07, 0.02) * 0.35, 0.12)))
add('Bouncy boing', 'A soft ball that bounces twice.', mix(tone(fall(640, 420, 0.07, 0.03), 0.025), at(tone(fall(600, 420, 0.05, 0.02), 0.018) * 0.6, 0.09), at(tone(fall(560, 420, 0.04, 0.015), 0.014) * 0.35, 0.15)))

# ---- more like 1, 3 and 21: drops, bubbles and drips, some with a little gel in them
FIRST = len(S)
def tail(y, d): return np.concatenate([y, np.zeros(int(SR * d))])
add('Dew drop', 'Higher and shorter than the water drop.', drop(700, 1700, 0.06, 0.016))
add('Honey drop', 'Lower, slower and thicker.', tone(rise(330, 900, 0.12, 1.9), 0.038, 0.004, [(2, 0.1)]))
add('Jelly drop', 'A drop that ends in a tiny jiggle.', mix(drop(480, 1250, 0.08, 0.022), at(tone(vib(620, 60, 26, 0.12, 0.04), 0.035, 0.004) * 0.45, 0.06)))
add('Bubble pair, down', 'Two bubbles, the second lower.', mix(drop(820, 1500, 0.06, 0.018), at(drop(600, 1150, 0.06, 0.018) * 0.85, 0.085)))
add('Quick twin drops', 'Two drops close together.', mix(drop(560, 1250, 0.05, 0.014), at(drop(640, 1400, 0.05, 0.014) * 0.9, 0.055)))
add('Drip, two echoes', 'A drop and two echoes that fade.', mix(drop(520, 1200, 0.07, 0.02), at(drop(520, 1200, 0.07, 0.02) * 0.5, 0.1), at(drop(520, 1200, 0.07, 0.02) * 0.25, 0.2)))
add('Drop and squish', 'A drop into something soft.', mix(drop(500, 1300, 0.08, 0.022), at(squelch(0.07, 1800, 600, 29) * 0.35, 0.05)))
add('Gel plip', 'A drop that wobbles on its way up.', tone(rise(450, 1200, 0.1, 1.5) + 40 * np.sin(2 * np.pi * 35 * T(0.1)), 0.028, 0.003))
add('Pond plink', 'A drop that rings for a moment.', mix(drop(520, 1300, 0.07, 0.02), at(tone(np.full(int(SR * 0.12), 1300.0), 0.05, 0.004) * 0.3, 0.05)))
add('Raindrop on a leaf', 'A drop with the smallest tick.', mix(drop(600, 1500, 0.065, 0.016), bandpass(noise(0.012, 32), 3200, 2) * env(int(SR * 0.012), 0.001, 0.003) * 0.1))
add('Slow bubble', 'A big bubble that rises slowly.', drop(260, 900, 0.18, 0.06, 2.2))
add('Bubble and pop', 'A bubble, then its little pop.', mix(drop(380, 950, 0.1, 0.03), at(tone(fall(1200, 800, 0.04, 0.005), 0.01, 0.002) * 0.6, 0.11)))
add('Deep drip, echo', 'Like the drip with echo, but lower.', mix(drop(380, 950, 0.085, 0.026), at(drop(380, 950, 0.085, 0.026) * 0.35, 0.13)))
add('Sparkle drop', 'A drop with a little shimmer on top.', mix(drop(520, 1300, 0.08, 0.022), drop(1040, 2600, 0.08, 0.016) * 0.22))
add('Squishy bubble', 'Pressed in first, then it pops up.', tone(np.concatenate([fall(700, 480, 0.035, 0.012), rise(480, 1250, 0.075, 1.5)]), 0.03, 0.003))
add('Mochi plip', 'Short, soft and very round.', tone(rise(420, 820, 0.06, 1.2), 0.02, 0.006))
add('Soft low double', 'The double bubble, lower and softer.', mix(drop(380, 800, 0.07, 0.022), at(drop(500, 1000, 0.07, 0.022) * 0.85, 0.095)))
add('Drop duet', 'Two drops that sing together.', mix(drop(500, 1200, 0.075, 0.02), at(drop(750, 1800, 0.075, 0.018) * 0.7, 0.03)))
add('Long echo drip', 'A drop with three echoes.', mix(drop(540, 1250, 0.065, 0.018), at(drop(540, 1250, 0.065, 0.018) * 0.4, 0.09), at(drop(540, 1250, 0.065, 0.018) * 0.18, 0.18), at(drop(540, 1250, 0.065, 0.018) * 0.08, 0.27)))
add('Jelly bubble', 'A bubble with a jelly wobble after it.', mix(drop(350, 900, 0.09, 0.028), at(tone(vib(880, 50, 30, 0.1, 0.03), 0.03) * 0.4, 0.07)))
add('Gummy drop', 'A drop with a soft, low thump under it.', mix(drop(520, 1300, 0.075, 0.02), tone(fall(180, 95, 0.09, 0.03), 0.03, 0.004, [(2, 0.25)]) * 0.55))
add('Tiny double drip', 'Two very small, high drips.', mix(drop(900, 1900, 0.04, 0.011), at(drop(1000, 2100, 0.04, 0.011) * 0.8, 0.06)))
CHOSEN = {38: 'in the game: the default', 32: 'in the game', 30: 'in the game', 24: 'in the game', 23: 'in the game', 1: 'in the game', 3: 'in the game', 21: 'in the game'}

out = sys.argv[1]; os.makedirs(out, exist_ok=True); names = []
for i, (name, about, y) in enumerate(S, 1):
    f = 'squish_%02d_%s.wav' % (i, name.lower().replace(' ', '_')); w = wave.open(os.path.join(out, f), 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((np.clip(y, -1, 1) * 32767).astype('<i2').tobytes()); w.close(); names.append({'n': i, 'name': name, 'about': about, 'file': f, 'ms': round(1000 * len(y) / SR), 'more': i > FIRST, 'chosen': CHOSEN.get(i, '')})
    print('%2d %-18s %4d ms  peak %5.1f dB' % (i, name, 1000 * len(y) / SR, 20 * np.log10(np.abs(y).max())))
json.dump(names, open(os.path.join(out, 'list.json'), 'w'), indent=1)
