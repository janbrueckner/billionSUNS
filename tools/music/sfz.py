"""Minimaler SFZ-Leser und Sampler für das Offline-Rendern der billionSUNS-Musik.

Unterstützt die Teile des SFZ-Formats, die Sonatina Symphonic Orchestra (SSO) nutzt:
#define, #include, <control>/<global>/<master>/<group>/<region>, Tastenbereiche, Velocity-Zonen,
Dynamik-Überblendungen über CC1 (xfin/xfout), Lautstärke/gain_cc1, Tiefpass mit cutoff_cc1 (Cent),
Loops (loop_continuous), Hüllkurve (attack/hold/decay/sustain/release), Round-Robin (seq_position).
"""
import os
import re
import subprocess
from functools import lru_cache

import numpy as np
from scipy.signal import lfilter, resample

SR = 44100
NOTE = {'c': 0, 'd': 2, 'e': 4, 'f': 5, 'g': 7, 'a': 9, 'b': 11}


def key_num(v):
    v = str(v).strip().lower()
    if re.fullmatch(r'-?\d+', v):
        return int(v)
    m = re.fullmatch(r'([a-g])(#|b)?(-?\d)', v)
    if not m:
        raise ValueError('Taste? ' + v)
    return 12 * (int(m.group(3)) + 1) + NOTE[m.group(1)] + (1 if m.group(2) == '#' else -1 if m.group(2) == 'b' else 0)


def _tokens(text):
    """Zerlegt SFZ-Text in Header und Opcodes; Werte dürfen Leerzeichen enthalten (Dateinamen)."""
    text = re.sub(r'//[^\n]*', '', text)
    for m in re.finditer(r'<(\w+)>|(\w+)=(.*?)(?=\s+\w+=|\s*<|\s*$|\n)', text, re.S):
        if m.group(1):
            yield ('header', m.group(1), None)
        else:
            yield ('op', m.group(2), m.group(3).strip())


def _expand(path, defines, depth=0):
    base = os.path.dirname(path)
    out = []
    with open(path, encoding='utf-8', errors='replace') as f:
        for line in f:
            m = re.match(r'\s*#define\s+(\$\w+)\s+(.*?)\s*$', line)
            if m:
                defines[m.group(1)] = m.group(2)
                continue
            for k in sorted(defines, key=len, reverse=True):
                line = line.replace(k, defines[k])
            m = re.match(r'\s*#include\s+"([^"]+)"', line)
            if m:
                inc = os.path.join(base, m.group(1).replace('\\', '/'))
                out.append(_expand(inc, defines, depth + 1) if depth < 8 else '')
                continue
            out.append(line)
    return ''.join(out)


class Instrument:
    def __init__(self, sfz_path, sample_root=None):
        self.path = sfz_path
        self.dir = os.path.dirname(sfz_path)
        text = _expand(sfz_path, {})
        ctrl, glob, master, group, cur = {}, {}, {}, {}, None
        self.regions = []
        level = None
        for kind, k, v in _tokens(text):
            if kind == 'header':
                if level == 'region' and cur is not None:
                    self._add(ctrl, glob, master, group, cur)
                level = k
                if k == 'control':
                    ctrl = {}
                    cur = ctrl
                elif k == 'global':
                    glob, master, group = {}, {}, {}
                    cur = glob
                elif k == 'master':
                    master, group = {}, {}
                    cur = master
                elif k == 'group':
                    group = {}
                    cur = group
                elif k == 'region':
                    cur = {}
                else:
                    cur = {}   # <curve> u. a. ignorieren
            elif cur is not None:
                cur[k] = v
        if level == 'region' and cur is not None:
            self._add(ctrl, glob, master, group, cur)
        self.default_path = ctrl.get('default_path', '') if ctrl else ''

    def _add(self, ctrl, glob, master, group, reg):
        r = {**glob, **master, **group, **reg}
        if 'sample' not in r or r.get('trigger', 'attack') != 'attack':
            return
        dp = ctrl.get('default_path', '').replace('\\', '/')
        r['_file'] = os.path.normpath(os.path.join(self.dir, dp, r['sample'].replace('\\', '/')))
        if 'key' in r:
            r.setdefault('lokey', r['key']); r.setdefault('hikey', r['key']); r.setdefault('pitch_keycenter', r['key'])
        r['_lo'] = key_num(r.get('lokey', 0)); r['_hi'] = key_num(r.get('hikey', 127))
        r['_kc'] = key_num(r.get('pitch_keycenter', 60))
        self.regions.append(r)

    def autotune(self, cache=None):
        """Misst die Tonhöhe jeder Probe an ihrer Grundtaste und gleicht Abweichungen über 6 Cent aus
        (bessere Intonation, wenn mehrere Stimmen zusammenklingen)."""
        for r in self.regions:
            key = r['_file'] + '|' + str(r.get('tune', 0))
            if cache is not None and key in cache:
                r['_fix'] = cache[key]
                continue
            x = load(r['_file'])
            off = int(float(r.get('offset', 0)))
            a, b = off + int(.4 * SR), int(min(len(x), off + 1.8 * SR))
            fix = 0.0
            exp = 440 * 2 ** ((r['_kc'] - 69) / 12) * 2 ** (float(r.get('tune', 0)) / 1200)
            if b - a > SR // 2 and exp > 30:
                seg = x[a:b].mean(axis=1)
                seg = seg - seg.mean()
                n = len(seg)
                ac = np.fft.irfft(np.abs(np.fft.rfft(seg, 2 * n)) ** 2)[:n]
                T = SR / exp
                lo, hi = int(T / 1.08), int(T * 1.08) + 2
                if hi < n - 1:
                    i = lo + int(np.argmax(ac[lo:hi]))
                    y0, y1, y2 = ac[i - 1], ac[i], ac[i + 1]
                    d = 0.5 * (y0 - y2) / (y0 - 2 * y1 + y2 + 1e-30)
                    dev = 1200 * np.log2((SR / (i + d)) / exp)
                    fix = -dev if 8 < abs(dev) < 35 else 0.0
            r['_fix'] = round(float(fix), 1)
            if cache is not None:
                cache[key] = r['_fix']

    def files(self):
        return sorted({r['_file'] for r in self.regions})

    def pick(self, key, vel127, cc1, rr=0):
        """Passende Regionen mit Überblendgewicht."""
        out = []
        for r in self.regions:
            if not (r['_lo'] <= key <= r['_hi']):
                continue
            if not (float(r.get('lovel', 0)) <= vel127 <= float(r.get('hivel', 127))):
                continue
            if 'seq_length' in r and int(r.get('seq_position', 1)) != rr % int(r['seq_length']) + 1:
                continue
            w = 1.0
            for src, val in (('cc1', cc1), ('vel', vel127)):
                lo, hi = r.get('xfin_lo' + src), r.get('xfin_hi' + src)
                if lo is not None and hi is not None:
                    lo, hi = float(lo), float(hi)
                    w *= 1.0 if val >= hi else 0.0 if val <= lo else (val - lo) / max(1e-9, hi - lo)
                lo, hi = r.get('xfout_lo' + src), r.get('xfout_hi' + src)
                if lo is not None and hi is not None:
                    lo, hi = float(lo), float(hi)
                    w *= 0.0 if val >= hi else 1.0 if val <= lo else (hi - val) / max(1e-9, hi - lo)
            if r.get('xf_cccurve', 'power') == 'power':
                w = np.sqrt(w)
            if w > 1e-3:
                out.append((r, w))
        return out


@lru_cache(maxsize=None)
def load(path):
    """Datei → float32-Array (n, 2) mit 44,1 kHz (über ffmpeg)."""
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2)


@lru_cache(maxsize=500)
def pitched(path, cents):
    """Tonhöhenverschiebung durch Neuabtastung (wie beim Sampler: Tempo ändert sich mit)."""
    x = load(path)
    if abs(cents) < 0.5:
        return x
    ratio = 2 ** (cents / 1200)
    pad = 2048
    xp = np.pad(x, ((pad, pad), (0, 0)))
    n = int(round(len(xp) / ratio))
    y = resample(xp, n, axis=0).astype(np.float32)
    p2 = int(round(pad / ratio))
    return y[p2:len(y) - p2]


def onepole_lp(x, fc):
    fc = min(fc, SR * 0.45)
    a = np.exp(-2 * np.pi * fc / SR)
    return lfilter([1 - a], [1, -a], x, axis=0)


def biquad_lp(x, fc, q=0.707):
    fc = min(fc, SR * 0.45)
    w = 2 * np.pi * fc / SR
    al = np.sin(w) / (2 * q)
    cs = np.cos(w)
    b = np.array([(1 - cs) / 2, 1 - cs, (1 - cs) / 2]) / (1 + al)
    a = np.array([1, -2 * cs / (1 + al), (1 - al) / (1 + al)])
    return lfilter(b, a, x, axis=0)


def _autoloop(x, n_need):
    """Verlängert einen Halteton ohne Loop-Punkte: Haltephase wird mit langen, leistungserhaltenden
    Überblendungen wiederholt (bei Ensembleklängen unhörbar); der natürliche Ausklang am Ende wird ausgelassen."""
    L = len(x)
    a = int(min(1.0 * SR, 0.3 * L))
    b = int(L - min(0.7 * SR, 0.2 * L))
    if b - a < int(0.8 * SR):
        return x
    xf = int(min(0.45 * SR, (b - a) / 3))
    t = np.linspace(0, np.pi / 2, xf, dtype=np.float32)[:, None]
    fin, fout = np.sin(t), np.cos(t)
    out = [x[:b]]
    have = b
    k = 0
    while have < n_need:
        # abwechselnd zwei Ausschnitte, damit keine starre Periode entsteht
        s0 = a if k % 2 == 0 else a + (b - a - xf) // 3
        seg = x[s0:b].copy()
        prev = out[-1]
        seg[:xf] = seg[:xf] * fin + prev[-xf:] * fout
        out[-1] = prev[:-xf]
        out.append(seg)
        have += len(seg) - xf
        k += 1
    return np.concatenate(out)


def render_note(inst, key, dur, vel=0.7, dyn=0.6, attack=None, release=None, rr=0, offset_extra=0, autoloop=True):
    """Eine Note → Stereo-Array. dur in Sekunden (gehaltene Dauer), danach Ausklang (release).
    vel 0..1 (Anschlag), dyn 0..1 (Dynamik/CC1)."""
    v127, cc1 = vel * 127, dyn * 127
    picks = inst.pick(key, v127, cc1, rr)
    if not picks:
        return None
    outs = []
    for r, w in picks:
        cents = (key - r['_kc']) * float(r.get('pitch_keytrack', 100)) + float(r.get('tune', 0)) + r.get('_fix', 0) \
            + 100 * float(r.get('transpose', 0)) + float(r.get('pitch_veltrack', 0)) * vel
        s = pitched(r['_file'], round(cents))
        ratio = 2 ** (cents / 1200)
        off = int(float(r.get('offset', 0)) / ratio) + offset_extra
        rel = float(r.get('ampeg_release', 0.3)) if release is None else release
        n_hold = int(dur * SR)
        n_tot = n_hold + int(rel * SR * 1.2)
        loop = r.get('loop_mode') in ('loop_continuous', 'loop_sustain') and 'loop_start' in r and 'loop_end' in r
        if loop:
            ls, le = int(int(r['loop_start']) / ratio), int(int(r['loop_end']) / ratio)
            body = s[off:]
            if len(body) < n_tot and le - ls > 2000:
                seg = s[ls:le]
                xf = min(441, (le - ls) // 4)
                parts, have = [s[off:le]], le - off
                ramp = np.linspace(0, 1, xf, dtype=np.float32)[:, None]
                while have < n_tot:
                    nxt = seg.copy()
                    prev = parts[-1]
                    nxt[:xf] = nxt[:xf] * ramp + prev[-xf:] * (1 - ramp)
                    parts[-1] = prev[:-xf]
                    parts.append(nxt)
                    have += len(seg) - xf
                body = np.concatenate(parts)
        else:
            body = s[off:]
            if len(body) < n_tot and r.get('loop_mode') != 'one_shot' and autoloop:
                body = _autoloop(body, n_tot)
        y = np.zeros((n_tot, 2), dtype=np.float32)
        m = min(n_tot, len(body))
        y[:m] = body[:m]
        # Hüllkurve
        a = (float(r.get('ampeg_attack', 0.0)) + float(r.get('ampeg_vel2attack', 0)) * vel) if attack is None else attack
        hold = float(r.get('ampeg_hold', 0))
        dec = float(r.get('ampeg_decay', 0))
        sus = float(r.get('ampeg_sustain', 100)) / 100
        t = np.arange(n_tot) / SR
        env = np.ones(n_tot, dtype=np.float32)
        if a > 0.001:
            env = np.minimum(env, t / a)
        if dec > 0 and sus < 1:
            td = np.clip(t - a - hold, 0, None)
            env *= np.where(td > 0, sus + (1 - sus) * np.exp(-td / (dec / 4)), 1).astype(np.float32)
        tr = np.clip(t - dur, 0, None)
        env *= np.where(t > dur, np.exp(-tr / max(0.02, rel / 4.6)), 1).astype(np.float32)
        y *= env[:, None]
        # Filter (Dynamik hellt auf)
        if 'cutoff' in r:
            fc = float(r['cutoff']) * 2 ** ((float(r.get('cutoff_cc1', 0)) * cc1 / 127
                                              + float(r.get('fil_keytrack', 0)) * (key - key_num(r.get('fil_keycenter', 60)))
                                              + float(r.get('fil_veltrack', 0)) * vel) / 1200)
            if fc < SR * 0.4:
                y = (biquad_lp(y, fc) if r.get('fil_type', 'lpf_2p') == 'lpf_2p' else onepole_lp(y, fc)).astype(np.float32)
        # Pegel
        db = float(r.get('volume', 0)) + float(r.get('group_volume', 0)) + float(r.get('gain_cc1', 0)) * cc1 / 127
        vt = float(r.get('amp_veltrack', 100)) / 100
        g = 10 ** (db / 20) * ((1 - vt) + vt * vel ** 2) * w
        outs.append(y * g)
    n = max(len(o) for o in outs)
    out = np.zeros((n, 2), dtype=np.float32)
    for o in outs:
        out[:len(o)] += o
    return out
