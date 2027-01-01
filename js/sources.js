// Öffentlich zugängliche Bildquellen. Jede Quelle lässt sich in den Einstellungen an- und abschalten.
// kind: 'search'  -> Bildersuche zu einem Objekt (NASA-Bildarchiv)
//       'survey'  -> Himmelsdurchmusterung (HiPS beim CDS Straßburg), Ausschnitt über hips2fits
//       'feed'    -> eigene Rubrik unter „Entdecken"
// com (Durchmusterungen): kommerzielle Nutzung laut Lizenz der Quelle erlaubt (true), ausgeschlossen (false), ungeklärt (null).
//   Stand 01.01.2027: DSS CC BY-NC-SA (archive.stsci.edu/dss/copyright.html), Mellinger „All rights reserved“;
//   SDSS „any purpose“ mit Bildnennung; Legacy Surveys CC BY 4.0; ESA/Hubble, ESA/Webb CC BY 4.0; Gaia „open and free to use“ mit Nennung ESA/Gaia/DPAC;
//   ESO-Archivdaten (VISTA, VST) CC BY 4.0 laut Metadaten der HiPS; SPHEREx „Courtesy NASA/JPL-Caltech“ nach JPL Image Use Policy („any purpose“).
// Die HiPS-Kacheln selbst (Aufbereitung CDS) stehen unter ODbL 1.0 (Nennung CDS/Universität Straßburg).
import { tl } from './i18n.js';
const G_NASA = tl('NASA-Bildarchiv', 'NASA image library'), G_HR = tl('Hochauflösend (nur einzelne Himmelsregionen)', 'High resolution (selected sky regions only)'),
  G_SV = tl('Himmelsdurchmusterungen (Universitäten & Observatorien)', 'Sky surveys (universities & observatories)'), G_FD = tl('Rubriken unter „Entdecken"', 'Sections under “Explore”');
export const SOURCES = [
  { id: 'nasa', tag: 'NASA', kind: 'search', group: G_NASA, name: 'NASA Image and Video Library',
    org: 'NASA', desc: tl('Offizielle Aufnahmen von NASA-Teleskopen und -Missionen zum angetippten Objekt.', 'Official images from NASA telescopes and missions of the tapped object.'), url: 'https://images.nasa.gov', on: true },
  { id: 'hubble', tag: 'Hubble', kind: 'search', group: G_NASA, name: tl('Hubble-Weltraumteleskop', 'Hubble Space Telescope'), suffix: 'Hubble',
    org: 'NASA / ESA / STScI', desc: tl('Hubble-Aufnahmen aus dem NASA-Archiv.', 'Hubble images from the NASA archive.'), url: 'https://science.nasa.gov/mission/hubble/', on: true },
  { id: 'webb', tag: 'Webb', kind: 'search', group: G_NASA, name: tl('James-Webb-Weltraumteleskop', 'James Webb Space Telescope'), suffix: 'Webb',
    org: 'NASA / ESA / CSA / STScI', desc: tl('JWST-Aufnahmen aus dem NASA-Archiv.', 'JWST images from the NASA archive.'), url: 'https://science.nasa.gov/mission/webb/', on: true },
  { id: 'chandra', tag: 'Chandra', kind: 'search', group: G_NASA, name: tl('Chandra-Röntgenobservatorium', 'Chandra X-ray Observatory'), suffix: 'Chandra',
    org: 'NASA / Harvard-Smithsonian CfA', desc: tl('Röntgenaufnahmen, betrieben vom Smithsonian Astrophysical Observatory in Cambridge (USA).', 'X-ray images, operated by the Smithsonian Astrophysical Observatory in Cambridge (USA).'), url: 'https://chandra.si.edu', on: false },
  { id: 'spitzer', tag: 'Spitzer', kind: 'search', group: G_NASA, name: tl('Spitzer-Weltraumteleskop', 'Spitzer Space Telescope'), suffix: 'Spitzer',
    org: 'NASA / JPL-Caltech', desc: tl('Infrarotaufnahmen, Datenzentrum am California Institute of Technology.', 'Infrared images, data center at the California Institute of Technology.'), url: 'https://www.spitzer.caltech.edu', on: false },

  { id: 'jwst', kind: 'survey', com: true, group: G_HR, name: tl('James Webb (JWST) – Pressebilder', 'James Webb (JWST) – press images'), hips: 'CDS/P/JWST/EPO',
    pref: 1, res: 0.06, maxFov: 0.25, org: tl('NASA / ESA / CSA, als HiPS beim CDS Straßburg', 'NASA / ESA / CSA, as HiPS at CDS Strasbourg'), desc: tl('Veröffentlichte Webb-Aufnahmen, lagerichtig in den Himmel eingepasst. Erscheint beim tiefen Zoom automatisch, wo vorhanden.', 'Published Webb images, fitted into the sky in the correct position. Appears automatically when zooming in deeply, where available.'), url: 'https://science.nasa.gov/mission/webb/', on: true },
  { id: 'hstepo', kind: 'survey', com: true, group: G_HR, name: tl('Hubble (HST) – Pressebilder', 'Hubble (HST) – press images'), hips: 'CDS/P/HST/EPO',
    pref: 2, res: 0.08, maxFov: 0.4, org: tl('NASA / ESA, als HiPS beim CDS Straßburg', 'NASA / ESA, as HiPS at CDS Strasbourg'), desc: tl('Veröffentlichte Hubble-Aufnahmen, lagerichtig eingepasst.', 'Published Hubble images, fitted in the correct position.'), url: 'https://science.nasa.gov/mission/hubble/', on: true },
  { id: 'legacy', kind: 'survey', com: true, group: G_HR, name: 'DESI Legacy Surveys DR10', hips: 'CDS/P/DESI-Legacy-Surveys/DR10/color',
    pref: 4, res: 0.26, maxFov: 2, org: 'Legacy Surveys / D. Lang (Perimeter Institute)', desc: tl('Sehr tiefe Aufnahmen großer Teile des Himmels.', 'Very deep images of large parts of the sky.'), url: 'https://www.legacysurvey.org', on: true },
  { id: 'dss2', kind: 'survey', com: false, allSky: true, pref: 7, res: 1.0, maxFov: 25, group: G_SV, name: tl('DSS2 Farbe', 'DSS2 color'), hips: 'CDS/P/DSS2/color',
    org: tl('STScI, Palomar-Observatorium (Caltech), UK-Schmidt', 'STScI, Palomar Observatory (Caltech), UK Schmidt'), desc: tl('Digitized Sky Survey – fotografische Durchmusterung des ganzen Himmels.', 'Digitized Sky Survey – photographic survey of the whole sky.'), url: 'https://archive.stsci.edu/cgi-bin/dss_form', on: true },
  { id: 'sdss', kind: 'survey', com: true, pref: 6, res: 0.4, maxFov: 3, group: G_SV, name: 'SDSS DR9', hips: 'CDS/P/SDSS9/color',
    org: tl('Sloan Digital Sky Survey – Konsortium u. a. der Universitäten Chicago, Princeton, Johns Hopkins', 'Sloan Digital Sky Survey – consortium including the universities of Chicago, Princeton, Johns Hopkins'), desc: tl('Sehr tiefe Farbaufnahmen, nur nördlicher und äquatornaher Himmel.', 'Very deep color images, northern and equatorial sky only.'), url: 'https://www.sdss.org', on: true },
  { id: 'panstarrs', kind: 'survey', com: null, allSky: true, dec: -29, pref: 3.5, res: 0.25, maxFov: 4, group: G_SV, name: 'Pan-STARRS DR1', hips: 'CDS/P/PanSTARRS/DR1/color-z-zg-g',
    org: 'Institute for Astronomy, University of Hawaii', desc: tl('Durchmusterung vom Haleakalā, Himmel nördlich von −30° Deklination.', 'Survey from Haleakalā, sky north of −30° declination.'), url: 'https://panstarrs.stsci.edu', on: true },
  { id: '2mass', kind: 'survey', com: null, allSky: true, pref: 8, res: 1.0, maxFov: 25, group: G_SV, name: tl('2MASS Infrarot', '2MASS infrared'), hips: 'CDS/P/2MASS/color',
    org: 'University of Massachusetts / IPAC (Caltech)', desc: tl('Two Micron All Sky Survey – Nahinfrarot, durchdringt Staub.', 'Two Micron All Sky Survey – near infrared, penetrates dust.'), url: 'https://irsa.ipac.caltech.edu/Missions/2mass.html', on: false },
  { id: 'wise', kind: 'survey', com: null, allSky: true, pref: 9, res: 1.4, maxFov: 25, group: G_SV, name: tl('AllWISE Infrarot', 'AllWISE infrared'), hips: 'CDS/P/allWISE/color',
    org: 'NASA / University of California, Los Angeles', desc: tl('Mittleres Infrarot des ganzen Himmels.', 'Mid-infrared of the whole sky.'), url: 'https://wise2.ipac.caltech.edu/docs/release/allwise/', on: false },
  { id: 'mellinger', kind: 'survey', com: false, allSky: true, pref: 0, minF: 6, res: 36, maxFov: 200, group: G_SV, name: tl('Mellinger Milchstraßen-Panorama', 'Mellinger Milky Way panorama'), hips: 'CDS/P/Mellinger/color',
    org: 'Axel Mellinger, Central Michigan University', desc: tl('Farbmosaik des ganzen Himmels, ideal für große Bildfelder.', 'Color mosaic of the whole sky, ideal for wide fields of view.'), url: 'https://galaxy.phy.cmich.edu/~axel/mwpan2/', on: true },
  { id: 'halpha', kind: 'survey', com: null, allSky: true, pref: 10, res: 60, maxFov: 200, group: G_SV, name: 'H-alpha (Finkbeiner)', hips: 'CDS/P/Finkbeiner',
    org: 'Douglas Finkbeiner, Princeton/Harvard University', desc: tl('Leuchtendes Wasserstoffgas der Milchstraße.', 'Glowing hydrogen gas of the Milky Way.'), url: 'https://faun.rc.fas.harvard.edu/dfink/skymaps/halpha/', on: false },
  { id: 'fermi', kind: 'survey', com: true, allSky: true, pref: 11, res: 400, maxFov: 200, group: G_SV, name: tl('Fermi Gammastrahlung', 'Fermi gamma rays'), hips: 'CDS/P/Fermi/color',
    org: tl('NASA / Fermi-LAT-Kollaboration', 'NASA / Fermi LAT Collaboration'), desc: tl('Der Himmel im Gammalicht.', 'The sky in gamma rays.'), url: 'https://fermi.gsfc.nasa.gov', on: false },
  { id: 'orion', kind: 'survey', com: true, pref: 3.8, res: 0.8, maxFov: 2, group: G_HR, name: tl('VISTA Orion (VISION)', 'VISTA Orion (VISION)'), hips: 'CDS/P/VistaOrion/color',
    org: tl('ESO / Universität Wien (VISION), CC BY 4.0', 'ESO / University of Vienna (VISION), CC BY 4.0'), desc: tl('Nahinfrarot-Aufnahme der Orion-A-Wolke mit dem 4-m-Teleskop VISTA der ESO in Chile.', 'Near-infrared image of the Orion A cloud with ESO’s 4 m VISTA telescope in Chile.'), url: 'https://www.eso.org/sci/observing/phase3/data_releases.html', on: true },
  { id: 'kids', kind: 'survey', com: true, pref: 4.5, res: 0.2, maxFov: 2, group: G_HR, name: 'KiDS DR5', hips: 'CDS/P/KiDS/DR5/color-gri',
    org: tl('ESO / Kilo-Degree Survey (VST, Chile), CC BY 4.0', 'ESO / Kilo-Degree Survey (VST, Chile), CC BY 4.0'), desc: tl('Sehr scharfe Farbaufnahmen von rund 1350 Quadratgrad mit dem VLT Survey Telescope der ESO.', 'Very sharp color images of about 1350 square degrees with ESO’s VLT Survey Telescope.'), url: 'https://kids.strw.leidenuniv.nl/', on: true },
  { id: 'vvv', kind: 'survey', com: true, pref: 5, res: 0.2, maxFov: 3, group: G_HR, name: tl('VISTA VVV – Milchstraßenzentrum', 'VISTA VVV – Milky Way center'), hips: 'CDS/P/VISTA/VVV/DR4/ColorJYZ',
    org: tl('ESO / VISTA Variables in the Vía Láctea, CC BY 4.0', 'ESO / VISTA Variables in the Vía Láctea, CC BY 4.0'), desc: tl('Nahinfrarot-Durchmusterung von Bulge und südlicher Milchstraßenscheibe, durchdringt den Staub.', 'Near-infrared survey of the bulge and southern Milky Way disk, penetrating the dust.'), url: 'https://vvvsurvey.org/', on: true },
  { id: 'vhs', kind: 'survey', com: true, pref: 7.5, res: 0.2, maxFov: 3, group: G_SV, name: tl('VISTA Hemisphere Survey (Infrarot)', 'VISTA Hemisphere Survey (infrared)'), hips: 'VOXASTRO/P/VHS/JKs/color',
    org: tl('ESO / VISTA (Chile), CC BY 4.0', 'ESO / VISTA (Chile), CC BY 4.0'), desc: tl('Nahinfrarot-Aufnahmen fast des ganzen Südhimmels (J und Ks), sehr scharf.', 'Near-infrared images of almost the whole southern sky (J and Ks), very sharp.'), url: 'https://www.eso.org/sci/observing/phase3/data_releases.html', on: true },
  { id: 'spherex', kind: 'survey', com: true, allSky: true, pref: 8.5, res: 3.2, maxFov: 6, group: G_SV, name: tl('SPHEREx Infrarot (NASA)', 'SPHEREx infrared (NASA)'), hips: 'CDS/P/SPHEREx/QR2/color',
    org: 'NASA/JPL-Caltech', desc: tl('Infrarot-Durchmusterung des ganzen Himmels durch das NASA-Weltraumteleskop SPHEREx (seit 2025).', 'Infrared survey of the whole sky by NASA’s SPHEREx space telescope (since 2025).'), url: 'https://spherex.caltech.edu/', on: true },
  { id: 'gaia', kind: 'survey', com: true, allSky: true, pref: 12, res: 3.2, maxFov: 200, group: G_SV, name: tl('Gaia-Sternkarte (ESA)', 'Gaia star map (ESA)'), hips: 'CDS/P/DM/flux-color-Rp-G-Bp/I/355/gaiadr3',
    org: 'ESA/Gaia/DPAC', desc: tl('Aus den Helligkeiten und Farben von 1,8 Milliarden Sternen des Gaia-Katalogs (DR3) berechnete Karte des ganzen Himmels, erstellt vom CDS Straßburg. Nebel und Galaxien fehlen, die Milchstraße mit ihren Staubbändern tritt deutlich hervor.', 'Whole-sky map computed by CDS Strasbourg from the brightness and colors of 1.8 billion stars in the Gaia catalog (DR3). Nebulae and galaxies are missing; the Milky Way with its dust lanes stands out clearly.'), url: 'https://www.cosmos.esa.int/web/gaia/dr3', on: true },

  { id: 'apod', kind: 'feed', group: G_FD, name: 'Astronomy Picture of the Day', tab: 'apod',
    org: 'NASA / Michigan Technological University', desc: tl('Täglich ein Astrobild mit Erklärung (englisch).', 'An astronomy picture every day, with explanation.'), url: 'https://apod.nasa.gov', on: true },
  { id: 'mars', kind: 'feed', group: G_FD, name: tl('Mars-Rover', 'Mars rovers'), tab: 'mars',
    org: 'NASA / JPL-Caltech', desc: tl('Aufnahmen von Perseverance und Curiosity aus dem NASA-Bildarchiv.', 'Images from Perseverance and Curiosity in the NASA image library.'), url: 'https://science.nasa.gov/mars/', on: true },
  { id: 'epic', kind: 'feed', group: G_FD, name: tl('EPIC – Erde aus 1,5 Mio. km', 'EPIC – Earth from 1.5 million km'), tab: 'earth',
    org: 'NASA / NOAA DSCOVR', desc: tl('Tägliche Ganzaufnahmen der Erde vom Lagrange-Punkt L1.', 'Daily full-disk images of Earth from Lagrange point L1.'), url: 'https://epic.gsfc.nasa.gov', on: true },
];

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export { esc };
// Nur Bildquellen, deren Lizenz kommerzielle Nutzung erlaubt (Schalter in den Einstellungen)
export const comOk = s => s.kind !== 'survey' || s.com === true;

export function hips2fits(hips, ra, dec, fovDeg, size = 400, format = 'jpg') {
  const u = new URL('https://alasky.cds.unistra.fr/hips-image-services/hips2fits');
  u.search = new URLSearchParams({ hips, width: size, height: size, fov: fovDeg.toFixed(4), projection: 'TAN',
    coordsys: 'icrs', ra: ra.toFixed(5), dec: dec.toFixed(5), format, stretch: 'linear' }).toString();
  return u.toString();
}

// Pressefotos von Veranstaltungen (Starts, Pressekonferenzen, Feiern): passen nicht zu einem Himmelsobjekt,
// tauchen aber über Stichwörter auf (z. B. „Jupiter Hall“ in Kourou beim Start von Webb)
export const isEventPhoto = x => /^(NHQ|KSC|JSC|AFRC|GRC|LRC|SSC|MAF)/i.test(x.nasaId || '')
  || /\b(launch|prelaunch|liftoff|briefing|press conference|ceremony|rollout|news conference|webcast)\b/i.test(x.title || '');
export async function nasaSearch(q, { page = 1, yearStart } = {}) {
  const u = new URL('https://images-api.nasa.gov/search');
  const p = { q, media_type: 'image', page: String(page), page_size: '24' };
  if (yearStart) p.year_start = String(yearStart);
  u.search = new URLSearchParams(p).toString();
  const r = await fetch(u); if (!r.ok) throw new Error(tl('NASA-Bildarchiv antwortet nicht (', 'NASA image library not responding (') + r.status + ').');
  const j = await r.json();
  return (j.collection.items || []).filter(it => it.links && it.links[0]).map(it => {
    const d = it.data[0] || {};
    const thumb = it.links[0].href;
    return { thumb, large: thumb.replace(/~thumb\.jpg$/, '~medium.jpg'), title: d.title, desc: d.description,
      credit: d.photographer || d.secondary_creator || d.center || 'NASA', date: (d.date_created || '').slice(0, 10),
      link: 'https://images.nasa.gov/details/' + encodeURIComponent(d.nasa_id || ''), nasaId: d.nasa_id || '', kw: d.keywords || [] };
  });
}

// ---------- Archivaufnahmen zu einem Objekt ----------
// Die NASA-Bildersuche ist eine Volltextsuche: „Polaris“ findet auch Raketen, „Vega“ Flugzeugtürme, „Sirius Chandra“ eine
// Chronik über Eta Carinae. Deshalb zählt ein Treffer nur, wenn ein Name des Objekts im Titel oder in den Schlagworten steht
// und der Zusammenhang astronomisch ist. Das Teleskop bzw. die Mission wird aus dem Treffer selbst bestimmt, nicht aus der Suchanfrage.
const MISSION_RX = [
  ['Webb', 'webb', /\b(James Webb|JWST|Webb)\b/i], ['Hubble', 'hubble', /\b(Hubble|HST)\b/i], ['Chandra', 'chandra', /\bChandra\b/i],
  ['Spitzer', 'spitzer', /\bSpitzer\b/i], ['Herschel', 'nasa', /\bHerschel\b/i], ['WISE', 'nasa', /\b(NEO)?WISE\b|Wide-field Infrared Survey/],
  ['GALEX', 'nasa', /\bGALEX\b|Galaxy Evolution Explorer/i], ['NuSTAR', 'nasa', /\bNuSTAR\b/i], ['Fermi', 'nasa', /\bFermi\b/], ['Kepler', 'nasa', /\bKepler\b/],
  ['TESS', 'nasa', /\bTESS\b/], ['SOFIA', 'nasa', /\bSOFIA\b/], ['IXPE', 'nasa', /\bIXPE\b/], ['Juno', 'nasa', /\bJuno(Cam)?\b/], ['Cassini', 'nasa', /\bCassini\b/i],
  ['Voyager', 'nasa', /\bVoyager\b/i], ['New Horizons', 'nasa', /New Horizons/i], ['MESSENGER', 'nasa', /\bMESSENGER\b/], ['LRO', 'nasa', /\bLRO\b|Lunar Reconnaissance/i],
  ['Apollo', 'nasa', /\bApollo\b/], ['Artemis', 'nasa', /\bArtemis\b/], ['Perseverance', 'nasa', /\bPerseverance\b/], ['Curiosity', 'nasa', /\bCuriosity\b/],
  ['MRO', 'nasa', /HiRISE|Mars Reconnaissance/i], ['Magellan', 'nasa', /\bMagellan\b/], ['Akatsuki', 'nasa', /\bAkatsuki\b/], ['BepiColombo', 'nasa', /BepiColombo/i],
  ['Dawn', 'nasa', /\bDawn\b/], ['SDO', 'nasa', /\bSDO\b|Solar Dynamics Observatory/i], ['SOHO', 'nasa', /\bSOHO\b/], ['Parker', 'nasa', /Parker Solar/i],
  ['Galileo', 'nasa', /\bGalileo (spacecraft|orbiter|probe|mission)\b|\bGalileo\b(?=.*Jupiter)/i],
];
const ASTRO = /\b(telescope|observatory|star|stars|stellar|galax\w*|nebula\w*|cluster|supernova\w*|planet\w*|exoplanet\w*|moons?|comet\w*|asteroid\w*|infrared|ultraviolet|x-rays?|constellation|astronom\w*|black hole|pulsar|quasar|universe|cosmic|spacecraft|orbiter|rover|mission|surface|crater\w*|atmosphere|aurora\w*|solar)\b/i;
const NOT_ASTRO = /\b(aircraft|airplane|wind tunnel|supercomputer|rockets?|missiles?|turrets?|fuselage|fairing|launch vehicle|launch pad|wallops|orbital atk|northrop|cargo|engine test|hangar|astrobotic|celebration|parade|ceremony|award|employees?|visitors?|exhibit|mock-?up|logo|patch|las vegas|rollout|wet dress)\b/i;
const ILLU = /\b(artist'?s? (concept|impression|rendering|illustration)|illustration|animation|infographic|diagram|chart|graphic)\b/i;
const escRx = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const aliasRx = a => new RegExp('(^|[^\\w])' + escRx(a).replace(/ /g, '[ -]?').replace(/^(M|NGC|IC|UGC)(?=\d)/, '$1[ -]?') + '(?![\\w])', 'i');
function missionOf(it) {
  for (const f of [it.title || '', it.kw.join(' | '), (it.desc || '').slice(0, 500)]) {
    let best = null, at = 1e9;
    for (const m of MISSION_RX) { const r = f.search(m[2]); if (r >= 0 && r < at) { at = r; best = m; } }
    if (best) return best;
  }
  return null;
}
// Ausgewählte Aufnahmen für Objekte, die die Volltextsuche nicht findet (Hubble-Messier-Katalog, Sirius …):
// data/archive.json aus tools/archive_curated.py, Bilder von NASA Science mit ihrer Bildnennung
let curatedP = null;
const curated = () => curatedP || (curatedP = fetch('data/archive.json').then(r => r.ok ? r.json() : { items: {} }).then(j => j.items || {}).catch(() => { curatedP = null; return {}; }));
const TEL_SRC = { Hubble: 'hubble', Chandra: 'chandra', Webb: 'webb', Spitzer: 'spitzer' };
// plan: { aliases: [Namen], queries: [Suchbegriffe], con: Sternbild?, on: Set der eingeschalteten Quellen, key: Schlüssel in data/archive.json }
export async function archiveImages(plan) {
  const rx = plan.aliases.map(aliasRx), seen = new Set(), titles = new Set(), out = []; let errors = 0;
  const [cur, res] = await Promise.all([plan.key ? curated() : {}, Promise.all(plan.queries.map(q => nasaSearch(q).catch(() => { errors++; return []; })))]);
  for (const c of (plan.key && cur[plan.key]) || []) {
    const src = TEL_SRC[c.tel] || 'nasa'; if (!plan.on.has(src) && !plan.on.has('nasa')) continue;
    const S_ = SOURCES.find(s => s.id === src);
    seen.add(c.link + c.thumb); titles.add((c.title || '').toLowerCase().replace(/[^a-z0-9]+/g, ''));
    out.push({ thumb: c.thumb, large: c.large, title: c.title, desc: '', credit: c.credit, date: '', link: c.link, nasaId: '', kw: [], tag: c.tel, src: S_ ? S_.name : c.tel, score: 5 });
  }
  for (const list of res) for (const it of list) {
    const tk = (it.title || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
    if (seen.has(it.nasaId || it.link) || (tk.length > 8 && titles.has(tk))) continue; seen.add(it.nasaId || it.link); titles.add(tk);
    if (isEventPhoto(it)) continue;
    const head = (it.title || '') + ' | ' + it.kw.join(' | '), all = head + ' | ' + (it.desc || '');
    const inTitle = rx.some(r => r.test(it.title || '')), hit = inTitle || rx.some(r => r.test(it.kw.join(' | ')));
    if (!hit || NOT_ASTRO.test(head) || !ASTRO.test(all) || (plan.con && !/constellation/i.test(all))) continue;
    const m = missionOf(it), src = m ? m[1] : 'nasa';
    if (!plan.on.has(src) && !plan.on.has('nasa')) continue;
    if (!plan.on.has(src) && src !== 'nasa') continue;
    const illu = ILLU.test(head);
    const S_ = SOURCES.find(s => s.id === src);
    out.push({ ...it, tag: illu ? tl('Illustration', 'Illustration') : m ? m[0] : 'NASA', src: m ? (src !== 'nasa' ? S_.name : m[0]) : 'NASA', score: (illu ? 0 : 2) + (inTitle ? 1 : 0) - (/^History of\b/i.test(it.title || '') ? 2 : 0) });
  }
  out.sort((a, b) => b.score - a.score);
  return { items: out.slice(0, 18), errors: errors === plan.queries.length && !out.length ? errors : 0 };
}

export async function apod(key, date) {
  const u = new URL('https://api.nasa.gov/planetary/apod');
  u.search = new URLSearchParams({ api_key: key || 'DEMO_KEY', thumbs: 'true', ...(date ? { date } : {}) }).toString();
  const r = await fetch(u);
  if (r.status === 429) throw new Error(tl('Abfragelimit des NASA-Schlüssels erreicht. Trage in den Einstellungen einen eigenen Schlüssel ein.', 'NASA key request limit reached. Enter your own key in the settings.'));
  if (!r.ok) throw new Error(tl('APOD nicht erreichbar (', 'APOD unreachable (') + r.status + ').');
  return r.json();
}

export async function epic(key) {
  const r = await fetch('https://api.nasa.gov/EPIC/api/natural?api_key=' + encodeURIComponent(key || 'DEMO_KEY'));
  if (r.status === 429) throw new Error(tl('Abfragelimit des NASA-Schlüssels erreicht. Trage in den Einstellungen einen eigenen Schlüssel ein.', 'NASA key request limit reached. Enter your own key in the settings.'));
  if (!r.ok) throw new Error(tl('EPIC nicht erreichbar (', 'EPIC unreachable (') + r.status + ').');
  const list = await r.json();
  return list.map(x => {
    const [d] = x.date.split(' '); const [Y, M, D] = d.split('-');
    const base = `https://epic.gsfc.nasa.gov/archive/natural/${Y}/${M}/${D}`;
    return { thumb: `${base}/thumbs/${x.image}.jpg`, large: `${base}/jpg/${x.image}.jpg`, title: tl('Erde, ', 'Earth, ') + x.date + ' UTC',
      desc: x.caption, credit: 'NASA EPIC / DSCOVR', date: d, link: 'https://epic.gsfc.nasa.gov' };
  });
}
