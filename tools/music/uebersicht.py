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
    dict(id='station', titel='Ferne Station', fassung='Fassung 2', stand='probe', datei='station_2.mp3', stimmung='Einsam und weit weg. Jemand ruft, lange kommt nichts, dann doch eine Antwort.',
         instrumente='Funksignal, Cello, Filzklavier, Cinematic Pads, ferne Posaune und Trompete, Summchor, Rauschen, tiefer Grundton',
         neu='Ohne Metallophon, Klopfen und Glas. Eine Posaune sucht im Dunkeln, und wenn die Antwort kommt, antwortet eine Trompete mit.',
         marken=[['1:24', 'Cello'], ['4:09', 'Signal verstummt'], ['5:26', 'Antwort'], ['7:21', 'Heimweg']]),
    dict(id='heliopause', titel='Heliopause', fassung='Fassung 2', stand='probe', datei='heliopause_2.mp3', stimmung='Gewaltig und dunkel, in langen Wellen. Nach der Grenze ganz weit und hell.',
         instrumente='Sonnenwind (Rauschen), dunkler Synthesizer-Grund, Cinematic Pads, Posaunen auf den Wellenkämmen, sehr tiefes Cello, Frauenchor, Filzklavier, ferne Trompete',
         neu='Ohne Klangschale und Konservenstreicher. Hinter der Grenze kommt zum ersten Mal ein Klavier.',
         marken=[['1:17', 'Cello'], ['4:24', 'Sturm'], ['5:36', 'Grenze'], ['5:44', 'Dahinter']]),
    dict(id='europa', titel='Dämmerung auf Europa', fassung='Fassung 2', stand='probe', datei='europa_2.mp3', stimmung='Kalt und klar, wird langsam hell. Ein einziger langer Sonnenaufgang.',
         instrumente='Cinematic Pads als Eis und Licht, fernes Filzklavier, knackendes Eis, tiefes Cello, Go Easy, ferne Trompete und Posaune, Frauenchor',
         neu='Klavier statt Harfe, ohne Klangschale und schrille Geigen. Erst einzelne Tropfen, dann ein Rinnsal, in der Sonne ein Strömen.',
         marken=[['0:33', 'Cello'], ['1:39', 'Es taut'], ['3:18', 'Blaues Licht'], ['5:14', 'Sonne']]),
    dict(id='erdlicht', titel='Erdlicht', fassung='Fassung 2', stand='probe', datei='erdlicht_2.mp3', stimmung='Warm, klein und nah. Wie ein Lied ohne Worte.',
         instrumente='Filzklavier aus nächster Nähe, Cello, weiche Streicherfläche, ein Hauch Chor, einmal eine ferne Trompete',
         neu='Ohne Gitarre und Konservenstreicher. Fast nur Klavier und Cello, in der Mitte ist das Klavier ganz allein.',
         marken=[['1:45', 'Cello'], ['3:30', 'Klavier allein'], ['4:15', 'Weiter Teil'], ['5:30', 'Zurück']]),
    dict(id='zwerg', titel='Weißer Zwerg', fassung='Fassung 2', stand='probe', datei='zwerg_2.mp3', stimmung='Ernst und langsam im Dreiertakt, kommt am Ende in Dur an.',
         instrumente='Filzklavier nah und fern, Cello (zeitweise zwei), Go Easy, Cinematic Pads, dunkle Posaunen, Trompete, Summchor, Frauenchor',
         neu='Klavier statt Harfe, keine Konservenstreicher mehr. Dieselbe Basslinie läuft zehnmal, jede Runde bringt eine neue Stimme.',
         marken=[['1:27', 'Cello'], ['2:55', 'Klavierlied'], ['4:21', 'Ohne Bass'], ['5:05', 'Dur'], ['5:49', 'Höhepunkt']]),
    dict(id='lichtminuten', titel='Lichtminuten', fassung='Fassung 2', stand='probe', datei='lichtminuten_2.mp3', stimmung='Hell und immer in Bewegung, mit weiter Melodie. Eine Reise mit dem Licht.',
         instrumente='Filzklavier nah und fern, Go Easy als weiches Laufmuster, Cello, Cinematic Pads, ferne Trompete und Posaune, Summchor, tiefer Grundton',
         neu='Keine gezupften Streicher, keine Marimba, kein Metallophon mehr. Das Klavier singt jetzt eine richtige Melodie, das Echo kommt weiter immer später zurück.',
         marken=[['1:21', 'Cello'], ['3:12', 'Merkur'], ['6:00', 'Venus'], ['8:18', 'Erde']]),
    dict(id='orbit', titel='Langsamer Orbit', fassung='Fassung 2', stand='probe', datei='orbit_2.mp3', stimmung='Schwerelos, ohne Takt und ohne Ziel. Alles kreist.',
         instrumente='Drei Filzklaviere, Cello, Cinematic Pads, Dark Dream, ferne Trompete und Posaune, Summchor, Frauenchor, tiefer Grundton',
         neu='Ohne Metallophon, Gitarre, Klangschale und Konservenstreicher. Zwölf Stimmen kreisen mit eigenen Umlaufzeiten um dich herum.',
         marken=[['1:14', 'Cello'], ['4:32', 'Färbt sich um'], ['6:08', 'Am dichtesten']]),
    dict(id='welt', titel='Kleine Welt', fassung='Fassung 2, seit Version 1.54', stimmung='Zärtlich und wiegend, mit einer stillen Nacht. Am Ende geborgen.',
         instrumente='Filzklavier aus nächster Nähe, Cello. Acoustic Shadows: Go Easy, Dark Dream, Jasmine, ferne Trompete und Posaune. Dazu gesummter Chor, Klavier-Fläche, ein Hauch Wind',
         neu='Jetzt in der App. Komplett neu: keine Glocken, keine Spieldose, nichts Gezupftes. Ein Planet, den man in einer Minute umrundet, sechsmal derselbe Weg in anderem Licht.',
         marken=[['1:00', 'Tag'], ['2:00', 'Cello antwortet'], ['3:00', 'Nacht'], ['4:00', 'Heimweg'], ['5:00', 'Abend']]),
    dict(id='sternwarte', titel='Sternwarte', fassung='Fassung 2', stand='probe', datei='sternwarte_2.mp3', stimmung='Nächtlich, still, staunend. Echte Sterne spielen die Töne.',
         instrumente='Filzklavier nah und fern, Go Easy, ferne Trompete und Posaune für rote Riesen, Cello, Cinematic Pads, Frauenchor, atmende Sinustöne für schwache Sterne',
         neu='Ohne Metallophon, Gitarre, Marimba und Glöckchen. Rote Riesen wie Aldebaran sind jetzt ferne Bläser, die genau beim Durchgang am stärksten sind.',
         marken=[['2:57', 'Aldebaran'], ['3:49', 'Beteigeuze'], ['4:16', 'Mitternacht'], ['4:22', 'Sirius']]),
    dict(id='leuchtfeuer', titel='Leuchtfeuer', fassung='Fassung 2', stand='probe', datei='leuchtfeuer_2.mp3', stimmung='Hoffnungsvoll und weit. Ein Licht kommt näher.',
         instrumente='Cinematic Pads, ferne Trompeten und Posaune als Lichtkegel, Go Easy, Filzklavier, Cello, Frauenchor, Meeresrauschen',
         neu='Ohne Metallophon, Gitarre und Klopfen. Alle zehn Sekunden streicht ein Lichtkegel aus echten Bläsern vorbei, im Nebel ist er weg.',
         marken=[['1:00', 'Cello und Puls'], ['4:00', 'Nebel'], ['4:50', 'Hafen']]),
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
