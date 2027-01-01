// Kleinkörper (Zwergplaneten, Kuipergürtel, interstellare Besucher) aus
// JPL-Bahnelementen: Keplerbahn (elliptisch oder hyperbolisch), heliozentrisch
// ekliptikal J2000 -> äquatorial J2000 -> geozentrisch mit Lichtlaufzeit.
import { altAzToVec, vecToAltAz } from './astro.js';
import { tl } from './i18n.js';
const A = window.Astronomy;
const D2R = Math.PI / 180, K = 0.01720209895, C_AU_DAY = 173.1446327, EPS = 23.4392911 * D2R;

export function helioEqj(o, jd) {
  const e = o.e, q = o.q;
  let x, y;
  if (e < 1) {
    const a = o.a ?? q / (1 - e), n = K / Math.pow(a, 1.5);
    let M = n * (jd - o.tp); M = ((M % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI) - Math.PI;
    let E = e < 0.8 ? M : Math.PI * Math.sign(M || 1);
    for (let k = 0; k < 50; k++) { const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); E -= d; if (Math.abs(d) < 1e-13) break; }
    x = a * (Math.cos(E) - e); y = a * Math.sqrt(1 - e * e) * Math.sin(E);
  } else {
    const a = Math.abs(o.a ?? q / (1 - e)), n = K / Math.pow(a, 1.5), M = n * (jd - o.tp);
    let H = Math.asinh(M / e);
    for (let k = 0; k < 80; k++) { const d = (e * Math.sinh(H) - H - M) / (e * Math.cosh(H) - 1); H -= d; if (Math.abs(d) < 1e-13) break; }
    x = a * (e - Math.cosh(H)); y = a * Math.sqrt(e * e - 1) * Math.sinh(H);
  }
  const w = o.w * D2R, om = o.om * D2R, i = o.i * D2R;
  const cw = Math.cos(w), sw = Math.sin(w), co = Math.cos(om), so = Math.sin(om), ci = Math.cos(i), si = Math.sin(i);
  const X = x * (cw * co - sw * so * ci) - y * (sw * co + cw * so * ci);
  const Y = x * (cw * so + sw * co * ci) + y * (cw * co * ci - sw * so);
  const Z = x * (sw * si) + y * (cw * si);
  return [X, Y * Math.cos(EPS) - Z * Math.sin(EPS), Y * Math.sin(EPS) + Z * Math.cos(EPS)];
}

const STYLE = {
  dwarf: { type: tl('Zwergplanet', 'Dwarf planet'), color: '#e8975a' },
  kbo: { type: tl('Kuipergürtel-Objekt', 'Kuiper belt object'), color: '#c98a62' },
  visitor: { type: tl('Interstellarer Besucher', 'Interstellar visitor'), color: '#ff5468' },
};

export function minorPositions(list, frame) {
  const t = frame.time, jd = 2451545.0 + t.tt;
  const ev = A.HelioVector('Earth', t);
  const earth = [ev.x, ev.y, ev.z];
  return list.map(o => {
    let h = helioEqj(o, jd), g = h.map((x, k) => x - earth[k]);
    let dist = Math.hypot(...g);
    h = helioEqj(o, jd - dist / C_AU_DAY); g = h.map((x, k) => x - earth[k]); dist = Math.hypot(...g); // Lichtlaufzeit
    const r = Math.hypot(...h);
    const u = g.map(x => x / dist);
    let ra = Math.atan2(u[1], u[0]) / D2R; if (ra < 0) ra += 360;
    const dec = Math.asin(u[2]) / D2R;
    const enu = frame.eqjToEnu(u), hz = vecToAltAz(enu);
    const mag = o.H != null ? o.H + 5 * Math.log10(r * dist) : o.M1 != null ? o.M1 + 5 * Math.log10(dist) + (o.K1 ?? 10) * Math.log10(r) : null;
    const st = STYLE[o.cat];
    return { id: 'minor:' + o.id, de: o.de, wde: o.wde ?? o.de, en: o.en, full: o.full, cat: o.cat, type: o.tde ? tl(o.tde, o.ten) : st.type, color: st.color, kind: 'body', minor: true,
      v: altAzToVec(hz.alt, hz.az), alt: hz.alt, az: hz.az, ra, dec, dist, sunDist: r, mag, soln: o.soln, h };
  });
}
