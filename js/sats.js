// Satelliten um die Erde: Bahnelemente (GP/OMM von CelesTrak), Lage nach SGP4 (vendor/satellite.js, MIT), Texte.
// Die App bringt einen Vorrat an Elementen mit (data/sats.json, tools/sats_fetch.py) und holt beim Öffnen der Erde frische,
// höchstens alle 6 Stunden und nach den Nutzungsregeln von CelesTrak: einzelne Objekte als CSV, bei jeder Antwort außer
// HTTP 200 sofort aufhören und einen Tag lang nicht mehr fragen.
import { json2satrec, propagate, gstime } from '../vendor/satellite.js';
import { tl, EN } from './i18n.js';

// size: größte Ausdehnung in Metern (für Markierung und Anflug), model: Bauplan in js/probes3d.js
// att: Lage im Flug – 'lvlh' (Längsachse in Flugrichtung, Unterseite zur Erde), 'nadir' (Instrumente zur Erde),
// 'inertial' (Teleskop quer zur Sonne), 'zenith' (Fermi: Gammastrahlen-Teleskop nach oben)
export const SATS = [
  { id: 25544, key: 'iss', de: 'ISS', en: 'ISS', tde: 'Raumstation', ten: 'Space station', size: 109, model: 'iss', att: 'lvlh', wde: 'Internationale Raumstation', wen: 'International Space Station',
    text: ['Die Internationale Raumstation von NASA, Roskosmos, ESA, JAXA und CSA wird seit 1998 gebaut und ist seit November 2000 ständig bewohnt. Sie misst rund 109 × 73 Meter, wiegt etwa 420 Tonnen und umrundet die Erde in gut 90 Minuten – am Himmel ist sie nach Sonne und Mond oft das hellste Objekt. Zum Ende ihres Betriebs (geplant um 2030) soll sie gezielt über dem Pazifik zum Absturz gebracht werden (NASA).',
      'The International Space Station of NASA, Roscosmos, ESA, JAXA and CSA has been under construction since 1998 and permanently crewed since November 2000. It measures about 109 × 73 meters, weighs about 420 tonnes and circles Earth in just over 90 minutes – after the Sun and Moon it is often the brightest object in the sky. At the end of its operation (planned around 2030) it is to be brought down over the Pacific in a controlled way (NASA).'] },
  { id: 48274, key: 'css', de: 'Tiangong', en: 'Tiangong', tde: 'Raumstation', ten: 'Space station', size: 56, model: 'css', att: 'lvlh', wde: 'Chinesische Raumstation', wen: 'Tiangong space station',
    text: ['Die chinesische Raumstation „Himmelspalast“: Das Kernmodul Tianhe startete im April 2021, die Labormodule Wentian und Mengtian folgten 2022 und bilden mit ihm ein T. Die Station ist ständig mit drei Raumfahrern besetzt, beim Mannschaftswechsel mit sechs. Angedockt sind meist ein Shenzhou-Raumschiff und ein Tianzhou-Frachter.',
      'China’s space station, the “Heavenly Palace”: the core module Tianhe launched in April 2021, and the laboratory modules Wentian and Mengtian followed in 2022, forming a T with it. The station is permanently crewed by three astronauts, six during crew handovers. Usually a Shenzhou spacecraft and a Tianzhou cargo ship are docked.'] },
  { id: 20580, key: 'hst', de: 'Hubble', en: 'Hubble', tde: 'Weltraumteleskop', ten: 'Space telescope', size: 13.2, model: 'hst', att: 'inertial', wde: 'Hubble-Weltraumteleskop', wen: 'Hubble Space Telescope',
    text: ['Das Weltraumteleskop von NASA und ESA ist seit April 1990 im All: 13,2 Meter lang, 11 Tonnen schwer, mit einem Hauptspiegel von 2,4 Metern. Fünf Shuttle-Missionen haben es repariert und erneuert, zuletzt 2009. Seit 2024 richtet es sich mit nur einem Kreisel aus, um die übrigen zu schonen (NASA). Die Bahn sinkt langsam durch die dünne Hochatmosphäre.',
      'The NASA/ESA space telescope has been in space since April 1990: 13.2 meters long, 11 tonnes, with a 2.4-meter primary mirror. Five Shuttle missions repaired and upgraded it, the last in 2009. Since 2024 it has been pointing with only one gyroscope to spare the others (NASA). Its orbit slowly decays in the thin upper atmosphere.'] },
  { id: 25867, key: 'cxo', de: 'Chandra', en: 'Chandra', tde: 'Röntgenteleskop', ten: 'X-ray telescope', size: 19.5, model: 'cxo', att: 'inertial', wde: 'Chandra (Teleskop)', wen: 'Chandra X-ray Observatory',
    text: ['Das Röntgenteleskop der NASA startete im Juli 1999. Seine vier ineinander geschachtelten Spiegelpaare fangen Röntgenlicht in streifendem Einfall und bilden es schärfer ab als jedes andere Röntgenteleskop. Die lang gestreckte Bahn führt bis gut ein Drittel der Strecke zum Mond hinaus, weit über die Strahlungsgürtel; für einen Umlauf braucht es gut zweieinhalb Tage.',
      'NASA’s X-ray telescope launched in July 1999. Its four nested pairs of mirrors catch X-rays at grazing incidence and image them more sharply than any other X-ray telescope. Its elongated orbit reaches a good third of the way to the Moon, far beyond the radiation belts; one orbit takes about two and a half days.'] },
  { id: 33053, key: 'fermi', de: 'Fermi', en: 'Fermi', tde: 'Gammastrahlen-Teleskop', ten: 'Gamma-ray telescope', size: 9, model: 'fermi', att: 'zenith', wde: 'Fermi Gamma-ray Space Telescope', wen: 'Fermi Gamma-ray Space Telescope',
    text: ['Das Gammastrahlen-Teleskop der NASA (gestartet im Juni 2008) mustert mit seinem Large Area Telescope alle drei Stunden den ganzen Himmel. Der Burst Monitor darunter registriert Gammablitze, darunter 2017 den ersten zusammen mit Gravitationswellen beobachteten (GW170817).',
      'NASA’s gamma-ray telescope (launched June 2008) scans the entire sky every three hours with its Large Area Telescope. The Burst Monitor beneath it records gamma-ray bursts, including in 2017 the first one observed together with gravitational waves (GW170817).'] },
  { id: 25994, key: 'terra', de: 'Terra', en: 'Terra', tde: 'Erdbeobachtung', ten: 'Earth observation', size: 14, model: 'terra', att: 'nadir', wde: 'Terra (Satellit)', wen: 'Terra (satellite)',
    text: ['Das Flaggschiff des NASA-Erdbeobachtungssystems (gestartet im Dezember 1999) misst mit fünf Instrumenten, darunter MODIS und ASTER, Wolken, Wälder, Meere, Eis und Brände. Aus MODIS-Aufnahmen stammt auch die Blue-Marble-Karte dieser Erde. Die Bahn führt über beide Pole (sonnensynchron).',
      'The flagship of NASA’s Earth Observing System (launched December 1999) measures clouds, forests, oceans, ice and fires with five instruments, including MODIS and ASTER. The Blue Marble map of this Earth also comes from MODIS images. Its orbit passes over both poles (sun-synchronous).'] },
  { id: 49260, key: 'landsat9', de: 'Landsat 9', en: 'Landsat 9', tde: 'Erdbeobachtung', ten: 'Earth observation', size: 10, model: 'landsat', att: 'nadir', wde: 'Landsat 9', wen: 'Landsat 9',
    text: ['Der jüngste Landsat-Satellit von NASA und USGS (gestartet im September 2021) setzt die längste ununterbrochene Aufnahmereihe der Erdoberfläche fort, die 1972 begann. Zusammen mit Landsat 8 fotografiert er jeden Ort alle acht Tage, mit bis zu 15 Metern Auflösung.',
      'The newest Landsat satellite of NASA and USGS (launched September 2021) continues the longest unbroken record of Earth’s surface, which began in 1972. Together with Landsat 8 it images every place every eight days, at up to 15 meters resolution.'] },
  { id: 54234, key: 'noaa21', de: 'NOAA 21', en: 'NOAA 21', tde: 'Wettersatellit', ten: 'Weather satellite', size: 11, model: 'jpss', att: 'nadir', wde: 'NOAA-21', wen: 'NOAA-21',
    text: ['Polar umlaufender Wettersatellit von NOAA und NASA (gestartet im November 2022 als JPSS-2). Sein Instrument VIIRS ist baugleich mit dem des Satelliten Suomi NPP, aus dessen Aufnahmen die Karte der Nachtlichter dieser Erde stammt (NASA Black Marble).',
      'Polar-orbiting weather satellite of NOAA and NASA (launched November 2022 as JPSS-2). Its VIIRS instrument is identical to the one on the Suomi NPP satellite, whose images produced the night-lights map of this Earth (NASA Black Marble).'] },
  { id: 60133, key: 'goes19', de: 'GOES 19', en: 'GOES 19', tde: 'Wettersatellit (geostationär)', ten: 'Weather satellite (geostationary)', size: 24, model: 'goes', att: 'nadir', wde: 'Geostationary Operational Environmental Satellite', wen: 'GOES-19',
    text: ['Geostationärer Wettersatellit von NOAA und NASA (gestartet im Juni 2024 als GOES-U), seit April 2025 „GOES-Ost“ über dem Äquator bei 75,2° West. In 35.786 Kilometern Höhe dreht er sich genau mit der Erde und sieht ständig Amerika und den Atlantik; er fotografiert alle zehn Minuten die ganze Erdscheibe und kartiert Blitze.',
      'Geostationary weather satellite of NOAA and NASA (launched June 2024 as GOES-U), since April 2025 “GOES East” above the equator at 75.2° West. At 35,786 kilometers altitude it turns exactly with Earth and constantly sees the Americas and the Atlantic; it images the full Earth disk every ten minutes and maps lightning.'] },
];
export const satById = new Map(SATS.map(s => [s.id, s]));
export const satName = s => EN ? s.en : s.de;
export const satType = s => tl(s.tde, s.ten);
export const satText = s => s.text[EN ? 1 : 0];
export const satWiki = s => EN ? 'en:' + s.wen : s.wde;

const NUM = new Set(['MEAN_MOTION', 'ECCENTRICITY', 'INCLINATION', 'RA_OF_ASC_NODE', 'ARG_OF_PERICENTER', 'MEAN_ANOMALY', 'EPHEMERIS_TYPE',
  'NORAD_CAT_ID', 'ELEMENT_SET_NO', 'REV_AT_EPOCH', 'BSTAR', 'MEAN_MOTION_DOT', 'MEAN_MOTION_DDOT']);
const KEY = 'satGP', BLOCK = 'satGPblock', MAX_AGE = 6 * 3600e3;
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* voll */ } } };

function apply(list, src) {
  for (const gp of list) {
    const s = satById.get(+gp.NORAD_CAT_ID); if (!s) continue;
    if (s.gp && s.gp.EPOCH >= gp.EPOCH) continue;       // nie ältere Elemente über neuere legen
    try { const rec = json2satrec(gp); if (rec.error) continue; s.gp = gp; s.rec = rec; s.src = src; s.epoch = new Date(gp.EPOCH + 'Z'); }
    catch { /* unbrauchbarer Datensatz */ }
  }
}
let loading = null;
// Vorrat und Zwischenspeicher laden; frische Elemente im Hintergrund holen (onFresh, wenn neue da sind)
export function loadSats(onFresh) {
  if (loading) return loading;
  loading = (async () => {
    try { const j = await fetch('data/sats.json').then(r => r.ok ? r.json() : null); if (j) apply(j.gp, 'bundle'); } catch { /* offline ohne Vorrat */ }
    const c = store.get(KEY); if (c && c.gp) apply(c.gp, 'live');
    const blocked = store.get(BLOCK), fresh = c && Date.now() - c.t < MAX_AGE;
    if (!fresh && !(blocked && Date.now() < blocked) && navigator.onLine !== false) refresh(c).then(n => n && onFresh && onFresh()).catch(() => {});
    return SATS.filter(s => s.rec);
  })();
  return loading;
}
async function refresh(prev) {
  const got = []; let fails = 0;
  for (const s of SATS) {
    let r;
    try { r = await fetch(`https://celestrak.org/NORAD/elements/gp.php?CATNR=${s.id}&FORMAT=CSV`, { cache: 'no-store' }); fails = 0; }
    catch { if (++fails >= 2) break; continue; }   // kein Netz: beim nächsten Öffnen erneut
    if (r.status !== 200) { store.set(BLOCK, Date.now() + 24 * 3600e3); break; }
    const [h, row] = (await r.text()).trim().split(/\r?\n/); if (!row) continue;
    const k = h.split(','), v = row.split(','), gp = {};
    k.forEach((x, i) => { gp[x] = NUM.has(x) ? +v[i] : v[i]; });
    got.push(gp);
  }
  if (!got.length) return 0;
  const keep = ((prev && prev.gp) || []).filter(g => !got.some(x => x.NORAD_CAT_ID === g.NORAD_CAT_ID));
  store.set(KEY, { t: Date.now(), gp: [...keep, ...got] });
  apply(got, 'live');
  return got.length;
}

// Zustand zur Zeit date: Lage erdfest (km, x zum Nullmeridian, z zum Nordpol) und Geschwindigkeit im Inertialsystem
export function satState(s, date) {
  if (!s.rec) return null;
  const pv = propagate(s.rec, date); if (!pv || !pv.position) return null;
  const g = gstime(date), c = Math.cos(g), sn = Math.sin(g), p = pv.position, v = pv.velocity;
  const ecef = [p.x * c + p.y * sn, -p.x * sn + p.y * c, p.z];
  const r = Math.hypot(...ecef), lat = Math.asin(ecef[2] / r), lon = Math.atan2(ecef[1], ecef[0]);
  return { ecef, eci: [p.x, p.y, p.z], vel: [v.x, v.y, v.z], speed: Math.hypot(v.x, v.y, v.z), r, lat, lon, gst: g };
}
// Ein Umlauf (inertial) als erdfeste Lagen zum Zeitpunkt date (für die Bahnlinie im gleichen Bezugssystem wie der Satellit)
export function satOrbit(s, date, N = 240) {
  if (!s.rec) return [];
  const P = 2 * Math.PI / s.rec.no * 60e3, g = gstime(date), c = Math.cos(g), sn = Math.sin(g), out = [];   // no: rad/min
  for (let k = 0; k < N; k++) {
    const pv = propagate(s.rec, new Date(date.getTime() + (k / N - 0.5) * P)); if (!pv || !pv.position) continue;
    const p = pv.position; out.push([p.x * c + p.y * sn, -p.x * sn + p.y * c, p.z]);
  }
  return out;
}
export const satPeriodMin = s => s.rec ? 2 * Math.PI / s.rec.no : 0;
// Höhe über dem Ellipsoid (WGS 84) aus erdfester Lage
export function geodetic(ecef) {
  const a = 6378.137, f = 1 / 298.257223563, e2 = f * (2 - f), [x, y, z] = ecef, p = Math.hypot(x, y);
  let lat = Math.atan2(z, p * (1 - e2)), h = 0;
  for (let i = 0; i < 5; i++) { const sl = Math.sin(lat), N = a / Math.sqrt(1 - e2 * sl * sl); h = p / Math.cos(lat) - N; lat = Math.atan2(z, p * (1 - e2 * N / (N + h))); }
  return { lat, lon: Math.atan2(y, x), h };
}
