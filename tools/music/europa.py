"""billionSUNS – „Dämmerung auf Europa“ neu: Es-Dur mit Mittelteil in H-Dur, 58 bpm, etwa 8½ Minuten.

Eigener Kern: ein einziger langer Sonnenaufgang über Eis. Über dem liegenden Es türmt sich nach und nach die
Obertonreihe auf (Es, B, Es, G, B, C, F), gespielt von Geigen-Flageoletts, die wie Glas klingen. Darunter knackt das Eis:
fallende Pfeiftöne, wie sie in zugefrorenen Seen entstehen. Die Harfe beginnt mit einzelnen Tropfen und fließt immer
dichter. Der Frauenchor kommt erst mit der Sonne (SONNE), danach bleibt nur Licht. Kein Klavier, kein Schlagpuls.
"""
import random

import numpy as np
from amb import Stueck
from cine import S, curve, hp, lp
from misch import grund, schlag, setzen, wind
from score import voice_progression

TITEL, BPM = 'Dämmerung auf Europa', 58
TROPFEN, BLAU, STEIGEN, SONNE, LICHT, ENDE = 96, 192, 256, 304, 432, 496
FORM = ([(s, 16) for s in ('Ebadd9', 'Ebadd9', 'Abmaj7', 'Ebadd9', 'Cm9', 'Abmaj7')]
        + [(s, 16) for s in ('Ebadd9', 'Gm7', 'Abmaj7', 'Bbsus4', 'Cm9', 'Abmaj7')]
        + [(s, 16) for s in ('Bmaj7#11', 'G#m7', 'Emaj7', 'F#sus4')]
        + [(s, 16) for s in ('Abmaj7', 'Fm9', 'Bbsus4')]
        + [(s, 16) for s in ('Ebadd9', 'Ebadd9/G', 'Abmaj7', 'Bbsus4', 'Cm9', 'Ebadd9/G', 'Abmaj7', 'Bbsus4')]
        + [('Ebadd9', 16), ('Abmaj7', 16), ('Ebadd9', 32)])
AKK, _b = [], 0
for _s, _d in FORM:
    AKK.append((_b, _d, _s))
    _b += _d
assert _b == ENDE, _b
RAUM = (2.8, 10.0, 160)
CELLO_HALL = (.4, .55)
CELLO = [(31.7, 'vc_awe', 47, 0, 11.6, -3, -28.5, .1), (50, 'vc_wist', 44, 0, 12.3, -3, -28.5, .1), (66, 'vc_mel', 49, 5.8, 12, -3, -29, .1),
         (82, 'vc_wist', 53, 0, 12, -3, -28, .1), (114, 'vc_mel', 51, 0, 12, -3, -28.5, .1), (162, 'vc_mel', 66, 0, 11.6, -3, -28, .1),
         (274, 'vc_awe', 75, 0, 12.3, -3, -28, .1), (LICHT + 18, 'vc_mel', 63, 0, 6, -3, -29.5, .1), (LICHT + 34, 'vc_mel', 46, 0, 12, -3, -29.5, .1)]
_oben = lambda a, b, h: [(a, 0), (a + 20, h * .7), (b, h)]
SPUR = dict(
    eis1=dict(z='hviolin', art='streich', lu=-35.5, pan=-.35, h1=.45, h2=.7, dunkel=2800, hell=7500,
              kv=[(6, 0), (30, .45), (TROPFEN, .6), (BLAU, .7), (STEIGEN, .6), (SONNE - 2, 1), (SONNE + 20, .8), (LICHT, .8), (ENDE - 10, .4), (ENDE, 0)]),
    eis2=dict(z='hviolin', art='streich', lu=-36.5, pan=.35, h1=.45, h2=.75, dunkel=2800, hell=7500,
              kv=[(46, 0), (76, .45), (TROPFEN, .55), (BLAU, .75), (STEIGEN, .6), (SONNE - 2, 1), (SONNE + 20, .75), (LICHT, .8), (ENDE - 14, .4), (ENDE - 2, 0)]),
    eis3=dict(z='hviolin', art='streich', lu=-38, pan=0, h1=.45, h2=.85, dunkel=3000, hell=8000,
              kv=[(110, 0), (140, .5), (BLAU, .8), (STEIGEN, .5), (SONNE - 2, 1), (SONNE + 24, .6), (LICHT + 8, .8), (ENDE - 18, 0)]),
    vogel=dict(z='bird', lu=-41, pan=.45, h1=.4, h2=.9, hp=500, echo=(1.75, .5)),
    harfe=dict(z='harp', lu=-30.5, pan=-.15, h1=.45, h2=.4, hp=70, eq=[('shelf_hi', 3500, -2)], echo=(1.5, .28),
               kv=[(0, .9), (BLAU, .9), (STEIGEN, .8), (SONNE, 1.15), (LICHT, 1), (ENDE, .9)]),
    tief=dict(z='vc_frozen', art='streich', lu=-31, h1=.3, h2=.35, dunkel=600, hell=2200,
              kv=[(10, 0), (34, .5), (TROPFEN, .55), (BLAU, .4), (STEIGEN, .5), (SONNE - 2, 1), (SONNE + 30, .9), (LICHT, .7), (ENDE, 0)]),
    mitte=dict(z='css', art='streich', lu=-31.5, pan=-.12, h1=.45, h2=.5, dunkel=1100, hell=4600,
               kv=[(TROPFEN + 14, 0), (TROPFEN + 40, .4), (BLAU, .5), (STEIGEN, .4), (SONNE - 2, .95), (SONNE + 40, .95), (LICHT - 8, .6), (LICHT + 10, 0)]),
    hoch=dict(z='css', art='streich', lu=-32, pan=.12, h1=.45, h2=.6, dunkel=1300, hell=5200,
              kv=[(STEIGEN - 2, 0), (STEIGEN + 16, .4), (SONNE - 2, .95), (SONNE + 64, 1), (LICHT - 8, .6), (LICHT + 12, 0)]),
    pad=dict(z='pad', lu=-33, h1=.4, h2=.4, kv=[(0, 0), (BLAU, .25), (STEIGEN, .4), (SONNE, 1), (LICHT, .8), (ENDE, 0)],
             lp=[(0, 400), (STEIGEN, 600), (SONNE, 2200), (LICHT - 20, 2600), (ENDE, 700)]),
    chora=dict(z='chor_ahh', art='streich', lu=-28.5, pan=.05, h1=.5, h2=.7, dunkel=2400, hell=7500,
               kv=[(SONNE - 18, 0), (SONNE - 2, .5), (SONNE + 12, .7), (SONNE + 64, 1), (LICHT - 16, .85), (LICHT + 4, .4), (LICHT + 16, 0)]),
    choru=dict(z='chor_mmm', art='streich', lu=-32.5, pan=-.25, h1=.5, h2=.7, dunkel=2200, hell=6000,
               kv=[(BLAU - 2, 0), (BLAU + 16, .5), (STEIGEN, .4), (SONNE, .8), (LICHT - 16, .9), (LICHT + 20, .5), (LICHT + 44, 0)]),
    schale=dict(z='bowl', lu=-35, pan=.15, h1=.3, h2=.6, cent=-476))


def akkord(b):
    return next(s for x, d, s in reversed(AKK) if x <= max(0, min(b, ENDE - 1)))


def build():
    s = Stueck('europa', TITEL, BPM)
    rnd = random.Random(33)
    prev = None
    for b, d, sym in AKK:
        prev = voice_progression([sym], 4, start=prev if b not in (BLAU, STEIGEN) else None)[0]
        s.akk.append((b, d, prev))
        for k in prev:
            s.ton('pad', b, k, d, .5)
    BAS = {'Ebadd9': 39, 'Abmaj7': 44, 'Cm9': 36, 'Gm7': 43, 'Bbsus4': 46, 'Bmaj7#11': 47, 'G#m7': 44, 'Emaj7': 40, 'F#sus4': 42, 'Fm9': 41, 'Ebadd9/G': 43}
    s.stimme('tief', [(b, BAS[sym], d) for b, d, sym in AKK if b >= 16], ein=4)
    t = s.text
    # Obertonreihe über Es, danach Farbtöne
    s.stimme('eis1', t('bb5:32 | c6:16 | bb5:16 | g5:16 | c6:16 | bb5:16 | d6:16 | c6:16 | bb5:16 | d6:16 | c6:16', 0) + t('d#6:16 | d#6:16 | b5:16 | c#6:16', BLAU)
             + t('c6:16 | c6:16 | d#6:15', STEIGEN) + t('bb5:16 | bb5:16 | c6:16 | bb5:16 | d6:16 | eb6:16 | c6:16 | bb5:16 | bb5:16 | c6:16 | bb5:30', SONNE), ein=5)
    s.stimme('eis2', t('eb6:16 | eb6:16 | eb6:16 | f6:16 | g6:16 | f6:16 | eb6:16 | f6:16 | eb6:16 | g6:16', 48 - 16) + t('f#6:16 | f#6:16 | g#6:16 | f#6:16', BLAU)
             + t('g6:16 | ab6:16 | bb6:15', STEIGEN) + t('g6:16 | f6:16 | g6:16 | f6:16 | g6:16 | g6:16 | g6:16 | f6:16 | g6:16 | g6:16 | g6:28', SONNE), ein=5)
    s.stimme('eis3', t('bb6:16 | ab6:16 | bb6:16 | bb6:16 | c7:12', 112) + t('a#6:16 | b6:16 | b6:16 | b6:16', BLAU)
             + t('c7:16 | c7:16 | bb6:15', STEIGEN) + t('bb6:16 | bb6:16 | c7:16 | bb6:16 | c7:16 | bb6:16 | c7:16 | bb6:16 | bb6:16 | c7:16 | bb6:12', SONNE), ein=6)
    b = 20.0
    while b < ENDE - 24:                                    # Eisvögel: kurze Rufe in Paaren, um die Sonne herum seltener
        if not SONNE - 10 < b < LICHT - 20 and rnd.random() < .55:
            v = s.lage(b)
            for i in range(rnd.choice([1, 2, 2, 3])):
                k = rnd.choice(v) + 12
                while k < 79:
                    k += 12
                s.ton('vogel', b + i * rnd.choice([.4, .6]), k, .5, rnd.uniform(.35, .7))
        b += rnd.uniform(5, 10)
    # Harfe: Tropfen → Rinnsal → Fließen
    def tropfen(b, k, v, d=4):
        s.ton('harfe', b + rnd.uniform(-.03, .05), k, d, v * rnd.uniform(.85, 1.1))
    b = 58.0
    while b < TROPFEN + 32:
        v = s.lage(b)
        for i in range(rnd.choice([1, 1, 2, 3])):
            tropfen(b + i * .75, rnd.choice(v) + rnd.choice([0, 12, 12]), .42)
        b += rnd.uniform(3, 6)
    for i, (b, d, v) in enumerate(s.akk):
        if b < TROPFEN + 32 or b >= ENDE - 16:
            continue
        leiter = [v[0], v[1], v[2], v[3], v[1] + 12, v[2] + 12, v[3] + 12]
        bas = BAS[AKK[i][2]]
        if b < BLAU:                                        # alle zwei Schläge eine kleine Welle
            for t0 in range(0, d, 4):
                tropfen(b + t0, bas if t0 % 8 == 0 else v[0], .38, 6)
                for q, z in enumerate((1, 2, 3, 4)):
                    if rnd.random() < .85:
                        tropfen(b + t0 + 1 + q * .5, leiter[z], .3 + .03 * q)
        elif b < STEIGEN:                                   # H-Dur: große, seltene Akkordbrechungen
            for t0 in (0, 8):
                for q, k in enumerate([bas, *leiter]):
                    tropfen(b + t0 + q * .3, k, .42 - .02 * q, 7)
        elif b < LICHT:                                     # Sextolen, Welle über vier Schläge
            welle = [0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1]
            dichte = .7 if b < STEIGEN + 16 else 1
            for t0 in range(0, d, 4):
                if t0 % 8 == 0:
                    tropfen(b + t0, bas, .5, 7)
                for q, z in enumerate(welle):
                    if q and rnd.random() < dichte * (.94 if q % 3 else 1):
                        tropfen(b + t0 + q / 3, leiter[z], (.25 + .1 * z / 6) * (1.15 if b >= SONNE else .95), 2.5)
        else:                                               # Licht: wieder Tropfen
            for t0 in range(0, min(d, 24), 4):
                for q in range(3 if t0 % 8 else 4):
                    tropfen(b + t0 + q * .75, leiter[(q * 2 + t0 // 4) % 7], .36 - .03 * q, 5)
    for q, k in enumerate((39, 46, 55, 58, 65, 70, 79)):
        tropfen(ENDE - 12 + q * .45, k, .42, 10)
    lin = lambda a, e, st, o=0: [(b, v[st] + o, d) for b, d, v in s.akk if a <= b < e]
    s.stimme('mitte', lin(TROPFEN + 16, LICHT + 16, 1), ein=4)
    s.stimme('hoch', t('eb5:16 | ab5:16 | f5:15', STEIGEN) + t('g5:12 f5:4 | bb5:16 | ab5:12 g5:4 | f5:16 | g5:12 bb5:4 | bb5:16 | c6:12 bb5:4 | bb5:16 | g5:16', SONNE), ein=3)
    # Chorthema (altes Hauptthema, auf ein Viertel der Geschwindigkeit gedehnt)
    s.stimme('chora', t('bb4:8 c5:8', SONNE - 16) + t('bb4:8 eb5:4 f5:4 | g5:16 | ab5:8 g5:4 eb5:4 | f5:16 | g5:8 bb5:4 ab5:4 | g5:16 | eb5:8 g5:4 eb5:4 | f5:12 d5:4 | eb5:16', SONNE), ein=1.8)
    s.stimme('choru', t('d#4:16 | f#4:16 | g#4:16 | f#4:16', BLAU) + t('g4:16 | ab4:16 | bb4:15', STEIGEN)
             + t('g4:16 | bb4:16 | c5:16 | bb4:16 | c5:16 | bb4:16 | ab4:16 | bb4:16 | g4:16 | eb4:16 | g4:16', SONNE), ein=3)
    for b in (0, 48, TROPFEN, 144, STEIGEN, SONNE, 368, LICHT, LICHT + 32):
        s.ton('schale', b * 2 ** (-476 / 1200), rnd.choice([74, 76]), 7, .5)
    s.length = ENDE
    return s


def eis(f1, f0, dauer, seed):
    """Eisknall: hohe Töne kommen zuerst an, tiefe später – ein fallender Pfiff mit leisem Knacken."""
    m = S(2.5)
    t = np.arange(m) / SR_
    f = f0 + (f1 - f0) * np.exp(-t / dauer)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR_) * np.exp(-t / (dauer * 2.4)) * np.minimum(1, t / .002)
    k = np.random.default_rng(seed).standard_normal(m) * np.exp(-t / .006) * .5
    return lp((y + k)[:, None].astype(np.float32) * np.ones((1, 2), np.float32), 3200)


SR_ = 44100


def extra(n, spb):
    r = random.Random(8)
    e = np.zeros((n, 2), np.float32)
    t = 9.0
    while t < (SONNE - 12) * spb:
        for i in range(r.choice([1, 1, 2, 3])):
            setzen(e, eis(r.uniform(1800, 3000), r.uniform(150, 420), r.uniform(.05, .14), r.randrange(999)), t + i * r.uniform(.15, .7), r.uniform(.3, 1), r.uniform(-.8, .8))
        t += r.uniform(9, 22) if t < TROPFEN * spb else r.uniform(16, 34)
    g = grund(n, [(77.782, .5), (38.891, .4), (116.54, .12)])
    k = curve(n, [(0, 0), (16, .7), (TROPFEN * spb, .8), ((BLAU - 3) * spb, .7), (BLAU * spb, 0), (STEIGEN * spb, 0), ((STEIGEN + 12) * spb, .6), ((SONNE - 2) * spb, 1),
                  (SONNE * spb, 1.1), (LICHT * spb, .8), (ENDE * spb, 0)])
    h = grund(n, [(61.735, .5), (123.47, .2)], 6)
    kh = curve(n, [(0, 0), ((BLAU - 2) * spb, 0), ((BLAU + 5) * spb, .7), ((STEIGEN - 6) * spb, .7), (STEIGEN * spb, 0)])
    w = hp(wind(n, [(0, 700), (SONNE * spb, 1400), (ENDE * spb, 900)], [(0, .6), (TROPFEN * spb, .8), (BLAU * spb, .4), ((SONNE - 2) * spb, 1.3), (SONNE * spb + 6, .3), (ENDE * spb, .3), (ENDE * spb + 10, 0)], 21), 400)
    b = np.zeros((n, 2), np.float32)
    for x, q, f in ((0, .05, 38.9), (BLAU, .10, 30.9), (SONNE, .17, 38.9), (368, .09, 38.9)):
        setzen(b, schlag(62, f, 8), x * spb, q)
    return dict(EIS=(e * .045, .3, .9), GRUND=((g * k[:, None] + h * kh[:, None]) * .018, 0, 0), WIND=(w * .012, .2, .3), SCHLAG=(b, .15, .5))
