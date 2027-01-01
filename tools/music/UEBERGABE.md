# Übergabe Musik – lokale Session auf dem Mac

Diese Datei ist für die nächste Session, die direkt auf Jans Mac läuft. Lies sie vollständig, bevor du anfängst. Antworte auf Deutsch, kurz und direkt. Jan möchte, dass du alles selbst machst: ändern, rendern, mischen, testen, committen und auf main pushen.

## Rahmen

- **Projekt:** billionSUNS, eine PWA. Repository `janbrueckner/billionSUNS`, Branch `main`, veröffentlicht über GitHub Pages.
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

**Acoustic Shadows** (Lea Bertucci, SA Recordings / Spitfire Audio; von Jan am 1.1.2027 gekauft, eigenes Plugin „Lea Bertucci - Acoustic Shadows“):

- 43 Klänge als Zustände in `render/mac/zust_lea` (Sicherung `zust_lea_sicherung`), Name `<Familie>_<Klang>`. Alle spielen offline, `--wait 5` genügt, vier gleichzeitig laufen problemlos. `einspielen.sh` kennt den Ordner.
- **Passt zu unserem Stil, in Stimmung:** `Granular_Northern_Sky` (tiefe warme Fläche, unter 130 Hz absenken), `Granular_Dark_Dream`, `Granular_Jasmine` (hell, klingt als Quinte über der gespielten Taste mit), `Trumpet_Decay_Swell_with_Room_Sound_(Long)` (36–87, schwillt 3–6 s an, im Plugin Trompete), `Tenor_Trombone_Decay_Swell_with_Room_Sound_(Short)` (36–75, wächst trotz „Short“ 10–14 s), `*_Harmon_Mute_Variations` (sehr leise, atmend).
- **Farben:** `Percussion_Flock_of_Bells`, `Percussion_Triangle_Decay_Swell`, `Percussion_Cymbal_Swell` (jeweils Taste 48), `Tenor_Trombone_Shepard_Tone` (scheint endlos zu gleiten).
- **Nur als Effekt:** `Granular_Archangel`, `Granular_Trigger`, `*_Pitch_Bend`, `*_Burst`, `*_Stab` (verstimmt, unruhig oder scharf). Pauken und Toms liegen fest auf krummen Tonhöhen.
- Schlagwerk liegt nur auf den Tasten 48–54 und 60–66.
- Skizze und Rundgang: `render/mac/test_lea/skizze.py`, `render/hoerproben/acoustic_shadows_*.mp3`. Nur für Jan, der Rundgang zeigt einzelne Klänge und darf nicht veröffentlicht werden.
- Neue Klänge speichern: `aurender waehl <plugin> <ordner>` lässt ein Fenster offen und sichert jeden gewählten Klang von selbst (braucht Klicks im Vordergrund).
- Wird es in einem Stück benutzt, Quellenangabe um „SA Recordings: Lea Bertucci – Acoustic Shadows“ ergänzen.

**„Ereignishorizont“** (`horizont.py`, 1.1.2027, 9:10, seit v1.42.0 in der App):

- Trompetenruf wird bei jedem Mal langsamer und dunkler (Zeitdehnung, Rotverschiebung), Marimba kreist schneller und sinkt, Shepard-Bass und rückwärts gespielter Shepard-Ton fallen endlos, ab 5:12 laufen Rufe und Glocken rückwärts, Schluss in D-Dur.
- Northern Sky klingt ab Taste 47 eine Oktave tiefer als gespielt und schwankt um ±35 Cent: Oberstimmen hoch setzen (62–76), Dark Dream gibt die saubere Tonhöhe. Jasmine liegt 13 Cent zu tief.
- Neu in `misch.py`: `umkehr` (Abschnitte rückwärts) und `stand` (Ton einfrieren).
- `cent` dehnt die Datei: Notenzeiten vorher mit 2^(cent/1200) malnehmen. In `orbit.py` fehlt das bei der Schale, sie kommt dort später als notiert (stört nicht, bei einer neuen Fassung beheben).
- Liegenbleibende Töne in Flächen verschmelzen, sonst schneidet das Ende des alten Tons den neuen ab.
- Quellenangabe steht in App und README: „Lea Bertucci – Acoustic Shadows“ (SA Recordings, Spitfire Audio).

**„Resonanz“** (`resonanz.py`, 1.1.2027, 7:37, seit v1.50.0 in der App):

- Jans Auftrag: ruhiges Klavierstück mit starken Momenten und den neuen Klängen, Orientierung an Philip Glass. Übernommen ist nur die Arbeitsweise (kleine Muster, langsame Verschiebung), Akkorde und Melodie sind eigen.
- b-Moll → Des-Dur, 3/4, Hände 3 : 2, 4 : 3 und Fünfergruppen. Höhepunkte 2:20 und 5:31. Zeiten in Sekunden, das Tempo steckt in `TAKTE`.
- **Filzklavier-Anschlag:** Lautstärke hängt nur bis etwa 45 stark am Anschlag (15 → −45 dB, 30 → −37 dB, 45 → −28 dB), darüber kaum noch (125 → −23 dB). Klangfarbe ändert sich kaum: Steigerungen aus Dichte, Oktaven und Filter bauen.
- **Northern Sky nicht neben Klavier:** Der lauteste Teil liegt je nach Taste bis 77 Cent daneben (Tasten 42–46, 54–66, 80–81), dazu viel Halbton-Schwebung. Dark Dream ist sauber (36–76).
- Ein notierter Melodietakt hat hier sechs Schläge = zwei Takte = ein Akkord.

**„Kleine Welt“ Fassung 2** (`welt.py`, 1.1.2027, 6:30, seit v1.54.0 in der App):

- Jan zu Fassung 1: „furchtbar billig“, Glocken weglassen oder reduzieren. Ursachen: Metallophon als Spieldose, Zupfbass, Marimba, Fingertippen, `csl`-Streicher. Diese Klänge nicht wieder als Hauptstimmen verwenden.
- Jede Runde dauert genau 60 Sekunden (`RUNDEN`, `TAKTE`), F-Dur, Nacht in Des-Dur mit der echten Cello-Phrase `vc_wist` 65 (f, ges, as, des).
- **Go Easy** (Acoustic Shadows): weicher, kurzer, fast reiner Ton, guter Ersatz für Zupfbass und Marimba. Liegt 12–30 Cent zu hoch (`cent=-18`), Tasten 40 und ab 62 sind stark verstimmt.
- **Trompete und Posaune:** Zeit bis zum Höhepunkt je Taste steht in `GIPFEL`, `blas()` setzt den Höhepunkt auf den Takt. Stumm oder zu leise: Virile ab 48, Harmon Mute.
- Alte Spuren gesichert in `render/mac/wav_alt/welt_1` und `render/midi_alt/welt_1`, alte Partitur in Git (819bc97).

## Cinematic Pads (Spitfire Originals, seit 1.1.2027)

- Gekauft von Jan, läuft im Plugin „Splice INSTRUMENT“, Ordner `~/Splice/INSTRUMENT/Spitfire Audio - Originals Cinematic Pads`. Kein eigenes Plugin, deshalb zeigt `auval` nichts Neues.
- Alle 23 Klänge als Zustände in `render/mac/zust_pads`, `einspielen.sh` kennt den Ordner. Aufnahmerate der eingespielten Spuren ist **48 kHz**.
- Gemessen auf den Tasten 41, 48, 55, 62, 69 (`render/mac/test_pads/mess.py zeig`):
  - **Sauber gestimmt:** Halcyon_Strings (±2 Cent, weich und dunkel), Windswept_Vessel (sehr rein, gut für die Tiefe), Celestial_Stops (hell, oben glänzend), Slow_Reeds und Trembling_Tension (trüb, für Nebel), Volcanic_Beaches, Mountaintop_Wind (bis +21).
  - **Woodland_Wind:** rein und warm, aber Taste 41 ist 43 Cent zu tief, erst ab 48 verwenden.
  - **Verstimmt oder geräuschhaft, nur als Effekt:** Bowed_Glass, Falling_Steam, Nauseous_Static, Euphoric_Sandstorm, Roadside_Crosstalk, Dystopian_Ruin.
  - Anschwellen dauert meist 2 bis 4 Sekunden, also etwa einen halben Schlag früher beginnen.

## Zweite Fassungen (ab 1.1.2027, Auftrag „alle MIDI-haften Stücke neu, hochwertig und wunderschön“)

- **Betroffen:** Leuchtfeuer, Lichtminuten, Sternwarte, Ferne Station, Langsamer Orbit, Erdlicht, Weißer Zwerg, Europa, Heliopause. Form, Akkorde, Cello-Phrasen und Grundidee der ersten Fassung sind geblieben, Klänge, Satz und Melodien sind neu.
- **Nicht mehr verwenden:** Metallophon (`metall`), Gitarre, Marimba (`arp`), Pizzicato, Harfe, Klangschale, `tap`/`knock`/`glas`, Konservenstreicher (`csl`, `css`, `hviolin`).
- **`klang.py` ist der gemeinsame Baukasten:** `sp('name', …)` liefert eine ausgemessene Spur-Beschreibung, die Klasse `Klang` die Spielweisen: `kl` (Filzklavier nah und fern), `melodie`, `easy` (Go Easy, nur saubere Tasten), `lang` (Fläche mit Vorlauf), `gesang` (Chor), `blas` (Bläser, auf dem Schlag am stärksten), `rueck` (rückwärts), `fertig` (Töne verschmelzen oder kürzen).
- **Flächen in der Höhe geprüft:** Celestial_Stops, Woodland_Wind, Mountaintop_Wind und Halcyon_Strings sind auch auf 72 bis 83 sauber.
- **Posaune:** Die „Room Sound“-Variante braucht bis zu 11 Sekunden bis zum Höhepunkt. Bei schnellen Akkordwechseln `Tenor_Trombone_Decay_Swell` nehmen (3 Sekunden) und mit `lp` abdunkeln.
- Alte Spuren liegen in `render/mac/wav_alt/<stück>_1` und `render/midi_alt/<stück>_1`.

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

- **Fassung 5** (31.12.2026): vorderer Teil neu, 40 statt 32 Takte, der Absturz liegt bei 1:54.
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

- **Rückmeldung zu Fassung 5:** Die ersten 50 Sekunden sind „großartig“, die ersten 20 „das ist es, was wir brauchen“. Danach fast zu schwungvoll, Streicher unrealistisch, gegen Ende MIDI-haft, zu heroisch. Gewünscht ist Hintergrundmusik.
- **Fassung 6** (31.12.2026, wartet auf Rückmeldung): Streicher neu, Befreiung ohne Blech und „Ahh“-Chor, das Klavier trägt das Thema, der Schluss löst sich in die Muster vom Anfang auf. Absturz bei 1:54 mit den Synthesizern der Fassung 3.
- **„Drift“** (Arbeitstitel): 20 Minuten im Stil der ersten 20 Sekunden von „Erde“, wenig Änderung, kaum Streicher, drei dramatische Einschnitte.

- **Rückmeldung zu „Drift“ (Fassung 1):** „wirklich wirklich sehr gut“, „nahezu perfekt“. Aber: am Ende kein Chor zu hören, und das Cello klang „wieder billig“. Jan mag Cello, es muss aber hochwertig klingen.
- **„Drift“ Fassung 2:** Cello entfernt. Ursache beim Chor: `chm`/`cha` (tiefe Stimmen) verklingen nach 1–2 Sekunden. Neu sind `chor_ahh` und `chor_mmm` (Soprano & Alto – Long Ahh/Mmm, Tasten ab 55), die den Ton halten.
- **Cello noch enthalten:** Erde Fassung 6 (ab 3:04), Ferne Station, Heliopause, Dämmerung auf Europa, Erdlicht, Weißer Zwerg. Bei der nächsten Überarbeitung den Klang prüfen: ersetzen oder weglassen, wenn er billig wirkt. Das Cello aus „Drift“ Fassung 1 (`csl`, Long CS) nicht wieder verwenden.

- **„Erde“ Fassung 7** (31.12.2026): nur das Cello ab 3:04 ersetzt, bis dahin wie Fassung 6. **Jan hat Cello A gewählt** („auf jeden Fall A, das ist viel realistischer“). In der App seit v1.33.0. Erklärung in `cello.py`:
  - **A, „Cello Moods“** (LABS, kostenlos): echte Phrasen der Cellistin Alice Allen. Jede Taste löst eine 8–12 Sekunden lange Phrase aus, immer dieselbe. Viele wandern in fremde Töne, deshalb nur gemessene Phrasen verwenden, die auf einem Ton bleiben. Zustände `vc_awe`, `vc_mel`, `vc_wist` (Tonart Fis, passt zu A-Dur).
  - **B, „Frozen Strings – Cello“** (LABS, kostenlos): weich gestrichene Einzeltöne, Tasten 36–76, hält beliebig lange. Zustand `vc_frozen`. Noch leiser und rauschiger: `vc_tasto`.
  - „Amplified Cello Quartet“ ist verzerrt und passt nicht.
- **Quellenangabe** für „Drift“, „Erde“ und die fünf neu komponierten Stücke: BBC Symphony Orchestra Discover, Spitfire Originals und LABS (Spitfire Audio).

## Neukomposition der älteren Stücke (ab 31.12.2026)

**Auftrag von Jan:** „alle gründlich überarbeiten, keine billigen MIDI-Klänge mehr, gern verlängern, jedes Stück eigenständig und unterscheidbar.“ Fassung 1 der ersten fünf ist seit v1.34.0 in der App, Rückmeldung steht noch aus.

| Stück | Datei | Eigener Kern | Was darin bewusst fehlt |
|---|---|---|---|
| Ferne Station | `station.py` | Funksignal in unregelmäßigen Abständen, Cello, am Ende Antwort in G-Dur | Puls |
| Heliopause | `heliopause.py` | 24-Sekunden-Wellen aus Rauschen und tiefen Streichern, Abriss bei 5:36, danach Es-Dur | Muster, Klavier |
| Dämmerung auf Europa | `europa.py` | ein Sonnenaufgang: Obertonreihe aus Geigen-Flageoletts, Eisknacken, Harfe wird dichter | Klavier, Schlagpuls |
| Erdlicht | `erdlicht.py` | Lied für Filzklavier nah, Gitarre und Cello, freies Tempo | Dauerton, großer Hall |
| Weißer Zwerg | `zwerg.py` | Passacaglia im Dreiertakt, dieselbe Basslinie zehnmal | Synthesizer-Muster, Klavier |

```
python3 misch.py <render> <stück> auftraege > auftrag.txt    # schreibt MIDI und die Liste „spur zustand“
<render>/mac/alle.sh <stück> auftrag.txt                     # alle Spuren, fünf gleichzeitig
python3 misch.py <render> <stück> cello                      # Cello-Töne gegen die Akkorde prüfen
python3 misch.py <render> <stück> <stück>_1.mp3
python3 vergleich.py <stück>_1.wav erde_7a.wav               # Klangbalance, Dynamik, Einsätze
```

**Zweite Runde (31.12.2026, v1.36.0), Auftrag „mach sie auch neu, gern auch ein nur elektronisches Stück“ und „danach direkt in die App“:**

| Stück | Datei | Eigener Kern |
|---|---|---|
| Lichtminuten | `lichtminuten.py` | Lichtlaufzeit: Merkur 3:13, Venus 6:01, Erde 8:19. Pizzicato mit Marimba-Spiegel, dessen Verzögerung wächst |
| Langsamer Orbit | `orbit.py` | jede Stimme eigene Umlaufzeit (19–43 Schläge) und eigene Kreisbahn im Raum, keine Akkordfolge |
| Kleine Welt | `welt.py` | Fassung 1, am 1.1.2027 ersetzt, siehe „Kleine Welt“ Fassung 2 |
| Sternwarte | `sternwarte.py` | echte Sterne über Berlin, 31.12.2026 18 Uhr bis 6 Uhr, aus `data/catalog.json`. Höhe, Helligkeit und Farbe werden Ton, Lautstärke und Instrument |
| Leuchtfeuer | `leuchtfeuer.py` | Lichtkegel alle acht Schläge, Gitarre mit Echo, weicher Puls |
| Pulsar | `pulsar.py`, `elektro.py` | nur Elektronik, Tempo = Drehung von PSR B0329+54. Keine MIDI-Spuren, alles in `extra()` |

- `reibung.py <stück>` sucht lange Töne, die gegen die Harmonie reiben. `kreis` in SPUR lässt einen Klang im Raum kreisen.
- Einspielen und Mischen nicht gleichzeitig laufen lassen, beide bremsen sich stark aus.

- **Cello-Phrasen** liegen in `<render>/mac/wav/phrasen`, die gespielten Töne in `phrasen.json` (`phrasen.py`). Weiße Tasten halten einen Ton. Schwarze Tasten spielen kleine Melodien in Fis-Dur-Pentatonik: −1 Halbton passt zu d-Moll, +1 zu G-Dur, −3 zu c-Moll und Es-Dur. Phrasen möglichst nicht in mehreren Stücken verwenden.
- **Neue Zustände:** `gitarre` (ab A2), `hviolin` (Geigen-Flageoletts ab Cis5, halten), `bird` (kurze Rufe ab Cis5), `upclose` (Filzklavier nah, klingt schnell ab, deshalb mit `felt` mischen), `pizz`.
- **„Subscribe“-Hinweis im Plugin:** Nichts abschließen. Er erscheint nach einer Anmeldung, solange links die Einträge „Spitfire Audio, Splice, LABS“ fehlen. Etwa 45 Sekunden warten, dann ist das Abzeichen grün und der Klang lädt.
- **Stromsparmodus:** Im Akkubetrieb rechnet der Mac um ein Vielfaches langsamer. Netzteil anschließen.

**Nach jeder Komposition:** Übersicht aller Stücke aktualisieren und zeigen (Jans Wunsch). Eintrag in `uebersicht.py` ändern, dann:

```
python3 uebersicht.py <render>/hoerproben <render>/uebersicht
```

**Maßstab für alle Stücke:** die ersten 20 Sekunden von „Erde“ (dunkler Grund, Schale, Metallophon in 7, Rückwärts-Klavier alle 8 Schläge, kein Puls). Stil: Cinematic Ambient mit Minimal-Einschlag.

**Warum die Streicher unecht klangen (gemessen):**
- BBC Discover hat nur **eine** Lautstärke-Aufnahme. CC1 ändert nur den Pegel, die Farbe bleibt hell. Anschlagstärke und Vibrato (CC21, Parameter 60) bewirken nichts.
- Controller genau bei Zeit 0 kommen in BBC nicht an.
- Bindungen gibt es nicht, jeder Ton setzt neu an. Dazu lief das Thema in bis zu fünf Gruppen gleichzeitig und dreimal unverändert.
- **Lösung in `amb.py`:** gedämpfte Streicher (Zustände `csl` = Long CS, `css` = Long CS Slow), drei abwechselnde Spieler je Stimme mit 1,6 Schlägen Vorlauf, Klangfarbe folgt der Lautstärke. Ein Tonwechsel ist danach vom gehaltenen Ton nicht zu unterscheiden (−2,7 dB gegen −2,7 dB).

**Ablauf Fassung 6 und Drift:**

```
python3 erde6.py <render>/midi                          # bzw. drift.py
<render>/mac/einspielen.sh erde6 <spur> [zustand]       # geige_a, tief_b … mit csl, schimmer_* mit css, schale mit bowl
python3 synth3.py fassung3_score.json synth3.wav        # nur Erde
python3 misch6.py <ordner> synth3.wav erde_6.mp3        # bzw. misch_drift.py <ordner> drift.mp3
```

**Messwerte der Vorbilder** (aus Bildschirmaufnahmen):
- **Clinton Shorter, The Expanse, „What I Really Wanted“ und „The Ocean“:** dunkel, viel Tiefe, elektronischer Puls (64–144 Einsätze pro Minute), Dynamik 16–23 dB, eine Befreiung nach einem Atemzug.
- **Dennis McCarthy:** Tonart-Reise, lange hohe Streicherlinie.
- **Grenzen:** Keine Nachbildung bestehender Werke. Stücke nicht nach Expanse- oder Minecraft-Inhalten benennen.

## Messen

- **Werkzeuge:** Lautheit mit `ffmpeg loudnorm`, Bandbalance, Dynamik, Einsätze pro Minute, Seitenanteil.
- **Vergleichsskript:** In der Cloud-Session gab es dafür ein Skript (cmp.py). Bei Bedarf neu schreiben, mit librosa.
- **Grenze:** Hören kannst du nicht. Schick Hörproben an Jan und frag nach Stellen mit Minutenangabe.

## Stand der App

Die App (js/music.js, PIECES) enthält seit v1.32.0 „Drift“ (Fassung 2) und seit v1.33.0 „Erde“ (Fassung 7), beide von Jan freigegeben. Seit v1.34.0 auch die fünf neu komponierten Stücke (Fassung 1). Jan wollte sie gleich in der App haben und hört sie später durch, Änderungswünsche können also noch kommen. Seit v1.36.0 sind auch Lichtminuten, Langsamer Orbit, Kleine Welt, Sternwarte und Leuchtfeuer neu komponiert, dazu das rein elektronische „Pulsar“. Seit v1.62.0 sind neun Stücke als Fassung 2 in der App (Leuchtfeuer, Lichtminuten, Sternwarte, Ferne Station, Langsamer Orbit, Erdlicht, Weißer Zwerg, Europa, Heliopause), von Jan freigegeben. Alte Stücke gibt es in der App nicht mehr. Neue Fassungen kommen erst hinein, wenn Jan sie freigibt. Dann:
- MP3 nach `music/<id>.mp3`
- Dauer in PIECES eintragen
- neue Stücke in PIECES ergänzen
- Quellenangaben in index.html und README.md anpassen
- Version erhöhen und Playwright-Test laufen lassen
