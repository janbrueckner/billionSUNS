"""billionSUNS – Stücke mit Leitmotiven (ab v1.26): elektronisches Fundament, darauf ein artikuliertes Orchester.

Grundsatz (aus der Analyse der Vorbilder):
- Das Fundament ist synthetisch und stimmrein: Bass, Flächen und ein Puls in Achteln aus analoger (additiver) Synthese
  mit resonantem Tiefpass. Kein Paulstretch, kein Schwimmen der Tonhöhe.
- Alles bezieht sich auf einen gemeinsamen Puls; die Tiefe trägt (viel Energie unter C3).
- Das Orchester spielt mit natürlichen Einsätzen: Ostinati (Staccato), Akkorde und das Motiv – immer als Gruppe und
  geschichtet (Hörner + Celli + Synth), nie als frei liegende Solo-Linie.
- Leitmotive: Die Erde hat ein eigenes Motiv (Quinte aufwärts, dann absteigend), das in mehreren Tonarten wiederkehrt.

Aufruf:
  python3 suite.py <sso> <vsco2> <vcsl> <Ausgabeordner> [Stück …]
"""
import json
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cine  # noqa: E402
from cine import (ROOT, S, VS, Mix, curve, gong, glass, master, pan_g, reverse_gong,  # noqa: E402
                  swell_cymbal, timp_roll)
from render import PARTS, parse  # noqa: E402
from sfz import SR, key_num, render_note  # noqa: E402

PARTS.update({
    'vcst': ('Strings - Performance/Celli Staccato.sfz', .4, .3),
    'cbst': ('Strings - Performance/Basses Staccato.sfz', .55, .3),
    'vlast': ('Strings - Performance/Violas Staccato.sfz', .2, .3),
    'tbn': ('Brass - Performance/Trombones Sustain.sfz', .25, .5),
    'vlntr': ('Strings - Performance/1st Violins Tremolo.sfz', -.5, .4),
})


def hzk(k):
    return 440 * 2 ** ((k - 69) / 12)


# ---------------- Synthese ----------------
def _harm(f, fc, q):
    """Betrag eines resonanten 4-Pol-Tiefpasses (zwei 2-Pol-Stufen) bei Frequenz f."""
    x = f / fc
    g2 = 1 / np.sqrt((1 - x * x) ** 2 + (x / q) ** 2)
    return g2 * g2


def osc(freq, fc, q=.9, wave='saw', phase=0.0, fmax=15000):
    """Bandbegrenzter Oszillator (additiv) mit resonantem Tiefpass. freq, fc: Arrays je Abtastwert."""
    freq = np.asarray(freq, float)
    ph = 2 * np.pi * np.cumsum(freq) / SR + phase
    f0 = float(freq.min())
    out = np.zeros(len(freq))
    hmax = int(fmax / max(f0, 20))
    for h in range(1, max(1, hmax) + 1):
        if wave == 'square' and h % 2 == 0:
            continue
        amp = 1 / h if wave in ('saw', 'square') else (1 / h ** 2 if h % 2 else 0)
        if amp == 0:
            continue
        g = amp * _harm(h * freq, fc, q)
        if g.max() < 3e-4:
            if h * f0 > fc.max() * 3:
                break
            continue
        out += g * np.sin(h * ph)
    return out


def synpad(keys, dur, fc_pts, amp_pts, q=.8, det=(-6, -2, 2, 6), wave='saw', width=1.0, seed=0):
    """Polyphone Synth-Fläche: je Ton mehrere fest verstimmte Oszillatoren (ruhige Schwebung, stabile Tonhöhe)."""
    n = S(dur)
    rng = np.random.default_rng(seed)
    fc = curve(n, fc_pts).astype(float)
    out = np.zeros((n, 2), np.float32)
    ks = [key_num(k) for k in keys.split()]
    for k in ks:
        for j, c in enumerate(det):
            f = np.full(n, hzk(k) * 2 ** (c / 1200))
            y = osc(f, fc, q, wave, rng.uniform(0, 6.3)).astype(np.float32)
            p = ((j / max(1, len(det) - 1)) - .5) * 1.4 * width
            out += y[:, None] * pan_g(p)
    out /= len(ks) * len(det)
    return out * curve(n, amp_pts)[:, None]


def synbass(text, spb, fc_base=180, env_amt=700, q=1.0, glide=.03, sub_g=.45):
    """Monophoner Bass (Säge + Sinus-Grundton), Filter öffnet bei jedem Ton kurz; durchgehende Phase."""
    notes, ln = parse(text)
    t0 = 0
    n = S(ln * spb + .3)
    t = np.arange(n) / SR
    f = np.zeros(n)
    amp = np.zeros(n)
    fc = np.full(n, float(fc_base))
    for i, (b, k, d, w) in enumerate(notes):
        s0, s1 = S(t0 + b * spb), min(n, S(t0 + (b + d) * spb))
        if s0 >= n:
            break
        f[s0:s1] = hzk(k)
        tt = t[s0:s1] - t[s0]
        a = np.minimum(1, tt / .012) * (.78 + .22 * np.exp(-tt / .35)) * w
        rel = np.clip((t[s1 - 1] - t[s0:s1] + .0) / .06, 0, 1)
        amp[s0:s1] = a * np.minimum(1, rel + (i + 1 < len(notes) and abs(notes[i + 1][0] - (b + d)) < 1e-6))
        fc[s0:s1] = fc_base + env_amt * w * np.exp(-tt / .28)
    # Tonhöhe gleitet kurz
    nz = f > 0
    if nz.any():
        f[~nz] = f[nz][0]
        k = np.exp(-1 / (glide * SR))
        from scipy.signal import lfilter
        f = lfilter([1 - k], [1, -k], f)
    amp = cine.smooth(amp, .004)
    y = osc(f, fc, q, 'saw') * .7 + sub_g * np.sin(2 * np.pi * np.cumsum(f) / SR)
    return (y * amp)[:, None].astype(np.float32) * np.ones((1, 2), np.float32)


def pluck(k, vel=.6, dur=1.2, fc0=500, env=2600, q=1.3, decay=.22, wave='saw', seed=0):
    """Artikulierter Synth-Ton für Arpeggios: Filterhüllkurve mit Resonanz, klarer Einsatz."""
    n = S(dur)
    t = np.arange(n) / SR
    rng = np.random.default_rng(seed)
    fc = fc0 + env * vel * np.exp(-t / decay)
    f = np.full(n, hzk(key_num(k) if isinstance(k, str) else k))
    y = osc(f, fc, q, wave, rng.uniform(0, 6.3)) * .6 + osc(f * 2 ** (4 / 1200), fc, q, wave, rng.uniform(0, 6.3)) * .4
    a = np.minimum(1, t / .003) * np.exp(-t / (dur / 4))
    a[-S(.02):] *= np.linspace(1, 0, S(.02))
    return (y * a * vel)[:, None].astype(np.float32) * np.ones((1, 2), np.float32)


def thump(vel=.8):
    """Weicher, tiefer Herzschlag (Sinus mit fallender Tonhöhe)."""
    n = S(.6)
    t = np.arange(n) / SR
    f = 42 + 38 * np.exp(-t / .045)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / .16) * np.minimum(1, t / .004)
    return (y * vel)[:, None].astype(np.float32) * np.ones((1, 2), np.float32)


def riser(dur, f0=300, f1=6000, seed=0):
    """Gefiltertes Rauschen, das ansteigt (Spannung vor dem Umschlag)."""
    from scipy.signal import butter, sosfilt
    n = S(dur)
    rng = np.random.default_rng(seed)
    x = rng.standard_normal((n, 2)).astype(np.float32)
    out = np.zeros_like(x)
    seg = S(.05)
    fs = np.geomspace(f0, f1, n // seg + 1)
    for i in range(0, n, seg):
        sos = butter(2, [fs[i // seg] * .7, fs[i // seg] * 1.4], 'bp', fs=SR, output='sos')
        out[i:i + seg] = sosfilt(sos, x[max(0, i - 2000):i + seg], axis=0)[-len(x[i:i + seg]):]
    return out * curve(n, [(0, 0), (dur * .9, 1), (dur, 0)])[:, None] * .5


# ---------------- Orchester ----------------
def chord(part, keys, dur, dyn=.45, vel=.5, attack=.35, release=1.6, rr=0):
    ks = keys.split()
    out = None
    for i, k in enumerate(ks):
        y = render_note(cine.get(part), key_num(k), dur, vel=vel, dyn=dyn, attack=attack, release=release, rr=rr + i)
        if y is None:
            print(f'  ! keine Probe: {part} {k}', file=sys.stderr)
            continue
        out = y if out is None else (np.pad(out, ((0, max(0, len(y) - len(out))), (0, 0))) +
                                     np.pad(y, ((0, max(0, len(out) - len(y))), (0, 0))))
    return out if out is not None else np.zeros((1, 2), np.float32)


def theme(m, stem, part, text, t0, spb, dyn=.5, tr=0, over=.18, attack=.06, release=1.2, arc=.25, g=1.0):
    """Motiv mit natürlichen Einsätzen, Töne überlappen leicht; Stärke folgt dem Bogen der Phrase."""
    notes, ln = parse(text)
    if not notes:
        return
    b0, b1 = notes[0][0], notes[-1][0] + notes[-1][2]
    for i, (b, k, d, w) in enumerate(notes):
        u = (b - b0) / max(1e-6, b1 - b0)
        sh = 1 - arc + arc * 1.3 * np.sin(np.pi * min(1, u * 1.1))
        dd = d * spb + over
        y = render_note(cine.get(part), k + tr, dd, vel=min(1, dyn * w * sh + .1), dyn=min(1, dyn * w * sh),
                        attack=attack if i else attack * 2, release=release, rr=i)
        if y is not None:
            m.add(stem, t0 + b * spb, y, g)


def ostinato(m, stem, part, text, t0, spb, pat, dyn=.45, g=1.0, oct_=0):
    """Achtel-Ostinato auf den Tönen einer Basslinie: pat = Akzente je Achtel innerhalb eines Basstons."""
    notes, _ = parse(text)
    j = 0
    for b, k, d, w in notes:
        steps = int(round(d * 2))
        for s in range(steps):
            a = pat[j % len(pat)]
            j += 1
            if a <= 0:
                continue
            y = render_note(cine.get(part), k + oct_, .22, vel=min(1, dyn * a * w), dyn=min(1, dyn * a * w), release=.35, rr=j)
            if y is not None:
                m.add(stem, t0 + (b + s * .5) * spb + np.random.default_rng(j).normal(0, .003), y, g)


def arp(m, stem, chords, t0, bar, pat, vel=.5, fc0=450, env=2200, fc_ramp=None, q=1.3, dur=1.1, g=1.0):
    """Arpeggiator in Achteln (bar = Takt in s, 8 Schritte); fc_ramp: (Start, Ende) für die Grundöffnung."""
    for i, c in enumerate(chords):
        ks = c.split()
        for s, idx in enumerate(pat):
            if idx is None:
                continue
            u = (i * 8 + s) / max(1, len(chords) * 8 - 1)
            base = fc0 if fc_ramp is None else fc_ramp[0] + (fc_ramp[1] - fc_ramp[0]) * u
            acc = 1.0 if s % 4 == 0 else .72 if s % 2 == 0 else .6
            m.add(stem, t0 + i * bar + s * bar / 8, pluck(ks[idx], vel * acc, dur, base, env, q, seed=i * 8 + s), g)


# ---------------- Erde ----------------
SPB = 1.0          # 60 Schläge/min, Puls in Achteln (0,5 s)
BAR = 4 * SPB

E_PAD = ['e2 b2 g3 b3', 'c3 g3 b3 e4', 'g2 d3 b3 d4', 'f#2 d3 a3 d4', 'e2 b2 g3 d4', 'a2 e3 g3 c4', 'c3 g3 b3 e4', 'b2 f#3 b3 d#4']
E_ARP = ['e4 g4 b4 d5', 'e4 g4 b4 c5', 'd4 g4 b4 d5', 'd4 f#4 a4 d5', 'e4 g4 b4 d5', 'e4 g4 a4 c5', 'e4 g4 b4 c5', 'd#4 f#4 b4 e5']
E_BASS = 'e1:2 b1:2 | c2:2 g1:2 | g1:2 d2:2 | f#1:2 a1:2 | e1:2 g1:2 | a1:2 e1:2 | c2:2 g1:2 | b1:4'
E_THEME = 'e4:1 b4:1.5 a4:.5 | g4:3 f#4:1 | d4:2 e4:2 | f#4:4 | e4:1 b4:1.5 a4:.5 | g4:2 e4:1 g4:1 | a4:3 b4:1 | b4:4'

C_PAD = ['c3 g3 c4 e4', 'b2 d3 g3 d4', 'a2 e3 a3 c4', 'g2 e3 g3 b3', 'f2 c3 a3 c4', 'e2 c3 g3 c4', 'd3 a3 c4 f4', 'g2 d3 b3 d4']
C_ARP = ['c4 e4 g4 c5', 'b3 d4 g4 b4', 'a3 c4 e4 a4', 'g3 b3 e4 g4', 'a3 c4 f4 a4', 'g3 c4 e4 g4', 'a3 d4 f4 a4', 'b3 d4 g4 b4']
C_BASS = 'c2:2 g1:2 | b1:2 g1:2 | a1:2 e1:2 | g1:2 e1:2 | f1:2 c2:2 | e1:2 c2:2 | d2:2 a1:2 | g1:4'
C_THEME = 'c4:1 g4:1.5 f4:.5 | e4:3 d4:1 | a4:2 c5:2 | b4:4 | c5:1 f5:1.5 e5:.5 | e5:2 c5:1 e5:1 | f5:3 e5:1 | d5:4'

AB_PAD = ['ab2 eb3 g3 c4', 'f2 c3 ab3 g4', 'c3 g3 c4 eb4', 'g2 d3 c4 d4', 'ab2 eb3 g3 c4', 'f2 c3 ab3 g4', 'c3 g3 c4 eb4', 'g2 d3 b3 d4']
AB_ARP = ['c4 eb4 g4 c5', 'c4 f4 ab4 c5', 'c4 eb4 g4 c5', 'd4 g4 c5 d5', 'c4 eb4 g4 c5', 'c4 f4 ab4 c5', 'c4 eb4 g4 c5', 'd4 g4 b4 d5']
AB_LEAD = 'ab4:1 eb5:1.5 db5:.5 | c5:4 | c5:1 g5:1.5 f5:.5 | d5:4 | ab4:1 eb5:1.5 db5:.5 | c5:4 | eb5:2 c5:2 | b4:4'

PRE_PAD = ['a2 e3 g3 c4', 'c3 g3 b3 e4', 'd3 a3 d4 g4', 'd3 a3 d4 f#4']
PRE_ARP = ['e4 g4 a4 c5', 'e4 g4 b4 e5', 'd4 g4 a4 d5', 'd4 f#4 a4 d5']

G_PAD = ['g2 d3 b3 d4', 'f#2 d3 a3 d4', 'e2 b2 g3 b3', 'c3 g3 c4 e4', 'b2 d3 g3 d4', 'a2 e3 g3 c4', 'c3 g3 c4 e4', 'd3 a3 d4 f#4']
G_ARP = ['d4 g4 b4 d5', 'd4 f#4 a4 d5', 'e4 g4 b4 e5', 'e4 g4 c5 e5', 'd4 g4 b4 d5', 'e4 g4 a4 c5', 'e4 g4 c5 e5', 'd4 f#4 a4 d5']
G_BASS = 'g1:2 d2:2 | f#1:2 a1:2 | e1:2 b1:2 | c2:2 g1:2 | b1:2 d2:2 | a1:2 e1:2 | c2:2 g1:2 | d2:2 d1:2'
G_THEME = 'g4:1 d5:1.5 c5:.5 | b4:3 a4:1 | g4:2 b4:2 | e5:4 | d5:1 g5:1.5 f#5:.5 | e5:2 c5:1 e5:1 | e5:3 f#5:1 | f#5:4'

CODA_PAD = ['e2 b2 g3 b3', 'c3 g3 b3 e4', 'e2 b2 g3 d4', 'c3 g3 b3 e4', 'a2 e3 g3 c4', 'c3 g3 b3 e4', 'b2 f#3 a3 d4', 'e2 b2 f#3 g3']
CODA_ARP = ['e4 g4 b4 d5', 'e4 g4 b4 c5', 'e4 g4 b4 d5', 'e4 g4 b4 c5', 'e4 g4 a4 c5', 'e4 g4 b4 c5', 'd4 f#4 a4 b4', 'e4 f#4 g4 b4']
CODA_BASS = 'e1:4 | c2:4 | e1:4 | c2:4 | a1:4 | c2:4 | b1:4 | e1:4'

PAT = [0, 2, 1, 3, 2, 1, 3, 2]
PAT2 = [0, 1, 2, 3, 2, 3, 1, 2]
OST = [1, .55, .75, .55, .9, .55, .75, .6]


def erde():
    """Erde – e-Moll. Elektronisches Fundament, Achtelpuls, Erde-Motiv; Wellen durch C-Dur und As-Dur,
    Rückzug, Atemzug, Befreiung nach G-Dur, Nachklang in e-Moll."""
    tA1 = 16
    tA2 = tA1 + 8 * BAR
    tB = tA2 + 8 * BAR
    tD = tB + 8 * BAR
    tP = tD + 8 * BAR
    tR = tP + 4 * BAR + 1.3
    tR2 = tR + 8 * BAR
    tC = tR2 + 8 * BAR
    te = tC + 8 * BAR
    T = te + 14
    m = Mix(T + 8, warm=.55)
    m.stem('pad', -7, width=1.4, hall=.15, space=.45)
    m.stem('bass', -9, hall=.0, space=.08, lo=2500)
    m.stem('arp', -9, width=1.2, hall=.2, space=.35, lo=7000, echo=(.75 * SPB, .38, .32))
    m.stem('ost', -4, pan=.2, hall=.3, space=.3)
    m.stem('str', -7, width=1.3, hall=.35, space=.45)
    m.stem('theme', -4, pan=-.05, hall=.35, space=.45)
    m.stem('brass', -8, pan=-.15, hall=.35, space=.5)
    m.stem('choir', -12, width=1.3, hall=.25, space=.6)
    m.stem('lead', -10, width=1.1, hall=.2, space=.5, echo=(1.5 * SPB, .4, .35))
    m.stem('beat', -13, hall=.05, space=.1, lo=400)
    m.stem('fx', -14, width=1.3, hall=.2, space=.55)
    m.stem('air', -16, width=1.3, space=.6)
    m.stem('room', -40, width=1.4, hall=0, space=.3, hi=4500)

    def pads(seq, t0, lvl, fc=(500, 900), each=BAR, q=.8, seed=0):
        for i, c in enumerate(seq):
            f0 = fc[0] + (fc[1] - fc[0]) * i / max(1, len(seq) - 1)
            m.add('pad', t0 + i * each - .6, synpad(c, each + 1.8, [(0, f0), (each + 1.8, f0 * 1.1)],
                                                     [(0, 0), (.7, lvl), (each + .6, lvl), (each + 1.8, 0)], q=q, seed=seed + i))

    def strings(seq, t0, dyn, each=BAR, upper=True):
        for i, c in enumerate(seq):
            ks = c.split()
            lo = f'{ks[0]} {ks[1]}'
            m.add('str', t0 + i * each - .25, chord('vc', lo, each + .1, dyn, dyn, attack=.45, release=1.4, rr=i))
            if upper:
                m.add('str', t0 + i * each - .25, chord('vla', ks[2], each + .1, dyn, dyn, attack=.45, release=1.4, rr=i + 2))
                m.add('str', t0 + i * each - .25, chord('vln2', ks[3], each + .1, dyn, dyn, attack=.45, release=1.4, rr=i + 4))

    rng = np.random.default_rng(5)
    nz = rng.standard_normal((S(T), 2)).astype(np.float32)
    m.add('room', 0, nz * curve(S(T), [(0, 0), (8, .6), (tD, 1), (tD + 4, .5), (tR, 1), (te, .8), (T, 0)])[:, None])
    # Einleitung: Fläche in e-Moll, Gläser, Arpeggio kommt mit geschlossenem Filter dazu
    m.add('pad', 0, synpad('e2 b2 g3 b3', tA1 + 1, [(0, 300), (tA1, 700)], [(0, 0), (6, .8), (tA1, 1), (tA1 + 1, 0)], seed=1))
    m.add('air', 2, glass('b4', 18, 1))
    arp(m, 'arp', ['e4 g4 b4 d5'] * 2, tA1 - 2 * BAR, BAR, PAT, vel=.35, fc_ramp=(250, 400), env=900)
    # A1: Bass, Puls, Motiv tief in Bratschen und Celli
    pads(E_PAD, tA1, .8, (600, 900))
    m.add('bass', tA1, synbass(E_BASS, SPB, fc_base=150, env_amt=450))
    arp(m, 'arp', E_ARP, tA1, BAR, PAT, vel=.45, fc_ramp=(400, 700), env=1500)
    theme(m, 'theme', 'vla', E_THEME, tA1, SPB, dyn=.38, g=.8)
    theme(m, 'theme', 'vc', E_THEME, tA1, SPB, dyn=.36, tr=-12, g=.8)
    # A2: Ostinato der tiefen Streicher, Herzschlag, Hörner mit dem Motiv, Filter öffnet
    pads(E_PAD, tA2, .9, (800, 1500), seed=10)
    m.add('bass', tA2, synbass(E_BASS, SPB, fc_base=180, env_amt=650))
    arp(m, 'arp', E_ARP, tA2, BAR, PAT2, vel=.5, fc_ramp=(700, 1400), env=2200)
    ostinato(m, 'ost', 'vcst', E_BASS, tA2, SPB, OST, dyn=.5)
    ostinato(m, 'ost', 'cbst', E_BASS, tA2, SPB, OST, dyn=.45, oct_=12, g=.6)
    strings(E_PAD, tA2, .38)
    theme(m, 'theme', 'hn', E_THEME, tA2, SPB, dyn=.5)
    theme(m, 'theme', 'vc', E_THEME, tA2, SPB, dyn=.45, tr=-12, g=.7)
    for i in range(16):
        m.add('beat', tA2 + i * 2 * SPB, thump(.8 if i % 2 == 0 else .55))
    m.add('fx', tB - 9, swell_cymbal(9, 3), .8)
    # B: C-Dur, zweite Welle – Motiv hoch in den Streichern, Hörner-Akkorde
    pads(C_PAD, tB, .9, (900, 1600), seed=20)
    m.add('bass', tB, synbass(C_BASS, SPB, fc_base=180, env_amt=700))
    arp(m, 'arp', C_ARP, tB, BAR, PAT, vel=.5, fc_ramp=(1000, 1800), env=2400)
    ostinato(m, 'ost', 'vcst', C_BASS, tB, SPB, OST, dyn=.55)
    strings(C_PAD, tB, .42)
    theme(m, 'theme', 'vln1', C_THEME, tB, SPB, dyn=.48)
    theme(m, 'theme', 'vla', C_THEME, tB, SPB, dyn=.42, tr=-12, g=.6)
    for i, c in enumerate(C_PAD):
        ks = c.split()
        m.add('brass', tB + i * BAR - .3, chord('hn', f'{ks[1]} {ks[2]}', BAR + .1, .42, .42, attack=.5, rr=i))
    for i in range(16):
        m.add('beat', tB + i * 2 * SPB, thump(.85 if i % 2 == 0 else .6))
    m.add('fx', tD - 2.2, reverse_gong(-3)[-S(2.2):], .5)
    # Rückzug in As-Dur: kein Bass, nur Fläche, hohes Arpeggio, elektronische Leitstimme, Chor
    m.add('fx', tD, gong('p', -6), .6)
    pads(AB_PAD, tD, .7, (500, 700), seed=30)
    arp(m, 'arp', AB_ARP, tD, BAR, PAT, vel=.38, fc_ramp=(450, 600), env=1100)
    for i, c in enumerate(AB_PAD):
        ks = c.split()
        m.add('choir', tD + i * BAR - .5, chord('ch', f'{ks[2]} {ks[3]}', BAR + .3, .32, .32, attack=.9, release=2.0, rr=i))
    for b, k, d, w in parse(AB_LEAD)[0]:
        n = S(d * SPB + .4)
        tt = np.arange(n) / SR
        f = np.full(n, hzk(k))
        y = osc(f, np.full(n, 1800.0), .7, 'tri') * np.minimum(1, tt / .06) * np.exp(-tt / 3.5)
        m.add('lead', tD + b * SPB, (y * .8)[:, None].astype(np.float32) * np.ones((1, 2), np.float32))
    # Steigerung ohne Bass: Fläche öffnet, Streicher-Tremolo, Rauschen steigt – dann Atemzug
    pads(PRE_PAD, tP, .9, (700, 2200), seed=40)
    arp(m, 'arp', PRE_ARP, tP, BAR, PAT2, vel=.5, fc_ramp=(700, 2000), env=2200)
    for i, c in enumerate(PRE_PAD):
        ks = c.split()
        m.add('str', tP + i * BAR - .2, chord('vlntr', f'{ks[2]} {ks[3]}', BAR - (.5 if i == 3 else 0), .3 + .08 * i, .3 + .08 * i, attack=.3, release=.4, rr=i))
    m.add('fx', tP, riser(4 * BAR - .1, f1=3500, seed=2), .35)
    m.add('fx', tP + 4 * BAR - 9, swell_cymbal(9, 6), .9)
    m.add('beat', tP + 4 * BAR - 4, timp_roll(2, 4, -2), 1.2)
    m.duck.append((tP + 4 * BAR - .05, tR - .05))
    # Befreiung: G-Dur, alles da – Bass, Ostinato, Hörner und Posaunen mit dem Motiv, Chor, Herzschlag
    m.add('fx', tR, gong('f', -5), .8)
    for k, t0 in enumerate((tR, tR2)):
        pads(G_PAD, t0, 1.0, (1500, 2400) if k == 0 else (1800, 2600), seed=50 + 10 * k)
        m.add('bass', t0, synbass(G_BASS, SPB, fc_base=220, env_amt=900))
        arp(m, 'arp', G_ARP, t0, BAR, PAT2, vel=.55, fc_ramp=(1800, 2600), env=3200)
        ostinato(m, 'ost', 'vcst', G_BASS, t0, SPB, OST, dyn=.62)
        ostinato(m, 'ost', 'cbst', G_BASS, t0, SPB, OST, dyn=.55, oct_=12, g=.7)
        strings(G_PAD, t0, .5)
        theme(m, 'theme', 'hn', G_THEME, t0, SPB, dyn=.62)
        theme(m, 'theme', 'tbn', G_THEME, t0, SPB, dyn=.5, tr=-12, g=.55)
        if k == 1:
            theme(m, 'theme', 'vln1', G_THEME, t0, SPB, dyn=.5, tr=12, g=.6)
        for i, c in enumerate(G_PAD):
            ks = c.split()
            m.add('choir', t0 + i * BAR - .4, chord('ch', f'{ks[2]} {ks[3]}', BAR + .2, .45, .45, attack=.6, rr=i))
        for i in range(16):
            m.add('beat', t0 + i * 2 * SPB, thump(1.0 if i % 2 == 0 else .7))
    # Nachklang in e-Moll: dünner werdend, Motiv tief in den Hörnern, Arpeggio schließt
    pads(CODA_PAD, tC, .75, (900, 400), seed=70)
    m.add('bass', tC, synbass(CODA_BASS, SPB, fc_base=140, env_amt=300))
    arp(m, 'arp', CODA_ARP, tC, BAR, PAT, vel=.42, fc_ramp=(1200, 350), env=1200)
    theme(m, 'theme', 'hn', E_THEME, tC, SPB, dyn=.36, tr=-12, g=.8)
    m.add('pad', te - .6, synpad('e2 b2 f#3 g3 b3', 14, [(0, 400), (14, 250)], [(0, 0), (.7, .7), (8, .6), (14, 0)], seed=99))
    m.add('choir', te - .5, chord('ch', 'g4 b4', 9, .3, .3, attack=1.0, release=3.0))
    m.add('air', te, glass('b4', 14, 7))
    return 'erde', 'Erde', m


PIECES = [erde]

if __name__ == '__main__':
    ROOT.update(sso=sys.argv[1], vsco=sys.argv[2], vcsl=sys.argv[3])
    outdir = sys.argv[4]
    only = set(sys.argv[5:])
    res = []
    for fn in PIECES:
        if only and fn.__name__ not in only:
            continue
        pid, title, m = fn()
        out, info = m.render()
        print(f'{pid}: Schichten {json.dumps(info)}')
        res.append(master(out, pid, title, outdir))
    print(json.dumps(res, ensure_ascii=False))
