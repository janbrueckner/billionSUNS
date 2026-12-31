// LiDAR-Umgebung: Import eines Scans (GLB/GLTF/OBJ/PLY), Vereinfachung zu einem
// Höhenfeld im Stil einer Fahrzeug-Umgebungsanzeige und Berechnung des Horizontprofils.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { PLYLoader } from 'three/addons/loaders/PLYLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { altAzToVec, raDecToVec } from './astro.js';
import { tl } from './i18n.js';

const CELL = 0.25, RANGE = 40, MAX_PTS = 400000;

// ---------- Speicher (IndexedDB) ----------
// Datenbank unter dem App-Namen; ein Scan aus der Datenbank unter dem früheren Projektnamen (bis v1.30.1) wird einmal übernommen
const DB_NAME = 'billionSUNS', OLD_DB = 'sternenhimmel';
function openDb(name, create) {
  return new Promise((res, rej) => {
    const r = indexedDB.open(name, 1);
    r.onupgradeneeded = () => { if (create) r.result.createObjectStore('files'); else r.transaction.abort(); };   // alte Datenbank nie neu anlegen
    r.onsuccess = () => res(r.result); r.onerror = () => (create ? rej(r.error) : res(null));
  });
}
const getScan = d => new Promise(res => { const q = d.transaction('files').objectStore('files').get('scan'); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); });
let dbP = null;
function db() {
  if (!dbP) {
    dbP = (async () => {
      const d = await openDb(DB_NAME, true);
      try {
        const o = await openDb(OLD_DB, false);
        if (o) {
          const v = o.objectStoreNames.contains('files') ? await getScan(o) : null; o.close();
          if (v && !(await getScan(d))) await new Promise(res => { const t = d.transaction('files', 'readwrite'); t.objectStore('files').put(v, 'scan'); t.oncomplete = res; t.onerror = res; });
          indexedDB.deleteDatabase(OLD_DB);
        }
      } catch (e) { /* ohne alte Daten weiter */ }
      return d;
    })();
    dbP.catch(() => { dbP = null; });
  }
  return dbP;
}
export async function saveScan(file) {
  const d = await db(); const buf = await file.arrayBuffer();
  await new Promise((res, rej) => { const t = d.transaction('files', 'readwrite'); t.objectStore('files').put({ name: file.name, buf }, 'scan'); t.oncomplete = res; t.onerror = () => rej(t.error); });
}
export async function loadScan() {
  try {
    const d = await db();
    return await getScan(d);
  } catch (e) { return null; }
}
export async function removeScan() {
  const d = await db();
  await new Promise(res => { const t = d.transaction('files', 'readwrite'); t.objectStore('files').delete('scan'); t.oncomplete = res; });
}

// ---------- Einlesen ----------
export async function parseScan(name, buf) {
  const ext = name.toLowerCase().split('.').pop();
  let obj;
  if (ext === 'glb' || ext === 'gltf') {
    const gltf = await new GLTFLoader().parseAsync(buf, '');
    obj = gltf.scene;
  } else if (ext === 'obj') {
    obj = new OBJLoader().parse(new TextDecoder().decode(buf));
  } else if (ext === 'ply') {
    obj = new THREE.Points(new PLYLoader().parse(buf));
  } else throw new Error(tl('Format nicht unterstützt. Bitte als GLB, OBJ oder PLY exportieren.', 'Format not supported. Please export as GLB, OBJ or PLY.'));
  obj.updateMatrixWorld(true);
  const pts = []; const v = new THREE.Vector3();
  let total = 0;
  obj.traverse(o => { if (o.geometry && o.geometry.attributes.position) total += o.geometry.attributes.position.count; });
  const stride = Math.max(1, Math.ceil(total / MAX_PTS));
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), ab = new THREE.Vector3(), ac = new THREE.Vector3();
  obj.traverse(o => {
    const pos = o.geometry && o.geometry.attributes.position; if (!pos) return;
    for (let i = 0; i < pos.count; i += stride) { v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); pts.push(v.x, v.y, v.z); }
    // Große Dreiecke zusätzlich flächig abtasten (grobe Meshes haben sonst zu wenige Punkte)
    if (o.isPoints || !o.isMesh) return;
    const idx = o.geometry.index, tri = idx ? idx.count / 3 : pos.count / 3;
    for (let t = 0; t < tri && pts.length < MAX_PTS * 3 * 2; t++) {
      const i0 = idx ? idx.getX(t * 3) : t * 3, i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
      a.fromBufferAttribute(pos, i0).applyMatrix4(o.matrixWorld); b.fromBufferAttribute(pos, i1).applyMatrix4(o.matrixWorld); c.fromBufferAttribute(pos, i2).applyMatrix4(o.matrixWorld);
      const area = ab.subVectors(b, a).cross(ac.subVectors(c, a)).length() / 2;
      const k = Math.min(400, Math.floor(area / 0.03));
      for (let j = 0; j < k; j++) {
        let r1 = Math.random(), r2 = Math.random(); if (r1 + r2 > 1) { r1 = 1 - r1; r2 = 1 - r2; }
        pts.push(a.x + (b.x - a.x) * r1 + (c.x - a.x) * r2, a.y + (b.y - a.y) * r1 + (c.y - a.y) * r2, a.z + (b.z - a.z) * r1 + (c.z - a.z) * r2);
      }
    }
  });
  if (!pts.length) throw new Error(tl('Im Scan wurden keine Punkte gefunden.', 'No points were found in the scan.'));
  return new Float32Array(pts);
}

// Scan-Koordinaten -> ENU (Meter, Ost/Nord/Oben), gedreht nach Nordrichtung
export function toENU(raw, { upAxis = 'y', unit = 1, north = 0 }) {
  const n = raw.length / 3, out = new Float32Array(raw.length);
  const t = north * Math.PI / 180, c = Math.cos(t), s = Math.sin(t);
  for (let i = 0; i < n; i++) {
    const x = raw[i * 3] * unit, y = raw[i * 3 + 1] * unit, z = raw[i * 3 + 2] * unit;
    let e, nn, u;
    if (upAxis === 'z') { e = x; nn = y; u = z; } else { e = x; nn = -z; u = y; }
    out[i * 3] = e * c + nn * s; out[i * 3 + 1] = -e * s + nn * c; out[i * 3 + 2] = u;
  }
  return out;
}

// Höhenfeld + Horizontprofil
export function analyse(enu, { origin = null, eye = 1.6 } = {}) {
  const n = enu.length / 3;
  // Boden = 5-%-Quantil der Höhe um den Beobachter
  let ox = 0, oy = 0;
  if (origin) { ox = origin[0]; oy = origin[1]; }
  else {
    // Startpunkt des Scans (0,0) liegt meist im Scan; sonst Schwerpunkt
    let minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9;
    for (let i = 0; i < n; i++) { const x = enu[i * 3], y = enu[i * 3 + 1]; if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y; }
    if (!(0 > minx && 0 < maxx && 0 > miny && 0 < maxy)) { ox = (minx + maxx) / 2; oy = (miny + maxy) / 2; }
  }
  const near = [];
  for (let i = 0; i < n; i += 3) { const dx = enu[i * 3] - ox, dy = enu[i * 3 + 1] - oy; if (dx * dx + dy * dy < 9) near.push(enu[i * 3 + 2]); }
  let ground;
  if (near.length > 20) { near.sort((a, b) => a - b); ground = near[Math.floor(near.length * 0.05)]; }
  else { const all = []; for (let i = 0; i < n; i += 7) all.push(enu[i * 3 + 2]); all.sort((a, b) => a - b); ground = all[Math.floor(all.length * 0.05)] || 0; }

  // Raster
  const N = Math.round(2 * RANGE / CELL) + 1;
  const hmax = new Float32Array(N * N).fill(-Infinity), cnt = new Uint16Array(N * N);
  const eyeZ = ground + eye;
  const prof = new Float32Array(360).fill(-90);
  for (let i = 0; i < n; i++) {
    const dx = enu[i * 3] - ox, dy = enu[i * 3 + 1] - oy, h = enu[i * 3 + 2] - ground;
    const gx = Math.round((dx + RANGE) / CELL), gy = Math.round((dy + RANGE) / CELL);
    if (gx >= 0 && gx < N && gy >= 0 && gy < N) { const k = gy * N + gx; if (h > hmax[k]) hmax[k] = h; if (cnt[k] < 65535) cnt[k]++; }
    const dist = Math.hypot(dx, dy);
    if (dist > 0.6) {
      const el = Math.atan2(enu[i * 3 + 2] - eyeZ, dist) * 180 / Math.PI;
      let az = Math.atan2(dx, dy) * 180 / Math.PI; if (az < 0) az += 360;
      const b = Math.floor(az) % 360; if (el > prof[b]) prof[b] = el;
    }
  }
  // Profil: Lücken füllen, auf ≥0 begrenzen, leicht glätten
  const p2 = new Float32Array(360);
  for (let i = 0; i < 360; i++) {
    let m = prof[i]; if (m < -80) m = Math.max(prof[(i + 359) % 360], prof[(i + 1) % 360]);
    p2[i] = Math.max(0, Math.min(89, m));
  }
  const horizon = new Float32Array(360);
  for (let i = 0; i < 360; i++) horizon[i] = (p2[(i + 359) % 360] + 2 * p2[i] + p2[(i + 1) % 360]) / 4;

  // Höhenfeld glätten (Tesla-artige weiche Formen), Ausreißer entfernen
  const H = new Float32Array(N * N);
  for (let k = 0; k < N * N; k++) H[k] = cnt[k] >= 2 && isFinite(hmax[k]) ? Math.max(0, Math.min(25, hmax[k])) : 0;
  // Morphologisches Schließen (3×3 Max, dann Min) füllt Lücken und glättet Dachkanten
  const morph = (src, fn) => { const out = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let m = src[y * N + x];
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const xx = x + i, yy = y + j; if (xx >= 0 && yy >= 0 && xx < N && yy < N) m = fn(m, src[yy * N + xx]); }
      out[y * N + x] = m; }
    return out; };
  H.set(morph(morph(H, Math.max), Math.min));
  const S = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let s = 0, w = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const xx = x + i, yy = y + j; if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue;
      const ww = (i === 0 && j === 0) ? 4 : (i === 0 || j === 0) ? 2 : 1; s += H[yy * N + xx] * ww; w += ww;
    }
    S[y * N + x] = Math.max(H[y * N + x] * 0.85, s / w);
  }
  let filled = 0; for (let k = 0; k < N * N; k++) if (cnt[k]) filled++;
  return { horizon, height: S, N, cell: CELL, range: RANGE, origin: [ox, oy], ground, eye, points: n, area: filled * CELL * CELL };
}

// ---------- 3D-Ansicht ----------
export class Scene3D {
  constructor(host) {
    this.host = host;
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    host.appendChild(this.renderer.domElement);
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0d16);
    this.scene.fog = new THREE.Fog(0x0a0d16, 18, 70);
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.05, 2000);
    this.camera.position.set(0, 9, 14);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true; this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.target.set(0, 1, 0);
    this.scene.add(new THREE.HemisphereLight(0xcfd8ff, 0x1a1f2e, 1.4));
    const dl = new THREE.DirectionalLight(0xffffff, 1.6); dl.position.set(-20, 40, 15); this.scene.add(dl);
    this.world = new THREE.Group(); this.scene.add(this.world);
    this.skyGroup = new THREE.Group(); this.scene.add(this.skyGroup);
    this.addGroundDecor();
    this.first = false; this.running = false;
    this.raycaster = new THREE.Raycaster();
    window.addEventListener('resize', () => this.resize());
  }
  // ENU -> three (x=Ost, y=oben, z=Süd)
  static P(e, n, u) { return new THREE.Vector3(e, u, -n); }
  addGroundDecor() {
    const g = new THREE.Group();
    const plane = new THREE.Mesh(new THREE.CircleGeometry(RANGE, 96), new THREE.MeshStandardMaterial({ color: 0x141a28, roughness: 1 }));
    plane.rotation.x = -Math.PI / 2; plane.position.y = -0.02; g.add(plane);
    const grid = new THREE.PolarGridHelper(RANGE, 16, 8, 96, 0x2a3550, 0x1c2438); grid.position.y = 0; g.add(grid);
    // Kompassrose
    const mk = (txt, color) => {
      const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
      x.fillStyle = color; x.font = '700 84px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 64, 68);
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthWrite: false, fog: false })); s.scale.set(2.4, 2.4, 1); return s;
    };
    [['N', 0, '#ff7b6b'], ['O', 90, '#ffcf6b'], ['S', 180, '#ffcf6b'], ['W', 270, '#ffcf6b']].forEach(([t, az, col]) => {
      const s = mk(t, col); const r = 16; s.position.copy(Scene3D.P(Math.sin(az * Math.PI / 180) * r, Math.cos(az * Math.PI / 180) * r, 0.6)); g.add(s);
    });
    // Beobachter (leuchtender Punkt wie das eigene Fahrzeug)
    this.me = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 1.1, 6, 16), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x5b8cff, emissiveIntensity: 0.6 }));
    body.position.y = 0.8; this.me.add(body);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.75, 48), new THREE.MeshBasicMaterial({ color: 0x5b8cff, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; this.me.add(ring);
    g.add(this.me);
    this.decor = g; this.scene.add(g);
  }
  setEnvironment(an) {
    this.world.clear(); this.an = an;
    if (!an) return;
    const { N, cell, height } = an;
    const size = (N - 1) * cell;
    const geo = new THREE.PlaneGeometry(size, size, N - 1, N - 1);
    geo.rotateX(-Math.PI / 2); // Ebene in xz, y oben
    const pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
    // PlaneGeometry: Reihen von -z nach +z? Nach rotateX: Vertex (x, 0, z); z = -N.. Wir lesen ENU: e = x, n = -z
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const gx = Math.round((x + an.range) / cell), gy = Math.round((-z + an.range) / cell);
      const h = (gx >= 0 && gy >= 0 && gx < N && gy < N) ? height[gy * N + gx] : 0;
      pos.setY(i, h < 0.12 ? 0 : h);
      const t = Math.min(1, h / 4);
      col[i * 3] = 0.55 + 0.4 * t; col[i * 3 + 1] = 0.6 + 0.37 * t; col[i * 3 + 2] = 0.72 + 0.26 * t;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, metalness: 0.05, transparent: true, opacity: 0.96 });
    const mesh = new THREE.Mesh(geo, mat);
    // Flache Bodenflächen ausblenden: nur Hindernisse zeigen
    mat.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vH;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvH = position.y;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH;').replace('#include <dithering_fragment>', '#include <dithering_fragment>\nif (vH < 0.08) discard;');
    };
    // Konturlinien für den typischen „Render"-Look
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 35), new THREE.LineBasicMaterial({ color: 0xa8c4ff, transparent: true, opacity: 0.35 }));
    this.world.add(mesh, edges);
  }
  setSky(frame, catalog, bodies) {
    this.skyGroup.clear();
    const R = 900;
    const st = catalog.stars, pos = [], colors = [], sizes = [];
    for (const s of st) {
      if (s[2] > 5.2) break;
      const e = frame.eqjToEnu(raDecToVec(s[0], s[1])); if (e[2] < -0.05) continue;
      const p = Scene3D.P(e[0] * R, e[1] * R, e[2] * R); pos.push(p.x, p.y, p.z);
      const b = Math.max(0.25, Math.min(1, (5.5 - s[2]) / 5)); colors.push(b, b, b * 1.05); sizes.push(s[2]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, fog: false, depthWrite: false }));
    this.skyGroup.add(pts);
    // Sternbildlinien
    const lp = [];
    for (const c of catalog.cons) for (const seg of c.lines) for (let i = 1; i < seg.length; i++) {
      const a = frame.eqjToEnu(raDecToVec(...seg[i - 1])), b = frame.eqjToEnu(raDecToVec(...seg[i]));
      if (a[2] < 0 && b[2] < 0) continue;
      const pa = Scene3D.P(a[0] * R, a[1] * R, a[2] * R), pb = Scene3D.P(b[0] * R, b[1] * R, b[2] * R);
      lp.push(pa.x, pa.y, pa.z, pb.x, pb.y, pb.z);
    }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
    this.skyGroup.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x5f7fd0, transparent: true, opacity: 0.35, fog: false })));
    // Planeten, Mond, Sonne als beschriftete Punkte
    for (const b of bodies) {
      if (b.alt < -2) continue;
      const e = altAzToVec(b.alt, b.az), p = Scene3D.P(e[0] * R * 0.95, e[1] * R * 0.95, e[2] * R * 0.95);
      const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d');
      x.fillStyle = b.color; x.beginPath(); x.arc(20, 32, b.id === 'Sun' || b.id === 'Moon' ? 16 : 9, 0, 7); x.fill();
      x.font = '600 30px system-ui,sans-serif'; x.fillStyle = '#ffd98a'; x.fillText(b.de, 44, 42);
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), fog: false, depthWrite: false, sizeAttenuation: false }));
      s.center.set(20 / 256, 0.5); s.scale.set(0.16, 0.04, 1); s.position.copy(p); this.skyGroup.add(s);
    }
    const sun = bodies.find(b => b.id === 'Sun');
    const t = Math.max(0, Math.min(1, (sun.alt + 12) / 18));
    const bg = new THREE.Color(0x0a0d16).lerp(new THREE.Color(0x3f6fa8), t);
    this.scene.background = bg; this.scene.fog.color = bg;
  }
  setFirstPerson(on, eye = 1.6) {
    this.first = on;
    if (on) {
      this.controls.target.set(0, eye, -0.01); this.camera.position.set(0, eye, 0.0001 + 0.01);
      this.controls.minDistance = this.controls.maxDistance = 0.01; this.controls.maxPolarAngle = Math.PI * 0.95;
      this.controls.rotateSpeed = -0.35; this.camera.fov = 70; this.me.visible = false;
    } else {
      this.controls.minDistance = 2; this.controls.maxDistance = 80; this.controls.maxPolarAngle = Math.PI * 0.495;
      this.controls.rotateSpeed = 1; this.camera.fov = 55; this.me.visible = true;
      this.controls.target.set(0, 1, 0); this.camera.position.set(0, 9, 14);
    }
    this.camera.updateProjectionMatrix();
  }
  // Blickrichtung aus Lagesensoren (ENU-Basis)
  setLook(basis) {
    if (!this.first || !basis) return;
    const f = Scene3D.P(...basis.f), u = Scene3D.P(...basis.u);
    const eye = this.camera.position;
    this.camera.up.copy(u); this.camera.lookAt(eye.clone().add(f));
  }
  groundPick(clientX, clientY) {
    const r = this.renderer.domElement.getBoundingClientRect();
    const v = new THREE.Vector2((clientX - r.left) / r.width * 2 - 1, -(clientY - r.top) / r.height * 2 + 1);
    this.raycaster.setFromCamera(v, this.camera);
    const p = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p)) return null;
    return [p.x, -p.z]; // ENU relativ zum aktuellen Ursprung
  }
  resize() {
    const w = this.host.clientWidth || innerWidth, h = this.host.clientHeight || innerHeight;
    this.renderer.setSize(w, h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }
  start() {
    if (this.running) return; this.running = true; this.resize();
    const loop = () => { if (!this.running) return; if (!this.extLook) this.controls.update(); this.renderer.render(this.scene, this.camera); requestAnimationFrame(loop); };
    loop();
  }
  stop() { this.running = false; }
}
