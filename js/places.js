// Orte ohne Netz: Name der nächsten großen Stadt für die Standortanzeige und ein Ersatzstandort,
// wenn die Ortung nicht erlaubt ist (aus der Zeitzone des Geräts).
// [Name englisch, Name deutsch (leer = gleich), Breite, Länge, Zeitzonen …]
const CITIES = [
  ['New York', '', 40.71, -74.01, 'America/New_York', 'America/Detroit', 'America/Toronto', 'America/Indiana/Indianapolis'],
  ['Washington', '', 38.90, -77.04], ['Boston', '', 42.36, -71.06], ['Philadelphia', '', 39.95, -75.17],
  ['Atlanta', '', 33.75, -84.39], ['Miami', '', 25.76, -80.19], ['Chicago', '', 41.88, -87.63, 'America/Chicago', 'America/Winnipeg'],
  ['Houston', '', 29.76, -95.37], ['Dallas', '', 32.78, -96.80], ['Austin', '', 30.27, -97.74],
  ['Denver', '', 39.74, -104.99, 'America/Denver', 'America/Edmonton', 'America/Boise'], ['Phoenix', '', 33.45, -112.07, 'America/Phoenix'],
  ['Los Angeles', '', 34.05, -118.24, 'America/Los_Angeles', 'America/Vancouver', 'America/Tijuana'], ['San Francisco', '', 37.77, -122.42],
  ['San Diego', '', 32.72, -117.16], ['Seattle', '', 47.61, -122.33], ['Las Vegas', '', 36.17, -115.14],
  ['Anchorage', '', 61.22, -149.90, 'America/Anchorage'], ['Honolulu', '', 21.31, -157.86, 'Pacific/Honolulu'],
  ['Toronto', '', 43.65, -79.38], ['Montreal', 'Montreal', 45.50, -73.57], ['Vancouver', '', 49.28, -123.12],
  ['Mexico City', 'Mexiko-Stadt', 19.43, -99.13, 'America/Mexico_City'],
  ['London', '', 51.51, -0.13, 'Europe/London'], ['Manchester', '', 53.48, -2.24], ['Birmingham', '', 52.49, -1.89],
  ['Glasgow', '', 55.86, -4.25], ['Edinburgh', '', 55.95, -3.19], ['Cardiff', '', 51.48, -3.18], ['Belfast', '', 54.60, -5.93],
  ['Dublin', '', 53.35, -6.26, 'Europe/Dublin'],
  ['Berlin', '', 52.52, 13.40, 'Europe/Berlin'], ['Hamburg', '', 53.55, 9.99], ['Munich', 'München', 48.14, 11.58],
  ['Cologne', 'Köln', 50.94, 6.96], ['Frankfurt', '', 50.11, 8.68], ['Stuttgart', '', 48.78, 9.18], ['Düsseldorf', '', 51.23, 6.77],
  ['Leipzig', '', 51.34, 12.37], ['Dresden', '', 51.05, 13.74], ['Hanover', 'Hannover', 52.37, 9.73], ['Nuremberg', 'Nürnberg', 49.45, 11.08],
  ['Vienna', 'Wien', 48.21, 16.37, 'Europe/Vienna'], ['Zurich', 'Zürich', 47.38, 8.54, 'Europe/Zurich'],
  ['Paris', '', 48.86, 2.35, 'Europe/Paris'], ['Amsterdam', '', 52.37, 4.90, 'Europe/Amsterdam'], ['Brussels', 'Brüssel', 50.85, 4.35, 'Europe/Brussels'],
  ['Madrid', '', 40.42, -3.70, 'Europe/Madrid'], ['Lisbon', 'Lissabon', 38.72, -9.14, 'Europe/Lisbon'], ['Rome', 'Rom', 41.90, 12.50, 'Europe/Rome'],
  ['Copenhagen', 'Kopenhagen', 55.68, 12.57, 'Europe/Copenhagen'], ['Stockholm', '', 59.33, 18.07, 'Europe/Stockholm'],
  ['Oslo', '', 59.91, 10.75, 'Europe/Oslo'], ['Helsinki', '', 60.17, 24.94, 'Europe/Helsinki'], ['Warsaw', 'Warschau', 52.23, 21.01, 'Europe/Warsaw'],
  ['Prague', 'Prag', 50.08, 14.44, 'Europe/Prague'], ['Athens', 'Athen', 37.98, 23.73, 'Europe/Athens'], ['Istanbul', '', 41.01, 28.98, 'Europe/Istanbul'],
  ['Sydney', '', -33.87, 151.21, 'Australia/Sydney'], ['Melbourne', '', -37.81, 144.96, 'Australia/Melbourne'],
  ['Brisbane', '', -27.47, 153.03, 'Australia/Brisbane'], ['Perth', '', -31.95, 115.86, 'Australia/Perth'], ['Adelaide', '', -34.93, 138.60, 'Australia/Adelaide'],
  ['Auckland', '', -36.85, 174.76, 'Pacific/Auckland'], ['Tokyo', 'Tokio', 35.68, 139.69, 'Asia/Tokyo'], ['Singapore', 'Singapur', 1.35, 103.82, 'Asia/Singapore'],
  ['Hong Kong', 'Hongkong', 22.32, 114.17, 'Asia/Hong_Kong'], ['Dubai', '', 25.20, 55.27, 'Asia/Dubai'], ['Mumbai', '', 19.08, 72.88, 'Asia/Kolkata', 'Asia/Calcutta'],
  ['Johannesburg', '', -26.20, 28.05, 'Africa/Johannesburg'], ['Cape Town', 'Kapstadt', -33.92, 18.42], ['São Paulo', '', -23.55, -46.63, 'America/Sao_Paulo'],
  ['Buenos Aires', '', -34.60, -58.38, 'America/Argentina/Buenos_Aires'],
];

const km = (a, b, c, d) => {
  const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
};

// Nächste Stadt im Umkreis von 40 km, sonst null
export function cityNear(lat, lon, en) {
  let best = null, bd = 40;
  for (const c of CITIES) { const d = km(lat, lon, c[2], c[3]); if (d < bd) { bd = d; best = c; } }
  return best ? (en ? best[0] : best[1] || best[0]) : null;
}

// Ersatzstandort aus der Zeitzone; null, wenn die Zone unbekannt ist
export function cityFromTimezone(en) {
  let tz = '';
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { /* alt */ }
  const c = CITIES.find(c => c.slice(4).includes(tz));
  return c ? { lat: c[2], lon: c[3], name: en ? c[0] : c[1] || c[0] } : null;
}
