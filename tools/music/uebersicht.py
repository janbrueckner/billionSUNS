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
# datei: „app“ = MP3 aus der App, sonst Name im Hörproben-Ordner. stand: probe | app
STUECKE = [
    dict(id='drift', titel='Drift', fassung='Fassung 2, seit Version 1.32', stimmung='Schwebend, weit, geheimnisvoll. Lange ruhig, drei dramatische Stellen.',
         instrumente='Dunkler Synthesizer-Grund, Synthesizer-Flächen, Marimba, Klangschale, Metallophon, Filzklavier, rückwärts gespieltes Klavier, Glas, leises Klopfen, Bass, wenige hohe Streicher, Frauenchor',
         neu='Jetzt in der App. Cello entfernt, weil es billig klang. Der Frauenchor singt ab 17:08 und noch einmal ganz am Ende.',
         marken=[['6:05', 'Abbruch'], ['12:34', 'Öffnung'], ['17:08', 'Chor']]),
    dict(id='erde', titel='Erde', fassung='Fassung 7, seit Version 1.33', stimmung='Ruhig und geheimnisvoll, öffnet sich warm und löst sich wieder auf.',
         instrumente='Dunkler Synthesizer-Grund, Synthesizer-Flächen, Marimba, Klangschale, Metallophon, Filzklavier, rückwärts gespieltes Klavier, Harfe, Glas, leises Klopfen, Bass, gedämpfte Streicher, Cello',
         neu='Jetzt in der App. Neues Cello: echte Phrasen einer Cellistin, sparsam als lange, atmende Töne. Es spielt bis zum letzten Ton.',
         marken=[['1:54', 'Schöner Teil'], ['3:04', 'Cello'], ['3:33', 'Cello führt']]),
    dict(id='station', titel='Ferne Station', fassung='Fassung 1, seit Version 1.34', stimmung='Einsam und weit weg. Jemand ruft, lange kommt nichts, dann doch eine Antwort.',
         instrumente='Funksignal, Cello, Metallophon als ferne Glocke, Klavierflächen, rauschig gestrichene Streicher, Summchor, leise Mechanik, Glas, tiefer Grundton, wenige hohe Streicher',
         neu='Jetzt in der App. Komplett neu komponiert und von 3:01 auf 8:28 verlängert. Ein Signal ruft in unregelmäßigen Abständen, das Cello spielt echte kleine Melodien.',
         marken=[['1:24', 'Cello'], ['4:09', 'Signal verstummt'], ['5:24', 'Antwort']]),
    dict(id='heliopause', titel='Heliopause', fassung='Fassung 1, seit Version 1.34', stimmung='Gewaltig und dunkel, in langen Wellen. Nach der Grenze ganz weit und hell.',
         instrumente='Sonnenwind (Rauschen), dunkler Synthesizer-Grund, sehr tiefes Cello, rauschig gestrichene Streicher, Klangschale, tiefe Schläge, Frauenchor, hohe Streicher, Synthesizer-Flächen',
         neu='Jetzt in der App. Komplett neu komponiert und von 3:18 auf 9:11 verlängert. Kein Muster, kein Klavier: Alles bewegt sich in Wellen, bis es an der Grenze abreißt.',
         marken=[['1:17', 'Cello'], ['4:24', 'Sturm'], ['5:44', 'Dahinter']]),
    dict(id='europa', titel='Dämmerung auf Europa', fassung='Fassung 1, seit Version 1.34', stimmung='Kalt und gläsern, wird langsam hell. Ein einziger langer Sonnenaufgang.',
         instrumente='Gläserne Geigen-Obertöne, Harfe, knackendes Eis, tiefes Cello, hohe Geigenrufe, Klangschale, Streicher, Frauenchor, Synthesizer-Flächen',
         neu='Jetzt in der App. Komplett neu komponiert und von 2:44 auf 8:43 verlängert. Die Harfe beginnt mit einzelnen Tropfen und fließt immer dichter, der Chor kommt erst mit der Sonne.',
         marken=[['0:33', 'Cello'], ['3:19', 'Blaues Licht'], ['5:14', 'Sonne']]),
    dict(id='erdlicht', titel='Erdlicht', fassung='Fassung 1, seit Version 1.34', stimmung='Warm, klein und nah. Wie ein Lied ohne Worte.',
         instrumente='Filzklavier aus nächster Nähe, Gitarre, Cello, gedämpfte Streicher, wenige Geigen-Obertöne',
         neu='Jetzt in der App. Komplett neu komponiert und von 2:54 auf 7:02 verlängert. Das Klavier spielt frei im Tempo, das Cello singt die zweite Stimme.',
         marken=[['1:45', 'Cello'], ['3:30', 'Gitarre allein'], ['4:15', 'Weiter Teil']]),
    dict(id='zwerg', titel='Weißer Zwerg', fassung='Fassung 1, seit Version 1.34', stimmung='Ernst und langsam im Dreiertakt, kommt am Ende in Dur an.',
         instrumente='Harfe, Cello (zeitweise zwei), gedämpfte Streicher, Geigen, Frauenchor, Synthesizer-Flächen, tiefe Schläge',
         neu='Jetzt in der App. Komplett neu komponiert und von 3:08 auf 7:27 verlängert. Dieselbe Basslinie läuft zehnmal, jede Runde bringt eine neue Stimme.',
         marken=[['1:27', 'Cello'], ['3:38', 'Zwei Celli'], ['4:22', 'Ohne Bass'], ['5:05', 'Dur']]),
    dict(id='lichtminuten', titel='Lichtminuten', fassung='Fassung 1, seit Version 1.36', stimmung='Hell und immer in Bewegung. Eine Reise mit dem Licht.',
         instrumente='Gezupfte Streicher, Marimba, Filzklavier, Metallophon, Cello, Streicher, Summchor, tiefer Grundton',
         neu='Jetzt in der App. Komplett neu komponiert und von 2:42 auf 8:37 verlängert. Der Weg dauert so lange wie der des Lichts von der Sonne zur Erde. Das Echo kommt immer später zurück.',
         marken=[['3:13', 'Merkur'], ['6:01', 'Venus'], ['8:19', 'Erde']]),
    dict(id='orbit', titel='Langsamer Orbit', fassung='Fassung 1, seit Version 1.36', stimmung='Schwerelos, ohne Takt und ohne Ziel. Alles kreist.',
         instrumente='Streicher, Geigen-Obertöne, Summchor, Frauenchor, Metallophon, Gitarre, Filzklavier, Cello, Klangschale, tiefer Grundton',
         neu='Jetzt in der App. Komplett neu komponiert und von 2:32 auf 9:46 verlängert. Jede Stimme hat eine eigene Umlaufzeit und wandert hörbar im Kreis.',
         marken=[['1:14', 'Cello'], ['4:32', 'Färbt sich um'], ['6:08', 'Am dichtesten']]),
    dict(id='welt', titel='Kleine Welt', datei='welt_2.mp3', stand='probe', fassung='Fassung 2, in der App noch Fassung 1', stimmung='Zärtlich und wiegend, mit einer stillen Nacht. Am Ende geborgen.',
         instrumente='Filzklavier aus nächster Nähe, Cello. Acoustic Shadows: Go Easy, Dark Dream, Jasmine, ferne Trompete und Posaune. Dazu gesummter Chor, Klavier-Fläche, ein Hauch Wind',
         neu='Hörprobe, noch nicht in der App. Komplett neu: keine Glocken, keine Spieldose, nichts Gezupftes. Ein Planet, den man in einer Minute umrundet, sechsmal derselbe Weg in anderem Licht.',
         marken=[['1:00', 'Tag'], ['2:00', 'Cello antwortet'], ['3:00', 'Nacht'], ['4:00', 'Heimweg'], ['5:00', 'Abend']]),
    dict(id='sternwarte', titel='Sternwarte', fassung='Fassung 1, seit Version 1.36', stimmung='Nächtlich, still, staunend. Echte Sterne spielen die Melodie.',
         instrumente='Filzklavier, Metallophon, Gitarre, Marimba, Cello, Frauenchor, Streicher, Sinusglocken für schwache Sterne, tiefer Grundton',
         neu='Jetzt in der App. Komplett neu komponiert und von 2:41 auf 8:43 verlängert. Der Himmel über Berlin in der Silvesternacht 2026 spielt die Töne: Höhe, Helligkeit und Farbe der Sterne bestimmen den Klang.',
         marken=[['2:57', 'Aldebaran'], ['3:49', 'Beteigeuze'], ['4:16', 'Mitternacht'], ['4:23', 'Sirius']]),
    dict(id='leuchtfeuer', titel='Leuchtfeuer', fassung='Fassung 1, seit Version 1.36', stimmung='Hoffnungsvoll, mit weichem Puls. Ein Licht kommt näher.',
         instrumente='Gitarre mit Echo, Synthesizer-Flächen, Streicher, Frauenchor, Cello, Filzklavier als Bass, leises Klopfen, Metallophon, Rauschen',
         neu='Jetzt in der App. Komplett neu komponiert und von 2:37 auf 7:20 verlängert. Alle acht Schläge streicht ein Lichtkegel von einer Seite zur anderen.',
         marken=[['1:16', 'Puls'], ['4:13', 'Nebel'], ['4:51', 'Hafen']]),
    dict(id='pulsar', titel='Pulsar', fassung='Neu, Fassung 1, seit Version 1.36', stimmung='Dunkel, geheimnisvoll und präzise. Rein elektronisch.',
         instrumente='Nur Synthesizer: Radiopuls, Bass, zwei Sequenzen, Flächen, künstliche Stimmen, gleitender Leitton, Glocken, Knistern',
         neu='Jetzt in der App. Ganz neues Stück ohne eine einzige Aufnahme. Der Grundschlag ist die Drehung des Pulsars B0329+54, einmal alle 0,71 Sekunden.',
         marken=[['1:54', 'Alles läuft'], ['3:26', 'Stille'], ['4:57', 'Weite'], ['7:03', 'Wird langsamer']]),
    dict(id='horizont', titel='Ereignishorizont', fassung='Neu, Fassung 1, seit Version 1.42', stimmung='Ruhig, dunkel und weit, mit einem stetigen Sog nach unten. Am Ende hell.',
         instrumente='Acoustic Shadows: Northern Sky, Dark Dream, Jasmine, ferne Trompete, Posaune, Shepard-Ton, Glocken, Triangel, Becken. Dazu Marimba, Filzklavier, Klangschale, tiefer Grundton',
         neu='Jetzt in der App. Ein Ruf fällt in ein Schwarzes Loch und kommt immer langsamer und dunkler an, die Marimba kreist immer schneller. Hinter dem Horizont läuft alles rückwärts.',
         marken=[['0:40', 'Erster Ruf'], ['4:22', 'Der Fall'], ['5:12', 'Horizont'], ['7:37', 'Letzter Ruf']]),
    dict(id='resonanz', titel='Resonanz', fassung='Neu, Fassung 1, seit Version 1.50', stimmung='Ruhig, kreisend und nachdenklich, mit zwei starken Höhepunkten. Am Ende versöhnlich in Dur.',
         instrumente='Filzklavier aus nächster Nähe, im Raum und rückwärts. Acoustic Shadows: ferne Trompete, Posaune, Dark Dream, Jasmine, Glocken, Triangel, Becken. Dazu Klavier-Fläche, tiefer Grundton, weicher Schlag',
         neu='Jetzt in der App. Klavierstück im Geist des Minimalismus: Die Hände spielen drei gegen zwei wie die Umlaufbahnen von Neptun und Pluto, dann vier gegen drei und Fünfergruppen.',
         marken=[['0:26', 'Muster beginnt'], ['2:20', 'Erster Höhepunkt'], ['5:31', 'Großer Höhepunkt'], ['6:15', 'Nur Klavier']]),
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
