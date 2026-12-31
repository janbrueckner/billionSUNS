// Schritt 1 der Galaxientexturen: erzeugt die Teilchen jeder Galaxie (js/galaxies.js) in ihrer Scheibenebene
// und schreibt sie als Float32 nach <out>/<k>.bin (+ <k>.json). Schritt 2: tools/galaxy_tex.py belichtet daraus die Textur.
// Aufruf: node tools/galaxy_tex.mjs <ausgabeordner> [schlüssel …]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { buildGalaxy, typeParams, FEAT, orient, v3 } from '../js/galaxies.js';

const D2R = Math.PI / 180, R0 = 8.275, ZSUN = 0.0208, SUN = [-R0, 0, ZSUN];
const MEQ = [[-0.0548755604162154, -0.8734370902348850, -0.4838350155487132], [0.4941094278755837, -0.4448296299600112, 0.7469822444972189], [-0.8676661490190047, -0.1980763734312015, 0.4559837761750669]];
const galVec = (ra, dec) => { const a = ra * D2R, d = dec * D2R, e = [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)]; return MEQ.map(r => r[0] * e[0] + r[1] * e[1] + r[2] * e[2]); };
const eqOf = g => { const e = [0, 1, 2].map(i => MEQ[0][i] * g[0] + MEQ[1][i] * g[1] + MEQ[2][i] * g[2]); return [((Math.atan2(e[1], e[0]) / D2R) + 360) % 360, Math.asin(Math.max(-1, Math.min(1, e[2]))) / D2R]; };

const root = new URL('..', import.meta.url).pathname, out = process.argv[2], only = new Set(process.argv.slice(3));
mkdirSync(out, { recursive: true });
const lv = JSON.parse(readFileSync(root + 'data/cosmos/lv.json')), gm = JSON.parse(readFileSync(root + 'data/cosmos/galmod.json'));
const byK = new Map(lv.gal.map(g => [g.k, g])), BIG = new Set(['lmc', 'smc', 'm_031', 'm_033']);
for (const m of gm.gal) {
  if (only.size && !only.has(m.k)) continue;
  const g = byK.get(m.k); if (!g) continue;
  const P = { ...typeParams(m.type, m.T), ...(FEAT[m.k] || {}) }, R = m.a / 2, o = orient(m, P, g.p, SUN, galVec, eqOf);
  P.knots = o.knots;
  const N = BIG.has(m.k) ? 900000 : 400000, G = buildGalaxy(m.k, P, R, N, { noBulge: true, noDiffuse: true });
  // lokale Koordinaten (ax, yd, nz) → Koordinaten der Scheibenebene (disc.u, disc.v)
  const U = [v3.dot(o.disc.u, o.ax), v3.dot(o.disc.u, o.yd), v3.dot(o.disc.u, o.nz)], V = [v3.dot(o.disc.v, o.ax), v3.dot(o.disc.v, o.yd), v3.dot(o.disc.v, o.nz)];
  const ns = G.typ.length, S = new Float32Array(ns * 6);
  for (let i = 0; i < ns; i++) {
    const x = G.pos[i * 3], y = G.pos[i * 3 + 1], z = G.pos[i * 3 + 2];
    S.set([(U[0] * x + U[1] * y + U[2] * z) / R, (V[0] * x + V[1] * y + V[2] * z) / R, G.col[i * 3], G.col[i * 3 + 1], G.col[i * 3 + 2], G.typ[i]], i * 6);
  }
  const nd = G.dal.length, Dd = new Float32Array(nd * 4);
  for (let i = 0; i < nd; i++) {
    const x = G.dpos[i * 3], y = G.dpos[i * 3 + 1], z = G.dpos[i * 3 + 2];
    Dd.set([(U[0] * x + U[1] * y + U[2] * z) / R, (V[0] * x + V[1] * y + V[2] * z) / R, G.dal[i], G.dsize[i] / R], i * 4);
  }
  writeFileSync(`${out}/${m.k}.bin`, Buffer.concat([Buffer.from(new Uint32Array([ns, nd]).buffer), Buffer.from(S.buffer), Buffer.from(Dd.buffer)]));
  writeFileSync(`${out}/${m.k}.json`, JSON.stringify({ k: m.k, R, kind: P.kind, big: BIG.has(m.k) }));
  console.log(m.k, ns, nd);
}
