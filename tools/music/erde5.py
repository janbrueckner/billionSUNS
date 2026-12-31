"""billionSUNS – „Erde“ Fassung 5: neuer vorderer Teil (40 Takte). Ab dem Absturz gelten die Spuren der Fassung 4.

  python3 erde5.py <midi-ordner>      schreibt <midi-ordner>/erde5_vorn

Ablauf: Elektronik allein (8 Takte) → Puls und Filzklavier mit dem Erde-Motiv (8) → Thema im Klavier, tiefe Streicher
und Harfe kommen dazu (8) → Violinen übernehmen (8) → Seitensatz (8) → Absturz (Fassung 4).
Ungerade Sequenzen gegen den 4/4-Takt: Metallophon in 7 Sechzehnteln, Marimba in 5, Fingertippen in 3.
"""
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pieces import ERDE, SPECS  # noqa: E402
from score import Score, bass_line, check, declash, key_pcs, mel, stagger, voice_progression  # noqa: E402

BPM = 84
VORN = 160                       # Schläge bis zum Absturz
RUECK = 190                      # Spiegelpunkt (Schläge) für rückwärts abgespielte Töne
STIMM = {'bowl': 2 ** (-76 / 1200), 'bowl2': 2 ** (-1276 / 1200)}   # Schale: As −24 ct → G, durch Langsamerspielen

TEILE = [
    ('G major', ['Gadd9', 'Cmaj7#11', 'Em9', 'Cmaj7#11'], [8] * 4),
    ('G major', ['Em9', 'Em9', 'Cmaj7', 'Cmaj7', 'G/B', 'Am7', 'Cmaj7', 'Dsus4'], [4] * 8),
    ('G major', ['G', 'D/F#', 'Em7', 'C', 'G/B', 'Am7', 'C', 'D'], [4] * 8),
    ('G major', ['G', 'D/F#', 'Em7', 'C', 'G/B', 'Am7', 'C', 'D'], [4] * 8),
    ('E minor', ['Em', 'C', 'G', 'D', 'Em', 'C', 'Am7', 'D'], [4] * 8),
]
MOTIV = 'r:4 | g4:1 d5:3 | r:4 | e5:1 b4:3 | r:2 d5:2 | c5:3 e5:1 | b4:4 | a4:4'


def build():
    sc = Score('erde5_vorn', 'Erde', BPM)
    sc.style = 'hybrid'
    rnd = random.Random(5)
    seitensatz = next(s for s in SPECS if s['id'] == 'erde')['theme']['B']
    akk = []                     # (Beginn, Dauer, Lage) je Akkord
    prev = pb = None
    leads = []

    def syn(name, b, k, d, v):
        sc.tr(name, 'syn').add(b, k, d, max(.05, min(1, v)))

    for si, (key, syms, durs) in enumerate(TEILE):
        t = si * 32
        sc.markers.append((t, f'teil{si + 1}:{key[0]}'))
        voc = voice_progression(syms, 4, start=prev)
        prev = voc[-1]
        bl = bass_line(syms, durs, key_pcs(key), start=pb, passing=si > 1)
        pb = bl[-1][1]
        b = t
        for v, d in zip(voc, durs):
            akk.append((b, d, v))
            for k in ([v[0] - 12] if si else []) + v:       # Fläche
                syn('pad', b, k, d, [.4, .45, .5, .55, .6][si])
            b += d
        # Aggro Synths, stark gefiltert: ein dunkler, atmender Grund
        if si == 0:
            syn('aggro', 0, 43, 31.5, .5)
            syn('aggro', 8, 50, 23.5, .4)
        else:
            for x, k, d in bl:
                if d >= 2:
                    syn('aggro', t + x, k + 12 if k + 12 < 52 else k, d - .1, .45 + .06 * si)
        # Bass: erst 3-3-2-Figur, im Seitensatz durchgehende Achtel
        if si >= 1:
            fig = [0, 1.5, 3] if si < 3 else [0, .5, 1.5, 2, 3, 3.5] if si == 3 else [i * .5 for i in range(8)]
            for x, k, d in bl:
                for f in fig:
                    if f < d and not (si == 1 and x < 8):
                        syn('bass', t + x + f, k, .42, (.42 + .08 * si) * (1 if f in (0, 2) else .75))
        # ---------------- Orchester, nach und nach ----------------
        if si >= 1:
            for x, k, d in bl:
                if si > 1 or x >= 16:
                    sc.tr('cb_l').add(t + x, k, d, .4)
            sc.dyn('cb_l', t + (16 if si == 1 else 0), t + 32, [0, .08, .22, .3, .4][si], [0, .2, .3, .4, .5][si])
        if si >= 2:
            for x, k, d in bl:
                sc.tr('vc_l').add(t + x, k + 12 if k + 12 <= 55 else k, d, .45)
            sc.dyn('vc_l', t, t + 32, [.12, .28, .38][si - 2], [.26, .38, .5][si - 2], swell=.05, period=8)
            for i, (v, d) in enumerate(zip(voc, durs)):
                ks = v + [v[2] + 12]
                for s, j in enumerate([0, 2, 3, 4] if si == 2 else [0, 1, 2, 3, 4, 3]):
                    sc.tr('harp', 'harp').add(t + 4 * i + s * (1 if si == 2 else 2 / 3), ks[j], 2, .35 + .07 * (si - 2))
        if si >= 3:
            lines = stagger(voc, durs, [0, .5, 1, 1.5])
            for x, k, d in lines[3]:
                sc.tr('vln2_l').add(t + x, k + 12 if k + 12 <= 88 else k, d, .45)
            sc.dyn('vln2_l', t, t + 32, .12 if si == 3 else .24, .24 if si == 3 else .36, swell=.05, period=8)
            for x, k, d in lines[0]:
                syn('chm', t + x, k, d, .35 + .1 * (si - 3))
        if si == 4:
            for i, (v, d) in enumerate(zip(voc, durs)):
                bk = next(k for x, k, dd in bl if x == 4 * i)
                for s in range(8):
                    sc.tr('vc_s', 'short').add(t + 4 * i + s * .5, bk + 12 if bk < 43 else bk, .5,
                                               (.3 + .2 * i / 8) * [1, .5, .7, .5, .9, .5, .7, .55][s])

    def thema(name, text, b0, tr, vel, ab=0, lead=True):
        notes, _ = mel(text, 0)
        for x, k, d, w in notes:
            if x >= ab:
                sc.tr(name, 'syn' if name.startswith('felt') else 'long').add(b0 + x, k + tr, d, vel * w)
        if lead:
            leads.append((b0 + ab, b0 + 32, name))

    thema('felt', MOTIV, 32, 0, .5)
    thema('felt', ERDE, 64, 0, .58)
    thema('vln1_l', ERDE, 64, 12, .45, ab=16)
    sc.dyn('vln1_l', 80, 96, .1, .32, swell=.05, period=8)
    thema('vln1_l', ERDE, 96, 12, .55)
    sc.dyn('vln1_l', 96, 128, .36, .54, swell=.12, period=8)
    thema('felt', ERDE, 96, 0, .42, lead=False)
    thema('vln1_l', seitensatz, 128, 12, .62)
    sc.dyn('vln1_l', 128, 160, .52, .66, swell=.12, period=8)
    thema('vla_l', seitensatz, 128, 0, .5)
    sc.dyn('vla_l', 128, 160, .3, .45, swell=.08, period=8)

    # ---------------- Sequenzen auf Sechzehnteln, je Schritt der gerade gültige Akkord ----------------
    def lage(b):
        return next(v for x, d, v in akk if x <= b + 1e-6 < x + d)

    def seq(name, b0, b1, zelle, ks, vel, dur=.24, okt=0, dichte=None):
        i = 0
        while b0 + i * .25 < b1 - 1e-6:
            b = b0 + i * .25
            z = zelle[i % len(zelle)]
            if z is not None and (dichte is None or rnd.random() < dichte(b)):
                v = lage(b)
                k = (v + [v[1] + 12, v[2] + 12])[ks[z]] + okt
                while k < 56:
                    k += 12
                u = (b - b0) / (b1 - b0)
                syn(name, b, k, dur, (vel[0] + (vel[1] - vel[0]) * u) * (1 if i % len(zelle) == 0 else .7))
            i += 1

    seq('metall', 4, 64, [0, None, 1, 2, None, 3, None], [2, 4, 3, 5], (.3, .5), okt=0,
        dichte=lambda b: min(1, .45 + b / 50))
    seq('metall', 64, 160, [0, None, 1, 2, None, 3, None], [2, 4, 3, 5], (.42, .5))
    seq('arp', 40, 96, [0, 1, None, 2, None], [1, 3, 2, 3], (.25, .5))
    seq('arp', 96, 160, [0, 1, 2, 3, 2], [1, 2, 3, 4], (.42, .62))

    # ---------------- Kleinschlagwerk und Texturen ----------------
    taps = [48, 52, 59, 64, 67, 55]
    b = 16.0
    while b < 158:
        if b < 32 and rnd.random() < .45:
            b += .75
            continue
        syn('tap', b, rnd.choice(taps), .2, rnd.uniform(.35, .75))
        if rnd.random() < .22:
            syn('tap', b + .25, rnd.choice(taps), .2, rnd.uniform(.25, .4))
        b += .75
    for bar in range(10, 40):
        syn('knock', bar * 4, 57, .3, .7)
        syn('knock', bar * 4 + 2.5, 50, .3, .45)
        if bar >= 24:
            syn('knock', bar * 4 + 1.5, 52, .3, .35)
    for x, k in ((6, 57), (13.5, 52), (22.75, 59), (29, 48), (43.5, 57), (58.75, 53), (75.5, 59), (95, 48), (109.75, 57), (127, 52), (143.5, 59)):
        syn('glas', x, k, 1, rnd.uniform(.4, .7))
    # Schale: Zeiten im Verhältnis der Verlangsamung, damit sie nach dem Umstimmen auf dem Schlag liegt
    for name, hits in (('bowl', ((0, 76), (16, 74), (64, 76), (96, 74))), ('bowl2', ((0, 74), (32, 76)))):
        for x, k in hits:
            syn(name, x * STIMM[name], k, 6, .55)
    # Rückwärts-Klavier: gespiegelt notiert, wird in der Mischung umgedreht und schwillt so in den Zielschlag
    for ziel, v in ((8, .5), (16, .5), (24, .55), (32, .65), (48, .5), (64, .65), (96, .6), (128, .65), (160, .8)):
        for k in lage(min(ziel, 159))[1:]:
            syn('rueck', RUECK - ziel, k, 5, v)
    sc.length = VORN
    n = declash(sc, leads)
    return sc, n


if __name__ == '__main__':
    sc, n = build()
    info = sc.export_midi(os.path.join(sys.argv[1], 'erde5_vorn'))
    for k, v in info.items():
        print(f"  {k:8s} {v['notes']:4d} Töne, Umfang {v['range']}")
    skip = {'rueck', 'bowl', 'bowl2', 'tap', 'knock', 'glas'}
    for s in skip:
        sc.tracks.pop(s)
    iss = check(sc)
    print(f'  umgelegt {n}, Reibungen {len(iss)}', iss[:12])
