"""billionSUNS – die Stücke als filmische Klanglandschaften rendern (ab v1.16).

Statt Note für Note Proben abzuspielen (klingt schnell nach MIDI), entstehen die Stücke aus bearbeiteten
Aufnahmen echter Instrumente:
- Flächen: Akkorde aus Streichern, Chor und Hörnern, mit Paulstretch auf Sekunden bis Minuten gedehnt
  (keine Anschläge, langsam atmend), dazu analoge Synth-Drones (additiv, ohne Aliasing) und Sub-Bass.
- Melodien: gebundene Linien ohne neue Ansätze – Tonhöhe gleitet zwischen den Tönen, Vibrato setzt verzögert
  ein, Lautstärke schwillt mit der Phrase.
- Kein Klavier mehr (ab v1.23): Bewegung kommt aus weichen Modular-Synth-Arpeggios mit Ping-Pong-Echo und aus der Harfe.
- Texturen: gestrichenes Becken, Gong, Weingläser, Paukenwirbel – gedehnt, rückwärts, tiefer gestimmt.
- Zwei Hallräume (Saal und weiter Raum), Bus-Kompression, Lautheit −18 LUFS.

Quellen (Proben): Sonatina Symphonic Orchestra (CC Sampling Plus 1.0), VSCO 2 Community Edition und VCSL
(beide CC0, Versilian Studios).

Aufruf:
  python3 cine.py <sso> <vsco2> <vcsl> <Ausgabeordner> [Stück …]
  <sso> ist der Ordner „Sonatina Symphonic Orchestra“, die anderen sind die Wurzeln der jeweiligen Repositories.
"""
import json
import os
import subprocess
import sys

import numpy as np
from scipy.signal import butter, lfilter, oaconvolve, sosfilt
from scipy.ndimage import convolve1d

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sfz import SR, Instrument, _autoloop, key_num, load, pitched, render_note  # noqa: E402
from render import PARTS, TUNE, TUNE_CACHE, parse  # noqa: E402

ROOT = {}
_INST = {}


def get(part):
    if part not in _INST:
        _INST[part] = Instrument(os.path.join(ROOT['sso'], PARTS[part][0]))
        if part in TUNE:
            _INST[part].autotune(TUNE_CACHE)
    return _INST[part]


def S(t):
    return int(round(t * SR))


def hz(k):
    return 440 * 2 ** ((key_num(k) - 69) / 12)


def curve(n, pts):
    """Hüllkurve aus (Zeit s, Wert)-Punkten, weich (Kosinus) verbunden."""
    t = np.arange(n) / SR
    ts = np.array([p[0] for p in pts], float)
    vs = np.array([p[1] for p in pts], float)
    i = np.clip(np.searchsorted(ts, t, side='right') - 1, 0, len(ts) - 1)
    j = np.minimum(i + 1, len(ts) - 1)
    u = np.clip((t - ts[i]) / np.maximum(ts[j] - ts[i], 1e-9), 0, 1)
    u = 0.5 - 0.5 * np.cos(np.pi * u)
    out = vs[i] + (vs[j] - vs[i]) * u
    out[t < ts[0]] = vs[0]
    return out.astype(np.float32)


def pan_g(p):
    a = (p + 1) * np.pi / 4
    return np.array([np.cos(a), np.sin(a)], np.float32) * np.float32(np.sqrt(2))


def lp(x, f, order=2):
    return sosfilt(butter(order, f, 'lp', fs=SR, output='sos'), x, axis=0).astype(np.float32)


def hp(x, f, order=2):
    return sosfilt(butter(order, f, 'hp', fs=SR, output='sos'), x, axis=0).astype(np.float32)


def smooth(a, tau):
    k = np.exp(-1 / (tau * SR))
    y = lfilter([1 - k], [1, -k], a)
    return lfilter([1 - k], [1, -k], y[::-1])[::-1]


# ---------------- Bausteine ----------------
SMEAR = np.hanning(9)[1:-1] / np.hanning(9)[1:-1].sum()


def paulstretch(x, factor, win=.45, seed=0, smear=True):
    """Extreme Zeitdehnung (P. Nasca): Betragsspektren mit Zufallsphasen, je Kanal unabhängig → breit und ruhig."""
    rng = np.random.default_rng(seed)
    N = int(win * SR) // 2 * 2
    w = np.hanning(N).astype(np.float32)[:, None]
    hop = N // 4
    n_out = int(len(x) * factor)
    out = np.zeros((n_out + N, 2), np.float32)
    xp = np.concatenate([x, np.zeros((N, 2), np.float32)])
    pos, o = 0.0, 0
    last = max(0, len(x) - N)
    while o < n_out:
        i = int(min(pos, last))
        F = np.fft.rfft(xp[i:i + N] * w, axis=0)
        p0 = rng.uniform(0, 2 * np.pi, (F.shape[0], 1))
        ph = np.exp(1j * (p0 + rng.normal(0, .8, F.shape)))   # Kanäle ähnlich, aber nicht gleich
        # Teiltöne leicht verbreitern (wie viele Spieler statt eines Tons) – keine stehenden Pfeiftöne
        mag = convolve1d(np.abs(F), SMEAR, axis=0, mode='nearest') if smear else np.abs(F)
        out[o:o + N] += np.fft.irfft(mag * ph, n=N, axis=0).astype(np.float32) * w
        o += hop
        pos += hop / factor
    return out[:n_out] / 1.5


_CHORD = {}


def chord_src(voicing, dyn):
    """Kurzer gehaltener Akkord aus echten Proben (Haltephase, ohne Anschlag) als Rohstoff für Flächen."""
    key = (tuple(sorted(voicing.items())), dyn)
    if key in _CHORD:
        return _CHORD[key]
    mix = np.zeros((S(5.2), 2), np.float32)
    for part, keys in voicing.items():
        inst = get(part)
        for i, k in enumerate(keys.split()):
            y = render_note(inst, key_num(k), 5.2, vel=.6, dyn=dyn, attack=.3, release=.2, rr=i)
            if y is None:
                print(f'  ! keine Probe: {part} {k}', file=sys.stderr)
                continue
            y = y[:len(mix)]
            mix[:len(y)] += y * pan_g(PARTS[part][1] * .6)
    seg = mix[S(1.0):S(4.9)]
    _CHORD[key] = seg
    return seg


def pad(voicing, dur, dyn=.35, seed=0, win=.5, fade=None):
    # etwas kräftigerer Bogenstrich als Rohstoff: voller und heller; die Lautstärke regelt das Mischpult
    src = chord_src(voicing, round(min(.8, dyn + .12), 2))
    y = paulstretch(src, (dur + 1.5) / (len(src) / SR), win, seed)[:S(dur)]
    f = fade if fade is not None else min(4, dur / 3)
    return y * curve(len(y), [(0, 0), (f, 1), (dur - f, 1), (dur, 0)])[:, None]


def drone(keys, dur, cut, seed=0, voices=3, detune=7, amp=None):
    """Warmer analoger Klang: verstimmte Sägezahn-Stimmen additiv erzeugt, Tiefpass als Kurve (Hz) über die Zeit."""
    n = S(dur)
    t = np.arange(n) / SR
    rng = np.random.default_rng(seed)
    fc = curve(n, cut).astype(np.float64)
    out = np.zeros((n, 2), np.float32)
    for k in keys.split():
        f0 = hz(k)
        for v in range(voices):
            cents = (v - (voices - 1) / 2) * detune + 2.5 * np.sin(2 * np.pi * (.04 + .05 * rng.random()) * t + rng.uniform(0, 6.3))
            ph = 2 * np.pi * np.cumsum(f0 * 2 ** (cents / 1200)) / SR + rng.uniform(0, 6.3)
            mono = np.zeros(n)
            for h in range(1, int(min(80, 7000 / f0)) + 1):
                g = (1 / h) / np.sqrt(1 + (h * f0 / fc) ** 4)
                if g.max() < 2e-3:
                    break
                mono += g * np.sin(h * ph)
            out += mono.astype(np.float32)[:, None] * pan_g(((v / max(1, voices - 1)) - .5) * 1.3)
    out /= len(keys.split()) * voices
    if amp:
        out *= curve(n, amp)[:, None]
    return out


def sub(k, dur, amp):
    n = S(dur)
    t = np.arange(n) / SR
    f = hz(k)
    x = np.sin(2 * np.pi * f * t) + .1 * np.sin(4 * np.pi * f * t + .3)
    return (x * curve(n, amp))[:, None].astype(np.float32) * np.ones((1, 2), np.float32)


def sustain_buf(r, need):
    x = load(r['_file'])
    off = int(float(r.get('offset', 0)))
    if r.get('loop_mode') in ('loop_continuous', 'loop_sustain') and 'loop_start' in r and 'loop_end' in r:
        ls, le = int(r['loop_start']), int(r['loop_end']) + 1
        if le - ls > 2000 and off < ls:
            body, seg = [x[off:le]], x[ls:le]
            have, xf = le - off, min(441, (le - ls) // 4)
            ramp = np.linspace(0, 1, xf, dtype=np.float32)[:, None]
            while have < need:
                nxt = seg.copy()
                nxt[:xf] = nxt[:xf] * ramp + body[-1][-xf:] * (1 - ramp)
                body[-1] = body[-1][:-xf]
                body.append(nxt)
                have += len(seg) - xf
            return np.concatenate(body)
    body = x[off:]
    if len(body) < need:
        body = _autoloop(body, need)
    if len(body) < need:
        body = np.concatenate([body, np.zeros((need - len(body), 2), np.float32)])
    return body


def line(part, text, t0, spb, dyn=.5, vel=.6, tr=0, glide=.06, vib=0, rel=.8, swell=.18, attack=.12):
    """Gebundene Melodie ohne neue Anschläge: je Ton die passende Aufnahme aus der Haltephase,
    Tonhöhe gleitet, Vibrato setzt verzögert ein, Lautstärke atmet. → Liste (Startzeit, Audio)."""
    inst = get(part)
    notes, _ = parse(text)
    phrases, cur = [], []
    for b, k, d, w in notes:
        if cur and b > cur[-1][0] + cur[-1][2] + 1e-6:
            phrases.append(cur)
            cur = []
        cur.append((b, k + tr, d, w))
    if cur:
        phrases.append(cur)
    res = []
    xf = .16
    for ph in phrases:
        ts = t0 + ph[0][0] * spb
        te = t0 + (ph[-1][0] + ph[-1][2]) * spb
        n = S(te - ts + rel + .2)
        tt = np.arange(n) / SR
        pitch = np.full(n, float(ph[0][1]))
        for i in range(1, len(ph)):
            tb = t0 + ph[i][0] * spb - ts
            a, b = ph[i - 1][1], ph[i][1]
            g = min(glide * (1 + abs(b - a) / 8), .45 * ph[i - 1][2] * spb)
            m = tt >= tb - g * .6
            u = np.clip((tt[m] - (tb - g * .6)) / g, 0, 1)
            pitch[m] = a + (b - a) * u * u * (3 - 2 * u)
        vd = np.zeros(n)
        for b, k, d, w in ph:
            s0 = t0 + b * spb - ts
            m = (tt >= s0) & (tt < s0 + d * spb + .05)
            vd[m] = np.clip((tt[m] - s0 - .3) / .7, 0, 1)
        vd = smooth(vd, .05)
        rate = 5.1 + .35 * np.sin(2 * np.pi * .21 * tt)
        pitch = pitch + vib / 100 * vd * np.sin(2 * np.pi * np.cumsum(rate) / SR)
        amp = np.zeros(n)
        for b, k, d, w in ph:
            s0, L = t0 + b * spb - ts, d * spb
            m = (tt >= s0 - .03) & (tt < s0 + L + .03)
            u = np.clip((tt[m] - s0) / max(L, .1), 0, 1)
            amp[m] = np.maximum(amp[m], w * (1 - swell + swell * np.sin(np.pi * u ** .8)))
        amp = smooth(amp, .09) * curve(n, [(0, 0), (attack, 1), (te - ts, 1), (te - ts + rel, 0)])
        y = np.zeros((n, 2), np.float32)
        for i, (b, k, d, w) in enumerate(ph):
            s0, s1 = t0 + b * spb - ts, t0 + (b + d) * spb - ts
            a0 = s0 - xf / 2 if i else 0
            a1 = s1 + xf / 2 if i < len(ph) - 1 else n / SR
            i0, i1 = S(a0), min(n, S(a1))
            win = np.ones(i1 - i0)
            if i:
                win *= np.sin(np.pi / 2 * np.clip((tt[i0:i1] - a0) / xf, 0, 1))
            if i < len(ph) - 1:
                win *= np.cos(np.pi / 2 * np.clip((tt[i0:i1] - (s1 - xf / 2)) / xf, 0, 1))
            for r, wgt in inst.pick(k, int(vel * 127), int(dyn * 127), i):
                kc = r['_kc'] - (float(r.get('tune', 0)) + r.get('_fix', 0)) / 100 - float(r.get('transpose', 0))
                rt = 2 ** ((pitch[i0:i1] - kc) / 12)
                pos = (0 if i == 0 else S(.4)) + np.concatenate([[0], np.cumsum(rt[:-1])])
                buf = sustain_buf(r, int(pos[-1]) + 8)
                idx = np.arange(len(buf))
                seg = np.stack([np.interp(pos, idx, buf[:, c]) for c in (0, 1)], 1)
                db = float(r.get('volume', 0)) + float(r.get('group_volume', 0)) + float(r.get('gain_cc1', 0)) * dyn
                y[i0:i1] += (seg * (10 ** (db / 20) * wgt * win)[:, None]).astype(np.float32)
        res.append((ts, y * amp[:, None].astype(np.float32)))
    return res


def sample(lib, rel, semis=0, rev=False, stretch=None, dur=None, seed=0, amp=None):
    """Textur-Aufnahme: optional tiefer/höher, rückwärts oder gedehnt."""
    x = pitched(os.path.join(ROOT[lib], rel), semis * 100)
    if stretch:
        x = paulstretch(x, stretch, .3, seed)
    if rev:
        x = x[::-1].copy()
    if dur:
        x = x[:S(dur)]
    if amp:
        x = x * curve(len(x), amp)[:, None]
    return x.astype(np.float32)


GLASS = {'d#4': 'glass1_D#4_Slow_1_Main.wav', 'f#4': 'glass2_F#4_Slow_1_Main.wav', 'a#4': 'glass3_A#4_Slow_1_Main.wav', 'd5': 'glass4_D5_Slow_2_Main.wav'}


def glass(k, dur, seed=0):
    """Weinglas-Ton (gerieben) auf Tonhöhe k, gedehnt zu einem schwebenden Oberton."""
    k = key_num(k)
    base = min(GLASS, key=lambda g: abs(key_num(g) - k))
    x = sample('vcsl', 'Idiophones/Friction Idiophones/Wine Glasses/Sustains/Slow/' + GLASS[base], k - key_num(base))
    x = x[S(1.5):S(7.5)]
    y = paulstretch(x, (dur + 1) / 6, .6, seed)[:S(dur)]
    return y * curve(len(y), [(0, 0), (dur / 3, 1), (dur * .66, 1), (dur, 0)])[:, None]


VS = 'Percussion/'


def swell_cymbal(dur, seed=0):
    """Gestrichenes Becken, gedehnt – leuchtender Anstieg in einen Abschnitt hinein."""
    x = sample('vsco', VS + 'susCymb1-bow-1.wav', 0)[S(.5):S(12)]
    y = paulstretch(x, dur / 11.5 + .05, .25, seed)[:S(dur)]
    return y * curve(len(y), [(0, 0), (dur * .85, 1), (dur, .0)])[:, None]


def reverse_gong(semis=-3):
    """Gong rückwärts: saugt in den nächsten Abschnitt hinein (endet mit dem Anschlag)."""
    return sample('vsco', VS + 'gongHit_mf.wav', semis, rev=True)


def gong(level='p', semis=0):
    return sample('vsco', VS + f'gongHit_{level}.wav', semis)


def timp_roll(n=2, dur=10, semis=0, peak=.9):
    x = sample('vsco', VS + f'Timpani/Rolls/Timpani{n}_Roll_v5_rr1_Sum.wav', semis)[S(1):S(1 + dur)]
    return x * curve(len(x), [(0, 0), (dur * peak, 1), (dur, 0)])[:, None]


def timp_hit(k, vel=.4):
    y = render_note(get('timp'), key_num(k), 3, vel=vel, dyn=vel)
    return lp(y, 900) if y is not None else np.zeros((1, 2), np.float32)


def pingpong(x, d, fb=.42, f=2600, taps=7):
    """Ping-Pong-Echo (nur der Effektanteil)."""
    D = S(d)
    mono = x.mean(axis=1)
    out = np.zeros((len(x) + D * taps, 2), np.float32)
    tap = mono.astype(np.float32)
    sos = butter(1, f, 'lp', fs=SR, output='sos')
    for m in range(1, taps + 1):
        tap = sosfilt(sos, tap).astype(np.float32) * fb
        out[m * D:m * D + len(tap), (m + 1) % 2] += tap
    return out


def make_ir(rt, pre=.02, dark=1.0, seed=7):
    rng = np.random.default_rng(seed)
    n = int(SR * (rt * 1.3 + pre))
    t = np.arange(n) / SR
    ir = np.zeros((n, 2), np.float32)
    bands = [(butter(2, 300, 'lp', fs=SR, output='sos'), 1.15), (butter(2, [300, 2200], 'bp', fs=SR, output='sos'), 1.0),
             (butter(2, [2200, 6500], 'bp', fs=SR, output='sos'), .62 / dark), (butter(2, 6500, 'hp', fs=SR, output='sos'), .32 / dark)]
    for ch in range(2):
        noise = rng.standard_normal(n)
        late = np.zeros(n)
        for sos, f in bands:
            late += sosfilt(sos, noise) * np.exp(-6.9 * np.clip(t - pre, 0, None) / (rt * f))
        late *= np.clip((t - pre) / .08, 0, 1) ** 1.5
        ir[:, ch] = late
    ir /= np.sqrt(np.sum(ir ** 2) / 2)
    return ir


# ---------------- Mischpult ----------------
def eq(x, kind, f, db, q=.7):
    """RBJ-Biquad: Kuhschwanz oben/unten oder Glocke."""
    A, w = 10 ** (db / 40), 2 * np.pi * f / SR
    cs, sn = np.cos(w), np.sin(w)
    al = sn / (2 * q)
    if kind == 'peak':
        b = [1 + al * A, -2 * cs, 1 - al * A]
        a = [1 + al / A, -2 * cs, 1 - al / A]
    else:
        s2 = 2 * np.sqrt(A) * al
        if kind == 'shelf_hi':
            b = [A * ((A + 1) + (A - 1) * cs + s2), -2 * A * ((A - 1) + (A + 1) * cs), A * ((A + 1) + (A - 1) * cs - s2)]
            a = [(A + 1) - (A - 1) * cs + s2, 2 * ((A - 1) - (A + 1) * cs), (A + 1) - (A - 1) * cs - s2]
        else:
            b = [A * ((A + 1) - (A - 1) * cs + s2), 2 * A * ((A - 1) - (A + 1) * cs), A * ((A + 1) - (A - 1) * cs - s2)]
            a = [(A + 1) + (A - 1) * cs + s2, -2 * ((A - 1) + (A + 1) * cs), (A + 1) + (A - 1) * cs - s2]
    return lfilter(np.array(b) / a[0], np.array(a) / a[0], x, axis=0).astype(np.float32)


def loud(x):
    A, w = 10 ** (4 / 40), 2 * np.pi * 1681 / SR
    cs, al = np.cos(w), np.sin(w) / 2 * np.sqrt(2)
    b = [A * ((A + 1) + (A - 1) * cs + 2 * np.sqrt(A) * al), -2 * A * ((A - 1) + (A + 1) * cs), A * ((A + 1) + (A - 1) * cs - 2 * np.sqrt(A) * al)]
    a = [(A + 1) - (A - 1) * cs + 2 * np.sqrt(A) * al, 2 * ((A - 1) - (A + 1) * cs), (A + 1) - (A - 1) * cs - 2 * np.sqrt(A) * al]
    y = lfilter(np.array(b) / a[0], np.array(a) / a[0], hp(x, 60), axis=0)
    B = int(SR * .4)
    p = np.array([np.mean(y[i:i + B] ** 2) for i in range(0, max(1, len(y) - B), B // 2)]) + 1e-12
    db = 10 * np.log10(p)
    g = p[db > -70]
    if not len(g):
        return -120.0
    g = p[db > 10 * np.log10(g.mean()) - 10]
    return float(10 * np.log10(g.mean()))


class Mix:
    def __init__(self, dur, warm=False):
        self.n = S(dur)
        self.st, self.cfg = {}, {}
        self.duck = []
        self.warm = warm   # warme, dunkle Abmischung (ab v1.24): mehr Fülle 60–500 Hz, weniger Schärfe 2–5 kHz

    def stem(self, name, level, pan=0., width=1., hall=.2, space=0., lo=None, hi=None, echo=None):
        self.cfg[name] = dict(level=level, pan=pan, width=width, hall=hall, space=space, lo=lo, hi=hi, echo=echo)

    def add(self, name, t, y, g=1.0):
        buf = self.st.setdefault(name, np.zeros((self.n, 2), np.float32))
        i0 = S(t)
        if i0 < 0:
            y, i0 = y[-i0:], 0
        j = min(self.n, i0 + len(y))
        if j > i0:
            buf[i0:j] += y[:j - i0] * g

    def lines(self, name, res, g=1.0):
        for t, y in res:
            self.add(name, t, y, g)

    def render(self):
        dry = np.zeros((self.n, 2), np.float32)
        hall = np.zeros_like(dry)
        space = np.zeros_like(dry)
        info = {}
        for name, x in self.st.items():
            c = self.cfg[name]
            if c['hi']:
                x = hp(x, c['hi'])
            if c['lo']:
                x = lp(x, c['lo'])
            lv = loud(x)
            info[name] = round(lv, 1)
            x = x * np.float32(10 ** ((c['level'] - 23 - lv) / 20))
            c['width'] = min(c['width'], 1.4 if self.warm else 1.12)
            if c['width'] != 1:
                m, s = (x[:, 0] + x[:, 1]) / 2, (x[:, 0] - x[:, 1]) / 2 * c['width']
                x = np.stack([m + s, m - s], 1)
            x = x * pan_g(c['pan'])
            if c['echo']:
                d, fb, mix = c['echo']
                e = pingpong(x, d, fb)[:self.n] * mix
                x = x.copy()
                x[:len(e)] += e
            dry += x
            hall += x * c['hall']
            space += x * c['space']
        out = dry.copy()
        for send, ir, g in ((hall, make_ir(2.6, .025, .85, 3), .8), (space, make_ir(7.5, .045, 1.1, 5), .75)):
            if np.abs(send).max() > 0:
                w = np.stack([oaconvolve(hp(send, 120)[:, ch], ir[:, ch])[:self.n] for ch in (0, 1)], 1)
                if self.duck:   # Atemzug: Hall kurz zurücknehmen, damit es wirklich still wird
                    pts = [(0, 1)]
                    for a, b in self.duck:
                        pts += [(a - .6, 1), (a, .12), (b, .12), (b + .02, 1)]
                    w = w * curve(len(w), pts)[:, None]
                out += w.astype(np.float32) * g
        out = hp(out, 28)
        # Höhen etwas öffnen (Luft), Tiefbass zügeln
        if self.warm:
            wf = 1.0 if self.warm is True else float(self.warm)
            for kind, f, db, q in (('shelf_hi', 2400, -6.5, .7), ('peak', 320, 3.0, .8), ('peak', 4200, -2.5, 1.0), ('shelf_lo', 55, -4.0, .7)):
                out = eq(out, kind, f, db * wf, q)
        else:
            out = out + .33 * hp(out, 6000) - .2 * lp(out, 90)
        # sanfte Bus-Kompression (verbindet die Schichten)
        k = np.exp(-1 / (.5 * SR))   # Pegelmesser nur rückwärtsblickend (kein Vorab-Ducking), träge – kein Pumpen
        p = lfilter([1 - k], [1, -k], (out ** 2).mean(axis=1))
        lvl = 10 * np.log10(p + 1e-12)
        thr = np.percentile(lvl[lvl > lvl.max() - 40], 85)
        gr = -np.maximum(0, lvl - thr) * (1 - 1 / 1.5)
        out *= (10 ** (gr / 20))[:, None].astype(np.float32)
        return out, info


def master(out, pid, title, outdir):
    a = np.abs(out).max(axis=1)
    last = np.nonzero(a > a.max() * 10 ** (-60 / 20))[0][-1]
    out = out[:min(len(out), last + SR)]
    f = S(2.5)
    out[-f:] *= np.linspace(1, 0, f, dtype=np.float32)[:, None]
    os.makedirs(outdir, exist_ok=True)
    raw = os.path.join(outdir, pid + '.f32')
    out.astype('<f4').tofile(raw)
    mp3 = os.path.join(outdir, pid + '.mp3')
    src = ['ffmpeg', '-hide_banner', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', raw]
    ln = 'loudnorm=I=-18:TP=-1.5:LRA=20:print_format=json'

    def meas(cmd):
        e = subprocess.run(cmd + ['-af', ln, '-f', 'null', '-'], capture_output=True, text=True, check=True).stderr
        return json.loads(e[e.rindex('{'):e.rindex('}') + 1])
    m = meas(src)
    gain = -18 - float(m['input_i'])
    af = f'volume={gain:.2f}dB,alimiter=limit=0.79:attack=5:release=150:level=0'
    subprocess.run(src + ['-af', af, '-ar', str(SR), '-c:a', 'libmp3lame', '-q:a', '3',
                          '-metadata', f'title={title}', '-metadata', 'artist=billionSUNS', mp3], capture_output=True, check=True)
    os.remove(raw)
    r = meas(['ffmpeg', '-hide_banner', '-i', mp3])
    print(f"  {pid}: {len(out) / SR:.0f} s, {r['input_i']} LUFS, Spitze {r['input_tp']} dBTP, Spanne {r['input_lra']} LU")
    return dict(id=pid, title=title, dur=round(len(out) / SR, 1))


# ---------------- Hilfen für die Stücke ----------------
def pluck(k, vel=.5, dur=2.6, bright=1.0, seed=0):
    """Weicher Modular-Synth-Ton: zwei leicht verstimmte Oszillatoren (rund, wenig Obertöne),
    Filter öffnet kurz und schließt langsam; klingt lang aus. Additiv erzeugt, ohne Aliasing."""
    k = key_num(k) if isinstance(k, str) else k
    n = S(dur)
    t = np.arange(n) / SR
    rng = np.random.default_rng(seed + k)
    f0 = 440 * 2 ** ((k - 69) / 12)
    fc = 260 + 2200 * bright * (.35 + .65 * vel) * np.exp(-t / .45)
    out = np.zeros((n, 2), np.float32)
    for ch, det in ((0, -4), (1, 4)):
        ph = 2 * np.pi * f0 * 2 ** (det / 1200) * t + rng.uniform(0, 6.3)
        mono = np.zeros(n)
        for h in range(1, int(min(40, 9000 / f0)) + 1):
            g = (1 / h ** 1.6) / np.sqrt(1 + (h * f0 / fc) ** 4)
            if g.max() < 1e-3:
                break
            mono += g * np.sin(h * ph)
        out[:, ch] = mono
    env = (1 - np.exp(-t / .012)) * np.exp(-t / (dur / 3.2))
    env[-S(.05):] *= np.linspace(1, 0, S(.05))
    return out * (env * (.35 + .65 * vel))[:, None].astype(np.float32)


def syn_arp(m, stem, t, chord, pat, spb, vel=.4, bright=.8, rng=None, dur=3.0):
    ks = chord.split()
    for b, i, d, *w in pat:
        v = vel * (w[0] if w else 1) * (rng.uniform(.9, 1.06) if rng is not None else 1)
        m.add(stem, t + b * spb, pluck(ks[i], v, dur, bright, int(b * 10)))


def harp_arp(m, stem, t, chord, pat, spb, vel=.35, rng=None, part='hp'):
    ks = chord.split()
    for b, i, d, *w in pat:
        v = vel * (w[0] if w else 1) * (rng.uniform(.9, 1.06) if rng is not None else 1)
        y = render_note(get(part), key_num(ks[i]), max(1.5, d * spb), vel=v, dyn=v, release=3)
        if y is not None:
            m.add(stem, t + b * spb + (rng.normal(0, .008) if rng is not None else 0), y)


def harp_roll(m, stem, t, chord, gap=.35, vel=.35, part='hp'):
    for i, k in enumerate(chord.split()):
        y = render_note(get(part), key_num(k), 6, vel=vel, dyn=vel, release=4)
        if y is not None:
            m.add(stem, t + i * gap, y)


def ens(m, stem, text, t, spb, dyn=.4, tr=0, lo_part='vla', lo_tr=-12, lo_g=.45, **kw):
    """Melodie für Streicher-Ensemble: 1. Violinen, eine Oktave tiefer leise die Bratschen."""
    m.lines(stem, line('vln1', text, t, spb, dyn=dyn, vib=0, tr=tr, glide=.09, attack=.3, **kw))
    if lo_part:
        m.lines(stem, line(lo_part, text, t, spb, dyn=dyn * .9, vib=0, tr=tr + lo_tr, glide=.09, attack=.3, **kw), lo_g)


def pads(m, stem, seq, t0, each, dyn=.35, over=4.0, seed=0, ch=None, ch_stem='choir', ch_dyn=.35):
    """Akkordfolge als gedehnte Flächen mit weichen Übergängen; optional eigene Chor-Fläche."""
    for i, v in enumerate(seq):
        d = (each[i] if isinstance(each, (list, tuple)) else each)
        t = t0 + (sum(each[:i]) if isinstance(each, (list, tuple)) else i * each)
        m.add(stem, t - over / 2, pad(v, d + over, dyn, seed + i, fade=over * .75))
        if ch:
            m.add(ch_stem, t - over / 2, pad(dict(ch=ch[i]), d + over, ch_dyn, seed + 50 + i, fade=over * .8))


# ---------------- Die ersten sechs Stücke ----------------
from render import (P1_B, P1_B2, P1_C, P1_LH, P1_PAD, P2_A, P2_B, P2_PAD, P3_BELL, P3_M1, P3_M2, P3_PAD,  # noqa: E402
                    P4_A, P4_B, P4_P, P4_PAD, P5_A, P5_B, P5_LH, P5_PAD, P6_LH, P6_M, P6_PAD, P6_CH)


def lichtminuten():
    spb, bar = 1.0, 4.0
    T = 8 + 4 * 32 + 26
    m = Mix(T + 12)
    rng = np.random.default_rng(1)
    m.stem('arp', -9, width=1.3, hall=.25, space=.55, lo=5000, echo=(.75, .42, .3))
    m.stem('lead', -2, hall=.3, space=.45)
    m.stem('hp', -8, pan=-.3, hall=.3, space=.5)
    m.stem('str', -6, width=1.3, hall=.3, space=.35)
    m.stem('choir', -9, width=1.4, hall=.2, space=.55)
    m.stem('fl', -2, pan=-.1, hall=.35, space=.35)
    m.stem('air', -12, width=1.6, hall=0, space=.6)
    m.stem('low', -17, hall=0, space=.15, lo=180)
    m.stem('fx', -12, width=1.5, hall=.2, space=.5)
    m.stem('brass', -10, pan=-.2, hall=.35, space=.4)
    t0 = 8
    m.add('air', 0, glass('e5', 20, 1))
    m.add('air', 2, glass('g5', 18, 2), .7)
    m.add('low', 0, sub('c2', T, [(0, 0), (8, .7), (T - 30, .9), (T - 8, .5), (T, 0)]))
    A = [[0, 0, 4], [1.5, 1, 2.5, .85], [3, 2, 1, .8]]
    B = [[0, 0, 4], [1, 1, 3, .82], [2, 2, 2, .8], [3, 3, 1, .75]]
    for L in range(4):
        t = t0 + L * 32
        for k, c in enumerate(P1_LH):
            syn_arp(m, 'arp', t + k * bar, c, A if L in (0, 3) else B, spb, vel=.4 if L != 2 else .34, bright=.7, rng=rng, dur=3.5)
        dyn = [.25, .32, .42, .55][L]
        seq = [P1_PAD[k] if L else dict(vc=P1_PAD[k]['vc'], vla=P1_PAD[k]['vla']) for k in range(8)]
        if L == 3:
            seq = [dict(v, vln1=v['vln2'].split()[-1]) for v in seq]
        pads(m, 'str', seq, t, bar, dyn=dyn, over=3, seed=10 * L,
             ch=[f"{v['vla'].split()[-1]} {v['vln2']}" for v in P1_PAD] if L >= 1 else None, ch_dyn=.3 + .05 * L)
        if L == 1:
            ens(m, 'lead', P1_B, t, spb, dyn=.38)
        if L == 2:
            m.lines('fl', line('afl', P1_C, t, spb, dyn=.45, vib=0, tr=-12))
            m.add('fx', t + 32 - 14, swell_cymbal(14, 3))
            m.add('low', t + 22, timp_roll(1, 10, 0), .5)
        if L == 3:
            ens(m, 'lead', P1_B2, t, spb, dyn=.48)
            m.lines('lead', line('hn', P1_B2, t, spb, dyn=.4, vib=0, tr=-12, glide=.1, attack=.35), .35)
            m.add('fx', t - .2, gong('p', -2), .6)
            for k in (0, 4):
                m.add('brass', t + k * bar - 1, pad(dict(hn='g3 c4' if k == 0 else 'a3 c4'), 17, .3, 70 + k, fade=5))
    te = t0 + 128
    m.add('str', te - 1.5, pad(dict(cb='c2', vc='g2 e3', vla='b3 d4', vln2='g4'), 24, .3, 90, fade=6))
    m.add('choir', te - 1, pad(dict(ch='e4 g4 d5'), 22, .3, 91, fade=6))
    harp_roll(m, 'hp', te, 'c3 g3 e4 b4 d5 g5', .45, .32)
    m.add('air', te + 2, glass('d5', 20, 5))
    m.add('air', te + 4, glass('b4', 18, 6), .7)
    return 'lichtminuten', 'Lichtminuten', m


def station():
    spb = 60 / 56
    cyc = 32 * spb
    t0 = 10
    T = t0 + 4 * cyc + 22
    m = Mix(T + 12)
    m.stem('drone', -11, width=1.4, hall=.1, space=.45)
    m.stem('low', -16, hall=.05, space=.2, lo=200)
    m.stem('str', -7, width=1.3, hall=.3, space=.35)
    m.stem('choir', -8, width=1.5, hall=.2, space=.55)
    m.stem('solo', -1, pan=.05, hall=.35, space=.4)
    m.stem('lead', -2, pan=-.05, hall=.3, space=.45)
    m.stem('fx', -12, width=1.5, hall=.2, space=.55)
    m.stem('pulse', -12, hall=.3, space=.35, lo=700)
    m.stem('brass', -7, pan=-.15, hall=.35, space=.45)
    m.stem('air', -13, width=1.6, space=.6)
    m.add('drone', 0, drone('d2 a2', T, [(0, 180), (t0 + cyc, 380), (t0 + 2.5 * cyc, 900), (t0 + 3.2 * cyc, 1400), (T - 15, 300), (T, 150)], 1,
                            amp=[(0, 0), (8, 1), (T - 10, 1), (T, 0)]))
    m.add('low', 0, sub('d2', T, [(0, 0), (10, .8), (T - 12, .8), (T, 0)]))
    m.add('fx', 0, sample('vsco', VS + 'gongscrape_mf.wav', -7, stretch=2.2, seed=4), .8)
    m.add('air', 6, glass('a5', 24, 3))
    for L in range(4):
        t = t0 + L * cyc
        dyn = [.25, .32, .4, .3][L]
        pads(m, 'str', [dict(cb='d2', vc='d3', **v) for v in P2_PAD], t, 8 * spb, dyn=dyn, over=4, seed=L * 7,
             ch=[v['vla'] for v in P2_PAD] if L >= 1 else None, ch_dyn=.3 + .04 * L)
        if L >= 1:
            for k in range(8):   # fernes Maschinenpochen
                m.add('pulse', t + k * 4 * spb, timp_hit('d2', .3 if k % 2 else .42))
        if L == 1:
            m.lines('solo', line('eh', P2_A, t, spb, dyn=.5, vib=0))
        if L == 2:
            m.lines('lead', line('ch', P2_B, t, spb, dyn=.5, vib=0, glide=.09, swell=.25, attack=.4))
            m.lines('lead', line('vln1', P2_B, t, spb, dyn=.3, vib=0, glide=.08), .35)
            m.add('fx', t + cyc - 12, swell_cymbal(12, 9))
            m.add('pulse', t + cyc - 10, timp_roll(1, 10, 1), 1.4)
        if L == 3:
            m.add('fx', t - 6, reverse_gong(-4)[-S(6):], .6)
            m.add('fx', t, gong('f', -3), .7)
            for k, v in enumerate(['d3 a3', 'eb3 bb3', 'c3 g3', 'd3 a3']):
                m.add('brass', t + k * 8 * spb - 2, pad(dict(hn=v), 8 * spb + 4, .55 if k < 2 else .4, 80 + k, fade=3))
            m.lines('solo', line('vcs', P2_A, t, spb, dyn=.5, vib=6, tr=-12, glide=.1))
    te = t0 + 4 * cyc
    m.add('str', te - 2, pad(dict(cb='d2', vc='d3 a3', vla='d4 f#4'), 22, .25, 99, fade=7))
    m.add('choir', te - 1, pad(dict(ch='a4 d5'), 20, .25, 98, fade=7))
    m.add('fx', te + 2, gong('p', -5), .8)
    return 'station', 'Ferne Station', m


def orbit():
    spb = 60 / 64
    cyc = 32 * spb
    t0 = 8
    T = t0 + 4 * cyc + 22
    m = Mix(T + 12)
    m.stem('bells', -5, width=1.2, hall=.2, space=.5, echo=(3 * spb / 2, .45, .35))
    m.stem('str', -6, width=1.35, hall=.3, space=.4)
    m.stem('choir', -9, width=1.5, hall=.2, space=.6)
    m.stem('fl', -1, pan=-.1, hall=.35, space=.4)
    m.stem('vln', -2, pan=-.25, hall=.35, space=.35)
    m.stem('air', -10, width=1.6, space=.6)
    m.stem('low', -17, hall=0, space=.15, lo=180)
    m.stem('brass', -11, pan=-.2, hall=.35, space=.45)
    m.stem('fx', -13, width=1.5, hall=.2, space=.5)
    m.add('low', 0, sub('e2', T, [(0, 0), (8, .7), (T - 12, .8), (T, 0)]))
    for i, (k, t) in enumerate([('d#5', 0), ('f#5', 6), ('a#4', 30), ('b5', 60), ('f#5', 92), ('d#5', 124)]):
        m.add('air', t, glass(k, 26, i))
    SP = [[0, 0, 3, 1], [1.5, 2, 3, .7], [3, 3, 3, .8], [4.5, 1, 3, .7], [6, 2, 3, .6]]
    EI = [[0, 0, 2, 1], [1, 1, 2, .7], [1.5, 2, 2, .8], [2.5, 3, 2, .7], [4, 1, 2, .8], [5, 2, 2, .7], [5.5, 3, 2, .8], [7, 1, 2, .6]]
    rng = np.random.default_rng(3)
    for L in range(4):
        t = t0 + L * cyc
        pads(m, 'str', P3_PAD if L in (1, 2) else [dict(vc=v['vc'], vla=v['vla']) for v in P3_PAD], t, 8 * spb,
             dyn=[.25, .33, .4, .28][L], over=4, seed=L * 11, ch=[v['vla'] for v in P3_PAD] if L in (1, 2, 3) else None, ch_dyn=.32)
        for k in range(4):
            ks = P3_BELL[k].split()
            for b, i, d, *w in (EI if L in (1, 2) else SP):
                v = .45 * (w[0] if w else 1) * rng.uniform(.85, 1.1)
                part = 'cel' if (b * 2) % 3 else 'hp'
                y = render_note(get(part), key_num(ks[i]), d * spb, vel=v, dyn=v, release=2.5)
                m.add('bells', t + k * 8 * spb + b * spb + rng.normal(0, .01), y)
        if L == 1:
            m.lines('fl', line('fl', P3_M1, t, spb, dyn=.42, vib=0))
        if L == 2:
            m.lines('vln', line('vln1', P3_M2, t, spb, dyn=.4, vib=0, glide=.08))
            m.add('fx', t + cyc - 12, swell_cymbal(12, 2))
        if L == 3:
            m.add('brass', t - 2, pad(dict(hn='b3 e4'), 18, .3, 60, fade=6))
            m.add('brass', t + 16 * spb - 2, pad(dict(hn='g#3 c#4'), 18, .28, 61, fade=6))
    te = t0 + 4 * cyc
    m.add('str', te - 2, pad(dict(cb='e2', vc='e3 b3', vla='g#4', vln2='d#5'), 22, .26, 90, fade=7))
    m.add('choir', te - 1, pad(dict(ch='b4 f#5'), 20, .26, 91, fade=7))
    for i, k in enumerate('e4 g#4 b4 d#5 f#5 a#5'.split()):
        m.add('bells', te + i * .5, render_note(get('hp' if i % 2 else 'cel'), key_num(k), 6, vel=.4, dyn=.4, release=3))
    return 'orbit', 'Langsamer Orbit', m


def heliopause():
    spb = 60 / 50
    cyc = 32 * spb
    t0 = 8
    T = t0 + 4 * cyc + 24
    m = Mix(T + 12)
    m.stem('drone', -10, width=1.4, hall=.1, space=.45)
    m.stem('low', -15, hall=0, space=.15, lo=170)
    m.stem('str', -6, width=1.3, hall=.3, space=.4)
    m.stem('choir', -8, width=1.5, hall=.2, space=.55)
    m.stem('solo', -1, pan=.1, hall=.35, space=.4)
    m.stem('lead', -1, hall=.25, space=.5)
    m.stem('pulse', -10, hall=.25, space=.3, lo=500)
    m.stem('brass', -6, pan=-.15, hall=.35, space=.45)
    m.stem('fx', -11, width=1.5, hall=.2, space=.55)
    m.stem('high', -4, width=1.2, hall=.3, space=.6)
    m.add('drone', 0, drone('c2 g2', T, [(0, 150), (t0 + cyc, 320), (t0 + 2 * cyc, 650), (t0 + 2.8 * cyc, 1600), (t0 + 3.2 * cyc, 500), (T, 160)], 2,
                            amp=[(0, 0), (10, 1), (T - 10, 1), (T, 0)]))
    m.add('fx', 0, gong('p', -7), .9)
    m.add('fx', 4, sample('vsco', VS + 'bassdrum_rub2_v1.wav', -5, stretch=2.5, seed=1), .8)
    for L in range(4):
        t = t0 + L * cyc
        u = t
        for i, (v, d) in enumerate(P4_PAD):
            m.add('str', u - 2, pad(dict(v, cb=['c2', 'ab1', 'f1', 'g1', 'g1'][i]), d * spb + 4, [.26, .34, .45, .3][L], L * 10 + i, fade=3))
            if L in (1, 2, 3):
                m.add('choir', u - 2, pad(dict(ch=v['vla']), d * spb + 4, .3 + .05 * (L == 2), 40 + L * 10 + i, fade=3))
            u += d * spb
        m.add('low', t, sub(['c2', 'c2', 'c2', 'c2'][L], cyc, [(0, .6), (cyc, .6)]))
        if L >= 1:
            for k in range(8):   # Herzschlag
                m.add('pulse', t + k * 4 * spb, timp_hit('c2', .45))
                m.add('pulse', t + k * 4 * spb + .32, timp_hit('c2', .25))
        if L == 1:
            m.lines('solo', line('vcs', P4_A, t, spb, dyn=.55, vib=6, glide=.1))
        if L == 2:
            m.lines('lead', line('ch', P4_B, t, spb, dyn=.55, vib=0, glide=.09, swell=.25, attack=.5))
            for k, v in enumerate(['c3 g3', 'ab2 eb3', 'f2 c3', 'g2 d3']):
                m.add('brass', t + k * 8 * spb - 2, pad(dict(hn=v), 8 * spb + 4, .5 + .08 * (k == 2), 70 + k, fade=3))
            m.add('fx', t + 2 * cyc / 2 - 14, swell_cymbal(14, 5))
            m.add('pulse', t + cyc / 2 - 10, timp_roll(2, 10, -4), 1.3)
            m.add('fx', t + cyc / 2, gong('f', -5), .6)
        if L == 3:
            m.lines('high', line('vln1', P4_P, t, spb, dyn=.3, vib=0, glide=.1, attack=1.2, rel=2.5))
            m.lines('high', line('vln2', P4_P, t, spb, dyn=.25, vib=0, tr=-12, glide=.1, attack=1.2, rel=2.5), .5)
    te = t0 + 4 * cyc
    m.add('str', te - 2, pad(dict(cb='c2', vc='c3 g3', vla='eb4'), 24, .25, 99, fade=8))
    m.add('choir', te - 1, pad(dict(ch='g3 c4 eb4'), 22, .25, 98, fade=8))
    m.add('fx', te + 3, gong('p', -9), .8)
    return 'heliopause', 'Heliopause', m


def welt():
    spb = 60 / 66
    cyc = 24 * spb
    t0 = 4
    T = t0 + 5 * cyc + 20
    m = Mix(T + 12)
    rng = np.random.default_rng(5)
    m.stem('hp', -3, pan=-.15, hall=.3, space=.45, echo=(2 * spb, .3, .14))
    m.stem('lead', -2, hall=.3, space=.45)
    m.stem('str', -7, width=1.3, hall=.3, space=.35)
    m.stem('choir', -12, width=1.5, hall=.2, space=.55)
    m.stem('cl', -2, pan=.15, hall=.35, space=.35)
    m.stem('fl', -3, pan=-.15, hall=.35, space=.35)
    m.stem('air', -12, width=1.6, space=.6)
    m.stem('low', -19, space=.1, lo=160)
    W = [[0, 0, 3], [1, 1, 2, .7], [2, 2, 1, .7]]
    W2 = [[0, 0, 3], [1.5, 2, 1.5, .6]]
    m.add('air', 0, glass('c5', 20, 1))
    for L in range(5):
        t = t0 + L * cyc
        for k, c in enumerate(P5_LH):
            harp_arp(m, 'hp', t + k * 3 * spb, c, W2 if L in (0, 4) else W, spb, vel=.32, rng=rng)
        if L >= 1:
            seq = [P5_PAD[k] if L in (2, 3) else dict(vla=P5_PAD[k]['vla']) for k in range(8)]
            pads(m, 'str', seq, t, 3 * spb, dyn=[0, .25, .32, .38, .22][L], over=2.5, seed=L * 13,
                 ch=[P5_PAD[k]['vla'] for k in range(8)] if L == 3 else None, ch_dyn=.3)
            m.add('low', t, sub('f2', cyc, [(0, .5), (cyc, .5)]))
        if L in (1, 3):
            (ens(m, 'lead', P5_A, t, spb, dyn=.38) if L == 1 else m.lines('lead', line('ob', P5_A, t, spb, dyn=.42, vib=0)))
        if L == 2:
            m.lines('cl', line('cl', P5_B, t, spb, dyn=.42, vib=0))
        if L == 3:
            m.lines('fl', line('fl', P5_B, t, spb, dyn=.4, vib=0), .8)
        if L == 4:
            m.lines('fl', line('fl', P5_A, t, spb, dyn=.36, vib=0), .8)
            m.add('air', t, glass('a4', 22, 3))
    te = t0 + 5 * cyc
    harp_roll(m, 'hp', te, 'f2 c3 a3 e4 g4 c5', .4, .3)
    m.add('str', te - 1, pad(dict(vc='f2 c3', vla='a3 e4'), 18, .22, 90, fade=6))
    m.add('air', te + 2, glass('e5', 18, 4))
    return 'welt', 'Kleine Welt', m


def europa():
    spb = 60 / 60
    cyc = 16 * spb
    t0 = 10
    T = t0 + 8 * cyc + 24
    m = Mix(T + 12)
    rng = np.random.default_rng(6)
    m.stem('arp', -9, width=1.3, hall=.25, space=.55, lo=5000, echo=(.75 * spb, .42, .3))
    m.stem('lead', -2, hall=.3, space=.45)
    m.stem('hp', -8, pan=-.3, hall=.3, space=.5)
    m.stem('str', -6, width=1.35, hall=.3, space=.4)
    m.stem('choir', -8, width=1.5, hall=.2, space=.55)
    m.stem('solo', -1, pan=.08, hall=.35, space=.4)
    m.stem('air', -10, width=1.6, space=.6)
    m.stem('fx', -12, width=1.5, hall=.2, space=.5)
    m.stem('low', -17, space=.15, lo=170)
    m.stem('brass', -7, pan=-.15, hall=.35, space=.45)
    m.stem('drone', -15, width=1.4, hall=.1, space=.45)
    m.add('fx', 0, swell_cymbal(10, 1), .8)
    m.add('air', 0, glass('d#5', 26, 1))
    m.add('air', 8, glass('a#4', 24, 2))
    m.add('drone', 0, drone('eb2 bb2', T, [(0, 220), (t0 + 3 * cyc, 500), (t0 + 6 * cyc, 1500), (T - 10, 300), (T, 200)], 6,
                            amp=[(0, 0), (8, 1), (T - 8, 1), (T, 0)]))
    pat = [[0, 0, 4], [1, 1, 3, .8], [2.5, 2, 1.5, .75], [3, 3, 1, .78]]
    for L in range(8):
        t = t0 + L * cyc
        for k, c in enumerate(P6_LH):
            syn_arp(m, 'arp', t + k * 4 * spb, c, [[0, 0, 4], [2, 2, 2, .65]] if L in (0, 7) else pat, spb, vel=.4, bright=.75, rng=rng, dur=3.5)
        if 1 <= L <= 6:
            dyn = [0, .25, .3, .35, .42, .5, .32][L]
            seq = P6_PAD if L < 5 else [dict(v, vln1=c) for v, c in zip(P6_PAD, ['g4', 'eb4', 'eb4', 'f4'])]
            pads(m, 'str', seq, t, 4 * spb, dyn=dyn, over=3, seed=L * 17, ch=P6_CH if L >= 3 else None, ch_dyn=.3 + .03 * L)
            m.add('low', t, sub(['eb2', 'c2', 'ab1', 'bb1'][0], cyc, [(0, .0 if L == 1 else .6), (2, .6), (cyc, .6)]))
        if L == 2:
            m.lines('solo', line('ob', P6_M[1], t, spb, dyn=.45, vib=0))
        if L == 3:
            m.lines('solo', line('vln1', P6_M[2], t, spb, dyn=.42, vib=0))
        if L == 4:
            ens(m, 'lead', P6_M[0], t, spb, dyn=.42)
            m.add('fx', t + cyc - 12, swell_cymbal(12, 4))
            m.add('low', t + cyc - 10, timp_roll(3, 10, -2), .9)
        if L == 5:
            m.add('fx', t, gong('f', -2), .5)
            for k, v in enumerate(['bb3 eb4', 'g3 c4', 'ab3 c4', 'bb3 d4']):
                m.add('brass', t + k * 4 * spb - 2, pad(dict(hn=v), 4 * spb + 4, .5, 70 + k, fade=2.5))
            m.lines('solo', line('vcs', P6_M[1], t, spb, dyn=.5, vib=6, tr=-12))
        if L == 6:
            m.lines('solo', line('fl', P6_M[0], t, spb, dyn=.4, vib=0))
    te = t0 + 8 * cyc
    harp_roll(m, 'hp', te, 'eb2 bb2 g3 d4 f4 bb4', .42, .32)
    m.add('str', te - 2, pad(dict(cb='eb2', vc='bb2 g3', vla='d4'), 22, .25, 90, fade=7))
    m.add('choir', te - 1, pad(dict(ch='g4 bb4'), 20, .25, 91, fade=7))
    m.add('air', te + 3, glass('d5', 20, 9))
    return 'europa', 'Dämmerung auf Europa', m


# ---------------- Stücke 7–10 ----------------
P7_LH = ['g2 d3 b3', 'f#2 d3 b3', 'e2 b2 g3', 'c3 g3 e4', 'a2 e3 c4', 'g2 e3 b3', 'c3 g3 d4', 'd3 a3 c4']
P7_PAD = [dict(vc='g2 d3', vla='b3'), dict(vc='f#2 d3', vla='b3'), dict(vc='e2 b2', vla='g3'), dict(vc='c3 g3', vla='e4'),
          dict(vc='a2 e3', vla='c4'), dict(vc='g2 e3', vla='b3'), dict(vc='c3 g3', vla='d4'), dict(vc='d3 a3', vla='c4')]
P7_A = 'b4:3 a4:1 | f#4:4 | g4:2 b4:2 | e5:4 | e5:2 d5:1 c5:1 | b4:4 | g4:2 a4:2 | a4:4'
P7_B = 'd5:3 e5:1 | d5:2 b4:2 | b4:3 g4:1 | g4:4 | c5:2 e5:2 | d5:2 b4:2 | e5:3 d5:1 | d5:4'


def erdlicht():
    """G-Dur, Klavier mit Pedal und gesungener Linie; Streicher, später Solo-Cello und Chor."""
    spb, bar = 60 / 54, 4 * 60 / 54
    cyc = 8 * bar
    t0 = 7
    T = t0 + 4 * cyc + 24
    m = Mix(T + 12)
    rng = np.random.default_rng(7)
    m.stem('arp', -9, width=1.3, hall=.25, space=.55, lo=5000, echo=(1.5 * spb, .42, .3))
    m.stem('lead', -1, hall=.3, space=.45)
    m.stem('hp', -8, pan=-.3, hall=.3, space=.5)
    m.stem('drone', -14, width=1.4, hall=.1, space=.45)
    m.stem('str', -7, width=1.3, hall=.3, space=.4)
    m.stem('choir', -10, width=1.5, hall=.2, space=.6)
    m.stem('solo', -1, pan=.1, hall=.35, space=.4)
    m.stem('air', -12, width=1.6, space=.6)
    m.stem('low', -18, space=.15, lo=170)
    m.add('air', 0, glass('d5', 22, 1))
    m.add('low', 0, sub('g2', T, [(0, 0), (8, .6), (T - 20, .7), (T - 6, .3), (T, 0)]))
    m.add('drone', 0, drone('g1 d2', T, [(0, 160), (t0 + 2 * cyc, 700), (t0 + 3 * cyc, 400), (T, 150)], 12, amp=[(0, 0), (8, 1), (T - 10, 1), (T, 0)]))
    LH = [[0, 0, 4], [1, 1, 3, .8], [2, 2, 2, .78]]
    for L in range(4):
        t = t0 + L * cyc
        for k, c in enumerate(P7_LH):
            syn_arp(m, 'arp', t + k * bar, c, LH, spb, vel=.36, bright=.65, rng=rng, dur=4)
        if True:
            pads(m, 'str', [dict(v, vln2=P7_LH[i].split()[-1]) if L == 2 else P7_PAD[i] for i, v in enumerate(P7_PAD)], t, bar,
                 dyn=[.2, .26, .34, .22][L], over=3, seed=20 + L * 9,
                 ch=[v['vla'] for v in P7_PAD] if L == 2 else None, ch_dyn=.3)
        if L == 0:
            m.lines('lead', line('afl', P7_A, t, spb, dyn=.42, vib=0))
        if L == 1:
            ens(m, 'lead', P7_B, t, spb, dyn=.38)
        if L == 2:
            m.lines('solo', line('vcs', P7_A, t, spb, dyn=.5, vib=5, tr=-12, glide=.1))
            m.add('air', t + cyc - 6, glass('b4', 20, 4), .7)
        if L == 3:
            m.lines('lead', line('hn', P7_A, t, spb, dyn=.4, vib=0, tr=-12, glide=.1, attack=.35))
            m.lines('lead', line('fl', P7_A, t, spb, dyn=.34, vib=0), .55)
    te = t0 + 4 * cyc
    harp_roll(m, 'hp', te, 'g2 d3 b3 d4 a4 b4', .5, .3)
    m.add('str', te - 1.5, pad(dict(vc='g2 d3', vla='b3 d4'), 20, .22, 90, fade=6))
    m.add('air', te + 3, glass('d5', 18, 8))
    return 'erdlicht', 'Erdlicht', m


P8_PAD = [dict(vc='a2 e3', vla='c4', vln2='b4'), dict(vc='g2 d3', vla='b3', vln2='a4'),
          dict(vc='f#2 d3', vla='a3', vln2='e4'), dict(vc='f2 c3', vla='a3', vln2='e4')]
P8_PNO = ['a2 e3 b3 c4', 'g2 d3 a3 b3', 'f#2 d3 a3 e4', 'f2 c3 a3 e4']
P8_A = 'e4:3 d4:1 e4:2 a4:2 | g4:4 d4:4 | f#4:3 e4:1 d4:2 a4:2 | e4:8'
P8_B = 'c5:3 b4:1 a4:2 e5:2 | d5:4 b4:4 | a4:3 f#4:1 a4:2 d5:2 | c5:4 a4:4'


def sternwarte():
    """A-dorisch: Drone, ausgehaltene Klavierakkorde (sanft gerollt), Englischhorn, Chor, Hörner, Altflöte."""
    spb = 1.0
    cyc = 32 * spb
    t0 = 10
    T = t0 + 4 * cyc + 22
    m = Mix(T + 12)
    rng = np.random.default_rng(8)
    m.stem('drone', -12, width=1.4, hall=.1, space=.45)
    m.stem('low', -17, space=.15, lo=180)
    m.stem('hp', -5, pan=-.2, hall=.3, space=.55, echo=(1.5, .35, .2))
    m.stem('arp', -11, width=1.3, hall=.25, space=.55, lo=5000, echo=(1.0, .42, .3))
    m.stem('str', -7, width=1.3, hall=.3, space=.4)
    m.stem('choir', -9, width=1.5, hall=.2, space=.55)
    m.stem('solo', -1, pan=.06, hall=.35, space=.4)
    m.stem('lead', -2, hall=.25, space=.5)
    m.stem('brass', -8, pan=-.15, hall=.35, space=.45)
    m.stem('air', -11, width=1.6, space=.6)
    m.stem('fx', -13, width=1.5, hall=.2, space=.55)
    m.add('drone', 0, drone('a1 e2', T, [(0, 160), (t0 + cyc, 300), (t0 + 2.4 * cyc, 900), (t0 + 3.2 * cyc, 500), (T, 150)], 8,
                            amp=[(0, 0), (8, 1), (T - 10, 1), (T, 0)]))
    m.add('low', 0, sub('a1', T, [(0, 0), (10, .7), (T - 12, .7), (T, 0)]))
    m.add('fx', 0, sample('vsco', VS + 'gongscrape_mf.wav', -9, stretch=2.4, seed=2), .7)
    for i, (k, t) in enumerate([('e5', 4), ('a4', 40), ('b5', 74), ('e5', 110)]):
        m.add('air', t, glass(k, 26, 20 + i))
    for L in range(4):
        t = t0 + L * cyc
        for k, c in enumerate(P8_PNO):
            ks = c.split()
            harp_roll(m, 'hp', t + k * 8 * spb, c, .3, .3)
            if L in (1, 2):
                for b, i in ((2, 3), (3.5, 2), (5, 3), (6.5, 1)):
                    m.add('arp', t + k * 8 * spb + b * spb, pluck(ks[i], .32, 3.5, .6, L * 10 + k))
        if L >= 1:
            pads(m, 'str', P8_PAD if L != 3 else [dict(vc=v['vc'], vla=v['vla']) for v in P8_PAD], t, 8 * spb,
                 dyn=[0, .26, .36, .26][L], over=4, seed=L * 7 + 40,
                 ch=[v['vla'] + ' ' + v['vln2'] for v in P8_PAD] if L >= 2 else None, ch_dyn=.3)
        if L == 1:
            m.lines('solo', line('eh', P8_A, t, spb, dyn=.48, vib=0))
        if L == 2:
            m.lines('lead', line('ch', P8_B, t, spb, dyn=.5, vib=0, glide=.09, swell=.25, attack=.45))
            for k, v in enumerate(['a3 e4', 'g3 d4', 'f#3 a3', 'f3 a3']):
                m.add('brass', t + k * 8 * spb - 2, pad(dict(hn=v), 8 * spb + 4, .4, 50 + k, fade=3))
            m.add('fx', t + cyc - 12, swell_cymbal(12, 6))
        if L == 3:
            m.add('fx', t, gong('p', -4), .6)
            m.lines('solo', line('afl', P8_A, t, spb, dyn=.42, vib=0))
    te = t0 + 4 * cyc
    harp_roll(m, 'hp', te, 'a2 e3 b3 c4 e4', .35, .3)
    m.add('str', te - 2, pad(dict(vc='a2 e3', vla='b3 e4'), 22, .24, 97, fade=7))
    m.add('choir', te - 1, pad(dict(ch='e4 b4'), 20, .24, 96, fade=7))
    return 'sternwarte', 'Sternwarte', m


def stagger(chords, offs, bpc, w=None):
    """Stimmführung mit versetzten Wechseln: jede Stimme wechselt zur neuen Harmonie um ihren eigenen Versatz
    (in Schlägen) später – so entstehen Vorhalte und Überlappungen statt gleichzeitig umspringender Akkorde.
    chords: Liste von Akkorden (je Stimme ein Ton, tief → hoch, 'r' = Pause); w: Stärke je Akkord.
    → Liste von Notentexten je Stimme."""
    nv = len(chords[0].split())
    out = []
    for v in range(nv):
        ev = []   # (Startschlag, Ton, Stärke)
        for i, c in enumerate(chords):
            k = c.split()[v]
            st = 0 if i == 0 else i * bpc + offs[v]
            if ev and ev[-1][1] == k:
                continue
            ev.append((st, k, (w[i] if w else 1)))
        end = len(chords) * bpc + offs[v] * 0
        toks = []
        for j, (st, k, g) in enumerate(ev):
            d = (ev[j + 1][0] if j + 1 < len(ev) else end) - st
            toks.append(f'{k}:{d:g}' if k == 'r' else f'{k}:{d:g}:{g:.2f}')
        out.append(' '.join(toks))
    return out


# Weißer Zwerg (ab v1.24): fünf gehaltene Stimmen, versetzt geführt. Langer Bogen in h-Moll, dann zieht sich die Tiefe
# zurück, die Harmonie hellt sich auf, ein Atemzug Stille – und die Befreiung nach D-Dur mit vollem Fundament.
P9_A = ['b1 b2 d4 f#4 b4', 'g1 g2 d4 f#4 b4', 'd2 a2 d4 f#4 a4', 'a1 a2 d4 e4 a4',
        'a1 a2 c#4 e4 a4', 'e2 g2 b3 f#4 g4', 'd2 f#2 b3 d4 f#4', 'g1 g2 b3 d4 g4', 'f#1 f#2 b3 c#4 f#4', 'f#1 f#2 a#3 c#4 f#4']
P9_B = ['b1 b2 f#4 b4 d5', 'g1 b2 g4 b4 d5', 'e2 b2 g4 b4 e5', 'c2 g2 e4 g4 e5',
        'g1 d3 d4 g4 d5', 'd2 a2 f#4 a4 d5', 'e2 b2 e4 g4 b4', 'f#1 a#2 c#4 f#4 c#5']
P9_PRE = ['r b3 e4 g4 b4', 'r b3 e4 g#4 b4', 'r b3 d4 g4 b4', 'r d4 e4 g#4 b4', 'r a3 d4 e4 a4', 'r a3 c#4 e4 a4']
P9_REL = ['d2 a2 f#4 a4 d5', 'c#2 a2 e4 a4 c#5', 'b1 b2 d4 f#4 b4', 'g1 b2 d4 g4 b4',
          'f#1 a2 d4 a4 d5', 'e2 b2 e4 g4 b4', 'g1 d3 d4 g4 b4', 'a1 c#3 e4 a4 c#5']
P9_CELLO = 'r:3 f#4:2 e4:1 | d4:3 | e4:2 f#4:1 | c#4:3 | e4:3 | d4:2 b3:1 | d4:2 c#4:1 | b3:3 | c#4:3 | c#4:3'
P9_TOP = 'r:3 d5:2 c#5:1 | b4:3 | g4:2 a4:1 | e5:3 | d5:2 c#5:1 | d5:2 b4:1 | b4:3 | a#4:3'
P9_MEL = 'f#5:3 | e5:2 c#5:1 | d5:3 | b4:2 d5:1 | a5:3 | g5:2 e5:1 | d5:2 e5:1 | c#5:3'


def zwerg():
    """h-Moll → D-Dur. Keine Anschläge: fünf Streicherstimmen wechseln versetzt (Vorhalte), Chor und warme Synth-Flächen
    darunter. Langer Aufbau, Rückzug der Tiefe, ein Atemzug Stille, dann die Befreiung mit vollem Fundament und
    weichem Achtelpuls; zum Schluss klingt es offen in D-Dur aus."""
    spb, bpc = 1.0, 3
    offs = [0, .5, 1, 1.5, 2.25]
    parts = ['cb', 'vc', 'vla', 'vln2', 'vln1']
    t1 = 10                              # A1: Stimmen kommen nacheinander dazu
    t2 = t1 + 10 * bpc                   # A2: alle Stimmen, Chor
    t3 = t2 + 10 * bpc                   # A3: Solo-Cello über den Stimmen
    t4 = t3 + 10 * bpc                   # B: höher, Puls beginnt leise
    t5 = t4 + 8 * bpc                    # Rückzug: ohne Bass, Harmonie hellt sich auf, steigt an
    tb = t5 + len(P9_PRE) * 4            # Atemzug
    tr = tb + 1.4                        # Befreiung (D-Dur), zwei Durchgänge
    tc = tr + 2 * 8 * bpc                # Nachklang: dünner werdend
    te = tc + 8 * bpc
    T = te + 12
    m = Mix(T + 10, warm=True)
    m.stem('str', -4, width=1.35, hall=.35, space=.5)
    m.stem('bass', -8, hall=.2, space=.25, lo=900)
    m.stem('choir', -9, width=1.4, hall=.25, space=.6)
    m.stem('solo', -2, pan=.08, hall=.35, space=.45)
    m.stem('drone', -16, width=1.4, hall=.1, space=.45)
    m.stem('low', -16, space=.1, lo=150)
    m.stem('pulse', -10, width=1.3, hall=.25, space=.4, lo=3000)
    m.stem('brass', -7, pan=-.12, hall=.35, space=.5)
    m.stem('air', -12, width=1.4, space=.6)
    m.stem('fx', -13, width=1.4, hall=.2, space=.55)
    m.add('drone', 0, drone('b1 f#2', tb, [(0, 140), (t2, 300), (t4, 500), (t5, 380), (tb, 900)], 9,
                            amp=[(0, 0), (6, .8), (t5, 1), (t5 + 4, .3), (tb - .3, .5), (tb, 0)]))
    m.add('drone', tr, drone('d2 a2', T - tr, [(0, 1400), (tc - tr, 900), (T - tr, 200)], 19,
                             amp=[(0, 1), (tc - tr, 1), (T - tr, 0)]))
    m.add('fx', 0, sample('vsco', VS + 'gongscrape_mf.wav', -9, stretch=2.2, seed=3), .6)
    m.add('air', 1, glass('f#5', 24, 1))

    def voices(chords, t0, wts, enter=None, gain=1.0, dyn=.42, ps=parts, of=offs, b=bpc, rel=2.0):
        txt = stagger(chords, of, b, wts)
        for v, part in enumerate(ps):
            e = (enter or [0] * 5)[v]
            if e is None or part is None or txt[v].startswith('r:') and len(txt[v].split()) == 1:
                continue
            tt = from_beat(txt[v], e) if e else txt[v]
            stem = 'bass' if part == 'cb' else 'str'
            m.lines(stem, line(part, tt, t0, spb, dyn=dyn, vib=0, glide=.12, attack=.9, rel=rel, swell=.25), gain)

    def lows(chords, t0, lvl, b=bpc, choir=None):
        for i, c in enumerate(chords):
            ks = c.split()
            m.add('low', t0 + i * b - .5, sub(ks[0], b + 1, [(0, 0), (.5, lvl), (b + .5, lvl), (b + 1, 0)]))
            if choir:
                m.add('choir', t0 + i * b - 1.5, pad(dict(ch=f'{ks[2]} {ks[3]}'), b + 3, choir, 200 + i + int(t0), fade=1.6))

    def pulse(chords, t0, lvl, b=bpc, horns=False):
        for i, c in enumerate(chords):
            ks = c.split()
            # Achtelpuls: gehaltener Streicherakkord, im Achtel weich an- und abschwellend (keine harten Einsätze)
            y = pad(dict(vla=ks[2], vln2=ks[3]), b + .4, .4, 400 + i + int(t0), fade=.2)
            tt = np.arange(len(y)) / SR
            ph = (tt % .5) / .5
            env = np.where(ph < .14, np.sin(np.pi / 2 * ph / .14), np.exp(-(ph - .14) * 4.5)) ** 1.5
            m.add('pulse', t0 + i * b, y * (env * lvl)[:, None].astype(np.float32))
            yb = drone(ks[1], b + .2, [(0, 500 + 400 * lvl), (b, 500 + 400 * lvl)], 500 + i, voices=2, detune=6)
            m.add('pulse', t0 + i * b, yb * (env[:len(yb)] * .7 * lvl)[:, None].astype(np.float32))
            if horns:
                m.add('brass', t0 + i * b - 1, pad(dict(hn=f'{ks[1]} {ks[2]}' if key_num(ks[1]) > 45 else ks[2]), b + 2.5, .5, 500 + i, fade=1.2))

    # A1–A3: h-Moll, wachsend
    voices(P9_A, t1, [.6 + .03 * i for i in range(10)], enter=[0, 3, 6, 9, 12], dyn=.36)
    lows(P9_A, t1, .45)
    voices(P9_A, t2, [.72 + .025 * i for i in range(10)], dyn=.42)
    lows(P9_A, t2, .6, choir=.32)
    voices(P9_A, t3, [.7] * 10, dyn=.38, gain=.8)
    lows(P9_A, t3, .6)
    m.lines('solo', line('vcs', P9_CELLO, t3, spb, dyn=.5, vib=5, glide=.12, attack=.4))
    m.add('fx', t4 - 9, swell_cymbal(9, 4), .8)
    # B: höher, leiser Puls
    voices(P9_B, t4, [.75 + .03 * i for i in range(8)], dyn=.46)
    lows(P9_B, t4, .7, choir=.36)
    pulse(P9_B, t4, .4)
    m.lines('choir', line('ch', P9_TOP, t4, spb, dyn=.45, vib=0, glide=.1, swell=.25, attack=.6), .8)
    # Rückzug: kein Bass, hell werdend (E-Dur-Farbe), Crescendo – dann abreißen, Atemzug
    voices(P9_PRE, t5, [.4 + .1 * i for i in range(6)], dyn=.38, b=4, of=[0, 0, .75, 1.5, 2.25], rel=.5)
    for i, c in enumerate(P9_PRE):
        ks = c.split()
        g = .5 + .1 * i
        m.add('choir', t5 + i * 4 - 1.5, pad(dict(ch=f'{ks[2]} {ks[3]} {ks[4]}'), 4 + 1.5 if i < 5 else 4 + .9, .26 + .04 * i, 600 + i, fade=1.0 if i < 5 else .5), g * .7)
    m.add('fx', tb - 12, swell_cymbal(12, 8), .9)
    m.duck.append((tb - .1, tr - .05))
    rg = reverse_gong(-2)
    m.add('fx', tr - len(rg) / SR + .05, rg, .45)
    # Befreiung: D-Dur, volles Fundament, Hörner, Chor, Achtelpuls; zweiter Durchgang mit Oberstimme
    m.add('fx', tr, gong('f', -5), .7)
    m.add('pulse', tr, timp_hit('d2', .7), 1.2)
    for k in range(2):
        t0 = tr + k * 8 * bpc
        voices(P9_REL, t0, [1.0] * 8, dyn=.72)
        lows(P9_REL, t0, 1.25, choir=.58)
        pulse(P9_REL, t0, 1.2, horns=True)
    m.lines('choir', line('ch', P9_MEL, tr + 8 * bpc, spb, dyn=.6, vib=0, glide=.1, swell=.25, attack=.5), 1.1)
    m.lines('solo', line('vln1', P9_MEL, tr + 8 * bpc, spb, dyn=.5, vib=0, glide=.1, attack=.4), .6)
    # Nachklang: dünner, ohne Puls, offen in D-Dur
    voices(P9_REL, tc, [.75 - .05 * i for i in range(8)], dyn=.4)
    lows(P9_REL, tc, .55)
    m.add('str', te - 2, pad(dict(cb='d2', vc='a2 d3', vla='f#3 a3', vln2='e4', vln1='a4'), 16, .36, 990, fade=6))
    m.add('choir', te - 2, pad(dict(ch='f#4 a4 e5'), 15, .3, 991, fade=6))
    m.add('air', te - 1, glass('a5', 16, 9))
    return 'zwerg', 'Weißer Zwerg', m


def from_beat(text, e):
    """Notentext erst ab Schlag e erklingen lassen: davor Pause, der laufende Ton beginnt bei e."""
    out, t = [f'r:{e:g}'], 0.0
    for tok in text.split():
        k, d, *w = tok.split(':')
        d = float(d)
        if t + d > e:
            dd = t + d - max(t, e)
            out.append(':'.join([k, f'{dd:g}'] + w))
        t += d
    return ' '.join(out)


P10_LH = ['bb2 f3 d4', 'a2 f3 c4', 'g2 d3 bb3', 'eb3 bb3 g4', 'd3 bb3 f4', 'c3 g3 eb4', 'eb3 bb3 d4', 'f2 c3 a3']
P10_PAD = [dict(vc='bb2 f3', vla='d4'), dict(vc='a2 f3', vla='c4'), dict(vc='g2 d3', vla='bb3'), dict(vc='eb3 bb3', vla='g4'),
           dict(vc='d3 bb3', vla='f4'), dict(vc='c3 g3', vla='eb4'), dict(vc='eb3 bb3', vla='d4'), dict(vc='f2 c3', vla='a3')]
P10_HP = ['bb4 d5 f5', 'a4 c5 f5', 'g4 bb4 d5', 'g4 bb4 eb5', 'f4 bb4 d5', 'g4 c5 eb5', 'g4 bb4 d5', 'a4 c5 f5']
P10_A = 'd5:2 f5:2 | c5:4 | d5:2 bb4:2 | g4:4 | f4:2 bb4:2 | eb5:2 c5:2 | bb4:2 g4:2 | a4:4'
P10_B = 'f5:3 g5:1 | f5:2 c5:2 | bb4:3 a4:1 | g4:4 | bb4:2 d5:2 | eb5:3 d5:1 | d5:2 bb4:2 | c5:4'


def leuchtfeuer():
    """B-Dur, freundlich: Klavier mit Pedal, Klarinette, Flöte, Harfe; leise Streicher und Chor."""
    spb, bar = 60 / 60, 4.0
    cyc = 8 * bar
    t0 = 5
    T = t0 + 4 * cyc + 22
    m = Mix(T + 12)
    rng = np.random.default_rng(10)
    m.stem('harp', -3, pan=-.1, hall=.3, space=.45, echo=(1.5, .3, .14))
    m.stem('lead', -2, hall=.3, space=.45)
    m.stem('str', -7, width=1.3, hall=.3, space=.4)
    m.stem('choir', -11, width=1.5, hall=.2, space=.6)
    m.stem('cl', -2, pan=.15, hall=.35, space=.4)
    m.stem('fl', -3, pan=-.15, hall=.35, space=.4)
    m.stem('hp', -8, pan=-.3, hall=.3, space=.5)
    m.stem('air', -12, width=1.6, space=.6)
    m.stem('low', -19, space=.1, lo=160)
    m.add('air', 0, glass('d5', 20, 3))
    LH = [[0, 0, 4], [1, 1, 3, .8], [2, 2, 2, .8]]
    for L in range(4):
        t = t0 + L * cyc
        for k, c in enumerate(P10_LH):
            harp_arp(m, 'harp', t + k * bar, c, LH, spb, vel=.32, rng=rng)
            if L == 2:
                for i, key in enumerate(P10_HP[k].split()):
                    y = render_note(get('hp'), key_num(key), 2, vel=.35, dyn=.35, release=3)
                    m.add('hp', t + k * bar + 2 * spb + i * .5 * spb, y)
        if True:
            pads(m, 'str', P10_PAD, t, bar, dyn=[.2, .24, .32, .22][L], over=3, seed=120 + L * 9,
                 ch=[v['vla'] for v in P10_PAD] if L == 2 else None, ch_dyn=.28)
            m.add('low', t, sub('bb1', cyc, [(0, .5), (cyc, .5)]))
        if L == 0:
            m.lines('lead', line('fl', P10_A, t, spb, dyn=.4, vib=0))
        if L == 1:
            m.lines('cl', line('cl', P10_B, t, spb, dyn=.42, vib=0))
        if L == 2:
            m.lines('fl', line('ob', P10_A, t, spb, dyn=.4, vib=0))
        if L == 3:
            ens(m, 'lead', P10_B, t, spb, dyn=.36)
            m.add('air', t + 8, glass('f#4', 22, 5), .6)
    te = t0 + 4 * cyc
    harp_roll(m, 'harp', te, 'bb1 f2 d3 a3 c4 d4', .5, .3)
    m.add('str', te - 1.5, pad(dict(vc='bb2 f3', vla='d4'), 20, .22, 98, fade=6))
    m.add('air', te + 3, glass('d5', 18, 11))
    return 'leuchtfeuer', 'Leuchtfeuer', m


PIECES = [lichtminuten, station, orbit, heliopause, welt, europa, erdlicht, sternwarte, zwerg, leuchtfeuer]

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
