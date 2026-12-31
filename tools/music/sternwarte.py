"""billionSUNS – „Sternwarte“ neu: a-Moll → C-Dur, 60 bpm, etwa 8¾ Minuten. Der echte Himmel spielt.

Eigener Kern: Jeder Ton ist ein Stern. Zwölf Stunden Himmel über Berlin in der Neujahrsnacht (31.12.2026 18:00 bis 1.1.2027 6:00 MEZ),
eine Stunde je 40 Schläge. Wenn ein Stern genau im Süden steht (oder zwischen Pol und Zenit durchgeht), erklingt er:
  Höhe über dem Horizont → Tonhöhe · Helligkeit → Lautstärke · Sternfarbe → Instrument
  blau = Metallophon, weiß = Filzklavier, gelb = Gitarre, rot = Marimba; schwache Sterne = leises Funkeln.
Sirius steht kurz nach Mitternacht am höchsten, das ist der Höhepunkt. Daten: js-Katalog der App (data/catalog.json).
"""
import json
import math
import os
import random
from datetime import datetime, timedelta

import numpy as np
from amb import Stueck
from cine import S, curve, lp
from misch import grund, schlag, setzen
from misch5 import echo
from score import chord, voice_progression

TITEL, BPM = 'Sternwarte', 60
VOR, JE_STUNDE = 16, 40
BREITE, LAENGE = 52.52, 13.405
ABEND = datetime(2026, 12, 31, 17)                          # Weltzeit
ENDE = VOR + 12 * JE_STUNDE + 24


def sternzeit(dt):
    T = (dt - datetime(2000, 1, 1, 12)).total_seconds() / 86400
    return (280.46061837 + 360.98564736629 * T + LAENGE) % 360


def himmel(grenze):
    """[(Schlag, Höhe°, Helligkeit, Farbe, Name)] aller Sterne, die in der Nacht den Meridian überqueren"""
    a, tag = sternzeit(ABEND), 360.98564736629
    out = []
    for ra, dek, mag, bv, name, *_ in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../data/catalog.json')))['stars']:
        h = 90 - abs(BREITE - dek)
        std = ((ra - a) % 360) / tag * 24
        if mag <= grenze and std < 12 and h > 4:
            out.append((VOR + std * JE_STUNDE, h, mag, bv or 0, name or ''))
    return sorted(out)


STERNE = himmel(4.6)
WO = {q[4]: q[0] for q in STERNE if q[4]}
SIRIUS = WO['Sirius']                                       # Schlag 263
FORM = [('Am9', 32), ('Fmaj7', 24), ('Am9', 24), ('Dm9', 24), ('Fmaj7', 24), ('Am9', 24),             # bis 152
        ('Cadd9', 24), ('G/B', 16), ('Am9', 24), ('Fmaj7', 24), ('Gsus4', 22),                       # bis 262
        ('Cadd9', 25), ('Fmaj7', 24), ('Am9', 24), ('Em7', 24), ('Fmaj7', 24), ('Dm9', 24), ('Gsus4', 24), ('Cadd9', 24), ('Fmaj7', 24), ('Am9', 24), ('Cadd9', 17)]
AKK, _b = [], 0
for _s, _d in FORM:
    AKK.append((_b, _d, _s))
    _b += _d
assert _b == ENDE and abs(SIRIUS - 263) < 1.5, (_b, ENDE, SIRIUS)
RAUM = (2.4, 8.0, 160)
CELLO_HALL = (.4, .45)
_c = lambda name, z, k, a, e, lu, dt=.6: (round(WO[name] + dt, 1), z, k, a, e, 0, lu, -.12)
CELLO = [_c('Hamal', 'vc_wist', 45, 0, 12, -28.5), _c('Aldebaran', 'vc_awe', 62, 0, 9, -28), _c('Capella', 'vc_wist', 67, 0, 9.5, -27.5, 3), _c('Beteigeuze', 'vc_mel', 69, 0, 12, -27),
         _c('Sirius', 'vc_awe', 72, 0, 9.8, -26), _c('Prokyon', 'vc_awe', 76, 0, 8, -26.5), _c('Pollux', 'vc_mel', 72, 1.5, 12, -27.5, 11), _c('Alphard', 'vc_awe', 48, 0, 8.8, -28.5), _c('Regulus', 'vc_wist', 62, 0, 12, -28),
         _c('Dubhe', 'vc_wist', 69, 0, 7.8, -28.5)]
SPUR = dict(
    blau=dict(z='metall', lu=-33, pan=.3, h1=.45, h2=.65, hp=200, eq=[('shelf_hi', 4000, -5)], echo=(2, .3)),
    weiss=dict(z='felt', lu=-30, pan=-.1, h1=.4, h2=.4, hp=50),
    nah=dict(z='upclose', lu=-31.5, pan=-.1, h1=.35, h2=.35, hp=50),
    gelb=dict(z='gitarre', lu=-32.5, pan=-.38, h1=.4, h2=.4, hp=80, eq=[('shelf_hi', 4500, -3)]),
    rot=dict(z='arp', lu=-33, pan=.12, h1=.45, h2=.5, hp=80, eq=[('shelf_hi', 2500, -4)], echo=(3, .3)),
    boden=dict(z='vc_tasto', art='streich', lu=-31, pan=-.05, h1=.35, h2=.35, dunkel=800, hell=3000,
               kv=[(4, 0), (24, .5), (150, .6), (SIRIUS - 30, .7), (SIRIUS, 1), (330, .8), (430, .5), (ENDE - 10, 0)]),
    himmel=dict(z='css', art='streich', lu=-33, pan=.15, h1=.45, h2=.6, dunkel=1200, hell=4800,
                kv=[(90, 0), (120, .35), (200, .55), (SIRIUS - 24, .5), (SIRIUS - 1, 1), (SIRIUS + 40, .8), (370, .5), (440, 0)]),
    himmel2=dict(z='csl', art='streich', lu=-32.5, pan=-.2, h1=.45, h2=.5, dunkel=1000, hell=3800,
                 kv=[(150, 0), (180, .45), (SIRIUS - 24, .5), (SIRIUS - 1, 1), (SIRIUS + 40, .8), (370, .4), (460, .3), (ENDE - 8, 0)]),
    chor=dict(z='chor_ahh', art='streich', lu=-31, pan=.05, h1=.5, h2=.8, dunkel=2000, hell=6500,
              kv=[(SIRIUS - 26, 0), (SIRIUS - 8, .35), (SIRIUS + 1, 1), (SIRIUS + 40, .8), (SIRIUS + 70, .4), (SIRIUS + 84, 0)]))


def akkord(b):
    return next(s for x, d, s in reversed(AKK) if x <= max(0, min(b, ENDE - 1)))


def tonvorrat(b, lo, hi):
    """Akkordtöne plus die leiterfremd-freien Töne der C-Dur-Pentatonik, die nicht reiben"""
    _, pcs, _ = chord(akkord(b))
    frei = [p for p in (0, 2, 4, 7, 9) if not any((p - q) % 12 in (1, 11) for q in pcs)]
    erl = set(pcs) | set(frei)
    return [k for k in range(lo, hi + 1) if k % 12 in erl]


def hoehe(b, h, lo, hi):
    v = tonvorrat(b, lo, hi)
    return v[min(len(v) - 1, int((h / 90) ** .9 * len(v)))]


def build():
    s = Stueck('sternwarte', TITEL, BPM)
    prev = None
    for b, d, sym in AKK:
        prev = voice_progression([sym], 4, start=prev)[0]
        s.akk.append((b, d, prev))
    rnd = random.Random(1)
    letzter = {}
    for b, h, mag, bv, name in STERNE:
        if mag > 3.75:
            continue
        v = min(.85, max(.2, .62 - .11 * mag))
        spur, lo, hi = ('blau', 60, 91) if bv < .02 else ('weiss', 45, 88) if bv < .55 else ('gelb', 45, 81) if bv < 1.12 else ('rot', 45, 79)
        k = hoehe(b, h, lo, hi)
        if (spur, k) in letzter and b - letzter[spur, k] < .3:
            continue
        letzter[spur, k] = b
        s.ton(spur, b, k, 5, v)
        if spur == 'weiss':
            s.ton('nah', b, k, 5, v)
        if mag < 2.2:                                        # helle Sterne: Oktave und Quinte klingen mit
            for spur2 in ('weiss', 'nah'):
                s.ton(spur2, b + .02, max(36, k - 24 if k >= 60 else k - 12), 8, v * .8)
        if mag < 1.3:
            for i, q in enumerate(tonvorrat(b, k - 9, k + 14)[::2]):
                s.ton('weiss', b + .18 + i * .16, q, 8, v * .55)
                s.ton('blau', b + .3 + i * .22, q + 12, 6, v * .5)
    for i in range(7):                                       # Mitternacht: ein tiefer Glockenton, dann Stille bis Sirius
        s.ton('nah', VOR + 6 * JE_STUNDE + i * .03, (36, 43, 48, 55, 60, 67, 72)[i], 9, .42)
    BAS = {'Am9': 45, 'Fmaj7': 41, 'Dm9': 38, 'Cadd9': 36, 'G/B': 47, 'Gsus4': 43, 'Em7': 40}
    s.stimme('boden', [(b, BAS[y], d) for b, d, y in AKK], ein=4)
    s.stimme('himmel', [(b, v[3], d) for b, d, v in s.akk if 80 <= b < 440], ein=4)
    s.stimme('himmel2', [(b, v[1], d) for b, d, v in s.akk if b >= 128], ein=4)
    s.stimme('chor', s.text('e5:24 | d5:22 | g5:25 | a5:24 | g5:24 | g5:20', 216), ein=3)
    s.length = ENDE
    return s


def extra(n, spb):
    """Schwache Sterne: winzige Sinusglocken, breit verteilt; Osten links, Westen rechts wandert nicht, der Zufall streut"""
    r = random.Random(6)
    y = np.zeros((n, 2), np.float32)
    t = np.arange(S(3.2)) / 44100
    for b, h, mag, bv, _ in STERNE:
        if mag <= 3.75:
            continue
        k = hoehe(b, h, 84, 108)
        f = 440 * 2 ** ((k - 69) / 12)
        x = (np.sin(2 * np.pi * f * t) * np.exp(-t / .7) + .3 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t / .12)) * np.minimum(1, t / .004)
        setzen(y, x[:, None].astype(np.float32) * np.ones((1, 2), np.float32), b * spb, 10 ** (-(mag - 3.75) * .5) * r.uniform(.7, 1), r.uniform(-.85, .85))
    y = lp(y, 5200)
    y = y + echo(y, 1.5, .4, 4)
    g = np.zeros((n, 2), np.float32)
    F = {'Am9': 55.0, 'Fmaj7': 43.654, 'Dm9': 36.708, 'Cadd9': 65.406, 'G/B': 61.735, 'Gsus4': 48.999, 'Em7': 41.203}
    for f in set(F.values()):
        x = grund(n, [(f, .5), (2 * f, .12)], int(f))
        for b, d, sym in AKK:
            if F[sym] == f:
                g += x * curve(n, [(0, 0), (max(0, b - 2), 0), (b + 3, 1), (b + d - 2, 1), (min(b + d + 3, ENDE + 6), 0)])[:, None]
    g *= curve(n, [(0, .4), (120, .7), (SIRIUS - 4, .8), (SIRIUS, 1.2), (360, .7), (ENDE, .4)])[:, None]
    s = np.zeros((n, 2), np.float32)
    for b, q, f in ((VOR, .08, 55), (VOR + 6 * JE_STUNDE, .13, 49), (SIRIUS, .2, 32.7)):
        setzen(s, schlag(60, f, 9), b * spb, q)
    return dict(FUNKELN=(y * .036, .4, .9), GRUND=(g * .016, 0, 0), SCHLAG=(s, .15, .6))
