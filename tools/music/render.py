"""billionSUNS – die sechs Stücke für Orchester und Chor offline rendern.

Benutzt Aufnahmen echter Instrumente aus Sonatina Symphonic Orchestra (SSO, CC Sampling Plus 1.0,
Mattias Westlund / Peter Eastman, https://github.com/peastman/sso).

Aufruf:
  python3 tools/music/render.py <SSO-Ordner> <Ausgabeordner> [Stück-ID …]
  <SSO-Ordner> ist der Ordner „Sonatina Symphonic Orchestra“ aus dem SSO-Repository.
Erzeugt <id>.mp3 je Stück und gibt Länge und Lautheit aus.
"""
import json
import os
import random
import re
import subprocess
import sys

import numpy as np
from scipy.signal import butter, oaconvolve, sosfilt

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sfz import SR, Instrument, key_num, render_note  # noqa: E402

# ---------- Orchesterbesetzung: Stimme → (SFZ-Datei, Panorama −1…1, Hallanteil) ----------
PARTS = {
    'vln1': ('Strings - Performance/1st Violins Sustain.sfz', -.55, .42),
    'vln2': ('Strings - Performance/2nd Violins Sustain.sfz', -.25, .42),
    'vla': ('Strings - Performance/Violas Sustain.sfz', .2, .42),
    'vc': ('Strings - Performance/Celli Sustain.sfz', .45, .38),
    'cb': ('Strings - Performance/Basses Sustain.sfz', .6, .32),
    'vcs': ('Strings - Performance/Cello Solo Sustain.sfz', .12, .36),
    'pzvc': ('Strings - Performance/Celli Pizzicato.sfz', .45, .35),
    'pzcb': ('Strings - Performance/Basses Pizzicato.sfz', .6, .3),
    'hn': ('Brass - Performance/Horns Sustain.sfz', -.3, .55),
    'fl': ('Woodwinds - Performance/Flute Solo 1 Sustain (looped).sfz', -.12, .45),
    'afl': ('Woodwinds - Performance/Alto Flute Solo Sustain (looped).sfz', -.08, .48),
    'ob': ('Woodwinds - Performance/Oboe Solo Sustain (looped).sfz', .08, .42),
    'eh': ('Woodwinds - Performance/Cor Anglais Solo Sustain (looped).sfz', .05, .46),
    'cl': ('Woodwinds - Performance/Clarinet Solo Sustain (looped).sfz', .18, .42),
    'hp': ('Concert Harp.sfz', -.6, .42),
    'cel': ('Percussion/Celeste.sfz', .35, .45),
    'glk': ('Percussion/Glockenspiel.sfz', .3, .5),
    'timp': ('Percussion/Timpani.sfz', -.05, .45),
    'ch': ('Chorus - Performance/Mixed Chorus.sfz', 0, .55),
    'pno': ('Grand Piano/Grand Piano.sfz', 0, .3),
}
# Spielweise je Stimme: Ein- und Ausschwingzeit (s), Überlappung bei Legato (s), zeitliche Streuung (s)
STYLE = {
    'vln1': dict(attack=.35, release=1.1, jit=.012), 'vln2': dict(attack=.35, release=1.1, jit=.012),
    'vla': dict(attack=.4, release=1.1, jit=.012), 'vc': dict(attack=.4, release=1.2, jit=.012),
    'cb': dict(attack=.5, release=1.2, jit=.01), 'vcs': dict(attack=.18, release=.7, jit=0),
    'hn': dict(attack=.5, release=1.0, jit=.01), 'ch': dict(attack=.7, release=1.4, jit=.01),
    'fl': dict(attack=.08, release=.45, jit=0), 'afl': dict(attack=.1, release=.5, jit=0),
    'ob': dict(attack=.06, release=.4, jit=0), 'eh': dict(attack=.08, release=.45, jit=0),
    'cl': dict(attack=.06, release=.45, jit=0),
    'pno': dict(attack=None, release=.6, jit=.008), 'hp': dict(attack=None, release=2.5, jit=.008),
    'cel': dict(attack=None, release=1.5, jit=.006), 'glk': dict(attack=None, release=2.0, jit=.006),
    'timp': dict(attack=None, release=3.0, jit=0), 'pzvc': dict(attack=None, release=.8, jit=.01),
    'pzcb': dict(attack=None, release=.8, jit=.01),
}


# Soloinstrumente, deren Proben nachgestimmt werden (bei Ensembles und Chor ist die Messung zu unsicher)
TUNE = {'vcs', 'fl', 'afl', 'ob', 'eh', 'cl'}
TUNE_CACHE = {}


def midi(s):
    return key_num(s) if isinstance(s, str) else s


def parse(text):
    """'e5:1.5 d5:.5 r:1 | …' → [(Schlag, Taste, Dauer, Gewicht)], Länge"""
    out, t = [], 0.0
    for tok in text.split():
        if tok == '|':
            continue
        p, d, *v = tok.split(':')
        d = float(d)
        if p != 'r':
            for k in p.split('+'):
                out.append((t, key_num(k), d, float(v[0]) if v else 1.0))
        t += d
    return out, t


class Score:
    def __init__(self, bpm):
        self.bpm, self.ev, self.lv = bpm, [], {}

    def n(self, part, t, keys, d, vel=.6, dyn=.5, **kw):
        for k in (keys.split() if isinstance(keys, str) else [keys]):
            self.ev.append(dict(p=part, t=t, k=midi(k), d=d, vel=vel, dyn=dyn, **kw))

    def mel(self, part, t, text, vel=.6, dyn=.55, tr=0, legato=True, **kw):
        notes, ln = parse(text)
        for i, (b, k, d, w) in enumerate(notes):
            first = i == 0 or notes[i - 1][0] + notes[i - 1][2] < b - 1e-6
            self.ev.append(dict(p=part, t=t + b, k=k + tr, d=d, vel=vel * w, dyn=dyn * (0.92 + 0.16 * w), legato=legato and not first, **kw))
        return ln

    def arp(self, part, t, chord, pat, vel=.5, dyn=.5):
        ks = [midi(x) for x in chord.split()]
        for b, i, d, *w in pat:
            self.ev.append(dict(p=part, t=t + b, k=ks[i], d=d, vel=vel * (w[0] if w else 1), dyn=dyn))

    def roll(self, part, t, chord, gap, d, vel=.5, dyn=.5):
        for i, k in enumerate(chord.split()):
            self.ev.append(dict(p=part, t=t + i * gap, k=midi(k), d=d - i * gap, vel=vel, dyn=dyn))

    def pad(self, t, voicing, d, dyn=.35, swell=True, **parts_vel):
        """Akkord über mehrere Stimmen: voicing = {'vla': 'a3 d4', 'vc': 'd3', …}"""
        for part, keys in voicing.items():
            for k in keys.split():
                self.ev.append(dict(p=part, t=t, k=midi(k), d=d, vel=.6, dyn=dyn, swell=swell))

    def level(self, **db):
        self.lv.update(db)


# ---------- Die Stücke (Komposition wie in v1.14, neu gesetzt für Orchester und Chor) ----------
P1_LH = ['c3 g3 d4 e4', 'b2 g3 d4 a4', 'a2 e3 c4 g4', 'e2 b2 g3 d4', 'f2 c3 a3 e4', 'e2 c3 g3 d4', 'd3 a3 c4 f4', 'g2 d3 c4 b3']
P1_PAD = [dict(cb='c2', vc='g2 e3', vla='g3', vln2='e4'), dict(cb='b1', vc='g2 d3', vla='g3', vln2='d4'),
          dict(cb='a1', vc='e3', vla='c4 g3', vln2='e4'), dict(cb='e2', vc='b2 g3', vla='d4', vln2='g4'),
          dict(cb='f2', vc='c3 a3', vla='e4', vln2='a4'), dict(cb='e2', vc='c3 g3', vla='e4', vln2='g4'),
          dict(cb='d2', vc='a2 f3', vla='c4', vln2='f4'), dict(cb='g1', vc='d3 g3', vla='c4', vln2='d4')]
P1_B = 'r:1 e5:1 g5:1 b5:1 | a5:2 g5:1 d5:1 | e5:3 c5:1 | d5:2 b4:2 | r:1 a4:1 c5:1 e5:1 | g5:2 e5:1 d5:1 | f5:1.5 e5:.5 d5:1 c5:1 | d5:4'
P1_C = 'g5:2 e5:1 c6:1 | b5:3 g5:1 | a5:2 e5:2 | g5:4 | a5:1 c6:1 a5:1 g5:1 | e5:4 | f5:2 a5:1 g5:1 | d5:2 b4:2'
P1_B2 = P1_B.replace('d5:4', 'b4:2 d5:2')


def lichtminuten():
    s = Score(66)
    A = [[0, 0, 4], [1.5, 1, 2.5, .85], [3, 2, 1, .8]]
    B = [[0, 0, 4], [1, 1, 3, .82], [2, 2, 2, .8], [3, 3, 1, .75]]
    t = 0
    for L in range(4):
        for k, c in enumerate(P1_LH):
            s.arp('pno', t + k * 4, c, A if L in (0, 3) else B, vel=.42)
            v = P1_PAD[k]
            if L == 0 and k >= 4:
                s.pad(t + k * 4, dict(vc=v['vc']), 4.3, dyn=.22)
            if L == 1:
                s.pad(t + k * 4, dict(cb=v['cb'], vc=v['vc'], vla=v['vla']), 4.3, dyn=.28)
            if L == 2:
                s.pad(t + k * 4, v, 4.3, dyn=.34)
                s.pad(t + k * 4, dict(ch=v['vla'] + ' ' + v['vln2']), 4.3, dyn=.3)
            if L == 3:
                s.pad(t + k * 4, dict(vc=v['vc'], vla=v['vla']), 4.3, dyn=.24 - .01 * k)
        if L == 1:
            s.mel('pno', t, P1_B, vel=.6, legato=False)
        if L == 2:
            s.mel('fl', t, P1_C, vel=.7, dyn=.45)
            s.mel('pno', t, P1_C, vel=.4, legato=False)
        if L == 3:
            s.mel('pno', t, P1_B2, vel=.52, legato=False)
        t += 32
    s.roll('pno', t, 'c2 g2 e3 b3 d4 g4 e5', .35, 12, vel=.45)
    s.roll('hp', t + 1, 'c3 g3 e4 b4 d5 g5', .3, 8, vel=.5)
    s.pad(t, dict(cb='c2', vc='g2 e3', vla='b3', vln2='d4 g4', ch='e4 g4'), 11, dyn=.26)
    s.level(pno=0, fl=-1, vc=-9, cb=-12, vla=-10, vln2=-11, ch=-12, hp=-8)
    return 'lichtminuten', 'Lichtminuten', s


P2_PAD = [dict(vla='a3 d4', vln2='a4'), dict(vla='bb3 eb4', vln2='g4'), dict(vla='g3 c4', vln2='eb4'), dict(vla='a3 d4', vln2='f#4')]
P2_A = 'r:2 a4:3 bb4:1 a4:2 | g4:4 bb4:2 g4:2 | eb4:4 d4:2 c4:2 | d4:6 r:2'
P2_B = 'd5:3 eb5:1 d5:2 c5:2 | bb4:4 g4:2 bb4:2 | c5:3 bb4:1 g4:2 eb4:2 | f#4:4 d4:4'


def station():
    s = Score(58)
    t = 0
    for L in range(4):
        for k, v in enumerate(P2_PAD):
            b = t + k * 8
            s.pad(b, dict(cb='d2', vc='d3'), 8.6, dyn=.3 if L == 0 else .36)
            s.pad(b, v, 8.6, dyn=.26 if L == 0 else .34)
            if L in (1, 2):
                s.pad(b, dict(hn=v['vla'].split()[0]), 8.4, dyn=.22)
            if L >= 2:
                s.pad(b, dict(ch=v['vla']), 8.6, dyn=.28)
                s.n('timp', b, 'd2', 3, vel=.5)
                s.n('timp', b + 4.5, 'd2', 3, vel=.3)
        if L == 1:
            s.mel('eh', t, P2_A, vel=.7, dyn=.5)
        if L == 2:
            s.mel('ch', t, P2_B, vel=.7, dyn=.5)
            s.mel('vln1', t, P2_B, vel=.6, dyn=.3)
        if L == 3:
            s.mel('vcs', t, P2_A, vel=.7, dyn=.5, tr=-12)
        if L in (0, 3):
            for k, nn in enumerate(['a5', 'g5', 'eb5', 'f#5']):
                s.n('hp', t + k * 8 + 2, nn, 4, vel=.45)
                s.n('cel', t + k * 8 + 2, nn, 3, vel=.25)
        t += 32
    s.pad(t, dict(cb='d2', vc='d3 a3', vla='d4', vln2='a4', ch='d4 a4'), 14, dyn=.3)
    s.n('hp', t + 2, 'd6', 6, vel=.4)
    s.level(eh=0, vcs=0, ch=-2, vln1=-8, vla=-9, vln2=-10, vc=-9, cb=-10, hn=-12, timp=-11, hp=-8, cel=-14)
    return 'station', 'Ferne Station', s


P3_PAD = [dict(vc='e3', vla='b3 d#4', vln2='g#4'), dict(vc='e3', vla='a#3 c#4', vln2='f#4'),
          dict(vc='c#3', vla='g#3 b3', vln2='e4'), dict(vc='a2', vla='e3 g#3', vln2='c#4')]
P3_BELL = ['e5 g#5 b5 d#6', 'f#5 a#5 c#6 e6', 'c#5 e5 g#5 b5', 'a4 c#5 e5 g#5']
P3_SP = [[0, 0, 3, 1], [1.5, 2, 3, .7], [3, 3, 3, .8], [4.5, 1, 3, .7], [6, 2, 3, .6]]
P3_EI = [[0, 0, 2, 1], [1, 1, 2, .7], [1.5, 2, 2, .8], [2.5, 3, 2, .7], [3, 2, 2, .6], [4, 1, 2, .8], [5, 2, 2, .7], [5.5, 3, 2, .8], [6.5, 2, 2, .6], [7, 1, 2, .6]]
P3_M1 = 'b4:3 d#5:1 e5:2 f#5:2 | g#5:4 f#5:2 e5:2 | e5:3 c#5:1 b4:4 | c#5:2 b4:2 g#4:4'
P3_M2 = 'd#5:2 e5:1 f#5:1 b5:4 | a#5:3 g#5:1 f#5:4 | g#5:2 e5:2 c#5:2 e5:2 | b4:8'


def orbit():
    s = Score(72)
    t = 0
    for L in range(4):
        for k, v in enumerate(P3_PAD):
            b = t + k * 8
            s.n('cb', b, 'e2', 8.6, dyn=.3)
            s.pad(b, v if L in (1, 2) else dict(vc=v['vc'], vla=v['vla']), 8.6, dyn=.3)
            if L in (1, 2):
                s.pad(b, dict(ch=v['vla']), 8.6, dyn=.25)
            s.arp('cel', b, P3_BELL[k], P3_EI if L in (1, 2) else P3_SP, vel=.55)
            if L in (1, 2):
                s.arp('hp', b, P3_BELL[k], [[0, 0, 4], [3, 2, 3, .7], [5.5, 1, 3, .7]], vel=.4)
        if L == 1:
            s.mel('fl', t, P3_M1, vel=.7, dyn=.45)
        if L == 2:
            s.mel('vln1', t, P3_M2, vel=.7, dyn=.4)
        if L == 3:
            s.pad(t, dict(hn='b3'), 16, dyn=.2)
            s.pad(t + 16, dict(hn='g#3'), 16, dyn=.18)
        t += 32
    s.pad(t, dict(cb='e2', vc='e3 b3', vla='g#4', vln2='d#5', ch='b4'), 12, dyn=.26)
    s.roll('hp', t, 'e4 g#4 b4 d#5 f#5', .5, 8, vel=.45)
    s.roll('cel', t + .25, 'e5 g#5 b5 d#6 f#6', .5, 6, vel=.4)
    s.level(fl=0, vln1=-1, cel=-6, hp=-9, vla=-10, vln2=-11, vc=-10, cb=-12, ch=-12, hn=-12)
    return 'orbit', 'Langsamer Orbit', s


P4_PAD = [(dict(vc='c3 g3', vla='d4 eb4'), 8), (dict(vc='ab2 eb3', vla='g3 c4'), 8), (dict(vc='f2 c3', vla='ab3 g4'), 8),
          (dict(vc='g2 d3', vla='c4'), 4), (dict(vc='g2 d3', vla='b3'), 4)]
P4_BASS = ['c2', 'ab1', 'f1', 'g1']
P4_A = 'g4:6 ab4:2 | g4:4 eb4:4 | f4:6 g4:1 ab4:1 | g4:8'
P4_B = 'c5:6 bb4:1 ab4:1 | g4:8 | ab4:4 c5:2 bb4:2 | g4:4 d4:4'
P4_P = 'r:4 g5:4 | r:4 eb5:4 | r:4 c5:4 | r:4 d5:4'


def heliopause():
    s = Score(54)
    t = 0
    for L in range(4):
        u = t
        for v, d in P4_PAD:
            s.pad(u, v, d + .6, dyn=.3 if L == 0 else .36)
            if L in (1, 2):
                s.pad(u, dict(hn=v['vc'].split()[-1]), d + .4, dyn=.24)
            if L == 2:
                s.pad(u, dict(ch=v['vla']), d + .6, dyn=.3)
            u += d
        for k, nn in enumerate(P4_BASS):
            s.n('cb', t + k * 8, nn, 8.6, dyn=.35)
        if L == 1:
            s.mel('vcs', t, P4_A, vel=.7, dyn=.5)
        if L == 2:
            s.mel('ch', t, P4_B, vel=.7, dyn=.5)
            for k in range(4):
                s.n('timp', t + k * 8, 'c2', 2, vel=.45)
                s.n('timp', t + k * 8 + .75, 'c2', 2, vel=.28)
        if L == 3:
            s.mel('pno', t, P4_P, vel=.5, legato=False)
            s.mel('cel', t, P4_P, vel=.25, legato=False)
        t += 32
    s.pad(t, dict(cb='c2', vc='c3 g3', vla='eb4', ch='g3 c4 eb4'), 16, dyn=.3)
    s.n('glk', t + 4, 'g5', 4, vel=.3)
    s.level(vcs=0, ch=-1, pno=-2, cel=-10, vla=-9, vc=-9, cb=-10, hn=-11, timp=-10, glk=-14)
    return 'heliopause', 'Heliopause', s


P5_LH = ['f2 c3 a3', 'e2 c3 g3', 'd2 a2 f3', 'bb1 f2 d3', 'a2 f3 c4', 'g2 d3 bb3', 'bb2 f3 a3', 'c3 g3 e4']
P5_PAD = [dict(vc='f3', vla='a3 c4'), dict(vc='e3', vla='g3 c4'), dict(vc='d3', vla='a3 f4'), dict(vc='bb2', vla='f3 d4'),
          dict(vc='a2', vla='f3 c4'), dict(vc='g2', vla='bb3 d4'), dict(vc='bb2', vla='f3 a3'), dict(vc='c3', vla='g3 e4')]
P5_A = 'a4:2 c5:1 | g4:3 | f4:2 a4:1 | d5:3 | c5:2 a4:1 | bb4:1.5 a4:.5 g4:1 | f4:3 | g4:3'
P5_B = 'c5:1 f5:2 | e5:3 | d5:1 f5:1 a5:1 | f5:3 | c5:2 f5:1 | d5:2 bb4:1 | a4:3 | g4:1 c5:2'


def welt():
    s = Score(78)
    W = [[0, 0, 3], [1, 1, 2, .75], [2, 2, 1, .75]]
    W2 = [[0, 0, 3], [1.5, 2, 1.5, .65]]
    t = 0
    for L in range(6):
        for k, c in enumerate(P5_LH):
            b = t + k * 3
            s.arp('pno', b, c, W2 if L == 5 else W, vel=.42)
            if L in (1, 2, 3, 4):
                s.n('pzcb', b, c.split()[0], 1, vel=.45)
            if L in (3, 4):
                s.pad(b, P5_PAD[k], 3.3, dyn=.26)
            if L == 5:
                s.pad(b, dict(vla=P5_PAD[k]['vla']), 3.3, dyn=.2)
        if L in (1, 3):
            s.mel('pno', t, P5_A, vel=.6, legato=False)
        if L == 2:
            s.mel('cl', t, P5_B, vel=.7, dyn=.45)
        if L == 4:
            s.mel('fl', t, P5_B, vel=.7, dyn=.45)
            s.mel('pno', t, P5_B, vel=.4, legato=False)
        if L == 5:
            s.mel('cel', t, P5_A, vel=.45, tr=12, legato=False)
            s.mel('pno', t, P5_A, vel=.38, tr=12, legato=False)
        t += 24
    s.roll('pno', t, 'f2 c3 a3 e4 g4 c5', .3, 9, vel=.42)
    s.roll('hp', t + .5, 'f3 c4 a4 e5 g5', .3, 7, vel=.42)
    s.pad(t, dict(vc='f2 c3', vla='a3 e4'), 9, dyn=.22)
    s.level(pno=0, cl=-1, fl=-1, cel=-4, pzcb=-10, vla=-11, vc=-11, hp=-8)
    return 'welt', 'Kleine Welt', s


P6_LH = ['eb2 bb2 f3 g3', 'c3 g3 bb3 eb4', 'ab2 eb3 g3 c4', 'bb2 f3 c4 d4']
P6_PAD = [dict(cb='eb2', vc='bb2 g3', vla='bb3'), dict(cb='c2', vc='g2 eb3', vla='g3'), dict(cb='ab1', vc='eb3 ab3', vla='c4'), dict(cb='bb1', vc='f3 bb3', vla='d4')]
P6_CH = ['g4 bb4', 'eb4 g4', 'eb4 ab4', 'f4 bb4']
P6_M = ['g5:2 f5:1 eb5:1 | bb4:4 | c5:2 eb5:1 g5:1 | f5:4',
        'bb5:2 ab5:1 g5:1 | eb5:3 g5:1 | ab5:2 g5:1 eb5:1 | f5:2 d5:2',
        'eb5:1 f5:1 g5:2 | c5:4 | ab4:2 c5:1 eb5:1 | d5:4']


def europa():
    s = Score(64)
    pat = [[0, 0, 4], [1, 1, 3, .8], [2.5, 2, 1.5, .75], [3, 3, 1, .78]]
    t = 0
    for L in range(8):
        for k, c in enumerate(P6_LH):
            b = t + k * 4
            s.arp('pno', b, c, [[0, 0, 4], [2, 2, 2, .65]] if L == 7 else pat, vel=.4)
            if 1 <= L <= 6:
                s.pad(b, P6_PAD[k], 4.4, dyn=.24 + .02 * min(L, 4))
            if 3 <= L <= 5:
                s.pad(b, dict(ch=P6_CH[k]), 4.4, dyn=.26)
            if L in (4, 6):
                nn = ['bb5', 'g5', 'eb6', 'f5'][k]
                s.n('hp', b + 2, nn, 4, vel=.45)
                s.n('cel', b + 2, nn, 3, vel=.3)
        m = [None, ('pno', 0), ('ob', 1), ('vln1', 2), ('fl', 0), ('vcs', 1), None, None][L]
        if m:
            part, i = m
            s.mel(part, t, P6_M[i], vel=.62 if part == 'pno' else .7, dyn=.45, tr=-12 if part == 'vcs' else 0, legato=part != 'pno')
        t += 16
    s.roll('pno', t, 'eb2 bb2 g3 d4 f4 bb4', .32, 10, vel=.42)
    s.roll('hp', t + .5, 'eb3 bb3 g4 d5 f5', .32, 8, vel=.4)
    s.pad(t, dict(cb='eb2', vc='bb2 g3', vla='d4', ch='g4 bb4'), 10, dyn=.26)
    s.level(pno=0, ob=-1, vln1=-1, fl=-1, vcs=0, vla=-10, vc=-10, cb=-12, ch=-12, hp=-8, cel=-11)
    return 'europa', 'Dämmerung auf Europa', s


PIECES = [lichtminuten, station, orbit, heliopause, welt, europa]


# ---------- Rendern ----------
def k_weight(x):
    """K-Gewichtung (BS.1770) angenähert: Hochpass 60 Hz + Höhenanhebung +4 dB ab ~1,7 kHz"""
    A, w = 10 ** (4 / 40), 2 * np.pi * 1681 / SR
    cs, al = np.cos(w), np.sin(w) / 2 * np.sqrt(2)
    b0, b1, b2 = A * ((A + 1) + (A - 1) * cs + 2 * np.sqrt(A) * al), -2 * A * ((A - 1) + (A + 1) * cs), A * ((A + 1) + (A - 1) * cs - 2 * np.sqrt(A) * al)
    a0, a1, a2 = (A + 1) - (A - 1) * cs + 2 * np.sqrt(A) * al, 2 * ((A - 1) - (A + 1) * cs), (A + 1) - (A - 1) * cs - 2 * np.sqrt(A) * al
    sos = np.vstack([butter(2, 60, 'hp', fs=SR, output='sos'), [[b0 / a0, b1 / a0, b2 / a0, 1, a1 / a0, a2 / a0]]])
    return sosfilt(sos, x, axis=0)


def loudness(x):
    """vereinfachte, gegatete Lautheit (dB) für den Stimmenabgleich"""
    y = k_weight(x)
    B = int(SR * .4)
    p = np.array([np.mean(y[i:i + B] ** 2) for i in range(0, len(y) - B, B // 2)]) + 1e-12
    db = 10 * np.log10(p)
    g = p[db > -70]
    if not len(g):
        return -120
    rel = 10 * np.log10(g.mean()) - 10
    g = p[db > rel]
    return 10 * np.log10(g.mean())


def hall_ir(rt=3.0, seed=7):
    rng = np.random.default_rng(seed)
    n = int(SR * rt * 1.2)
    t = np.arange(n) / SR
    ir = np.zeros((n, 2), dtype=np.float32)
    bands = [(butter(2, 250, 'lp', fs=SR, output='sos'), 1.2), (butter(2, [250, 2500], 'bp', fs=SR, output='sos'), 1.0),
             (butter(2, [2500, 7000], 'bp', fs=SR, output='sos'), .6), (butter(2, 7000, 'hp', fs=SR, output='sos'), .3)]
    for ch in range(2):
        noise = rng.standard_normal(n)
        late = np.zeros(n)
        for sos, f in bands:
            late += sosfilt(sos, noise) * np.exp(-6.9 * t / (rt * f))
        late *= np.clip((t - .018) / .06, 0, 1)
        ir[:, ch] = late
        for _ in range(22):
            d = rng.uniform(.006, .085)
            i = int((d + .004 * ch) * SR)
            ir[i, ch] += rng.choice([-1, 1]) * .5 * np.exp(-d * 18)
    ir /= np.sqrt(np.sum(ir ** 2) / 2)
    return ir


def render(fn, sso, outdir):
    pid, title, s = fn()
    spb = 60 / s.bpm
    rnd = random.Random(pid)
    insts, stems = {}, {}
    last_end = {}
    ev = sorted(s.ev, key=lambda e: (e['p'], e['t']))
    for e in ev:
        p = e['p']
        if p not in insts:
            insts[p] = Instrument(os.path.join(sso, PARTS[p][0]))
            if p in TUNE:
                insts[p].autotune(TUNE_CACHE)
        st = STYLE[p]
        t0 = e['t'] * spb + rnd.uniform(-1, 1) * st['jit']
        dur = e['d'] * spb
        att, rel = st['attack'], st['release']
        if e.get('legato'):
            att = min(att or .05, .07)   # gebundene Folgetöne: weicher Übergang statt neuem Ansatz
            t0 -= .03
            dur += .09
        if e.get('swell'):
            att = max(att or 0, min(1.6, dur * .3))
        vel = max(.05, min(1, e['vel'] * rnd.uniform(.95, 1.05)))
        y = render_note(insts[p], e['k'], dur, vel=vel, dyn=e['dyn'], attack=att, release=rel, rr=rnd.randrange(2))
        if y is None:
            print(f'  ! {pid}: {p} hat keine Probe für Taste {e["k"]}', file=sys.stderr)
            continue
        if e.get('swell'):
            n = len(y)
            tt = np.arange(n) / SR
            y *= (0.82 + 0.18 * np.sin(np.pi * np.clip(tt / max(dur, .1), 0, 1)))[:, None].astype(np.float32)
        i0 = max(0, int(t0 * SR))
        buf = stems.setdefault(p, np.zeros((int((s_len(s) * spb + 20) * SR), 2), dtype=np.float32))
        j = min(len(buf), i0 + len(y))
        buf[i0:j] += y[:j - i0]
        last_end[p] = max(last_end.get(p, 0), j)
    end = max(last_end.values())
    # Stimmen abgleichen: gewünschte relative Lautheit je Stimme (s.level), Bezug = lauteste Vorgabe
    mix_dry = np.zeros((end, 2), dtype=np.float32)
    send = np.zeros((end, 2), dtype=np.float32)
    info = {}
    for p, buf in stems.items():
        buf = buf[:end]
        lv = loudness(buf)
        g = 10 ** ((s.lv.get(p, -10) - 23 - lv) / 20)      # jede Stimme auf (Vorgabe − 23) dB
        pan = PARTS[p][1]
        a = (pan + 1) * np.pi / 4
        buf = buf * g
        buf[:, 0] *= np.cos(a) * np.sqrt(2)
        buf[:, 1] *= np.sin(a) * np.sqrt(2)
        mix_dry += buf
        send += buf * PARTS[p][2]
        info[p] = round(lv, 1)
    ir = hall_ir()
    wet = np.stack([oaconvolve(send[:, c], ir[:, c]) for c in range(2)], axis=1)[:end + len(ir)]
    out = np.zeros((len(wet), 2), dtype=np.float32)
    out[:end] += mix_dry * .85
    out += wet * .7
    out = sosfilt(butter(2, 28, 'hp', fs=SR, output='sos'), out, axis=0).astype(np.float32)
    # Ende: Stille abschneiden, sanft ausblenden
    lvl = np.abs(out).max(axis=1)
    last = np.nonzero(lvl > 10 ** (-70 / 20) * lvl.max())[0][-1]
    out = out[:last + SR // 2]
    fade = int(SR * 1.5)
    out[-fade:] *= np.linspace(1, 0, fade)[:, None]
    os.makedirs(outdir, exist_ok=True)
    raw = os.path.join(outdir, pid + '.f32')
    out.astype('<f4').tofile(raw)
    mp3 = os.path.join(outdir, pid + '.mp3')
    # Lautheit angleichen (EBU R128, −18 LUFS, Spitze ≤ −1,5 dBTP): erst messen, dann linear verstärken (kein Pumpen)
    src = ['ffmpeg', '-hide_banner', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', raw]
    ln = 'loudnorm=I=-18:TP=-1.5:LRA=20'
    m = subprocess.run(src + ['-af', ln + ':print_format=json', '-f', 'null', '-'], capture_output=True, text=True, check=True).stderr
    m = json.loads(m[m.rindex('{'):m.rindex('}') + 1])
    gain = -18 - float(m['input_i'])
    # feste Verstärkung; seltene Spitzen (Flügelanschläge) fängt ein vorausschauender Begrenzer bei −2 dBFS ab
    af = f'volume={gain:.2f}dB,alimiter=limit=0.79:attack=5:release=120:level=0'
    subprocess.run(src + ['-af', af, '-ar', str(SR), '-c:a', 'libmp3lame', '-q:a', '5',
                          '-metadata', f'title={title}', '-metadata', 'artist=billionSUNS', mp3], capture_output=True, text=True, check=True)
    r = subprocess.run(['ffmpeg', '-hide_banner', '-i', mp3, '-af', ln + ':print_format=json', '-f', 'null', '-'], capture_output=True, text=True, check=True).stderr
    r = json.loads(r[r.rindex('{'):r.rindex('}') + 1])
    print(f"  {pid}: Verstärkung {gain:+.1f} dB → {r['input_i']} LUFS, Spitze {r['input_tp']} dBTP, Spanne {r['input_lra']} LU")
    os.remove(raw)
    print(f'{pid}: {len(out) / SR:.0f} s, Stimmen {json.dumps(info)}')
    return dict(id=pid, title=title, dur=round(len(out) / SR, 1))


def s_len(s):
    return max(e['t'] + e['d'] for e in s.ev)


if __name__ == '__main__':
    sso, outdir = sys.argv[1], sys.argv[2]
    only = set(sys.argv[3:])
    res = [render(f, sso, outdir) for f in PIECES if not only or f.__name__ in only]
    print(json.dumps(res, ensure_ascii=False))
