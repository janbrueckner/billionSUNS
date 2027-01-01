"""billionSUNS – gemeinsame Mischung für die neu komponierten Stücke (ab 1.1.2027).

  python3 misch.py <render-ordner> <stück> <ausgabe.mp3>      z. B. heliopause
  python3 misch.py <render-ordner> <stück> auftraege          zeigt „spur zustand“ für einspielen.sh
  python3 misch.py <render-ordner> <stück> cello              prüft die Cello-Töne gegen die Akkorde

Das Stück-Modul liefert build(), SPUR, CELLO, extra(), RAUM und ABRISS. SPUR je Spur:
  z Zustand · lu Lautheit · pan · h1/h2 kleiner/großer Hall · kv Verlauf [(Schlag, Anteil)] · art 'ton' | 'streich'
  kreis Umlaufbahn (Schläge, Weite, Startwinkel 0–1) · lp Filterfahrt [(Schlag, Hz)] · hp Hz · echo (Schläge, Rückkopplung) · cent Umstimmung · hell/dunkel (Farbe bei 'streich')
  umkehr [(von, bis)] Abschnitte rückwärts · stand [(von, bis, ende)] Ton aus dem Abschnitt bis ende einfrieren
CELLO: (Schlag, Zustand, Taste, Beginn s, Ende s, Halbtöne, LUFS, Panorama) aus wav/phrasen, siehe phrasen.py.
"""
import hashlib
import importlib
import json
import os
import sys
from multiprocessing import Pool

import numpy as np
import soundfile as sf
from scipy.ndimage import uniform_filter1d
from scipy.signal import resample_poly

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from amb import farbe, filterfahrt, streicher, umstimmen  # noqa: E402
from cine import S, curve, eq, hp, loud, lp, pan_g  # noqa: E402
from misch5 import db, echo, hall, meister  # noqa: E402
from produce import read_wav  # noqa: E402
from score import chord  # noqa: E402
from sfz import SR  # noqa: E402

NAMEN = 'C C# D Eb E F F# G Ab A Bb B'.split()


# ---------------- eigene Klänge ----------------
def standbild(x, a, e, bis, seed=7):
    """Hält einen Ton an: 2 s lange Stücke aus x[a:e] in zufälliger Lage, alle 0,4 s eines, weich überblendet."""
    r = np.random.default_rng(seed)
    m, h = S(2.0), S(.4)
    w = np.hanning(m).astype(np.float32)[:, None]
    y = np.zeros_like(x)
    for t in range(e - m, bis, h):
        i = int(r.integers(a, max(a + 1, e - m)))
        k = min(m, len(x) - t)
        y[t:t + k] += x[i:i + k] * w[:k] * (.94 + .12 * r.random((1, 2), np.float32))
    ziel = np.sqrt((x[a:e] ** 2).mean()) / (np.sqrt((y[e:min(bis, e + S(8))] ** 2).mean()) + 1e-9)
    u = np.zeros((len(x), 1), np.float32)
    u[e - m // 2:e] = np.linspace(0, 1, e - (e - m // 2), dtype=np.float32)[:, None]
    u[e:] = 1
    return (x * np.cos(u * np.pi / 2) + y * np.float32(ziel) * np.sin(u * np.pi / 2)).astype(np.float32)


def wind(n, lage, staerke, seed=1):
    """Rauschen, das wie Sonnenwind an- und abschwillt. lage [(s, Hz)], staerke [(s, Anteil)]; links/rechts verschieden."""
    r = np.random.default_rng(seed)
    x = r.standard_normal((n, 2)).astype(np.float32)
    y = filterfahrt(hp(x, 120), lage, (.35, 11.3))
    t = np.arange(n) / SR
    boe = np.stack([.75 + .25 * np.sin(2 * np.pi * t / p + ph) for p, ph in ((13.7, 0), (17.9, 2))], 1).astype(np.float32)
    return y * boe * curve(n, staerke)[:, None]


def schlag(f0=62.0, f1=36.7, dauer=7.0, seed=2):
    """Tiefer, weicher Schlag mit langem Ausklang."""
    m = S(dauer)
    t = np.arange(m) / SR
    ph = 2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t / .09)) / SR
    y = (np.sin(ph) * np.exp(-t / 1.9) + .22 * np.sin(2 * ph) * np.exp(-t / .7)) * np.minimum(1, t / .006)
    rau = lp(np.random.default_rng(seed).standard_normal((m, 2)).astype(np.float32), 240, 4) * np.exp(-t / .35)[:, None]
    return (np.tanh(1.4 * y)[:, None] * .8 + rau * .9).astype(np.float32) * np.linspace(1, 0, m, dtype=np.float32)[:, None] ** .3


def grund(n, toene, seed=3):
    """Subbass-Grund aus leicht gegeneinander schwebenden Sinustönen: [(Hz, Anteil)]; tief, daher mit 1/12 Rate gerechnet"""
    q = 12
    m = n // q + 2
    t = np.arange(m) * q / SR
    r = np.random.default_rng(seed)
    y = np.zeros((m, 2))
    for f, g in toene:
        for d in (-.07, .09):
            for c in (0, 1):
                y[:, c] += g * np.sin(2 * np.pi * (f + d * (1 + c * .3)) * t + r.uniform(0, 6))
    return resample_poly(y, q, 1, axis=0)[:n].astype(np.float32)


def ping(f, dauer=5.0, tief=.35):
    """Funksignal: reiner Ton mit leisem zweiten Teilton, der im Ausklang minimal absinkt."""
    m = S(dauer)
    t = np.arange(m) / SR
    ph = 2 * np.pi * np.cumsum(f * (1 - .0025 * (1 - np.exp(-t / .8)))) / SR
    y = np.sin(ph) * np.exp(-t / 1.0) + tief * np.sin(2.003 * ph) * np.exp(-t / .25) + .3 * np.sin(.5 * ph) * np.exp(-t / 1.6)
    return (y * np.minimum(1, t / .012) * np.linspace(1, 0, m))[:, None].astype(np.float32) * np.ones((1, 2), np.float32)


def setzen(y, x, t, g=1.0, pan=0.0):
    i = S(t)
    x = x[:max(0, len(y) - i)]
    y[i:i + len(x)] += x * pan_g(pan) * np.float32(g)


# ---------------- Cello ----------------
def phrase(ordner, z, k, a, e, halb, lu):
    d, i = divmod(k - 42, 13)
    x, sr = sf.read(os.path.join(ordner, f'{z}_{d}.wav'), start=int((1 + i * 14 + a) * 48000), stop=int((1 + i * 14 + e) * 48000), dtype='float32', always_2d=True)
    r = 2 ** (halb / 12) * sr / SR
    x = umstimmen(x, r, int(len(x) / r))
    h = np.sqrt(np.maximum(uniform_filter1d((x ** 2).mean(1).astype(np.float64), S(.4)), 0)) + 1e-6
    x = x * ((h / np.sqrt((x ** 2).mean())) ** -.3).clip(.5, 1.6)[:, None].astype(np.float32)
    d = len(x) / SR
    x = x * curve(len(x), [(0, 0), (.25 if a < .3 else .7, 1), (d - min(2.2, d * .35), 1), (d, 0)])[:, None]
    x = eq(eq(hp(x, 60), 'shelf_hi', 4500, -3), 'peak', 300, -1.5, .9)
    return x * db(lu - loud(x))


def cello(rd, m, n, spb):
    y = np.zeros((n, 2), np.float32)
    for b, z, k, a, e, halb, lu, pan in m.CELLO:
        setzen(y, phrase(os.path.join(rd, 'wav/phrasen'), z, k, a, e, halb, lu), b * spb, 1, pan)
    return y


def cello_pruefen(rd, m, spb):
    """Welche Töne erklingen über welchem Akkord? Meldet Töne einen Halbton neben einem Akkordton."""
    ph = {(q['z'], q['k']): q for q in json.load(open(os.path.join(rd, 'wav/phrasen/phrasen.json')))}
    for b, z, k, a, e, halb, *_ in m.CELLO:
        r, txt = 2 ** (halb / 12), []
        for v, t0, t1 in ph[z, k]['seg']:
            t0, t1 = max(t0, a), min(t1, e - .8)
            if t1 - t0 < .4:
                continue
            p = (v + halb) % 12
            for s in sorted({m.akkord(b + (t - a) / r / spb) for t in np.arange(t0, t1, .25)}):
                _, pcs, bass = chord(s)
                reib = p not in pcs and any((p - q) % 12 == 1 for q in pcs)
                txt.append(f"{NAMEN[p]}{(v + halb) // 12 - 1}@{b + (t0 - a) / r / spb:.0f} über {s}{' !!' if reib else ''}")
        print(f'{b:6.1f} {z}/{k}:', ' | '.join(txt))


# ---------------- Spuren ----------------
def spur(a):
    rd, pid, k = a
    m = importlib.import_module(pid)
    q = dict(dict(pan=0, h1=.35, h2=.35, kv=[(0, 1)], art='ton', hp=40), **m.SPUR[k])
    spb = 60 / m.BPM
    n = S(m.ENDE * spb + 18)
    wav = os.path.join(rd, 'wav', pid)
    quelle = [f for f in os.listdir(wav) if f == k + '.wav' or (f[:-6] == k and f[-6] == '_')]
    zeit = [os.path.getmtime(os.path.join(wav, f)) for f in sorted(quelle)] + [m.ENDE]
    p = os.path.join(TMP, f"{pid}_{k}_{hashlib.md5(repr((sorted(q.items(), key=str), zeit)).encode()).hexdigest()[:10]}.npy")
    if os.path.exists(p):
        return k, p, q
    lies = lambda s: read_wav(os.path.join(wav, s + '.wav'), n)
    kv = curve(n, [(b * spb, v) for b, v in q['kv']]) if len(q['kv']) > 1 else np.full(n, q['kv'][0][1], np.float32)
    if q['art'] == 'streich':
        meta = json.load(open(os.path.join(rd, 'midi', pid, 'stimmen.json')))['stimmen'][k]
        x = hp(streicher(lambda s: lies(f'{k}_{s}'), meta, n, spb), max(60, q['hp']))
        x = farbe(x, kv, q.get('dunkel', 1500), q.get('hell', 5200))
        kv = np.where(kv > .002, 10 ** ((kv - 1) * 18 / 20) * np.minimum(1, kv / .08), 0).astype(np.float32)
    else:
        x = lies(k)
        if 'cent' in q:
            x = umstimmen(x, 2 ** (q['cent'] / 1200), n)
        x = np.pad(x[:n], ((0, max(0, n - len(x))), (0, 0)))
        for a, e, bis in q.get('stand', []):   # Ton einfrieren: Stücke aus (a, e) überlappen bis zum Schlag bis
            x = standbild(x, S(a * spb), S(e * spb), S(bis * spb))
        for a, e in q.get('umkehr', []):  # Abschnitt rückwärts: (von, bis) in Schlägen
            x[S(a * spb):S(e * spb)] = x[S(a * spb):S(e * spb)][::-1].copy()
        x = hp(x, q['hp'])
    if 'lp' in q:
        x = filterfahrt(x, [(b * spb, f) for b, f in q['lp']], (q.get('lfo', 0), 9.7))
    for e in q.get('eq', []):
        x = eq(x, *e)
    if 'echo' in q:
        x = x + echo(x, q['echo'][0] * spb, q['echo'][1])
    if 'kreis' in q:                     # Klang wandert auf einer Umlaufbahn: (Schläge je Umlauf, Weite, Startwinkel)
        w = 2 * np.pi * (np.arange(n) / SR / spb / q['kreis'][0] + q['kreis'][2])
        p_ = (np.sin(w) * q['kreis'][1] + 1) * np.pi / 4
        x = (x * .35 + x.mean(1, keepdims=True) * .65) * (np.stack([np.cos(p_), np.sin(p_)], 1) * 2 ** .5 * (.86 + .14 * np.cos(w))[:, None]).astype(np.float32)
    x = x * db(q['lu'] - loud(x)) * pan_g(q['pan']) * kv[:, None]
    np.save(p, x.astype(np.float32))
    return k, p, q


TMP = os.environ.setdefault('MISCH_TMP', os.path.join(os.environ.get('TMPDIR', '/tmp'), 'misch_bsuns'))


def pegel(x):
    """Effektivwert in dB, schnell"""
    return 10 * np.log10(float(np.vdot(x[::3], x[::3])) / (len(x) / 3) + 1e-12)


def main(rd, pid, aus):
    m = importlib.import_module(pid)
    spb = 60 / m.BPM
    if aus == 'auftraege':
        st = m.build()
        st.sichern(os.path.join(rd, 'midi', pid))
        for t in st.tracks:
            print(t, m.SPUR[t if t in m.SPUR else t[:-2]]['z'])
        return None
    if aus == 'cello':
        return cello_pruefen(rd, m, spb)
    os.makedirs(TMP, exist_ok=True)
    n = S(m.ENDE * spb + 18)
    mix, h1, h2 = (np.zeros((n, 2), np.float32) for _ in range(3))
    teile = {}

    def dazu(name, x, a1, a2):
        nonlocal mix, h1, h2
        mix += x
        h1 += x * np.float32(a1)
        h2 += x * np.float32(a2)
        teile[name] = [pegel(x[i:i + S(30)]) for i in range(0, n - S(20), S(30))]
    with Pool(3, maxtasksperchild=2) as pool:
        for k, p, q in pool.imap_unordered(spur, [(rd, pid, k) for k in m.SPUR]):
            dazu(k, np.load(p), q['h1'], q['h2'])
    if m.CELLO:
        dazu('CELLO', cello(rd, m, n, spb), *getattr(m, 'CELLO_HALL', (.35, .35)))
    for name, (x, a1, a2) in m.extra(n, spb).items():
        dazu(name, x, a1, a2)
    pts = [(0, 1)]                       # Abriss: das Trockene bricht ab, der Hall bleibt stehen
    for b0, b1 in getattr(m, 'ABRISS', []):
        pts += [(b0 * spb, 1), (b0 * spb + .06, 0), (b1 * spb - .02, 0), (b1 * spb, 1)]
    if len(pts) > 1:
        mix *= curve(n, pts)[:, None]
    (r1, r2, tief) = m.RAUM              # Nachhallzeiten und Hochpass im großen Raum
    with Pool(2) as pool:
        w1, w2 = pool.starmap(hall, [(h1, r1, .03, .9, 3, 120), (h2, r2, .05, 1.1, 5, tief)])
    out = hp(mix + (w1 + .8 * w2) * np.float32(.8), 26)
    mitte, seite = out.mean(1, keepdims=True), (out[:, :1] - out[:, 1:]) / 2
    seite = hp(seite, 120) * np.float32(.85)
    out = np.concatenate([mitte + seite, mitte - seite], 1)
    ende = np.nonzero(np.abs(out).max(1) > np.abs(out).max() * 1e-3)[0][-1]
    out = out[:min(n, ende + 2 * SR)]
    f = S(8)
    out[-f:] *= np.cos(np.linspace(0, np.pi / 2, f, dtype=np.float32))[:, None]
    out = meister(out)
    sf.write(aus[:-4] + '.wav', out, SR, subtype='PCM_16')
    with sf.SoundFile(aus, 'w', SR, 2, format='MP3', subtype='MPEG_LAYER_III') as o:
        o.title, o.artist = m.TITEL, 'billionSUNS'
        for i in range(0, len(out), SR * 10):
            o.write(out[i:i + SR * 10])
    s = len(out) / SR
    print(f'{aus}: {int(s) // 60}:{int(s) % 60:02d}, {loud(out):.1f} LUFS, Spitze {20 * np.log10(np.abs(out).max()):.1f} dBFS')
    print(f"{'je 30 s':10s}", ' '.join(f'{i // 2:2d}:{i % 2 * 3}0' for i in range(len(teile[next(iter(teile))]))))
    print(f"{'GESAMT':10s}", ' '.join(f'{pegel(out[i:i + S(30)]):5.0f}' for i in range(0, len(out) - S(8), S(30))))
    for k, v in teile.items():
        print(f'{k:10s}', ' '.join('    .' if x < -60 else f'{x:5.0f}' for x in v))


if __name__ == '__main__':
    main(*sys.argv[1:4])
