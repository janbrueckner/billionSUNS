"""billionSUNS – Partitur-Werkzeug (ab v1.27): Stücke als Partitur für ein echtes Orchester-Plugin.

Aus einer kompakten Beschreibung (Form, Akkordfolgen, Themen, Energie je Abschnitt) entstehen ausgeschriebene
Orchesterstimmen: Stimmführung mit versetzten Wechseln, Basslinie mit Durchgängen, Ostinati, Motive, Dynamikkurven
(CC1). Ausgabe als MIDI – eine Spur je Instrument und Spielweise – zum Einspielen mit BBC Symphony Orchestra
Discover (Spitfire) auf dem Mac, dazu eine JSON-Beschreibung der Synth-Schichten, die produce.py erzeugt.

Tonhöhen sind klingend notiert (C4 = MIDI 60), auch für Kontrabässe.
"""
import itertools
import json
import os
import re

import mido

NOTE = {'c': 0, 'd': 2, 'e': 4, 'f': 5, 'g': 7, 'a': 9, 'b': 11}


def kn(s):
    """'f#3' → 54"""
    if isinstance(s, int):
        return s
    m = re.fullmatch(r'([a-g])([#b]?)(-?\d)', s.strip().lower())
    if not m:
        raise ValueError(s)
    p = NOTE[m.group(1)] + {'#': 1, 'b': -1, '': 0}[m.group(2)]
    return 12 * (int(m.group(3)) + 1) + p


def pc(s):
    m = re.fullmatch(r'([A-Ga-g])([#b]?)', s)
    return (NOTE[m.group(1).lower()] + {'#': 1, 'b': -1, '': 0}[m.group(2)]) % 12


QUAL = {
    '': [0, 4, 7], 'm': [0, 3, 7], '7': [0, 4, 7, 10], 'maj7': [0, 4, 7, 11], 'm7': [0, 3, 7, 10],
    'sus2': [0, 2, 7], 'sus4': [0, 5, 7], 'add9': [0, 4, 7, 2], 'madd9': [0, 3, 7, 2], 'm9': [0, 3, 7, 10, 2],
    'maj9': [0, 4, 7, 11, 2], '6': [0, 4, 7, 9], 'm6': [0, 3, 7, 9], 'dim': [0, 3, 6], 'aug': [0, 4, 8],
    '9': [0, 4, 7, 10, 2], '7sus4': [0, 5, 7, 10], 'm7b5': [0, 3, 6, 10], '5': [0, 7], 'maj7#11': [0, 4, 7, 11, 6],
    'add11': [0, 4, 7, 5], 'm11': [0, 3, 7, 10, 5], '6/9': [0, 4, 7, 9, 2],
}


def chord(sym):
    """'D/F#' → (Grundton-pc, [pcs], Bass-pc). Wichtige Töne zuerst (Grundton, Terz, Septime/Farbe, Quinte)."""
    sym = sym.strip()
    bass = None
    if '/' in sym and not sym.endswith('6/9'):
        sym, b = sym.rsplit('/', 1)
        bass = pc(b)
    m = re.fullmatch(r'([A-G][#b]?)(.*)', sym)
    root = pc(m.group(1))
    q = QUAL[m.group(2)]
    pcs = [(root + i) % 12 for i in q]
    # Reihenfolge der Wichtigkeit: Terz/sus, Farbtöne, Grundton, Quinte
    imp = sorted(range(len(q)), key=lambda i: {0: 2, 7: 3}.get(q[i], 0 if q[i] in (3, 4, 5) else 1))
    return root, [pcs[i] for i in imp], (bass if bass is not None else root)


# ---------------- Stimmführung ----------------
RANGES = {'tenor': (48, 64), 'alto': (55, 70), 'sop': (62, 76), 'top': (67, 81)}


def voice_progression(chords, nv=4, ranges=None, start=None):
    """Akkordsymbole → Folge von Lagen (nv Oberstimmen, tief→hoch), je Akkord nächstgelegene gute Lage."""
    names = ['tenor', 'alto', 'sop', 'top'][:nv]
    rg = [((ranges or RANGES)[n]) for n in names]
    prev = start
    out = []
    for sym in chords:
        _, pcs, _ = chord(sym)
        cand = [[k for k in range(lo, hi + 1) if k % 12 in pcs] for lo, hi in rg]
        best, bc = None, 1e9
        need = pcs[:min(len(pcs), nv)]
        for combo in itertools.product(*cand):
            if any(combo[i] >= combo[i + 1] for i in range(nv - 1)):
                continue
            if any(combo[i + 1] - combo[i] > 9 for i in range(nv - 1)):
                continue
            got = {c % 12 for c in combo}
            if not set(need[:3]) <= got:
                continue
            cost = 0.0
            if prev:
                cost += sum(abs(a - b) for a, b in zip(combo, prev))
                # Parallele Quinten/Oktaven zwischen Stimmpaaren leicht bestrafen
                for i in range(nv):
                    for j in range(i + 1, nv):
                        iv0, iv1 = (prev[j] - prev[i]) % 12, (combo[j] - combo[i]) % 12
                        if iv0 == iv1 and iv0 in (0, 7) and combo[i] != prev[i]:
                            cost += 4
            else:
                cost += sum(abs(c - (lo + hi) / 2) for c, (lo, hi) in zip(combo, rg)) * .5
            for i in range(nv):
                for j in range(i + 1, nv):
                    if combo[j] - combo[i] in (1, 13, 25):
                        cost += 12                    # kleine None/Sekunde vermeiden
            third = [c for c in combo if c % 12 == pcs[0]]
            cost += 3 * max(0, len(third) - 1)       # Terz nicht verdoppeln
            cost -= .5 * len(got)                     # volle Akkorde bevorzugen
            if combo[0] < 52 and (combo[1] - combo[0]) < 5:
                cost += 3                             # tiefe enge Lage vermeiden
            if cost < bc:
                bc, best = cost, combo
        if best is None:
            raise ValueError(f'keine Lage für {sym}')
        out.append(list(best))
        prev = best
    return out


def bass_line(chords, durs, key_pcs, lo=28, hi=50, passing=True, start=None):
    """Basstöne (Grundton/Slash) mit Durchgangstönen auf dem letzten Schlag, wenn Terzabstand. → [(beat, key, dur)]"""
    out, t, prev = [], 0.0, start
    roots = []
    for sym in chords:
        _, _, b = chord(sym)
        cands = [k for k in range(lo, hi + 1) if k % 12 == b]
        k = min(cands, key=lambda c: abs(c - (prev if prev else 38)) + (0 if prev else abs(c - 36) * .3))
        roots.append(k)
        prev = k
    for i, (k, d) in enumerate(zip(roots, durs)):
        nxt = roots[i + 1] if i + 1 < len(roots) else None
        if passing and nxt is not None and d >= 2 and 3 <= abs(nxt - k) <= 4:
            step = 1 if nxt > k else -1
            mid = next((x for x in range(k + step, nxt, step) if x % 12 in key_pcs), None)
            if mid is not None:
                out.append((t, k, d - 1))
                out.append((t + d - 1, mid, 1))
                t += d
                continue
        out.append((t, k, d))
        t += d
    return out


def stagger(voicings, durs, offs):
    """Lagen je Akkord → Linien je Stimme, Stimme v wechselt um offs[v] Schläge verzögert (Vorhalte)."""
    nv = len(voicings[0])
    lines = []
    total = sum(durs)
    for v in range(nv):
        ev = []
        t = 0.0
        for i, (vo, d) in enumerate(zip(voicings, durs)):
            st = 0 if i == 0 else t + offs[v]
            if not ev or ev[-1][1] != vo[v]:
                ev.append([st, vo[v]])
            t += d
        line = []
        for j, (st, k) in enumerate(ev):
            en = ev[j + 1][0] if j + 1 < len(ev) else total
            line.append((st, k, en - st))
        lines.append(line)
    return lines


# ---------------- Melodien ----------------
def mel(text, tr=0):
    """'e4:1 b4:1.5 r:1 | …' → [(beat, key, dur, w)], Länge"""
    out, t = [], 0.0
    for tok in text.split():
        if tok == '|':
            continue
        p, d, *w = tok.split(':')
        d = float(d)
        if p != 'r':
            out.append((t, kn(p) + tr, d, float(w[0]) if w else 1.0))
        t += d
    return out, t


SCALES = {'major': [0, 2, 4, 5, 7, 9, 11], 'minor': [0, 2, 3, 5, 7, 8, 10], 'dorian': [0, 2, 3, 5, 7, 9, 10],
          'lydian': [0, 2, 4, 6, 7, 9, 11], 'phrygian': [0, 1, 3, 5, 7, 8, 10], 'mixolydian': [0, 2, 4, 5, 7, 9, 10]}


def key_pcs(key):
    tonic, mode = key.split()
    return [(pc(tonic) + i) % 12 for i in SCALES[mode]]


# ---------------- Partitur ----------------
class Track:
    def __init__(self, name, kind):
        self.name, self.kind = name, kind      # kind: 'long' | 'short' | 'pizz' | 'perc' | 'harp'
        self.notes = []                         # (beat, key, dur, vel)
        self.cc = []                            # (beat, value 0..1)

    def add(self, b, k, d, vel=.7):
        self.notes.append((b, int(k), d, vel))


class Score:
    def __init__(self, pid, title, bpm, meter=4):
        self.pid, self.title, self.bpm, self.meter = pid, title, bpm, meter
        self.tracks = {}
        self.synth = []        # Beschreibungen für produce.py
        self.markers = []      # (beat, text)
        self.duck = []         # Atemzug: (beat von, beat bis)
        self.length = 0.0

    def tr(self, name, kind='long'):
        if name not in self.tracks:
            self.tracks[name] = Track(name, kind)
        return self.tracks[name]

    def dyn(self, name, b0, b1, v0, v1, swell=0.0, period=None):
        """Dynamikkurve (CC1) für eine Spur: linear v0→v1, optional Phrasenschweller."""
        t = self.tr(name)
        n = max(2, int((b1 - b0) * 4))
        import math
        for i in range(n + 1):
            u = i / n
            b = b0 + (b1 - b0) * u
            v = v0 + (v1 - v0) * u
            if swell and period:
                v += swell * math.sin(math.pi * (((b - b0) % period) / period)) - swell / 2
            t.cc.append((b, max(0.02, min(1, v))))

    def export_midi(self, path):
        """Eine MIDI-Datei je Spur (für das Einspielen Spur für Spur) und eine Gesamtdatei."""
        os.makedirs(path, exist_ok=True)
        PPQ = 960
        tempo = mido.bpm2tempo(self.bpm)
        full = mido.MidiFile(type=1, ticks_per_beat=PPQ)
        meta = mido.MidiTrack()
        meta.append(mido.MetaMessage('set_tempo', tempo=tempo, time=0))
        meta.append(mido.MetaMessage('time_signature', numerator=self.meter, denominator=4, time=0))
        meta.append(mido.MetaMessage('track_name', name=self.title, time=0))
        full.tracks.append(meta)
        info = {}
        import random
        bps = self.bpm / 60
        for name, t in sorted(self.tracks.items()):
            ev = []
            rnd = random.Random(hash(name) & 0xffff)
            fam = name.split('_')[0]
            strings = fam in ('vln1', 'vln2', 'vla', 'vc', 'cb')
            # Vorhalt: lange Proben setzen weich ein → früher ansetzen, damit der Ton auf dem Schlag „ankommt“
            if t.kind == 'long':
                lead_s = .075 if strings else .05
            elif t.kind == 'short':
                lead_s = .015
            else:
                lead_s = 0.0
            notes = sorted(t.notes)
            for i, (b, k, d, v) in enumerate(notes):
                jit = rnd.uniform(-.012, .012)
                b2 = b - (lead_s + jit) * bps
                e2 = b + d
                if t.kind == 'long':
                    if strings:
                        e2 += .06            # leichte Überlappung: weicher Übergang
                    else:
                        nxt = next((n[0] for n in notes[i + 1:] if n[0] > b), None)
                        if nxt is not None and nxt - (b + d) < .3:
                            e2 -= .04 * (1 if nxt - (b + d) < .05 else 0)   # Bläser: kein Überlappen
                        else:
                            e2 -= .12        # Phrasenende: atmen
                on = int(round(max(0, b2) * PPQ))
                off = int(round(e2 * PPQ))
                vv = v * rnd.uniform(.94, 1.04)
                ev.append((on, 1, mido.Message('note_on', note=k, velocity=max(1, min(127, int(vv * 127))))))
                ev.append((max(on + 1, off), 0, mido.Message('note_off', note=k, velocity=0)))
            last = None
            cc = sorted(t.cc)
            if t.kind == 'long' and cc and notes:
                # Phrasierung: jeder Ton schwillt leicht an und lässt wieder nach (auf die Abschnittskurve)
                import bisect
                import math
                cb = [c[0] for c in cc]
                ons = sorted({n[0] for n in notes})
                lens = {}
                for b, k, d, v in notes:
                    lens[b] = max(lens.get(b, 0), d)
                out = []
                x = cc[0][0]
                end = max(n[0] + n[2] for n in notes)
                while x <= end:
                    j = bisect.bisect_right(cb, x) - 1
                    if j < 0:
                        base = cc[0][1]
                    elif j + 1 < len(cc):
                        (x0, y0), (x1, y1) = cc[j], cc[j + 1]
                        base = y0 + (y1 - y0) * ((x - x0) / (x1 - x0) if x1 > x0 else 0)
                    else:
                        base = cc[-1][1]
                    o = ons[max(0, bisect.bisect_right(ons, x) - 1)]
                    L = max(.5, lens.get(o, 1))
                    u = min(1, max(0, (x - o) / L))
                    shape = .86 + .14 * math.sin(math.pi * min(1, u * 1.2)) if L >= 1 else 1
                    out.append((x - lead_s * bps, max(.02, min(1, base * shape))))
                    x += .125
                cc = out
            for b, v in cc:
                val = int(round(v * 127))
                if val != last:
                    ev.append((int(round(max(0, b) * PPQ)), 2, mido.Message('control_change', control=1, value=val)))
                    last = val
            ev.append((0, -1, mido.Message('control_change', control=11, value=110)))
            ev.sort(key=lambda e: (e[0], e[1]))
            tr = mido.MidiTrack()
            tr.append(mido.MetaMessage('track_name', name=name, time=0))
            now = 0
            for tick, _, msg in ev:
                tr.append(msg.copy(time=tick - now))
                now = tick
            full.tracks.append(tr)
            one = mido.MidiFile(type=1, ticks_per_beat=PPQ)
            one.tracks.append(meta.copy() if hasattr(meta, 'copy') else meta)
            one.tracks.append(tr)
            one.save(os.path.join(path, f'{name}.mid'))
            info[name] = dict(kind=t.kind, notes=len(t.notes),
                              range=[min(n[1] for n in t.notes), max(n[1] for n in t.notes)] if t.notes else None)
        full.save(os.path.join(path, f'{self.pid}.mid'))
        with open(os.path.join(path, 'score.json'), 'w') as f:
            json.dump(dict(id=self.pid, title=self.title, bpm=self.bpm, style=getattr(self, 'style', None), meter=self.meter, length_beats=self.length,
                           length_s=round(self.length * 60 / self.bpm, 1), tracks=info, synth=self.synth,
                           duck=self.duck, markers=self.markers), f, ensure_ascii=False, indent=1)
        return info


def declash(sc, leads, beat_ranges=None):
    """Begleittöne, die gegen eine Melodienote einen Halbton (oder kleine None) reiben, für die Dauer der Reibung
    auf die Tonhöhenklasse der Melodie umlegen (nächste Lage). leads: Spurnamen mit Melodie je Abschnitt
    als Liste (b0, b1, name)."""
    lead_notes = []
    for b0, b1, name in leads:
        for b, k, d, v in sc.tracks[name].notes:
            if b0 - .01 <= b < b1:
                lead_notes.append((b, b + d, k, name))
    lead_names_at = lambda b: {n for b0, b1, n in leads if b0 <= b < b1}
    n_fix = 0
    for name, t in sc.tracks.items():
        if t.kind not in ('long', 'short', 'harp', 'syn') or name == 'bass':
            continue
        new = []
        for b, k, d, v in t.notes:
            if name in lead_names_at(b):
                new.append((b, k, d, v))
                continue
            cuts = []
            for s0, s1, L, ln in lead_notes:
                if ln == name:
                    continue
                if abs(k - L) in (1, 13, 25) and s0 < b + d and s1 > b:
                    cuts.append((max(b, s0), min(b + d, s1), L))
            if not cuts:
                new.append((b, k, d, v))
                continue
            cuts.sort()
            cur = b
            for c0, c1, L in cuts:
                if c0 > cur + .05:
                    new.append((cur, k, c0 - cur, v))
                elif c0 < cur:
                    c0 = cur
                if c1 <= c0:
                    continue
                k2 = min((x for x in range(k - 6, k + 7) if x % 12 == L % 12), key=lambda x: abs(x - k))
                new.append((c0, k2, c1 - c0, v))
                n_fix += 1
                cur = c1
            if b + d > cur + .05:
                new.append((cur, k, b + d - cur, v))
        # gleiche, aneinanderstoßende Töne wieder verbinden
        new.sort()
        merged = []
        for n in new:
            if merged and merged[-1][1] == n[1] and abs(merged[-1][0] + merged[-1][2] - n[0]) < .02 and t.kind == 'long':
                m = merged[-1]
                merged[-1] = (m[0], m[1], m[2] + n[2], m[3])
            else:
                merged.append(n)
        t.notes = merged
    return n_fix


# ---------------- Prüfung ----------------
def check(sc, verbose=False):
    """Harte Reibungen finden: kleine Sekunden zwischen gleichzeitig klingenden Tönen verschiedener Spuren
    im mittleren und tiefen Register (unter C5), auf Schlägen. → Liste (beat, Spuren, Töne)."""
    sounding = []
    for name, t in sc.tracks.items():
        if t.kind in ('perc',):
            continue
        for b, k, d, v in t.notes:
            sounding.append((b, b + (d if t.kind == 'long' else min(d, .4)), k, name))
    issues = []
    beats = range(int(sc.length))
    for b in beats:
        now = [(k, n) for s, e, k, n in sounding if s <= b + .01 < e]
        ks = sorted(set(k for k, _ in now))
        for i in range(len(ks)):
            for j in range(i + 1, len(ks)):
                if ks[j] - ks[i] in (1, 13) and ks[i] < 72:
                    who = sorted({n for k, n in now if k in (ks[i], ks[j])})
                    issues.append((b, who, (ks[i], ks[j])))
    if verbose:
        for x in issues[:40]:
            print('   Reibung', x)
    return issues
