"""billionSUNS – Mischung „Erde“ Fassung 5 aus Einzelspuren (ohne ffmpeg).

  python3 misch5.py <render-ordner> <ausgabe.mp3>

Vorn (40 Takte) die neuen Spuren aus wav/erde5_vorn, ab dem Absturz die Spuren der Fassung 4 aus wav/erde mit
derselben Klangbearbeitung wie in produce.py; das Orchester liegt dort 1,5 dB tiefer gegenüber der Elektronik.
"""
import json
import os
import sys
from concurrent.futures import ThreadPoolExecutor

import numpy as np
import soundfile as sf
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from scipy.signal import oaconvolve

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cine import S, curve, eq, hp, loud, lp, make_ir, pan_g  # noqa: E402
from erde5 import RUECK, STIMM, VORN  # noqa: E402
from produce import read_wav  # noqa: E402
from sfz import SR  # noqa: E402
from suite import riser  # noqa: E402

SPB = 60 / 84
ALT = 128                        # Schlag des Absturzes in Fassung 4
T0 = VORN * SPB
db = lambda x: np.float32(10 ** (x / 20))

# Ziel-Lautheit (LU, Arbeitspegel), Panorama, Hall, großer Raum
VOR = dict(
    aggro=(-31, 0, .25, .2), pad=(-31, 0, .4, .25), bass=(-28, 0, .03, 0), metall=(-31, .25, .4, .35), arp=(-34, -.3, .3, .15),
    felt=(-28.5, -.08, .35, .3), rueck=(-33, 0, .4, .5), bowl=(-35, .15, .3, .5), bowl2=(-33, -.1, .2, .4), glas=(-40, .4, .4, .7),
    tap=(-39, -.45, .25, .1), knock=(-32, 0, .12, .05), chm=(-37, 0, .5, .4),
    cb_l=(-32, 0, .2, .1), vc_l=(-32, 0, .35, .25), vln1_l=(-29.5, 0, .4, .35), vln2_l=(-36, 0, .45, .4), vla_l=(-36, 0, .4, .3),
    harp=(-38, 0, .45, .4), vc_s=(-37, 0, .35, .2))
ORCH = {'cb_l', 'vc_l', 'vln1_l', 'vln2_l', 'vla_l', 'harp', 'vc_s'}
# Pegel der Fassung 4 (wie aurender mix)
G4 = dict(vln1_l=0, vln2_l=-1, vla_l=-1, vc_l=0, cb_l=-1, vc_s=-3, cb_s=-4, fl_l=-3, hn_l=-4, tbn_l=-6, harp=-4,
          chm=-3, cha=-2, eps=-4, pad=0, bass=0, arp=-6)
ELEK4 = {'pad', 'bass', 'arp'}
ELEK4_LU = -3.0                  # Fassung 4: −4.5
BEFREIUNG = -14.5                # Arbeitspegel der Befreiung


def filterfahrt(x, pts, lfo=(0, 1)):
    """Tiefpass, dessen Grenzfrequenz über die Zeit fährt (Überblenden zwischen festen Filtern)."""
    n = len(x)
    fc = np.log2(curve(n, pts)) + lfo[0] * np.sin(2 * np.pi * np.arange(n) / SR / lfo[1])
    stufen = np.log2([140, 260, 480, 900, 1700, 3200])
    out = np.zeros_like(x)
    for i, f in enumerate(stufen):
        w = np.clip(1 - np.abs(np.clip(fc, stufen[0], stufen[-1]) - f) / (stufen[1] - stufen[0]), 0, 1).astype(np.float32)
        if w.max() > 0:
            out += lp(x, 2 ** f, 4) * w[:, None]
    return out


def echo(x, zeit, fb=.5, n=6):
    """Echo, das zwischen links und rechts springt und dabei dunkler wird."""
    out = np.zeros_like(x)
    y = x.mean(1, keepdims=True)
    for i in range(1, n + 1):
        y = lp(hp(y, 250), 2600)
        d = S(zeit * i)
        out[d:] += y[:-d] * pan_g(-.8 if i % 2 else .8) * np.float32(fb ** i)
    return out


def hall(x, rt, pre, dark, seed, tief):
    ir = make_ir(rt, pre, dark, seed)
    return np.stack([oaconvolve(hp(x, tief)[:, c], ir[:, c])[:len(x)] for c in (0, 1)], 1).astype(np.float32)


def meister(x, ziel=-18.0, spitze=-1.5):
    x = x * db(ziel - loud(x))
    for _ in range(2):
        p = np.abs(x).max(1)
        g = np.minimum(1, 10 ** (spitze / 20) * .95 / np.maximum(p, 1e-9))
        g = -maximum_filter1d(-g, S(.012))
        g = uniform_filter1d(g, S(.010))
        x = x * g[:, None].astype(np.float32)
        x = x * db(min(0, ziel - loud(x))) if loud(x) > ziel else x
    return x


def main(rd, aus):
    sc4 = json.load(open(os.path.join(rd, 'midi/erde/score.json')))
    n4 = S(sc4['length_s'] + 10)
    n = S(T0 - ALT * SPB + sc4['length_s'] + 10)
    nv = S(T0 + 12)
    pv, p4 = os.path.join(rd, 'wav/erde5_vorn'), os.path.join(rd, 'wav/erde')
    with ThreadPoolExecutor(4) as ex:
        v = dict(zip(VOR, ex.map(lambda k: read_wav(os.path.join(pv, k + '.wav'), S(RUECK * SPB + 12)), VOR)))
        a = dict(zip(G4, ex.map(lambda k: read_wav(os.path.join(p4, k + '.wav'), n4) * db(G4[k]), G4)))

    # ---------------- Umgestimmte und gespiegelte Spuren ----------------
    for k, r in STIMM.items():
        q = np.arange(nv) * r
        x = v[k]
        i = np.minimum(q.astype(int), len(x) - 2)
        u = (q - i).astype(np.float32)[:, None]
        v[k] = x[i] * (1 - u) + x[i + 1] * u
    v['rueck'] = v['rueck'][:S(RUECK * SPB)][::-1].copy()
    for k in v:
        x = v[k][:nv]
        v[k] = np.pad(x, ((0, nv - len(x)), (0, 0)))
    v['aggro'] = filterfahrt(v['aggro'], [(0, 150), (22, 420), (45, 380), (68, 650), (91, 900), (T0 - 4, 1900), (T0, 300)], (.45, 7 * SPB))
    # Tiefbass vorn zurückhalten, damit die Befreiung mehr Gewicht behält
    v['aggro'] = eq(hp(v['aggro'], 42), 'shelf_lo', 75, -8)
    v['pad'] = filterfahrt(v['pad'], [(0, 500), (45, 900), (91, 1500), (T0, 2200)])
    v['metall'] = eq(hp(v['metall'], 220), 'shelf_hi', 3500, -6)
    v['metall'] += echo(v['metall'], .75 * SPB, .55)
    v['glas'] = lp(v['glas'], 4500)
    v['glas'] += echo(v['glas'], 1.25 * SPB, .6)
    v['tap'] = hp(v['tap'], 300)
    v['knock'] = lp(v['knock'], 900)
    v['felt'] = eq(v['felt'], 'shelf_hi', 3000, -2)
    v['rueck'] = hp(v['rueck'], 150)

    # ---------------- Vorderer Teil ----------------
    # sanftes Atmen: Fläche, Aggro und Bass weichen dem Klopfen
    atm = np.ones(nv, np.float32)
    t = np.arange(S(.45)) / SR
    delle = (1 - .28 * np.exp(-t / .13) * np.minimum(1, t / .008)).astype(np.float32)
    for bar in range(10, 40):
        for h in (0, 2.5):
            i = S((bar * 4 + h) * SPB)
            atm[i:i + len(delle)] = np.minimum(atm[i:i + len(delle)], delle)
    mix, h1, h2 = (np.zeros((n, 2), np.float32) for _ in range(3))
    fahrt = {'aggro': [(0, 0), (7, 1), (T0, .9)], 'pad': [(0, .25), (20, .8), (T0, 1)], 'metall': [(0, .5), (30, 1), (91, .8), (T0, .75)],
             'felt': [(0, 1), (69, 1), (76, .6), (T0, .6)]}
    for k, (lu, pan, a1, a2) in VOR.items():
        y = v[k]
        l0 = loud(y[:S(T0)])
        if l0 < -90:
            print('   leer:', k)
            continue
        y = y * db(lu - l0) * pan_g(pan)
        if k in fahrt:
            y = y * curve(nv, fahrt[k])[:, None]
        if k in ('aggro', 'pad', 'bass'):
            y = y * atm[:, None]
        if k in ORCH:
            y = eq(eq(y, 'shelf_hi', 2800, -5.0), 'peak', 380, -2.5, .9)
        m = min(n, nv)
        mix[:m] += y[:m]
        h1[:m] += y[:m] * a1
        h2[:m] += y[:m] * a2
    vorn = mix.copy()

    # ---------------- Ab dem Absturz: Fassung 4 ----------------
    orch = sum(x for k, x in a.items() if k not in ELEK4)
    elek = eq(sum(x for k, x in a.items() if k in ELEK4), 'shelf_hi', 2500, -3, .7)
    orch = eq(eq(orch, 'shelf_hi', 2800, -5.0, .7), 'peak', 380, -2.5, .9)
    lo = loud(orch)
    elek = elek * db(lo + ELEK4_LU - loud(elek))
    steig = np.zeros((n4, 2), np.float32)
    for e in sc4['synth']:
        if e['type'] == 'riser':
            y = riser(e['dur'] * SPB, 300, 3500) * .35
            steig[S(e['beat'] * SPB):][:len(y)] += y
    steig = steig * db(lo - 16 - loud(steig))
    marken = [b * SPB for b, x in sc4['markers'] if x.startswith('release')]
    g = db(BEFREIUNG - loud((orch + elek)[S(marken[0]):S(marken[1] + 32 * SPB)]))
    c0 = S(ALT * SPB)
    blende = curve(n4, [(ALT * SPB - .11, 0), (ALT * SPB - .05, 1)])[:, None] * g
    d0 = S(T0) - c0
    m = min(n4, n - d0)
    for y, a1, a2 in ((orch, .28, .14), (elek, .25, .125), (steig, .35, .175)):
        y = (y * blende)[:m]
        mix[d0:d0 + m] += y
        h1[d0:d0 + m] += y * a1
        h2[d0:d0 + m] += y * a2
    w = hall(h1, 2.8, .03, .9, 3, 150) + .7 * hall(h2, 7.0, .05, 1.1, 5, 200)
    pts = [(0, 1)]
    for b0, b1 in sc4['duck']:
        q0, q1 = (b0 - ALT + VORN) * SPB, (b1 - ALT + VORN) * SPB
        pts += [(q0 - .6, 1), (q0, .15), (q1, .15), (q1 + .02, 1)]
    mix = hp(mix + w * curve(n, pts)[:, None] * .8, 26)
    mitte, seite = mix.mean(1, keepdims=True), (mix[:, :1] - mix[:, 1:]) / 2
    seite = hp(seite, 120) * np.float32(.8)       # Bässe unter 120 Hz in die Mitte, Breite leicht zurück
    mix = np.concatenate([mitte + seite, mitte - seite], 1)
    ende = np.nonzero(np.abs(mix).max(1) > np.abs(mix).max() * 1e-3)[0][-1]
    mix = mix[:min(n, ende + SR)]
    f = S(2.5)
    mix[-f:] *= np.linspace(1, 0, f, dtype=np.float32)[:, None]
    mix = meister(mix)
    sf.write(aus[:-4] + '.wav', mix, SR, subtype='PCM_24')
    with sf.SoundFile(aus, 'w', SR, 2, format='MP3', subtype='MPEG_LAYER_III') as o:
        o.title, o.artist = 'Erde', 'billionSUNS'
        for i in range(0, len(mix), SR * 10):
            o.write(mix[i:i + SR * 10])
    print(f'{aus}: {len(mix) / SR:.0f} s, {loud(mix):.1f} LUFS, Spitze {20 * np.log10(np.abs(mix).max()):.1f} dBFS')
    # Verlauf: Lautheit je 8 Takte und Anteil der Spuren vorn
    print('Verlauf (je 8 Takte):', ' '.join(f'{loud(mix[S(b * SPB):S((b + 32) * SPB)]):.0f}' for b in range(0, int(len(mix) / SR / SPB) - 16, 32)))


if __name__ == '__main__':
    main(*sys.argv[1:3])
