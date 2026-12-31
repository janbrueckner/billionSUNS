# Orchesterspuren auf dem Mac einspielen

Ab v1.27 entstehen die Stücke so:

1. **Partitur.** `compose.py` erzeugt aus `pieces.py` je Stück eine MIDI-Spur pro Instrument und Spielweise, dazu `score.json` mit den Synth-Schichten.
   - Aufruf: `python3 tools/music/compose.py <midi-ordner> [stück …]`
2. **Einspielen.** `aurender` spielt die Spuren auf dem Mac offline mit **BBC Symphony Orchestra Discover** (Spitfire Audio, kostenlos, AU-Plugin) und schreibt je Spur eine WAV-Datei.
3. **Produktion.** `produce.py` mischt die Orchesterspuren mit den Synth-Schichten (Fläche, Arpeggio, Bass, Herzschlag, Rauschen) und mastert auf −18 LUFS.
   - Aufruf: `python3 tools/music/produce.py <midi-ordner>/<stück> <wav-ordner>/<stück> music/`

## Einmalig

- Spitfire App installieren, mit einem kostenlosen Konto anmelden und darin „BBC Symphony Orchestra Discover“ installieren (mit AU-Plugin).
- `tools/music/mac/build.sh` ausführen.
- `./aurender list` zeigt, ob das Plugin gefunden wird.
- `./aurender probe "BBC Symphony Orchestra Discover"` zeigt Presets und Parameter.
- Für jede Spur einen Zustand speichern:
  ```
  ./aurender ui "BBC Symphony Orchestra Discover" zust/vln1_l.plist zust/vln2_l.plist …
  ```
  Es öffnet sich jeweils das Plugin-Fenster. Darin das Instrument und die Spielweise wählen und das Fenster schließen.

| Spur | Instrument | Spielweise |
|---|---|---|
| vln1_l, vln2_l, vla_l, vc_l, cb_l | Violins 1, Violins 2, Violas, Celli, Basses | Long |
| vln2_s, vc_s, cb_s | Violins 2, Celli, Basses | Short (Spiccato) |
| fl_l, ob_l, cl_l, bsn_l | Flute, Oboe, Clarinet, Bassoon | Long |
| hn_l, tpt_l, tbn_l, tba_l | Horns, Trumpet, Trombones, Tuba | Long |
| harp | Harp | – |
| timp | Timpani | – |

## Je Stück

```
./aurender batch "BBC Symphony Orchestra Discover" zust/ midi/erde/ wav/erde/ --wait 20
```

`--wait` gibt dem Plugin Zeit, die Proben zu laden. Danach `produce.py` laufen lassen (siehe oben).

## Stücke

| id | Titel | Tonart / Weg | Dauer |
|---|---|---|---|
| erde | Erde | e-Moll → G-Dur (Erde-Motiv) | 5:05 |
| lichtminuten | Lichtminuten | C → D | 4:09 |
| station | Ferne Station | d-phrygisch → G | 5:32 |
| orbit | Langsamer Orbit | E | 4:36 |
| heliopause | Heliopause | c-Moll → Es | 5:44 |
| welt | Kleine Welt | F, Walzer | 3:18 |
| europa | Dämmerung auf Europa | Es (Absturz nach H) | 4:55 |
| erdlicht | Erdlicht | G (mit dem Erde-Motiv) | 4:46 |
| sternwarte | Sternwarte | a-Moll → C | 5:21 |
| zwerg | Weißer Zwerg | h-Moll → D, 3/4 | 6:12 |
| leuchtfeuer | Leuchtfeuer | B → C | 4:30 |
| pluto | Pluto | D-lydisch (Pluto-Motiv) → A | 5:04 |
| sonne | Sonne | A-lydisch (Sonne-Motiv) → H | 4:15 |
| mond | Mond | a-Moll, 3/4 (Mond-Motiv) | 4:57 |

Jedes Stück folgt einer Welle:
- leiser Beginn
- Thema in tiefer Lage, danach mit Hörnern
- Seitensatz
- Absturz ohne Bass in eine entfernte Tonart
- Steigerung, dann ein Atemzug Stille
- Befreiung mit vollem Orchester, meist in neuer Tonart
- Nachklang

Die Dauern verstehen sich ohne Ausklang. Die endgültigen Längen stehen nach dem Master in `js/music.js`.
