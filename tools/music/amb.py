"""billionSUNS – Bausteine für ruhige Stücke: gebundene Streicher, Sequenzen, Mischung.

Streicher: BBC Discover hat nur eine Lautstärke-Aufnahme, leise Töne bleiben hell, und Bindungen fehlen. Deshalb
  – wechseln sich je Stimme drei Spieler ab (a/b/c). Jeder setzt unhörbar früher ein (VORLAUF) und blendet erst
    eingeschwungen in den alten Ton (kein neuer Anstrich je Ton),
  – hängt die Klangfarbe an der Lautstärke (leise = dunkel).
Die Töne je Stimme stehen dafür in stimmen.json neben den MIDI-Dateien.
"""
import json
import os

import numpy as np
from cine import S, curve, lp, pan_g
from score import Score, mel
from sfz import SR


VORLAUF = 1.6                    # Schläge, die ein Ton vor seinem hörbaren Einsatz schon klingt


class Stueck(Score):
    def __init__(self, pid, title, bpm):
        super().__init__(pid, title, bpm)
        self.style, self.stimmen, self.akk = 'hybrid', {}, []

    def ton(self, name, b, k, d, v=.6):
        self.tr(name, 'syn').add(max(0, b), k, d, max(.05, min(1, v)))

    def stimme(self, name, toene, ein=.5, vel=.7):
        """toene: [(Schlag, Ton, Dauer)]; gleiche Nachbartöne werden gebunden. ein: Einblendzeit in Schlägen."""
        t = []
        for b, k, d in sorted(toene):
            if t and t[-1][1] == k and abs(t[-1][0] + t[-1][2] - b) < .05:
                t[-1][2] += d
            else:
                t.append([b, k, d])
        ab = self.stimmen.setdefault(name, dict(a=[], b=[], c=[], ein=ein))
        frei = dict(a=-99, b=-99, c=-99)
        for i, (b, k, d) in enumerate(t):
            nxt = i + 1 < len(t) and abs(t[i + 1][0] - b - d) < .05
            sp = min('abc', key=lambda q: (frei[q], q))      # wer am längsten pausiert
            start = max(b - ein * .5 - VORLAUF, min(frei[sp] + .1, b - ein * .5))
            aus = b + d + ein * (.6 if nxt else 1.6)
            self.ton(f'{name}_{sp}', start, k, aus - max(0, start), vel)
            frei[sp] = aus
            ab[sp].append((b, d, bool(nxt)))

    def text(self, s, b0=0, tr=0):
        return [(b0 + b, k + tr, d) for b, k, d, _ in mel(s)[0]]

    def lage(self, b):
        return next((v for x, d, v in reversed(self.akk) if x <= b + 1e-6), self.akk[0][2])

    def seq(self, name, b0, b1, zelle, ks, vel, rnd, dur=.24, tief=56, dichte=None, schritt=.25):
        i = 0
        while b0 + i * schritt < b1 - 1e-6:
            b = b0 + i * schritt
            z = zelle[i % len(zelle)]
            if z is not None and (dichte is None or rnd.random() < dichte(b)):
                v = self.lage(b)
                k = (v + [v[1] + 12, v[2] + 12])[ks[z % len(ks)]]
                while k < tief:
                    k += 12
                u = (b - b0) / (b1 - b0)
                self.ton(name, b, k, dur, (vel[0] + (vel[1] - vel[0]) * u) * (1 if i % len(zelle) == 0 else .7))
            i += 1

    def sichern(self, ordner):
        info = self.export_midi(ordner)
        json.dump(dict(bpm=self.bpm, stimmen=self.stimmen), open(os.path.join(ordner, 'stimmen.json'), 'w'))
        return info


def huelle(n, toene, ein, spb):
    """Lautstärke einer Spur: jeder Ton blendet weich ein, atmet und geht in den nächsten über."""
    g = np.zeros(n, np.float32)
    for b, d, nxt in toene:
        e = ein * spb
        t0, t1 = b * spb - e * .5, (b + d) * spb + (e * .5 if nxt else e * .9)
        i0, i1 = max(0, S(t0)), min(n, S(t1))
        if i1 <= i0:
            continue
        t = np.arange(i1 - i0) / SR
        L = t1 - t0
        a = np.sin(np.pi / 2 * np.clip(t / e, 0, 1)) ** 2
        r = np.sin(np.pi / 2 * np.clip((L - t) / (e if nxt else e * 1.4), 0, 1)) ** 2
        bogen = .86 + .14 * np.sin(np.pi * np.clip(t / L * .9, 0, 1)) if L > 1.2 else 1
        g[i0:i1] = np.maximum(g[i0:i1], np.sqrt(a * r) * bogen)
    return g


def streicher(lies, meta, n, spb, breite=.07):
    """Spuren einer Stimme zusammenführen: Töne auf ähnliche Lautheit bringen, überblenden, leicht verteilen."""
    y = np.zeros((n, 2), np.float32)
    for sp, pan in (('a', -breite), ('b', breite), ('c', 0)):
        if not meta[sp]:
            continue
        x = lies(sp)
        pegel = []
        for b, d, _ in meta[sp]:
            q = x[S(b * spb):S((b + d) * spb)]
            pegel.append(np.sqrt(np.mean(q ** 2)) + 1e-9)
        for (b, d, nxt), p in zip(meta[sp], pegel):
            i0 = max(0, S((b - meta['ein']) * spb))
            i1 = min(n, S((b + d + meta['ein'] * 1.2) * spb))
            h = huelle(i1 - i0, [(b - i0 / SR / spb, d, nxt)], meta['ein'], spb)
            y[i0:i1] += x[i0:i1] * (h * (.02 / p) ** .8)[:, None] * pan_g(pan)
    return y


def farbe(x, dyn, tief=1500, hoch=5200):
    """Klangfarbe folgt der Dynamik (0…1): leise dunkel, lauter offener."""
    u = dyn[:, None]
    return lp(x, tief, 2) * (1 - u) + lp(x, hoch, 2) * u


def filterfahrt(x, pts, lfo=(0, 1)):
    n = len(x)
    fc = np.log2(curve(n, pts)) + (lfo[0] * np.sin(2 * np.pi * np.arange(n) / SR / lfo[1]) if lfo[0] else 0)
    st = np.log2([140, 260, 480, 900, 1700, 3200])
    out = np.zeros_like(x)
    fc = np.clip(fc, st[0], st[-1])
    for i, f in enumerate(st):
        w = np.interp(fc, st, np.eye(len(st))[i]).astype(np.float32)
        if w.max() > 0:
            out += lp(x, 2 ** f, 4) * w[:, None]
    return out


def umstimmen(x, r, n):
    q = np.arange(n) * r
    i = np.minimum(q.astype(np.int64), len(x) - 2)
    u = (q - i).astype(np.float32)[:, None]
    y = x[i] * (1 - u) + x[i + 1] * u
    y[q > len(x) - 2] = 0
    return y
