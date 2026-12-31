"""billionSUNS – Mischung „Erde“ Fassung 6.

  python3 misch6.py <render-ordner> <synth3.wav> <ausgabe.mp3> [cello.wav|ohne|alt]     Render-Ordner mit midi/ und wav/

cello.wav: fertige Cellostimme (Stereo, 44,1 kHz, ab Schlag 0) als Ersatz für das alte Cello. Ist ERDE_BASIS
gesetzt, liegt die Mischung ohne Cello dort als Zwischenstand, weitere Celli gehen dann schnell.

Anfang: Elektronik aus Fassung 5. Absturz und Steigerung: Orchester der Fassung 4 mit den Synthesizern der
Fassung 3 (synth3.py). Alle übrigen Streicher neu (amb.py).
"""
import json
import os
import sys
from concurrent.futures import ThreadPoolExecutor

import numpy as np
import soundfile as sf

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from amb import farbe, filterfahrt, streicher, umstimmen  # noqa: E402
from cine import S, curve, eq, hp, loud, lp, pan_g  # noqa: E402
from erde6 import CODA, ENDE, R0, R1, R2, RUECK, SCHALE_A, SCHLUSS  # noqa: E402
from misch5 import ELEK4, G4, db, echo, hall, meister  # noqa: E402
from misch5 import VOR  # noqa: E402
from erde5 import RUECK as RUECK5, STIMM  # noqa: E402
from produce import read_wav  # noqa: E402
from sfz import SR  # noqa: E402

SPB = 60 / 84
T = lambda b: b * SPB
# Streicher: Pegel (LU), Panorama, Hall, großer Raum, Dynamikbogen (Schlag, 0…1)
STR = dict(
    tief=(-30, 0, .3, .25, [(64, .15), (96, .4), (150, .5), (160, 0), (R0 - 2, 0), (R0 + 4, .6), (R1 + 16, .75), (R2, .5), (CODA, .35), (SCHLUSS, .3), (ENDE, .1)]),
    mitte=(-33.5, -.12, .45, .4, [(96, .12), (128, .35), (152, .4), (160, 0), (R0 - 2, 0), (R0 + 6, .5), (R1 + 16, .7), (R2 + 4, .4), (CODA + 8, .25), (SCHLUSS, .2), (ENDE, 0)]),
    hoch=(-34, .14, .45, .45, [(64, 0), (96, .2), (128, .4), (152, .45), (160, 0), (R0 - 2, 0), (R0 + 6, .45), (R1 + 16, .7), (R2 + 16, .3), (CODA, 0)]),
    geige=(-31, -.15, .45, .5, [(80, .05), (96, .25), (112, .42), (128, .4), (144, .5), (158, .15), (162, 0), (R0 + 14, 0), (R0 + 24, .5), (R1, .6), (R1 + 20, .85), (R2, .5), (R2 + 28, 0)]),
    cello=(-31.5, .2, .4, .35, [(R1 - 1, .1), (R1 + 18, .6), (R2, .65), (R2 + 16, .75), (CODA, .5), (CODA + 16, 0)]),
    schimmer=(-38, 0, .5, .7, [(R1, .2), (R1 + 20, .8), (R2 + 8, 0)]))
# Elektronik ab der Befreiung: Pegel, Panorama, Hall, Raum
ELK = dict(felt=(-28, -.08, .38, .35), metall=(-32, .25, .4, .4), arp=(-35.5, -.3, .3, .2), aggro=(-32, 0, .25, .2), pad=(-32, 0, .4, .3),
           bass=(-29.5, 0, .03, 0), tap=(-40, -.45, .25, .15), knock=(-34, 0, .12, .05), glas=(-40, .4, .4, .7), schale=(-34, .1, .3, .5), rueck=(-34, 0, .4, .5))


def main(rd, syn3, aus, cello='alt'):
    p5, p6, p4 = (os.path.join(rd, 'wav', x) for x in ('erde5_vorn', 'erde6', 'erde'))
    meta = json.load(open(os.path.join(rd, 'midi/erde6/stimmen.json')))['stimmen']
    n = S(T(ENDE) + 14)
    nv = S(T(160) + 12)
    mix, h1, h2 = (np.zeros((n, 2), np.float32) for _ in range(3))

    def dazu(y, a1, a2, i0=0):
        m = min(len(y), n - i0)
        mix[i0:i0 + m] += y[:m]
        h1[i0:i0 + m] += y[:m] * np.float32(a1)
        h2[i0:i0 + m] += y[:m] * np.float32(a2)

    lies = lambda p, k, m: read_wav(os.path.join(p, k + '.wav'), m)
    basis = os.environ.get('ERDE_BASIS')
    fertig = basis and os.path.exists(os.path.join(basis, 'h2.npy'))
    def streich(k):
        lu, pan, a1, a2, bogen = STR[k]
        dyn = curve(n, [(T(b), v) for b, v in bogen])
        y = streicher(lambda s: lies(p6, f'{k}_{s}', n), meta[k], n, SPB)
        if k != 'tief':
            y = hp(y, 90)
        y = y * db(lu + 3 - loud(y)) * pan_g(pan)
        # Dynamik 0…1 entspricht −26…0 dB; die Farbe geht mit
        return farbe(y, dyn) * np.where(dyn > .002, 10 ** ((dyn - 1) * 20 / 20) * np.minimum(1, dyn / .08), 0)[:, None].astype(np.float32), a1, a2

    if fertig:
        mix, h1, h2 = (np.load(os.path.join(basis, q + '.npy')) for q in ('mix', 'h1', 'h2'))
    else:
        # ---------------- Anfang: Elektronik der Fassung 5, nach dem ersten Thema etwas ruhiger ----------------
        fahrt = {'aggro': [(0, 0), (7, 1), (T(160), .9)], 'pad': [(0, .25), (20, .8), (T(160), 1)],
                 'metall': [(0, .5), (30, 1), (60, .95), (T(100), .62), (T(160), .5)], 'arp': [(0, 1), (T(92), 1), (T(104), .6), (T(160), .5)],
                 'felt': [(0, 1), (69, 1), (76, .75), (T(160), .7)], 'knock': [(0, 1), (T(80), 1), (T(100), .6), (T(152), .5), (T(160), .3)],
                 'tap': [(0, 1), (T(90), 1), (T(110), .6), (T(160), .4)], 'bass': [(0, 1), (T(95.4), 1), (T(95.9), 0)],
                 'cb_l': [(0, 1), (T(66), 1), (T(74), .35), (T(160), .3)], 'harp': [(0, 1), (T(160), .8)]}

        def e5(k):
            x = lies(p5, k, S(T(RUECK5) + 12))
            if k in STIMM:
                x = umstimmen(x, STIMM[k], nv)
            if k == 'rueck':
                x = hp(x[:S(T(RUECK5))][::-1].copy(), 150)
            x = np.pad(x[:nv], ((0, max(0, nv - len(x))), (0, 0)))
            if k == 'aggro':
                x = eq(hp(filterfahrt(x, [(0, 150), (22, 420), (45, 380), (68, 650), (91, 800), (T(156), 1300), (T(160), 300)], (.45, 7 * SPB)), 42), 'shelf_lo', 75, -8)
            elif k == 'pad':
                x = filterfahrt(x, [(0, 500), (45, 900), (91, 1300), (T(160), 1700)])
            elif k == 'metall':
                x = eq(hp(x, 220), 'shelf_hi', 3500, -6)
                x = x + echo(x, .75 * SPB, .55)
            elif k == 'glas':
                x = lp(x, 4500)
                x = x + echo(x, 1.25 * SPB, .6)
            elif k == 'tap':
                x = hp(x, 300)
            elif k == 'knock':
                x = lp(x, 900)
            elif k in ('cb_l', 'harp'):
                x = eq(eq(x, 'shelf_hi', 2200, -7), 'peak', 380, -2.5, .9)
            lu, pan, a1, a2 = VOR[k]
            x = x * db(lu - loud(x[:S(T(160))])) * pan_g(pan)
            if k in fahrt:
                x = x * curve(nv, fahrt[k])[:, None]
            return x, a1, a2

        vk = ['aggro', 'pad', 'bass', 'metall', 'arp', 'felt', 'rueck', 'bowl', 'bowl2', 'glas', 'tap', 'knock', 'cb_l', 'harp']
        with ThreadPoolExecutor(4) as ex:
            for x, a1, a2 in ex.map(e5, vk):
                dazu(x, a1, a2)

        # ---------------- Streicher ----------------
        with ThreadPoolExecutor(3) as ex:
            for y, a1, a2 in ex.map(streich, [k for k in STR if k != 'cello']):
                dazu(y, a1, a2)

        # ---------------- Absturz und Steigerung: Orchester der Fassung 4, Synthesizer der Fassung 3 ----------------
        c0, c1 = S(T(128)), S(T(194.5))
        m = c1 - c0
        bl = curve(m, [(0, 0), (.06, 1), (T(32), 1), (T(62), .72), (T(63.6), .72), (T(64.1), 0)])[:, None]
        orch = np.zeros((m, 2), np.float32)
        a4 = c0 - S(.11)
        for k in G4:
            if k not in ELEK4 and k not in ('cha', 'chm', 'eps', 'hn_l', 'tbn_l', 'cb_l', 'cb_s', 'vc_l', 'vc_s'):
                x = lies(p4, k, c1 + SR) * db(G4[k])
                orch += x[a4:a4 + m]
        orch = eq(eq(orch, 'shelf_hi', 2600, -6.0, .7), 'peak', 380, -2.5, .9)
        ziel = -26.5
        g = db(ziel - loud(orch[:S(T(32))]))
        d0 = S(T(160)) - S(.11)
        dazu(orch * bl * g, .32, .2, d0)
        s3, _ = sf.read(syn3, dtype='float32', always_2d=True)      # beginnt bei Schlag 128, bis Ende der Befreiung
        k3 = min(len(s3), S(T(128 + 1.82)))
        s3 = s3[:k3] * db(ziel - 4.5 - loud(s3[:S(T(32))]))
        s3 = s3 * curve(k3, [(0, .0), (.3, 1), (T(60), .9), (T(64), .5), (T(64.3), 0), (T(65.8), 0), (T(66), .55), (T(90), .5), (T(120), .25), (T(129.5), 0)])[:, None]
        dazu(s3, .32, .25, S(T(160)))

        # ---------------- Elektronik ab der Befreiung (Bass schon ab Schlag 96) ----------------
        def e6(k):
            lu, pan, a1, a2 = ELK[k]
            x = lies(p6, k, max(n, S(T(RUECK) + 12)))
            if k == 'schale':
                x = umstimmen(x, SCHALE_A, n)
            elif k == 'rueck':
                x = hp(x[:S(T(RUECK))][::-1].copy(), 150)
            x = np.pad(x[:n], ((0, max(0, n - len(x))), (0, 0)))
            if k == 'aggro':
                x = eq(hp(filterfahrt(x, [(T(R0), 300), (T(R1 + 16), 800), (T(CODA), 420), (T(ENDE), 150)], (.45, 7 * SPB)), 42), 'shelf_lo', 75, -5)
                x = x * curve(n, [(T(R0) - .1, 0), (T(R0 + 6), 1), (T(SCHLUSS), .7), (T(ENDE) + 3, 0)])[:, None]
            elif k == 'pad':
                x = filterfahrt(x, [(T(R0), 700), (T(R1 + 16), 1500), (T(ENDE), 450)])
            elif k == 'metall':
                x = eq(hp(x, 220), 'shelf_hi', 3500, -6)
                x = x + echo(x, .75 * SPB, .55)
            elif k == 'glas':
                x = lp(x, 4500)
                x = x + echo(x, 1.25 * SPB, .6)
            elif k == 'tap':
                x = hp(x, 300)
            elif k == 'knock':
                x = lp(x, 900)
            return x * db(lu - loud(x)) * pan_g(pan), a1, a2

        with ThreadPoolExecutor(4) as ex:
            for x, a1, a2 in ex.map(e6, ELK):
                dazu(x, a1, a2)

        if basis:
            for q, x in (('mix', mix), ('h1', h1), ('h2', h2)):
                np.save(os.path.join(basis, q + '.npy'), x)
    # ---------------- Cello ----------------
    if cello == 'alt':
        dazu(*streich('cello'))
    elif cello != 'ohne':
        dazu(sf.read(cello, dtype='float32', always_2d=True)[0], .4, .35)

    w = hall(h1, 2.8, .03, .9, 3, 150) + .75 * hall(h2, 7.0, .05, 1.1, 5, 200)
    w *= curve(n, [(0, 1), (T(224) - .5, 1), (T(224) + .1, .4), (T(R0) - .05, .3), (T(R0) + .1, 1)])[:, None]
    out = hp(mix + w * .8, 26)
    mitte, seite = out.mean(1, keepdims=True), (out[:, :1] - out[:, 1:]) / 2
    seite = hp(seite, 120) * np.float32(.85)
    out = np.concatenate([mitte + seite, mitte - seite], 1)
    ende = np.nonzero(np.abs(out).max(1) > np.abs(out).max() * 1e-3)[0][-1]
    out = out[:min(n, ende + SR)]
    f = S(6)
    out[-f:] *= np.cos(np.linspace(0, np.pi / 2, f, dtype=np.float32))[:, None]
    out = meister(out)
    sf.write(aus[:-4] + '.wav', out, SR, subtype='PCM_24')
    with sf.SoundFile(aus, 'w', SR, 2, format='MP3', subtype='MPEG_LAYER_III') as o:
        o.title, o.artist = 'Erde', 'billionSUNS'
        for i in range(0, len(out), SR * 10):
            o.write(out[i:i + SR * 10])
    print(f'{aus}: {len(out) / SR:.0f} s, {loud(out):.1f} LUFS, Spitze {20 * np.log10(np.abs(out).max()):.1f} dBFS')
    for nme, b0, b1 in (('Elektronik', 0, 64), ('Klavier+', 64, 96), ('Geigen', 96, 128), ('Seitensatz', 128, 160), ('Absturz', 160, 192), ('Steigerung', 192, 224),
                        ('Befreiung 1', R0, R1), ('Befreiung 2', R1, R2), ('Nachklang', R2, CODA), ('Coda', CODA, SCHLUSS)):
        print(f'  {nme:12s} {int(T(b0)) // 60}:{int(T(b0)) % 60:02d}  {loud(out[S(T(b0)):S(T(b1))]):.1f} LUFS')


if __name__ == '__main__':
    main(*sys.argv[1:5])
