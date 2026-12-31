"""billionSUNS – Arrangeur (ab v1.27): Stückbeschreibung → ausgeschriebene Orchesterpartitur (score.Score).

Ein Stück besteht aus Akkordfolgen (prog), Themen (theme) und einer Form (form). Je Abschnitt bestimmt die Rolle
(intro, a, b, drop, pre, release, coda) und die Energie (e0 → e1), wer spielt:
  leise:   Bratschen und Celli (Stimmführung versetzt), Kontrabässe, Synth-Fläche
  mittel:  + Violinen, Achtel-Ostinato der Celli, Holzbläser färben mit
  laut:    + Hörner-Akkorde, Kontrabass-Ostinato, Violinen-Ostinato, Pauken, Posaunen, (selten) Trompeten
  drop:    ohne Bass: hohe Streicher, Harfe, Holzbläser mit dem Motiv
  pre:     Steigerung ohne Bass, Paukenwirbel, Rauschen – danach ein Atemzug Stille
  release: alles, Thema in Hörnern und Posaunen
Spuren heißen <instr>_<spielweise>: vln1_l, vln1_s, vla_l, vc_l, vc_s, cb_l, cb_s, hn_l, tbn_l, tpt_l, tba_l,
fl_l, ob_l, cl_l, bsn_l, harp, timp.
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from score import Score, bass_line, chord, check, declash, key_pcs, kn, mel, stagger, voice_progression  # noqa: E402

# Spielbare Lagen (klingend), etwa nach den Orchester-Umfängen; Themen werden phrasenweise oktaviert, bis sie passen.
RANGE = dict(vln1=(55, 96), vln2=(55, 91), vla=(48, 84), vc=(36, 74), cb=(28, 55), fl=(60, 93), ob=(58, 89),
             cl=(50, 86), bsn=(34, 72), hn=(41, 77), tpt=(55, 80), tbn=(40, 70), tba=(28, 55), harp=(28, 96), timp=(38, 57))


def fit(name, notes, tr):
    lo, hi = RANGE[name.split('_')[0]]
    ks = [k + tr for _, k, _, _ in notes]
    for shift in (0, -12, 12, -24, 24):
        if lo <= min(ks) + shift and max(ks) + shift <= hi:
            return tr + shift
    return tr + (-12 if max(ks) > hi else 12)


OST = {
    'run': [1, .55, .75, .55, .9, .55, .75, .6],
    'gallop': [1, 0, .6, .7, 1, 0, .6, .7],
    'pulse': [1, .5, .7, .5, 1, .5, .7, .5],
    'sparse': [1, 0, 0, .6, .8, 0, 0, .6],
    'waltz': [1, 0, .6, 0, .6, 0],
}
ARP = {
    'up': [0, 1, 2, 3, 2, 1, 2, 3],
    'wave': [0, 2, 1, 3, 2, 1, 3, 2],
    'skip': [0, 2, 3, 1, 2, 3, 0, 2],
    'waltz': [0, 1, 2, 3, 2, 1],
}


def arrange(sp):
    sc = Score(sp['id'], sp['title'], sp['bpm'], sp.get('meter', 4))
    sc.style = sp.get('style')
    meter = sc.meter
    bps = sp['bpm'] / 60
    t = 0.0
    prev_voc = None
    prev_bass = None
    leads = []
    ost = OST[sp.get('ost', 'run')]
    arp = ARP[sp.get('arp', 'wave')]
    offs = sp.get('offs', [0, .5, 1, 1.5])
    for si, sec in enumerate(sp['form']):
        role = sec['role']
        key, syms, durs = sp['prog'][sec['prog']]
        if durs is None:
            durs = [meter] * len(syms)
        reps = sec.get('reps', 1)
        syms, durs = syms * reps, durs * reps
        L = sum(durs)
        e0, e1 = sec['e']
        kp = key_pcs(key)
        voc = voice_progression(syms, 4, start=prev_voc)
        prev_voc = voc[-1]
        lines = stagger(voc, durs, offs)
        bl = bass_line(syms, durs, kp, start=prev_bass)
        prev_bass = bl[-1][1]
        em = (e0 + e1) / 2
        has_bass = role not in ('drop', 'pre') and not sec.get('nobass')
        theme = sec.get('theme')
        lead = sec.get('lead', [])
        lead_names = {n for n, _ in lead}

        def dyn(name, lo=0.0, sw=.06):
            sc.dyn(name, t, t + L, min(1, .18 + .72 * e0 + lo), min(1, .18 + .72 * e1 + lo), swell=sw, period=meter * 2)

        def put_line(name, ln, vel):
            for b, k, d in ln:
                sc.tr(name, 'long').add(t + b, k, d, vel)

        vel_l = .45 + .4 * em
        hyb = sp.get('style') == 'hybrid'
        if hyb:
            # Offene Lage wie in den Vorbildern: tiefe Grundtöne (Celli + Bässe in Oktaven), hohe Streicher als Schimmer,
            # die Mitte (200–500 Hz) bleibt frei für die Synth-Fläche – kein Brei.
            hi = [k + 12 if k + 12 <= 88 else k for _, k, _ in lines[3]]
            if 'vc_l' not in lead_names and has_bass:
                for b, k, d in bl:
                    sc.tr('vc_l', 'long').add(t + b, k + 12 if k + 12 <= 55 else k, d, vel_l)
                dyn('vc_l', -.05)
            if 'vln2_l' not in lead_names and (em >= .3 or role in ('drop', 'pre')):
                put_line('vln2_l', [(b, k2, d) for (b, k, d), k2 in zip(lines[3], hi)], vel_l)
                dyn('vln2_l', -.22)
            if 'vla_l' not in lead_names and em >= .5:
                put_line('vla_l', lines[2], vel_l)
                dyn('vla_l', -.2)
        if not hyb and 'vla_l' not in lead_names:
            put_line('vla_l', lines[1], vel_l)
            dyn('vla_l', -.03)
        if not hyb and 'vc_l' not in lead_names:
            put_line('vc_l', lines[0], vel_l)
            dyn('vc_l')
        if not hyb and (em >= .25 or role in ('drop', 'pre')):
            if 'vln2_l' not in lead_names:
                put_line('vln2_l', lines[2], vel_l)
                dyn('vln2_l', -.04)
            if 'vln1_l' not in lead_names and (em >= .4 or role in ('drop', 'pre')):
                put_line('vln1_l', lines[3], vel_l)
                dyn('vln1_l', -.08)
        if has_bass:
            for b, k, d in bl:
                sc.tr('cb_l', 'long').add(t + b, k, d, vel_l)
            dyn('cb_l', -.02)
        # --- Chor (Epic Choir, Tenor/Bass) und große Streicher (Epic Strings), nur im Hybrid-Stil ---
        if hyb and has_bass:
            if .3 <= em < .8 and role != 'pre':
                for b, k, d in bl:
                    sc.tr('chm', 'syn').add(t + b, k + 12 if k + 12 >= 40 else k + 24, d, .35 + .4 * em)
                put_line('chm', lines[0], .35 + .4 * em)
                sc.tracks['chm'].kind = 'syn'
            if em >= .8:
                for b, k, d in bl:
                    sc.tr('cha', 'syn').add(t + b, k + 12 if k + 12 >= 40 else k + 24, d, .5 + .4 * em)
                for b, k, d in lines[0] + lines[1]:
                    sc.tr('cha', 'syn').add(t + b, k if k <= 67 else k - 12, d, .5 + .4 * em)
                for b, k, d in lines[1] + lines[2] + lines[3]:
                    sc.tr('eps', 'syn').add(t + b, k, d, .55 + .4 * em)
        # --- Holz färbt die Mitte (Klarinette auf der Altstimme, Fagott auf dem Bass) ---
        # (Holzbläser spielen keine Akkordstimmen mehr – mit Discover klingt das orgelhaft; sie färben nur Melodien)
        # --- Ostinati ---
        if has_bass and em >= .35 and not sec.get('noost'):
            step = .5
            j = 0
            for b, k, d in bl:
                for s in range(int(round(d / step))):
                    a = ost[j % len(ost)]
                    j += 1
                    if a > 0:
                        sc.tr('vc_s', 'short').add(t + b + s * step, k + 12 if k < 43 else k, step, min(1, (.35 + .55 * em) * a))
                        if em >= .55:
                            sc.tr('cb_s', 'short').add(t + b + s * step, k, step, min(1, (.3 + .5 * em) * a))
        if em >= .62 and not sec.get('noost') and not hyb:
            # Violinen-Ostinato auf Akkordtönen (Sop/Top-Lage), Achtel
            for i, (vo, d) in enumerate(zip(voc, durs)):
                b0 = sum(durs[:i])
                ks = [vo[1], vo[2], vo[3], vo[2] + 12 if vo[2] + 12 <= 86 else vo[1]]
                for s in range(int(d * 2)):
                    idx = arp[s % len(arp)] % len(ks)
                    sc.tr('vln2_s', 'short').add(t + b0 + s * .5, ks[idx], .5, min(1, (.3 + .5 * em) * (1 if s % 4 == 0 else .75)))
        # --- Blech ---
        # Blech nur als weiche Füllung unter den Streichern, nie offen
        if em >= .6 and 'hn_l' not in lead_names:
            put_line('hn_l', lines[1], .5)
            put_line('hn_l', lines[2], .5)
            dyn('hn_l', -.25 if not hyb else -.35)
        if em >= .82 and has_bass and 'tbn_l' not in lead_names:
            put_line('tbn_l', lines[0], .55)
            dyn('tbn_l', -.3)
        # --- Pauken ---
        if has_bass and em >= .6:
            for b, k, d in bl[::2]:
                kk = k
                while kk < 40:
                    kk += 12
                sc.tr('timp', 'perc').add(t + b, kk, 1, .4 + .4 * em)
        # --- Harfe in leisen und schwebenden Abschnitten ---
        if role in ('drop', 'intro', 'coda') or sec.get('harp'):
            for i, (vo, d) in enumerate(zip(voc, durs)):
                b0 = sum(durs[:i])
                ks = vo + [vo[2] + 12]
                for s, idx in enumerate([0, 1, 2, 3, 4, 3][:int(d * 1.5)]):
                    sc.tr('harp', 'harp').add(t + b0 + s * (2 / 3), ks[idx], 2, .45 + .2 * em)
        # --- Pre: Paukenwirbel zum Schluss, Atemzug ---
        if role == 'pre':
            sc.tr('timp', 'perc').add(t + L - meter, prev_bass + 12 if prev_bass < 40 else prev_bass, meter, .7)
            sc.markers.append((t + L - meter, 'roll'))
            sc.synth.append(dict(type='riser', beat=t, dur=L))
        # --- Thema ---
        if theme:
            th, ttr = (theme, 0) if isinstance(theme, str) else theme
            notes, ln = mel(sp['theme'][th], ttr)
            if ln > L + .01:
                raise ValueError(f"{sp['id']}: Thema {th} ({ln}) länger als Abschnitt ({L})")
            for name, trn in lead:
                leads.append((t, t + L, name))
                kind = 'long'
                trn = fit(name, notes, trn)
                for b, k, d, w in notes:
                    sc.tr(name, kind).add(t + b, k + trn, d, min(1, (.55 + .3 * em) * w))
                sc.dyn(name, t, t + L, min(1, .3 + .65 * e0), min(1, .3 + .65 * e1), swell=.12, period=meter * 2)
        # --- Synth-Schichten ---
        for i, (vo, d) in enumerate(zip(voc, durs)):
            b0 = t + sum(durs[:i])
            lv = .5 + .5 * em if role != 'drop' else .6
            sc.synth.append(dict(type='pad', beat=b0, dur=d, keys=[vo[0] - 12] + vo,
                                 fc=[300 + 1800 * e0, 300 + 1800 * e1], lvl=round(lv, 2)))
            if em >= .2 or role == 'intro':
                ks = [vo[1] + 12, vo[2] + 12, vo[3] + 12, vo[2] + 24] if role == 'drop' else [vo[1], vo[2], vo[3], vo[2] + 12]
                pat = ARP[sp.get('arp', 'wave')]
                rate = sp.get('arp_rate', .5)
                steps = int(round(d / rate))
                for s in range(steps):
                    sc.synth.append(dict(type='arp', beat=b0 + s * rate, key=ks[pat[s % len(pat)] % 4],
                                         vel=round((.35 + .35 * em) * (1 if s % 4 == 0 else .7), 2),
                                         fc=round(350 + 2200 * em, 0)))
        if has_bass and hyb and em >= .25:
            # pulsierender Synth-Bass in Achteln (das Fundament der Vorbilder)
            for b, k, d in bl:
                for s8 in range(int(round(d * 2))):
                    acc = 1.0 if s8 % 2 == 0 else .72
                    sc.synth.append(dict(type='bass', beat=t + b + s8 * .5, key=k, dur=.42, fc=round(160 + 420 * em * acc, 0),
                                         lvl=round((.55 + .45 * em) * acc, 2)))
        elif has_bass:
            for b, k, d in bl:
                sc.synth.append(dict(type='bass', beat=t + b, key=k, dur=d, fc=round(140 + 300 * em, 0), lvl=round(.5 + .5 * em, 2)))
            if em >= .55:
                for b in range(0, int(L), meter if meter == 3 else 2):
                    sc.synth.append(dict(type='thump', beat=t + b, vel=round(.5 + .5 * em, 2) * (1 if b % 4 == 0 else .7)))
        sc.markers.append((t, f"{role}:{sec['prog']}"))
        t += L
        if role == 'pre':
            br = round(1.3 * bps, 2)
            sc.duck.append((t, t + br))
            t += br
    # Schlussakkord
    end = sp.get('end')
    if end:
        voc = voice_progression([end], 4, start=prev_voc)[0]
        _, _, b = chord(end)
        bk = prev_bass
        L = meter * 3
        for name, k in (('vc_l', voc[0]), ('vla_l', voc[1]), ('vln2_l', voc[2]), ('vln1_l', voc[3])):
            sc.tr(name, 'long').add(t, k, L, .45)
            sc.dyn(name, t, t + L, .35, .05)
        cands = [k for k in range(28, 51) if k % 12 == b]
        bk = min(cands, key=lambda c: abs(c - (bk or 36)))
        sc.tr('cb_l', 'long').add(t, bk, L, .45)
        sc.dyn('cb_l', t, t + L, .35, .05)
        sc.synth.append(dict(type='pad', beat=t, dur=L + 4, keys=[voc[0] - 12] + voc, fc=[600, 200], lvl=.6))
        sc.synth.append(dict(type='bass', beat=t, key=bk, dur=L, fc=120, lvl=.5))
        t += L + 4
    sc.length = t
    sc.fixed = declash(sc, leads)
    if sp.get('style') == 'hybrid':
        # Synth-Schichten zusätzlich als MIDI (für Splice INSTRUMENT: Ethereal Pads, Bass Synths, Marimba)
        for e in sc.synth:
            if e['type'] == 'pad':
                for k in e['keys']:
                    sc.tr('pad', 'syn').add(e['beat'], k, e['dur'], min(1, .3 + .5 * e['lvl']))
            elif e['type'] == 'bass':
                sc.tr('bass', 'syn').add(e['beat'], e['key'], e['dur'], min(1, .35 + .55 * e['lvl']))
            elif e['type'] == 'arp':
                sc.tr('arp', 'syn').add(e['beat'], e['key'], .24, min(1, e['vel'] * 1.1))
    return sc


def build(specs, outdir, only=None):
    res = []
    for sp in specs:
        if only and sp['id'] not in only:
            continue
        sc = arrange(sp)
        info = sc.export_midi(os.path.join(outdir, sp['id']))
        for name, inf in info.items():
            lo, hi = RANGE.get(name.split('_')[0], (0, 127))
            if inf['range'] and (inf['range'][0] < lo or inf['range'][1] > hi):
                print(f"   Umfang {sp['id']}/{name}: {inf['range']} (spielbar {lo}–{hi})")
        iss = check(sc)
        res.append(dict(id=sp['id'], title=sp['title'], min=round(sc.length * 60 / sp['bpm'] / 60, 2), tracks=len(info), clashes=len(iss)))
        print(f"{sp['id']:14s} {sc.length * 60 / sp['bpm']:6.0f} s  Spuren {len(info):2d}  Reibungen {len(iss)}")
    return res


if __name__ == '__main__':
    from pieces import SPECS
    out = sys.argv[1]
    r = build(SPECS, out, set(sys.argv[2:]) or None)
    with open(os.path.join(out, 'index.json'), 'w') as f:
        json.dump(r, f, ensure_ascii=False, indent=1)

