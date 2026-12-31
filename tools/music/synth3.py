"""billionSUNS – Synthesizer der Fassung 3 von „Erde“ (Arpeggio, Fläche, Bass) ab dem Absturz als WAV.

  python3 synth3.py <score.json der Fassung 3> <aus.wav>
"""
import json
import os
import sys
from functools import lru_cache
from multiprocessing import Pool

import numpy as np
import soundfile as sf

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cine import S, eq, loud  # noqa: E402
import produce  # noqa: E402
import suite  # noqa: E402
from produce import SYN_H, synth  # noqa: E402
from sfz import SR  # noqa: E402



def eine(a):
    """Eine Schicht (pad, arp, bass) rechnen; gleiche Zupftöne kommen aus dem Speicher."""
    sc, art, n = a
    produce.pluck = lru_cache(None)(suite.pluck)
    return art, synth(dict(sc, synth=[e for e in sc['synth'] if e['type'] == art]), n)[art]


if __name__ == '__main__':
    sc = json.load(open(sys.argv[1]))
    b0, b1 = 128, 257.82
    n = S((b1 - b0 + 6) * 60 / sc['bpm'])
    sc['synth'] = [dict(e, beat=e['beat'] - b0) for e in sc['synth'] if b0 <= e['beat'] < b1 - .01]
    out = np.zeros((n, 2), np.float32)
    with Pool(3) as p:
        for k, y in p.imap_unordered(eine, [(sc, a, n) for a in ('pad', 'arp', 'bass')]):
            y = eq(y, 'shelf_hi', 2500, -6, .7) if k == 'pad' else y
            y = y * np.float32(10 ** ((SYN_H[k][0] - 20 - loud(y)) / 20))
            print(f'{k}: Absturz {loud(y[:S(32 * 60 / 84)]):.1f}, Befreiung {loud(y[S(66 * 60 / 84):S(98 * 60 / 84)]):.1f}')
            out += y
    sf.write(sys.argv[2], out, SR, subtype='FLOAT')
