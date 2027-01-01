// Raumsonden als 3D-Modelle, selbst gebaut aus veröffentlichten Maßen (keine fremden Modelle oder Bilder).
// Einheiten: Meter. +Z ist die Achse der Hauptantenne (zeigt im Flug zur Erde), der Ursprung liegt auf der Oberseite der Zelle.
// Maße: Voyager nach NASA (science.nasa.gov) und de.wikipedia „Voyager-Sonden“: Antenne 3,66 m, zehneckige Zelle 1,78 m × 0,47 m,
// Instrumenten-Ausleger 2,5 m, drei Radionuklidbatterien je 51 cm × 40,6 cm hintereinander an einem Ausleger, Magnetometer-Ausleger 13 m,
// zwei 10 m lange Antennen im rechten Winkel. Pioneer 10/11 nach de.wikipedia „Pioneer 10“: sechseckige Zelle (Seitenlänge 71 cm,
// Tiefe 25,5 cm), Antenne 2,74 m, zwei Ausleger mit je zwei Radionuklidbatterien in 3 m Abstand, Magnetometer-Ausleger 6,6 m.
// New Horizons nach de.wikipedia „New Horizons“: dreieckiger Körper 2,1 m × 2,7 m × 0,7 m, Antenne 2,1 m, Radionuklidbatterie an einer Spitze.
// Die neueren Sonden (Juno bis OSIRIS-REx) mit ihren Quellen jeweils am Modell.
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
// Solarzellen: dunkelblaue Zellen mit hellen Fugen, eine Kachel ≈ 0,5 m
function cellTex() {
  const N = 64, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, N, N); gr.addColorStop(0, '#1b2b52'); gr.addColorStop(1, '#0d1832'); g.fillStyle = gr; g.fillRect(0, 0, N, N);
  g.strokeStyle = 'rgba(150,170,205,0.55)'; g.lineWidth = 1;
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(0, i * 16 + 0.5); g.lineTo(N, i * 16 + 0.5); g.stroke(); }
  for (let i = 0; i <= 2; i++) { g.beginPath(); g.moveTo(i * 32 + 0.5, 0); g.lineTo(i * 32 + 0.5, N); g.stroke(); }
  g.fillStyle = 'rgba(200,210,225,0.35)'; for (let i = 0; i < 4; i++) g.fillRect(0, i * 16 + 7, N, 1);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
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
    cells: P({ color: 0x8a96b4, specular: 0x2e3a52, shininess: 55, map: cellTex() }),
    panelBack: P({ color: 0x5d6168, specular: 0x222222, shininess: 12 }),
    mesh: P({ color: 0xd9b46a, specular: 0x6b5a3a, shininess: 30, side: THREE.DoubleSide, transparent: true, opacity: 0.82 }),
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

// ---------- Bauteile für die neueren Sonden ----------
// Solarzellenfläche mit Mitte c, Breite w entlang u, Höhe h entlang v; Zellen auf der Seite n = u × v
function panel(k, c, u, v, w, h, mat) {
  const m = materials(), n = new THREE.Vector3().crossVectors(u, v).normalize();
  const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 0.5, uv.getY(i) * h / 0.5);
  k.put(mat || m.cells, g, new THREE.Matrix4().makeBasis(u.clone().normalize(), v.clone().normalize(), n).setPosition(c.clone().addScaledVector(n, 0.017)));
  k.box(m.panelBack, c, w, h, 0.03, n, v);
}
// Flügel aus einer Reihe von Paneelen: vom Gelenk (Ursprung) entlang out, Breite quer dazu, Zellen in Richtung n
// side: Paneele seitlich am mittleren Paneel (kreuzförmige Flügel); yoke: Abstand Gelenk–erstes Paneel
function wingKit(out, n, count, len, width, { yoke = 0.6, gap = 0.06, side = 0, sideW = width } = {}) {
  const k = new Kit(), m = materials(), u = out.clone().normalize(), v = new THREE.Vector3().crossVectors(n, u).normalize();
  k.rod(m.alu, V(0, 0, 0).addScaledVector(v, width * 0.3), u.clone().multiplyScalar(yoke), 0.025, 0.025, 6);
  k.rod(m.alu, V(0, 0, 0).addScaledVector(v, -width * 0.3), u.clone().multiplyScalar(yoke), 0.025, 0.025, 6);
  k.rod(m.alu, V(0, 0, 0), u.clone().multiplyScalar(yoke), 0.04, 0.04, 8);
  for (let i = 0; i < count; i++) {
    const c = u.clone().multiplyScalar(yoke + len * (i + 0.5) + gap * i);
    panel(k, c, u, v, len, width);
    if (side && i === Math.floor(count / 2)) for (const sg of [1, -1]) panel(k, c.clone().addScaledVector(v, sg * (width + sideW) / 2 + sg * gap), u, v, len, sideW);
  }
  return k;
}
// runde Fächer-Solarzellenfläche (UltraFlex): Durchmesser D, Mitte c, Zellen in Richtung n, gores Segmente
function ultraflex(k, c, n, D, gores = 10) {
  const m = materials(), R = D / 2, nn = n.clone().normalize(), a = new THREE.Vector3().crossVectors(nn, Math.abs(nn.z) < 0.9 ? Z : Y).normalize(), b = new THREE.Vector3().crossVectors(nn, a);
  const P = [], N = [], U = [], ring = j => { const t = j / (gores * 2) * Math.PI * 2; return c.clone().addScaledVector(a, Math.cos(t) * R).addScaledVector(b, Math.sin(t) * R); };
  for (let j = 0; j < gores * 2; j++) {
    const p0 = c.clone().addScaledVector(nn, 0.02), p1 = ring(j).addScaledVector(nn, 0.02), p2 = ring(j + 1).addScaledVector(nn, 0.02);
    for (const q of [p0, p1, p2]) { P.push(q.x, q.y, q.z); N.push(nn.x, nn.y, nn.z); const d = q.clone().sub(c); U.push(d.dot(a) / 0.5, d.dot(b) / 0.5); }
    k.line(m.line, c.clone().addScaledVector(nn, 0.03), ring(j).addScaledVector(nn, 0.03));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  k.put(m.cells, g);
  const bk = new THREE.CircleGeometry(R, gores * 2); k.put(m.panelBack, bk, new THREE.Matrix4().makeBasis(a, b.clone().negate(), nn.clone().negate()).setPosition(c));
  k.put(m.alu, new THREE.TorusGeometry(R, 0.03, 5, gores * 2), new THREE.Matrix4().makeBasis(a, b, nn).setPosition(c));
}
// Modell zusammensetzen; Flügel (drehbar zur Sonne um axis) und zeitabhängige Teile als eigene Gruppen
function assemble(k, extra = {}) {
  const group = k.build(), out = { group, wings: [], parts: [], ...extra };
  for (const w of extra.wingList || []) { const pv = new THREE.Group(); pv.position.copy(w.at); pv.add(w.kit.build()); group.add(pv); out.wings.push({ pivot: pv, axis: w.axis.clone().normalize(), n0: w.n0.clone().normalize() }); }
  for (const pt of extra.partList || []) { const g = pt.kit.build(); group.add(g); out.parts.push({ node: g, from: pt.from ?? -Infinity, to: pt.to ?? Infinity }); }
  delete out.wingList; delete out.partList; return out;
}
// Hauptantenne mit Fangspiegel (Cassegrain) auf drei Streben
function hga(k, D, h, z0, sub = 0.18, subH = D * 0.32, ribs = 12) {
  const m = materials(), A = dish(k, D, h, z0, ribs), sz = z0 + subH;
  for (let i = 0; i < 3; i++) { const a = az(90 + i * 120, A.R * 0.55, 0); a.z = A.zAt(A.R * 0.55); k.rod(m.white, a, az(90 + i * 120, sub * 0.5, sz), 0.012, 0.01, 6); }
  k.put(m.white, new THREE.SphereGeometry(sub, 18, 6, 0, Math.PI * 2, 0, 0.55), new THREE.Matrix4().compose(V(0, 0, sz + sub * 0.85), new THREE.Quaternion().setFromUnitVectors(Y, V(0, 0, -1)), V(1, 1, 1)));
  k.rod(m.white, V(0, 0, z0), V(0, 0, z0 + h * 0.8), D * 0.035, D * 0.028, 12);
  return A;
}

// ---------- Juno ----------
// Maße nach NASA/JPL (Pressemappe Juno): sechseckige Zelle 3,5 m hoch und 3,5 m breit, drei Solarflügel je 8,9 m × 2,7 m
// (ein Flügel mit drei statt vier Paneelen und dem Magnetometer-Ausleger am Ende), Hauptantenne 2,5 m auf dem Strahlenschutz-Tresor.
// Die Flügel stehen fest; Juno dreht sich um die Antennenachse, die zur Erde und fast zur Sonne zeigt.
function juno() {
  const k = new Kit(), m = materials(), R = 1.75 / Math.cos(Math.PI / 6);
  prism(k, m.black, m.dark, m.dark, 6, R, -1.6, 0, 0);
  k.box(m.alu, V(0, 0, 0.42), 1.0, 1.0, 0.84);   // Strahlenschutz-Tresor (Titan)
  hga(k, 2.5, 0.38, 0.86, 0.2);
  k.rod(m.white, V(0, 0, 1.9), V(0, 0, 2.25), 0.09, 0.07, 12);   // Mittelgewinn-Antenne obenauf
  // Mikrowellenradiometer: große flache Antennen an zwei Seiten, kleinere an einer dritten
  for (const [deg, sz] of [[60, 1.3], [180, 1.0], [300, 0.7]]) { const a = deg * Math.PI / 180, n = V(Math.cos(a), Math.sin(a), 0), c = n.clone().multiplyScalar(1.75 + 0.02).add(V(0, 0, -0.8)); k.box(m.white, c, sz, sz, 0.04, n, Z); }
  // Triebwerk (Leros 1b) unten, Plasmawellen-Dipol, Kamera
  k.rod(m.grey, V(0, 0, -1.6), V(0, 0, -2.15), 0.18, 0.42, 20, true);
  k.line(m.wire, V(0.3, 0, -1.6), V(2.6, 0, -3.0)); k.line(m.wire, V(-0.3, 0, -1.6), V(-2.6, 0, -3.0));
  k.box(m.dark, az(120, 1.8, -0.4), 0.25, 0.2, 0.2); k.rod(m.lens, az(120, 1.92, -0.4), az(120, 2.0, -0.4), 0.06, 0.06, 12);   // JunoCam
  const wingList = [];
  for (const [deg, n] of [[30, 4], [150, 4], [270, 3]]) {
    const out = dirAz(deg), at = az(deg, 1.75, -0.25), w = wingKit(out, Z, n, 2.06, 2.65, { yoke: 0.5 });
    if (n === 3) {   // Magnetometer-Ausleger am Ende des kurzen Flügels: zwei Sensoren und Sternkameras
      const e = out.clone().multiplyScalar(0.5 + 3 * 2.12);
      w.box(m.white, e.clone().addScaledVector(out, 0.9), 1.8, 0.4, 0.4, out, Z);
      w.box(m.dark, e.clone().addScaledVector(out, 1.0).add(V(0, 0, 0.3)), 0.25, 0.25, 0.25); w.box(m.dark, e.clone().addScaledVector(out, 1.6).add(V(0, 0, 0.3)), 0.25, 0.25, 0.25);
    }
    wingList.push({ kit: w, at, axis: out, n0: Z });
  }
  return assemble(k, { wingList, r: 10.6, view: 30, fixedWings: true });
}

// ---------- Cassini mit Huygens ----------
// Maße nach NASA/JPL und de.wikipedia „Cassini-Huygens“: 6,8 m hoch, Hauptantenne 4 m, drei Radionuklidbatterien (GPHS-RTG),
// Magnetometer-Ausleger 11 m, Huygens-Sonde 2,7 m (bis 25.12.2004 an Bord), drei 10 m lange Antennen für Radio- und Plasmawellen.
function cassini() {
  const k = new Kit(), m = materials();
  hga(k, 4.0, 0.62, 0.05, 0.3, 1.25, 16);
  k.rod(m.white, V(0, 0, 1.6), V(0, 0, 1.95), 0.06, 0.05, 10);   // Rundstrahlantenne auf dem Fangspiegel
  prism(k, m.black, m.dark, m.dark, 12, 0.95, -0.6, 0, 0);   // zwölfeckiger Elektronikring
  k.rod(m.gold, V(0, 0, -0.6), V(0, 0, -1.0), 0.75, 0.9, 24);   // obere Geräteplattform
  k.rod(m.gold, V(0, 0, -1.0), V(0, 0, -4.1), 0.95, 0.95, 28);   // Antriebsmodul mit den Tanks
  k.rod(m.black, V(0, 0, -4.1), V(0, 0, -4.5), 0.95, 0.6, 24);   // untere Geräteplattform
  for (const x of [0.32, -0.32]) { k.rod(m.grey, V(x, 0, -4.5), V(x, 0, -5.0), 0.12, 0.26, 16, true); }   // zwei Haupttriebwerke
  k.put(m.black, new THREE.SphereGeometry(0.62, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.Matrix4().compose(V(0, 0, -4.55), new THREE.Quaternion().setFromUnitVectors(Y, V(0, 0, -1)), V(1, 1, 0.75)));   // Triebwerksabdeckung
  for (const deg of [60, 180, 300]) { const d = dirAz(deg, -0.5), a = az(deg, 0.75, -4.4); rtg(k, a, a.clone().addScaledVector(d, 1.14), 0.15, 0.21, 8); }
  // Fernerkundungs-Plattform (Kameras, Spektrometer) und Plattform für Felder und Teilchen
  k.box(m.black, az(90, 1.25, -1.6), 0.8, 0.6, 1.1, dirAz(90), Z);
  for (const [dx, dz, r, L] of [[-0.2, -1.3, 0.11, 0.95], [0.18, -1.35, 0.07, 0.5], [0, -1.9, 0.14, 0.45]]) { const c = az(90, 1.55, dz).add(V(dx, 0, 0)); k.rod(m.white, c, c.clone().add(V(0, 0.7 * L, 0)), r, r, 14); k.rod(m.lens, c.clone().add(V(0, 0.7 * L - 0.01, 0)), c.clone().add(V(0, 0.7 * L + 0.01, 0)), r * 0.85, r * 0.85, 14); }
  k.box(m.gold, az(225, 1.2, -1.8), 0.7, 0.5, 0.8, dirAz(225), Z); k.rod(m.alu, az(225, 1.45, -1.5), az(225, 1.75, -1.5), 0.16, 0.18, 14);
  // Magnetometer-Ausleger 11 m mit Sensor in der Mitte und am Ende
  const md = dirAz(300, 0.02), m0 = az(300, 0.95, -0.7);
  k.truss(m0, m0.clone().addScaledVector(md, 11), 0.09, 0.05, 0.35);
  k.box(m.white, m0.clone().addScaledVector(md, 5.6), 0.14, 0.14, 0.14); k.rod(m.white, m0.clone().addScaledVector(md, 10.85), m0.clone().addScaledVector(md, 11.15), 0.08, 0.08, 14);
  for (const [deg, dz] of [[20, -0.1], [160, -0.1], [270, -0.75]]) { const a = az(240, 0.9, -1.2); k.line(m.wire, a, a.clone().addScaledVector(dirAz(deg, dz), 10)); }
  // Huygens: Hitzeschild (Kegel 60°) mit Rückseite, seitlich am Antriebsmodul
  const hk = new Kit(), hc = az(0, 1.55, -2.6), hn = dirAz(0);
  hk.put(m.gold, new THREE.ConeGeometry(1.35, 0.55, 32, 1, true), new THREE.Matrix4().compose(hc.clone().addScaledVector(hn, 0.55), new THREE.Quaternion().setFromUnitVectors(Y, hn.clone().negate()), V(1, 1, 1)));
  hk.put(m.white, new THREE.CylinderGeometry(1.35, 0.6, 0.5, 32), new THREE.Matrix4().compose(hc.clone().addScaledVector(hn, 0.05), new THREE.Quaternion().setFromUnitVectors(Y, hn.clone().negate()), V(1, 1, 1)));
  hk.rod(m.alu, az(0, 0.95, -2.6), hc.clone().addScaledVector(hn, -0.2), 0.3, 0.3, 12);
  return assemble(k, { partList: [{ kit: hk, to: 2453364.6 }], r: 11.5, view: 26 });   // Huygens abgetrennt am 25.12.2004
}

// ---------- Galileo ----------
// Maße nach NASA/JPL und de.wikipedia „Galileo (Raumsonde)“: 6,2 m hoch, Hauptantenne 4,8 m (öffnete sich nur teilweise wie ein
// halb aufgespannter Schirm), zwei Radionuklidbatterien an Auslegern, Magnetometer-Ausleger 11 m, Eintrittssonde (bis 13.7.1995).
function galileo() {
  const k = new Kit(), m = materials();
  // Schirmantenne: 18 Rippen, einige klemmten; Netz zwischen benachbarten Rippen
  const N = 18, hub = V(0, 0, 0.35), ang = [];
  for (let i = 0; i < N; i++) ang.push([2, 5, 11].includes(i) ? 0.62 : [3, 4, 12, 13].includes(i) ? 0.42 : 0.18 + 0.05 * Math.sin(i * 2.1));
  const tip = i => { const a = i / N * Math.PI * 2, t = ang[i % N]; return hub.clone().add(V(Math.cos(a) * Math.sin(t) * 2.4, Math.sin(a) * Math.sin(t) * 2.4, Math.cos(t) * 2.4)); };
  const P = [], Nn = [];
  for (let i = 0; i < N; i++) {
    k.rod(m.gold, hub, tip(i), 0.02, 0.012, 5);
    const a = hub, b = tip(i), c = tip(i + 1), n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize();
    for (const q of [a, b, c]) { P.push(q.x, q.y, q.z); Nn.push(n.x, n.y, n.z); }
  }
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); mg.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); k.put(m.mesh, mg);
  k.rod(m.white, V(0, 0, 0.1), V(0, 0, 2.9), 0.09, 0.07, 12); k.box(m.white, V(0, 0, 2.95), 0.5, 0.5, 0.05);   // Mast mit Sonnenschirmen
  prism(k, m.black, m.dark, m.dark, 10, 1.0, -0.6, 0.1, 0);   // drehender Teil: Elektronikring
  k.rod(m.gold, V(0, 0, -0.6), V(0, 0, -1.7), 0.7, 0.75, 24);   // Antriebsmodul
  k.rod(m.black, V(0, 0, -1.7), V(0, 0, -2.1), 0.6, 0.5, 20);   // nicht drehender Teil
  k.box(m.black, V(0.55, 0, -2.5), 0.6, 0.5, 0.5); k.rod(m.white, V(0.55, -0.1, -2.5), V(0.55, -0.1, -3.2), 0.13, 0.13, 14); k.rod(m.lens, V(0.55, -0.1, -3.19), V(0.55, -0.1, -3.21), 0.11, 0.11, 14);   // Scanplattform mit Kamera
  for (const deg of [0, 180]) { const d = dirAz(deg, -0.25), a = az(deg, 1.0, -0.4); k.truss(a, a.clone().addScaledVector(d, 2.1), 0.08, 0.06, 0.3, 0.01); rtg(k, a.clone().addScaledVector(d, 2.1), a.clone().addScaledVector(d, 3.24), 0.15, 0.21, 8); }
  const md = dirAz(90, 0.0), m0 = az(90, 1.0, -0.3);
  k.truss(m0, m0.clone().addScaledVector(md, 11), 0.09, 0.05, 0.35); k.box(m.white, m0.clone().addScaledVector(md, 11), 0.15, 0.15, 0.15); k.box(m.white, m0.clone().addScaledVector(md, 7), 0.12, 0.12, 0.12);
  k.line(m.wire, az(270, 1.0, -0.3), az(270, 7.6, -0.3));   // Plasmawellen-Antenne
  // Eintrittssonde unten (Durchmesser 1,25 m)
  const pk = new Kit(); pk.put(m.gold, new THREE.ConeGeometry(0.63, 0.45, 28, 1, true), new THREE.Matrix4().compose(V(0, 0, -2.85), new THREE.Quaternion().setFromUnitVectors(Y, V(0, 0, -1)), V(1, 1, 1)));
  pk.rod(m.white, V(0, 0, -2.6), V(0, 0, -2.1), 0.6, 0.45, 24);
  return assemble(k, { partList: [{ kit: pk, to: 2449911.73 }], r: 11.5, view: 26 });
}

// ---------- Parker Solar Probe ----------
// Maße nach NASA/JHUAPL: Hitzeschild 2,4 m Durchmesser und 11,4 cm dick, Höhe 3 m, zwei kleine wassergekühlte Solarflügel,
// vier Kühler unter dem Schild; der Schild zeigt immer zur Sonne (+Z hier zur Sonne, nicht zur Erde).
function parker() {
  const k = new Kit(), m = materials();
  const sh = new THREE.CylinderGeometry(1.2, 1.2, 0.114, 6); sh.rotateX(Math.PI / 2); sh.rotateZ(Math.PI / 6); sh.translate(0, 0, 0.6); k.put(m.dark, sh);
  const face = new THREE.CircleGeometry(1.2, 6); face.rotateZ(Math.PI / 6); face.translate(0, 0, 0.658); k.put(m.white, face);
  for (let i = 0; i < 6; i++) { const a = az(i * 60, 0.95, 0.54); k.rod(m.alu, a, az(i * 60 + 30, 0.45, -0.5), 0.022, 0.022, 6); }
  prism(k, m.black, m.dark, m.dark, 6, 0.62, -1.9, -0.5, Math.PI / 6);
  for (let i = 0; i < 4; i++) k.box(m.white, az(45 + i * 90, 0.5, 0.12), 0.7, 0.04, 0.55, dirAz(45 + i * 90), Z);   // Kühler
  const wingList = [];
  for (const deg of [90, 270]) { const out = dirAz(deg), at = az(deg, 0.62, -0.75); wingList.push({ kit: wingKit(out, dirAz(deg, 1.6), 1, 0.7, 1.1, { yoke: 0.5 }), at, axis: out, n0: dirAz(deg, 1.6) }); }
  k.rod(m.alu, V(0, 0, -1.9), V(0, 0, -2.4), 0.1, 0.1, 10); dish(k, 0.6, 0.08, -2.4, 6);   // Hauptantenne auf der Rückseite (zeigt hier nach unten angedeutet)
  for (let i = 0; i < 4; i++) { const a = az(45 + i * 90, 1.05, 0.5); k.line(m.wire, a, a.clone().add(az(45 + i * 90, 2.0, 0.15))); }   // FIELDS-Antennen am Schildrand
  k.truss(V(0, 0, -1.9), V(0, 0, -5.4), 0.06, 0.04, 0.3);   // Magnetometer-Ausleger
  k.rod(m.gold, az(200, 0.9, 0.7), az(200, 0.9, 0.95), 0.1, 0.1, 12);   // Faraday-Becher (SWEAP) über dem Schildrand
  k.box(m.black, az(330, 0.75, -1.1), 0.25, 0.25, 0.4);   // WISPR-Kamera
  return assemble(k, { wingList, r: 5.5, view: 12, sunward: true, fixedWings: true });
}

// ---------- JUICE ----------
// Maße nach ESA („Juice spacecraft specs“) und DLR: zwei kreuzförmige Solarflügel mit zusammen 85 m² (zehn Paneele),
// Hauptantenne 2,5 m, Magnetometer-Ausleger 10,6 m, Radar-Antenne (RIME) 16 m, Ausdehnung entfaltet rund 16,8 × 21,7 × 13,7 m.
function juice() {
  const k = new Kit(), m = materials();
  k.box(m.black, V(0, 0, -1.5), 2.5, 2.6, 3.0);
  k.box(m.gold, V(0, 0, -3.05), 1.4, 1.4, 0.1); k.rod(m.grey, V(0, 0, -3.1), V(0, 0, -3.6), 0.12, 0.28, 16, true);
  hga(k, 2.5, 0.32, 0.05, 0.18);
  k.box(m.white, V(1.27, 0, -1.2), 0.04, 1.8, 1.6, V(1, 0, 0), Z);   // Kühler
  for (const [y, z, r] of [[0.6, -2.3, 0.12], [0.2, -2.4, 0.09], [-0.4, -2.2, 0.15]]) { k.rod(m.white, V(-1.25, y, z), V(-1.55, y, z), r, r, 14); k.rod(m.lens, V(-1.54, y, z), V(-1.56, y, z), r * 0.85, r * 0.85, 14); }   // Fernerkundung
  k.rod(m.white, V(-1.25, -0.9, -0.8), V(-1.5, -0.9, -0.8), 0.08, 0.08, 8); dishAt(k, V(-1.5, -0.9, -0.8), V(-1, 0, 0), 0.3);   // SWI
  k.truss(V(1.25, 1.3, -0.3), V(1.25, 1.3 + 10.6, -0.3), 0.07, 0.04, 0.35); k.box(m.white, V(1.25, 11.9, -0.3), 0.14, 0.14, 0.14); k.box(m.white, V(1.25, 7.5, -0.3), 0.12, 0.12, 0.12);
  k.rod(m.alu, V(-8, 1.0, -0.05), V(8, 1.0, -0.05), 0.04, 0.04, 6);   // RIME 16 m
  for (const [x, y] of [[1.3, -1.35], [-1.3, -1.35], [1.3, 1.35], [-1.3, 1.35]]) { const d = V(x, y, -0.4).normalize(); k.line(m.wire, V(x * 0.95, y * 0.95, -0.1), V(x * 0.95, y * 0.95, -0.1).addScaledVector(d, 3)); k.put(m.alu, new THREE.SphereGeometry(0.05, 8, 6), new THREE.Matrix4().makeTranslation(x * 0.95 + d.x * 3, y * 0.95 + d.y * 3, -0.1 + d.z * 3)); }
  const wingList = [];
  for (const sg of [1, -1]) { const out = V(sg, 0, 0), at = V(sg * 1.25, 0, -1.5); wingList.push({ kit: wingKit(out, Z, 3, 2.6, 3.3, { yoke: 1.0, side: 1 }), at, axis: out, n0: Z }); }
  return assemble(k, { wingList, r: 12, view: 34 });
}
function dishAt(k, c, n, D) {
  const m = materials(), R = D / 2, pts = []; for (let i = 0; i <= 10; i++) { const r = R * i / 10; pts.push(new THREE.Vector2(Math.max(r, 1e-3), 0.12 * D * (r / R) ** 2)); }
  const g = new THREE.LatheGeometry(pts, 32); k.put(m.white, g, new THREE.Matrix4().compose(c, new THREE.Quaternion().setFromUnitVectors(Y, n.clone().normalize()), V(1, 1, 1)));
}

// ---------- Europa Clipper ----------
// Maße nach NASA/JPL: Spannweite der Solarflügel 30,5 m (je fünf Paneele), Höhe rund 5 m, Hauptantenne 3 m,
// Magnetometer-Ausleger 8,5 m, Radar-Antennen (REASON) an den Flügeln.
function clipper() {
  const k = new Kit(), m = materials();
  k.rod(m.black, V(0, 0, -0.9), V(0, 0, -4.4), 0.78, 0.78, 28);   // Antriebsmodul
  k.box(m.alu, V(0, 0, -0.45), 1.6, 1.6, 0.9);   // Strahlenschutz-Tresor für die Elektronik
  hga(k, 3.0, 0.4, 0.05, 0.2);
  k.rod(m.grey, V(0, 0, -4.4), V(0, 0, -4.9), 0.15, 0.3, 16, true);
  k.box(m.gold, V(-0.95, 0, -1.6), 0.4, 1.2, 1.4, V(-1, 0, 0), Z);   // Nadir-Plattform mit Kameras und Spektrometern
  for (const [y, z] of [[0.35, -1.3], [-0.3, -1.4], [0.05, -2.0]]) { k.rod(m.white, V(-1.15, y, z), V(-1.45, y, z), 0.1, 0.1, 12); k.rod(m.lens, V(-1.44, y, z), V(-1.46, y, z), 0.085, 0.085, 12); }
  k.truss(V(0.6, 0.5, -3.5), V(0.6 + 8.5 * 0.7, 0.5 + 8.5 * 0.7, -3.5), 0.07, 0.04, 0.35); k.box(m.white, V(0.6 + 5.95, 0.5 + 5.95, -3.5), 0.13, 0.13, 0.13);
  const wingList = [];
  for (const sg of [1, -1]) {
    const out = V(0, sg, 0), at = V(0, sg * 0.78, -2.6), w = wingKit(out, Z, 5, 2.72, 4.1, { yoke: 0.8 });
    w.rod(m.alu, V(1.95, sg * 1.2, 0.1), V(1.95, sg * 14.5, 0.1), 0.03, 0.03, 6); w.rod(m.alu, V(-1.95, sg * 1.2, 0.1), V(-1.95, sg * 14.5, 0.1), 0.03, 0.03, 6);   // Radar (HF)
    wingList.push({ kit: w, at, axis: out, n0: Z });
  }
  return assemble(k, { wingList, r: 15.4, view: 42 });
}

// ---------- Lucy ----------
// Maße nach NASA: zwei runde Solarflächen mit je 7,3 m Durchmesser, Spannweite gut 15,5 m, Hauptantenne 2 m,
// Instrumentenplattform (L'LORRI, L'Ralph, L'TES) an einem Ausleger.
function lucy() {
  const k = new Kit(), m = materials();
  k.box(m.gold, V(0, 0, -1.1), 1.6, 1.2, 2.2);
  hga(k, 2.0, 0.28, 0.05, 0.14);
  k.rod(m.grey, V(0, 0, -2.2), V(0, 0, -2.6), 0.12, 0.25, 14, true);
  k.box(m.black, V(-1.35, 0, -1.6), 0.9, 0.9, 0.5, V(-1, 0, 0.3), Z);   // Instrumentenplattform
  k.rod(m.alu, V(-0.8, 0, -1.6), V(-1.0, 0, -1.6), 0.08, 0.08, 8);
  k.rod(m.white, V(-1.55, 0.2, -1.45), V(-2.15, 0.2, -1.3), 0.11, 0.11, 14); k.box(m.alu, V(-1.75, -0.25, -1.55), 0.4, 0.3, 0.3);
  const wingList = [];
  for (const sg of [1, -1]) {
    const w = new Kit(); w.rod(m.alu, V(0, 0, 0), V(0, sg * 0.25, 0), 0.05, 0.05, 8); ultraflex(w, V(0, sg * (0.25 + 3.65), 0), Z, 7.3, 10);
    wingList.push({ kit: w, at: V(0, sg * 0.6, -1.2), axis: V(0, sg, 0), n0: Z });
  }
  return assemble(k, { wingList, r: 8.2, view: 24 });
}

// ---------- Psyche ----------
// Maße nach NASA/JPL (Pressemappe Psyche): zwei kreuzförmige Solarflügel je 11,3 m × 7,3 m (zusammen 75 m²), Spannweite 24,7 m,
// Zelle 2,2 m × 2,4 m, mit den zwei Auslegern 4,9 m hoch, Hauptantenne 2 m; Hall-Triebwerke (elektrischer Antrieb).
function psyche() {
  const k = new Kit(), m = materials();
  k.box(m.black, V(0, 0, -1.3), 2.2, 2.4, 2.6);
  hga(k, 2.0, 0.28, 0.05, 0.14);
  for (const x of [0.5, -0.5]) { k.rod(m.grey, V(x, 0, -2.6), V(x, 0, -2.85), 0.16, 0.2, 16, true); }
  k.truss(V(0.9, 0.9, -0.1), V(0.9, 0.9, 1.9), 0.05, 0.03, 0.3); k.box(m.white, V(0.9, 0.9, 1.95), 0.12, 0.12, 0.12); k.box(m.white, V(0.9, 0.9, 1.1), 0.1, 0.1, 0.1);   // Magnetometer
  k.truss(V(-0.9, -0.9, -0.1), V(-0.9, -0.9, 1.9), 0.05, 0.03, 0.3); k.box(m.gold, V(-0.9, -0.9, 1.95), 0.25, 0.25, 0.3);   // Gamma- und Neutronenspektrometer
  for (const y of [0.4, -0.4]) { k.box(m.dark, V(-1.15, y, -1.8), 0.2, 0.25, 0.25); k.rod(m.lens, V(-1.25, y, -1.8), V(-1.27, y, -1.8), 0.07, 0.07, 12); }   // zwei Kameras
  const wingList = [];
  for (const sg of [1, -1]) { const out = V(0, sg, 0); wingList.push({ kit: wingKit(out, Z, 3, 3.43, 2.43, { yoke: 0.8, side: 1 }), at: V(0, sg * 1.2, -1.3), axis: out, n0: Z }); }
  return assemble(k, { wingList, r: 12.5, view: 34 });
}

// ---------- Rosetta mit Philae ----------
// Maße nach ESA und de.wikipedia „Rosetta (Sonde)“: Zelle 2,8 m × 2,1 m × 2,0 m, zwei Solarflügel je 14 m (fünf Paneele, zusammen 64 m²),
// Spannweite 32 m, schwenkbare Hauptantenne 2,2 m; Lander Philae (bis 12.11.2014) an der Seite.
function rosetta() {
  const k = new Kit(), m = materials();
  k.box(m.black, V(0, 0, -1.0), 2.8, 2.1, 2.0);
  k.box(m.alu, V(0.6, 0, 0.02), 1.2, 1.6, 0.04);
  k.rod(m.alu, V(0.9, 0, 0), V(0.9, 0, 0.35), 0.08, 0.08, 10); dish(k, 2.2, 0.3, 0.35, 12);   // schwenkbare Hauptantenne (hier zur Erde)
  for (const [x, y] of [[-0.6, 0.5], [-0.9, -0.4]]) { k.rod(m.white, V(x, y, -2.0), V(x, y, -2.5), 0.12, 0.12, 14); k.rod(m.lens, V(x, y, -2.49), V(x, y, -2.51), 0.1, 0.1, 14); }   // OSIRIS-Kameras
  k.box(m.white, V(-1.42, 0, -1.0), 0.04, 1.6, 1.4, V(-1, 0, 0), Z);
  const pk = new Kit();   // Philae: Kasten 1 m × 1 m × 0,8 m, Solarzellen außen, drei Beine
  pk.box(m.cells, V(1.9, 0, -1.0), 0.8, 1.0, 1.0, V(1, 0, 0), Z);
  for (let i = 0; i < 3; i++) { const a = az(i * 120, 0.45, 0); pk.rod(m.alu, V(2.3, a.x, -1.0 + a.y), V(2.75, a.x * 1.4, -1.0 + a.y * 1.4), 0.025, 0.025, 6); }
  const wingList = [];
  for (const sg of [1, -1]) { const out = V(0, sg, 0); wingList.push({ kit: wingKit(out, Z, 5, 2.73, 2.25, { yoke: 0.9 }), at: V(0, sg * 1.05, -1.0), axis: out, n0: Z }); }
  return assemble(k, { wingList, partList: [{ kit: pk, to: 2456973.857 }], r: 16, view: 44 });
}

// ---------- Dawn ----------
// Maße nach NASA/JPL und de.wikipedia „Dawn (Raumsonde)“: Zelle 1,64 m × 1,27 m × 1,77 m, Spannweite der Solarflügel 19,7 m,
// Hauptantenne 1,52 m, drei Ionentriebwerke (je 30 cm).
function dawn() {
  const k = new Kit(), m = materials();
  k.box(m.gold, V(0, 0, -0.885), 1.64, 1.27, 1.77);
  dish(k, 1.52, 0.2, 0.05, 10); k.rod(m.white, V(0, 0, 0.05), V(0, 0, 0.3), 0.05, 0.04, 10);
  for (const x of [-0.45, 0, 0.45]) { k.rod(m.grey, V(x, 0, -1.77), V(x, 0, -1.97), 0.17, 0.17, 18, true); k.rod(m.dark, V(x, 0, -1.95), V(x, 0, -1.97), 0.15, 0.15, 18); }
  for (const y of [0.3, -0.3]) { k.rod(m.white, V(-0.82, y, -0.6), V(-1.1, y, -0.6), 0.08, 0.08, 12); k.rod(m.lens, V(-1.09, y, -0.6), V(-1.11, y, -0.6), 0.065, 0.065, 12); }   // Kameras
  k.box(m.black, V(-0.95, 0, -1.2), 0.3, 0.4, 0.35);
  const wingList = [];
  for (const sg of [1, -1]) { const out = V(0, sg, 0); wingList.push({ kit: wingKit(out, Z, 5, 1.66, 2.27, { yoke: 0.6 }), at: V(0, sg * 0.635, -0.9), axis: out, n0: Z }); }
  return assemble(k, { wingList, r: 9.9, view: 28 });
}

// ---------- BepiColombo: Mercury Planetary Orbiter (MPO) ----------
// Maße nach ESA: Zelle rund 2,4 m × 2,2 m × 1,7 m, ein Solarflügel 7,5 m (drei Paneele, Zellen mit Spiegelstreifen gegen die Hitze),
// großer Kühler auf der Schattenseite, schwenkbare Hauptantenne 1,0 m, Magnetometer-Ausleger 2,8 m. Gezeigt ist MPO nach der
// Trennung von Mio am 9.12.2026; vorher flogen Transfermodul, Mio und MPO gemeinsam.
function bepi() {
  const k = new Kit(), m = materials();
  k.box(m.white, V(0, 0, -0.85), 2.4, 2.2, 1.7);
  k.box(m.alu, V(0, 1.12, -0.85), 2.2, 0.04, 1.5, V(0, 1, 0), Z);   // Kühler
  for (let i = -6; i <= 6; i++) k.line(m.line, V(i * 0.16, 1.15, -1.55), V(i * 0.16, 1.15, -0.15));
  k.truss(V(0.8, -0.6, 0), V(0.8, -0.6, 1.0), 0.05, 0.04, 0.25); dishAt(k, V(0.8, -0.6, 1.0), Z, 1.0);
  k.truss(V(-1.2, -0.9, -0.5), V(-1.2 - 2.8, -0.9, -0.5), 0.05, 0.03, 0.3); k.box(m.white, V(-4.0, -0.9, -0.5), 0.12, 0.12, 0.12);
  const wingList = [], w = wingKit(V(0, -1, 0), Z, 3, 2.3, 1.8, { yoke: 0.6 });
  wingList.push({ kit: w, at: V(0, -1.1, -0.85), axis: V(0, -1, 0), n0: Z });
  return assemble(k, { wingList, r: 8.6, view: 20 });
}

// ---------- OSIRIS-REx / OSIRIS-APEX ----------
// Maße nach NASA und de.wikipedia „OSIRIS-REx“: Zelle 2,4 m × 2,4 m × 3,15 m, Spannweite der Solarflügel 6,2 m, Hauptantenne 2 m,
// Probenarm TAGSAM 3,35 m; Rückkehrkapsel (0,81 m) bis zur Abtrennung am 24.9.2023.
function osiris() {
  const k = new Kit(), m = materials();
  k.box(m.gold, V(0, 0, -1.575), 2.4, 2.4, 3.15);
  dish(k, 2.0, 0.26, 0.05, 12); k.rod(m.white, V(0, 0, 0.05), V(0, 0, 0.45), 0.07, 0.05, 10);
  k.box(m.white, V(-1.22, 0, -1.6), 0.04, 2.0, 2.4, V(-1, 0, 0), Z);   // Kühler
  // Wissenschaftsdeck unten: Kameras (OCAMS), Lidar (OLA), Probenarm mit Kopf
  for (const [x, y] of [[0.5, 0.5], [0.6, -0.4], [-0.5, 0.6]]) { k.rod(m.white, V(x, y, -3.15), V(x, y, -3.45), 0.09, 0.09, 12); k.rod(m.lens, V(x, y, -3.44), V(x, y, -3.46), 0.075, 0.075, 12); }
  k.box(m.black, V(-0.5, -0.5, -3.3), 0.3, 0.3, 0.3);
  k.rod(m.alu, V(0, 0.9, -3.15), V(1.6, 0.9, -3.35), 0.04, 0.04, 8); k.rod(m.alu, V(1.6, 0.9, -3.35), V(1.2, 0.9, -3.15), 0.035, 0.035, 8);   // TAGSAM eingeklappt
  const sk = new Kit(); sk.put(m.dark, new THREE.ConeGeometry(0.405, 0.5, 28), new THREE.Matrix4().compose(V(0.4, -0.3, 0.05), new THREE.Quaternion().setFromUnitVectors(Y, Z), V(1, 1, 1)));   // Rückkehrkapsel
  sk.rod(m.white, V(0.4, -0.3, 0.0), V(0.4, -0.3, 0.06), 0.41, 0.41, 28);
  const wingList = [];
  for (const sg of [1, -1]) { const out = V(0, sg, 0); wingList.push({ kit: wingKit(out, Z, 1, 1.5, 2.24, { yoke: 0.4 }), at: V(0, sg * 1.2, -1.2), axis: out, n0: Z }); }
  return assemble(k, { wingList, partList: [{ kit: sk, to: 2460211.946 }], r: 3.7, view: 12 });
}

const BUILD = { '-31': voyager, '-32': voyager, '-23': pioneer, '-24': pioneer, '-98': newHorizons, '-61': juno, '-82': cassini, '-77': galileo,
  '-96': parker, '-28': juice, '-159': clipper, '-49': lucy, '-255': psyche, '-226': rosetta, '-203': dawn, '-121': bepi, '-64': osiris };
export const hasProbeModel = id => !!BUILD[id];
// Modell für eine Sonde (Horizons-Kennung): { group, r (Ausdehnung in m), view (Betrachtungsabstand in m) }
export function probeModel(id) { const f = BUILD[id]; return f ? f() : null; }

// =====================================================================================================================
// Satelliten im Erdorbit. Bezugssystem der Modelle: +X Flugrichtung (bei Teleskopen die Blickrichtung), +Y quer (Steuerbord),
// +Z zur Erde (Nadir). Einheiten Meter. Drehbare Solarflügel als wings (Achse, Zellennormale) wie bei den Sonden.
// Maße nach NASA/ESA/CMSA-Angaben und de.wikipedia; Kleinteile und die genaue Lage der Anbauten nach Abbildungen angenähert.
let smats = null;
function satMats() {
  if (smats) return smats;
  const m = materials(), P = o => new THREE.MeshPhongMaterial(o), fb = m.gold.bumpMap;
  const cells = (a, b, line) => {
    const N = 64, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, N, N); gr.addColorStop(0, a); gr.addColorStop(1, b); g.fillStyle = gr; g.fillRect(0, 0, N, N);
    g.strokeStyle = line; g.lineWidth = 1;
    for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(0, i * 8 + 0.5); g.lineTo(N, i * 8 + 0.5); g.stroke(); }
    for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 16 + 0.5, 0); g.lineTo(i * 16 + 0.5, N); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  };
  smats = {
    mli: P({ color: 0xe4dfd2, specular: 0x1c1c1c, shininess: 8, bumpMap: fb, bumpScale: 0.35 }),
    silver: P({ color: 0xd3d7dc, specular: 0xa0a6ad, shininess: 70, bumpMap: fb, bumpScale: 0.5 }),
    rad: P({ color: 0xf1f1ee, specular: 0x111111, shininess: 6, side: THREE.DoubleSide }),
    truss: P({ color: 0x8c9298, specular: 0x555555, shininess: 40 }),
    amber: P({ color: 0xd59a52, specular: 0x5a3a18, shininess: 50, map: cells('#8a5424', '#5a3214', 'rgba(230,190,130,0.55)') }),   // Solarzellen der US-Flügel (kupferfarben)
    blue: P({ color: 0x8a96b4, specular: 0x2e3a52, shininess: 55, map: cells('#1c2d58', '#0c1733', 'rgba(150,170,205,0.5)') }),
    black: P({ color: 0x3a3d44, specular: 0x333333, shininess: 30 }),
    nozzle: P({ color: 0x6d6a66, specular: 0x444444, shininess: 30, side: THREE.DoubleSide }),
    glass: P({ color: 0x1a2230, specular: 0xb0c0d0, shininess: 120 }),
  };
  return smats;
}
const X_ = V(1, 0, 0), Y_ = V(0, 1, 0), Z_ = V(0, 0, 1);
// Zylinder entlang einer Achse: Mitte c, Achse u, Länge L, Radius r
const cyl = (k, mat, c, u, L, r, r2 = r, seg = 24) => k.rod(mat, c.clone().addScaledVector(u, -L / 2), c.clone().addScaledVector(u, L / 2), r, r2, seg);
// Solarflügel mit zwei Zellbahnen links und rechts eines Mastes (ISS, Tiangong): vom Gelenk entlang out, Zellen in Richtung n
function blanketWing(out, n, len, w, gap, mat, { start = 1.2, extra = null } = {}) {
  const k = new Kit(), s = satMats(), u = out.clone().normalize(), v = new THREE.Vector3().crossVectors(n, u).normalize();
  k.rod(s.truss, V(0, 0, 0), u.clone().multiplyScalar(start + len), 0.14, 0.1, 8);
  k.box(s.truss, u.clone().multiplyScalar(start * 0.5), 0.8, 0.8, start, u, v);
  for (const sg of [1, -1]) {
    const c = u.clone().multiplyScalar(start + len / 2).addScaledVector(v, sg * (gap + w) / 2);
    panel(k, c, u, v, len, w, mat);
    k.box(s.truss, u.clone().multiplyScalar(start + len + 0.15).addScaledVector(v, sg * (gap + w) / 2), 0.3, w, 0.3, u, v);
  }
  if (extra) extra(k, u, v);
  return k;
}
// Parabolantenne an beliebiger Stelle: Mitte c, Öffnung in Richtung n
function dishAt2(k, mat, c, n, D) {
  const pts = []; for (let i = 0; i <= 10; i++) { const r = D / 2 * i / 10; pts.push(new THREE.Vector2(Math.max(r, 1e-3), 0.12 * D * (r / (D / 2)) ** 2)); }
  const g = new THREE.LatheGeometry(pts, 24); g.rotateX(Math.PI / 2);
  k.put(mat, g, new THREE.Matrix4().compose(c, new THREE.Quaternion().setFromUnitVectors(Z_, n.clone().normalize()), V(1, 1, 1)));
}

// ---------- Internationale Raumstation ----------
// Gitterträger 94 m (S6–P6) mit vier Solarmodulen: je zwei Flügel 34 m × 11,6 m, zusammen 73 m quer (NASA „ISS Facts and Figures“);
// iROSA-Zusatzflügel 19 m × 6 m (seit 2021) auf sechs der acht Flügel. Module: Destiny 8,5 m, Harmony 7,2 m, Columbus 7 m, Kibo 11,2 m,
// Unity 5,5 m, Zarya 12,6 m, Zvezda 13,1 m, Nauka 13 m.
function iss() {
  const k = new Kit(), s = satMats(), m = materials();
  const mod = (c, u, L, r, mat = s.mli) => { cyl(k, mat, c, u, L, r, r, 28); for (const e of [-1, 1]) cyl(k, s.silver, c.clone().addScaledVector(u, e * (L / 2 - 0.15)), u, 0.3, r * 1.02, r * 1.02, 28); };
  // US-Teil (vorn)
  mod(V(0, 0, 0), X_, 8.5, 2.15);                       // Destiny
  mod(V(7.9, 0, 0), X_, 7.2, 2.2);                      // Harmony
  cyl(k, s.silver, V(12.3, 0, 0), X_, 1.6, 0.95);       // PMA-2 / Andockadapter
  mod(V(7.9, 5.7, 0), Y_, 7, 2.25);                     // Columbus
  mod(V(7.9, -7.8, 0), Y_, 11.2, 2.2);                  // Kibo
  mod(V(7.9, -8.5, -4.3), Z_, 4.2, 2.2);                // Kibo-Logistikmodul (oben)
  k.box(s.silver, V(7.9, -16.2, 0), 5.0, 5.6, 1.2);     // Kibo-Außenplattform
  mod(V(-7.2, 0, 0), X_, 5.5, 2.3);                     // Unity
  mod(V(-7.2, -5.6, 0), Y_, 6.7, 2.25);                 // Tranquility
  k.put(s.glass, new THREE.SphereGeometry(1.45, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.Matrix4().compose(V(-7.2, -5.6, 2.3), new THREE.Quaternion().setFromUnitVectors(Y_, Z_), V(1, 1, 0.7)));   // Cupola
  mod(V(-7.2, 0, 5.6), Z_, 6.6, 2.25);                  // PMM Leonardo
  mod(V(-7.2, 4.9, 0), Y_, 5.5, 2.0);                   // Quest
  // Russischer Teil (hinten)
  cyl(k, s.silver, V(-11, 0, 0), X_, 2.0, 0.95);        // PMA-1
  mod(V(-18.3, 0, 0), X_, 12.6, 2.05);                  // Zarya
  mod(V(-18.3, 0, 4.9), Z_, 6, 1.18);                   // Rassvet
  k.put(s.mli, new THREE.SphereGeometry(1.3, 20, 12), new THREE.Matrix4().makeTranslation(-25.5, 0, 0));   // Zvezda-Knoten
  mod(V(-29, 0, 0), X_, 5.4, 1.45);                     // Zvezda, schmaler Teil
  mod(V(-34, 0, 0), X_, 4.6, 2.08);                     // Zvezda, breiter Teil
  cyl(k, s.silver, V(-36.9, 0, 0), X_, 1.2, 1.0);
  mod(V(-25.5, 0, 7.8), Z_, 13, 2.12);                  // Nauka
  k.put(s.mli, new THREE.SphereGeometry(1.65, 20, 12), new THREE.Matrix4().makeTranslation(-25.5, 0, 15.9));   // Prichal
  mod(V(-25.5, 0, -3.3), Z_, 4, 1.27);                  // Poisk
  // Progress am Heck: Rumpf mit zwei kleinen Flügeln
  cyl(k, s.mli, V(-41, 0, 0), X_, 6.6, 1.36, 1.36, 20); cyl(k, s.silver, V(-40, 0, 0), X_, 0.8, 1.38, 1.38, 20);
  for (const sg of [1, -1]) panel(k, V(-42.5, sg * 3.9, 0), Y_, X_, 5.0, 1.1, s.blue);
  // Zvezda-Solarflügel (29,7 m Spannweite)
  for (const sg of [1, -1]) panel(k, V(-33, sg * 8.6, 0), V(0, sg, 0), V(sg, 0, 0), 12.4, 3.0, s.blue);
  // Gitterträger über Destiny (Zenitseite): vier Längsholme, Querstreben als feine Linien, Kästen für Geräte
  const tz = -4.2, H = 2.25, YE = 48.5;
  for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) k.rod(s.truss, V(a * H, -YE, tz + b * H), V(a * H, YE, tz + b * H), 0.16, 0.16, 6);
  for (let y = -YE; y <= YE + 0.1; y += 4.5) {
    const c = [[H, H], [H, -H], [-H, -H], [-H, H]];
    for (let i = 0; i < 4; i++) { const p = c[i], q = c[(i + 1) % 4]; k.line(m.line, V(p[0], y, tz + p[1]), V(q[0], y, tz + q[1])); if (y + 4.5 <= YE + 0.1) k.line(m.line, V(p[0], y, tz + p[1]), V(q[0], y + 4.5, tz + q[1])); }
  }
  k.box(s.truss, V(0, 0, -2.6), 3.0, 5.0, 1.4);                                   // S0-Anbindung
  for (const y of [-21, -14, -9, 9, 14, 21]) k.box(s.mli, V(0, y, tz), 3.6, 3.2, 3.6);   // Geräteträger S1/P1, S3/P3
  for (const sg of [1, -1]) {
    cyl(k, s.silver, V(0, sg * 26.5, tz), Y_, 1.6, 2.6, 2.6, 24);            // Drehgelenk (SARJ)
    for (const y of [32, 38.5, 45]) k.box(s.truss, V(0, sg * y, tz), 3.8, 4.4, 3.8);
    // Radiatoren des Kühlsystems (S1/P1): drei Bahnen 23 m × 3,4 m nach hinten
    for (let j = 0; j < 3; j++) { const c = V(-13.5, sg * (10.2 + j * 3.7), tz + 0.5 + j * 0.35); k.box(s.rad, c, 23, 3.4, 0.12); k.rod(s.truss, V(-1.8, sg * (10.2 + j * 3.7), tz + 0.5), V(-2.2, sg * (10.2 + j * 3.7), tz + 0.5 + j * 0.35), 0.15, 0.15, 6); }
    // Radiatoren der Solarmodule: nach unten
    k.box(s.rad, V(0, sg * 38.5, tz + 9.5), 3.4, 0.12, 13);
  }
  // Solarflügel: vier Module je zwei Flügel; iROSA auf den inneren Bahnen (Drehachse Y = Träger, Zellen zur Sonne)
  const wingList = [];
  [[-45, true], [-32, true], [32, true], [45, false]].forEach(([y, ro], i) => {
    for (const sg of [1, -1]) {
      const out = V(0, 0, sg);
      const kit = blanketWing(out, X_, 33.5, 4.6, 1.4, s.amber, { start: 2.2, extra: ro && !(i === 0 && sg < 0) ? (kk, u, v) => {
        for (const e of [1, -1]) { const c = u.clone().multiplyScalar(2.2 + 9.5).addScaledVector(v, e * 3.0).addScaledVector(X_, 0.7); panel(kk, c, u, v, 18.3, 3.0, s.blue); kk.rod(s.truss, c.clone().addScaledVector(u, -9.2).addScaledVector(X_, -0.35), c.clone().addScaledVector(u, -9.2), 0.06, 0.06, 5); }
      } : null });
      wingList.push({ kit, at: V(0, y, tz), axis: Y_, n0: X_ });
    }
  });
  // Roboterarm Canadarm2 (17,6 m) angewinkelt am Träger
  k.rod(s.mli, V(0, 4, tz + 2.3), V(6, 8, tz + 8), 0.2, 0.2, 10); k.rod(s.mli, V(6, 8, tz + 8), V(13, 6, tz + 5), 0.2, 0.2, 10);
  return assemble(k, { wingList, r: 55, view: 160 });
}

// ---------- Tiangong ----------
// Tianhe 16,6 m (Ø 4,2 m), Wentian und Mengtian je 17,9 m (Ø 4,2 m), quer am Knoten: T-Form. Große Flügel der Labormodule je etwa 27 m;
// Tianzhou-Frachter (10,6 m, Ø 3,35 m) am Heck, Shenzhou (9 m) vorn (CMSA, de.wikipedia „Chinesische Raumstation“).
function css() {
  const k = new Kit(), s = satMats();
  k.put(s.mli, new THREE.SphereGeometry(1.4, 22, 14), new THREE.Matrix4().makeTranslation(4.6, 0, 0));   // Knoten
  cyl(k, s.mli, V(1.6, 0, 0), X_, 3.2, 1.4, 1.4, 28);
  cyl(k, s.mli, V(-0.4, 0, 0), X_, 0.8, 2.1, 1.4, 28);
  cyl(k, s.mli, V(-4.6, 0, 0), X_, 7.6, 2.1, 2.1, 28);
  cyl(k, s.silver, V(-10.2, 0, 0), X_, 3.6, 2.1, 2.1, 28);                                    // Versorgungsteil
  for (const sg of [1, -1]) {   // Labormodule: schmaler Hals am Knoten, dann breit
    cyl(k, s.mli, V(4.6, sg * 3.2, 0), Y_, 3.6, 1.4, 1.4, 24);
    cyl(k, s.mli, V(4.6, sg * 5.4, 0), Y_, 0.8, 1.4, 2.1, 24);
    cyl(k, s.mli, V(4.6, sg * 11.7, 0), Y_, 11.8, 2.1, 2.1, 28);
    cyl(k, s.silver, V(4.6, sg * 18.6, 0), Y_, 2, 1.6, 1.6, 20);
    for (let j = 0; j < 2; j++) k.box(s.rad, V(4.6 + (j ? 2.3 : -2.3), sg * 13, 0), 0.1, 6, 3.4);
  }
  cyl(k, s.mli, V(-17.4, 0, 0), X_, 10.6, 1.67, 1.67, 22); cyl(k, s.silver, V(-14.2, 0, 0), X_, 0.6, 1.7, 1.7, 22);   // Tianzhou
  for (const sg of [1, -1]) panel(k, V(-19, sg * 5.2, 0), Y_, X_, 7, 1.8, s.blue);
  // Shenzhou: Orbitalmodul, Rückkehrkapsel, Servicemodul mit Flügeln
  k.put(s.mli, new THREE.SphereGeometry(1.1, 18, 12), new THREE.Matrix4().compose(V(6.9, 0, 0), new THREE.Quaternion(), V(1.35, 1, 1)));
  cyl(k, s.black, V(9.2, 0, 0), X_, 2.1, 1.0, 1.25, 20); cyl(k, s.mli, V(11.5, 0, 0), X_, 2.9, 1.4, 1.4, 20);
  for (const sg of [1, -1]) panel(k, V(11.5, sg * 5.6, 0), Y_, X_, 8, 1.9, s.blue);
  // Flügel: Tianhe (zwei, eingekürzt) und je zwei große an den Enden der Labormodule; drehbar um Y
  const wingList = [];
  for (const sg of [1, -1]) wingList.push({ kit: blanketWing(V(0, sg, 0), X_, 8, 1.9, 0.5, s.blue, { start: 1.4 }), at: V(-7.2, sg * 2.1, 0), axis: Y_, n0: X_ });
  for (const sy of [1, -1]) for (const sz of [1, -1]) wingList.push({ kit: blanketWing(V(0, 0, sz), X_, 26, 2.0, 0.5, s.blue, { start: 1.2 }), at: V(4.6, sy * 19.2, 0), axis: Y_, n0: X_ });
  return assemble(k, { wingList, r: 28, view: 90 });
}

// ---------- Hubble ----------
// 13,2 m lang, Ø 4,2 m am Geräteteil, Tubus Ø 3,1 m, Aperturklappe geöffnet; zwei starre Solarflügel 7,1 m × 2,6 m (seit 2002),
// zwei Hochgewinnantennen an Auslegern (NASA „Hubble Fact Sheet“).
function hst() {
  const k = new Kit(), s = satMats(), m = materials();
  const P = (z0, z1, R, mat = s.silver, n = 12) => { const kk = new Kit(); prism(kk, mat, mat, mat, n, R, z0, z1); for (const [mt, list] of kk.parts) for (const g of list) k.put(mt, g, new THREE.Matrix4().makeBasis(Y_, Z_, X_)); };
  P(-6.6, -3.1, 2.12, s.silver, 16);                  // Achterschale (Instrumente)
  P(-3.1, -1.4, 2.16, s.silver, 10);                  // Geräteteil, zehn Fächer
  cyl(k, s.silver, V(2.0, 0, 0), X_, 6.8, 1.55, 1.55, 32);   // Vorderteil und Lichtschutz
  cyl(k, s.black, V(5.35, 0, 0), X_, 0.1, 1.5, 1.5, 32);
  for (const x of [-0.2, 1.8, 3.9]) cyl(k, s.rad, V(x, 0, 0), X_, 0.9, 1.57, 1.57, 32);   // neue Außenhaut-Felder (NOBL), hell
  // Aperturklappe geöffnet, um das obere Scharnier nach vorn geklappt
  k.put(s.silver, new THREE.CylinderGeometry(1.62, 1.62, 0.12, 32), new THREE.Matrix4().compose(V(6.55, 0, -1.9), new THREE.Quaternion().setFromAxisAngle(Y_, -0.5), V(1, 1, 1)));
  k.rod(s.truss, V(5.4, 0, -1.55), V(6.2, 0, -2.5), 0.06, 0.06, 6);
  // Hochgewinnantennen an Auslegern (oben und unten)
  for (const sg of [1, -1]) { k.rod(s.truss, V(0.4, 0, sg * 1.55), V(0.4, 0, sg * 4.6), 0.07, 0.07, 6); dishAt2(k, m.white, V(0.4, 0, sg * 4.7), V(0, 0, sg), 1.3); }
  const wingList = [];
  for (const sg of [1, -1]) wingList.push({ kit: wingKit(V(0, sg, 0), X_, 1, 7.1, 2.6, { yoke: 1.0 }), at: V(-0.8, sg * 1.6, 0), axis: Y_, n0: X_ });
  return assemble(k, { wingList, r: 7, view: 30 });
}

// ---------- Chandra ----------
// 13,8 m lang, Solarflügel 19,5 m Spannweite (NASA/CXC „Chandra Facts“); Sonnenschutzklappe vorn geöffnet, Instrumentenmodul am Heck.
function cxo() {
  const k = new Kit(), s = satMats(), m = materials();
  cyl(k, s.silver, V(-1.9, 0, 0), X_, 8.6, 0.62, 0.62, 24);      // optische Bank
  const kk = new Kit(); prism(kk, m.gold, m.gold, m.gold, 8, 1.55, 2.4, 5.0);   // Raumfahrzeugmodul um den Spiegel
  for (const [mt, list] of kk.parts) for (const g of list) k.put(mt, g, new THREE.Matrix4().makeBasis(Y_, Z_, X_));
  cyl(k, s.silver, V(6.0, 0, 0), X_, 2.0, 0.95, 0.95, 24);       // Sonnenschutz
  k.box(s.silver, V(7.05, 0, -1.55), 0.1, 1.8, 1.4, X_, Z_);      // geöffnete Klappe
  k.box(s.silver, V(-6.5, 0, 0), 1.1, 1.6, 1.6);                  // Instrumentenmodul (ACIS, HRC)
  cyl(k, s.black, V(-7.0, 0, 0), X_, 0.15, 0.5, 0.5, 16);
  const wingList = [];
  for (const sg of [1, -1]) wingList.push({ kit: wingKit(V(0, sg, 0), Z_, 3, 2.3, 1.55, { yoke: 0.9 }), at: V(3.6, sg * 1.5, 0), axis: Y_, n0: Z_ });
  return assemble(k, { wingList, r: 9.8, view: 36 });
}

// ---------- Fermi ----------
// Large Area Telescope 1,8 m × 1,8 m × 0,72 m oben auf dem Bus, darunter die 14 Detektoren des Burst Monitor (zwölf NaI-Scheiben,
// zwei BGO-Zylinder), zwei Solarflügel (NASA „Fermi Spacecraft“).
function fermi() {
  const k = new Kit(), s = satMats(), m = materials();
  k.box(m.gold, V(0, 0, 0.4), 2.2, 2.2, 1.6);                        // Bus
  k.box(s.rad, V(0, 0, -0.78), 1.85, 1.85, 0.72);                    // LAT (weiße Thermalhülle)
  for (let i = -2; i <= 2; i++) for (const a of [0, 1]) { const p = i * 0.37; k.line(m.line, a ? V(p, -0.93, -1.15) : V(-0.93, p, -1.15), a ? V(p, 0.93, -1.15) : V(0.93, p, -1.15)); }
  for (const [x, y] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) for (let j = 0; j < 3; j++) cyl(k, s.silver, V(x * 1.16, y * (0.6 + j * 0.22), 0.2), X_.clone().multiplyScalar(x), 0.15, 0.08, 0.08, 12);
  for (const sg of [1, -1]) cyl(k, s.silver, V(0, sg * 1.2, 0.9), Y_, 0.35, 0.09, 0.09, 12);
  k.rod(s.truss, V(0, 0, 1.2), V(-0.6, 0, 2.6), 0.05, 0.05, 6); dishAt2(k, m.white, V(-0.7, 0, 2.7), V(0, 0, 1), 1.0);
  const wingList = [];
  for (const sg of [1, -1]) wingList.push({ kit: wingKit(V(0, sg, 0), X_, 2, 1.6, 1.5, { yoke: 0.5 }), at: V(0, sg * 1.1, 0.5), axis: Y_, n0: X_ });
  return assemble(k, { wingList, r: 4.5, view: 16 });
}

// ---------- Erdbeobachtung und Wetter (vereinfachte Busse, Instrumente zur Erde) ----------
// Terra: Bus 6,8 m × 3,5 m × 3,5 m, ein großer Solarflügel, Instrumente MODIS, ASTER, MISR, CERES, MOPITT (NASA „Terra Spacecraft“).
function terra() {
  const k = new Kit(), s = satMats(), m = materials();
  k.box(m.gold, V(0, 0, 0), 6.8, 3.5, 3.5);
  k.box(s.silver, V(1.8, 0.6, 2.1), 1.6, 1.2, 0.8); k.box(s.silver, V(-0.4, -0.8, 2.15), 1.4, 1.2, 0.9);   // MODIS, MISR
  for (const [x, y] of [[2.6, -1.0], [0.9, 1.1], [-1.9, 0.6]]) cyl(k, s.rad, V(x, y, 2.2), Z_, 0.9, 0.35, 0.35, 16);   // ASTER-Teleskope
  for (const sg of [1, -1]) cyl(k, s.silver, V(-3.0, sg * 1.0, 2.0), Y_, 0.6, 0.4, 0.4, 16);   // CERES
  k.rod(s.truss, V(-2.8, 0, -1.75), V(-2.8, 0, -3.8), 0.06, 0.06, 6); dishAt2(k, m.white, V(-2.8, 0, -3.9), V(0, 0, -1), 1.2);
  const wingList = [{ kit: wingKit(V(0, -1, 0), X_, 4, 2.2, 4.6, { yoke: 1.4 }), at: V(-2.0, -1.75, 0), axis: Y_, n0: X_ }];
  return assemble(k, { wingList, r: 7, view: 26 });
}
// Landsat 9: Bus etwa 3 m × 2,4 m × 4,3 m, Instrumente OLI-2 und TIRS-2, ein Solarflügel (NASA „Landsat 9 Spacecraft“).
function landsat() {
  const k = new Kit(), s = satMats(), m = materials();
  const kk = new Kit(); prism(kk, m.gold, m.gold, m.gold, 6, 1.45, -2.0, 1.3);
  for (const [mt, list] of kk.parts) for (const g of list) k.put(mt, g);
  k.box(s.silver, V(0.3, 0, 2.0), 1.9, 1.5, 1.2); k.box(s.rad, V(-0.9, 0.2, 1.8), 0.9, 1.2, 0.8);   // OLI-2, TIRS-2
  cyl(k, s.black, V(0.3, 0, 2.62), Z_, 0.05, 0.4, 0.4, 16);
  const wingList = [{ kit: wingKit(V(0, 1, 0), X_, 3, 2.0, 1.9, { yoke: 1.2 }), at: V(0, 1.4, -1.2), axis: Y_, n0: X_ }];
  return assemble(k, { wingList, r: 5, view: 20 });
}
// NOAA 21 (JPSS-2): LEOStar-3-Bus, großer Solarflügel an langem Joch; VIIRS, ATMS, CrIS, OMPS (NOAA/NASA „JPSS-2“).
function jpss() {
  const k = new Kit(), s = satMats(), m = materials();
  k.box(m.black, V(0, 0, 0), 3.2, 1.9, 1.9);
  k.box(s.silver, V(0.9, 0, 1.25), 1.3, 1.1, 0.6); cyl(k, s.rad, V(-0.7, 0.4, 1.25), Y_, 0.7, 0.35, 0.35, 16); k.box(s.rad, V(-0.5, -0.5, 1.2), 0.8, 0.6, 0.5);
  const wingList = [{ kit: wingKit(V(0, -1, 0), X_, 5, 1.6, 2.1, { yoke: 2.2 }), at: V(-0.6, -0.95, 0), axis: Y_, n0: X_ }];
  return assemble(k, { wingList, r: 5.5, view: 22 });
}
// GOES 19 (GOES-R-Reihe): Bus 6,1 m × 5,6 m × 3,9 m (gestaut), ABI und GLM zur Erde, ein Solarflügel mit fünf Paneelen nach Süden,
// Magnetometer-Ausleger 8,5 m nach Norden (NOAA/NASA „GOES-R Spacecraft Overview“).
function goes() {
  const k = new Kit(), s = satMats(), m = materials();
  k.box(m.gold, V(0, 0, 0), 3.2, 3.0, 3.9);
  k.box(s.rad, V(0.5, 0, 2.4), 1.8, 1.6, 0.9); k.box(s.black, V(1.2, 0, 2.86), 0.7, 0.9, 0.05);   // ABI mit Öffnung
  k.box(s.silver, V(-0.9, 0.6, 2.2), 0.8, 0.8, 0.6); cyl(k, s.glass, V(-0.9, 0.6, 2.55), Z_, 0.1, 0.25, 0.25, 16);   // GLM
  k.box(s.rad, V(0, 1.55, -0.5), 2.6, 0.08, 2.6);                                               // Radiator
  k.rod(s.truss, V(-1.0, -1.5, -1.2), V(-1.0, -9.8, -1.2), 0.04, 0.04, 6); k.box(s.silver, V(-1.0, -9.8, -1.2), 0.3, 0.3, 0.3);   // Magnetometer
  const wingList = [{ kit: wingKit(V(0, 1, 0), X_, 5, 2.4, 3.3, { yoke: 2.2 }), at: V(0, 1.5, 0), axis: Y_, n0: X_ }];
  return assemble(k, { wingList, r: 11, view: 40 });
}
const SAT_BUILD = { iss, css, hst, cxo, fermi, terra, landsat, jpss, goes };
export function satModel(key) { const f = SAT_BUILD[key]; return f ? f() : null; }
