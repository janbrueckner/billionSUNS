// Sterne als 3D-Modelle: Datensatz bemerkenswerter Sterne (vom Weißen Zwerg bis zum Hyperriesen) und ein wiederverwendbares
// Modell (StarModel) für Kosmos-Ansicht und Größenvergleich. Werte: englischsprachige Wikipedia, Infoboxen der jeweiligen
// Artikel (abgerufen 1.1.2027; dort mit Primärquelle). Entfernung: dist_pc, sonst 1000 / Parallaxe (mas).
// Die Oberfläche ist eine eigene Darstellung nach physikalischen Regeln, keine Aufnahme und keine Karte des echten Sterns:
//  - Farbe aus der effektiven Temperatur (Schwarzkörper, CIE 1931, sRGB),
//  - Randverdunklung, lineares Gesetz I(μ) = 1 − u(1 − μ), u nach Temperatur (grob nach Claret 2000, V-Band),
//  - Konvektionszellen nur bei kühlen Sternen (unter ≈ 7500 K); Zellgröße ≈ 7 Druckskalenhöhen, H ∝ T / g
//    (Granulation wie auf der Sonne), bei Überriesen und AGB-Sternen zusätzlich wenige riesige Zellen
//    (Schwarzschild 1975; Simulationen Freytag et al. 2002, Chiavassa et al. 2011),
//  - schnell rotierende Sterne abgeplattet, Pole heißer (Schwerkraftverdunklung, von Zeipel 1924),
//  - Leuchtschein, Korona, Protuberanzen und Gashüllen sind gestaltet (Art und Vorkommen nach Sterntyp).
import * as THREE from 'three';

export const RSUN_KM = 695700, AU_KM = 149597870.7, PC_KM = 3.0856776e13;
const hms = (h, m, s) => (h + m / 60 + s / 3600) * 15, dms = (d, m, s) => Math.sign(d || 1) * (Math.abs(d) + m / 60 + s / 3600);
const dneg = (m, s, d) => -(d + m / 60 + s / 3600);   // Deklination mit −0°
// id, Name DE/EN, Wikipedia DE/EN, RA/Dec (Grad), d (pc), R (R☉) mit Bereich, T (K), Spektraltyp, L (L☉), M (M☉)
// Optional: q (polar/äquatorial), Tp (Pol-Temperatur), inc (Neigung der Drehachse zur Sichtlinie, Grad), exo (Name im NASA-Archiv)
export const STARS = [
  { id: 'siriusb', de: 'Sirius B', en: 'Sirius B', wde: 'Sirius', wen: 'Sirius B', ra: hms(6, 45, 9.0), dec: dneg(43, 6, 16), d: 1000 / 378.9, R: 0.008098, T: 25369, sp: 'DA2', L: 0.02448, M: 1.018 },
  { id: 'proxima', de: 'Proxima Centauri', en: 'Proxima Centauri', wde: 'Proxima Centauri', wen: 'Proxima Centauri', ra: 217.3923215550, dec: -62.676075128, d: 1000 / 768.064, R: 0.162, T: 2833, sp: 'M5.5Ve', M: 0.1221, exo: 'Proxima Cen', spots: 1, flare: 1 },
  { id: 'barnard', de: 'Barnards Pfeilstern', en: "Barnard's Star", wde: 'Barnards Pfeilstern', wen: "Barnard's Star", ra: hms(17, 57, 48.49847), dec: dms(4, 41, 36.1139), d: 1000 / 546.9759, R: 0.1937, T: 3339, sp: 'M4.0V', M: 0.1602, spots: 0.6, flare: 0.6 },
  { id: 'alfcenb', de: 'Alpha Centauri B', en: 'Alpha Centauri B', wde: 'Alpha Centauri', wen: 'Alpha Centauri', ra: hms(14, 39, 35.06311), dec: dneg(50, 15.0992, 60), d: 1000 / 750.81, R: 0.864, T: 5154, sp: 'K1V', L: 0.4981, M: 0.9092, spots: 0.35 },
  { id: 'sun', de: 'Sonne', en: 'Sun', wde: 'Sonne', wen: 'Sun', d: 0, R: 1, T: 5772, sp: 'G2V', L: 1, M: 1, spots: 0.3, flare: 0.5 },
  { id: 'alfcena', de: 'Alpha Centauri A', en: 'Alpha Centauri A', wde: 'Alpha Centauri', wen: 'Alpha Centauri', ra: hms(14, 39, 36.494), dec: dneg(50, 2.3737, 60), d: 1000 / 750.81, R: 1.223, T: 5748, sp: 'G2V', L: 1.5059, M: 1.0788 },
  { id: 'sirius', de: 'Sirius', en: 'Sirius', wde: 'Sirius', wen: 'Sirius', ra: hms(6, 45, 8.917), dec: dneg(42, 58.02, 16), d: 1000 / 378.9, R: 1.7144, T: 9845, sp: 'A0mA1 Va', L: 24.74, M: 2.063 },
  { id: 'altair', de: 'Altair', en: 'Altair', wde: 'Altair', wen: 'Altair', ra: hms(19, 50, 46.99855), dec: dms(8, 52, 5.9563), d: 1000 / 194.95, R: 2.008, q: 1.565 / 2.008, T: 6780, Tp: 8621, inc: 60, sp: 'A7Vn', L: 10.6, M: 1.86 },
  { id: 'procyon', de: 'Prokyon', en: 'Procyon', wde: 'Prokyon', wen: 'Procyon', ra: hms(7, 39, 18.1195), dec: dms(5, 13, 29.9552), d: 1000 / 284.56, R: 2.043, T: 6582, sp: 'F5 IV–V', L: 7.049, M: 1.478 },
  { id: 'vega', de: 'Wega', en: 'Vega', wde: 'Wega', wen: 'Vega', ra: hms(18, 36, 56.33635), dec: dms(38, 47, 1.2802), d: 1000 / 130.23, R: 2.726, q: 2.418 / 2.726, T: 8910, Tp: 10070, inc: 5, sp: 'A0Va', L: 47.2, M: 2.15 },
  { id: 'regulus', de: 'Regulus', en: 'Regulus', wde: 'Regulus', wen: 'Regulus', ra: hms(10, 8, 22.311), dec: dms(11, 58, 1.95), d: 1000 / 41.13, R: 4.21, q: 3.22 / 4.21, T: 11010, Tp: 14520, sp: 'B8 IVn', L: 341, M: 4.15 },
  { id: 'bellatrix', de: 'Bellatrix', en: 'Bellatrix', wde: 'Bellatrix', wen: 'Bellatrix', ra: hms(5, 25, 7.86325), dec: dms(6, 20, 58.9318), d: 1000 / 12.92, R: 6.2, T: 22017, sp: 'B2III oder B2V', L: 7410, M: 8.4 },
  { id: 'spica', de: 'Spica', en: 'Spica', wde: 'Spica', wen: 'Spica', ra: hms(13, 25, 11.579), dec: dneg(9, 40.75, 11), d: 1000 / 13.06, R: 7.47, T: 25300, sp: 'B1III-IV', L: 20500, M: 10.0 },
  { id: 'pollux', de: 'Pollux', en: 'Pollux', wde: 'Pollux (Stern)', wen: 'Pollux (star)', ra: hms(7, 45, 18.94987), dec: dms(28, 1, 34.316), d: 1000 / 96.54, R: 8.97, T: 4810, sp: 'K0 III', L: 38.4, M: 2.12, exo: 'HD 62509' },
  { id: 'achernar', de: 'Achernar', en: 'Achernar', wde: 'Achernar', wen: 'Achernar', ra: hms(1, 37, 42.84548), dec: dneg(14, 12.3101, 57), d: 1000 / 23.39, R: 9.16, q: 6.78 / 9.16, T: 12673, Tp: 17124, inc: 60, sp: 'B3 Vpe', L: 3493, M: 6.0 },
  { id: 'capella', de: 'Capella Aa', en: 'Capella Aa', wde: 'Capella', wen: 'Capella', ra: hms(5, 16, 41.359), dec: dms(45, 59, 52.77), d: 13.159, R: 11.98, T: 4970, sp: 'K0III', L: 78.7, M: 2.5687 },
  { id: 'arcturus', de: 'Arktur', en: 'Arcturus', wde: 'Arktur', wen: 'Arcturus', ra: hms(14, 15, 39.7), dec: dms(19, 10, 56), d: 1000 / 88.83, R: 25.4, T: 4286, sp: 'K1.5 III Fe−0.5', L: 170, M: 1.08 },
  { id: 'alnilam', de: 'Alnilam', en: 'Alnilam', wde: 'Alnilam', wen: 'Alnilam', ra: hms(5, 36, 12.81), dec: dneg(12, 6.9, 1), d: 384, R: 33.6, q: 22.3 / 33.6, T: 25000, sp: 'B0 Ia', L: 271000, M: 28.4 },
  { id: 'aldebaran', de: 'Aldebaran', en: 'Aldebaran', wde: 'Aldebaran', wen: 'Aldebaran', ra: hms(4, 35, 55.23907), dec: dms(16, 30, 33.4885), d: 1000 / 48.94, R: 45.1, T: 3900, sp: 'K5+ III', L: 439, M: 1.03, exo: 'alf Tau' },
  { id: 'polaris', de: 'Polarstern', en: 'Polaris', wde: 'Polarstern', wen: 'Polaris', ra: hms(2, 31, 49.09), dec: dms(89, 15, 50.8), d: 136.9, R: 46.27, T: 6015, sp: 'F7Ib', M: 5.13 },
  { id: 'gacrux', de: 'Gacrux', en: 'Gacrux', wde: 'Gacrux', wen: 'Gacrux', ra: hms(12, 31, 9.96), dec: dneg(6, 47.57, 57), d: 1000 / 36.83, R: 73, T: 3689, sp: 'M3.5 III', L: 830, M: 1.5 },
  { id: 'canopus', de: 'Canopus', en: 'Canopus', wde: 'Canopus', wen: 'Canopus', ra: hms(6, 23, 57.10988), dec: dneg(41, 44.381, 52), d: 1000 / 10.55, R: 73.3, T: 7661, sp: 'A9 Ib', L: 16600, M: 9.26 },
  { id: 'rigel', de: 'Rigel', en: 'Rigel', wde: 'Rigel', wen: 'Rigel', ra: hms(5, 14, 32.2721), dec: dneg(12, 5.8981, 8), d: 260, R: 74.1, Rlo: 66.8, Rhi: 80.2, T: 12100, sp: 'B8 Ia', L: 120000, M: 21 },
  // Deneb: Radius aus L und T (log L = 5,03, T = 8900 K), wie in der Infobox berechnet
  { id: 'deneb', de: 'Deneb', en: 'Deneb', wde: 'Deneb', wen: 'Deneb', ra: hms(20, 41, 25.9), dec: dms(45, 16, 49), d: 622, R: Math.sqrt(10 ** 5.03) / (8900 / 5772) ** 2, T: 8900, sp: 'A2 Ia', L: 117500, M: 8.8 },
  { id: 'epspeg', de: 'Enif', en: 'Enif', wde: 'Enif', wen: 'Epsilon Pegasi', ra: hms(21, 44, 11.15614), dec: dms(9, 52, 30.0311), d: 1000 / 4.73, R: 183, T: 4100, sp: 'K2 Ib–II', L: 8508, M: 11.5 },
  { id: 'alfher', de: 'Ras Algethi', en: 'Rasalgethi', wde: 'Ras Algethi', wen: 'Alpha Herculis', ra: hms(17, 14, 38.853), dec: dms(14, 23, 25.34), d: 1000 / 9.07, R: 284, Rlo: 224, Rhi: 344, T: 3260, sp: 'M5 Ib-II', M: 2.5 },
  { id: 'rdor', de: 'R Doradus', en: 'R Doradus', wde: 'R Doradus', wen: 'R Doradus', ra: hms(4, 36, 45.59127), dec: dneg(4, 37.7974, 62), d: 1000 / 18.31, R: 298, Rlo: 277, Rhi: 319, T: 2710, sp: 'M8III:e', L: 4350, M: 0.85 },
  { id: 'ycvn', de: 'La Superba', en: 'La Superba', wde: 'Y Canum Venaticorum', wen: 'Y Canum Venaticorum', ra: hms(12, 45, 7.826), dec: dms(45, 26, 24.93), d: 1000 / 3.2222, R: 315, T: 2900, sp: 'C5₄J(N3)', M: 1.2 },
  { id: 'mira', de: 'Mira', en: 'Mira', wde: 'Mira (Stern)', wen: 'Mira', ra: hms(2, 19, 20.7921), dec: dneg(58, 39.4956, 2), d: 1000 / 10.91, R: 367, Rlo: 332, Rhi: 402, T: 3055, sp: 'M7 IIIe', M: 1 },
  { id: 'vvcep', de: 'VV Cephei A', en: 'VV Cephei A', wde: 'VV Cephei', wen: 'VV Cephei', ra: 329.1630776100943, dec: 63.62554875075911, d: 1000 / 1.1135, R: 586, T: 3625, sp: 'M2 Iab', L: 49000, M: 11.9 },
  { id: 'rhocas', de: 'Rho Cassiopeiae', en: 'Rho Cassiopeiae', wde: 'Rho Cassiopeiae', wen: 'Rho Cassiopeiae', ra: hms(23, 54, 23.033), dec: dms(57, 29, 57.77), d: 2810, R: 634, T: 6250, Tlo: 4500, Thi: 8000, sp: 'G2 0', L: 680000, M: 40 },
  { id: 'antares', de: 'Antares', en: 'Antares', wde: 'Antares', wen: 'Antares', ra: hms(16, 29, 24.4597), dec: dneg(25, 55.2094, 26), d: 1000 / 5.89, R: 680, Rlo: 680 * 0.905, Rhi: 680 * 1.095, T: 3660, sp: 'M1.5Iab-Ib', L: 75900, M: 14 },
  { id: 'mucep', de: 'My Cephei', en: 'Mu Cephei', wde: 'My Cephei', wen: 'Mu Cephei', ra: hms(21, 43, 30.46), dec: dms(58, 46, 48.17), d: 421, R: 762, T: 3800, sp: 'M2-Ia', L: 110000, M: 11 },
  { id: 'betelgeuse', de: 'Beteigeuze', en: 'Betelgeuse', wde: 'Beteigeuze', wen: 'Betelgeuse', ra: hms(5, 55, 10.30536), dec: dms(7, 24, 25.4304), d: 168.1, R: 764, Rlo: 640, Rhi: 880, T: 3779, sp: 'M1–M2 Ia–ab', L: 87100, M: 14 },
  { id: 'rwcep', de: 'RW Cephei', en: 'RW Cephei', wde: 'RW Cephei', wen: 'RW Cephei', ra: hms(22, 23, 7.01521), dec: dms(55, 57, 47.6244), d: 3921, R: 1100, T: 4300, sp: 'K2 0-Ia', L: 420000, M: 32 },
  { id: 'vycma', de: 'VY Canis Majoris', en: 'VY Canis Majoris', wde: 'VY Canis Majoris', wen: 'VY Canis Majoris', ra: hms(7, 22, 58.32877), dec: dneg(46, 3.2355, 25), d: 1170, R: 1420, Rlo: 1300, Rhi: 1540, T: 3490, sp: 'M3–M4.5', L: 270000, M: 17 },
  { id: 'wohg64', de: 'WOH G64', en: 'WOH G64', wde: 'WOH G64', wen: 'WOH G64', ra: hms(4, 55, 10.5252), dec: dneg(20, 29.998, 68), d: 50000, R: 1540, Rlo: 800, Rhi: 1617, T: 3400, sp: 'M5I–M7.5e', L: 282000, M: 20 },
];
// Hinweise zu einzelnen Sternen (Unsicherheiten, Besonderheiten), DE/EN
export const STAR_NOTES = {
  betelgeuse: ['Ein Roter Überriese im Orion. Der Radius ist schwer zu fassen, weil der Stern pulsiert und keine scharfe Oberfläche hat: Schätzungen reichen von etwa 640 bis 880 Sonnenradien – an die Stelle der Sonne gesetzt, reichte er bis zwischen Mars- und Jupiterbahn. 2019/20 verdunkelte ihn eine ausgestoßene Staubwolke („Great Dimming“); 2025 wurde ein lichtschwacher Begleitstern nachgewiesen.', 'A red supergiant in Orion. Its radius is hard to pin down because the star pulsates and has no sharp surface: estimates range from about 640 to 880 solar radii – placed where the Sun is, it would reach between the orbits of Mars and Jupiter. In 2019/20 a cloud of ejected dust dimmed it (“Great Dimming”); in 2025 a faint companion star was detected.'],
  antares: ['Roter Überriese im Skorpion mit einem heißen blauen Begleiter. Sein Radius schwankt um rund 19 %.', 'Red supergiant in Scorpius with a hot blue companion. Its radius varies by about 19%.'],
  vycma: ['Einer der größten bekannten Sterne, ein Roter Hyperriese rund 3800 Lichtjahre entfernt. Er verliert enorme Mengen Gas und Staub, die ihn als ausgedehnter Nebel umgeben.', 'One of the largest known stars, a red hypergiant about 3,800 light-years away. It sheds enormous amounts of gas and dust that surround it as an extended nebula.'],
  wohg64: ['Ein extremer Roter Überriese in der Großen Magellanschen Wolke, von einem Staubtorus umgeben – der erste Stern außerhalb der Milchstraße, der per Interferometrie abgebildet wurde (2024). Umstritten: Muñoz-Sanchez et al. (2024) deuteten Veränderungen als Wandlung zum gelben Hyperriesen (dann nur ≈ 800 Sonnenradien, ≈ 4700 K); Van Loon & Ohnaka (2026) fanden wieder Titanoxid-Banden und halten ihn weiterhin für einen Roten Überriesen. Gezeigt ist der Wert der Infobox.', 'An extreme red supergiant in the Large Magellanic Cloud, surrounded by a dust torus – the first star outside the Milky Way imaged by interferometry (2024). Disputed: Muñoz-Sanchez et al. (2024) read its changes as a transition to a yellow hypergiant (then only ≈ 800 solar radii, ≈ 4,700 K); Van Loon & Ohnaka (2026) found titanium oxide bands again and still consider it a red supergiant. Shown is the infobox value.'],
  mucep: ['Herschels „Granatstern“, einer der größten mit bloßem Auge sichtbaren Sterne.', 'Herschel’s “Garnet Star”, one of the largest stars visible to the naked eye.'],
  rwcep: ['Ein gelber Hyperriese, 2022/23 stark verdunkelt, vermutlich durch ausgestoßenen Staub.', 'A yellow hypergiant that dimmed strongly in 2022/23, probably due to ejected dust.'],
  rhocas: ['Ein gelber Hyperriese, der alle paar Jahrzehnte große Mengen Gas ausstößt; Temperatur und Radius schwanken stark (Temperatur 4500–8000 K).', 'A yellow hypergiant that ejects large amounts of gas every few decades; temperature and radius vary strongly (4,500–8,000 K).'],
  vvcep: ['Ein Roter Überriese, den ein heißer Begleitstern umkreist; die Parallaxe ist durch die Helligkeitsschwankungen unsicher.', 'A red supergiant orbited by a hot companion; its parallax is uncertain because of brightness variations.'],
  mira: ['Der erste bekannte veränderliche Stern: ein pulsierender Roter Riese, dessen Helligkeit in rund 332 Tagen um das Hundertfache schwankt. Sein Radius ändert sich dabei mit.', 'The first known variable star: a pulsating red giant whose brightness changes a hundredfold over about 332 days. Its radius changes with it.'],
  rdor: ['Der Stern mit dem größten scheinbaren Durchmesser am Himmel nach der Sonne. Auf ihm wurden mit ALMA einzelne riesige Konvektionszellen beobachtet.', 'The star with the largest apparent diameter in the sky after the Sun. ALMA has observed individual giant convection cells on it.'],
  ycvn: ['Ein Kohlenstoffstern, einer der rötesten Sterne des Himmels; Kohlenstoffmoleküle in seiner Atmosphäre schlucken das blaue Licht.', 'A carbon star, one of the reddest stars in the sky; carbon molecules in its atmosphere absorb the blue light.'],
  alfher: ['Ein Roter Überriese bzw. heller Riese im Herkules; der Radius ist unsicher (≈ 264–303 bzw. 284 ± 60 Sonnenradien).', 'A red supergiant or bright giant in Hercules; the radius is uncertain (≈ 264–303 or 284 ± 60 solar radii).'],
  altair: ['Dreht sich in knapp 8 Stunden einmal um sich selbst und ist dadurch deutlich abgeplattet; die Pole sind heißer als der Äquator (8600 gegenüber 6800 K). Die Drehachse ist um rund 60° gegen die Sichtlinie geneigt.', 'Rotates once in under 8 hours and is therefore clearly flattened; the poles are hotter than the equator (8,600 vs 6,800 K). The axis is tilted by about 60° to the line of sight.'],
  vega: ['Rotiert schnell und ist abgeplattet, zeigt uns aber fast genau einen Pol (Neigung höchstens 5°) und wirkt deshalb rund.', 'Rotates fast and is flattened, but shows us almost exactly one pole (tilt at most 5°) and therefore looks round.'],
  regulus: ['Dreht sich in 16 Stunden einmal und ist stark abgeplattet (Äquator 4,2, Pol 3,2 Sonnenradien). Die Lage der Drehachse ist hier nicht nachgebildet.', 'Rotates once in 16 hours and is strongly flattened (equator 4.2, pole 3.2 solar radii). The orientation of its axis is not modeled here.'],
  achernar: ['Einer der am stärksten abgeplatteten bekannten Sterne: Der Äquator ist rund 35 % größer als der Poldurchmesser. Als Be-Stern umgibt ihn zeitweise eine Gasscheibe (hier nicht gezeigt).', 'One of the most flattened stars known: its equatorial diameter is about 35% larger than the polar one. As a Be star it is at times surrounded by a gas disk (not shown here).'],
  alnilam: ['Der mittlere Gürtelstern des Orion, ein blauer Überriese. Interferometrie (VLT, 2025) zeigt einen schnellen Rotator mit stark abgeplatteter Form, gering geneigt. Die Lage der Drehachse ist hier nicht nachgebildet.', 'The middle star of Orion’s belt, a blue supergiant. Interferometry (VLT, 2025) shows a fast rotator with a strongly flattened shape, seen at low inclination. The orientation of its axis is not modeled here.'],
  siriusb: ['Ein Weißer Zwerg: etwa so viel Masse wie die Sonne in einem Körper kaum größer als die Erde.', 'A white dwarf: about as much mass as the Sun in a body barely larger than the Earth.'],
  proxima: ['Der nächste Stern nach der Sonne, ein Roter Zwerg und Flare-Stern mit starken Ausbrüchen und Sternflecken.', 'The nearest star after the Sun, a red dwarf and flare star with strong outbursts and starspots.'],
  barnard: ['Der Stern mit der größten Eigenbewegung am Himmel, ein alter Roter Zwerg.', 'The star with the largest proper motion in the sky, an old red dwarf.'],
  deneb: ['Ein weißer Überriese, einer der leuchtkräftigsten Sterne, die man mit bloßem Auge sieht. Radius aus Leuchtkraft und Temperatur berechnet.', 'A white supergiant, one of the most luminous stars visible to the naked eye. Radius computed from luminosity and temperature.'],
  rigel: ['Ein blauer Überriese im Orion, rund 120.000-mal so leuchtkräftig wie die Sonne.', 'A blue supergiant in Orion, about 120,000 times as luminous as the Sun.'],
  canopus: ['Der zweithellste Stern des Nachthimmels, ein weiß-gelber heller Riese.', 'The second-brightest star in the night sky, a yellow-white bright giant.'],
  polaris: ['Der Polarstern ist ein Cepheid, ein pulsierender Überriese; gezeigt ist die Hauptkomponente Polaris Aa.', 'Polaris is a Cepheid, a pulsating supergiant; shown is the main component Polaris Aa.'],
  arcturus: ['Der hellste Stern des Nordhimmels, ein Roter Riese, der schon den Wasserstoff im Kern verbraucht hat.', 'The brightest star in the northern sky, a red giant that has already used up the hydrogen in its core.'],
  aldebaran: ['Das rote „Auge des Stiers“, ein Roter Riese.', 'The red “eye of the bull”, a red giant.'],
  sirius: ['Der hellste Stern des Nachthimmels, begleitet vom Weißen Zwerg Sirius B.', 'The brightest star in the night sky, accompanied by the white dwarf Sirius B.'],
};

// ---------- Farbe aus der Temperatur: Schwarzkörper × CIE-1931-Normspektralwerte (Näherung Wyman, Sloan & Shirley 2013) → sRGB ----------
const g3 = (x, m, s1, s2) => { const t = (x - m) / (x < m ? s1 : s2); return Math.exp(-0.5 * t * t); };
const cmf = l => [1.056 * g3(l, 599.8, 37.9, 31.0) + 0.362 * g3(l, 442.0, 16.0, 26.7) - 0.065 * g3(l, 501.1, 20.4, 26.2),
  0.821 * g3(l, 568.8, 46.9, 40.5) + 0.286 * g3(l, 530.9, 16.3, 31.1), 1.217 * g3(l, 437.0, 11.8, 36.0) + 0.681 * g3(l, 459.0, 26.0, 13.8)];
export function starColor(T, sat = 1.4) {   // sat: Sättigung verstärkt, damit Sterntypen unterscheidbar bleiben (1 = exakt)
  let X = 0, Y = 0, Z = 0;
  for (let l = 380; l <= 780; l += 5) { const m = l * 1e-9, B = 1 / (m ** 5 * (Math.exp(1.4388e-2 / (m * T)) - 1)), c = cmf(l); X += B * c[0]; Y += B * c[1]; Z += B * c[2]; }
  let r = 3.2406 * X - 1.5372 * Y - 0.4986 * Z, g = -0.9689 * X + 1.8758 * Y + 0.0415 * Z, b = 0.0557 * X - 0.2040 * Y + 1.0570 * Z;
  const mn = Math.min(r, g, b); if (mn < 0) { r -= mn; g -= mn; b -= mn; }   // außerhalb des sRGB-Farbraums: entsättigen
  const mx = Math.max(r, g, b), enc = v => { v /= mx; return v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; };
  const c = [enc(r), enc(g), enc(b)], lu = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], o = c.map(v => Math.max(0, lu + (v - lu) * sat)), m2 = Math.max(...o);
  return o.map(v => v / m2);
}
// Randverdunklung (linear, V-Band), grob nach Claret (2000): kühle Sterne stärker
function limbU(T) { const P = [[2500, 0.85], [3500, 0.78], [4500, 0.72], [5800, 0.6], [7500, 0.53], [10000, 0.47], [20000, 0.38], [40000, 0.32]]; if (T <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (T <= P[i][0]) { const [a, ua] = P[i - 1], [b, ub] = P[i]; return ua + (ub - ua) * (T - a) / (b - a); } return 0.3; }
// Aussehen je Stern: Zellgröße, Kontrast, Hüllen und Effekte aus Temperatur, Masse, Radius und Leuchtkraftklasse
// Eigenheiten einzelner Riesen (gestaltet, Art nach Beobachtungen): cell = Zellen je Radius, plume = ungleichmäßige Hülle,
// dust = Staub vor der Scheibe, torus = Hülle als Ring um den Äquator, env = Stärke der Hülle
const LOOK = {
  betelgeuse: { cell: 1.15, plume: 0.8 },         // wenige riesige Zellen (Interferometrie, VLTI/ALMA), ungleichmäßige Gasausbrüche
  rdor: { cell: 1.0 },                            // einzelne riesige Zellen, mit ALMA beobachtet (Vlemmings et al. 2024)
  antares: { cell: 1.9, env: 0.75 },              // weit ausgedehnte, lichtschwache Atmosphäre
  mucep: { cell: 1.7, env: 1.15, plume: 0.5 },
  vvcep: { cell: 1.5, env: 0.9 },
  mira: { cell: 1.3, plume: 0.6 },                 // pulsierend, ungleichmäßige Hülle
  alfher: { cell: 1.6, env: 0.8 },
  epspeg: { cell: 2.2, env: 0.5 },
  vycma: { cell: 1.4, env: 1.7, plume: 1, dust: 0.45 },   // dichter, klumpiger Staubnebel, der den Stern teils verdeckt
  wohg64: { cell: 1.3, env: 1.4, torus: 1 },      // Staubtorus (VLTI/GRAVITY, Ohnaka et al. 2024)
  rwcep: { cell: 1.6, dust: 0.6, plume: 0.6 },    // 2022/23 von einer Staubwolke teils verdunkelt
  rhocas: { cell: 1.8, plume: 0.7 },              // stößt alle paar Jahrzehnte Gas aus
  ycvn: { cell: 1.4, env: 1.1 },                  // Kohlenstoffstern mit rußiger Hülle
};
// Kohlenstoffsterne: Moleküle (C₂, CN) schlucken das blaue Licht; Farbe deshalb röter als nach der Temperatur
const CARBON = new Set(['ycvn']), carb = c => { const o = [c[0], c[1] * 0.66, c[2] * 0.4], m = Math.max(...o); return o.map(v => v / m); };
export function starLook(s) {
  const T = s.T, M = s.M || 1, R = s.R, sg = R > 150;   // Überriesen und AGB-Sterne: wenige riesige Zellen, Gashülle
  const cool = Math.min(1, Math.max(0, (7500 - T) / 2500)), X = LOOK[s.id] || {}, tint = CARBON.has(s.id) ? carb : c => c;
  // Granulation: Zellen über den Radius ≈ R / (7 H), H ∝ T / g, g ∝ M / R² (Sonne: R/H ≈ 4600)
  const fine = Math.min(70, Math.max(3, 4600 * (M / R) / (T / 5772) / 7));
  return {
    col: tint(starColor(T)), hot: tint(starColor(T * 1.06)), cold: tint(starColor(T * 0.86)), colP: tint(starColor(s.Tp || T)),
    ld: limbU(T), fine, giant: sg ? 1 : 0,
    conv: 0.4 * cool * (s.id === 'siriusb' ? 0 : 1),
    env: X.env ?? (T < 4600 && sg ? 1 : s.id === 'rhocas' || s.id === 'rwcep' ? 0.7 : 0),
    cell: X.cell ?? 1.5, plume: X.plume || 0, dust: X.dust || 0, torus: X.torus || 0,
    // Korona: Zwerge und Unterriesen; unter den Riesen nur die wärmeren (G bis früher K). Kühlere Riesen wie Arktur
    // haben kaum heißes koronales Gas („Trennlinie“, Linsky & Haisch 1979)
    corona: T < 7200 && (R < 5 || (T > 4600 && R < 30)) ? 1 : 0, wind: T > 9000 ? 1 : 0,
    spots: s.spots || 0, flare: s.flare || 0, q: s.q || 1, inc: s.inc ?? 90,
    gd: s.Tp ? Math.pow(s.Tp / T, 2) : 1,   // Helligkeit Pol/Äquator im sichtbaren Licht (grob)
  };
}

// Rechnung in Einheiten des Sternradius (genau auch für Weiße Zwerge in 8 kpc Entfernung). Aus der Ferne zeigt das Modell
// dieselbe Markierung wie die Leuchtpunkte der Kosmos-Ansicht (uMkS: Größe in Welteinheiten, uMk: kleinster/größter
// Durchmesser in Bildpunkten); sobald die echte Scheibe größer ist als die Markierung, zeigt es nur noch die echte Größe.
const VERT = `uniform float uR, uExt, uPx, uMkS; uniform vec2 uMk; varying vec3 vP, vC; varying vec2 vQ; varying float vM, vA, vB, vDp;
  void main() {
    vec3 cw = (modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz, c = cw / uR; float D = length(c);
    vec3 w = c / D, up = abs(w.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), u = normalize(cross(up, w)), v = cross(w, u);
    float E = uExt, h = D > E * 1.0005 ? E * D / sqrt(D * D - E * E) : D * 60.0;
    vDp = 1.0 / (D * uPx);                                                 // Sternradius in Bildpunkten
    float px = uMkS / (length(cw) * uPx); vM = clamp(px, uMk.x, uMk.y); vA = max(0.95, min(1.0, px * px / (vM * vM)));
    vB = smoothstep(0.6, 1.0, 2.0 * vDp / vM);
    if (vB < 0.002) h = 0.0;
    h = max(h, 0.6 * vM * uPx * D);
    vQ = position.xy * h; vP = c + u * vQ.x + v * vQ.y; vC = c;
    gl_Position = projectionMatrix * vec4(vP * uR, 1.0);
  }`;
const FRAG = `precision highp float;
  varying vec3 vP, vC; varying vec2 vQ; varying float vM, vA, vB, vDp;
  uniform vec3 uMkCol;
  uniform float uCell, uPlume, uDust, uTorus, uExt, uR, uQ, uLd, uFine, uGiant, uConv, uEnv, uCorona, uWind, uSpots, uFlare, uGd, uTime, uOp, uPx, uSeed, uGlow;
  uniform vec3 uCol, uHot, uCold, uColP, uAxis, uAxisW; uniform float uSpin; uniform mat3 uCamRot;
  vec3 h33(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
  float vn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h33(i).x, h33(i + vec3(1,0,0)).x, f.x), mix(h33(i + vec3(0,1,0)).x, h33(i + vec3(1,1,0)).x, f.x), f.y),
               mix(mix(h33(i + vec3(0,0,1)).x, h33(i + vec3(1,0,1)).x, f.x), mix(h33(i + vec3(0,1,1)).x, h33(i + vec3(1,1,1)).x, f.x), f.y), f.z); }
  float fbm(vec3 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.03 + 11.7; a *= 0.5; } return s * 1.0667; }
  // Zellen (Worley, verzerrt): helle aufsteigende Zellen mit weichem Verlauf, schmale dunkle Bahnen dazwischen
  float cells(vec3 p, float t, float lw) {
    p += (vec3(vn(p * 0.9 + 3.1), vn(p * 0.9 + 17.3), vn(p * 0.9 + 29.7)) - 0.5) * 1.1;
    vec3 i = floor(p), f = fract(p); float d1 = 8.0, d2 = 8.0, b = 0.0;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
      vec3 g = vec3(x, y, z), o = h33(i + g + uSeed); vec3 oo = 0.5 + 0.38 * sin(t * (0.6 + o) + 6.2831 * o);
      float d = length(g + oo - f); if (d < d1) { d2 = d1; d1 = d; b = o.z; } else if (d < d2) d2 = d; }
    float lane = smoothstep(0.0, lw, d2 - d1), core = 1.0 - smoothstep(0.0, 1.0, d1);
    return lane * (0.6 + 0.4 * core) * (0.75 + 0.5 * b); }
  void main() {
    float rm = length(vQ) / length(vC) / uPx * 2.0 / vM, mk = rm < 1.0 ? (1.0 - rm * rm) * (1.0 - rm * rm) * 0.9 * vA : 0.0;   // wie die Leuchtpunkte
    if (vB < 0.002) { if (rm >= 1.0) discard; gl_FragColor = vec4(uMkCol * mk * uOp, 0.0); return; }
    vec3 dir = normalize(vP), oc = -vC; float D = length(vC);
    // Ellipsoid (Achse uAxis, Polradius uQ · R) → Einheitskugel
    float k = 1.0 / uQ - 1.0;
    vec3 o2 = oc + k * dot(oc, uAxis) * uAxis, d2 = dir + k * dot(dir, uAxis) * uAxis;
    float A = dot(d2, d2), B = dot(o2, d2), imp = length(o2 - d2 * (B / A)), disc = A * (1.0 - imp * imp);   // imp: Abstand des Sehstrahls vom Mittelpunkt
    float aa = max(uPx * D * 1.2, 0.002);
    float edge = 1.0 - smoothstep(1.0 - aa, 1.0 + aa, imp);
    vec3 col = vec3(0.0); float alpha = 0.0;
    float t = uTime;
    if (disc > 0.0) {
      float th = (-B - sqrt(disc)) / A; vec3 s = o2 + d2 * th;             // Punkt auf der Einheitskugel (Sichtraum)
      vec3 n = normalize(s + k * dot(s, uAxis) * uAxis);                  // Normale des Ellipsoids
      float mu = max(0.0, dot(n, -dir));
      vec3 sw = uCamRot * s;                                               // Lage auf dem Stern (Weltraum) für das Muster
      if (uSpin != 0.0) { float a = -uSpin * t, ca = cos(a), sa = sin(a); sw = sw * ca + cross(uAxisW, sw) * sa + uAxisW * dot(uAxisW, sw) * (1.0 - ca); }   // Drehung (gestaltet)
      float lat = dot(s, uAxis);
      float ld = 1.0 - uLd * (1.0 - mu);
      // Konvektion: Granulation nach Skalenhöhe, bei Riesen zusätzlich wenige große Zellen
      float g = 0.5, dpx = D * uPx;                                          // Sternradien je Bildpunkt
      if (uConv > 0.0) {
        float fa = smoothstep(1.5, 6.0, 1.0 / uFine / dpx);                   // unaufgelöste Granulation verschwimmt
        float c1 = fa > 0.0 ? cells(sw * uFine + uSeed, t * 0.35, 0.5) : 0.5; c1 = mix(0.5, c1, fa * mix(1.0, 0.55, smoothstep(12.0, 40.0, uFine)));
        float c2 = uGiant > 0.5 ? cells(sw * uCell + uSeed * 2.0, t * 0.07, 0.55) : 0.5;
        g = uGiant > 0.5 ? c2 * 0.85 + (c1 - 0.5) * 0.08 + 0.12 : c1;
        g = mix(g, fbm(sw * 2.5 + t * 0.03), 0.15);
      } else { vec3 wq = sw * 5.0 + vec3(fbm(sw * 2.0 + t * 0.02), fbm(sw * 2.0 + 7.0), 0.0) * 1.5; g = 0.5 + 0.55 * (fbm(wq + t * 0.03) - 0.5); }   // heiße Sterne: ohne Konvektionszellen, leichte Schlieren
      float I = ld * (1.0 + (uConv > 0.0 ? uConv : 0.3) * (g - 0.5) * 2.2);
      vec3 base = mix(uCol, uColP, lat * lat);                             // Pole heißer bei schnellen Rotatoren
      I *= mix(1.0, uGd, lat * lat) / mix(1.0, uGd, 0.5);
      vec3 c = mix(base, mix(uCold, uHot, clamp(g, 0.0, 1.0)), min(1.0, uConv * 2.2));
      c = mix(c, uCold * mix(vec3(1.0), vec3(1.0, 0.7, 0.45), min(1.0, uConv * 2.5)), pow(1.0 - mu, 1.2) * 0.75);   // zum Rand höhere, kühlere Schichten: röter
      // Staub vor der Scheibe (VY CMa, RW Cep): dunkle, rötliche Schwaden
      if (uDust > 0.0) { float dd = smoothstep(0.48, 0.72, fbm(sw * 2.2 + uSeed * 3.0 + t * 0.004)) * uDust; I *= 1.0 - 0.75 * dd; c = mix(c, c * vec3(0.85, 0.5, 0.32), dd); }
      // Flecken (aktive Sterne): in Bändern mittlerer Breite
      if (uSpots > 0.0) { float sp = fbm(sw * 5.0 + vec3(uSeed) + t * 0.01); float band = smoothstep(0.02, 0.25, abs(lat)) * (1.0 - smoothstep(0.45, 0.75, abs(lat)));
        float sb = band * min(1.0, uSpots * 2.0), th = 0.75 - 0.09 * uSpots, pen = smoothstep(th - 0.03, th + 0.01, sp) * sb, umb = smoothstep(th + 0.03, th + 0.06, sp) * sb;   // Hof und Kern
        I *= 1.0 - 0.35 * pen - 0.5 * umb; c = mix(c, c * vec3(1.0, 0.75, 0.55), pen); }
      float Lm = 1.0 - exp(-I * 2.4);                                      // Belichtung nur der Helligkeit: Farbton bleibt
      col = mix(c / max(max(c.r, c.g), max(c.b, 1e-3)) * Lm, vec3(Lm), pow(Lm, 3.0) * 0.26) * 1.06 * edge; alpha = edge;   // helle Mitte wirkt weißlich (Blendung)
    }
    // Außen: Leuchtschein, Korona, Protuberanzen, Wind, Gashülle (gestaltet)
    float q = max(imp, 1.0), x = q - 1.0;
    vec3 rel = normalize(uCamRot * (dir * dot(vC, dir) - vC) + 1e-30);   // Richtung vom Mittelpunkt zum nächsten Punkt des Sehstrahls (Welt)
    float lim = 1.0 - uLd;                                                 // Helligkeit am Rand der Scheibe
    vec3 halo = uCol * uGlow * (exp(-x * 14.0) * 0.3 * lim + exp(-x * 4.0) * 0.12 + 0.05 / (q * q * q) * exp(-x * 0.8));
    if (uCorona > 0.0) { float st = fbm(rel * 5.0 + vec3(0.0, 0.0, t * 0.03)); float ray = pow(st, 3.0) * 2.2;
      halo += mix(uCol, vec3(1.0, 0.95, 0.85), 0.35) * uCorona * ray * exp(-x * 2.2) * 0.32; }
    if (uFlare > 0.0) { float pr = fbm(rel * 14.0 + vec3(t * 0.08)); float band = exp(-x * 22.0) * step(0.0, x);
      halo += vec3(1.0, 0.35, 0.3) * uFlare * smoothstep(0.55, 0.75, pr) * band * 1.2 * smoothstep(0.0, 0.01, x); }
    if (uWind > 0.0) halo += mix(uCol, vec3(0.6, 0.8, 1.0), 0.5) * uWind * exp(-x * 1.2) * 0.12;
    if (uEnv > 0.0) { float e = fbm(rel * 2.4 + vec3(uSeed, 0.0, t * 0.01)), e2 = fbm(rel * 7.0 + 3.0 + t * 0.015);
      float w = exp(-x / (0.55 * uEnv)) * (0.55 + 0.9 * e * e2);
      if (uPlume > 0.0) w *= max(0.0, 1.0 + uPlume * (fbm(rel * 0.9 + vec3(uSeed * 1.7, 2.0, t * 0.006)) - 0.5) * 4.5);   // ungleichmäßige Ausbrüche
      if (uTorus > 0.0) { vec3 rv = normalize(dir * dot(vC, dir) - vC + 1e-30); float la = dot(rv, uAxis); w *= mix(1.0, 0.12 + 1.7 * exp(-la * la / 0.12), uTorus); }   // Staubring um den Äquator
      vec3 ec = mix(vec3(0.9, 0.32, 0.12), vec3(1.0, 0.6, 0.3), e2);
      halo += ec * w * uEnv * 0.35; }
    halo *= 1.0 - smoothstep(0.5 * uExt, 0.92 * uExt, q);                  // Schein endet sicher vor dem Rand der Bildtafel (kein Rechteck)
    col += (1.0 - exp(-halo * 2.0)) * (1.0 - alpha);
    col = col * vB + uMkCol * mk * (1.0 - vB); alpha *= vB;
    gl_FragColor = vec4(col * uOp, alpha * uOp);
  }`;

// Ein Stern als Billboard mit Strahlverfolgung (exakte Perspektive, keine Größengrenze). R in Welteinheiten.
export class StarModel {
  constructor(s, R, opt = {}) {
    const L = this.look = starLook(s), V = a => new THREE.Vector3(...a);
    const ext = L.env ? 1 + 2.4 * L.env * (L.plume ? 1.15 : 1) : L.corona ? 3.2 : L.wind ? 3 : 2.6;
    this.uni = {
      uR: { value: R }, uExt: { value: ext }, uQ: { value: L.q }, uLd: { value: L.ld }, uFine: { value: L.fine }, uGiant: { value: L.giant }, uConv: { value: L.conv },
      uEnv: { value: L.env }, uCell: { value: L.cell }, uPlume: { value: L.plume }, uDust: { value: L.dust }, uTorus: { value: L.torus }, uCorona: { value: L.corona }, uWind: { value: L.wind }, uSpots: { value: L.spots }, uFlare: { value: L.flare }, uGd: { value: L.gd },
      uTime: { value: 0 }, uOp: { value: 1 }, uPx: { value: 0.001 }, uMkS: { value: opt.mkSize ?? 0 }, uMk: { value: new THREE.Vector2(...(opt.mkPx || [0, 0])) }, uMkCol: { value: V(L.col.map(x => x * 0.9)) }, uSeed: { value: (s.id.length * 7.31 + s.id.charCodeAt(0)) % 17 }, uGlow: { value: opt.glow ?? 1 },
      uCol: { value: V(L.col) }, uHot: { value: V(L.hot) }, uCold: { value: V(L.cold) }, uColP: { value: V(L.colP) },
      uAxis: { value: new THREE.Vector3(0, 0, 1) }, uAxisW: { value: new THREE.Vector3(0, 0, 1) }, uSpin: { value: opt.spin || 0 }, uCamRot: { value: new THREE.Matrix3() },
    };
    this.axisW = (opt.axis || new THREE.Vector3(0, 0, 1)).clone().normalize(); this.uni.uAxisW.value.copy(this.axisW);
    this.mat = new THREE.ShaderMaterial({ uniforms: this.uni, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4;
  }
  // pro Bild: Kamera, Zeit (s), Winkel eines Bildpunkts (rad), Markierung in Bildpunkten [min, max]
  update(cam, time, px, mk) {
    const u = this.uni;
    u.uCamRot.value.setFromMatrix4(cam.matrixWorld); u.uTime.value = time; u.uPx.value = px; if (mk) u.uMk.value.set(mk[0], mk[1]);
    u.uAxis.value.copy(this.axisW).transformDirection(cam.matrixWorldInverse);
  }
}
