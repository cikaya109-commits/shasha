"""Ruhige Hintergrundmusik im arabischen Stil (Maqam), selbst erzeugt, ohne Schlagzeug.
python3 musicgen.py <preset 0-19> <dauer_s> <out.wav>"""
import sys, wave
import numpy as np

SR = 44100
P, DUR, OUT = int(sys.argv[1]), float(sys.argv[2]), sys.argv[3]
rng = np.random.default_rng(2000 + P)

# Maqamat als Stufen in Halbtönen (mit Vierteltönen, .5)
MAQAM = {
    'hijaz':    [0, 1, 4, 5, 7, 8, 10, 12],
    'bayati':   [0, 1.5, 3, 5, 7, 8, 10, 12],
    'nahawand': [0, 2, 3, 5, 7, 8, 11, 12],
    'kurd':     [0, 1, 3, 5, 7, 8, 10, 12],
    'rast':     [0, 2, 3.5, 5, 7, 9, 10.5, 12],
    'saba':     [0, 1.5, 3, 4, 7, 8, 10, 12],
    'ajam':     [0, 2, 4, 5, 7, 9, 11, 12],
}
NAMES = ['hijaz', 'bayati', 'nahawand', 'kurd', 'rast', 'saba', 'ajam']
LEADS = ['ney', 'oud', 'qanun', 'ney', 'oud']
maq = NAMES[P % 7]
lead = LEADS[(P * 3) % 5]
second = ['qanun', 'oud', 'ney'][(P + 1) % 3]
tonic = 50 + [0, 2, -1, 3, 1, -2, 4, 0, 2, -3][P % 10]   # um D3
pulse = [0.62, 0.7, 0.56, 0.66, 0.74, 0.6, 0.68][P % 7]  # Grundschlag in s (langsam)
scale = MAQAM[maq]

n = int((DUR + 4) * SR)
L = np.zeros(n); Rr = np.zeros(n)


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def deg(i):
    """Stufe i (auch negativ/über Oktave) -> Midi-Tonhöhe"""
    o, s = divmod(i, 7)
    return tonic + 12 + 12 * o + scale[s]


def voice(m, dur, kind, vel=1.0, bend_from=None):
    t = np.arange(int(dur * SR)) / SR
    f0 = hz(m)
    if bend_from is not None:  # Gleiten in den Ton (typische Verzierung)
        f = f0 * 2 ** ((bend_from - m) / 12 * np.exp(-t / 0.08))
    else:
        f = np.full_like(t, f0)
    if kind == 'ney':
        vib = 1 + 0.006 * np.sin(2 * np.pi * 5.2 * t) * np.minimum(1, t / 0.6)
        ph = 2 * np.pi * np.cumsum(f * vib) / SR
        sig = np.sin(ph) + 0.18 * np.sin(2 * ph) + 0.06 * np.sin(3 * ph)
        noise = rng.standard_normal(len(t))
        noise = np.convolve(noise, np.ones(30) / 30, 'same') * 0.35
        env = np.minimum(1, t / 0.18) * np.minimum(1, (dur - t) / 0.35).clip(0, 1)
        return (sig + noise) * env * 0.16 * vel
    ph = 2 * np.pi * np.cumsum(f) / SR
    if kind == 'oud':
        hs, dec = [(1, 1), (2, .6), (3, .35), (4, .2), (5, .1)], 0.55
    elif kind == 'qanun':
        hs, dec = [(1, 1), (2, .4), (3, .25), (4, .12), (6, .05)], 0.9
    else:  # drone
        sig = np.sin(ph) + 0.5 * np.sin(1.5 * ph) * 0 + 0.3 * np.sin(2 * ph) + 0.12 * np.sin(3 * ph)
        env = np.minimum(1, t / 2.5) * np.minimum(1, (dur - t) / 2.5).clip(0, 1)
        return sig * env * 0.09 * vel
    sig = sum(a * np.sin(h * ph) * np.exp(-t * h * 0.7 / dec) for h, a in hs)
    env = np.minimum(1, t / 0.004) * np.exp(-t / dec)
    return sig * env * 0.2 * vel


def add(sig, start, pan):
    i = int(start * SR)
    if i >= n:
        return
    j = min(n, i + len(sig))
    s = sig[:j - i]
    L[i:j] += s * (1 - pan) ** 0.5
    Rr[i:j] += s * pan ** 0.5


# Grundton-Teppich (Tonika + Quinte), wechselt sanft
seg = 9.0
t0 = 0.0
while t0 < DUR + 2:
    add(voice(tonic, seg + 3, 'drone', 1.0), t0, 0.45)
    add(voice(tonic + 7, seg + 3, 'drone', 0.55), t0 + 0.5, 0.55)
    add(voice(tonic - 12, seg + 3, 'drone', 0.6), t0, 0.5)
    t0 += seg

# Melodie: ruhige Phrasen um die Tonika, mit Pausen und Verzierungen
t = 1.5 if lead != 'ney' else 1.0
pos = 0
phrase = 0
while t < DUR - 2.5:
    length = int(rng.integers(4, 8))
    goal = 0 if phrase % 2 == 1 else int(rng.choice([2, 4, 3]))
    for k in range(length):
        # Schritt meist ±1, manchmal Sprung, zum Ziel hin
        if k == length - 1:
            pos = goal
        else:
            pos += int(rng.choice([-1, 1, 1, -1, 2, -2, 0], p=[.28, .3, 0, 0, .12, .1, .2]))
            pos = int(np.clip(pos, -2, 7))
        dur = pulse * float(rng.choice([1, 1, 2, 1.5, 3])) * (2 if k == length - 1 else 1)
        m = deg(pos)
        if lead == 'ney':
            add(voice(m, dur + 0.25, 'ney', 0.9, bend_from=m - 1 if rng.random() < .3 else None), t, 0.5)
        elif lead == 'oud':
            add(voice(m - 12, dur + 1.2, 'oud', 0.9), t, 0.45)
            if dur >= 2 * pulse:  # Tremolo/Wiederholung typisch für Oud
                add(voice(m - 12, 1.0, 'oud', 0.45), t + pulse, 0.45)
        else:
            add(voice(m, dur + 1.5, 'qanun', 0.85), t, 0.55)
            if rng.random() < .35:  # kleiner Vorschlag
                add(voice(deg(pos + 1), 0.6, 'qanun', 0.35), t - 0.09, 0.55)
        t += dur
    # Antwort einer zweiten Stimme, leise, eine Oktave tiefer
    if phrase % 2 == 1 and t < DUR - 4:
        for k, step in enumerate([0, 2, 1, 0]):
            add(voice(deg(step) - 12, pulse * 2 + 1, second if second != 'ney' else 'qanun', 0.4), t + k * pulse, 0.35)
    t += pulse * float(rng.choice([2, 3, 4]))  # Atempause
    phrase += 1

# Hall
ir_len = int(3.2 * SR)
tt = np.arange(ir_len) / SR
def ir():
    x = rng.standard_normal(ir_len) * np.exp(-tt / 1.1)
    x[:int(0.03 * SR)] = 0
    return x / np.sqrt((x ** 2).sum())
def conv(a, b):
    m = len(a) + len(b) - 1
    nf = 1 << (m - 1).bit_length()
    return np.fft.irfft(np.fft.rfft(a, nf) * np.fft.rfft(b, nf), nf)[:len(a)]
L, Rr = 0.6 * L + 0.6 * conv(L, ir()), 0.6 * Rr + 0.6 * conv(Rr, ir())

# sanfter Tiefpass (zweimal einpolig)
for _ in range(2):
    a = np.exp(-2 * np.pi * 4200 / SR)
    for x in (L, Rr):
        x[1:] = (1 - a) * x[1:] + a * x[:-1]

L, Rr = L[:int(DUR * SR)], Rr[:int(DUR * SR)]
tt = np.arange(len(L)) / SR
fade = np.minimum(1, tt / 1.5) * np.minimum(1, (DUR - tt) / 2.5).clip(0, 1)
L *= fade; Rr *= fade
peak = max(np.abs(L).max(), np.abs(Rr).max())
L, Rr = L / peak * 0.45, Rr / peak * 0.45
pcm = (np.stack([L, Rr], 1) * 32767).astype('<i2')
with wave.open(OUT, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print(OUT, maq, lead, second, tonic, pulse)
