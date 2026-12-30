"""Ruhige Hintergrundmusik, selbst erzeugt: python3 musicgen.py <preset 0-19> <dauer_s> <out.wav>"""
import sys, wave
import numpy as np

SR = 44100
P, DUR, OUT = int(sys.argv[1]), float(sys.argv[2]), sys.argv[3]
rng = np.random.default_rng(1000 + P)

KEYS = [0, 2, 3, 5, 7, 9, 10, -2, 4, -3]            # Halbtöne von C
PROGS = [  # Stufen (0=I) als Akkord-Grundtöne + Art (M/m)
    [(0, 'M'), (7, 'M'), (9, 'm'), (5, 'M')],      # I V vi IV
    [(9, 'm'), (5, 'M'), (0, 'M'), (7, 'M')],      # vi IV I V
    [(0, 'M'), (9, 'm'), (5, 'M'), (7, 'M')],      # I vi IV V
    [(0, 'M'), (5, 'M'), (9, 'm'), (7, 'M')],      # I IV vi V
    [(2, 'm'), (7, 'M'), (0, 'M'), (9, 'm')],      # ii V I vi
    [(0, 'M'), (4, 'm'), (5, 'M'), (5, 'm')],      # I iii IV iv
    [(5, 'M'), (7, 'M'), (4, 'm'), (9, 'm')],      # IV V iii vi
    [(0, 'M'), (2, 'm'), (5, 'M'), (0, 'M')],      # I ii IV I
]
INSTR = ['piano', 'harp', 'bell', 'piano', 'pluck', 'harp', 'piano', 'bell', 'pluck', 'piano']
PATTERNS = [[0, 1, 2, 1], [0, 2, 1, 2], [0, 1, 2, 3, 2, 1], [0, 2, 3, 2], [0, 1, 2, 1, 3, 2, 1, 2], [0, None, 2, None]]

key = KEYS[P % 10]
prog = PROGS[(P * 3) % len(PROGS)]
instr = INSTR[(P * 7) % len(INSTR)]
pat = PATTERNS[(P * 5) % len(PATTERNS)]
bpm = [62, 66, 70, 58, 74, 64, 68, 60, 72, 56][(P * 3) % 10]
octave_shift = [0, 12, 0, -12, 0, 12, 0, 0, 12, 0][P % 10]
beat = 60 / bpm
bar = beat * 4
n = int((DUR + 4) * SR)
L = np.zeros(n); Rr = np.zeros(n)


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def tone(m, dur, kind, vel=1.0):
    t = np.arange(int(dur * SR)) / SR
    f = hz(m)
    if kind == 'pad':
        sig = sum(np.sin(2 * np.pi * f * (1 + d) * t + ph) for d, ph in [(0, 0), (0.003, 1.1), (-0.003, 2.3)])
        sig += 0.25 * sum(np.sin(2 * np.pi * 2 * f * (1 + d) * t) for d in [0.002, -0.002])
        env = np.minimum(1, t / 1.6) * np.minimum(1, (dur - t) / 1.8).clip(0, 1)
        return sig * env * 0.10 * vel
    if kind == 'bass':
        env = np.minimum(1, t / 0.08) * np.exp(-t / 2.2)
        return (np.sin(2 * np.pi * f * t) + 0.15 * np.sin(4 * np.pi * f * t)) * env * 0.22 * vel
    # Zupf-/Tasteninstrumente
    if kind == 'piano':
        hs, dec = [(1, 1), (2, .45), (3, .22), (4, .12), (5, .06)], 1.6
    elif kind == 'harp':
        hs, dec = [(1, 1), (2, .3), (3, .12), (4, .05)], 1.2
    elif kind == 'bell':
        hs, dec = [(1, 1), (2.76, .35), (5.4, .15), (2, .2)], 2.4
    else:  # pluck (Gitarre)
        hs, dec = [(1, 1), (2, .5), (3, .3), (4, .15), (6, .06)], 0.9
    sig = sum(a * np.sin(2 * np.pi * f * h * t) * np.exp(-t * h * 0.9 / dec) for h, a in hs)
    env = np.minimum(1, t / 0.006) * np.exp(-t / dec)
    return sig * env * 0.16 * vel


def add(sig, start, pan):
    i = int(start * SR)
    j = min(n, i + len(sig))
    if i >= n:
        return
    s = sig[:j - i]
    L[i:j] += s * (1 - pan) ** 0.5 * 1.2
    Rr[i:j] += s * (pan) ** 0.5 * 1.2


base = 60 + key + octave_shift
while base > 64:
    base -= 12
while base < 52:
    base += 12
t0 = 0.0
k = 0
while t0 < DUR + 1:
    root, q = prog[k % len(prog)]
    third = 3 if q == 'm' else 4
    chord = [base + root, base + root + third, base + root + 7, base + root + 12]
    # Fläche
    for m in [chord[0] - 12, chord[1], chord[2]]:
        add(tone(m, bar + 1.5, 'pad'), t0, 0.5 + rng.uniform(-.2, .2))
    add(tone(base + root - 24 + (12 if base + root - 24 < 36 else 0), bar, 'bass'), t0, 0.5)
    # Melodie-Arpeggio (setzt nach dem ersten Takt ein)
    if k >= 1:
        step = bar / len(pat) if len(pat) > 4 else beat
        for i, idx in enumerate(pat * (1 if len(pat) > 4 else 1)):
            if idx is None:
                continue
            tt = t0 + i * step + rng.uniform(0, 0.015)
            if tt > t0 + bar:
                break
            vel = 0.85 + rng.uniform(-.15, .1) - 0.15 * (i % 2)
            add(tone(chord[idx] + 12, 3.0, instr, vel), tt, 0.35 + 0.3 * rng.random())
        # gelegentlich eine Oberstimme
        if k % 2 == 1:
            add(tone(chord[rng.integers(1, 4)] + 24, 3.0, instr, 0.45), t0 + bar * 0.75, 0.6)
    t0 += bar
    k += 1

# Hall (Faltung mit abklingendem Rauschen)
ir_len = int(2.8 * SR)
tt = np.arange(ir_len) / SR
def ir():
    x = rng.standard_normal(ir_len) * np.exp(-tt / 0.9)
    x[:int(0.02 * SR)] = 0
    return x / np.sqrt((x ** 2).sum())
def conv(a, b):
    m = len(a) + len(b) - 1
    nf = 1 << (m - 1).bit_length()
    return np.fft.irfft(np.fft.rfft(a, nf) * np.fft.rfft(b, nf), nf)[:len(a)]
wl, wr = conv(L, ir()), conv(Rr, ir())
L = 0.62 * L + 0.55 * wl
Rr = 0.62 * Rr + 0.55 * wr

# weich machen (einfacher Tiefpass)
def lp(x, fc=5200):
    a = np.exp(-2 * np.pi * fc / SR)
    y = np.empty_like(x); acc = 0.0
    # vektorisiert über Blockfilter
    from itertools import accumulate  # noqa
    y = x.copy()
    for _ in range(1):
        y[1:] = (1 - a) * x[1:] + a * x[:-1]
    return y
L, Rr = lp(L), lp(Rr)

L, Rr = L[:int(DUR * SR)], Rr[:int(DUR * SR)]
tt = np.arange(len(L)) / SR
fade = np.minimum(1, tt / 1.5) * np.minimum(1, (DUR - tt) / 2.5).clip(0, 1)
L *= fade; Rr *= fade
peak = max(np.abs(L).max(), np.abs(Rr).max())
L, Rr = L / peak * 0.5, Rr / peak * 0.5
pcm = (np.stack([L, Rr], 1) * 32767).astype('<i2')
with wave.open(OUT, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print(OUT, key, instr, bpm, pat)
