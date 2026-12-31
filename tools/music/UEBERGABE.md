# Übergabe Musik – lokale Session auf dem Mac

Diese Datei ist für die nächste Session, die direkt auf Jans Mac läuft. Lies sie vollständig, bevor du anfängst. Antworte auf Deutsch, kurz und direkt. Jan möchte, dass du alles selbst machst: ändern, rendern, mischen, testen, committen und auf main pushen.

## Rahmen

- **Projekt:** billionSUNS, eine PWA. Repository `janbrueckner/sternenhimmel`, Branch `main`, veröffentlicht über GitHub Pages.
- **Parallele Sessions:** „Layout“ und „Funktionen“ arbeiten im selben Repository. Fasse deren Bereiche nur an, wenn die Musik es braucht.
- **Vor jedem Commit:** `git fetch origin main && git rebase origin/main`. Nie force-pushen.
- **Veröffentlichen:** Versionsnummer an zwei Stellen erhöhen, `APP_VERSION` in `js/app.js` und `V` in `sw.js`. Gilt nur, wenn sich die App ändert, also z. B. bei neuen MP3s. Für reine Werkzeugänderungen nicht nötig.
- **Commit-Autor:** `git -c user.name=Claude -c user.email=noreply@anthropic.com commit`.
- **Das Schiffsbrummen** (Klasse `Hum` in `js/music.js`) darf klanglich NICHT verändert werden.
- **Pegel:** `HUM=.08`, `MASTER=1.3`, `MUSIC=.9`. Die Musikdateien liegen bei −18 LUFS.

## Werkzeuge (tools/music)

| Datei | Zweck |
|---|---|
| `pieces.py` | Beschreibung der 14 Stücke: Akkordfolgen, Themen, Form, Leitmotive (Erde, Sonne, Mond, Pluto) |
| `score.py`, `compose.py` | Arrangeur. Erzeugt `midi/<stück>/<spur>.mid` und `score.json`. Aufruf: `python3 compose.py midi <stück>` |
| `mac/AURender.swift` | Spielt MIDI-Spuren offline mit AU-Plugins ab. Bauen mit `mac/build.sh` |
| `produce.py` | Mischt Orchester und Elektronik, mastert auf −18 LUFS und schreibt MP3 |

**Ablauf für ein Stück** (Beispiel erde, im Ordner `tools/music`):

```
python3 compose.py midi erde
cd mac
./aurender batch "BBC Symphony Orchestra" zust ../midi/erde wav/erde --wait 15 --set 30=0.3
./aurender batch "Splice INSTRUMENT" zust_si ../midi/erde wav/erde --wait 45
./aurender mix wav/erde erde_orchester.m4a ohne pad,bass,arp
./aurender mix wav/erde erde_elektronik.m4a nur pad,bass,arp
cd ..
python3 produce.py midi/erde mac/erde_orchester.m4a out --elec mac/erde_elektronik.m4a
```

- **Instrumentwahl:** Die Zustände liegen in `mac/zust/` (BBC) und `mac/zust_si/` (Splice). Sie sind nicht im Repository und nur auf dem Mac vorhanden, also nicht löschen. Die gewählte Klangauswahl ist darin verschlüsselt. Ein neues Instrument wählt man mit `./aurender ui <plugin> <datei.plist>`, dafür muss Jan im Fenster klicken.
- **Hintergrundbefehle** auf dem Mac werden nach 30 Minuten beendet. Längere `ui`-Läufe deshalb aufteilen.

**BBC-Zustände** (BBC Symphony Orchestra Discover):

| Datei | Instrument |
|---|---|
| vln1_l, vln2_l | Violins 1 Long, Violins 2 Long |
| vln2_s | Violins 2 Spiccato |
| vla_l | Violas Long |
| vc_l, vc_s | Celli Long, Celli Spiccato |
| cb_l, cb_s | Basses Long, Basses Spiccato |
| fl_l, ob_l, cl_l, bsn_l | Flute, Oboe, Clarinet, Bassoon, jeweils Long |
| hn_l, tpt_l | Horns Long, Trumpet Long |
| tbn_l | Tenor Trombones Long |
| tba_l | Tuba Long |
| harp | Harp |

Pauken gibt es in Discover nicht.

**Splice-Zustände** (Splice INSTRUMENT):

| Datei | Preset |
|---|---|
| pad | Media Toolkit – Ethereal Pads |
| bass | Media Toolkit – Bass Synths |
| arp | Media Toolkit – Marimba |
| chm | Epic Choir – Tenor Bass Long Mmm |
| cha | Epic Choir – Tenor Bass Long Ahh |
| eps | Epic Strings – Long |

**Weitere installierte Pakete und Presets:**
- **Media Toolkit:** Aggro Synths, Metallophones, Glass Hits, Bowl In A Flat, Hi Hat, Shaker, Finger Taps, Soft Knocker, String Hits, Flute Effects, Guitar, Piano und andere.
- **Epic Choir:** Soprano/Alto Long (Ahh, Mmm), Staccato-Silben, Episodic-Kombis.
- **Epic Strings:** Long (Octave), Long (Slow), Long CS (con sordino), Short Ostinato, Pizzicato.
- **Felt Piano:** Up Close, Half and, Pad, Reverse, Ribbon Reverb und andere.
- **Spitfire Symphony Orchestra Discover:** lädt gerade, Plugin noch nicht geprüft.
- **BBC Discover:** enthält außerdem ein Piano.

## Lizenzen (geprüft)

- **Spitfire (EULA):** Nutzung nur in eigenen Kompositionen. Keine Proben einzeln weitergeben, keine Einzelspuren veröffentlichen, keine Klangbibliothek daraus machen.
- **Splice (Terms, Abschnitte 3.1.1 und 5.3.2):** Presets dürfen in eigenen Aufnahmen verwendet werden, auch kommerziell. Verboten sind:
  - die Klänge einzeln weitergeben
  - sie als Sample-Pack verbreiten
  - sie als KI-Trainingsmaterial verwenden
  - die Marke „Splice“ ohne Erlaubnis nennen
- **Folge:**
  - Nur fertige Mischungen veröffentlichen. WAV-Spuren und Zwischenmischungen bleiben auf dem Mac (siehe `.gitignore`).
  - Quellenangabe in der App und im README: „BBC Symphony Orchestra Discover und Spitfire Originals (Spitfire Audio)“, ohne „Splice“.
- **Jan kauft nichts weiter:** kein Abo, keine Splice Sounds.

## Verlauf der Rückmeldungen

- **Frühere Fassungen** mit SSO-Proben und eigenen Synthesizern: „billig, MIDI-Klang“.
- **BBC Fassung 1:** unecht. Hörner zu laut, Bläser solo freigestellt, starres Timing.
- **Fassung 2:** besser, aber „Brei ohne Tiefe, KI-Musik“ und deprimierend.
  - Messung: zu viel Mitte (200–500 Hz) und Präsenz, kaum Einsätze, flache Dynamik.
  - Daraufhin umgebaut: hybrid, G-Dur → A-Dur, 84 bpm, offene Lage, Achtelbass, Sechzehntel-Arpeggio, Orchester dunkler und weiter hinten.
- **Fassung 3:** „erheblich besser“. **Ab 1:32** (Absturz in B-lydisch, Steigerung, Atemzug, Befreiung in A): „sehr sehr gut, hochwertig, unbedingt erhalten“.
- **Fassung 4** (mit Chor, Epic Strings und Media Toolkit) — aktuelle Rückmeldung, **das ist der nächste Auftrag:**
  1. Der Anfang des Orchesterteils ist noch billig.
  2. Die Mischung stimmt noch nicht. Das Orchester ist wahrscheinlich zu laut.
  3. **Erst soll die Elektronik beginnen, das Orchester kommt nach und nach dazu.**
  4. Die Elektronik ist gut, aber zu konservativ und altmodisch. Sie soll mysteriöser und moderner werden, sei kreativer. Möglichkeiten:
     - Metallophones, Glass Hits und Bowl in A Flat als Texturen
     - Aggro Synths gefiltert
     - Felt Piano Reverse oder Pad
     - rhythmische Kleinpercussion wie Finger Taps oder Soft Knocker, leise
     - ungerade Sequenzen, Polyrhythmik
  5. Danach alle anderen Stücke auf diesen Stand bringen. Dazu ein **leises Klavierstück** mit Felt Piano (Jans Wunsch, ausdrücklich: leise).

- **Fassung 5** (31.12.2026, wartet auf Jans Rückmeldung): vorderer Teil neu, 40 statt 32 Takte, der Absturz liegt bei 1:54.
  - Elektronik beginnt allein. Bässe ab etwa 0:34, Celli und Harfe ab 0:45, Violinen ab 0:57.
  - Metallophon in 7, Marimba in 5, Fingertippen in 3 Sechzehnteln gegen den 4/4-Takt. Dazu Aggro Synths gefiltert, Schale, Glas, Rückwärts-Klavier.
  - Ab dem Absturz die Spuren der Fassung 4, Orchester gegenüber der Elektronik 1,5 dB leiser.

**Ablauf Fassung 5** (Audio liegt in `billionSUNS/render`, außerhalb des Repositorys):

```
python3 erde5.py <render>/midi
<render>/mac/einspielen.sh erde5_vorn <spur>      # je Spur; fünf parallel laufen problemlos
python3 misch5.py <ordner> erde_5.mp3             # Ordner mit midi/ und wav/ (wav = render/mac/wav)
python3 messen.py mix erde_5.mp3
```

- **ffmpeg** ist auf dem Mac nicht installiert. `misch5.py` kommt ohne aus, `produce.py` nicht.
- **Neue Zustände** in `render/mac/zust_neu`: glas, metall, bowl, aggro, feltrev, feltpad, felt, tap, knock. Claude kann Presets selbst wählen: `render/mac/AURenderUI.app` ist `aurender` als App-Hülle und lässt sich mit Computer Use bedienen.
- **Schale (Bowl In A Flat):** klingt auf fast jeder Taste als As minus 24 Cent, wird in der Mischung auf G gestimmt.
- **Felt Piano „Reverse“:** schwillt beim Einspielen nicht an. Rückwärtsklänge entstehen gespiegelt aus Piano Pad (Spur `rueck`).

**Messwerte der Vorbilder** (aus Bildschirmaufnahmen):
- **Clinton Shorter, The Expanse, „What I Really Wanted“ und „The Ocean“:** dunkel, viel Tiefe, elektronischer Puls (64–144 Einsätze pro Minute), Dynamik 16–23 dB, eine Befreiung nach einem Atemzug.
- **Dennis McCarthy:** Tonart-Reise, lange hohe Streicherlinie.
- **Grenzen:** Keine Nachbildung bestehender Werke. Stücke nicht nach Expanse- oder Minecraft-Inhalten benennen.

## Messen

- **Werkzeuge:** Lautheit mit `ffmpeg loudnorm`, Bandbalance, Dynamik, Einsätze pro Minute, Seitenanteil.
- **Vergleichsskript:** In der Cloud-Session gab es dafür ein Skript (cmp.py). Bei Bedarf neu schreiben, mit librosa.
- **Grenze:** Hören kannst du nicht. Schick Hörproben an Jan und frag nach Stellen mit Minutenangabe.

## Stand der App

Die App (js/music.js, PIECES) enthält noch die alten zehn Stücke aus v1.23. Die neuen Fassungen kommen erst hinein, wenn Jan sie freigibt. Dann:
- MP3 nach `music/<id>.mp3`
- Dauer in PIECES eintragen
- neue Stücke in PIECES ergänzen
- Quellenangaben in index.html und README.md anpassen
- Version erhöhen und Playwright-Test laufen lassen
