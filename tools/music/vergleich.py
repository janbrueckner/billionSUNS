"""billionSUNS – misst und vergleicht fertige Mischungen: Klangbalance, Dynamik, Einsätze, Löcher, Ähnlichkeit.

  python3 vergleich.py <stück.wav> [weitere.wav]
"""
import os
import sys
from concurrent.futures import ThreadPoolExecutor

import numpy as np
import soundfile as sf
from scipy.signal import stft

BAND = [30, 80, 200, 500, 1200, 3000, 7000, 16000]


def eins(p):
    x, sr = sf.read(p, dtype='float32', always_2d=True)
    m = x.mean(1)
    f, t, Z = stft(m, sr, nperseg=4096, noverlap=2048)
    P = np.abs(Z) ** 2
    b = np.array([P[(f >= a) & (f < e)].sum() for a, e in zip(BAND, BAND[1:])])
    b = 10 * np.log10(b / b.sum() + 1e-9)
    e = 20 * np.log10(np.sqrt([np.mean(m[i:i + sr] ** 2) for i in range(0, len(m) - sr, sr)]) + 1e-6)
    L = np.log1p(P[(f > 100) & (f < 6000)] * 1e7)
    fl = np.maximum(0, np.diff(L, axis=1)).mean(0)
    sp = (fl[1:-1] > fl[:-2]) & (fl[1:-1] >= fl[2:]) & (fl[1:-1] > np.median(fl) + 2.2 * np.median(np.abs(fl - np.median(fl))) + .05)
    chroma = np.zeros(12)
    for i in np.nonzero((f > 80) & (f < 2000))[0]:
        chroma[int(round(69 + 12 * np.log2(f[i] / 440))) % 12] += np.sqrt(P[i]).sum()
    seite = (x[:, 0] - x[:, 1]) / 2
    stillst = [f'{i // 60}:{i % 60:02d}' for i in range(5, len(e) - 12) if e[i] < e.max() - 38]
    return dict(p=os.path.basename(p)[:-4], b=b, dyn=np.percentile(e, 95) - np.percentile(e, 10), eins=sp.sum() / (len(m) / sr / 60),
                breite=10 * np.log10((seite ** 2).mean() / (m ** 2).mean()), chroma=chroma / np.linalg.norm(chroma), still=stillst,
                knack=float(np.abs(np.diff(m)).max()), schwer=float((f[:, None] * P).sum() / P.sum()))


if __name__ == '__main__':
    with ThreadPoolExecutor(2) as ex:
        r = list(ex.map(eins, sys.argv[1:]))
    print(f"{'Stück':14s} {'Dynamik':>7s} {'Eins./min':>9s} {'Breite':>6s} {'Schwerp.':>8s} {'Sprung':>6s} | " + ' '.join(f'{a:>5d}+' for a in BAND[:-1]))
    for q in r:
        print(f"{q['p']:14s} {q['dyn']:7.1f} {q['eins']:9.0f} {q['breite']:6.1f} {q['schwer']:8.0f} {q['knack']:6.2f} | " + ' '.join(f'{v:6.1f}' for v in q['b']), '| Löcher:', q['still'][:6])
