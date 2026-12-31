"""billionSUNS – lange Töne suchen, die einen Halbton über einem Akkordton liegen: python3 reibung.py <stück> … """
import importlib
import sys

from score import chord

N = 'C C# D Eb E F F# G Ab A Bb B'.split()
for p in sys.argv[1:]:
    m = importlib.import_module(p)
    s = m.build()
    print('##', p)
    for name, t in s.tracks.items():
        streich = name[:-2] in s.stimmen and name[-2] == '_'
        toene = [(b, d, k) for (b, d, _), (_, k, *_) in zip(s.stimmen[name[:-2]][name[-1]], sorted(t.notes))] if streich else [(b + .15, d, k) for b, k, d, _ in t.notes if d >= 2]
        for b, d, k in toene:
            x = b
            while x < b + d - .01:
                sym = m.akkord(x + .01)
                e = min(b + d, next((a for a, _, _ in m.AKK if a > x + .01), 1e9))
                pcs = chord(sym)[1]
                if e - x >= 2 and k % 12 not in pcs and any((k - c) % 12 == 1 for c in pcs):
                    print(f'  {name} {N[k % 12]}{k // 12 - 1} Schlag {x:.0f}–{e:.0f} über {sym}')
                x = e
