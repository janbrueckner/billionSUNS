"""billionSUNS – Produktion (ab v1.27): Orchesterspuren (WAV vom Mac, BBC Symphony Orchestra Discover) + Synth-Schichten
aus score.json → Mischung → Master (−18 LUFS, MP3).

  python3 produce.py <partitur/stück> <spuren/stück> <ausgabe> [--preview <sso>]

<partitur/stück> enthält score.json und die MIDI-Spuren (aus compose.py). <spuren/stück> enthält <spur>.wav,
48 kHz Stereo, wie aurender sie schreibt. Mit --preview werden fehlende Spuren hilfsweise mit Sonatina gespielt –
nur zum Prüfen der Kette (Zeiten, Pegel), nicht zum Veröffentlichen.
"""
import json
import os
import sys

import numpy as np
import soundfile as sf
from scipy.signal import oaconvolve, resample_poly

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cine  # noqa: E402
from cine import S, curve, eq, hp, loud, lp, make_ir, master, pan_g  # noqa: E402
from sfz import SR, render_note  # noqa: E402
from suite import hzk, osc, pluck, riser, thump  # noqa: E402

# Pegel der Orchesterspuren (dB, roh – das Gleichgewicht kommt aus Dynamik und Plugin)
GAIN = dict(vln1_l=0, vln2_l=-1, vla_l=-1, vc_l=0, cb_l=-1, vc_s=-3, cb_s=-4, vln2_s=-5, fl_l=-3, ob_l=-4, cl_l=-3,
            bsn_l=-5, hn_l=-4, tbn_l=-6, tpt_l=-8, tba_l=-7, harp=-4, timp=-5)
# Synth-Schichten: Lautheit relativ zum Orchester (LU), Hall-Anteil
SYN = dict(pad=(-11, .35), arp=(-15, .25), bass=(-10, .05), thump=(-17, .05), riser=(-19, .3))
# hybrid (wie die Vorbilder): elektronisches Fundament gleichberechtigt
SYN_H = dict(pad=(-8, .4), arp=(-11, .3), bass=(-5, .04), thump=(-12, .05), riser=(-16, .35), elec=(-4.5, .25))

PREVIEW = dict(vln1_l='vln1', vln2_l='vln2', vla_l='vla', vc_l='vc', cb_l='cb', fl_l='fl', ob_l='ob', cl_l='cl', hn_l='hn',
               harp='hp', timp='timp', tbn_l='tbn', vc_s='vcst', cb_s='cbst',
               vln2_s=('Strings - Performance/2nd Violins Staccato.sfz', -.25, .3),
               bsn_l=('Woodwinds - Performance/Bassoon Solo Sustain (looped).sfz', .2, .42),
               tpt_l=('Brass - Performance/Trumpets Sustain.sfz', -.1, .5),
               tba_l=('Brass - Performance/Tuba Sustain.sfz', .3, .45))


def read_wav(p, n):
    x, sr = sf.read(p, dtype='float32', always_2d=True)
    if sr != SR:
        x = resample_poly(x, SR, sr, axis=0).astype(np.float32)
    if x.shape[1] == 1:
        x = np.repeat(x, 2, 1)
    out = np.zeros((n, 2), np.float32)
    m = min(n, len(x))
    out[:m] = x[:m, :2]
    return out


def midi_notes(path):
    import mido
    f = mido.MidiFile(path)
    tempo = 500000
    for m in f.tracks[0]:
        if m.type == 'set_tempo':
            tempo = m.tempo
    spb = tempo / 1e6
    notes, cc, on = [], [], {}
    for tr in f.tracks[1:]:
        t = 0
        for m in tr:
            t += m.time
            b = t / f.ticks_per_beat
            if m.type == 'note_on' and m.velocity > 0:
                on[m.note] = (b, m.velocity / 127)
            elif m.type in ('note_off', 'note_on') and m.note in on:
                b0, v = on.pop(m.note)
                notes.append((b0 * spb, m.note, (b - b0) * spb, v))
            elif m.type == 'control_change' and m.control == 1:
                cc.append((b * spb, m.value / 127))
    return notes, cc


def preview_track(name, path, n):
    """Hilfsweise mit Sonatina spielen (nur Kontrolle)."""
    import cine as c
    from render import PARTS
    part = PREVIEW.get(name)
    if part is None:
        return None
    if isinstance(part, tuple):
        PARTS['_' + name] = part
        part = '_' + name
    import suite  # noqa: F401  (ergänzt PARTS um Staccato und Posaunen)
    inst = c.get(part)
    notes, cc = midi_notes(path)
    cc.sort()
    out = np.zeros((n, 2), np.float32)
    short = name.endswith('_s') or name in ('harp', 'timp')
    for i, (t, k, d, v) in enumerate(notes):
        dyn = next((val for tt, val in reversed(cc) if tt <= t + .01), .5) if cc else v
        y = render_note(inst, k, d if not short else min(d, .5), vel=v, dyn=dyn, attack=None if short else .25,
                        release=.4 if short else 1.0, rr=i)
        if y is None:
            continue
        if y.ndim == 1:
            y = np.stack([y, y], 1)
        i0 = S(t)
        j = min(n, i0 + len(y))
        out[i0:j] += y[:j - i0]
    return out * pan_g(PARTS[part][1])


def synth(sc, n):
    spb = 60 / sc['bpm']
    bus = {k: np.zeros((n, 2), np.float32) for k in SYN}

    def put(k, t, y):
        i0 = S(t)
        j = min(n, i0 + len(y))
        if j > i0:
            bus[k][i0:j] += y[:j - i0]

    rng = np.random.default_rng(3)
    for e in sc['synth']:
        t = e['beat'] * spb
        if e['type'] == 'pad':
            d = e['dur'] * spb
            m = S(d + 2.5)
            fc = curve(m, [(0, e['fc'][0]), (d, e['fc'][1]), (d + 2.5, e['fc'][1] * .6)])
            amp = curve(m, [(0, 0), (1.2, 1), (d, 1), (d + 2.5, 0)])
            y = np.zeros((m, 2), np.float32)
            for i, k in enumerate(e['keys']):
                for j, cent in enumerate((-5, 5)):
                    f = np.full(m, hzk(k) * 2 ** (cent / 1200))
                    s = osc(f, fc, .7, 'saw', rng.uniform(0, 6.3)).astype(np.float32)
                    y += s[:, None] * pan_g((j - .5) * 1.2)
            put('pad', t, y * (amp * e['lvl'] / len(e['keys']))[:, None])
        elif e['type'] == 'arp':
            put('arp', t, pluck(e['key'], vel=e['vel'], dur=1.4, fc0=e['fc'] * .5, env=e['fc'], q=1.1, decay=.18))
        elif e['type'] == 'bass':
            d = e['dur'] * spb
            m = S(d + .15)
            tt = np.arange(m) / SR
            f = np.full(m, hzk(e['key']))
            fc = e['fc'] + 300 * np.exp(-tt / .3)
            a = np.minimum(1, tt / .015) * np.clip((d + .1 - tt) / .1, 0, 1)
            y = (osc(f, fc, .9, 'saw') * .6 + .5 * np.sin(2 * np.pi * np.cumsum(f) / SR)) * a * e['lvl']
            put('bass', t, y[:, None].astype(np.float32) * np.ones((1, 2), np.float32))
        elif e['type'] == 'thump':
            put('thump', t, thump(e['vel']))
        elif e['type'] == 'riser':
            put('riser', t, riser(e['dur'] * spb, 300, 3500) * .35)
    return bus


def main():
    a = sys.argv[1:]
    prev = None
    elec = None
    if '--elec' in a:   # Synth-Schichten vom Mac (Splice INSTRUMENT: Fläche, Bass, Arpeggio) statt der eigenen
        i = a.index('--elec')
        elec = a[i + 1]
        del a[i:i + 2]
    if '--preview' in a:
        i = a.index('--preview')
        prev = a[i + 1]
        del a[i:i + 2]
        cine.ROOT["sso"] = prev
    sdir, wdir, out = a
    sc = json.load(open(os.path.join(sdir, 'score.json')))
    spb = 60 / sc['bpm']
    n = S(sc['length_s'] + 10)
    orch = np.zeros((n, 2), np.float32)
    used = []
    whole = os.path.isfile(wdir)
    if whole:   # schon gemischte Orchesterfassung vom Mac (aurender mix)
        import subprocess
        raw = subprocess.run(['ffmpeg', '-v', 'quiet', '-i', wdir, '-ar', str(SR), '-ac', '2', '-f', 'f32le', '-'],
                             capture_output=True, check=True).stdout
        x = np.frombuffer(raw, np.float32).reshape(-1, 2)
        orch[:min(n, len(x))] = x[:n]
        used.append(os.path.basename(wdir))
    for name in ([] if whole else sorted(sc['tracks'])):
        w = os.path.join(wdir, name + '.wav')
        if os.path.exists(w):
            x = read_wav(w, n)
        elif prev:
            x = preview_track(name, os.path.join(sdir, name + '.mid'), n)
            if x is None:
                continue
            x *= np.float32(10 ** ((-26 - loud(x)) / 20)) if np.abs(x).max() > 0 else 1
        else:
            print('   fehlt:', name)
            continue
        orch += x * np.float32(10 ** (GAIN.get(name, -4) / 20))
        used.append(name)
    hyb = sc.get('style') == 'hybrid'
    syn_lv = SYN_H if hyb else SYN
    if hyb:
        # Orchester nach hinten und dunkler (wie in den Vorbildern): Präsenz weg, Mittenbrei weg, mehr Raum
        orch = eq(orch, 'shelf_hi', 2800, -5.0, .7)
        orch = eq(orch, 'peak', 380, -2.5, .9)
    lo = loud(orch)
    bus = synth(sc, n)
    if elec:
        import subprocess
        raw = subprocess.run(['ffmpeg', '-v', 'quiet', '-i', elec, '-ar', str(SR), '-ac', '2', '-f', 'f32le', '-'],
                             capture_output=True, check=True).stdout
        x = np.frombuffer(raw, np.float32).reshape(-1, 2)
        e = np.zeros((n, 2), np.float32)
        e[:min(n, len(x))] = x[:n]
        bus = {'elec': e, 'thump': bus['thump'], 'riser': bus['riser']}
    mix = orch.copy()
    hall = orch * (.28 if hyb else .12)
    space = orch * (.14 if hyb else 0)
    for k, y in bus.items():
        if np.abs(y).max() == 0:
            continue
        if k in ('pad', 'elec'):
            y = eq(y, 'shelf_hi', 2500, -6 if k == 'pad' else -3, .7)
        y = y * np.float32(10 ** ((lo + syn_lv[k][0] - loud(y)) / 20))
        mix += y
        hall += y * syn_lv[k][1]
        space += y * syn_lv[k][1] * .5
    ir = make_ir(2.8, .03, .9, 3)
    w = np.stack([oaconvolve(hp(hall, 150)[:, c], ir[:, c])[:n] for c in (0, 1)], 1).astype(np.float32)
    if np.abs(space).max() > 0:
        ir2 = make_ir(7.0, .05, 1.1, 5)
        w += .7 * np.stack([oaconvolve(hp(space, 200)[:, c], ir2[:, c])[:n] for c in (0, 1)], 1).astype(np.float32)
    if sc['duck']:
        pts = [(0, 1)]
        for b0, b1 in sc['duck']:
            a0, a1 = b0 * spb, b1 * spb
            pts += [(a0 - .6, 1), (a0, .15), (a1, .15), (a1 + .02, 1)]
        w *= curve(n, pts)[:, None]
        # Atemzug: Synth-Schichten ebenfalls ganz kurz absetzen
    mix += w * .8
    mix = hp(mix, 26)
    print(f"  Spuren: {', '.join(used)}")
    master(mix, sc['id'], sc['title'], out)


if __name__ == '__main__':
    main()
