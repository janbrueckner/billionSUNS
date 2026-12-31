// Bahnverlauf eines Körpers vor dem Sternhintergrund (J2000, topozentrisch für den Mond)
import { raDecToVec } from './astro.js';
import { helioEqj } from './minor.js';
const A = window.Astronomy;
const DAY = 86400000, C_AU_DAY = 173.1446327;

const SPAN = { Sun: 30, Moon: 1.5, Mercury: 45, Venus: 90, Mars: 180, Jupiter: 365, Saturn: 365, Uranus: 730, Neptune: 730, Pluto: 1825 };
const CAT_SPAN = { dwarf: 1095, kbo: 3650, visitor: 365 };

export function trackSpan(body) {
  if (body.minor && body.cat === 'visitor') return null; // eigene Logik
  return SPAN[body.id] ?? (body.id === 'minor:1' ? 365 : CAT_SPAN[body.cat] ?? 365);
}

export function computeTrack(body, minorObj, date, obs) {
  const t0 = date.getTime();
  let from, to;
  if (minorObj && minorObj.cat === 'visitor') {
    const tp = (minorObj.tp - 2440587.5) * DAY; // Perihel als Unix-Zeit
    from = Math.min(t0 - 365 * DAY, tp - 300 * DAY); to = Math.max(t0 + 365 * DAY, tp + 300 * DAY);
  } else { const s = trackSpan(body) * DAY; from = t0 - s; to = t0 + s; }
  const N = 160, pts = [];
  for (let i = 0; i <= N; i++) {
    const t = from + (to - from) * i / N;
    pts.push({ t, v: posAt(body, minorObj, new Date(t), obs) });
  }
  return { id: body.id, t0, from, to, pts, color: body.color, cat: body.cat };
}

function posAt(body, o, date, obs) {
  const time = A.MakeTime(date);
  if (o) {
    const jd = 2451545.0 + time.tt, e = A.HelioVector('Earth', time), E = [e.x, e.y, e.z];
    let g = helioEqj(o, jd).map((x, k) => x - E[k]);
    const d = Math.hypot(...g);
    g = helioEqj(o, jd - d / C_AU_DAY).map((x, k) => x - E[k]);
    const l = Math.hypot(...g); return g.map(x => x / l);
  }
  const eq = A.Equator(body.id, time, obs, false, true);
  return raDecToVec(eq.ra * 15, eq.dec);
}

// Beschriftete Zeitpunkte: Spanne gleichmäßig teilen
export function trackTicks(tr) {
  const span = tr.to - tr.from, out = [];
  const n = 4; // je Seite
  for (let k = -n; k <= n; k++) {
    if (!k) continue;
    const t = tr.t0 + k * (span / 2) / n;
    if (t < tr.from || t > tr.to) continue;
    out.push(t);
  }
  return out;
}
import { LOC } from './i18n.js';
export function fmtTick(t, span) {
  const d = new Date(t);
  if (span < 6 * DAY) return d.toLocaleString(LOC, { weekday: 'short', hour: '2-digit', minute: '2-digit' });
  if (span < 400 * DAY) return d.toLocaleDateString(LOC, { day: 'numeric', month: 'short' });
  return d.toLocaleDateString(LOC, { month: 'short', year: 'numeric' });
}
