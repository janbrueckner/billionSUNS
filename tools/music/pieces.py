"""billionSUNS – die Stücke als Beschreibung für compose.arrange (ab v1.27). Eigene Kompositionen.

Leitmotive (je Himmelskörper, kehren in mehreren Stücken wieder):
  Erde   – Quinte aufwärts, dann stufenweise abwärts (e–h–a–g | fis–d–e)
  Sonne  – Quarten und Quinten aufwärts, lydisch hell (d–a–d–e | gis–fis–e)
  Mond   – kleine Sexte aufwärts, sanft fallend (a–f–e | c–d–a)
  Pluto  – Halbton, dann Tritonus: fern und allein (cis–d–gis | fis–e–d–cis)
"""

SPECS = []


def piece(**kw):
    SPECS.append(kw)
    return kw


# ---------------------------------------------------------------- Erde (G-Dur, hybrid; Befreiung nach A-Dur)
ERDE = 'g4:1 d5:1.5 c5:.5 | b4:3 a4:1 | g4:2 b4:2 | e5:4 | d5:1 g5:1.5 f#5:.5 | e5:2 c5:1 e5:1 | e5:3 f#5:1 | f#5:4'
piece(
    id='erde', title='Erde', bpm=84, style='hybrid', ost='run', arp='up', arp_rate=.25, end='Aadd9',
    prog=dict(
        I=('G major', ['G', 'Cmaj7', 'G', 'Cmaj7'], None),
        A=('G major', ['G', 'D/F#', 'Em7', 'C', 'G/B', 'Am7', 'C', 'D'], None),
        B=('E minor', ['Em', 'C', 'G', 'D', 'Em', 'C', 'Am7', 'D'], None),
        D=('F major', ['Bbmaj7', 'C/Bb', 'Bbmaj7', 'C/Bb'], [8, 8, 8, 8]),
        P=('G major', ['Am7', 'Cmaj7', 'Dsus4', 'D', 'Am7', 'Cmaj7', 'Esus4', 'E'], None),
        R=('A major', ['A', 'E/G#', 'F#m7', 'D', 'A/C#', 'Bm7', 'D', 'E'], None),
        C=('A major', ['A', 'Dmaj7', 'A', 'Dmaj7'], [8, 8, 8, 8]),
    ),
    theme=dict(
        E=ERDE,
        B='b4:2 g4:1 e4:1 | e5:4 | d5:2 b4:1 g4:1 | a4:4 | b4:2 g4:1 e4:1 | g5:4 | e5:2 c5:1 a4:1 | f#4:4',
        D='d5:8 | e5:8 | f5:4 d5:4 | e5:8',
    ),
    form=[
        dict(role='intro', prog='I', reps=2, e=(.1, .2)),
        # Rückmeldung: ab dem Absturz (1:32) „hochwertig, unbedingt erhalten“ – davor zu billig (tiefe Melodie in
        # Bratschen/Celli). Deshalb führen jetzt auch vorn hohe Violinen über Harfe, wie im Absturz.
        dict(role='a', prog='A', theme='E', lead=[('vln1_l', 0)], e=(.25, .35), harp=True),
        dict(role='a', prog='A', theme='E', lead=[('vln1_l', 12), ('vln2_l', 0)], e=(.4, .52), harp=True),
        dict(role='b', prog='B', theme='B', lead=[('vln1_l', 12), ('vla_l', 0)], e=(.52, .64)),
        dict(role='drop', prog='D', theme='D', lead=[('vln1_l', 12), ('fl_l', 12)], e=(.3, .34), harp=True),
        dict(role='pre', prog='P', e=(.36, .74)),
        dict(role='release', prog='R', theme=('E', 2), lead=[('vln1_l', 12), ('vla_l', 0), ('vc_l', -12), ('hn_l', 0)], e=(.86, .93)),
        dict(role='release', prog='R', theme=('E', 2), lead=[('vln1_l', 12), ('vln2_l', 0), ('vc_l', -12), ('hn_l', 0)], e=(.93, 1.0)),
        dict(role='a', prog='R', theme=('E', 2), lead=[('vln1_l', 0), ('vc_l', -12)], e=(.55, .4)),
        dict(role='coda', prog='C', theme=('E', 2 - 12), lead=[('vc_l', 0)], e=(.28, .08)),
    ],
)


def std(intro, a1, a2, b, drop, pre, rel1, rel2, a3, coda, e_rel=(.85, 1.0)):
    """Die übliche Welle: Einleitung, Thema leise, Thema voller, Seitensatz, Absturz ohne Bass, Steigerung,
    Atemzug, Befreiung (zweimal), Nachklang, Coda. Jedes Element: dict mit prog/theme/lead (oder None)."""
    f = []
    f.append(dict(role='intro', e=(.08, .15), **intro))
    f.append(dict(role='a', e=(.2, .3), **a1))
    if a2:
        f.append(dict(role='a', e=(.4, .58), **a2))
    f.append(dict(role='b', e=(.52, .66), **b))
    f.append(dict(role='drop', e=(.28, .34), **drop))
    f.append(dict(role='pre', e=(.35, .75), **pre))
    f.append(dict(role='release', e=(e_rel[0], (e_rel[0] + e_rel[1]) / 2), **rel1))
    if rel2:
        f.append(dict(role='release', e=((e_rel[0] + e_rel[1]) / 2, e_rel[1]), **rel2))
    if a3:
        f.append(dict(role='a', e=(.52, .38), **a3))
    f.append(dict(role='coda', e=(.28, .08), **coda))
    return f


# ---------------------------------------------------------------- 1 Lichtminuten (C → D)
piece(
    id='lichtminuten', title='Lichtminuten', bpm=66, ost='pulse', arp='up', end='Dadd9',
    prog=dict(
        I=('C major', ['C', 'G/B', 'Am7', 'Fmaj7'], None),
        A=('C major', ['C', 'G/B', 'Am', 'Em', 'F', 'C/E', 'Dm7', 'G'], None),
        B=('C major', ['C', 'Em', 'Am', 'C/G', 'F', 'C/E', 'F', 'G'], None),
        D=('C minor', ['Abmaj7', 'Fm9', 'Ebmaj7', 'Bbsus4'], [8, 8, 8, 8]),
        P=('D major', ['Em7', 'Gmaj7', 'Asus4', 'A'], None),
        R=('D major', ['D', 'F#m', 'Bm', 'D/A', 'G', 'D/F#', 'G', 'A'], None),
        C=('D major', ['D', 'A/C#', 'Bm7', 'Gmaj7'], [8, 8, 8, 8]),
    ),
    theme=dict(
        A='r:1 e5:1 g5:1 b5:1 | a5:2 g5:1 d5:1 | e5:3 c5:1 | d5:2 b4:2 | r:1 a4:1 c5:1 e5:1 | g5:2 e5:1 d5:1 | f5:1.5 e5:.5 d5:1 c5:1 | d5:4',
        B='g5:2 e5:1 c6:1 | b5:3 g5:1 | a5:2 e5:2 | g5:4 | a5:1 c6:1 a5:1 g5:1 | e5:4 | f5:2 a5:1 g5:1 | d5:2 b4:2',
        D='c5:6 bb4:2 | c5:8 | g5:6 f5:2 | f5:8',
    ),
    form=std(dict(prog='I'),
             dict(prog='A', theme=('A', -12), lead=[('vla_l', 0), ('cl_l', 0)]),
             dict(prog='A', theme='A', lead=[('vln1_l', 0), ('fl_l', 0)]),
             dict(prog='B', theme=('B', -12), lead=[('hn_l', 0), ('vc_l', -12)]),
             dict(prog='D', theme='D', lead=[('ob_l', 0)]),
             dict(prog='P'),
             dict(prog='R', theme=('B', 2 - 12), lead=[('hn_l', 0), ('tbn_l', -12)]),
             dict(prog='R', theme=('B', 2), lead=[('vln1_l', 0), ('hn_l', -12)]),
             None,
             dict(prog='C')),
)

# ---------------------------------------------------------------- 2 Ferne Station (d-phrygisch → G)
piece(
    id='station', title='Ferne Station', bpm=58, ost='sparse', arp='skip', end='Gadd9',
    prog=dict(
        I=('D minor', ['Dm', 'Eb', 'Cm', 'D'], [8, 8, 8, 8]),
        A=('D minor', ['Dm', 'Eb', 'Cm', 'D'], [8, 8, 8, 8]),
        D=('Bb major', ['Bbmaj7', 'Gm9', 'Ebmaj7', 'Dsus4'], [8, 8, 8, 8]),
        P=('G major', ['Cm7', 'Eb', 'Dsus4', 'D'], [4, 4, 4, 4]),
        R=('G major', ['G', 'C', 'Em', 'D'], [8, 8, 8, 8]),
        C=('G major', ['G', 'Cmaj7', 'Em7', 'Dsus4'], [8, 8, 8, 8]),
    ),
    theme=dict(
        A='r:2 a4:3 bb4:1 a4:2 | g4:4 bb4:2 g4:2 | eb4:4 d4:2 c4:2 | d4:6 r:2',
        B='d5:3 eb5:1 d5:2 c5:2 | bb4:4 g4:2 bb4:2 | c5:3 bb4:1 g4:2 eb4:2 | f#4:4 d4:4',
        D='d5:4 c5:2 bb4:2 | a4:8 | g4:4 bb4:2 a4:2 | g4:8',
        R='d5:3 e5:1 d5:2 b4:2 | c5:4 a4:2 c5:2 | b4:3 a4:1 g4:2 e4:2 | f#4:4 a4:4',
    ),
    form=std(dict(prog='I'),
             dict(prog='A', theme='A', lead=[('ob_l', 0)]),
             dict(prog='A', theme='B', lead=[('vc_l', -12), ('hn_l', -12)]),
             dict(prog='A', theme='A', lead=[('vln1_l', 12), ('fl_l', 12)]),
             dict(prog='D', theme='D', lead=[('cl_l', 0)]),
             dict(prog='P'),
             dict(prog='R', theme='R', lead=[('hn_l', 0), ('vc_l', -12)]),
             dict(prog='R', theme='R', lead=[('vln1_l', 12), ('hn_l', 0), ('tbn_l', -12)]),
             dict(prog='A', theme='A', lead=[('ob_l', 0)]),
             dict(prog='C', theme=('R', -12), lead=[('vc_l', 0)])),
)

# ---------------------------------------------------------------- 3 Langsamer Orbit (E)
piece(
    id='orbit', title='Langsamer Orbit', bpm=63, ost='pulse', arp='wave', end='Emaj9',
    prog=dict(
        I=('E major', ['Emaj7', 'F#/E', 'Emaj7', 'F#/E'], [8, 8, 8, 8]),
        A=('E major', ['Emaj7', 'F#/E', 'C#m7', 'Amaj7'], [8, 8, 8, 8]),
        B=('E major', ['B', 'F#/A#', 'C#m', 'Aadd9'], [8, 8, 8, 8]),
        D=('C major', ['Cmaj7', 'Am9', 'Fmaj7', 'Gsus4'], [8, 8, 8, 8]),
        P=('E major', ['F#m7', 'Amaj7', 'Bsus4', 'B'], [4, 4, 4, 4]),
        C=('E major', ['Emaj7', 'F#/E', 'C#m7', 'Emaj7'], [8, 8, 8, 8]),
    ),
    theme=dict(
        A='b4:3 d#5:1 e5:2 f#5:2 | g#5:4 f#5:2 e5:2 | e5:3 c#5:1 b4:4 | c#5:2 b4:2 g#4:4',
        B='d#5:2 e5:1 f#5:1 b5:4 | a#5:3 g#5:1 f#5:4 | g#5:2 e5:2 c#5:2 e5:2 | b4:8',
        D='e5:3 d5:1 c5:2 g5:2 | e5:8 | a5:3 g5:1 f5:2 e5:2 | d5:8',
    ),
    form=std(dict(prog='I', harp=True),
             dict(prog='A', theme='A', lead=[('fl_l', 0)], harp=True),
             dict(prog='A', theme=('A', -12), lead=[('vla_l', 0), ('hn_l', 0)]),
             dict(prog='B', theme='B', lead=[('vln1_l', 0), ('cl_l', -12)], harp=True),
             dict(prog='D', theme='D', lead=[('fl_l', 0), ('ob_l', -12)]),
             dict(prog='P'),
             dict(prog='A', theme='A', lead=[('vln1_l', 0), ('hn_l', -12)]),
             dict(prog='B', theme='B', lead=[('vln1_l', 0), ('fl_l', 12), ('hn_l', -12)]),
             None,
             dict(prog='C', theme='A', lead=[('fl_l', 0)]),
             e_rel=(.7, .82)),
)

# ---------------------------------------------------------------- 4 Heliopause (c-Moll → Es-Dur)
piece(
    id='heliopause', title='Heliopause', bpm=56, ost='sparse', arp='skip', end='Ebadd9',
    prog=dict(
        I=('C minor', ['Cm', 'Abmaj7', 'Cm', 'Abmaj7'], [8, 8, 8, 8]),
        A=('C minor', ['Cm', 'Abmaj7', 'Fm9', 'G'], [8, 8, 8, 8]),
        D=('C minor', ['Abmaj7', 'Ebmaj7', 'Fm7', 'Gsus4'], [8, 8, 8, 8]),
        P=('Eb major', ['Fm7', 'Abmaj7', 'Bbsus4', 'Bb'], [4, 4, 4, 4]),
        R=('Eb major', ['Eb', 'Eb/G', 'Ab', 'Bb'], [8, 8, 8, 8]),
        C=('C minor', ['Cm', 'Abmaj7', 'Fm9', 'Cm'], [8, 8, 8, 8]),
    ),
    theme=dict(
        A='g4:6 ab4:2 | g4:4 eb4:4 | f4:6 g4:1 ab4:1 | g4:8',
        B='c5:6 bb4:1 ab4:1 | g4:8 | ab4:4 c5:2 bb4:2 | g4:4 d4:4',
        D='c5:8 | g4:6 bb4:2 | c5:4 ab4:4 | d5:8',
        R='bb4:6 c5:1 d5:1 | eb5:4 bb4:4 | c5:6 d5:1 eb5:1 | f5:8',
    ),
    form=std(dict(prog='I'),
             dict(prog='A', theme=('A', -12), lead=[('vc_l', 0)]),
             dict(prog='A', theme='B', lead=[('vla_l', 0), ('hn_l', -12)]),
             dict(prog='A', theme='A', lead=[('vln1_l', 12), ('hn_l', 0)]),
             dict(prog='D', theme='D', lead=[('cl_l', 0), ('fl_l', 12)]),
             dict(prog='P'),
             dict(prog='R', theme='R', lead=[('hn_l', 0), ('tbn_l', -12)]),
             dict(prog='R', theme='R', lead=[('vln1_l', 12), ('hn_l', 0), ('tbn_l', -12)]),
             dict(prog='A', theme='B', lead=[('vc_l', -12)]),
             dict(prog='C')),
)

# ---------------------------------------------------------------- 5 Kleine Welt (F-Walzer)
piece(
    id='welt', title='Kleine Welt', bpm=88, meter=3, ost='waltz', arp='waltz', end='F6/9',
    offs=[0, .5, .75, 1],
    prog=dict(
        I=('F major', ['F', 'C/E', 'Dm', 'Bb'], None),
        A=('F major', ['F', 'C/E', 'Dm', 'Bb', 'F/A', 'Gm', 'Bbmaj7', 'C'], None),
        B=('F major', ['F', 'C/E', 'Dm', 'Bb', 'F/A', 'Gm', 'F', 'C'], None),
        D=('F major', ['Dbmaj7', 'Bbm7', 'Dbmaj7', 'Csus4'], [6, 6, 6, 6]),
        P=('F major', ['Gm7', 'Bbmaj7', 'Csus4', 'C'], None),
        C=('F major', ['F', 'Bbmaj7', 'Gm7', 'C', 'F', 'Bbmaj7', 'Csus4', 'F'], None),
    ),
    theme=dict(
        A='a4:2 c5:1 | g4:3 | f4:2 a4:1 | d5:3 | c5:2 a4:1 | bb4:1.5 a4:.5 g4:1 | f4:3 | g4:3',
        B='c5:1 f5:2 | e5:3 | d5:1 f5:1 a5:1 | f5:3 | c5:2 f5:1 | d5:2 bb4:1 | a4:3 | g4:1 c5:2',
        D='f5:3 | ab5:3 | f5:2 db5:1 | f5:3 | f5:3 | ab5:2 bb5:1 | g5:3 | g5:3',
    ),
    form=[
        dict(role='intro', prog='I', reps=2, e=(.08, .15), harp=True),
        dict(role='a', prog='A', theme='A', lead=[('cl_l', 0)], e=(.2, .28)),
        dict(role='a', prog='A', theme='A', lead=[('fl_l', 12)], e=(.28, .35), harp=True),
        dict(role='b', prog='B', theme='B', lead=[('vln1_l', 0)], e=(.38, .48)),
        dict(role='b', prog='B', theme='B', lead=[('vln1_l', 0), ('hn_l', -12)], e=(.48, .58)),
        dict(role='drop', prog='D', theme='D', lead=[('ob_l', 0)], e=(.28, .32)),
        dict(role='drop', prog='D', theme=('D', -12), lead=[('cl_l', 0)], e=(.3, .34)),
        dict(role='pre', prog='P', e=(.35, .7)),
        dict(role='release', prog='B', theme='B', lead=[('vln1_l', 12), ('hn_l', 0), ('cl_l', -12)], e=(.75, .82)),
        dict(role='release', prog='A', theme='A', lead=[('vln1_l', 12), ('hn_l', 0)], e=(.8, .85)),
        dict(role='a', prog='A', theme='A', lead=[('cl_l', 0)], e=(.4, .3)),
        dict(role='coda', prog='C', theme='A', lead=[('fl_l', 12)], e=(.25, .08)),
    ],
)

# ---------------------------------------------------------------- 6 Dämmerung auf Europa (Es)
piece(
    id='europa', title='Dämmerung auf Europa', bpm=62, ost='run', arp='wave', end='Ebmaj9',
    prog=dict(
        I=('Eb major', ['Ebadd9', 'Cm7', 'Abmaj7', 'Bb'], None),
        A=('Eb major', ['Eb', 'Cm7', 'Abmaj7', 'Bb', 'Eb', 'Cm7', 'Abmaj7', 'Bb'], None),
        B=('Eb major', ['Cm', 'Gm/Bb', 'Abmaj7', 'Eb/G', 'Fm7', 'Abmaj7', 'Bbsus4', 'Bb'], None),
        D=('B major', ['Bmaj7', 'G#m7', 'Emaj7', 'F#'], [8, 8, 8, 8]),
        P=('Eb major', ['Fm7', 'Abmaj7', 'Bbsus4', 'Bb'], None),
        R=('Eb major', ['Eb', 'Eb/G', 'Ab', 'Bb', 'Eb/G', 'Cm7', 'Fm7', 'Eb'], None),
        C=('Eb major', ['Eb', 'Abmaj7', 'Cm7', 'Abmaj7'], [8, 8, 8, 8]),
    ),
    theme=dict(
        A='g5:2 f5:1 eb5:1 | bb4:4 | c5:2 eb5:1 g5:1 | f5:4 | g5:2 f5:1 eb5:1 | c5:4 | eb5:2 d5:1 c5:1 | bb4:4',
        B='eb5:3 d5:1 | d5:4 | c5:2 eb5:2 | bb4:4 | ab4:2 c5:2 | eb5:4 | f5:3 eb5:1 | d5:4',
        D='d#5:4 f#5:4 | d#5:8 | e5:4 g#5:4 | f#5:8',
        R='bb4:2 eb5:1 f5:1 | g5:4 | ab5:2 g5:1 eb5:1 | f5:4 | g5:2 bb5:1 ab5:1 | g5:4 | f5:2 eb5:1 d5:1 | eb5:4',
    ),
    form=std(dict(prog='I', harp=True),
             dict(prog='A', theme=('A', -12), lead=[('cl_l', 0), ('vla_l', 0)]),
             dict(prog='A', theme='A', lead=[('vln1_l', 0), ('hn_l', -12)]),
             dict(prog='B', theme='B', lead=[('vln1_l', 0), ('fl_l', 12)]),
             dict(prog='D', theme='D', lead=[('fl_l', 0)]),
             dict(prog='P'),
             dict(prog='R', theme=('R', -12), lead=[('hn_l', 0), ('tbn_l', -12), ('vln1_l', 12)]),
             dict(prog='R', theme=('R', -12), lead=[('hn_l', 0), ('tpt_l', 0), ('vln1_l', 12)]),
             dict(prog='A', theme=('A', -12), lead=[('vc_l', 0)]),
             dict(prog='C')),
)

# ---------------------------------------------------------------- 7 Erdlicht (G, mit dem Erde-Motiv)
piece(
    id='erdlicht', title='Erdlicht', bpm=64, ost='pulse', arp='up', end='Gadd9',
    prog=dict(
        I=('G major', ['G', 'Bm/F#', 'Em', 'Cadd9'], None),
        A=('G major', ['G', 'Bm/F#', 'Em', 'C', 'Am7', 'Em/G', 'Cadd9', 'D'], None),
        E=('E minor', ['Em', 'Cmaj7', 'G', 'D/F#', 'Em', 'Am7', 'Cmaj7', 'B'], None),
        D=('Eb major', ['Ebmaj7', 'Cm9', 'Abmaj7', 'Bbsus4'], [8, 8, 8, 8]),
        P=('G major', ['Am7', 'Cmaj7', 'Dsus4', 'D'], None),
        R=('G major', ['G', 'D/F#', 'Em', 'C', 'G/B', 'Am7', 'C', 'D'], None),
        C=('G major', ['G', 'Cmaj7', 'Em7', 'Cadd9'], [8, 8, 8, 8]),
    ),
    theme=dict(
        A='b4:3 a4:1 | f#4:4 | g4:2 b4:2 | e5:4 | e5:2 d5:1 c5:1 | b4:4 | g4:2 a4:2 | a4:4',
        B='d5:3 e5:1 | d5:2 b4:2 | b4:3 g4:1 | g4:4 | c5:2 e5:2 | d5:2 b4:2 | e5:3 d5:1 | d5:4',
        E='e4:1 b4:1.5 a4:.5 | g4:3 f#4:1 | d4:2 e4:2 | f#4:4 | e4:1 b4:1.5 a4:.5 | g4:2 e4:1 g4:1 | a4:3 b4:1 | b4:4',
        D='g5:4 bb5:4 | g5:8 | eb5:4 g5:4 | f5:8',
        R='g4:1 d5:1.5 c5:.5 | b4:3 a4:1 | g4:2 b4:2 | e5:4 | d5:1 g5:1.5 f#5:.5 | e5:2 c5:1 e5:1 | e5:3 f#5:1 | f#5:4',
    ),
    form=std(dict(prog='I'),
             dict(prog='A', theme=('A', -12), lead=[('vc_l', 0)]),
             dict(prog='A', theme='B', lead=[('vln1_l', 0), ('cl_l', -12)]),
             dict(prog='E', theme='E', lead=[('hn_l', 0), ('vla_l', 0)]),
             dict(prog='D', theme='D', lead=[('fl_l', 0)]),
             dict(prog='P'),
             dict(prog='R', theme='R', lead=[('hn_l', 0), ('tbn_l', -12)]),
             dict(prog='R', theme='R', lead=[('vln1_l', 12), ('hn_l', 0), ('tbn_l', -12)]),
             dict(prog='A', theme='A', lead=[('fl_l', 0)]),
             dict(prog='C')),
)

# ---------------------------------------------------------------- 8 Sternwarte (a-Moll → C)
piece(
    id='sternwarte', title='Sternwarte', bpm=60, ost='run', arp='skip', end='Cmaj9',
    prog=dict(
        I=('A minor', ['Am', 'Gadd9', 'Am', 'Fmaj7'], [8, 8, 8, 8]),
        A=('A minor', ['Am', 'Gadd9', 'D/F#', 'Fmaj7'], [8, 8, 8, 8]),
        D=('F major', ['Fmaj7', 'Dm9', 'Bbmaj7', 'Csus4'], [8, 8, 8, 8]),
        P=('C major', ['Dm7', 'Fmaj7', 'Gsus4', 'G'], [4, 4, 4, 4]),
        R=('C major', ['C', 'G/B', 'Am', 'F'], [8, 8, 8, 8]),
        C=('A minor', ['Am', 'Fmaj7', 'Am', 'Fmaj7'], [8, 8, 8, 8]),
    ),
    theme=dict(
        A='e4:3 d4:1 e4:2 a4:2 | g4:4 d4:4 | f#4:3 e4:1 d4:2 a4:2 | e4:8',
        B='c5:3 b4:1 a4:2 e5:2 | d5:4 b4:4 | a4:3 f#4:1 a4:2 d5:2 | c5:4 a4:4',
        D='a5:3 g5:1 f5:2 c6:2 | a5:8 | f5:3 e5:1 d5:2 f5:2 | g5:8',
        R='e5:3 d5:1 c5:2 g5:2 | f5:4 d5:4 | e5:3 c5:1 a4:2 c5:2 | c5:8',
    ),
    form=std(dict(prog='I'),
             dict(prog='A', theme='A', lead=[('vla_l', 0), ('cl_l', 0)]),
             dict(prog='A', theme='B', lead=[('vln1_l', 0), ('hn_l', -12)]),
             dict(prog='A', theme='A', lead=[('vln1_l', 12), ('vc_l', -12)]),
             dict(prog='D', theme='D', lead=[('fl_l', -12), ('ob_l', -12)]),
             dict(prog='P'),
             dict(prog='R', theme=('R', -12), lead=[('hn_l', 0), ('vc_l', -12)]),
             dict(prog='R', theme='R', lead=[('vln1_l', 0), ('hn_l', -12), ('tbn_l', -24)]),
             dict(prog='A', theme='B', lead=[('cl_l', 0)]),
             dict(prog='C', theme='A', lead=[('vc_l', -12)])),
)

# ---------------------------------------------------------------- 9 Weißer Zwerg (h-Moll → D)
piece(
    id='zwerg', title='Weißer Zwerg', bpm=72, meter=3, ost='waltz', arp='waltz', end='Dadd9',
    offs=[0, .5, 1, 1.5],
    prog=dict(
        I=('B minor', ['Bm', 'Gmaj7', 'D', 'A'], [6, 6, 6, 6]),
        A=('B minor', ['Bm', 'Gmaj7', 'D', 'A', 'G', 'Em', 'Bm', 'F#'], [6, 6, 6, 6, 6, 6, 6, 6]),
        B=('B minor', ['G', 'D/F#', 'Em', 'Bm', 'G', 'D', 'Em7', 'F#'], [6, 6, 6, 6, 6, 6, 6, 6]),
        D=('E major', ['E', 'C#m7', 'Amaj7', 'Bsus4'], [12, 12, 12, 12]),
        P=('D major', ['Em7', 'G', 'Asus4', 'A'], [6, 6, 6, 6]),
        R=('D major', ['D', 'A/C#', 'Bm', 'G', 'D/F#', 'Em7', 'G', 'A'], [6, 6, 6, 6, 6, 6, 6, 6]),
        C=('B minor', ['Bm', 'Gmaj7', 'D', 'Gmaj7'], [12, 12, 12, 12]),
    ),
    theme=dict(
        A='f#4:4 e4:2 | d4:6 | e4:4 f#4:2 | c#4:6 | d4:4 b3:2 | d4:4 c#4:2 | b3:6 | a#3:6',
        B='b4:4 d5:2 | a4:6 | g4:4 b4:2 | f#4:6 | g4:4 b4:2 | a4:4 f#4:2 | g4:4 e4:2 | f#4:6',
        D='b4:6 g#4:6 | c#5:6 e5:6 | e5:6 c#5:6 | f#5:12',
        R='f#5:6 | e5:4 c#5:2 | d5:6 | b4:4 d5:2 | a5:6 | g5:4 e5:2 | d5:4 e5:2 | c#5:6',
    ),
    form=std(dict(prog='I'),
             dict(prog='A', theme='A', lead=[('vc_l', 0)]),
             dict(prog='A', theme='A', lead=[('vla_l', 12), ('hn_l', 0)]),
             dict(prog='B', theme='B', lead=[('vln1_l', 0), ('cl_l', -12)]),
             dict(prog='D', theme='D', lead=[('fl_l', 0), ('ob_l', -12)]),
             dict(prog='P'),
             dict(prog='R', theme=('R', -12), lead=[('hn_l', 0), ('vln1_l', 12)]),
             dict(prog='R', theme='R', lead=[('vln1_l', 0), ('hn_l', -12), ('tbn_l', -24)]),
             dict(prog='A', theme='A', lead=[('vc_l', 0)]),
             dict(prog='C')),
)

# ---------------------------------------------------------------- 10 Leuchtfeuer (B → C)
piece(
    id='leuchtfeuer', title='Leuchtfeuer', bpm=68, ost='gallop', arp='wave', end='Cadd9',
    prog=dict(
        I=('Bb major', ['Bb', 'F/A', 'Gm', 'Eb'], None),
        A=('Bb major', ['Bb', 'F/A', 'Gm', 'Eb', 'Bb/D', 'Cm', 'Ebmaj7', 'F'], None),
        D=('Gb major', ['Gbmaj7', 'Ebm9', 'Cbmaj7', 'Dbsus4'], [8, 8, 8, 8]),
        P=('C major', ['Dm7', 'Fmaj7', 'Gsus4', 'G'], None),
        R=('C major', ['C', 'G/B', 'Am', 'F', 'C/E', 'Dm', 'Fmaj7', 'G'], None),
        C=('C major', ['C', 'Fmaj7', 'Am7', 'Fmaj7'], [8, 8, 8, 8]),
    ),
    theme=dict(
        A='d5:2 f5:2 | c5:4 | d5:2 bb4:2 | g4:4 | f4:2 bb4:2 | eb5:2 c5:2 | bb4:2 g4:2 | a4:4',
        B='f5:3 g5:1 | f5:2 c5:2 | bb4:3 a4:1 | g4:4 | bb4:2 d5:2 | eb5:3 d5:1 | d5:2 bb4:2 | c5:4',
        D='bb4:4 db5:4 | bb4:8 | eb5:4 db5:4 | ab4:8',
    ),
    form=std(dict(prog='I'),
             dict(prog='A', theme=('A', -12), lead=[('vla_l', 0), ('hn_l', 0)]),
             dict(prog='A', theme='A', lead=[('vln1_l', 0), ('ob_l', 0)]),
             dict(prog='A', theme='B', lead=[('vln1_l', 0), ('hn_l', -12)]),
             dict(prog='D', theme='D', lead=[('fl_l', 0)]),
             dict(prog='P'),
             dict(prog='R', theme=('A', 2 - 12), lead=[('hn_l', 0), ('tbn_l', -12)]),
             dict(prog='R', theme=('B', 2), lead=[('vln1_l', 0), ('hn_l', -12), ('tpt_l', -12)]),
             dict(prog='A', theme=('A', -12), lead=[('vc_l', 0)]),
             dict(prog='C')),
)

# ---------------------------------------------------------------- 11 Pluto (D-lydisch, fern)
PLUTO = 'c#5:1 d5:2 g#5:1 | f#5:3 e5:1 | d5:2 c#5:2 | b4:4 | c#5:1 d5:2 g#5:1 | a5:3 f#5:1 | e5:2 c#5:2 | e5:4'
piece(
    id='pluto', title='Pluto', bpm=54, ost='sparse', arp='skip', end='Dmaj9',
    prog=dict(
        I=('D lydian', ['Dmaj7', 'E/D', 'Dmaj7', 'E/D'], None),
        A=('D lydian', ['Dmaj7', 'E/D', 'Bm9', 'F#m7', 'Dmaj7', 'F#m', 'A', 'E'], None),
        B=('Bb lydian', ['Bbmaj7', 'C/Bb', 'Gm9', 'Dm7'], [8, 8, 8, 8]),
        D=('F# minor', ['F#m', 'Dmaj7', 'Bm9', 'C#7sus4'], [8, 8, 8, 8]),
        P=('A major', ['Bm7', 'Dmaj7', 'Esus4', 'E'], None),
        R=('A lydian', ['A', 'E/G#', 'F#m', 'D', 'A', 'A/C#', 'E', 'E'], None),
        C=('D lydian', ['Dmaj7', 'E/D', 'Bm9', 'Dmaj7'], [8, 8, 8, 8]),
    ),
    theme=dict(P=PLUTO,
               D='f#4:8 | a4:8 | b4:4 d5:4 | c#5:8'),
    form=std(dict(prog='I', harp=True),
             dict(prog='A', theme=('P', -12), lead=[('vla_l', 0)]),
             dict(prog='A', theme='P', lead=[('fl_l', 0), ('cl_l', -12)]),
             dict(prog='B', theme=('P', -4), lead=[('ob_l', 0), ('vln1_l', 0)]),
             dict(prog='D', theme='D', lead=[('vc_l', 0)]),
             dict(prog='P'),
             dict(prog='R', theme=('P', -5), lead=[('hn_l', 0), ('vla_l', 0)]),
             dict(prog='R', theme=('P', 7), lead=[('vln1_l', 0), ('hn_l', -12)]),
             None,
             dict(prog='C', theme=('P', -12), lead=[('vc_l', 0)]),
             e_rel=(.68, .8)),
)

# ---------------------------------------------------------------- 12 Sonne (A-lydisch → H)
SONNE = 'a3:1 e4:1 a4:2 | b4:3 d#5:1 | c#5:2 b4:2 | a4:4 | e4:1 b4:1 e5:2 | f#5:3 e5:1 | d5:2 c#5:2 | b4:4'
piece(
    id='sonne', title='Sonne', bpm=72, ost='run', arp='up', end='Badd9',
    prog=dict(
        I=('A major', ['A', 'B/A', 'A', 'B/A'], None),
        A=('A major', ['A', 'B/A', 'F#m', 'Dmaj7', 'E', 'F#m7', 'D', 'E'], None),
        B=('F# minor', ['F#m', 'E', 'A', 'D', 'F#m/C#', 'E', 'D', 'C#'], None),
        D=('F major', ['Fmaj7', 'Dm9', 'Bbmaj7', 'Csus4'], [8, 8, 8, 8]),
        P=('B major', ['C#m7', 'Emaj7', 'F#sus4', 'F#'], None),
        R=('B major', ['B', 'C#/B', 'G#m', 'Emaj7', 'F#', 'G#m7', 'E', 'F#'], None),
        C=('A major', ['A', 'B/A', 'F#m9', 'A'], [8, 8, 8, 8]),
    ),
    theme=dict(S=SONNE,
               B='f#4:2 a4:1 c#5:1 | b4:4 | a4:2 c#5:1 e5:1 | d5:4 | c#5:2 b4:1 a4:1 | g#4:4 | a4:2 f#4:2 | e#4:4',
               D='a5:8 | f5:8 | d5:4 f5:4 | e5:8'),
    form=std(dict(prog='I'),
             dict(prog='A', theme='S', lead=[('vla_l', 0), ('cl_l', 0)]),
             dict(prog='A', theme=('S', 12), lead=[('vln1_l', 0), ('hn_l', -12)]),
             dict(prog='B', theme='B', lead=[('vln1_l', 12), ('vc_l', -12)]),
             dict(prog='D', theme='D', lead=[('fl_l', 0), ('ob_l', -12)]),
             dict(prog='P'),
             dict(prog='R', theme=('S', 2), lead=[('hn_l', 0), ('tbn_l', -12), ('vln1_l', 12)]),
             dict(prog='R', theme=('S', 14), lead=[('vln1_l', 0), ('hn_l', -12), ('tpt_l', -12)]),
             dict(prog='A', theme='S', lead=[('cl_l', 0)]),
             dict(prog='C', theme='S', lead=[('fl_l', 12)])),
)

# ---------------------------------------------------------------- 13 Mond (a-Moll, 3/4, Nachtstück)
MOND = 'a4:1 f5:2 | e5:3 | c5:1 d5:2 | a4:3 | a4:1 f5:2 | g5:3 | e5:1 c5:2 | d5:3'
piece(
    id='mond', title='Mond', bpm=66, meter=3, ost='waltz', arp='waltz', end='Am9',
    offs=[0, .5, 1, 1.5],
    prog=dict(
        I=('A minor', ['Am', 'Fmaj7', 'Am', 'Fmaj7'], None),
        A=('A minor', ['F', 'Am', 'Dm7', 'Fmaj7', 'Dm', 'C', 'Am', 'Bbmaj7'], None),
        B=('F major', ['F', 'Dm', 'C', 'Am', 'Bb', 'F', 'Gm7', 'C'], None),
        D=('Db major', ['Dbmaj7', 'Bbm9', 'Gbmaj7', 'Ab'], [6, 6, 6, 6]),
        P=('F major', ['Gm7', 'Bbmaj7', 'Csus4', 'C'], [6, 6, 6, 6]),
        C=('A minor', ['Am', 'Fmaj7', 'Dm9', 'Am'], [6, 6, 6, 6]),
    ),
    theme=dict(M=MOND,
               B='c5:2 a4:1 | f4:3 | g4:2 a4:1 | c5:3 | d5:2 c5:1 | a4:3 | bb4:2 a4:1 | g4:3',
               D='f5:6 | db5:6 | bb4:6 | c5:6'),
    form=[
        dict(role='intro', prog='I', reps=2, e=(.06, .12), harp=True),
        dict(role='a', prog='A', theme='M', lead=[('fl_l', 0)], e=(.15, .22)),
        dict(role='a', prog='A', theme=('M', -12), lead=[('vla_l', 0), ('cl_l', 0)], e=(.22, .3)),
        dict(role='b', prog='B', theme='B', lead=[('vln1_l', 12)], e=(.3, .42)),
        dict(role='b', prog='B', theme='B', lead=[('vln1_l', 12), ('hn_l', -12)], e=(.42, .52)),
        dict(role='drop', prog='D', reps=2, theme='D', lead=[('ob_l', 0)], e=(.25, .3)),
        dict(role='pre', prog='P', e=(.3, .62)),
        dict(role='release', prog='B', theme='B', lead=[('vln1_l', 12), ('hn_l', 0)], e=(.7, .76)),
        dict(role='release', prog='A', theme='M', lead=[('vln1_l', 0), ('hn_l', -12)], e=(.74, .78)),
        dict(role='a', prog='A', theme='M', lead=[('fl_l', 0)], e=(.35, .25)),
        dict(role='coda', prog='C', reps=2, theme=('M', -12), lead=[('cl_l', 0)], e=(.2, .06)),
    ],
)
