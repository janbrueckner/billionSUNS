// Sonnensystem in 3D: Sonne, Planeten mit Monden, Zwergplaneten und weitere Kleinkörper
// an ihren berechneten Orten (geometrisch, ohne Lichtlaufzeit). Einheit: AE, ICRF/J2000 äquatorial.
// Damit Kleinstmonde neben 30-AE-Bahnen genau bleiben, wird jedes Bild relativ zum
// fokussierten Objekt gerechnet (Ursprung wandert mit).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { BODIES, bodyAxes, mapTex, procTex, ringMesh, MOON_TEX, MOON_COLOR, moonPositions, moonOrbit, loadMoons, setOrbitUp, ease, bindTap, labelAt, v3 } from './planet3d.js';
import { procBody } from './bodies.js';
import { earthMaterial, atmosphere } from './earth.js';
import { helioEqj } from './minor.js';
import { bvColor } from './astro.js';
import { tl, moonName } from './i18n.js';
import { Belts, Heliosphere, probePos, probeState, probeLine, probeConic, PROBE_CENTER } from './belts.js';
import { probeModel, satModel } from './probes3d.js';
import { loadSats, satState, satOrbit, satName, satWiki } from './sats.js';
export { probePos, probeState };
// Artikel der deutschen Wikipedia zu den Sonden (die Kurznamen sind dort oft Begriffsklärungen)
const PROBE_WIKI = { '-61': 'Juno (Raumsonde)', '-82': 'Cassini-Huygens', '-77': 'Galileo (Raumsonde)', '-28': 'Jupiter Icy Moons Explorer',
  '-49': 'Lucy (Raumsonde)', '-255': 'Psyche (Raumsonde)', '-226': 'Rosetta (Sonde)', '-203': 'Dawn (Raumsonde)' };

const A = window.Astronomy, D2R = Math.PI / 180, AU = 149597870.7, EPS = 23.4392911 * D2R;
const ECL_N = new THREE.Vector3(0, -Math.sin(EPS), Math.cos(EPS));   // Pol der Ekliptik
const ZERO = new THREE.Vector3();
export const PLANETS = ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'];
export const PERIOD = { Mercury: 87.969, Venus: 224.701, Earth: 365.256, Mars: 686.980, Jupiter: 4332.59, Saturn: 10759.22, Uranus: 30688.5, Neptune: 60182, Pluto: 90560 }; // Tage
// grobe mittlere Radien (km), nur für die Darstellung der Kugel
const MINOR_R = { '4': 262.7, '1': 470, '136199': 1163, '136108': 780, '136472': 715, '90377': 500, '308933': 55, '50000': 545, '225088': 615, '90482': 455, '486958': 9, '1I': 0.1, '2I': 0.5, '3I': 1 };
const COL = { sun: '#ffe3a3', planet: '#ffb547', dwarf: '#e8975a', kbo: '#c98a62', visitor: '#ff5468', moon: '#46d6e6', asteroid: '#b9a58c' };   // wie js/categories.js
const SUN_R = 695700;

const lerp3 = (a, b, e) => [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e];
const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

function glowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, 'rgba(255,248,225,1)'); gr.addColorStop(0.12, 'rgba(255,214,140,.85)'); gr.addColorStop(0.35, 'rgba(255,170,70,.22)'); gr.addColorStop(1, 'rgba(255,150,50,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function fatLine(pts, color, width, opacity) {
  const flat = []; for (const p of pts) flat.push(p[0], p[1], p[2]);
  const mat = new LineMaterial({ color, linewidth: width, transparent: true, opacity, depthWrite: false });
  const l = new Line2(new LineGeometry().setPositions(flat), mat); l.computeLineDistances(); l.frustumCulled = false; return l;
}

export class SolarView {
  constructor(host, labelsEl, minorList, catalog) {
    this.host = host; this.labelsEl = labelsEl; this.minorList = minorList || [];
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true, powerPreference: 'high-performance' });   // Macs mit zwei Grafikchips: die starke nehmen
    r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setClearColor(0x02060b, 1);
    host.appendChild(r.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, 1, 1e-8, 1e4);
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.05));
    this.light = new THREE.PointLight(0xfff4e6, 2.8, 0, 0); this.scene.add(this.light);
    const c = this.controls = new OrbitControls(this.camera, r.domElement);
    Object.assign(c, { enableDamping: true, dampingFactor: 0.085, rotateSpeed: 0.7, zoomSpeed: 1.25, enablePan: false, minDistance: 0.01, maxDistance: 2500 });
    setOrbitUp(c, ECL_N);
    // Mausrad und Trackpad: Zoom weich nachführen statt in Sprüngen (gleicher Gesamtweg wie bei OrbitControls)
    this.zoomV = 0;
    host.addEventListener('wheel', e => {
      if (!c.enabled || !c.enableZoom) return;
      e.preventDefault(); e.stopPropagation();
      if (this.fly) return;
      let dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1);
      if (e.ctrlKey) dy *= 10;   // Zwei-Finger-Zoom auf dem Trackpad
      this.zoomV = Math.max(-3, Math.min(3, this.zoomV + dy * 0.01 * c.zoomSpeed * 0.0513));
    }, { capture: true, passive: false });
    bindTap(r.domElement, (x, y) => this.tap(x, y));
    if (window.ResizeObserver) { this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host); }
    window.addEventListener('resize', () => this.resize());
    this.opts = { orbits: true, moonOrbits: true, moons: true, minor: true, belts: true, helio: true, labels: true, sats: true };
    this.objs = []; this.byId = new Map(); this.moonOrb = new Map(); this.origin = [0, 0, 0]; this.lastEmpty = 0;
    this.catalog = catalog;
    this.running = false;
  }
  // prog(Anteil 0…1, Text): Fortschritt für die Ladeanzeige. Zwischen den Schritten bekommt der Browser ein Bild,
  // damit die Anzeige sich bewegt. Am Ende liegen alle Texturen und Shader schon auf der Grafikkarte, damit es beim
  // ersten Hinfliegen zu einem Körper nicht hakt.
  async init(date, prog = () => {}) {
    const step = async (f, txt) => { prog(f, txt); await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); };
    await step(0.3, tl('Monde und Raumsonden', 'Moons and spacecraft'));
    let pr = null;
    await Promise.all([loadMoons(), loadSats(() => this.onSatsFresh && this.onSatsFresh()).then(l => { this.satDefs = l; }).catch(() => { this.satDefs = []; }), fetch('data/probes.json').then(r => r.ok ? r.json() : null).then(x => { pr = x; }).catch(() => { pr = null; })]);
    this.probeData = pr;
    // Zielkörper der Sonden, die sonst nicht in der App vorkommen (Vesta für Dawn): nur im Sonnensystem
    const TN = { '4': ['Vesta', '(4) Vesta'] };
    this.minorList = [...this.minorList, ...((pr && pr.bodies) || []).filter(b => TN[b.id]).map(b => ({ ...b, de: TN[b.id][0], en: TN[b.id][0], wde: TN[b.id][1], cat: 'asteroid', target: true }))];
    await this.build(date, step);
    this.setTime(date);
    this.resize();
    // Startansicht: innere Planeten schräg von oben
    this.camera.position.copy(ECL_N.clone().multiplyScalar(Math.sin(0.6)).add(new THREE.Vector3(1, 0, 0).multiplyScalar(Math.cos(0.6))).normalize().multiplyScalar(3.4));
    this.focus('Sun', { instant: true });
    const mb = x => (x / 1048576).toLocaleString(tl('de-DE', 'en-GB'), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    await step(0.56, tl('Kleinkörper: 96.000 Bahnen', 'Small bodies: 96,000 orbits'));
    await this.loadBelts((f, got, exp) => prog(0.56 + 0.26 * f, tl(`Kleinkörper: 96.000 Bahnen · ${mb(got)} von ${mb(exp)} MB`, `Small bodies: 96,000 orbits · ${mb(got)} of ${mb(exp)} MB`)));
    await this.waitTextures((n, N) => prog(0.82 + 0.1 * n / Math.max(1, N), tl(`Oberflächen ${n} von ${N}`, `Surfaces ${n} of ${N}`)));
    await step(0.92, tl('Grafik vorbereiten', 'Preparing graphics'));
    await this.warmup();
    prog(1, tl('Fertig', 'Done'));
    this.ready = true;
  }
  textures() {
    const set = new Set();
    this.scene.traverse(o => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      for (const m of ms) { if (m.map) set.add(m.map); if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k].value; if (v && v.isTexture) set.add(v); } } });
    return [...set];
  }
  // auf alle Bilder warten (höchstens 20 s, danach geht es ohne die fehlenden weiter)
  async waitTextures(cb) {
    const T = this.textures(), t0 = performance.now(), ok = t => t.isCanvasTexture || t.isDataTexture || !!t.image;
    for (;;) { const n = T.filter(ok).length; cb(n, T.length); if (n >= T.length || performance.now() - t0 > 20000) return; await new Promise(r => setTimeout(r, 80)); }
  }
  // Shader übersetzen und Texturen hochladen, bevor das erste Bild gezeigt wird; Mondbahnen schon anlegen
  async warmup() {
    const r = this.renderer;
    for (const p of ['Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto']) if (this.moonsOf(p).length) this.moonOrbits(p);
    const hid = []; this.scene.traverse(o => { if (!o.visible) { hid.push(o); o.visible = true; } });
    try { if (r.compileAsync) await r.compileAsync(this.scene, this.camera); else r.compile(this.scene, this.camera); } catch (e) { console.warn(e); }
    for (const o of hid) o.visible = false;
    for (const t of this.textures()) if (t.image) { try { r.initTexture(t); } catch (e) { /* weiter */ } }
    if (this.pScene) {
      const ms = [...this.probes, ...(this.sats || [])].filter(o => o.model).map(o => o.model.group); ms.forEach(g => { g.visible = true; });
      try { r.compile(this.pScene, this.pCam); } catch (e) { console.warn(e); }
      this.pScene.traverse(o => { const m = o.material; if (m) for (const t of [m.map, m.bumpMap]) if (t) { try { r.initTexture(t); } catch (e) { /* weiter */ } } });
      ms.forEach(g => { g.visible = false; });
    }
  }
  resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h || (w === this.w && h === this.h)) return;
    this.w = w; this.h = h;
    this.renderer.setSize(w, h, false); this.renderer.domElement.style.width = '100%'; this.renderer.domElement.style.height = '100%';
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }
  add(o) {
    o.rA = o.r / AU; o.pos = [0, 0, 0];
    const el = document.createElement('div'); el.className = 'olabel slabel ' + o.kind; el.style.setProperty('--c', o.color);
    el.innerHTML = `<i></i><span>${o.name}</span>`; el.hidden = true; o._hid = true; this.labelsEl.appendChild(el); o.el = el;   // erst nach dem ersten Bild zeigen
    this.objs.push(o); this.byId.set(o.id, o); return o;
  }
  bodyNode(def, segs) {
    const g = new THREE.Group();
    const earth = def.tex === 'earth';
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, earth ? 96 : segs, Math.round((earth ? 96 : segs) * 0.65)), earth ? earthMaterial() : new THREE.MeshLambertMaterial({ map: def.tex ? mapTex(def.tex) : procTex(def.proc) }));
    mesh.matrixAutoUpdate = false; g.add(mesh); g.userData.mesh = mesh;
    if (earth) g.add(atmosphere(() => this.light.position));
    if (def.rings) { const rg = ringMesh(def.rings, def.r); g.add(rg); g.userData.rings = rg; }
    g.scale.setScalar(def.r / AU); this.scene.add(g); return g;
  }
  plainNode(color, segs = 32, scaleKm, key) {
    const g = new THREE.Group(), pb = key && procBody(key, 64);
    const mesh = pb ? new THREE.Mesh(pb.geo, new THREE.MeshLambertMaterial({ map: pb.map }))
      : new THREE.Mesh(new THREE.SphereGeometry(1, segs, Math.round(segs * 0.65)), new THREE.MeshLambertMaterial(typeof color === 'string' ? { color } : { map: color }));
    mesh.matrixAutoUpdate = false; g.add(mesh); g.userData.mesh = mesh; g.scale.setScalar(scaleKm / AU); this.scene.add(g); return g;
  }
  async build(date, step = async () => {}) {
    const t = this.t0 = A.MakeTime(date);
    await step(0.36, tl('Sonne und Planeten', 'Sun and planets'));
    // Sterne als Hintergrund (in Unendlich, wandern mit der Kamera)
    if (this.catalog) {
      const pos = [], col = [], cc = new THREE.Color();
      for (const s of this.catalog.stars) {
        if (s[2] > 6) break;
        const a = s[0] * D2R, d = s[1] * D2R; pos.push(Math.cos(d) * Math.cos(a) * 1000, Math.cos(d) * Math.sin(a) * 1000, Math.sin(d) * 1000);
        cc.setStyle(bvColor(s[3] ?? 0.6)); const b = Math.max(0.18, Math.min(1, (6.3 - s[2]) / 5.5)); col.push(cc.r * b, cc.g * b, cc.b * b);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      this.stars = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, depthWrite: false, transparent: true, opacity: 0.9 }));
      this.stars.renderOrder = -1; this.scene.add(this.stars);
    }
    // Sonne
    const sun = this.add({ id: 'Sun', name: tl('Sonne', 'Sun'), wde: 'Sonne', kind: 'sun', cat: 'sun', r: SUN_R, color: COL.sun, prio: 100 });
    sun.node = new THREE.Group();
    const sm = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.MeshBasicMaterial({ color: 0xffd98a })); sun.node.add(sm);
    sun.node.scale.setScalar(SUN_R / AU); this.scene.add(sun.node);
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    this.scene.add(this.glow);
    // Planeten und Pluto
    for (const id of [...PLANETS, 'Pluto']) {
      const def = BODIES[id];
      const o = this.add({ id, name: def.de, wde: def.wde, kind: id === 'Pluto' ? 'dwarf' : 'planet', cat: id === 'Pluto' ? 'dwarf' : 'planet', r: def.r, def, color: id === 'Pluto' ? COL.dwarf : COL.planet, prio: id === 'Pluto' ? 50 : 60 + def.r / 10000 });
      o.node = this.bodyNode(def, 64);
    }
    await step(0.42, tl('Monde', 'Moons'));
    // Erdmond
    const md = BODIES.Moon;
    const mo = this.add({ id: 'Moon', name: tl('Mond', 'Moon'), wde: 'Mond', kind: 'moon', parent: 'Earth', r: md.r, def: md, color: COL.moon, prio: 40 + md.r / 1000, period: 27.321661 });
    mo.node = this.bodyNode(md, 48);
    // Monde der Planeten
    for (const p of ['Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto']) {
      for (const m of moonPositions(p, t)) {
        const tex = MOON_TEX[m.name];
        const o = this.add({ id: 'moon:' + m.name, name: moonName(m.name), key: m.name, kind: 'moon', parent: p, r: m.r, color: COL.moon, prio: 30 + m.r / 1000, period: m.period });
        o.node = this.plainNode(tex ? mapTex(tex) : (MOON_COLOR[m.name] || '#a8a39a'), 48, m.r, tex ? null : m.name);
      }
    }
    await step(0.48, tl('Zwergplaneten und Kleinkörper', 'Dwarf planets and small bodies'));
    // Zwergplaneten, Kuipergürtel, interstellare Besucher
    for (const el of this.minorList) {
      const id = 'minor:' + el.id, r = MINOR_R[el.id] ?? 100;
      const o = this.add({ id, name: el.de, wde: el.wde, kind: 'minor', cat: el.cat, r: el.id === '1' ? BODIES['minor:1'].r : r, el0: el, color: COL[el.cat] || COL.kbo, prio: el.cat === 'dwarf' ? 45 : el.cat === 'kbo' ? 20 : el.target ? 18 : 15 });
      o.node = el.id === '1' ? this.bodyNode(BODIES['minor:1'], 48) : this.plainNode('#8f8a84', 32, r, id);
      if (el.id === '1') o.def = BODIES['minor:1'];
    }
    this.buildRegions();
    this.buildSats();
    this.order = [...this.objs].sort((a, b) => b.prio - a.prio);
    // Breite der Beschriftungen messen (kurz unsichtbar eingeblendet)
    const L = this.labelsEl.style; L.visibility = 'hidden'; for (const o of this.objs) o.el.hidden = false;
    for (const o of this.objs) o.lw = o.el.querySelector('span').offsetWidth + 24;
    for (const o of this.objs) o.el.hidden = true; L.visibility = '';
    await step(0.54, tl('Bahnen', 'Orbits'));
    this.buildOrbits(t);
  }
  // Gürtel, Heliosphäre, Raumsonden: als Ziele mit Namen; Gürtel und Heliosphäre um die Sonne zentriert
  buildRegions() {
    const small = Math.min(innerWidth, innerHeight) < 600, ecl = (l, r) => { const a = l * D2R; return [r * Math.cos(a), r * Math.sin(a) * Math.cos(EPS), r * Math.sin(a) * Math.sin(EPS)]; };
    const reg = (id, name, lab, view, range, wiki, prio) => { const o = this.add({ id, name, kind: 'region', r: 1, color: '#c3b39c', prio, center: [0, 0, 0], view, labRange: range, wiki }); o.pos = lab; o.node = new THREE.Group(); this.scene.add(o.node); return o; };
    reg('belt:main', tl('Asteroidengürtel', 'Asteroid belt'), ecl(300, 2.8), 3.6, [1.2, 40], 'Asteroidengürtel', 26);
    reg('belt:kuiper', tl('Kuipergürtel', 'Kuiper belt'), ecl(120, 44), 55, [18, 700], 'Kuipergürtel', 27);
    reg('belt:trojan', tl('Jupiter-Trojaner', 'Jupiter trojans'), [0, 0, 0], 7, [2.5, 60], 'Trojaner (Astronomie)', 25);
    const H = this.probeData && this.probeData.helio;
    if (H) {
      this.helio = new Heliosphere(this.scene, H, small);
      const N = H.nose;
      reg('helio:ts', 'Termination Shock', N.map(x => x * H.ts.R0), 130, [45, 3000], 'Heliosphäre', 24);
      reg('helio:hp', 'Heliopause', N.map(x => x * H.hp.R0 * 1.02), 220, [60, 3000], 'Heliosphäre', 25);
      this.byId.get('helio:hp').color = '#46d6e6'; this.byId.get('helio:hp').el.style.setProperty('--c', '#46d6e6');
      this.byId.get('helio:ts').color = '#ffb547'; this.byId.get('helio:ts').el.style.setProperty('--c', '#ffb547');
    }
    this.probeLines = new THREE.Group(); this.scene.add(this.probeLines); this.probes = [];
    // Modelle der Sonden in eigener Szene in Metern: sie werden nach dem Sonnensystem mit frischem Tiefenpuffer gezeichnet
    // (in AE wären Teile von wenigen Zentimetern für den Tiefenpuffer nicht unterscheidbar)
    this.pScene = new THREE.Scene(); this.pCam = new THREE.PerspectiveCamera(40, 1, 0.05, 1000);
    this.pScene.add(new THREE.AmbientLight(0xc8d8e6, 0.14)); this.pSun = new THREE.DirectionalLight(0xfff4e6, 2.8); this.pScene.add(this.pSun);
    for (const p of (this.probeData && this.probeData.probes) || []) {
      const md = probeModel(p.id);
      const o = this.add({ id: 'probe:' + p.id, name: p.n, kind: 'probe', r: md ? md.r / 1000 : 0.002, color: '#d4f3f6', prio: 35, probe: p, view: 45, labRange: [0, 1e9], wiki: PROBE_WIKI[p.id] || p.n });
      o.node = new THREE.Group(); this.scene.add(o.node);
      if (md) { o.model = md; md.group.visible = false; this.pScene.add(md.group); }
      const L = probeLine(p, (c, jd) => this.centerPos(c, jd)); o.lineT = L.t; o.linePts = L.pts; o.escape = p.fate === 'escape';
      o.line = fatLine(L.pts, 0xd4f3f6, 1, 0.28); o.lineKey = 'full'; this.probeLines.add(o.line); this.probes.push(o);
    }
  }
  // Satelliten um die Erde (js/sats.js): Lage nach SGP4 erdfest, über die Drehachsen der Erde ins ICRF gedreht.
  // Modelle in Metern in der Szene der Sonden; beschriftet erst, wenn die Erde groß genug im Bild ist
  buildSats() {
    this.sats = []; this.satLines = new THREE.Group(); this.satLines.visible = false; this.scene.add(this.satLines);
    for (const s of this.satDefs || []) {
      const md = satModel(s.model);
      const o = this.add({ id: 'sat:' + s.id, name: satName(s), kind: 'sat', parent: 'Earth', r: (md ? md.r : s.size / 2) / 1000, color: '#d4f3f6', prio: 34 + s.size / 1000, sat: s, wiki: satWiki(s) });
      o.node = new THREE.Group(); this.scene.add(o.node);
      if (md) { o.model = md; md.group.visible = false; this.pScene.add(md.group); }
      this.sats.push(o);
    }
  }
  ecefToIcrf(e) { const a = this.byId.get('Earth').axes; return [a.X[0] * e[0] + a.Y[0] * e[1] + a.Z[0] * e[2], a.X[1] * e[0] + a.Y[1] * e[1] + a.Z[1] * e[2], a.X[2] * e[0] + a.Y[2] * e[1] + a.Z[2] * e[2]]; }
  // Lage, Fluglage (wie im Planetenmodell) und Erdschatten zur Zeit date
  placeSats(date) {
    const E = this.byId.get('Earth'); if (!this.sats || !this.sats.length || !E.axes) return;
    const sun = new THREE.Vector3(-E.pos[0], -E.pos[1], -E.pos[2]).normalize(), ZE = v3(E.axes.Z), R = E.def.r;
    for (const o of this.sats) {
      const s = o.sat, st = satState(s, date); o.st = st; o.gone = !st;
      if (!st) { o.pos = E.pos.slice(); continue; }
      const p = this.ecefToIcrf(st.ecef), c = Math.cos(st.gst), sn = Math.sin(st.gst), v = st.vel;
      o.rel = p; o.pos = [E.pos[0] + p[0] / AU, E.pos[1] + p[1] / AU, E.pos[2] + p[2] / AU];
      const pw = v3(p), vw = v3(this.ecefToIcrf([v[0] * c + v[1] * sn, -v[0] * sn + v[1] * c, v[2]])).normalize();
      let bx, by, bz;
      if (s.att === 'inertial') {   // Teleskop quer zur Sonne, Sonne auf der Flügelseite
        bz = sun.clone().negate(); bx = new THREE.Vector3().crossVectors(sun, ZE); if (bx.lengthSq() < 1e-8) bx.set(1, 0, 0);
        bx.normalize().applyAxisAngle(sun, (s.id % 360) * D2R); by = new THREE.Vector3().crossVectors(bz, bx);
      } else { bz = pw.clone().normalize().negate(); by = new THREE.Vector3().crossVectors(bz, vw).normalize(); bx = new THREE.Vector3().crossVectors(by, bz); }
      o.basis = (o.basis || new THREE.Matrix4()).makeBasis(bx, by, bz);
      const sd = pw.dot(sun); o.lit = sd > 0 || pw.lengthSq() - sd * sd > R * R;   // Erdschatten als Zylinder
    }
    this.satDate = date;
  }
  // je Satellit ein Umlauf, gezeichnet um die Erde (relativ zu ihr, damit die Linie genau bleibt)
  buildSatLines(date) {
    for (const l of this.satLines.children) { l.geometry.dispose(); l.material.dispose(); }
    this.satLines.clear();
    for (const o of this.sats) {
      if (o.gone) continue;
      const pts = satOrbit(o.sat, date).map(e => this.ecefToIcrf(e).map(x => x / AU)); if (pts.length < 3) continue;
      if (o.sat.rec.ecco < 0.2) pts.push(pts[0]);
      const on = o.id === this.focusId, l = fatLine(pts, on ? 0xffb547 : 0xd4f3f6, on ? 2 : 1.1, on ? 0.9 : 0.38); l.userData.sat = o.id; this.satLines.add(l);
    }
    this.satLineT = +date;
  }
  // prog(Anteil 0…1, geladene Bytes, erwartete Bytes) während des Herunterladens
  async loadBelts(prog) {
    try {
      const meta = await fetch('data/belts.json').then(r => r.json()), exp = meta.n * 14, r = await fetch('data/belts.bin');
      if (!r.ok) throw new Error(r.status);
      let buf;
      if (prog && r.body && r.body.getReader) {
        const rd = r.body.getReader(), parts = []; let got = 0;
        for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; prog(Math.min(1, got / exp), got, exp); }
        const u = new Uint8Array(got); let o = 0; for (const x of parts) { u.set(x, o); o += x.length; } buf = u.buffer;
      } else buf = await r.arrayBuffer();
      this.belts = new Belts(this.scene, buf, meta, Math.min(innerWidth, innerHeight) < 600);
    } catch (e) { console.warn('Kleinkörpergürtel nicht geladen', e); }
  }
  // Bahnen der Planeten und Kleinkörper (absolut, AE)
  buildOrbits(t) {
    this.orbits = new THREE.Group(); this.scene.add(this.orbits);
    const jd = 2451545.0 + t.tt;
    for (const id of [...PLANETS, 'Pluto']) {
      const P = PERIOD[id], N = 720, pts = [];
      for (let k = 0; k <= N; k++) { const v = A.HelioVector(id, t.AddDays((k / N - 0.5) * P)); pts.push([v.x, v.y, v.z]); }
      const o = this.byId.get(id); o.orbit = fatLine(pts, 0x46d6e6, 1.2, id === 'Pluto' ? 0.28 : 0.38); o.orbitBase = { color: 0x46d6e6, width: 1.2, opacity: id === 'Pluto' ? 0.28 : 0.38 };
      this.orbits.add(o.orbit);
    }
    for (const el of this.minorList) {
      const o = this.byId.get('minor:' + el.id), pts = [], N = 600;
      const e = el.e, a = Math.abs(el.a ?? el.q / (1 - e)), n = 0.01720209895 / Math.pow(a, 1.5);
      if (e < 1) {
        for (let k = 0; k <= N; k++) { const E = (k / N) * 2 * Math.PI - Math.PI, M = E - e * Math.sin(E); pts.push(helioEqj(el, el.tp + M / n)); }
      } else {
        const Hm = Math.acosh(Math.min(1e6, (120 / a + 1) / e));
        for (let k = 0; k <= N; k++) { const H = -Hm + 2 * Hm * k / N, M = e * Math.sinh(H) - H; pts.push(helioEqj(el, el.tp + M / n)); }
      }
      // Bahnen einheitlich türkis wie im Planetenmodell; die Kategorie zeigt die Beschriftung
      o.orbit = fatLine(pts, 0x46d6e6, 1, 0.22); o.orbitBase = { color: 0x46d6e6, width: 1, opacity: 0.22 }; o.minorOrbit = true;
      this.orbits.add(o.orbit);
    }
    void jd;
  }
  // Mondbahnen eines Planeten (relativ zum Planeten, AE), bei Bedarf neu
  moonOrbits(pid) {
    const jd = 2451545.0 + this.time.tt, cur = this.moonOrb.get(pid);
    if (cur && Math.abs(cur.jd - jd) < 1.5) return cur.group;
    if (cur) { cur.group.children.forEach(l => { l.geometry.dispose(); l.material.dispose(); }); this.scene.remove(cur.group); }
    const g = new THREE.Group();
    const moons = this.objs.filter(o => o.kind === 'moon' && o.parent === pid);
    for (const m of moons) {
      let pts;
      if (m.id === 'Moon') { pts = []; for (let k = 0; k <= 240; k++) { const v = A.GeoMoon(this.time.AddDays((k / 240 - 0.5) * m.period)); pts.push([v.x, v.y, v.z]); } }
      else { pts = moonOrbit(pid, m.name, this.time).map(v => [v[0] / AU, v[1] / AU, v[2] / AU]); if (pts.length) pts.push(pts[0]); }
      if (pts.length < 3) continue;
      const l = fatLine(pts, this.focusId === m.id ? 0xffb547 : 0x46d6e6, this.focusId === m.id ? 2.2 : 1.1, this.focusId === m.id ? 1 : 0.45);
      l.userData.moon = m.id; g.add(l);
    }
    this.scene.add(g); this.moonOrb.set(pid, { jd, group: g, focus: this.focusId }); return g;
  }
  setTime(date) {
    this.date = date; const t = this.time = A.MakeTime(date), jd = 2451545.0 + t.tt;
    for (const id of [...PLANETS, 'Pluto']) {
      const o = this.byId.get(id), v = A.HelioVector(id, t); o.pos = [v.x, v.y, v.z];
      this.orient(o, t);
    }
    const earth = this.byId.get('Earth'), moon = this.byId.get('Moon'), gm = A.GeoMoon(t);
    moon.pos = [earth.pos[0] + gm.x, earth.pos[1] + gm.y, earth.pos[2] + gm.z]; this.orient(moon, t);
    for (const p of ['Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto']) {
      const P = this.byId.get(p), ax = bodyAxes(P.def, t), Z = v3(ax.Z);
      for (const m of moonPositions(p, t)) {
        const o = this.byId.get('moon:' + m.name); if (!o) continue;
        const v = m.v.map(x => x / AU); o.pos = [P.pos[0] + v[0], P.pos[1] + v[1], P.pos[2] + v[2]]; o.rel = v;
        // gebundene Rotation: eine Seite zeigt zum Planeten
        const toP = v3(v).negate().normalize(), Y = new THREE.Vector3().crossVectors(Z, toP).normalize(), Zc = new THREE.Vector3().crossVectors(toP, Y);
        o.node.userData.mesh.matrix.makeBasis(toP.clone().negate(), Zc, Y);
      }
    }
    for (const el of this.minorList) { const o = this.byId.get('minor:' + el.id); o.pos = helioEqj(el, jd); if (o.def) this.orient(o, t); }
    // Vesta: Drehachse und Nullmeridian nach IAU (Archinal et al. 2018), Rheasilvia am Südpol
    const vo = this.byId.get('minor:4');
    if (vo) {
      const ra = 309.031 * D2R, de = 42.235 * D2R, W = ((285.39 + 1617.3329428 * (jd - 2451545.0)) % 360) * D2R;
      const pz = new THREE.Vector3(Math.cos(de) * Math.cos(ra), Math.cos(de) * Math.sin(ra), Math.sin(de)), q = new THREE.Vector3(-pz.y, pz.x, 0).normalize();
      const X = q.clone().multiplyScalar(Math.cos(W)).add(new THREE.Vector3().crossVectors(pz, q).multiplyScalar(Math.sin(W)));
      vo.node.userData.mesh.matrix.makeBasis(X, pz, new THREE.Vector3().crossVectors(X, pz));
    }
    // Beschriftung der Trojaner am Lagrange-Punkt L4, 60° vor Jupiter (Drehung um den Pol der Ekliptik)
    const tj = this.byId.get('belt:trojan'), J = this.byId.get('Jupiter').pos;
    if (tj) { const v = new THREE.Vector3(...J).applyAxisAngle(ECL_N, 60 * D2R); tj.pos = [v.x, v.y, v.z]; }
    this.jd = jd;
    if (this.sats && this.sats.length) { this.placeSats(date); if (this.satLineT != null && Math.abs(+date - this.satLineT) > 864e5) this.satLineT = null; }
    for (const o of this.probes || []) {
      const p = o.probe, st = probeState(p, jd); o.st = st; o.gone = !st;
      if (!st) {
        o.pos = this.byId.get('Earth').pos.slice(); o.cbody = null;
        if (o.conic) { this.scene.remove(o.conic); o.conic.geometry.dispose(); o.conic.material.dispose(); o.conic = null; o.conicK = null; }
        this.probeTrail(o); continue;
      }
      const c = st.c === 10 ? [0, 0, 0] : this.centerPos(st.c, jd);
      o.pos = [c[0] + st.r[0] / AU, c[1] + st.r[1] / AU, c[2] + st.r[2] / AU]; o.cbody = st.c === 10 ? null : PROBE_CENTER[st.c];
      // Umlaufphase: momentane Bahn um den Körper zeigen (ändert sich nur an den Stützstellen)
      const inOrb = p.orb && p.orb.some(w => jd >= w[0] - 1 && (jd <= w[1] + 1 || (p.fate === 'orbit' && w[1] >= p.jd1 - 1)) && w[2] === st.c);
      if (inOrb && o.conicK !== st.k) {
        if (o.conic) { this.scene.remove(o.conic); o.conic.geometry.dispose(); o.conic.material.dispose(); }
        o.conic = fatLine(probeConic(st, 256, Math.hypot(...st.r) * 1.25), 0xd4f3f6, 1, 0.4); o.conicK = st.k; this.scene.add(o.conic);
      } else if (!inOrb && o.conic) { this.scene.remove(o.conic); o.conic.geometry.dispose(); o.conic.material.dispose(); o.conic = null; o.conicK = null; }
      this.probeTrail(o);
    }
  }
  // Linie einer Sonde: ganze Bahn für die gewählte Sonde und die Sonden, die das Sonnensystem verlassen; sonst nur die Spur
  // der letzten 150 Tage (sonst wäre das innere Sonnensystem voller Linien). Neu gebaut wird nur, wenn sich der Ausschnitt ändert.
  probeTrail(o) {
    const T = o.lineT; if (!T || this.jd == null) return;
    const full = o.escape || o.id === this.focusId, lb = x => { let lo = 0, hi = T.length; while (lo < hi) { const m = (lo + hi) >> 1; if (T[m] < x) lo = m + 1; else hi = m; } return lo; };
    let a = 0, b = T.length;
    if (!full) { a = Math.max(0, lb(this.jd - 150) - 1); b = lb(this.jd + 1e-9); }
    const key = full ? 'full' : a + ':' + b; if (o.lineKey === key) return; o.lineKey = key;
    const pts = o.linePts.slice(a, b); if (!full && o.st && b > 0 && b < T.length) pts.push(o.pos.slice());
    o.lineEmpty = pts.length < 2; if (o.lineEmpty) return;
    const flat = []; for (const q of pts) flat.push(q[0], q[1], q[2]);
    const g = new LineGeometry().setPositions(flat); o.line.geometry.dispose(); o.line.geometry = g; o.line.computeLineDistances();
    o.line.material.opacity = full ? 0.28 : 0.4;
  }
  // Ort eines Bezugskörpers der Sonden (AE um die Sonne) so, wie die App ihn zeigt; zur gezeigten Zeit aus den Objekten
  centerPos(c, jd) {
    const id = PROBE_CENTER[c], o = this.byId.get(id);
    if (o && o.pos && this.jd != null && Math.abs(jd - this.jd) < 1e-9) return o.pos;
    if (id.startsWith('minor:')) return helioEqj(o.el0, jd);
    const t = this.time || this.t0, v = A.HelioVector(id, t.AddDays(jd - (2451545.0 + t.tt))); return [v.x, v.y, v.z];
  }
  orient(o, t) {
    const d = o.def; if (!d) return;
    const ax = bodyAxes(d, t), mesh = o.node.userData.mesh;
    const basis = new THREE.Matrix4().makeBasis(v3(ax.X).negate(), v3(ax.Z), v3(ax.Y));
    mesh.matrix.copy(basis).multiply(new THREE.Matrix4().makeScale(1, (d.rp || d.r) / d.r, 1));
    if (o.node.userData.rings) o.node.userData.rings.matrix.makeBasis(v3(ax.X), v3(ax.Y), v3(ax.Z));
    o.axes = ax;
  }
  setOpts(opts) { Object.assign(this.opts, opts); this.labelsEl.classList.toggle('nonames', !this.opts.labels); }
  moonsOf(id) { return this.objs.filter(o => o.kind === 'moon' && o.parent === id); }
  // Abstand, aus dem eine Kugel mit Radius r (AE) ganz ins Bild passt
  fitDist(r) { return r / Math.tan(this.camera.fov * D2R / 2) / Math.min(1, this.camera.aspect); }
  focusDist(o) {
    if ((o.kind === 'probe' || o.kind === 'sat') && o.model) return o.model.view / (AU * 1000);   // nah am Modell; die ganze Bahn zeigt pathView()
    if (o.kind === 'region' || o.kind === 'probe') return this.fitDist(o.view);
    if (o.kind === 'sun') return this.fitDist(1.75);
    if (o.kind === 'planet' || o.id === 'Pluto') {
      const ms = this.moonsOf(o.id);
      if (o.id === 'Earth') return o.rA * 9;
      return ms.length ? o.rA * (o.def && o.def.rings ? 9 : 12) : o.rA * 6;
    }
    return Math.max(o.rA * 7, 2e-7);
  }
  focus(id, opt = {}) {
    const o = this.byId.get(id); if (!o) return;
    const prev = this.origin.slice(), cam = this.camera;
    const d0 = cam.position.length(), d1 = opt.dist ?? this.focusDist(o);
    this.focusId = id;
    this.controls.minDistance = o.kind === 'probe' || o.kind === 'sat' ? o.rA * 1.15 : Math.max(o.rA * 1.25, 1e-8);
    if (opt.instant) { this.fly = null; cam.position.setLength(d1); this.origin = (o.center || o.pos).slice(); }
    else {
      // weiter Weg: erst heraus-, dann hineinzoomen, damit Start und Ziel im Blick bleiben
      const L = dist3(prev, o.center || o.pos), hump = Math.max(0, Math.log(L * 1.4 / Math.max(d0, d1)));
      this.fly = { t0: performance.now(), dur: 1300 + 900 * Math.min(1, hump / 8), from: prev, d0, d1, hump };
      // Satelliten von der Sonnenseite und leicht von oben anfliegen (sonst sieht man sie oft nur im Gegenlicht)
      if (o.kind === 'sat' && o.rel) {
        const sun = new THREE.Vector3(-o.pos[0], -o.pos[1], -o.pos[2]).normalize();
        this.fly.dirFrom = cam.position.clone().normalize(); this.fly.dirTo = sun.multiplyScalar(0.75).addScaledVector(v3(o.rel).normalize(), 0.45).addScaledVector(ECL_N, 0.3).normalize();
      }
    }
    this.highlight();
    this.onFocus && this.onFocus(o);
  }
  // Sonde mit ganzer Bahn zeigen (Abstand wie bei den Gürteln)
  pathView(id) {
    // so weit weg, dass die ganze Flugbahn um die Sonde herum ins Bild passt
    const o = this.byId.get(id); if (!o) return;
    let R = 0; const c = o.pos || [0, 0, 0];
    if (o.linePts) for (const q of o.linePts) R = Math.max(R, Math.hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2]));
    this.focus(id, { dist: this.fitDist(R ? R * 0.62 : o.view) });
  }
  // Modelle der Sonden, die größer als ein Bruchteil eines Bildpunkts erscheinen: Hauptantenne zur Erde, Licht aus Richtung Sonne
  drawProbes(cam, dist) {
    if (!this.pScene) return;
    const r = this.renderer, E = this.byId.get('Earth').pos, M = AU * 1000, pc = this.pCam;
    for (const o of this.probes) {
      if (o.line) o.line.visible = !o.lineEmpty && !(o.id === this.focusId && dist < 0.005);   // eigene Bahn aus der Nähe ausblenden
      const md = o.model; if (!md || o.gone || !this.opts.helio || !o.scr || o.scr.pr < 0.25) continue;
      const rel = this._v1 || (this._v1 = new THREE.Vector3()); rel.copy(cam.position).sub(o.node.position).multiplyScalar(M);
      const d = rel.length(); if (d > 5e5) continue;
      pc.fov = cam.fov; pc.aspect = cam.aspect; pc.near = Math.max(0.01, d * 0.004); pc.far = d * 40 + 60; pc.updateProjectionMatrix();
      pc.position.copy(rel); pc.quaternion.copy(cam.quaternion); pc.updateMatrixWorld();
      // Ausrichtung: Hauptantenne (+Z) zur Erde; Parker mit dem Hitzeschild zur Sonne
      const toE = (this._v2 || (this._v2 = new THREE.Vector3()));
      if (md.sunward) toE.set(-o.pos[0], -o.pos[1], -o.pos[2]).normalize(); else toE.set(E[0] - o.pos[0], E[1] - o.pos[1], E[2] - o.pos[2]).normalize();
      const mt = this._m1 || (this._m1 = new THREE.Matrix4()); mt.lookAt(toE, ZERO, ECL_N); md.group.quaternion.setFromRotationMatrix(mt);
      // drehbare Solarflügel um ihre Achse zur Sonne stellen; abgetrennte Teile (Huygens, Philae, Probenkapsel) nur bis zur Trennung
      if (md.wings && md.wings.length && !md.fixedWings) {
        const sl = (this._v3 || (this._v3 = new THREE.Vector3())).set(-o.pos[0], -o.pos[1], -o.pos[2]).normalize().applyQuaternion(md.group.quaternion.clone().invert());
        for (const w of md.wings) {
          const sp = sl.clone().addScaledVector(w.axis, -w.axis.dot(sl)); if (sp.lengthSq() < 1e-6) continue;
          sp.normalize(); w.pivot.quaternion.setFromAxisAngle(w.axis, Math.atan2(w.axis.dot(new THREE.Vector3().crossVectors(w.n0, sp)), w.n0.dot(sp)));
        }
      }
      if (md.parts) for (const pt of md.parts) pt.node.visible = this.jd >= pt.from && this.jd < pt.to;
      md.group.updateMatrixWorld(true);
      this.pSun.position.set(-o.pos[0], -o.pos[1], -o.pos[2]).normalize().multiplyScalar(100); this.pSun.updateMatrixWorld();
      md.group.visible = true; r.autoClear = false; r.clearDepth(); r.render(this.pScene, pc); r.autoClear = true; md.group.visible = false;
    }
    // Satelliten: Fluglage aus placeSats, Solarflügel zur Sonne, im Erdschatten ohne Sonnenlicht
    if (this.opts.sats === false) return;
    for (const o of this.sats || []) {
      const md = o.model; if (!md || o.gone || o.occ || !o.scr || o.scr.pr < 0.25) continue;
      const rel = this._v1 || (this._v1 = new THREE.Vector3()); rel.copy(cam.position).sub(o.node.position).multiplyScalar(M);
      const d = rel.length(); if (d > 5e5) continue;
      pc.fov = cam.fov; pc.aspect = cam.aspect; pc.near = Math.max(0.01, d * 0.004); pc.far = d * 40 + 60; pc.updateProjectionMatrix();
      pc.position.copy(rel); pc.quaternion.copy(cam.quaternion); pc.updateMatrixWorld();
      md.group.quaternion.setFromRotationMatrix(o.basis);
      const sl = (this._v3 || (this._v3 = new THREE.Vector3())).set(-o.pos[0], -o.pos[1], -o.pos[2]).normalize().applyQuaternion(md.group.quaternion.clone().invert());
      for (const w of md.wings || []) {
        const sp = sl.clone().addScaledVector(w.axis, -w.axis.dot(sl)); if (sp.lengthSq() < 1e-6) continue;
        sp.normalize(); w.pivot.quaternion.setFromAxisAngle(w.axis, Math.atan2(w.axis.dot(new THREE.Vector3().crossVectors(w.n0, sp)), w.n0.dot(sp)));
      }
      md.group.updateMatrixWorld(true);
      this.pSun.position.set(-o.pos[0], -o.pos[1], -o.pos[2]).normalize().multiplyScalar(100); this.pSun.intensity = o.lit ? 2.8 : 0; this.pSun.updateMatrixWorld();
      md.group.visible = true; r.autoClear = false; r.clearDepth(); r.render(this.pScene, pc); r.autoClear = true; md.group.visible = false;
    }
    this.pSun.intensity = 2.8;
  }
  highlight() {
    for (const o of this.objs) {
      if (!o.orbit) continue; const on = o.id === this.focusId, b = o.orbitBase, m = o.orbit.material;
      m.color.set(on ? 0xffb547 : b.color); m.linewidth = on ? 2.2 : b.width; m.opacity = on ? 0.95 : b.opacity;
    }
    for (const [pid, rec] of this.moonOrb) {
      rec.group.children.forEach(l => { const on = l.userData.moon === this.focusId, m = l.material; m.color.set(on ? 0xffb547 : 0x46d6e6); m.linewidth = on ? 2.2 : 1.1; m.opacity = on ? 1 : 0.45; });
      void pid;
    }
    for (const o of this.objs) o.el.classList.toggle('focus', o.id === this.focusId);
    for (const o of this.probes || []) this.probeTrail(o);
    if (this.satLines) for (const l of this.satLines.children) { const on = l.userData.sat === this.focusId, m = l.material; m.color.set(on ? 0xffb547 : 0xd4f3f6); m.linewidth = on ? 2 : 1.1; m.opacity = on ? 0.9 : 0.38; }
  }
  tap(x, y) {
    const lab = labelAt(this.labelsEl, this.renderer.domElement, x, y);   // Tipp auf den Namen
    if (lab) { const o = this.objs.find(q => q.el === lab); if (o && o.scr && o.scr.vis) { this.focus(o.id); return; } }
    let best = null, bd = 1e9;
    for (const o of this.objs) {
      const s = o.scr; if (!s || !s.vis) continue;
      const d = Math.hypot(s.x - x, s.y - y), lim = Math.max(24, s.pr + 4);
      if (d < lim && d - (s.pr > 24 ? s.pr : 0) < bd) { bd = d - (s.pr > 24 ? s.pr : 0); best = o; }
    }
    if (best) { this.focus(best.id); return; }
    const t = performance.now();
    if (t - this.lastEmpty < 380) { this.lastEmpty = 0; this.onEmptyDouble && this.onEmptyDouble(); } else this.lastEmpty = t;
  }
  start() { if (this.running) return; this.running = true; const loop = () => { if (!this.running) return; try { this.frame(); } catch (e) { if (!this.loopErr) { this.loopErr = true; console.error(e); } } requestAnimationFrame(loop); }; loop(); }
  stop() { this.running = false; }
  frame() {
    if (!this.ready) return;   // erst nach init() zeichnen
    const cam = this.camera, c = this.controls, f = this.fly, fo = this.byId.get(this.focusId);
    // Dämpfung nach Zeit statt nach Bildern: gleiches Gefühl wie bei 60 Bildern/s, aber gleichmäßig bei 120 Hz oder schwankender Bildrate
    const now = performance.now(), dt = Math.min(0.1, Math.max(0.001, (now - (this.lastT || now - 16.7)) / 1000)); this.lastT = now;
    c.dampingFactor = 1 - Math.pow(1 - 0.085, dt * 60);
    if (this.zoomV && !f) {
      const st = Math.abs(this.zoomV) < 1e-4 ? this.zoomV : this.zoomV * (1 - Math.exp(-dt * 13)), d0 = cam.position.length();
      const d1 = Math.min(c.maxDistance, Math.max(c.minDistance, d0 * Math.exp(st)));
      cam.position.setLength(d1); this.zoomV = d1 === d0 * Math.exp(st) ? this.zoomV - st : 0;
    } else if (f) this.zoomV = 0;
    // Satelliten und Erddrehung laufen in Echtzeit mit, solange die Erde nah ist (alles andere ändert sich in Sekunden nicht sichtbar)
    if (this.sats && this.sats.length && this.clock && this.opts.sats !== false) {
      const E = this.byId.get('Earth');
      if ((E.scr && E.scr.depth < 0.05) || (fo && fo.kind === 'sat')) {
        const d = this.clock();
        if (Math.abs(d - this.satDate) > 100) { this.orient(E, A.MakeTime(d)); this.placeSats(d); }
        if (this.satLineT == null || (Math.abs(d - this.satLineT) > 300e3 && now - (this.satLineW || 0) > 250)) { this.buildSatLines(d); this.satLineW = now; }
      }
    }
    if (f) {
      const t = Math.min(1, (performance.now() - f.t0) / f.dur), e = ease(t);
      this.origin = lerp3(f.from, fo.center || fo.pos, e);
      const ld = Math.log(f.d0) + (Math.log(f.d1) - Math.log(f.d0)) * e + f.hump * Math.sin(Math.PI * e);
      if (f.dirTo) cam.position.copy(f.dirFrom).lerp(f.dirTo, e).normalize();
      cam.position.setLength(Math.exp(ld));
      if (t >= 1) this.fly = null;
    } else if (fo) this.origin = (fo.center || fo.pos).slice();
    c.update();
    const O = this.origin, dist = cam.position.length();
    const near = Math.max(1e-10, dist * 2e-3);
    if (Math.abs(cam.near - near) > near * 0.2) { cam.near = near; cam.far = Math.max(5000, dist * 1e4); cam.updateProjectionMatrix(); }
    for (const o of this.objs) o.node.position.set(o.pos[0] - O[0], o.pos[1] - O[1], o.pos[2] - O[2]);
    const sun = this.byId.get('Sun'); this.light.position.copy(sun.node.position);
    // Sonnenschein in jeder Entfernung sichtbar
    const sd = sun.node.position.distanceTo(cam.position); this.glow.position.copy(sun.node.position); this.glow.scale.setScalar(Math.max(SUN_R / AU * 9, sd * 0.05));
    if (this.stars) this.stars.position.copy(cam.position);
    this.orbits.position.set(-O[0], -O[1], -O[2]); this.orbits.visible = this.opts.orbits;
    this.probeLines.position.copy(this.orbits.position); this.probeLines.visible = this.opts.helio;
    const jd = 2451545.0 + this.time.tt;
    if (this.belts) this.belts.update(jd, O, this.renderer.getPixelRatio(), this.opts.belts ? [1, 1, 1, this.opts.minor ? 1 : 0] : [0, 0, 0, 0], dist + Math.hypot(...O));
    if (this.helio) this.helio.update(O, cam, this.opts.helio, Math.max(dist, Math.hypot(...O)));
    // Bahn des fokussierten Objekts aus der Nähe ausblenden (sie liefe sonst als Strich durch die Kugel)
    const close = fo && dist < fo.rA * 60;
    const satF = fo && fo.kind === 'sat';
    for (const o of this.objs) if (o.orbit) o.orbit.visible = (!o.minorOrbit || this.opts.minor) && !(close && o === fo) && !(satF && o.id === 'Earth');
    // Bildschirmlage, Ringgröße, Sichtbarkeit
    const w = this.w || 1, h = this.h || 1, kPx = h / 2 / Math.tan(cam.fov * D2R / 2), placed = [], camPos = cam.position;
    // Bildschirmlage je Objekt; die Objekte für scr werden wiederverwendet (weniger Speicherbereinigung beim Bewegen)
    const proj = this._proj || (this._proj = new THREE.Vector3());
    for (const o of this.objs) {
      const p = o.node.position, depth = p.distanceTo(camPos), s = o.scr || (o.scr = {});
      proj.copy(p).project(cam);
      s.x = (proj.x + 1) / 2 * w; s.y = (1 - proj.y) / 2 * h; s.pr = o.rA / depth * kPx; s.vis = proj.z < 1 && Math.abs(proj.x) < 1.02 && Math.abs(proj.y) < 1.02; s.depth = depth;
    }
    // Monde nur zeigen, wenn sie sichtbar vom Planeten getrennt sind
    const activeMoonSys = new Set();
    for (const o of this.objs) {
      if (o.kind !== 'moon') continue;
      const P = this.byId.get(o.parent), sep = Math.hypot(o.scr.x - P.scr.x, o.scr.y - P.scr.y);
      const show = this.opts.moons && (sep > 14 || o.id === this.focusId) && P.scr.depth < 5;
      o.node.visible = this.opts.moons; o.scr.vis = o.scr.vis && show;
      if (show && this.opts.moonOrbits) activeMoonSys.add(o.parent);
    }
    if (this.focusId && this.byId.get(this.focusId).kind === 'moon' && this.opts.moonOrbits && this.opts.moons) activeMoonSys.add(this.byId.get(this.focusId).parent);
    for (const o of this.objs) if (o.kind === 'minor') { o.scr.vis = o.scr.vis && this.opts.minor; o.node.visible = this.opts.minor; }
    // Satelliten: erst beschriften, wenn die Erde groß genug ist oder sie weit genug neben ihr stehen; hinter der Erde ausblenden
    if (this.sats && this.sats.length) {
      const E = this.byId.get('Earth'), ep = E.node.position, satOn = this.opts.sats !== false, nearE = E.scr.depth < 0.05;
      const d = this._v4 || (this._v4 = new THREE.Vector3()), q = this._v5 || (this._v5 = new THREE.Vector3());
      for (const o of this.sats) {
        d.copy(o.node.position).sub(camPos); q.copy(ep).sub(camPos);
        const tt = Math.max(0, Math.min(1, q.dot(d) / Math.max(1e-30, d.lengthSq())));
        o.occ = tt > 0 && tt < 1 && q.sub(d.multiplyScalar(tt)).length() < E.rA;
        const sep = Math.hypot(o.scr.x - E.scr.x, o.scr.y - E.scr.y);
        o.scr.vis = o.scr.vis && satOn && !o.gone && (o.id === this.focusId || (nearE && !o.occ && (E.scr.pr > 45 || sep > E.scr.pr * 1.5 + 14)));
      }
      this.satLines.position.copy(E.node.position);
      this.satLines.visible = satOn && this.opts.orbits && (nearE || (fo && fo.kind === 'sat'));
      if (this.satLines.visible) for (const l of this.satLines.children) l.visible = !(fo && l.userData.sat === fo.id && dist < fo.rA * 400);
    }
    // Gürtel und Heliosphäre nur im passenden Maßstab beschriften; Sonden nur nach dem Start
    const camR = dist + Math.hypot(...O) * 0.3;
    for (const o of this.objs) {
      if (o.kind === 'region') o.scr.vis = o.scr.vis && (o.id === this.focusId || (camR > o.labRange[0] && camR < o.labRange[1] && (o.id.startsWith('helio') ? this.opts.helio : this.opts.belts)));
      else if (o.kind === 'probe') {
        // Sonden nur beschriften, wenn sie sichtbar neben Sonne, Planeten und ihrem Bezugskörper stehen (sonst überdecken sie diese)
        let ok = !o.gone && this.opts.helio;
        if (ok && o.id !== this.focusId) {
          const near = this._near || (this._near = ['Sun', ...PLANETS].map(id => this.byId.get(id)));
          for (const B of near) if (Math.hypot(o.scr.x - B.scr.x, o.scr.y - B.scr.y) < 18 + B.scr.pr) { ok = false; break; }
          const C = o.cbody && this.byId.get(o.cbody); if (ok && C && Math.hypot(o.scr.x - C.scr.x, o.scr.y - C.scr.y) < 18 + C.scr.pr) ok = false;
        }
        o.scr.vis = o.scr.vis && ok;
      }
    }
    for (const [pid, rec] of this.moonOrb) rec.group.visible = activeMoonSys.has(pid);
    for (const pid of activeMoonSys) {
      const g = this.moonOrbits(pid), P = this.byId.get(pid);
      g.position.copy(P.node.position); g.visible = true;
      g.children.forEach(l => { l.visible = !(close && l.userData.moon === this.focusId); });
      if (this.moonOrb.get(pid).focus !== this.focusId) { this.moonOrb.get(pid).focus = this.focusId; this.highlight(); }
    }
    for (const o of this.probes || []) if (o.conic && o.cbody) { o.conic.position.copy(this.byId.get(o.cbody).node.position); o.conic.visible = this.opts.helio; }
    this.renderer.render(this.scene, cam);
    this.drawProbes(cam, dist);
    // Beschriftungen (gewähltes Objekt zuerst, dann nach Bedeutung); ins DOM wird nur geschrieben, was sich geändert hat
    for (const o of this.order) {
      const s = o.scr, el = o.el;
      if (!s.vis || (o.kind !== 'sun' && s.pr > Math.min(w, h) * 0.42)) { if (!o._hid) { o._hid = true; el.hidden = true; } continue; }
      if (o._hid !== false) { o._hid = false; el.hidden = false; }
      const ring = Math.min(260, Math.max(o.kind === 'moon' ? 10 : 12, 2 * s.pr + 12)), rd = ring.toFixed(1);
      if (o._d !== rd) { o._d = rd; el.style.setProperty('--d', rd + 'px'); }
      const r0 = s.x - ring / 2, r1 = s.y - 9, r2 = s.x + ring / 2 + o.lw - 14, r3 = s.y + 9;
      let crowd = !this.opts.labels;
      if (!crowd) for (const q of placed) if (r0 < q[2] && q[0] < r2 && r1 < q[3] && q[1] < r3) { crowd = true; break; }
      if (o._crowd !== crowd) { o._crowd = crowd; el.classList.toggle('crowd', crowd); }
      if (!crowd) placed.push([r0, r1, r2, r3]);
      const tr = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px)`;
      if (o._tr !== tr) { o._tr = tr; el.style.transform = tr; }
    }
    this.onFrame && this.onFrame(dist, fo);
  }
  // Kenngrößen für die Infoanzeige
  facts(o) {
    const e = this.byId.get('Earth').pos, sunD = Math.hypot(...o.pos), earthD = o.id === 'Earth' ? 0 : dist3(o.pos, e);
    const out = { sunD, earthD };
    if (o.kind === 'moon') { const P = this.byId.get(o.parent); out.parentD = dist3(o.pos, P.pos) * AU; out.parent = P.name; }
    return out;
  }
}
