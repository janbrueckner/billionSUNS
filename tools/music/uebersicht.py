"""billionSUNS – Übersicht aller Stücke zum Abspielen. Nach JEDER Komposition oder neuen Fassung aktualisieren.

  python3 uebersicht.py <hoerproben-ordner> <ziel-ordner>

Schreibt <ziel>/index.html und legt die MP3s nach <ziel>/musik/. Länge und Lautstärkekurve werden aus den MP3s
gemessen, der Rest steht in STUECKE. Neue Fassung: Eintrag dort ändern, Skript starten, Seite öffnen und den
bestehenden Artifact mit denselben Pfaden aktualisieren (nur geänderte Dateien).
"""
import datetime
import json
import os
import shutil
import sys

import numpy as np
import soundfile as sf

HIER = os.path.dirname(os.path.abspath(__file__))
APP = os.path.join(HIER, '../../music')
V123 = 'Klavier entfernt. Weiche Synthesizer-Muster und Harfe bringen jetzt die Bewegung.'
# datei: „app“ = MP3 aus der App, sonst Name im Hörproben-Ordner. stand: probe | app
STUECKE = [
    dict(id='drift', titel='Drift', fassung='Fassung 2, seit Version 1.32', stimmung='Schwebend, weit, geheimnisvoll. Lange ruhig, drei dramatische Stellen.',
         instrumente='Dunkler Synthesizer-Grund, Synthesizer-Flächen, Marimba, Klangschale, Metallophon, Filzklavier, rückwärts gespieltes Klavier, Glas, leises Klopfen, Bass, wenige hohe Streicher, Frauenchor',
         neu='Jetzt in der App. Cello entfernt, weil es billig klang. Der Frauenchor singt ab 17:08 und noch einmal ganz am Ende.',
         marken=[['6:05', 'Abbruch'], ['12:34', 'Öffnung'], ['17:08', 'Chor']]),
    dict(id='erde', titel='Erde, Cello A', datei='erde_7a.mp3', stand='probe', fassung='Fassung 7', stimmung='Ruhig und geheimnisvoll, öffnet sich warm und löst sich wieder auf.',
         instrumente='Dunkler Synthesizer-Grund, Synthesizer-Flächen, Marimba, Klangschale, Metallophon, Filzklavier, rückwärts gespieltes Klavier, Harfe, Glas, leises Klopfen, Bass, gedämpfte Streicher, Cello',
         neu='Neues Cello: echte Phrasen einer Cellistin, sparsam als lange, atmende Töne. Es spielt bis zum letzten Ton.',
         marken=[['1:54', 'Schöner Teil'], ['3:04', 'Cello'], ['3:33', 'Cello führt']]),
    dict(id='erde_b', titel='Erde, Cello B', datei='erde_7b.mp3', stand='probe', fassung='Fassung 7', stimmung='Ruhig und geheimnisvoll, öffnet sich warm und löst sich wieder auf.',
         instrumente='Dunkler Synthesizer-Grund, Synthesizer-Flächen, Marimba, Klangschale, Metallophon, Filzklavier, rückwärts gespieltes Klavier, Harfe, Glas, leises Klopfen, Bass, gedämpfte Streicher, sehr leise gestrichenes Cello',
         neu='Neues Cello: weich gestrichene Einzeltöne mit der bisherigen Melodie.',
         marken=[['1:54', 'Schöner Teil'], ['3:04', 'Cello'], ['3:33', 'Cello führt']]),
    dict(id='lichtminuten', titel='Lichtminuten', fassung='App-Version 1.23', stimmung='Hell und weit, langsam aufblühend.',
         instrumente='Synthesizer-Muster, Harfe, Streicher, Chor, Altflöte, Horn, Weingläser, Gong, Becken und Pauke', neu=V123),
    dict(id='station', titel='Ferne Station', fassung='App-Version 1.16', stimmung='Dunkel, einsam, fern.',
         instrumente='Tiefer Dauerton, Streicher, Englischhorn, Chor, Hörner, Weingläser, Gong, Becken und Pauke', neu='Als filmische Klanglandschaft neu produziert, seitdem unverändert.', cello='als Solo'),
    dict(id='orbit', titel='Langsamer Orbit', fassung='App-Version 1.16', stimmung='Schwerelos und gleichmäßig kreisend.',
         instrumente='Glockenspielartige Klänge, Streicher, Flöte, Solo-Violine, Chor, Hörner, Weingläser, Becken', neu='Als filmische Klanglandschaft neu produziert, seitdem unverändert.'),
    dict(id='heliopause', titel='Heliopause', fassung='App-Version 1.23', stimmung='Gewaltig und düster, sehr langsam.',
         instrumente='Tiefer Dauerton, Streicher, Chor, Hörner, Gong, Becken und Pauke', neu=V123, cello='als Solo'),
    dict(id='welt', titel='Kleine Welt', fassung='App-Version 1.23', stimmung='Freundlich, leicht, verspielt.',
         instrumente='Harfe, Oboe, Klarinette, Flöte, Streicher, leiser Chor, Weingläser', neu=V123),
    dict(id='europa', titel='Dämmerung auf Europa', fassung='App-Version 1.23', stimmung='Kühl und erhaben, mit großer Steigerung.',
         instrumente='Synthesizer-Muster, Harfe, Streicher, Oboe, Flöte, Chor, Hörner, Weingläser, Gong, Becken und Pauke', neu=V123, cello='als Solo'),
    dict(id='erdlicht', titel='Erdlicht', fassung='App-Version 1.23', stimmung='Warm und sanft, ein wenig wehmütig.',
         instrumente='Synthesizer-Muster, Harfe, Streicher, Flöte, Altflöte, Horn, Chor, Weingläser', neu=V123, cello='als Solo'),
    dict(id='sternwarte', titel='Sternwarte', fassung='App-Version 1.23', stimmung='Nächtlich, still, staunend.',
         instrumente='Tiefer Dauerton, Harfe, Synthesizer-Muster, Englischhorn, Altflöte, Streicher, Chor, Hörner, Weingläser, Gong, Becken', neu=V123),
    dict(id='zwerg', titel='Weißer Zwerg', fassung='App-Version 1.23', stimmung='Ernst und schwer, am Ende hell und offen.',
         instrumente='Streicher, Synthesizer-Flächen, Chor, Hörner, Bass, Weingläser, Gong, Becken und Pauke', neu=V123, cello='als Solo'),
    dict(id='leuchtfeuer', titel='Leuchtfeuer', fassung='App-Version 1.23', stimmung='Freundlich, hoffnungsvoll, warm.',
         instrumente='Harfe, Klarinette, Flöte, Oboe, Streicher, leiser Chor, Weingläser', neu=V123),
]


def messen(p, n=150):
    """Länge und Lautstärkekurve (0–100) in n Schritten."""
    with sf.SoundFile(p) as f:
        dauer, sr = len(f) / f.samplerate, f.samplerate
        e = [np.sqrt((b.astype(np.float64) ** 2).mean()) for b in f.blocks(max(1, len(f) // n), dtype='float32', fill_value=0)][:n]
    db = 20 * np.log10(np.array(e) + 1e-6)
    return round(dauer, 1), [int(v) for v in np.clip((db - db.max() + 24) / 24 * 100, 4, 100)]


def main(proben, ziel):
    os.makedirs(os.path.join(ziel, 'musik'), exist_ok=True)
    daten = []
    for s in STUECKE:
        s = dict(dict(stand='app', marken=[], cello=''), **s)
        quelle = os.path.join(proben, s.pop('datei')) if 'datei' in s else os.path.join(APP, s['id'] + '.mp3')
        p = os.path.join(ziel, 'musik', s['id'] + '.mp3')
        if not os.path.exists(p) or open(p, 'rb').read() != open(quelle, 'rb').read():
            shutil.copyfile(quelle, p)
            print('neu:', p)
        s['dauer'], s['kurve'] = messen(p)
        daten.append(s)
    html = open(os.path.join(HIER, 'uebersicht.html'), encoding='utf-8').read()
    html = html.replace('/*DATEN*/[]', json.dumps(daten, ensure_ascii=False)).replace('{{STAND}}', datetime.date.today().strftime('%d.%m.%Y'))
    open(os.path.join(ziel, 'index.html'), 'w', encoding='utf-8').write(html)
    for s in daten:
        print(f"{s['titel']:22} {int(s['dauer']) // 60}:{int(s['dauer']) % 60:02d}  {s['fassung']}")


if __name__ == '__main__':
    main(*sys.argv[1:3])
