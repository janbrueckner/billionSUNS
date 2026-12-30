// Öffentlich zugängliche Bildquellen. Jede Quelle lässt sich in den Einstellungen an- und abschalten.
// kind: 'search'  -> Bildersuche zu einem Objekt (NASA-Bildarchiv)
//       'survey'  -> Himmelsdurchmusterung (HiPS beim CDS Straßburg), Ausschnitt über hips2fits
//       'feed'    -> eigene Rubrik unter „Entdecken"
export const SOURCES = [
  { id: 'nasa', tag: 'NASA', kind: 'search', group: 'NASA-Bildarchiv', name: 'NASA Image and Video Library',
    org: 'NASA', desc: 'Offizielle Aufnahmen von NASA-Teleskopen und -Missionen zum angetippten Objekt.', url: 'https://images.nasa.gov', on: true },
  { id: 'hubble', tag: 'Hubble', kind: 'search', group: 'NASA-Bildarchiv', name: 'Hubble-Weltraumteleskop', suffix: 'Hubble',
    org: 'NASA / ESA / STScI', desc: 'Hubble-Aufnahmen aus dem NASA-Archiv.', url: 'https://science.nasa.gov/mission/hubble/', on: true },
  { id: 'webb', tag: 'Webb', kind: 'search', group: 'NASA-Bildarchiv', name: 'James-Webb-Weltraumteleskop', suffix: 'Webb',
    org: 'NASA / ESA / CSA / STScI', desc: 'JWST-Aufnahmen aus dem NASA-Archiv.', url: 'https://science.nasa.gov/mission/webb/', on: true },
  { id: 'chandra', tag: 'Chandra', kind: 'search', group: 'NASA-Bildarchiv', name: 'Chandra-Röntgenobservatorium', suffix: 'Chandra',
    org: 'NASA / Harvard-Smithsonian CfA', desc: 'Röntgenaufnahmen, betrieben vom Smithsonian Astrophysical Observatory in Cambridge (USA).', url: 'https://chandra.si.edu', on: false },
  { id: 'spitzer', tag: 'Spitzer', kind: 'search', group: 'NASA-Bildarchiv', name: 'Spitzer-Weltraumteleskop', suffix: 'Spitzer',
    org: 'NASA / JPL-Caltech', desc: 'Infrarotaufnahmen, Datenzentrum am California Institute of Technology.', url: 'https://www.spitzer.caltech.edu', on: false },

  { id: 'jwst', kind: 'survey', group: 'Hochauflösend (nur einzelne Himmelsregionen)', name: 'James Webb (JWST) – Pressebilder', hips: 'CDS/P/JWST/EPO',
    pref: 1, res: 0.06, maxFov: 0.25, org: 'NASA / ESA / CSA, als HiPS beim CDS Straßburg', desc: 'Veröffentlichte Webb-Aufnahmen, lagerichtig in den Himmel eingepasst. Erscheint beim tiefen Zoom automatisch, wo vorhanden.', url: 'https://science.nasa.gov/mission/webb/', on: true },
  { id: 'hstepo', kind: 'survey', group: 'Hochauflösend (nur einzelne Himmelsregionen)', name: 'Hubble (HST) – Pressebilder', hips: 'CDS/P/HST/EPO',
    pref: 2, res: 0.08, maxFov: 0.4, org: 'NASA / ESA, als HiPS beim CDS Straßburg', desc: 'Veröffentlichte Hubble-Aufnahmen, lagerichtig eingepasst.', url: 'https://science.nasa.gov/mission/hubble/', on: true },
  { id: 'hst', kind: 'survey', group: 'Hochauflösend (nur einzelne Himmelsregionen)', name: 'Hubble (HST) – Farbmosaik', hips: 'CDS/P/HST/color-I-B-V',
    pref: 3, res: 0.1, maxFov: 0.4, org: 'NASA / ESA / STScI, aufbereitet vom CDS Straßburg', desc: 'Farbmosaik aus Hubble-Archivdaten.', url: 'https://archive.stsci.edu/missions-and-data/hst', on: true },
  { id: 'legacy', kind: 'survey', group: 'Hochauflösend (nur einzelne Himmelsregionen)', name: 'DESI Legacy Surveys DR10', hips: 'CDS/P/DESI-Legacy-Surveys/DR10/color',
    pref: 4, res: 0.26, maxFov: 2, org: 'Lawrence Berkeley National Laboratory / NOIRLab, Universität Arizona u. a.', desc: 'Sehr tiefe Aufnahmen großer Teile des Himmels.', url: 'https://www.legacysurvey.org', on: true },
  { id: 'dss2', kind: 'survey', allSky: true, pref: 7, res: 1.0, maxFov: 25, group: 'Himmelsdurchmusterungen (Universitäten & Observatorien)', name: 'DSS2 Farbe', hips: 'CDS/P/DSS2/color',
    org: 'STScI, Palomar-Observatorium (Caltech), UK-Schmidt', desc: 'Digitized Sky Survey – fotografische Durchmusterung des ganzen Himmels.', url: 'https://archive.stsci.edu/cgi-bin/dss_form', on: true },
  { id: 'sdss', kind: 'survey', pref: 6, res: 0.4, maxFov: 3, group: 'Himmelsdurchmusterungen (Universitäten & Observatorien)', name: 'SDSS DR9', hips: 'CDS/P/SDSS9/color',
    org: 'Sloan Digital Sky Survey – Konsortium u. a. der Universitäten Chicago, Princeton, Johns Hopkins', desc: 'Sehr tiefe Farbaufnahmen, nur nördlicher und äquatornaher Himmel.', url: 'https://www.sdss.org', on: true },
  { id: 'panstarrs', kind: 'survey', allSky: true, dec: -29, pref: 5, res: 0.25, maxFov: 4, group: 'Himmelsdurchmusterungen (Universitäten & Observatorien)', name: 'Pan-STARRS DR1', hips: 'CDS/P/PanSTARRS/DR1/color-z-zg-g',
    org: 'Institute for Astronomy, University of Hawaii', desc: 'Durchmusterung vom Haleakalā, Himmel nördlich von −30° Deklination.', url: 'https://panstarrs.stsci.edu', on: true },
  { id: '2mass', kind: 'survey', allSky: true, pref: 8, res: 1.0, maxFov: 25, group: 'Himmelsdurchmusterungen (Universitäten & Observatorien)', name: '2MASS Infrarot', hips: 'CDS/P/2MASS/color',
    org: 'University of Massachusetts / IPAC (Caltech)', desc: 'Two Micron All Sky Survey – Nahinfrarot, durchdringt Staub.', url: 'https://irsa.ipac.caltech.edu/Missions/2mass.html', on: false },
  { id: 'wise', kind: 'survey', allSky: true, pref: 9, res: 1.4, maxFov: 25, group: 'Himmelsdurchmusterungen (Universitäten & Observatorien)', name: 'AllWISE Infrarot', hips: 'CDS/P/allWISE/color',
    org: 'NASA / University of California, Los Angeles', desc: 'Mittleres Infrarot des ganzen Himmels.', url: 'https://wise2.ipac.caltech.edu/docs/release/allwise/', on: false },
  { id: 'mellinger', kind: 'survey', allSky: true, pref: 0, minF: 6, res: 36, maxFov: 200, group: 'Himmelsdurchmusterungen (Universitäten & Observatorien)', name: 'Mellinger Milchstraßen-Panorama', hips: 'CDS/P/Mellinger/color',
    org: 'Axel Mellinger, Central Michigan University', desc: 'Farbmosaik des ganzen Himmels, ideal für große Bildfelder.', url: 'https://galaxy.phy.cmich.edu/~axel/mwpan2/', on: true },
  { id: 'halpha', kind: 'survey', allSky: true, pref: 10, res: 60, maxFov: 200, group: 'Himmelsdurchmusterungen (Universitäten & Observatorien)', name: 'H-alpha (Finkbeiner)', hips: 'CDS/P/Finkbeiner',
    org: 'Douglas Finkbeiner, Princeton/Harvard University', desc: 'Leuchtendes Wasserstoffgas der Milchstraße.', url: 'https://faun.rc.fas.harvard.edu/dfink/skymaps/halpha/', on: false },
  { id: 'fermi', kind: 'survey', allSky: true, pref: 11, res: 400, maxFov: 200, group: 'Himmelsdurchmusterungen (Universitäten & Observatorien)', name: 'Fermi Gammastrahlung', hips: 'CDS/P/Fermi/color',
    org: 'NASA / Fermi-LAT-Kollaboration', desc: 'Der Himmel im Gammalicht.', url: 'https://fermi.gsfc.nasa.gov', on: false },

  { id: 'apod', kind: 'feed', group: 'Rubriken unter „Entdecken"', name: 'Astronomy Picture of the Day', tab: 'apod',
    org: 'NASA / Michigan Technological University', desc: 'Täglich ein Astrobild mit Erklärung (englisch).', url: 'https://apod.nasa.gov', on: true },
  { id: 'mars', kind: 'feed', group: 'Rubriken unter „Entdecken"', name: 'Mars-Rover', tab: 'mars',
    org: 'NASA / JPL-Caltech', desc: 'Aufnahmen von Perseverance und Curiosity aus dem NASA-Bildarchiv.', url: 'https://science.nasa.gov/mars/', on: true },
  { id: 'epic', kind: 'feed', group: 'Rubriken unter „Entdecken"', name: 'EPIC – Erde aus 1,5 Mio. km', tab: 'earth',
    org: 'NASA / NOAA DSCOVR', desc: 'Tägliche Ganzaufnahmen der Erde vom Lagrange-Punkt L1.', url: 'https://epic.gsfc.nasa.gov', on: true },
];

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export { esc };

export function hips2fits(hips, ra, dec, fovDeg, size = 400) {
  const u = new URL('https://alasky.cds.unistra.fr/hips-image-services/hips2fits');
  u.search = new URLSearchParams({ hips, width: size, height: size, fov: fovDeg.toFixed(4), projection: 'TAN',
    coordsys: 'icrs', ra: ra.toFixed(5), dec: dec.toFixed(5), format: 'jpg', stretch: 'linear' }).toString();
  return u.toString();
}

export async function nasaSearch(q, { page = 1, yearStart } = {}) {
  const u = new URL('https://images-api.nasa.gov/search');
  const p = { q, media_type: 'image', page: String(page), page_size: '24' };
  if (yearStart) p.year_start = String(yearStart);
  u.search = new URLSearchParams(p).toString();
  const r = await fetch(u); if (!r.ok) throw new Error('NASA-Bildarchiv antwortet nicht (' + r.status + ').');
  const j = await r.json();
  return (j.collection.items || []).filter(it => it.links && it.links[0]).map(it => {
    const d = it.data[0] || {};
    const thumb = it.links[0].href;
    return { thumb, large: thumb.replace(/~thumb\.jpg$/, '~medium.jpg'), title: d.title, desc: d.description,
      credit: d.photographer || d.secondary_creator || d.center || 'NASA', date: (d.date_created || '').slice(0, 10),
      link: 'https://images.nasa.gov/details/' + encodeURIComponent(d.nasa_id || '') };
  });
}

export async function apod(key, date) {
  const u = new URL('https://api.nasa.gov/planetary/apod');
  u.search = new URLSearchParams({ api_key: key || 'DEMO_KEY', thumbs: 'true', ...(date ? { date } : {}) }).toString();
  const r = await fetch(u);
  if (r.status === 429) throw new Error('Abfragelimit des NASA-Schlüssels erreicht. Trage in den Einstellungen einen eigenen Schlüssel ein.');
  if (!r.ok) throw new Error('APOD nicht erreichbar (' + r.status + ').');
  return r.json();
}

export async function epic(key) {
  const r = await fetch('https://api.nasa.gov/EPIC/api/natural?api_key=' + encodeURIComponent(key || 'DEMO_KEY'));
  if (r.status === 429) throw new Error('Abfragelimit des NASA-Schlüssels erreicht. Trage in den Einstellungen einen eigenen Schlüssel ein.');
  if (!r.ok) throw new Error('EPIC nicht erreichbar (' + r.status + ').');
  const list = await r.json();
  return list.map(x => {
    const [d] = x.date.split(' '); const [Y, M, D] = d.split('-');
    const base = `https://epic.gsfc.nasa.gov/archive/natural/${Y}/${M}/${D}`;
    return { thumb: `${base}/thumbs/${x.image}.jpg`, large: `${base}/jpg/${x.image}.jpg`, title: 'Erde, ' + x.date + ' UTC',
      desc: x.caption, credit: 'NASA EPIC / DSCOVR', date: d, link: 'https://epic.gsfc.nasa.gov' };
  });
}
