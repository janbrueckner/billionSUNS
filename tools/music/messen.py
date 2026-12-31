"""billionSUNS – Messen: Lautheit je Spur und Abschnitt, Bandbalance, Einsätze pro Minute, Seitenanteil.

  python3 messen.py spuren <midi/stück> <wav/stück>     Lautheit je Spur und Abschnitt (LUFS, ungefähr)
  python3 messen.py mix <datei> [<datei> …]             Kennwerte fertiger Mischungen
"""
import json
import os
import sys

import numpy as np
import soundfile as sf

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cine import loud  # noqa: E402

BANDS = [(20, 60), (60, 200), (200, 500), (500, 2000), (2000, 6000), (6000, 16000)]


def abschnitte(sc):
    spb = 60 / sc['bpm']
    m = [(b * spb, n) for b, n in sc['markers'] if ':' in n]
    return [(t, m[i + 1][0] if i + 1 < len(m) else sc['length_s'], n) for i, (t, n) in enumerate(m)]


def spuren(sdir, wdir):
    sc = json.load(open(os.path.join(sdir, 'score.json')))
    ab = abschnitte(sc)
    print(f"{'':8s}" + ''.join(f'{n[:9]:>10s}' for _, _, n in ab))
    print(f"{'ab':8s}" + ''.join(f'{int(t // 60)}:{int(t % 60):02d}'.rjust(10) for t, _, _ in ab))
    for f in sorted(os.listdir(wdir)):
        if not f.endswith('.wav'):
            continue
        x, sr = sf.read(os.path.join(wdir, f), dtype='float32', always_2d=True)
        v = [loud(x[int(a * sr):int(b * sr)]) if int(b * sr) <= len(x) + sr * 10 and int(a * sr) < len(x) - sr else -120 for a, b, _ in ab]
        print(f'{f[:-4]:8s}' + ''.join(f'{q:10.1f}' if q > -90 else f"{'·':>10s}" for q in v), f'  Spitze {np.abs(x).max():.2f}  {sr} Hz')


def mix(p):
    import librosa
    x, sr = sf.read(p, dtype='float32', always_2d=True)
    m = x.mean(1)
    S = np.abs(librosa.stft(m, n_fft=4096)) ** 2
    fr = librosa.fft_frequencies(sr=sr, n_fft=4096)
    tot = S.sum()
    bal = ' '.join(f'{a}-{b}:{10 * np.log10(S[(fr >= a) & (fr < b)].sum() / tot + 1e-12):.1f}' for a, b in BANDS)
    B = sr
    r = np.array([np.sqrt(np.mean(m[i:i + 3 * B] ** 2)) for i in range(0, len(m) - 3 * B, B)])
    db = 20 * np.log10(r + 1e-9)
    db = db[db > db.max() - 50]
    on = librosa.onset.onset_detect(y=m, sr=sr)
    side = np.mean(((x[:, 0] - x[:, 1]) / 2) ** 2) / (np.mean(m ** 2) + 1e-12)
    print(f'{os.path.basename(p)}: {len(m) / sr:.0f} s, {loud(x):.1f} LUFS, Dynamik {np.percentile(db, 97) - np.percentile(db, 5):.1f} dB, '
          f'{len(on) / (len(m) / sr) * 60:.0f} Einsätze/min, Seite {side:.2f}\n   {bal}')


if __name__ == '__main__':
    if sys.argv[1] == 'spuren':
        spuren(*sys.argv[2:4])
    else:
        for q in sys.argv[2:]:
            mix(q)
