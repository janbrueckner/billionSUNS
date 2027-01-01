"""billionSUNS – „Heliopause“, Fassung 2: c-Moll → Es-Dur, Schlag = 1 Sekunde, etwa 9 Minuten.

Eigener Kern: kein Muster, kein Klavier vor der Grenze, keine Melodie im Takt. Alles bewegt sich in 24-Sekunden-Wellen aus Sonnenwind
(Rauschen), Orgelpunkt C, dunklen Windflächen und Posaunen, die genau auf dem Wellenkamm am stärksten sind. Das Cello spielt eine
kleine Terz tiefer, dadurch groß und dunkel. Die Wellen werden enger und höher bis zur Grenze (336), dort reißt alles ab.
Dahinter: Es-Dur, Weite, zum ersten Mal ein Klavier und der Frauenchor. Keine Klangschale, keine Konservenstreicher.
"""
import numpy as np
from cine import S, hp
from klang import Klang, finde, sp
from misch import grund, schlag, setzen, wind
from score import chord, voice_progression

TITEL, BPM = 'Heliopause', 60
STURM, GRENZE, DAHINTER, HEIM, ENDE = 264, 336, 344, 472, 544
FORM = ([('Cm', 24), ('Abmaj7', 24), ('Cm', 24)] + [('Cm', 24), ('Abmaj7', 24), ('Fm9', 24), ('Gsus4', 24)]
        + [('Abmaj7', 24), ('Ebmaj7', 24), ('Fm9', 24), ('Gsus4', 24)] + [('Cm', 16), ('Dbmaj7', 16), ('Fm9', 16), ('Gsus4', 32)]
        + [('Ebadd9', 16), ('Ebadd9/G', 16), ('Abmaj7', 16), ('Bbsus4', 16)] * 2 + [('Abmaj7', 16), ('Ebadd9', 16), ('Cm9', 16), ('Ebadd9', 24)])
AKK, _b = [], 0
for _s, _d in FORM:
    AKK.append((_b, _d, _s))
    _b += _d
assert _b == ENDE, _b
WELLEN = [0, 24, 48, 72, 96, 120, 144, 168, 192, 216, 240, 264, 280, 296, 308, 318]
SCHLAEGE = [(72, .10), (120, .10), (168, .13), (216, .14), (264, .17), (280, .15), (296, .17), (308, .15), (317, .16), (324, .15), (330, .17), (DAHINTER, .22), (408, .15), (HEIM, .10)]
RAUM = (3.4, 11.0, 90)
ABRISS = [(GRENZE - .1, DAHINTER)]
CELLO_HALL = (.4, .55)
#        Schlag  Klang  Taste  s von–bis  Halbtöne  LUFS  Pan
CELLO = [(77, 'vc_awe', 46, 0, 12.4, -3, -28.5, .1), (101, 'vc_wist', 42, 0, 11, -3, -28, .1), (125, 'vc_awe', 56, 0, 12.4, -3, -27.5, .1),
         (149, 'vc_awe', 51, 0, 12.6, -3, -27, .1), (172, 'vc_wist', 56, 0, 12.8, -3, -26.5, .1), (196, 'vc_awe', 58, 0, 12.4, -3, -26.5, .05),
         (220, 'vc_awe', 63, 0, 12.4, -3, -26, .1), (243, 'vc_wist', 61, 0, 9.4, -3, -25.5, .1),
         (HEIM + 3, 'vc_wist', 66, 0, 12.6, -3, -28, .05), (HEIM + 21, 'vc_wist', 70, 0, 12.2, -3, -29, .05), (HEIM + 47, 'vc_awe', 54, 0, 12.8, -3, -28.5, .05)]
CELLO = [(*c[:6], c[6] + 1.5, c[7]) for c in CELLO]
KAMM = [(w, e, w + (e - w) * .55) for w, e in zip(WELLEN, WELLEN[1:] + [GRENZE])]      # Welle: Beginn, Ende, Kamm


def wogen(tief, hoch, ab=0):
    """Verlauf: schwillt mit jeder Welle bis zum Kamm, wird von Welle zu Welle stärker und reißt an der Grenze ab"""
    out = [(0, 0)]
    for w, e, k in KAMM:
        if w >= ab:
            u = w / GRENZE
            out += [(w + .1, tief * (.7 + .6 * u)), (k, hoch * (.6 + .5 * u))]
        else:
            out += [(w + .1, 0), (e - .1, 0)]
    return out + [(GRENZE - 2, hoch * 1.2), (GRENZE, 0), (DAHINTER - 1, 0)]


AUS = [(0, 1), (HEIM + 47, 1), (HEIM + 47.9, .6), (ENDE, .6)]      # der letzte Akkord verlischt
SPUR = dict(
    aggro=dict(z='aggro', lu=-29, h1=.2, h2=.3, hp=34, eq=[('shelf_lo', 75, -4)],
               kv=[(0, 0), (20, .7), (168, .85), (STURM, 1), (GRENZE - 2, 1.4), (GRENZE, 0), (DAHINTER, .4), (HEIM, .3), (ENDE, 0)],
               lp=[p for i, (w, e, k) in enumerate(KAMM) for p in ((w, 170 + 9 * i), (k, 330 + 45 * i + (700 if w >= STURM else 0)))] + [(GRENZE - 1, 2200), (DAHINTER, 300), (ENDE, 170)]),
    bug=sp('schiff', lu=-27.5, kv=wogen(.5, 1) + [(DAHINTER + 6, .8), (HEIM, .7), (ENDE - 4, .2), (ENDE, 0)], lp=[(0, 400), (STURM, 900), (GRENZE, 2500), (DAHINTER, 700), (440, 1500), (ENDE, 400)]),
    sturm=sp('beben', lu=-26.5, pan=-.2, kv=wogen(.25, 1, 48) + [(ENDE, 0)], lp=[(0, 900), (STURM, 2500), (GRENZE, 7000), (ENDE, 1000)]),
    kueste=sp('strand', lu=-26.5, pan=.22, kv=wogen(.3, 1, 72) + [(DAHINTER + 8, .4), (HEIM, .5), (ENDE - 4, .2), (ENDE, 0)], lp=[(0, 700), (STURM, 1800), (GRENZE, 5000), (DAHINTER, 1500), (ENDE, 700)]),
    berg=sp('berg', lu=-27, pan=.1, kv=wogen(.2, .9, 168) + [(DAHINTER + 14, .7), (440, 1), (HEIM, .8), (ENDE - 4, .3), (ENDE, 0)], lp=[(0, 1500), (GRENZE, 6000), (DAHINTER, 2500), (440, 7000), (ENDE, 1500)]),
    weite=sp('wald', lu=-26, kv=[(DAHINTER - 1, 0), (DAHINTER + 12, .7), (440, 1.1), (HEIM, .8), (ENDE - 4, .3), (ENDE + 1, 0)], lp=[(DAHINTER, 2000), (440, 9000), (ENDE, 1500)]),
    himmel=sp('himmel', lu=-28.5, kreis=(64, .6, 0), kv=[(DAHINTER - 1, 0), (DAHINTER + 24, .7), (440, 1.1), (HEIM + 10, .7), (ENDE - 4, .2), (ENDE, 0)], lp=[(DAHINTER, 3000), (440, 9000), (ENDE, 2500)]),
    posaune=sp('posaune', z='Tenor_Trombone_Decay_Swell', lu=-25.5, h2=.75, lp=[(0, 500), (168, 900), (STURM, 1600), (GRENZE, 4000), (DAHINTER, 1500), (ENDE, 800)], kv=[(0, .6), (168, .8), (STURM, 1), (GRENZE, 1.3), (DAHINTER, .7), (ENDE, .6)]),
    trompete=sp('trompete', lu=-26, h2=.8),
    nah=sp('nah', lu=-23.5, kv=AUS), weit=sp('weit', lu=-26.5, h1=.55, h2=.75, kv=AUS),
    summ=sp('summ', lu=-29.5, kv=[(214, 0), (232, .5), (262, .6), (GRENZE - 2, 1.1), (GRENZE, 0), (DAHINTER, .3), (DAHINTER + 24, .9), (HEIM, .7), (HEIM + 24, 0)]),
    chor=sp('chor', lu=-27.5, kv=[(DAHINTER - 2, 0), (DAHINTER + 10, .6), (DAHINTER + 70, 1.05), (HEIM - 6, .85), (HEIM + 6, 0)]),
    zurueck=sp('zurueck', lu=-27, umkehr=[(GRENZE, DAHINTER), (370, 376), (402, 408), (434, 440), (466, HEIM)]))
BASS = {'Cm': 36, 'Abmaj7': 44, 'Fm9': 41, 'Gsus4': 43, 'Ebmaj7': 39, 'Dbmaj7': 37, 'Ebadd9': 39, 'Ebadd9/G': 43, 'Bbsus4': 46, 'Cm9': 36}


def akkord(b):
    return finde(AKK, b)


def build():
    s = Klang('heliopause', TITEL, BPM, SPUR, AKK, 7)
    prev = None
    for b, d, sym in AKK:
        prev = v = voice_progression([sym], 4, start=prev)[0]
        s.akk.append((b, d, v))
        t, vor = BASS[sym], b < GRENZE
        d = min(d, GRENZE - b) if vor else d
        nach = .1 if b + d in (GRENZE,) else 1
        s.ton('aggro', b, t, d - .1, .5)
        s.lang('bug', b, d, [t if t >= 41 else t + 12, v[0]], vor=1.4, nach=nach)
        if vor:
            s.lang('sturm', b, d, [v[1], v[2]], vor=1.4, nach=nach)
        s.lang('kueste', b, d, v[:2], vor=1.4, nach=nach)
        if b >= 168:
            s.lang('berg', b, d, v[2:], vor=1.4, nach=nach)
        if not vor:
            s.lang('weite', b, d, v[1:], vor=1)
            s.lang('himmel', b, d, v[2:], .5, 1.2)
            leise = .72 if b >= HEIM + 48 else 1                   # der letzte Akkord verlischt nur noch
            s.kl(b, t, (.42 if b < HEIM else .35) * leise, 14, .7)
            s.kl(b + .08, t - 12 if t >= 41 else t + 12, .36 * leise, 14, .7)
            for q, k in enumerate(v):
                s.kl(b + 1.2 + q * .9, k, .32 * leise, 12)
    for w, e, k in KAMM[2:]:                                 # Posaunen auf jedem Wellenkamm, ab 168 zu zweit
        pcs, v = chord(akkord(k))[1], s.lage(k)
        tief = [q for q in range(43, 56) if q % 12 in pcs]
        s.blas('posaune', k, tief[0], .6, 1.5)
        if w >= 120:
            s.blas('posaune', k + .2, next(q for q in tief if q >= tief[0] + 5), .6, 1.5)
        if w >= STURM:
            s.blas('posaune', k + .1, v[1], .7, 1.5)
    # Dahinter: Chorthema, Klavier antwortet in den langen Tönen
    s.gesang('chor', 'bb4:12 c5:4 | eb5:16 | c5:12 eb5:4 | f5:16 | g5:12 f5:4 | eb5:16 | c5:8 eb5:8 | bb4:16', DAHINTER, .58)
    s.gesang('summ', 'c5:24 | bb4:24 | g4:16 | ab4:16 | c5:16 | c5:24', 216, .55)
    s.gesang('summ', 'g4:16 | g4:16 | g4:16 | f4:16 | bb4:16 | g4:16 | eb4:16 | f4:16 | eb4:20', DAHINTER, .55)
    s.melodie('r:8 | bb5:4 g5:4 | r:8 | g5:6 f5:2 | r:8 | eb5:4 g5:4 | r:8 | f5:8', DAHINTER, .38, bogen=16)
    s.melodie('r:6 f5:2 | g5:4 bb5:4 | r:8 | bb5:5 g5:3 | r:6 eb5:2 | c6:8 | r:8 | bb5:8', DAHINTER + 64, .46, .55, bogen=16)
    s.melodie('g5:8 | eb5:8 | bb5:6 g5:2 | f5:8 | eb5:4 g5:4 | d5:8 | bb4:4 eb5:4 | g5:12', HEIM, .35, bogen=16)
    for b, k in ((DAHINTER + 2, 67), (DAHINTER + 34, 67), (DAHINTER + 66, 70), (DAHINTER + 82, 70), (DAHINTER + 98, 67), (HEIM + 2, 67)):
        s.blas('trompete', b, k, .6)
    for a, e in SPUR['zurueck']['umkehr'][:1]:               # in der Stille zieht ein einziger Akkord rückwärts nach vorn
        for j, k in enumerate((50, 58, 65, 67, 70, 77, 79)):
            s.ton('zurueck', a + .05 + j * .09, k, e - a - 1, .6)
    for a, e in SPUR['zurueck']['umkehr'][1:]:
        for j, k in enumerate(k for k in s.lage(e + .1) if k % 12 in chord(akkord(a + 1))[1]):
            s.ton('zurueck', a + .05 + j * .07, k + 12 if k < 60 else k, e - a - .8, .7)
    return s.fertig(ENDE)


def extra(n, spb):
    from cine import curve
    lage, st = [(0, 300)], [(0, 0), (6, .5)]
    for w, e in zip(WELLEN, WELLEN[1:] + [GRENZE]):
        hoch = w + (e - w) * .55
        lage += [(w + .1, 280 + w * 1.2), (hoch, 700 + w * 5)]
        st += [(w + 6.1 if w == 0 else w, .3 + w / 900), (hoch, .55 + w / 420)]
    lage += [(GRENZE - .3, 3200), (DAHINTER, 500), (430, 900), (ENDE, 250)]
    st += [(GRENZE - .3, 1.15), (GRENZE - .1, 0), (DAHINTER + 6, .12), (HEIM, .3), (ENDE - 20, .45), (ENDE + 10, 0)]
    w = hp(wind(n, lage, st, 4), 160) * .13
    g = np.zeros((n, 2), np.float32)
    i = S(GRENZE)
    g[:i] = grund(i, [(32.703, .5), (65.406, .5), (98.0, .12)])
    j = S(DAHINTER)
    g[j:] = grund(n - j, [(38.891, .5), (77.782, .5), (116.54, .16)], 5)
    g *= curve(n, [(0, 0), (14, .7), (STURM, 1), (GRENZE - 1, 1.2), (GRENZE, 0), (DAHINTER, 0), (DAHINTER + 5, 1), (HEIM, .8), (ENDE - 8, .4), (ENDE + 6, 0)])[:, None] * .03
    b = np.zeros((n, 2), np.float32)
    for t, k in SCHLAEGE:
        setzen(b, schlag(66, 38.9 if t >= DAHINTER else 32.7, 8), t, k * .75)
    return dict(WIND=(w, .3, .45), GRUND=(g, 0, 0), SCHLAG=(b, .15, .5))
