// Raumsonden als 3D-Modelle, selbst gebaut aus veröffentlichten Maßen (keine fremden Modelle oder Bilder).
// Einheiten: Meter. +Z ist die Achse der Hauptantenne (zeigt im Flug zur Erde), der Ursprung liegt auf der Oberseite der Zelle.
// Maße: Voyager nach NASA (science.nasa.gov) und de.wikipedia „Voyager-Sonden“: Antenne 3,66 m, zehneckige Zelle 1,78 m × 0,47 m,
// Instrumenten-Ausleger 2,5 m, drei Radionuklidbatterien je 51 cm × 40,6 cm hintereinander an einem Ausleger, Magnetometer-Ausleger 13 m,
// zwei 10 m lange Antennen im rechten Winkel. Pioneer 10/11 nach de.wikipedia „Pioneer 10“: sechseckige Zelle (Seitenlänge 71 cm,
// Tiefe 25,5 cm), Antenne 2,74 m, zwei Ausleger mit je zwei Radionuklidbatterien in 3 m Abstand, Magnetometer-Ausleger 6,6 m.
// New Horizons nach de.wikipedia „New Horizons“: dreieckiger Körper 2,1 m × 2,7 m × 0,7 m, Antenne 2,1 m, Radionuklidbatterie an einer Spitze.
// Die Lage der Ausleger um die Zelle und die Kleinteile sind nach Abbildungen angenähert.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ---------- Folie (Wärmeschutzdecken): zerknittertes Muster, zugleich Farb- und Reliefkarte ----------
let foilCanvas = null;
function foil() {
  if (foilCanvas) return foilCanvas;
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), img = g.createImageData(N, N), d = img.data;
  const G = 32, grid = new Float32Array((G + 1) * (G + 1));
  let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < grid.length; i++) grid[i] = rnd();
  for (let i = 0; i <= G; i++) { grid[i * (G + 1) + G] = grid[i * (G + 1)]; grid[G * (G + 1) + i] = grid[i]; }   // nahtlos
  const vn = (x, y, f) => {
    const gx = x * f, gy = y * f, ix = Math.floor(gx), iy = Math.floor(gy), fx = gx - ix, fy = gy - iy, m = G;
    const a = grid[(iy % m) * (G + 1) + ix % m], b = grid[(iy % m) * (G + 1) + (ix + 1) % m], c2 = grid[((iy + 1) % m) * (G + 1) + ix % m], e = grid[((iy + 1) % m) * (G + 1) + (ix + 1) % m];
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    return a + (b - a) * u + (c2 - a) * v + (a - b - c2 + e) * u * v;
  };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let r = 0, amp = 0.55;
    for (const f of [8 / N, 16 / N, 32 / N]) { r += amp * (1 - Math.abs(vn(x, y, f) * 2 - 1)); amp *= 0.6; }   // Grate wie Knicke
    const v = Math.max(0, Math.min(255, 210 + (r - 0.62) * 120)), i = (y * N + x) * 4;
    d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0); foilCanvas = c; return c;
}
let mats = null;
function materials() {
  if (mats) return mats;
  const ft = new THREE.CanvasTexture(foil()); ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.colorSpace = THREE.SRGBColorSpace; ft.anisotropy = 4;
  const fb = new THREE.CanvasTexture(foil()); fb.wrapS = fb.wrapT = THREE.RepeatWrapping;
  const P = o => new THREE.MeshPhongMaterial(o);
  mats = {
    white: P({ color: 0xe9e7e1, specular: 0x2a2a2a, shininess: 18, side: THREE.DoubleSide }),
    dishBack: P({ color: 0xbdb8ae, specular: 0x1a1a1a, shininess: 10 }),
    gold: P({ color: 0xf2c468, specular: 0xc09a48, shininess: 60, map: ft, bumpMap: fb, bumpScale: 0.7 }),
    black: P({ color: 0x45474d, specular: 0x4a4a4a, shininess: 40, map: ft, bumpMap: fb, bumpScale: 0.6 }),
    alu: P({ color: 0xa9afb5, specular: 0x9a9a9a, shininess: 90 }),
    dark: P({ color: 0x2c2e33, specular: 0x2a2a2a, shininess: 30 }),
    grey: P({ color: 0x7c8086, specular: 0x333333, shininess: 40 }),
    record: P({ color: 0xe3bd62, specular: 0xffe7a8, shininess: 110 }),
    lens: P({ color: 0x0b1016, specular: 0x8899aa, shininess: 140 }),
    line: new THREE.LineBasicMaterial({ color: 0xb9bcc0, transparent: true, opacity: 0.85 }),
    wire: new THREE.LineBasicMaterial({ color: 0xc49a62, transparent: true, opacity: 0.9 }),
  };
  return mats;
}

// ---------- Baukasten: Teile sammeln, je Werkstoff zu einem Netz zusammenfassen ----------
const Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
class Kit {
  constructor() { this.parts = new Map(); this.segs = new Map(); }
  put(mat, geo, m) {
    if (m) geo.applyMatrix4(m);
    if (geo.index) geo = geo.toNonIndexed();
    for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k);
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    geo.clearGroups();
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat).push(geo);
  }
  // Zylinder von a nach b (Vektoren), Radius r1 bei a, r2 bei b
  rod(mat, a, b, r1, r2 = r1, seg = 10, open = false) {
    const d = new THREE.Vector3().subVectors(b, a), L = d.length();
    const g = new THREE.CylinderGeometry(r2, r1, L, seg, 1, open);
    const m = new THREE.Matrix4().compose(a.clone().addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(Y, d.normalize()), new THREE.Vector3(1, 1, 1));
    this.put(mat, g, m);
  }
  // Quader mit Mitte c, Kantenlängen (sx, sy, sz) im Bezugssystem, dessen Z-Achse auf dir zeigt
  box(mat, c, sx, sy, sz, dir = Z, up = Y) {
    const q = new THREE.Quaternion();
    const zz = dir.clone().normalize(), xx = new THREE.Vector3().crossVectors(up, zz); if (xx.lengthSq() < 1e-6) xx.set(1, 0, 0); xx.normalize();
    const yy = new THREE.Vector3().crossVectors(zz, xx); q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xx, yy, zz));
    this.put(mat, new THREE.BoxGeometry(sx, sy, sz), new THREE.Matrix4().compose(c, q, new THREE.Vector3(1, 1, 1)));
  }
  line(mat, a, b) { if (!this.segs.has(mat)) this.segs.set(mat, []); this.segs.get(mat).push(a.x, a.y, a.z, b.x, b.y, b.z); }
  // Fachwerk mit dreieckigem Querschnitt (Ausleger): drei Längsstäbe, Querstreben und Diagonalen als feine Linien
  truss(a, b, r0, r1, step, rods = 0, rodMat = null) {
    const d = new THREE.Vector3().subVectors(b, a), L = d.length(), u = d.clone().normalize();
    const p = new THREE.Vector3().crossVectors(u, Math.abs(u.z) < 0.9 ? Z : Y).normalize(), q = new THREE.Vector3().crossVectors(u, p);
    const n = Math.max(1, Math.round(L / step)), corner = (k, j) => {
      const t = k / n, r = r0 + (r1 - r0) * t, ang = j * 2.0944;
      return a.clone().addScaledVector(u, L * t).addScaledVector(p, r * Math.cos(ang)).addScaledVector(q, r * Math.sin(ang));
    };
    const m = materials();
    for (let j = 0; j < 3; j++) { if (rods) this.rod(rodMat || m.alu, corner(0, j), corner(n, j), rods, rods * (r1 / r0), 5); else this.line(m.line, corner(0, j), corner(n, j)); }
    for (let k = 0; k <= n; k++) for (let j = 0; j < 3; j++) {
      this.line(m.line, corner(k, j), corner(k, (j + 1) % 3));
      if (k < n) this.line(m.line, corner(k, j), corner(k + 1, (j + 1) % 3));
    }
  }
  build() {
    const g = new THREE.Group();
    for (const [mat, list] of this.parts) { const mesh = new THREE.Mesh(mergeGeometries(list), mat); mesh.matrixAutoUpdate = false; g.add(mesh); }
    for (const [mat, arr] of this.segs) { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); const l = new THREE.LineSegments(geo, mat); l.matrixAutoUpdate = false; g.add(l); }
    return g;
  }
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const az = (deg, r, z, tilt = 0) => { const a = deg * Math.PI / 180; return V(Math.cos(a) * r, Math.sin(a) * r, z + tilt); };
const dirAz = (deg, dz = 0) => { const a = deg * Math.PI / 180; return V(Math.cos(a), Math.sin(a), dz).normalize(); };

// Prisma mit n Seiten (Umkreisradius R) zwischen z0 und z1; Flächennormalen bei rot + (2i+1)·π/n; Seiten flach schattiert
function prism(k, side, top, bot, n, R, z0, z1, rot = 0) {
  const P = [], N = [], U = [], a = i => rot + i / n * Math.PI * 2;
  for (let i = 0; i < n; i++) {
    const a0 = a(i), a1 = a(i + 1), am = (a0 + a1) / 2, nx = Math.cos(am), ny = Math.sin(am);
    const p = [[Math.cos(a0) * R, Math.sin(a0) * R], [Math.cos(a1) * R, Math.sin(a1) * R]], w = 2 * R * Math.sin(Math.PI / n);
    const q = [[...p[0], z0], [...p[1], z0], [...p[1], z1], [...p[0], z0], [...p[1], z1], [...p[0], z1]], uv = [[0, 0], [w, 0], [w, z1 - z0], [0, 0], [w, z1 - z0], [0, z1 - z0]];
    for (let j = 0; j < 6; j++) { P.push(...q[j]); N.push(nx, ny, 0); U.push(uv[j][0] * 0.7, uv[j][1] * 0.7); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  k.put(side, g);
  // Deckel als Fächer; unten mit umgekehrter Umlaufrichtung, damit die Vorderseite nach außen zeigt
  for (const [z, mat, up] of [[z1, top, 1], [z0, bot, -1]]) {
    const cp = [], cn = [], cu = [];
    for (let i = 0; i < n; i++) {
      const v0 = [Math.cos(a(i)) * R, Math.sin(a(i)) * R], v1 = [Math.cos(a(i + 1)) * R, Math.sin(a(i + 1)) * R], tri = up > 0 ? [[0, 0], v0, v1] : [[0, 0], v1, v0];
      for (const [x, y] of tri) { cp.push(x, y, z); cn.push(0, 0, up); cu.push(x * 0.7, y * 0.7); }
    }
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3)); cg.setAttribute('normal', new THREE.Float32BufferAttribute(cn, 3)); cg.setAttribute('uv', new THREE.Float32BufferAttribute(cu, 2));
    k.put(mat, cg);
  }
}
// Parabolantenne: Durchmesser D, Tiefe h, Scheitel bei z0, Öffnung nach +Z; Rückseite mit Rippen
function dish(k, D, h, z0, ribs = 12) {
  const m = materials(), R = D / 2, pts = [];
  for (let i = 0; i <= 28; i++) { const r = R * i / 28; pts.push(new THREE.Vector2(Math.max(r, 1e-3), z0 + h * (r / R) ** 2)); }
  const g = new THREE.LatheGeometry(pts, 72); g.rotateX(Math.PI / 2);
  k.put(m.white, g);
  k.put(m.white, new THREE.TorusGeometry(R, 0.018, 6, 72), new THREE.Matrix4().makeTranslation(0, 0, z0 + h));
  for (let i = 0; i < ribs; i++) {
    const a = i / ribs * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    for (let j = 0; j < 8; j++) {
      const r1 = R * (0.2 + 0.8 * j / 8), r2 = R * (0.2 + 0.8 * (j + 1) / 8);
      k.line(m.line, V(c * r1, s * r1, z0 + h * (r1 / R) ** 2 - 0.035), V(c * r2, s * r2, z0 + h * (r2 / R) ** 2 - 0.035));
    }
  }
  return { R, rimZ: z0 + h, zAt: r => z0 + h * (r / R) ** 2 };
}
// Radionuklidbatterie mit Kühlrippen entlang der Achse a→b
function rtg(k, a, b, rCore, rFin, fins, mat) {
  const m = materials(), d = new THREE.Vector3().subVectors(b, a), u = d.clone().normalize(), L = d.length();
  k.rod(mat || m.dark, a, b, rCore, rCore, 16);
  const p = new THREE.Vector3().crossVectors(u, Math.abs(u.z) < 0.9 ? Z : Y).normalize(), q = new THREE.Vector3().crossVectors(u, p);
  const mid = a.clone().addScaledVector(d, 0.5);
  for (let i = 0; i < fins; i++) {
    const ang = i / fins * Math.PI * 2, rd = p.clone().multiplyScalar(Math.cos(ang)).addScaledVector(q, Math.sin(ang));
    const c = mid.clone().addScaledVector(rd, (rCore + rFin) / 2);
    k.box(mat || m.dark, c, 0.008, rFin - rCore + 0.01, L * 0.96, u, rd);
  }
  k.rod(m.grey, a.clone().addScaledVector(u, -0.02), a.clone().addScaledVector(u, 0.02), rCore * 0.8, rCore * 0.8, 12);
  k.rod(m.grey, b.clone().addScaledVector(u, -0.02), b.clone().addScaledVector(u, 0.02), rCore * 0.8, rCore * 0.8, 12);
}

// ---------- Voyager 1 und 2 (baugleich) ----------
function voyager() {
  const k = new Kit(), m = materials();
  // zehneckige Zelle: 1,78 m über die Flächen, 0,47 m hoch, Oberseite bei z = 0
  const Rb = 0.89 / Math.cos(Math.PI / 10), hb = 0.47;
  prism(k, m.black, m.dark, m.dark, 10, Rb, -hb, 0, -Math.PI / 10);
  // Jalousien (Wärmeabfuhr) an drei Fächern, goldene Datenplatte an einem
  const face = deg => { const a = deg * Math.PI / 180; return { c: V(Math.cos(a) * 0.895, Math.sin(a) * 0.895, -hb / 2), n: V(Math.cos(a), Math.sin(a), 0) }; };
  for (const deg of [36, 108, 252]) { const f = face(deg); k.box(m.alu, f.c, 0.42, 0.34, 0.012, f.n, Z); for (let i = -3; i <= 3; i++) k.line(m.line, f.c.clone().add(V(0, 0, i * 0.045)).addScaledVector(f.n, 0.008).addScaledVector(new THREE.Vector3().crossVectors(Z, f.n), -0.2), f.c.clone().add(V(0, 0, i * 0.045)).addScaledVector(f.n, 0.008).addScaledVector(new THREE.Vector3().crossVectors(Z, f.n), 0.2)); }
  { const f = face(216); k.put(m.record, new THREE.CylinderGeometry(0.155, 0.155, 0.012, 40), new THREE.Matrix4().compose(f.c.clone().addScaledVector(f.n, 0.01), new THREE.Quaternion().setFromUnitVectors(Y, f.n), V(1, 1, 1))); }
  // Unterseite: Adapterring und Düsen
  k.rod(m.grey, V(0, 0, -hb), V(0, 0, -hb - 0.12), 0.42, 0.38, 24);
  for (let i = 0; i < 4; i++) { const p = az(45 + i * 90, 0.62, -hb - 0.05); k.rod(m.dark, p, p.clone().add(V(0, 0, -0.1)), 0.025, 0.04, 8); }
  // Hauptantenne 3,66 m, flach (Tiefe ≈ 0,46 m), mit Speisehorn, Fangspiegel auf drei Streben, Sonnen- und Sternsensor obenauf
  const A = dish(k, 3.66, 0.46, 0.06, 16);
  k.rod(m.white, V(0, 0, 0.06), V(0, 0, 0.5), 0.13, 0.11, 16);
  const subZ = 1.12;
  k.put(m.white, new THREE.SphereGeometry(0.3, 24, 8, 0, Math.PI * 2, 0, 0.55), new THREE.Matrix4().compose(V(0, 0, subZ + 0.25), new THREE.Quaternion().setFromUnitVectors(Y, V(0, 0, -1)), V(1, 1, 1)));
  for (let i = 0; i < 3; i++) { const a = az(90 + i * 120, 1.05, 0), b = az(90 + i * 120, 0.16, subZ); a.z = A.zAt(1.05); k.rod(m.white, a, b, 0.018, 0.014, 6); }
  k.rod(m.white, V(0, 0, subZ + 0.12), V(0, 0, subZ + 0.42), 0.06, 0.05, 12);   // Halterung
  k.box(m.dark, V(0.07, 0, subZ + 0.47), 0.12, 0.1, 0.1); k.box(m.alu, V(-0.06, 0.02, subZ + 0.47), 0.08, 0.08, 0.14);   // Sensoren
  k.rod(m.white, V(0, -0.12, subZ + 0.35), V(0, -0.12, subZ + 0.62), 0.04, 0.02, 10);   // Rundstrahlantenne
  // Instrumenten-Ausleger (+X, 2,5 m) mit Plasma-, Teilchen- und Strahlungsinstrumenten und der Scanplattform am Ende
  const s0 = V(0.9, 0, -0.22), s1 = V(3.4, 0, -0.22);
  k.truss(s0, s1, 0.09, 0.07, 0.25, 0.01);
  k.box(m.black, V(1.35, 0, -0.06), 0.34, 0.32, 0.3);   // Plasma (PLS)
  for (let i = 0; i < 3; i++) k.rod(m.alu, V(1.27 + i * 0.08, 0.05 * (i - 1), 0.09), V(1.27 + i * 0.08, 0.05 * (i - 1), 0.17), 0.04, 0.05, 12);
  k.box(m.gold, V(1.9, 0.02, -0.06), 0.3, 0.26, 0.3);   // kosmische Strahlung (CRS)
  k.rod(m.black, V(2.5, -0.16, -0.22), V(2.5, 0.16, -0.22), 0.15, 0.15, 18); k.rod(m.alu, V(2.5, 0.16, -0.22), V(2.5, 0.3, -0.22), 0.07, 0.09, 12);   // LECP
  const pc = V(3.45, 0, -0.32), look = V(0, -1, -0.45).normalize();
  k.box(m.black, pc, 0.5, 0.5, 0.4, look, Z);   // Scanplattform
  const onP = (dx, dz) => pc.clone().add(V(dx, 0, dz));
  k.rod(m.white, onP(-0.13, 0.12), onP(-0.13, 0.12).addScaledVector(look, 0.95), 0.095, 0.095, 18); k.rod(m.lens, onP(-0.13, 0.12).addScaledVector(look, 0.94), onP(-0.13, 0.12).addScaledVector(look, 0.96), 0.08, 0.08, 18);   // Teleobjektiv
  k.rod(m.white, onP(0.12, 0.16), onP(0.12, 0.16).addScaledVector(look, 0.5), 0.05, 0.05, 14); k.rod(m.lens, onP(0.12, 0.16).addScaledVector(look, 0.49), onP(0.12, 0.16).addScaledVector(look, 0.51), 0.04, 0.04, 14);   // Weitwinkel
  k.rod(m.gold, onP(0.05, -0.18), onP(0.05, -0.18).addScaledVector(look, 0.45), 0.25, 0.25, 24); k.rod(m.lens, onP(0.05, -0.18).addScaledVector(look, 0.44), onP(0.05, -0.18).addScaledVector(look, 0.46), 0.22, 0.22, 24);   // Infrarot (IRIS, 50 cm)
  k.box(m.alu, onP(0.32, 0.0).addScaledVector(look, 0.25), 0.14, 0.16, 0.5, look, Z);   // UV-Spektrometer
  k.rod(m.dark, onP(-0.32, -0.05), onP(-0.32, -0.05).addScaledVector(look, 0.4), 0.11, 0.11, 16);   // Photopolarimeter
  // Ausleger der Radionuklidbatterien (−X, leicht von der Antenne weg geneigt), drei Batterien hintereinander
  const rd = V(-1, 0, -0.22).normalize(), r0 = V(-0.9, 0, -0.32);
  k.truss(r0, r0.clone().addScaledVector(rd, 2.45), 0.1, 0.08, 0.3, 0.012);
  for (let i = 0; i < 3; i++) { const a = r0.clone().addScaledVector(rd, 0.62 + i * 0.6); rtg(k, a, a.clone().addScaledVector(rd, 0.51), 0.12, 0.203, 8); }
  // Magnetometer-Ausleger 13 m (Gittermast) mit zwei Sensoren und Behälter am Fuß
  const md = dirAz(125, -0.03), m0 = az(125, 0.92, -0.2);
  k.rod(m.black, m0, m0.clone().addScaledVector(md, 0.55), 0.17, 0.17, 18);
  k.truss(m0.clone().addScaledVector(md, 0.55), m0.clone().addScaledVector(md, 13), 0.1, 0.05, 0.33);
  k.box(m.white, m0.clone().addScaledVector(md, 7.3), 0.13, 0.13, 0.13); k.rod(m.white, m0.clone().addScaledVector(md, 12.85), m0.clone().addScaledVector(md, 13.1), 0.07, 0.07, 14);
  // Antennen für Radio- und Plasmawellen: zwei 10 m lange Stäbe im rechten Winkel (feine Linien)
  const kz = 0.3, half = Math.acos(-kz * kz) / 2 * 180 / Math.PI;
  for (const deg of [290 - half, 290 + half]) { const a = az(290, 0.75, -hb + 0.05); k.line(m.wire, a, a.clone().addScaledVector(dirAz(deg, -kz), 10)); }
  k.box(m.dark, az(290, 0.82, -hb + 0.08), 0.2, 0.16, 0.12);
  return { group: k.build(), r: 4.5, view: 15 };
}

// ---------- Pioneer 10 und 11 (baugleich) ----------
function pioneer() {
  const k = new Kit(), m = materials();
  // sechseckige Zelle: Seitenlänge 0,71 m, Tiefe 0,255 m, unter der Antenne
  const hb = 0.255, Rb = 0.71;
  prism(k, m.gold, m.dark, m.alu, 6, Rb, -hb, 0, 0);
  for (let i = -4; i <= 4; i++) k.line(m.line, V(-0.45, i * 0.07, -hb - 0.004), V(0.45, i * 0.07, -hb - 0.004));   // Jalousien unten
  // Instrumentenfach an einer Seite
  const fc = az(270, 0.615 + 0.2, -hb / 2); k.box(m.gold, fc, 0.62, 0.4, hb * 0.95, Z, Y);
  // Kugeltank (Hydrazin) unten angedeutet, Rundstrahlantenne hinten
  k.put(m.alu, new THREE.SphereGeometry(0.21, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.Matrix4().makeTranslation(0, 0, -hb));
  k.rod(m.white, V(0, 0, -hb - 0.2), V(0, 0, -hb - 0.5), 0.035, 0.02, 10);
  // Antenne 2,74 m, tief gewölbt, Speisehorn auf drei Streben, Plakette an den Streben
  const A = dish(k, 2.74, 0.46, 0.02, 12);
  const fz = 1.15;
  for (let i = 0; i < 3; i++) { const a = az(i * 120 + 30, 0.95, 0); a.z = A.zAt(0.95); k.rod(m.white, a, az(i * 120 + 30, 0.09, fz), 0.016, 0.012, 6); }
  k.rod(m.white, V(0, 0, fz - 0.05), V(0, 0, fz + 0.32), 0.12, 0.09, 16); k.rod(m.dark, V(0, 0, fz + 0.32), V(0, 0, fz + 0.36), 0.07, 0.07, 12);   // Mittelgewinn-Horn
  { const a = az(30, 0.95, 0), b = az(30, 0.09, fz); a.z = A.zAt(0.95); const c = a.clone().lerp(b, 0.5), dir = new THREE.Vector3().subVectors(b, a).normalize(), tg = V(-Math.sin(Math.PI / 6), Math.cos(Math.PI / 6), 0);
    k.box(m.record, c.addScaledVector(tg, 0.02), 0.152, 0.229, 0.004, tg, dir); }   // Pioneer-Plakette (22,9 × 15,2 cm) an einer Strebe
  // Lageregelungsdüsen am Antennenrand
  for (let i = 0; i < 3; i++) k.box(m.grey, az(i * 120 + 90, 1.36, A.rimZ - 0.03), 0.09, 0.09, 0.1);
  // Ausleger: zwei mit je zwei Radionuklidbatterien in 3 m Abstand, einer mit Magnetometer in 6,6 m
  for (const deg of [30, 150]) {
    const d = dirAz(deg, -0.04), a = az(deg, 0.615, -hb / 2);
    k.rod(m.alu, a, a.clone().addScaledVector(d, 2.75), 0.02, 0.018, 6); k.rod(m.alu, a.clone().add(V(0, 0, 0.06)), a.clone().addScaledVector(d, 2.75).add(V(0, 0, 0.04)), 0.012, 0.012, 5);
    for (let i = 0; i < 2; i++) { const p = a.clone().addScaledVector(d, 2.72 + i * 0.32); rtg(k, p, p.clone().addScaledVector(d, 0.28), 0.085, 0.19, 6); }
  }
  { const d = dirAz(270, 0.0), a = az(270, 0.615 + 0.4, -hb / 2);
    k.truss(a, a.clone().addScaledVector(d, 6.2), 0.05, 0.035, 0.3);
    k.rod(m.white, a.clone().addScaledVector(d, 6.1), a.clone().addScaledVector(d, 6.32), 0.06, 0.06, 14); }   // Magnetometer 6,6 m von der Zelle
  return { group: k.build(), r: 2.5, view: 10 };
}

// ---------- New Horizons ----------
function newHorizons() {
  const k = new Kit(), m = materials();
  // Körper: Dreieck mit gekappten Ecken, 2,1 m lang, 2,7 m breit, 0,7 m hoch
  const sh = new THREE.Shape([V(0.75, 1.05, 0), V(0.5, 1.35, 0), V(-1.3, 0.22, 0), V(-1.3, -0.22, 0), V(0.5, -1.35, 0), V(0.75, -1.05, 0)].map(p => new THREE.Vector2(p.x, p.y)));
  const body = new THREE.ExtrudeGeometry(sh, { depth: 0.7, bevelEnabled: false }); body.translate(0, 0, -0.7);
  const uv = body.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.8, uv.getY(i) * 0.8);
  k.put(m.gold, body);
  // Nutzlastadapter unten, Antenne 2,1 m oben mit Fangspiegel und kleiner Mittelgewinn-Antenne
  k.rod(m.alu, V(0, 0, -0.7), V(0, 0, -0.98), 0.42, 0.36, 28);
  const A = dish(k, 2.1, 0.3, 0.06, 12);
  const sz = 0.88;
  for (let i = 0; i < 3; i++) { const a = az(i * 120 + 90, 0.75, 0); a.z = A.zAt(0.75); k.rod(m.white, a, az(i * 120 + 90, 0.12, sz), 0.014, 0.011, 6); }
  k.put(m.white, new THREE.SphereGeometry(0.22, 20, 6, 0, Math.PI * 2, 0, 0.5), new THREE.Matrix4().compose(V(0, 0, sz + 0.2), new THREE.Quaternion().setFromUnitVectors(Y, V(0, 0, -1)), V(1, 1, 1)));
  const mg = new THREE.LatheGeometry([0, 0.04, 0.08, 0.12, 0.15].map(r => new THREE.Vector2(Math.max(r, 1e-3), 0.05 * (r / 0.15) ** 2)), 32); mg.rotateX(Math.PI / 2); mg.translate(0, 0, sz + 0.06); k.put(m.white, mg);
  k.rod(m.white, V(0, 0, 0.06), V(0, 0, 0.36), 0.08, 0.06, 14);
  // Radionuklidbatterie (GPHS-RTG, 1,14 m × 0,42 m, acht Rippen) an der Spitze, auf vierseitigem Sockel
  const ra = V(-1.45, 0, -0.35), rb = V(-2.59, 0, -0.35);
  rtg(k, ra, rb, 0.15, 0.21, 8);
  for (const [y, z] of [[0.18, -0.12], [-0.18, -0.12], [0.18, -0.58], [-0.18, -0.58]]) k.rod(m.alu, V(-1.3, y, z), V(-1.47, y * 0.5, -0.35 + (z + 0.35) * 0.5), 0.015, 0.015, 5);
  // Instrumente an der langen Seite (gemeinsame Blickrichtung quer zur Antenne): LORRI, Ralph, Alice; SWAP und PEPSSI oben
  const n = V(-0.53, -0.85, 0).normalize(), t = V(0.85, -0.53, 0);
  const side = (u, z) => V(-0.4, -0.79, 0).addScaledVector(t, u).add(V(0, 0, z));
  k.rod(m.white, side(-0.25, -0.33), side(-0.25, -0.33).addScaledVector(n, 0.16), 0.13, 0.13, 20); k.rod(m.lens, side(-0.25, -0.33).addScaledVector(n, 0.15), side(-0.25, -0.33).addScaledVector(n, 0.17), 0.105, 0.105, 20);
  k.box(m.black, side(0.25, -0.35).addScaledVector(n, 0.18), 0.3, 0.32, 0.36, n, Z); k.rod(m.lens, side(0.25, -0.3).addScaledVector(n, 0.36), side(0.25, -0.3).addScaledVector(n, 0.38), 0.06, 0.06, 14);
  k.box(m.alu, side(0.7, -0.35).addScaledVector(n, 0.12), 0.22, 0.2, 0.24, n, Z);
  k.rod(m.alu, V(0.5, 1.12, 0), V(0.5, 1.12, 0.2), 0.1, 0.08, 16); k.put(m.alu, new THREE.SphereGeometry(0.08, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.Matrix4().compose(V(0.5, 1.12, 0.2), new THREE.Quaternion().setFromUnitVectors(Y, Z), V(1, 1, 1)));   // SWAP
  k.box(m.black, V(0.62, -0.95, 0.06), 0.16, 0.16, 0.12);   // PEPSSI
  // Staubzähler der Studierenden (SDC) auf der Unterseite, Sternsensoren und Düsen
  k.box(m.white, V(-0.75, 0.0, -0.71), 0.46, 0.3, 0.02); k.box(m.dark, V(-0.75, 0.0, -0.722), 0.42, 0.26, 0.008);
  k.box(m.dark, V(0.76, 0.5, -0.3), 0.06, 0.12, 0.12, V(1, 0, 0)); k.box(m.dark, V(0.76, -0.5, -0.3), 0.06, 0.12, 0.12, V(1, 0, 0));
  for (const p of [V(0.6, 1.25, -0.6), V(0.6, -1.25, -0.6), V(-1.25, 0.2, -0.6), V(-1.25, -0.2, -0.6)]) k.rod(m.dark, p, p.clone().add(V(0, 0, -0.08)), 0.02, 0.035, 8);
  return { group: k.build(), r: 2.6, view: 9 };
}

const BUILD = { '-31': voyager, '-32': voyager, '-23': pioneer, '-24': pioneer, '-98': newHorizons };
export const hasProbeModel = id => !!BUILD[id];
// Modell für eine Sonde (Horizons-Kennung): { group, r (Ausdehnung in m), view (Betrachtungsabstand in m) }
export function probeModel(id) { const f = BUILD[id]; return f ? f() : null; }
