"""billionSUNS – Cellostimme für „Erde“ ab 3:04 (ersetzt das alte Cello aus Long CS).

  python3 cello.py midi <ordner>                              schreibt <ordner>/phrasen.mid
  python3 cello.py phrasen <ordner> <aus.wav>                 „Cello Moods“: echte Phrasen, eine je langem Ton
  python3 cello.py melodie <render-ordner> <ordner> <aus.wav>  „Frozen Strings – Cello“: bisherige Melodie

Einspielen (Zustände in zust_neu): phrasen.mid mit vc_awe und vc_wist → <ordner>/p_awe.wav, p_wist.wav;
midi/erde6/cello_a|b|c.mid mit vc_frozen → <ordner>/e_frozen_a|b|c.wav. Danach misch6.py … <aus.wav>.
Nur Phrasen verwenden, die auf einem Ton bleiben: Viele wandern nach ein paar Sekunden in fremde Töne (gemessen).
"""
import json
import os
import sys

import mido
import numpy as np
import soundfile as sf

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from amb import farbe, streicher  # noqa: E402
from cine import S, curve, eq, hp, loud, pan_g  # noqa: E402
from erde6 import CODA, ENDE, R1, R2, SCHLUSS  # noqa: E402
from misch5 import db  # noqa: E402
from produce import read_wav  # noqa: E402
from sfz import SR  # noqa: E402

SPB = 60 / 84
KEYS = [45, 52, 54, 57, 59, 61, 62, 64]
N = S((ENDE) * SPB + 14)
# Schlag, Klang, Taste, Sekunden bis zum Ende der Ausblendung, Lautheit (LUFS)
PHRASEN = [(R1 - .5, 'awe', 52, 9.4, -29.5),              # e    über A · E/Gis · Fism7 · D
           (R1 + 15, 'wist', 57, 9.2, -28.5),             # a    über A/Cis · Hm7 · D
           (R2 - .5, 'wist', 54, 8.6, -29.5),             # fis  über Dmaj7 · A/Cis
           (R2 + 8.5, 'awe', 61, 9.6, -28.5),             # cis' über A/Cis · Hm9, hier führt das Cello
           (R2 + 19.5, 'wist', 62, 8.4, -29.5),           # d'   über Hm9 · Esus4
           (CODA + .5, 'awe', 57, 9.0, -30.5),            # a    über Aadd9 · Dmaj7(#11)
           (CODA + 13.5, 'wist', 61, 8.6, -31),         # cis' über Dmaj7 · Aadd9
           (SCHLUSS - 1, 'wist', 45, 11.4, -33)]          # A    letzter Ton


def midi(ordner):
    f = mido.MidiFile(ticks_per_beat=480)
    f.tracks.append(mido.MidiTrack([mido.MetaMessage('set_tempo', tempo=500000)]))
    t, now = mido.MidiTrack(), 0
    for i, k in enumerate(KEYS):
        for a, m in ((1 + i * 14, 'note_on'), (13 + i * 14, 'note_off')):
            t.append(mido.Message(m, note=k, velocity=80 if m == 'note_on' else 0, time=round(a * 960) - now))
            now = round(a * 960)
    f.tracks.append(t)
    f.save(os.path.join(ordner, 'phrasen.mid'))


def phrasen(ordner, aus):
    quelle = {z: read_wav(os.path.join(ordner, f'p_{z}.wav'), S(1 + len(KEYS) * 14)) for z in {p[1] for p in PHRASEN}}
    y = np.zeros((N, 2), np.float32)
    for b, z, k, d, lu in PHRASEN:
        a = S(1 + KEYS.index(k) * 14)
        x = quelle[z][a:a + S(d)].copy()
        # sehr laute Anschwellungen etwas zähmen, der Atem bleibt
        h = np.sqrt(np.convolve((x ** 2).mean(1), np.ones(S(.4)) / S(.4), 'same')) + 1e-6
        x *= ((h / np.sqrt((x ** 2).mean())) ** -.3).clip(.5, 1.6)[:, None].astype(np.float32)
        x *= curve(len(x), [(0, 0), (.25, 1), (d - 2.2, 1), (d, 0)])[:, None]
        x = eq(eq(hp(x, 70), 'shelf_hi', 4500, -3), 'peak', 300, -1.5, .9)
        x *= db(lu - loud(x))
        i = S(b * SPB)
        x = x[:N - i]
        y[i:i + len(x)] += x
    return sf.write(aus, y * pan_g(.12), SR, subtype='FLOAT')


def melodie(rd, ordner, aus):
    meta = json.load(open(os.path.join(rd, 'midi/erde6/stimmen.json')))['stimmen']['cello']
    x = hp(streicher(lambda s: read_wav(os.path.join(ordner, f'e_frozen_{s}.wav'), N), meta, N, SPB, breite=.03), 70)
    dyn = curve(N, [(t * SPB, v) for t, v in [(R1 - 1, .3), (R1 + 18, .7), (R2, .8), (R2 + 16, .85), (CODA, .65), (CODA + 14, .5), (CODA + 18, 0)]])
    x = farbe(eq(x, 'shelf_hi', 4500, -2), dyn, 2600, 7000)
    x = x * db(-27 - loud(x)) * np.where(dyn > .002, 10 ** ((dyn - 1) * 12 / 20) * np.minimum(1, dyn / .08), 0)[:, None].astype(np.float32)
    sf.write(aus, x * pan_g(.12), SR, subtype='FLOAT')


if __name__ == '__main__':
    dict(midi=midi, phrasen=phrasen, melodie=melodie)[sys.argv[1]](*sys.argv[2:])
