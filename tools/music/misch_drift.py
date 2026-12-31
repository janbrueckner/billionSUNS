"""billionSUNS – Mischung „Drift“ (20 Minuten).

  python3 misch_drift.py <render-ordner> <ausgabe.mp3>        Render-Ordner mit midi/ und wav/

Pegel und Räume folgen den ersten 20 Sekunden von „Erde“. Die Spuren werden in getrennten Prozessen bearbeitet.
"""
import hashlib
import json
import os
import sys
import tempfile
from multiprocessing import Pool

import numpy as np
import soundfile as sf

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from amb import farbe, filterfahrt, streicher, umstimmen  # noqa: E402
from cine import S, curve, eq, hp, loud, lp, pan_g  # noqa: E402
from drift import BRUCH, EBBE, ENDE, HEIM, LICHT, PULS, RUECK, RUECKKEHR, SCHALE_D, STILLE  # noqa: E402
from misch5 import db, echo, hall, meister  # noqa: E402
from produce import read_wav  # noqa: E402
from sfz import SR  # noqa: E402

SPB = 60 / 84
T = lambda b: b * SPB
N = S(T(ENDE) + 16)
# Lautheit, Panorama, Hall, großer Raum, Verlauf (Schlag, Anteil)
SPUR = dict(
    aggro=(-30.5, 0, .25, .25, [(0, 0), (10, 1), (BRUCH - 1, 1), (BRUCH, .7), (LICHT - 1.5, 1.15), (LICHT - 1.2, .1), (LICHT, 1.1), (EBBE, 1), (STILLE, .7), (HEIM, .9), (ENDE - 24, .7), (ENDE, 0)]),
    pad=(-33, 0, .4, .3, [(0, .25), (28, .8), (PULS, .9), (BRUCH - 1, .9), (BRUCH, .3), (BRUCH + 64, .8), (LICHT - 1.5, 1.1), (LICHT - 1.2, .1), (LICHT, 1.5), (EBBE, 1), (STILLE, .4), (HEIM, .7), (ENDE, 0)]),
    bass=(-30, 0, .03, 0, [(0, 1)]),
    metall=(-31, .25, .4, .38, [(0, .5), (42, 1), (BRUCH, 1), (BRUCH + 64, .7), (RUECKKEHR, .85), (LICHT, 1), (EBBE, .9), (ENDE, .7)]),
    metall2=(-36, -.4, .5, .7, [(0, 1)]),
    arp=(-34.5, -.3, .35, .25, [(PULS + 32, 0), (PULS + 80, 1), (BRUCH, 1), (RUECKKEHR, .1), (RUECKKEHR + 48, 1), (STILLE - 64, .8), (STILLE - 48, 0)]),
    felt=(-29, -.08, .4, .45, [(0, 1)]), rueck=(-32, 0, .42, .5, [(0, 1)]), schale=(-33.5, .1, .3, .5, [(0, 1)]),
    glas=(-39, .4, .4, .75, [(0, 1)]), tap=(-40, -.45, .3, .2, [(0, 1)]), knock=(-33.5, 0, .15, .1, [(0, 1)]),
    schimmer=(-34.5, .15, .5, .75, [(640, .2), (700, .6), (736, .55), (760, .3), (768, 0), (LICHT - 66, 0), (LICHT - 40, .35), (LICHT - 2, 1), (LICHT - 1, 0), (LICHT, .4), (LICHT + 24, .85), (LICHT + 100, .5), (LICHT + 134, 0), (STILLE + 38, 0), (STILLE + 54, .5), (HEIM + 4, 0)]),
    weite=(-32.5, -.12, .5, .55, [(LICHT - 66, 0), (LICHT - 40, .35), (LICHT - 2, 1), (LICHT - 1, 0), (LICHT, .5), (LICHT + 20, .85), (LICHT + 90, .5), (LICHT + 134, 0)]),
    chora=(-31, .06, .5, .6, [(STILLE - 3, 0), (STILLE + 2, .6), (STILLE + 34, .95), (STILLE + 58, .7), (HEIM + 2, 0), (ENDE - 68, 0), (ENDE - 58, .74), (ENDE - 30, .78), (ENDE - 2, 0)]),
    choru=(-34.5, -.2, .5, .65, [(STILLE - 3, 0), (STILLE + 4, .7), (STILLE + 40, .95), (HEIM - 4, .5), (HEIM + 4, 0), (ENDE - 68, 0), (ENDE - 56, .74), (ENDE - 28, .74), (ENDE - 2, 0)]),
    chorv=(-35.5, .24, .5, .65, [(STILLE - 3, 0), (STILLE + 8, .7), (STILLE + 40, .95), (HEIM - 4, .5), (HEIM + 4, 0)]))


def schlag(n, f0=62.0, f1=36.7, dauer=7.0):
    """Tiefer Schlag: Sinus fällt auf den Grundton, langer Ausklang, weicher Anschlag."""
    m = S(dauer)
    t = np.arange(m) / SR
    f = f1 + (f0 - f1) * np.exp(-t / .09)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 1.9) * np.minimum(1, t / .006)
    y += .22 * np.sin(4 * np.pi * np.cumsum(f) / SR) * np.exp(-t / .7)
    rau = lp(np.random.default_rng(2).standard_normal((m, 2)).astype(np.float32), 240, 4) * np.exp(-t / .35)[:, None]
    return (np.tanh(1.4 * y)[:, None] * .8 + rau * .9).astype(np.float32) * np.linspace(1, 0, m, dtype=np.float32)[:, None] ** .3


def spur(a):
    rd, k = a
    lu, pan, a1, a2, bogen = SPUR[k]
    # fertig bearbeitete Spuren aufheben: ändert sich nichts an Aufnahme und Einstellung, geht die nächste Mischung schnell
    quelle = [f for f in os.listdir(os.path.join(rd, 'wav/drift')) if f == k + '.wav' or f[:-6] == k]
    zeit = max(os.path.getmtime(os.path.join(rd, 'wav/drift', f)) for f in quelle)
    p = os.path.join(TMP, f"{k}_{hashlib.md5(repr((SPUR[k], zeit)).encode()).hexdigest()[:10]}.npy")
    if os.path.exists(p):
        return k, p, a1, a2
    wav = os.path.join(rd, 'wav/drift')
    lies = lambda q, m=N: read_wav(os.path.join(wav, q + '.wav'), m)
    kv = curve(N, [(T(b), v) for b, v in bogen]) if len(bogen) > 1 else np.ones(N, np.float32)
    if k in ('schimmer', 'weite', 'chora', 'choru', 'chorv'):
        meta = json.load(open(os.path.join(rd, 'midi/drift/stimmen.json')))['stimmen'][k]
        x = hp(streicher(lambda sp: lies(f'{k}_{sp}'), meta, N, SPB), 90)
        x = farbe(x * db(lu + 3 - loud(x)), kv, *((2200, 6500) if k[:4] == 'chor' else ())) * np.where(kv > .002, 10 ** ((kv - 1) * 18 / 20) * np.minimum(1, kv / .08), 0)[:, None].astype(np.float32)
        x = x * pan_g(pan)
    else:
        if k == 'rueck':
            x = lies(k, S(T(RUECK) + 12))
            x = hp(x[:S(T(RUECK))][::-1][:N].copy(), 150)
        elif k == 'schale':
            x = umstimmen(lies(k), SCHALE_D, N)
        else:
            x = lies(k)
        x = np.pad(x[:N], ((0, max(0, N - len(x))), (0, 0)))
        if k == 'aggro':
            fc = [(0, 150), (T(31), 420), (T(110), 330), (T(PULS), 560), (T(400), 420), (T(BRUCH - 2), 800), (T(BRUCH), 170), (T(690), 330), (T(RUECKKEHR), 420),
                  (T(LICHT - 96), 700), (T(LICHT - 2), 3000), (T(LICHT), 1500), (T(EBBE), 700), (T(STILLE - 1), 480), (T(STILLE), 200), (T(HEIM), 420), (T(ENDE), 150)]
            x = eq(hp(filterfahrt(x, fc, (.45, 7 * SPB)), 34), 'shelf_lo', 75, -6)
        elif k == 'pad':
            x = filterfahrt(x, [(0, 500), (T(PULS), 850), (T(BRUCH), 480), (T(RUECKKEHR), 800), (T(LICHT - 2), 2200), (T(EBBE), 1100), (T(ENDE), 450)])
        elif k.startswith('metall'):
            x = eq(hp(x, 220), 'shelf_hi', 3500, -6)
            x = x + echo(x, (.75 if k == 'metall' else 1.25) * SPB, .55 if k == 'metall' else .62)
        elif k == 'glas':
            x = lp(x, 4500)
            x = x + echo(x, 1.25 * SPB, .6)
        elif k == 'tap':
            x = hp(x, 300)
        elif k == 'knock':
            x = lp(x, 900)
        x = x * db(lu - loud(x)) * pan_g(pan) * kv[:, None]
    np.save(p, x.astype(np.float32))
    return k, p, a1, a2


TMP = os.environ.setdefault('DRIFT_TMP', tempfile.mkdtemp())


def main(rd, aus):
    mix, h1, h2 = (np.zeros((N, 2), np.float32) for _ in range(3))
    with Pool(5) as pool:
        for k, p, a1, a2 in pool.imap_unordered(spur, [(rd, k) for k in SPUR]):
            x = np.load(p, mmap_mode='r')
            for i in range(0, N, SR * 60):
                q = np.asarray(x[i:i + SR * 60])
                mix[i:i + len(q)] += q
                h1[i:i + len(q)] += q * np.float32(a1)
                h2[i:i + len(q)] += q * np.float32(a2)
            del x
            print('  +', k, flush=True)
    # Einschnitte: das Trockene bricht ab, nur der Hall steht noch
    bruch = curve(N, [(0, 1), (T(BRUCH - 2), 1), (T(BRUCH - 2) + .05, 0), (T(BRUCH) - .02, 0), (T(BRUCH), 1)])
    y = schlag(N)
    for b, g, f in ((BRUCH, .17, 1), (LICHT, .20, 1), (STILLE, .14, 1)):
        i = S(T(b))
        mix[i:i + len(y)] += y * g
        h1[i:i + len(y)] += y * g * .15
        h2[i:i + len(y)] += y * g * .5
    mix *= bruch[:, None]
    with Pool(2) as pool:
        w1, w2 = pool.starmap(hall, [(h1, 2.8, .03, .9, 3, 120), (h2, 8.0, .05, 1.1, 5, 160)])
    out = hp(mix + (w1 + .8 * w2) * np.float32(.8), 26)
    mitte, seite = out.mean(1, keepdims=True), (out[:, :1] - out[:, 1:]) / 2
    out = np.concatenate([mitte + (s := hp(seite, 120) * np.float32(.85)), mitte - s], 1)
    ende = np.nonzero(np.abs(out).max(1) > np.abs(out).max() * 1e-3)[0][-1]      # Stille am Schluss weg
    out = out[:min(N, ende + 2 * SR)]
    f = S(9)
    out[-f:] *= np.cos(np.linspace(0, np.pi / 2, f, dtype=np.float32))[:, None]
    out = meister(out)
    sf.write(aus[:-4] + '.wav', out, SR, subtype='PCM_16')
    with sf.SoundFile(aus, 'w', SR, 2, format='MP3', subtype='MPEG_LAYER_III') as o:
        o.title, o.artist = 'Drift', 'billionSUNS'
        for i in range(0, len(out), SR * 10):
            o.write(out[i:i + SR * 10])
    print(f'{aus}: {len(out) / SR / 60:.1f} min, {loud(out):.1f} LUFS, Spitze {20 * np.log10(np.abs(out).max()):.1f} dBFS')
    print('Lautheit je Minute:', ' '.join(f'{loud(out[i:i + SR * 60]):.0f}' for i in range(0, len(out) - SR * 20, SR * 60)))


if __name__ == '__main__':
    main(*sys.argv[1:3])
