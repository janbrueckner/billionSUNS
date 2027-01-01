// Selbst erzeugte Oberflächen und Formen für Monde und Kleinkörper ohne freie Gesamtkarte.
// Form: dreiachsiges Ellipsoid mit den gemessenen Halbachsen (bzw. zwei Ellipsoide bei Arrokoth), dazu Krater
// (Größenverteilung ∝ D^−2) und fraktale Unebenheit. Farbe und Helligkeit nach gemessener Albedo/Farbe.
// Lokale Achsen wie in planet3d.js: x = vom Planeten weg (lange Achse gebundener Monde), y = Pol, z = Bahnrichtung rückwärts.
import * as THREE from 'three';
import { EN } from './i18n.js';

// a: Achse zum Planeten, b: Bahnrichtung, c: Pol (km). col: Grundfarbe (sRGB, für die Darstellung leicht gestreckt).
// rough: Unebenheit relativ zum Radius, cr: Kraterdichte, big: auffällige Einzelkrater [Richtung (x,y,z), Radius in Einheiten von r].
export const SHAPES = {
  Phobos: { abc: [13.0, 11.4, 9.1], col: [0.42, 0.38, 0.34], rough: 0.06, cr: 1.2, src: 'Willner et al. 2014; Albedo 0,07',
    big: [{ d: [-0.656, 0.02, -0.755], r: 0.42, depth: 0.22 }] },                                // Stickney (9 km, 1° N 49° W)
  Deimos: { abc: [7.8, 6.0, 5.1], col: [0.5, 0.46, 0.41], rough: 0.05, cr: 0.5, smooth: 0.6, src: 'Thomas 1989; Albedo 0,07' },
  Amalthea: { abc: [125, 73, 64], col: [0.66, 0.42, 0.31], rough: 0.08, cr: 0.9, src: 'Thomas et al. 1998; rötester Körper des Sonnensystems' },
  Hyperion: { abc: [180, 133, 103], col: [0.74, 0.65, 0.52], rough: 0.07, cr: 3.2, deep: 1.8, src: 'Thomas et al. 2007; schwammartig' },
  Proteus: { abc: [210, 208, 201], col: [0.46, 0.44, 0.43], rough: 0.05, cr: 1.0, src: 'Karkoschka 2003',
    big: [{ d: [0.2, -0.3, 0.93], r: 0.6, depth: 0.12 }] },                                      // Pharos (≈ 255 km)
  'minor:4': { abc: [286.3, 278.6, 223.2], col: [0.62, 0.6, 0.56], rough: 0.035, cr: 1.4, mottle: 0.16, src: 'Vesta: 572,6 × 557,2 × 446,4 km (Russell et al. 2012), Albedo 0,42; Rheasilvia (505 km) und Veneneia (395 km) am Südpol',
    big: [{ d: [0.05, -1, 0.02], r: 0.97, depth: 0.075 }, { d: [0.55, -0.78, 0.3], r: 0.76, depth: 0.05 }] },
  'minor:136199': { abc: [1163, 1163, 1163], col: [0.9, 0.89, 0.88], rough: 0.004, cr: 0.15, mottle: 0.12, src: 'Eris: Albedo 0,96 (Sicardy et al. 2011)' },
  'minor:136108': { abc: [1161, 852, 513], col: [0.86, 0.86, 0.87], rough: 0.006, cr: 0.2, mottle: 0.1, spot: { d: [0.5, 0.1, 0.86], r: 0.16, col: [0.55, 0.32, 0.3] },
    src: 'Haumea: Ortiz et al. 2017; dunkelroter Fleck (Lacerda et al. 2008)' },
  'minor:136472': { abc: [717, 717, 710], col: [0.8, 0.62, 0.48], rough: 0.004, cr: 0.15, mottle: 0.18, src: 'Makemake: Brown 2013; rötlich, Albedo 0,82' },
  'minor:90377': { abc: [500, 500, 500], col: [0.72, 0.36, 0.24], rough: 0.01, cr: 0.4, mottle: 0.12, src: 'Sedna: sehr rot (Barucci et al. 2005)' },
  'minor:308933': { abc: [60, 54, 48], col: [0.6, 0.47, 0.4], rough: 0.02, cr: 0.5, mottle: 0.12, src: '2006 SQ372: Größe aus H = 7,9 bei angenommener Albedo 0,1 (≈ 110 km); Form und Farbe nicht gemessen' },
  'minor:50000': { abc: [555, 555, 535], col: [0.56, 0.4, 0.32], rough: 0.01, cr: 0.5, mottle: 0.12, src: 'Quaoar: Braga-Ribas et al. 2013' },
  'minor:225088': { abc: [615, 615, 615], col: [0.66, 0.4, 0.3], rough: 0.01, cr: 0.4, mottle: 0.12, src: 'Gonggong: rot (Boehnhardt et al. 2014)' },
  'minor:90482': { abc: [455, 455, 455], col: [0.6, 0.6, 0.62], rough: 0.01, cr: 0.5, mottle: 0.1, src: 'Orcus: neutral grau, Wassereis' },
  'minor:486958': { lobes: [{ c: [9.9, 0, 0], abc: [10.3, 9.95, 4.7] }, { c: [-7.7, 0, 0], abc: [7.7, 6.9, 4.9] }], col: [0.66, 0.38, 0.27], rough: 0.02, cr: 0.3,
    src: 'Arrokoth: Spencer et al. 2020, Keane et al. 2022 (36 × 20 × 10 km, zwei Teilkörper)' },
  'minor:1I': { abc: [0.0575, 0.0555, 0.0095], col: [0.6, 0.45, 0.38], rough: 0.04, cr: 0, src: 'ʻOumuamua: 115 × 111 × 19 m (Mashchenko 2019)' },
  'minor:2I': { abc: [0.5, 0.42, 0.38], col: [0.36, 0.34, 0.32], rough: 0.08, cr: 0.6, src: '2I/Borisov: Kern ≲ 1 km (Jewitt et al. 2020)' },
  'minor:3I': { abc: [1.0, 0.85, 0.8], col: [0.36, 0.33, 0.31], rough: 0.08, cr: 0.6, src: '3I/ATLAS: Kern ≲ 5,6 km (Jewitt et al. 2025)' },
};
// Englische Fassung der Quellenangaben
if (EN) for (const k in SHAPES) SHAPES[k].src = SHAPES[k].src.replace(/(\d),(\d)/g, '$1.$2').replace('Albedo', 'albedo').replace('rötester Körper des Sonnensystems', 'reddest body in the Solar System')
  .replace('schwammartig', 'sponge-like').replace('dunkelroter Fleck', 'dark red spot').replace('rötlich', 'reddish').replace('sehr rot', 'very red').replace(': rot (', ': red (')
  .replace('neutral grau, Wassereis', 'neutral gray, water ice').replace(' und Veneneia', ' and Veneneia').replace(' am Südpol', ' at the south pole').replace('zwei Teilkörper', 'two lobes').replace('Kern', 'nucleus')
  .replace('Größe aus H = 7.9 bei angenommener albedo 0.1', 'size from H = 7.9 with an assumed albedo of 0.1').replace('Form und Farbe nicht gemessen', 'shape and color not measured');

// --- 3D-Wertrauschen ---
function hash3(x, y, z, s) { let h = (x * 374761393 + y * 668265263 + z * 2147483647 + s * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y, z, s) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), fx = x - xi, fy = y - yi, fz = z - zi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz); let r = 0;
  for (let k = 0; k < 8; k++) { const a = k & 1, b = (k >> 1) & 1, c = k >> 2; r += hash3(xi + a, yi + b, zi + c, s) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w); }
  return r;
}
function fbm(x, y, z, s, oct = 5) { let a = 0, f = 1, amp = 0.5; for (let i = 0; i < oct; i++) { a += amp * vnoise(x * f, y * f, z * f, s + i); f *= 2.03; amp *= 0.5; } return a / (1 - Math.pow(0.5, oct)); }
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const seedOf = k => [...k].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

function model(key) {
  const S = SHAPES[key], R = rng(seedOf(key)), seed = seedOf(key) % 9973;
  // Krater: zufällige Richtungen, Radien nach Potenzgesetz zwischen 0,02 und 0,3 (Einheiten des Radius)
  const craters = [];
  const n = Math.round(260 * (S.cr || 0));
  for (let i = 0; i < n; i++) {
    const z = R() * 2 - 1, t = R() * 2 * Math.PI, s = Math.sqrt(1 - z * z), r = 0.02 / Math.sqrt(1 - R() * 0.995);
    if (r > 0.3) continue;
    craters.push({ d: [s * Math.cos(t), z, s * Math.sin(t)], r, depth: (S.deep || 1) * 0.18 * r * (0.6 + 0.6 * R()), fresh: R() < 0.15 });
  }
  for (const b of S.big || []) { const l = Math.hypot(...b.d); craters.push({ d: b.d.map(x => x / l), r: b.r, depth: b.depth * b.r, fresh: false }); }
  for (const c of craters) { c.cmin = Math.cos(Math.min(Math.PI, (c.fresh ? 3 : 1) * c.r)); c.cgeo = Math.cos(Math.min(Math.PI, 1.6 * c.r)); }
  // Grundform: Strahl vom Ursprung, Austrittsabstand aus dem Ellipsoid bzw. dem größeren der beiden Teilkörper
  const ext = (d, c, abc) => {
    const q = [d[0] / abc[0], d[1] / abc[2], d[2] / abc[1]], o = [-c[0] / abc[0], -c[1] / abc[2], -c[2] / abc[1]];
    const A = q[0] * q[0] + q[1] * q[1] + q[2] * q[2], B = 2 * (q[0] * o[0] + q[1] * o[1] + q[2] * o[2]), C = o[0] * o[0] + o[1] * o[1] + o[2] * o[2] - 1;
    const D = B * B - 4 * A * C; return D < 0 ? 0 : (-B + Math.sqrt(D)) / (2 * A);
  };
  let base, rm;
  if (S.lobes) {
    rm = Math.cbrt(S.lobes.reduce((a, l) => a + l.abc[0] * l.abc[1] * l.abc[2], 0));
    base = d => Math.max(...S.lobes.map(l => ext(d, l.c, l.abc))) / rm;
  } else {
    const [a, b, c] = S.abc; rm = Math.cbrt(a * b * c);
    base = d => 1 / Math.sqrt((d[0] / a) ** 2 + (d[2] / b) ** 2 + (d[1] / c) ** 2) / rm;
  }
  const rough = S.rough || 0;
  const radius = d => {
    let r = base(d) * (1 + rough * (fbm(d[0] * 2.2 + 5, d[1] * 2.2, d[2] * 2.2, seed, 5) - 0.5) * 2);
    for (const c of craters) {
      const cs = c.d[0] * d[0] + c.d[1] * d[1] + c.d[2] * d[2]; if (cs < c.cgeo) continue;
      const x = Math.acos(Math.min(1, cs)) / c.r; if (x > 1.6) continue;
      // Schüssel mit Wall (Profil nach Fassett & Thomson 2014 vereinfacht)
      r += x < 1 ? -c.depth * (1 - x * x) : c.depth * 0.25 * Math.exp(-(((x - 1) / 0.22) ** 2));
      if (x < 1.05) r += c.depth * 0.2 * Math.exp(-(((x - 1) / 0.08) ** 2));
    }
    return r;
  };
  return { S, craters, radius, rm, seed };
}

// Farbtextur (equirektangular) aus Rauschen, Kratern (frische hell mit Strahlen) und ggf. Fleck.
// Die Rechnung dauert je Körper rund 0,1–0,3 s; tools/bake_bodies.cjs legt das Ergebnis deshalb vorab als Bild in
// data/tex/proc/ ab, das hier nur geladen wird. Fehlt ein Bild, wird es wie bisher berechnet.
function texCanvas(M, w = 512) {
  const h = w / 2, c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), img = g.createImageData(w, h), S = M.S, mott = S.mottle ?? 0.22;
  for (let j = 0; j < h; j++) {
    const lat = (0.5 - (j + 0.5) / h) * Math.PI, cl = Math.cos(lat), sl = Math.sin(lat);
    for (let i = 0; i < w; i++) {
      // gleiche Abbildung wie THREE.SphereGeometry: u = 0 bei −x, Richtung (−cos φ, y, sin φ)
      const ph = (i + 0.5) / w * 2 * Math.PI, d = [-Math.cos(ph) * cl, sl, Math.sin(ph) * cl];
      let k = 1 + mott * (fbm(d[0] * 3 + 11, d[1] * 3, d[2] * 3, M.seed + 50, 6) - 0.5) * 2;
      k *= 1 + 0.1 * (fbm(d[0] * 14, d[1] * 14, d[2] * 14, M.seed + 70, 3) - 0.5);
      for (const cr of M.craters) {
        const cs = cr.d[0] * d[0] + cr.d[1] * d[1] + cr.d[2] * d[2]; if (cs < cr.cmin) continue;
        const x = Math.acos(Math.min(1, cs)) / cr.r;
        if (cr.fresh) { if (x < 3) k *= 1 + 0.35 * Math.exp(-x * x * 0.6) * (x < 1 ? 1 : 0.4 + 0.6 * vnoise(Math.atan2(d[2] - cr.d[2], d[0] - cr.d[0]) * 6, x, 0, M.seed)); }
        else if (x < 1) k *= 0.93;
      }
      let col = S.col;
      if (S.spot) { const sd = S.spot.d, l = Math.hypot(...sd), cs = (sd[0] * d[0] + sd[1] * d[1] + sd[2] * d[2]) / l, x = Math.acos(Math.min(1, cs)) / S.spot.r;
        if (x < 1.4) { const t = Math.max(0, Math.min(1, (1.4 - x) / 0.5)); col = col.map((v, q) => v + (S.spot.col[q] - v) * t); } }
      const o = (j * w + i) * 4;
      for (let q = 0; q < 3; q++) img.data[o + q] = Math.max(0, Math.min(255, col[q] * k * 255));
      img.data[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0); return c;
}
export const procTexFile = key => 'data/tex/proc/' + key.replace(/[^A-Za-z0-9]/g, '_') + '.jpg';
export const procTexCanvas = (key, w = 512) => SHAPES[key] ? texCanvas(model(key), w) : null;
const texLoader = new THREE.TextureLoader(), texCache = new Map();
function texture(key, M) {
  if (texCache.has(key)) return texCache.get(key);
  const t = texLoader.load(procTexFile(key), undefined, undefined, () => { t.image = texCanvas(M, 512); t.needsUpdate = true; });
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; texCache.set(key, t); return t;
}

// Geometrie: Kugelnetz, Ecken radial verschoben; Normalen aus der Radiusfunktion (keine Naht)
function geometry(M, seg) {
  const geo = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.6)), p = geo.attributes.position, nrm = geo.attributes.normal, e = 0.004;
  const P = d => { const r = M.radius(d); return [d[0] * r, d[1] * r, d[2] * r]; };
  for (let i = 0; i < p.count; i++) {
    const d = [p.getX(i), p.getY(i), p.getZ(i)], l = Math.hypot(...d) || 1; d[0] /= l; d[1] /= l; d[2] /= l;
    const t1 = Math.abs(d[1]) < 0.9 ? [d[2], 0, -d[0]] : [0, -d[2], d[1]], l1 = Math.hypot(...t1); t1[0] /= l1; t1[1] /= l1; t1[2] /= l1;
    const t2 = [d[1] * t1[2] - d[2] * t1[1], d[2] * t1[0] - d[0] * t1[2], d[0] * t1[1] - d[1] * t1[0]];
    const q = (a, s) => { const v = [d[0] + a[0] * s, d[1] + a[1] * s, d[2] + a[2] * s], m = Math.hypot(...v); return P([v[0] / m, v[1] / m, v[2] / m]); };
    const c0 = P(d), a1 = q(t1, e), a2 = q(t2, e), u = [a1[0] - c0[0], a1[1] - c0[1], a1[2] - c0[2]], v = [a2[0] - c0[0], a2[1] - c0[1], a2[2] - c0[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (n[0] * d[0] + n[1] * d[1] + n[2] * d[2] < 0) n = n.map(x => -x);
    const nl = Math.hypot(...n) || 1;
    p.setXYZ(i, ...c0); nrm.setXYZ(i, n[0] / nl, n[1] / nl, n[2] / nl);
  }
  geo.computeBoundingSphere(); return geo;
}

const cache = new Map();
// Liefert { geo, map } in Einheiten des mittleren Radius oder null, wenn es kein Modell gibt
export function procBody(key, seg = 96) {
  if (!SHAPES[key]) return null;
  const ck = key + ':' + seg;
  if (!cache.has(ck)) { const M = model(key); cache.set(ck, { geo: geometry(M, seg), map: texture(key, M), src: M.S.src }); }
  return cache.get(ck);
}
