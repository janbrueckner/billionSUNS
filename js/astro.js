// Astronomische Berechnungen. Koordinatensystem für alles Lokale: ENU
// (x = Ost, y = Nord, z = Zenit). Azimut ab Nord über Ost gezählt.
import { tl, EN } from './i18n.js';
const A = window.Astronomy;
const D2R = Math.PI / 180, R2D = 180 / Math.PI;

export const PLANETS = [
  { id: 'Sun', de: tl('Sonne', 'Sun'), wde: 'Sonne', color: '#ffe9a8', type: tl('Stern', 'Star'), cat: 'sunmoon' },
  { id: 'Moon', de: tl('Mond', 'Moon'), wde: 'Mond', color: '#f2f2ea', type: tl('Mond', 'Moon'), cat: 'sunmoon' },
  { id: 'Mercury', de: tl('Merkur', 'Mercury'), wde: 'Merkur', color: '#c9b9a6', type: 'Planet' },
  { id: 'Venus', de: 'Venus', color: '#fff4d6', type: 'Planet' },
  { id: 'Mars', de: 'Mars', color: '#ff8a5c', type: 'Planet' },
  { id: 'Jupiter', de: 'Jupiter', color: '#ffe2b8', type: 'Planet' },
  { id: 'Saturn', de: 'Saturn', color: '#f3d98b', type: 'Planet' },
  { id: 'Uranus', de: 'Uranus', color: '#b5ecf2', type: 'Planet' },
  { id: 'Neptune', de: tl('Neptun', 'Neptune'), wde: 'Neptun', color: '#8fb0ff', type: 'Planet' },
  { id: 'Pluto', de: 'Pluto', color: '#e8975a', type: tl('Zwergplanet', 'Dwarf planet'), cat: 'dwarf' },
];

export function altAzToVec(alt, az) {
  const ca = Math.cos(alt * D2R);
  return [Math.sin(az * D2R) * ca, Math.cos(az * D2R) * ca, Math.sin(alt * D2R)];
}
export function vecToAltAz(v) {
  const alt = Math.asin(Math.max(-1, Math.min(1, v[2]))) * R2D;
  let az = Math.atan2(v[0], v[1]) * R2D; if (az < 0) az += 360;
  return { alt, az };
}
export function raDecToVec(raDeg, dec) {
  const cd = Math.cos(dec * D2R);
  return [Math.cos(raDeg * D2R) * cd, Math.sin(raDeg * D2R) * cd, Math.sin(dec * D2R)];
}

// Rechnet einen Zeitpunkt/Ort in eine Rotationsmatrix J2000-Äquator -> ENU um.
export class Frame {
  constructor(date, lat, lon) {
    this.date = date; this.lat = lat; this.lon = lon;
    this.time = A.MakeTime(date);
    this.obs = new A.Observer(lat, lon, 0);
    const r = A.Rotation_EQJ_HOR(this.time, this.obs).rot; // HOR: x=Nord, y=West, z=Zenit
    // v_hor[j] = sum_i r[i][j] * v[i]  ->  ENU: E=-hor.y, N=hor.x, U=hor.z
    this.m = [
      [-r[0][1], -r[1][1], -r[2][1]],
      [r[0][0], r[1][0], r[2][0]],
      [r[0][2], r[1][2], r[2][2]],
    ];
  }
  eqjToEnu(v) {
    const m = this.m;
    return [m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
            m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
            m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2]];
  }
  enuToEqj(e) { // Transponierte
    const m = this.m;
    return [m[0][0] * e[0] + m[1][0] * e[1] + m[2][0] * e[2],
            m[0][1] * e[0] + m[1][1] * e[1] + m[2][1] * e[2],
            m[0][2] * e[0] + m[1][2] * e[1] + m[2][2] * e[2]];
  }
  enuToRaDec(e) {
    const q = this.enuToEqj(e);
    let ra = Math.atan2(q[1], q[0]) * R2D; if (ra < 0) ra += 360;
    return { ra, dec: Math.asin(Math.max(-1, Math.min(1, q[2]))) * R2D };
  }
  // Sonne, Mond, Planeten: scheinbare Position inkl. Refraktion
  bodies() {
    return PLANETS.map(p => ({ cat: 'planet', ...p })).map(p => {
      const eq = A.Equator(p.id, this.time, this.obs, true, true);
      const hor = A.Horizon(this.time, this.obs, eq.ra, eq.dec, 'normal');
      const j2k = A.Equator(p.id, this.time, this.obs, false, true);
      let mag = null;
      try { mag = A.Illumination(p.id, this.time).mag; } catch (e) { /* Sonne */ }
      return { ...p, kind: 'body', alt: hor.altitude, az: hor.azimuth, v: altAzToVec(hor.altitude, hor.azimuth),
        ra: j2k.ra * 15, dec: j2k.dec, dist: eq.dist, mag };
    });
  }
}

export function moonInfo(date) {
  const t = A.MakeTime(date);
  const ill = A.Illumination('Moon', t);
  const phase = A.MoonPhase(t); // 0 Neumond, 90 erstes Viertel, 180 Vollmond
  let name = tl('Zunehmender Sichelmond', 'Waxing crescent');
  if (phase < 10 || phase > 350) name = tl('Neumond', 'New moon');
  else if (phase < 80) name = tl('Zunehmende Sichel', 'Waxing crescent');
  else if (phase < 100) name = tl('Erstes Viertel', 'First quarter');
  else if (phase < 170) name = tl('Zunehmender Mond', 'Waxing gibbous');
  else if (phase < 190) name = tl('Vollmond', 'Full moon');
  else if (phase < 260) name = tl('Abnehmender Mond', 'Waning gibbous');
  else if (phase < 280) name = tl('Letztes Viertel', 'Last quarter');
  else name = tl('Abnehmende Sichel', 'Waning crescent');
  return { fraction: ill.phase_fraction, phase, name };
}

// Auf-/Untergang und Kulmination. Für Sterne über benutzerdefinierten Stern.
export function riseSet(target, date, lat, lon) {
  const obs = new A.Observer(lat, lon, 0);
  let body = target.id;
  if (target.kind !== 'body' || target.minor) {
    A.DefineStar(A.Body.Star1, target.ra / 15, target.dec, 1000);
    body = A.Body.Star1;
  }
  const t = A.MakeTime(date), out = {};
  const find = (dir, from, days) => { try { return A.SearchRiseSet(body, obs, dir, from, days); } catch (e) { return null; } };
  out.rise = find(+1, t, 1.5); out.set = find(-1, t, 1.5);
  // Steht das Objekt gerade am Himmel, gehört der letzte Aufgang zum aktuellen Durchgang
  if (out.set && (!out.rise || out.set.ut < out.rise.ut)) out.rise = find(+1, t, -1.5) || out.rise;
  const from = out.rise || A.MakeTime(new Date(date.getTime() - 12 * 3600e3));
  try { out.transit = A.SearchHourAngle(body, obs, 0, from); } catch (e) { out.transit = null; }
  return {
    rise: out.rise ? out.rise.date : null,
    set: out.set ? out.set.date : null,
    transit: out.transit ? out.transit.time.date : null,
    transitAlt: out.transit ? out.transit.hor.altitude : null,
  };
}

export function constellationAt(raDeg, dec) {
  try { return A.Constellation(raDeg / 15, dec).symbol; } catch (e) { return ''; }
}

// Sternfarbe aus B-V-Farbindex
export function bvColor(bv) {
  const t = Math.max(-0.4, Math.min(2, bv));
  const stops = [[-0.4, [155, 176, 255]], [0, [202, 215, 255]], [0.4, [248, 247, 255]], [0.8, [255, 244, 234]], [1.2, [255, 210, 161]], [2, [255, 170, 120]]];
  for (let i = 1; i < stops.length; i++) {
    if (t <= stops[i][0]) {
      const [a, ca] = stops[i - 1], [b, cb] = stops[i], f = (t - a) / (b - a);
      return `rgb(${ca.map((c, k) => Math.round(c + (cb[k] - c) * f)).join(',')})`;
    }
  }
  return 'rgb(255,170,120)';
}

export const DIRS = EN ? ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] : ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'];
export function dirName(az) { return DIRS[Math.round(((az % 360) + 360) % 360 / 45) % 8]; }
export { D2R, R2D };

// Beobachtungsfenster in den nächsten 24 Stunden: Objekt mindestens minAlt über dem
// Horizont, Sonne mindestens 6° darunter (nautische Dämmerung).
export function observeWindow(target, date, lat, lon, minAlt = 10, sunMax = -6) {
  const obs = new A.Observer(lat, lon, 0);
  const fixed = target.kind !== 'body' || target.minor;
  const hor = (id, t) => {
    const time = A.MakeTime(new Date(t));
    const e = fixed && id !== 'Sun' ? { ra: target.ra / 15, dec: target.dec } : A.Equator(id, time, obs, true, true);
    return A.Horizon(time, obs, e.ra, e.dec, 'normal');
  };
  const ok = t => { const h = hor(target.id, t); return h.altitude >= minAlt && hor('Sun', t).altitude <= sunMax; };
  const edge = (a, b, want) => { for (let k = 0; k < 6; k++) { const m = (a + b) / 2; if (ok(m) === want) b = m; else a = m; } return b; };
  const t0 = date.getTime(), step = 10 * 60e3;
  let start = null, end = null, everHigh = false, best = null;
  for (let i = 0; i <= 36 * 6; i++) {
    const t = t0 + i * step;
    if (start == null && i > 24 * 6) break;
    const h = hor(target.id, t), s = hor('Sun', t).altitude;
    if (h.altitude >= minAlt) everHigh = true;
    const good = h.altitude >= minAlt && s <= sunMax;
    if (good && start == null) start = i === 0 ? t0 : edge(t - step, t, true);
    if (good && start != null && (!best || h.altitude > best.alt)) best = { alt: h.altitude, az: h.azimuth, at: t };
    if (!good && start != null) { end = edge(t - step, t, false); break; }
  }
  if (start == null) return { none: true, reason: everHigh ? 'day' : 'low' };
  return { start: new Date(start), end: end ? new Date(end) : null, now: start === t0, maxAlt: best.alt, maxAz: best.az, maxAt: new Date(best.at) };
}
