// Prozedurale 3D-Modelle naher Galaxien für Kosmos-3D: eigene Sternwolken statt Fremdbilder.
// Form aus Messdaten (RC3: Hubble-Stufe, Balken, D25, Achsenverhältnis, PA; Neigung kinematisch oder nach Hubble 1926),
// Aufbau nach typischen Strukturparametern: exponentielle Scheibe (h ≈ R25/3,3, Freeman 1970; de Jong 1996),
// logarithmische Spiralarme mit Steigungswinkel nach Hubble-Stufe (Kennicutt 1981; Ma 2002), Bulge-Anteil nach
// Stufe (Simien & de Vaucouleurs 1986), Balkenlänge ≈ 0,3–0,4 R25 (Erwin 2005). Merkmale einzelner Galaxien in FEAT.
// Lokales System: x entlang der großen Achse (Knotenlinie), y in der Scheibe, z = Scheibennormale; Einheit kpc.

const D2R = Math.PI / 180;
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

// Teilchenarten für die Texturberechnung: 0 alt/glatt, 1 jung, 2 HII, 3 Bulge, 4 Wind
export const GCOL = { old: [1.0, 0.87, 0.7], bulge: [1.0, 0.8, 0.55], young: [0.62, 0.77, 1.0], hii: [1.0, 0.56, 0.68], mid: [0.95, 0.92, 0.88], red: [1.0, 0.42, 0.42] };

// Grundform aus dem RC3-Typ (z. B. ".SXS4..", ".E.1...", ".IBS9..") und der Stufe T
export function typeParams(type, T) {
  const t = type || '', bar = /^.SB/.test(t) ? 1 : /^.SX/.test(t) ? 0.5 : /^.IB/.test(t) ? 0.7 : 0;
  if (T == null) T = /^.E/.test(t) ? -5 : 5;
  if (T >= 90) T = 0;   // RC3-Code 90: I0 (amorph)
  if (T <= -4) return { kind: 'ell', B: 1 };
  if (T < 0) return { kind: 's0', B: 0.55 - 0.05 * (T + 3), bar, h: 0.3 };
  if (T >= 9) return { kind: 'irr', B: 0, bar: Math.max(bar, 0.6), h: 0.33, clumps: 22 };
  if (T >= 8) return { kind: 'irr', B: 0.02, bar, h: 0.3, clumps: 16, arms: 1, pitch: 28 };
  // Spiralen Sa (T = 1) … Sdm (T = 8)
  const B = [0.42, 0.42, 0.33, 0.24, 0.15, 0.09, 0.05, 0.03, 0.02][Math.max(0, Math.round(T))];
  const pitch = 7 + 2.6 * T;                     // Sa ≈ 10°, Sb ≈ 15°, Sc ≈ 20°, Sd ≈ 25°
  return { kind: 'spiral', B, bar, h: 0.27, arms: 2, pitch, armFrac: 0.24 + 0.03 * Math.min(T, 6), armW: 0.09, armEnd: 0.9, floc: T >= 6 ? 0.55 : T >= 5 ? 0.3 : 0.12, hii: 0.03 + 0.01 * T, dust: T <= 5 ? 0.6 : 0.35 };
}

// Erzeugt Sterne (pos, col, size, typ) und Staub (dpos, dsize, dalpha) im lokalen System. R = R25 in kpc.
// opt.noBulge: Bulge bzw. Körper der Elliptischen weglassen (wird in der App analytisch gerechnet), opt.noDiffuse: keine Weichlicht-Punkte.
export function buildGalaxy(key, P, R, N, opt = {}) {
  const rnd = rng(hash(key)), pos = [], col = [], size = [], typ = [], dpos = [], dsize = [], dal = [];
  const TY = new Map([[GCOL.old, 0], [GCOL.mid, 0], [GCOL.young, 1], [GCOL.hii, 2], [GCOL.bulge, 3], [GCOL.red, 4]]);
  const gauss = () => { let u = 0; while (u === 0) u = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rnd()); };
  const lap = s => (rnd() < 0.5 ? -1 : 1) * -Math.log(1 - rnd()) * s;
  const s0 = R * (P.dot ?? 0.006);
  const push = (x, y, z, c, b, s = 1) => { pos.push(x, y, z); col.push(c[0] * b, c[1] * b, c[2] * b); size.push(s0 * s); typ.push(TY.get(c) ?? 0); };
  const dust = (x, y, z, a, s = 1) => { dpos.push(x, y, z); dsize.push(R * 0.022 * s * (0.6 + 0.8 * rnd())); dal.push(a * 0.6); };
  const zh = R * (P.zh ?? 0.025);                 // Skalenhöhe der Scheibe
  const h = R * (P.h ?? 0.3);
  const expR = (hh, max) => { let r; do r = -hh * Math.log(rnd() * rnd()); while (r > max); return r; };   // Flächendichte ∝ e^(−r/h)
  const gain = (P.gain ?? 1) * 0.7;
  if (P.kind === 'ell') {
    // Hernquist-Profil (≈ de Vaucouleurs), abgeplattet mit q
    const a = R * (P.re ?? 0.12), q = P.qi ?? 0.7;
    if (!opt.noBulge) for (let i = 0; i < N; i++) {
      const u = Math.sqrt(rnd()), r = a * u / (1 - u) + a * 0.15 * rnd(); if (r > R * 1.1) { i--; continue; }
      const ct = rnd() * 2 - 1, st = Math.sqrt(1 - ct * ct), ph = rnd() * 2 * Math.PI;
      push(r * st * Math.cos(ph), r * st * Math.sin(ph) * (P.qy ?? 1), r * ct * q, rnd() < 0.7 ? GCOL.bulge : GCOL.old, (0.2 + 0.15 * rnd()) * gain, 1.6);
    }
  } else {
    const nB = opt.noBulge ? 0 : Math.round(N * (P.B ?? 0)), nBar = Math.round(N * (P.barFrac ?? 0.12) * (P.bar ?? 0)), nRest = N - nB - nBar;
    const rb = R * (P.rb ?? 0.09), bq = P.bq ?? 0.65;
    for (let i = 0; i < nB; i++) {
      const u = Math.sqrt(rnd()), r = rb * u / (1 - u); if (r > R * 0.6) { i--; continue; }
      const ct = rnd() * 2 - 1, st = Math.sqrt(1 - ct * ct), ph = rnd() * 2 * Math.PI;
      push(r * st * Math.cos(ph), r * st * Math.sin(ph), r * ct * bq, GCOL.bulge, (0.3 + 0.2 * rnd()) * gain, 1.4);
    }
    // Balken: Achse im Winkel barAng zur Knotenlinie, Mitte ggf. versetzt (LMC)
    const bl = R * (P.barLen ?? 0.32), ba = (P.barAng ?? 30) * D2R, cb = Math.cos(ba), sb = Math.sin(ba), [bx0, by0] = P.barOff ? P.barOff.map(v => v * R) : [0, 0];
    for (let i = 0; i < nBar; i++) {
      const u = (rnd() * 2 - 1) * bl * Math.sqrt(rnd()), v = gauss() * bl * (P.barW ?? 0.22);
      push(bx0 + u * cb - v * sb, by0 + u * sb + v * cb, gauss() * zh * 1.5, P.kind === 'irr' ? GCOL.mid : GCOL.bulge, (0.24 + 0.14 * rnd()) * gain, 1.1);
    }
    const arms = P.arms ?? 0, pitch = (P.pitch ?? 15) * D2R, k = 1 / Math.tan(pitch), wind = P.wind ?? 1;
    const r0 = R * (P.r0 ?? Math.max(0.12, (P.bar ?? 0) > 0.3 ? (P.barLen ?? 0.32) : 0.15)), rEnd = R * (P.armEnd ?? 1.05);
    const armFrac = arms ? (P.armFrac ?? 0.45) : 0, floc = P.floc ?? 0.15, aw = P.armW ?? 0.06, ph0 = (P.armPhase ?? 0) * D2R;
    const armOK = P.armSet ? j => P.armSet[j] : () => 1;
    // Klumpen (Sternentstehungsgebiete) für Irreguläre und flockige Spiralen
    const clumps = []; for (let c = 0; c < (P.clumps ?? 0); c++) { const r = expR(h, R * 0.9), t = rnd() * 2 * Math.PI; clumps.push([r * Math.cos(t), r * Math.sin(t), R * (0.04 + 0.08 * rnd())]); }
    const knots = P.knots || [];
    for (let i = 0; i < nRest; i++) {
      const roll = rnd();
      let x, y, c, b, s = 1, z = lap(zh);
      if (roll < armFrac) {
        // Stern im Arm: log. Spirale r = r0·e^(θ·tanψ), Breite wächst nach außen, Fragmentierung über floc
        let j = Math.floor(rnd() * arms); if (rnd() > armOK(j)) j = (j + 1) % arms;
        const r = r0 + expR(h * (P.armH ?? 1.2), rEnd - r0);
        let th = wind * (Math.log(r / r0) * k) + ph0 + 2 * Math.PI * j / arms;
        const seg = Math.floor(th * 3 + j * 7) * 0.618;   // flockige Arme: abschnittsweise verschoben
        th += floc * 0.35 * Math.sin(seg * 12.9898) + gauss() * aw * (1 + 1.5 * floc) * (0.6 + r / R);
        const rr = r * (1 + gauss() * aw * 0.8);
        x = rr * Math.cos(th); y = rr * Math.sin(th); z = lap(zh * 0.6);
        const hi = rnd() < (P.hii ?? 0.08);
        c = hi ? GCOL.hii : rnd() < 0.75 ? GCOL.young : GCOL.mid; b = hi ? 0.55 : 0.26 + 0.24 * rnd(); s = hi ? 1.7 : 1;
        // Staubband an der Innenseite des Arms
        if ((P.dust ?? 0) > 0 && rnd() < 0.35 * P.dust && r < R * 0.85) { const td = th - wind * 0.07; dust(rr * 0.97 * Math.cos(td), rr * 0.97 * Math.sin(td), lap(zh * 0.4), 0.12 * P.dust); }
      } else if (clumps.length && roll < armFrac + (P.clumpFrac ?? 0.4)) {
        const q = clumps[Math.floor(rnd() * clumps.length)];
        x = q[0] + gauss() * q[2]; y = q[1] + gauss() * q[2];
        const hi = rnd() < 0.12; c = hi ? GCOL.hii : GCOL.young; b = hi ? 0.5 : 0.25 + 0.2 * rnd(); s = hi ? 1.6 : 1;
      } else {
        // glatte Scheibe, alte Sterne
        const r = expR(h, R * 1.15), t = rnd() * 2 * Math.PI;
        x = r * Math.cos(t); y = r * Math.sin(t); c = r < R * 0.3 ? GCOL.old : GCOL.mid; b = 0.2 + 0.14 * rnd(); z = lap(zh * (1 + r / R));
      }
      if (P.oval) { x *= P.oval[0]; y *= P.oval[1]; }
      push(x, y, z, c, b * gain, s);
    }
    // Ringe (z. B. der 10-kpc-Ring von M31)
    for (const g of P.rings || []) {
      const n = Math.round(N * g.f);
      for (let i = 0; i < n; i++) {
        const t = rnd() * 2 * Math.PI, r = R * (g.r + gauss() * g.w), ox = (g.off || [0, 0])[0] * R, oy = (g.off || [0, 0])[1] * R;
        const hi = rnd() < 0.12; push(ox + r * Math.cos(t), oy + r * Math.sin(t) * (g.e ?? 1), lap(zh * 0.5), hi ? GCOL.hii : GCOL.young, (hi ? 0.5 : 0.28) * gain, hi ? 1.6 : 1);
        if (g.dust && rnd() < 0.5) { const rd = r + R * gauss() * g.w * 0.6; dust(ox + rd * Math.cos(t), oy + rd * Math.sin(t) * (g.e ?? 1), lap(zh * 0.3), 0.07 * g.dust, 1.6); }
      }
    }
    // Benannte Sternentstehungsgebiete an ihrer echten Lage (vorher aus RA/Dec in die Scheibe projiziert)
    for (const kn of knots) {
      for (let i = 0; i < kn.n; i++) { const hi = rnd() < 0.4, r = Math.abs(gauss()) * kn.s * (0.4 + rnd()), t = rnd() * 2 * Math.PI; push(kn.x + r * Math.cos(t), kn.y + r * Math.sin(t), gauss() * kn.s * 0.4, hi ? GCOL.hii : GCOL.young, (hi ? 0.32 : 0.22) * gain, hi ? 1.3 : 1); }
    }
    // durchgehendes Staubband in der Mittelebene (Kantenansichten: Sombrero, Nadelgalaxie, Centaurus A)
    if (P.lane) for (let i = 0; i < N * P.lane.f; i++) {
      const r = R * (P.lane.r0 + rnd() * (P.lane.r1 - P.lane.r0)), t = rnd() * 2 * Math.PI;
      dust(r * Math.cos(t), r * Math.sin(t), gauss() * zh * (P.lane.z ?? 0.5), P.lane.a ?? 0.2, P.lane.s ?? 1);
    }
  }
  // Bipolarer Wind (M82: Hα-Filamente senkrecht zur Scheibe)
  if (P.wind2) for (let i = 0; i < N * P.wind2; i++) {
    const zz = (rnd() < 0.5 ? -1 : 1) * R * (0.05 + 0.6 * Math.pow(rnd(), 0.7)), w = Math.abs(zz) * 0.45 + R * 0.04;
    push(gauss() * w * 0.5, gauss() * w * 0.25, zz, GCOL.red, 0.22 * gain, 1.3);
  }
  // elliptische Galaxie mit Staubscheibe (Centaurus A): Scheibe quer zur großen Achse, um li gegen die Sichtlinie geneigt
  if (P.kind === 'ell' && P.lane) for (let i = 0; i < N * P.lane.f; i++) {
    const r = R * (P.lane.r0 + rnd() * (P.lane.r1 - P.lane.r0)), t = rnd() * 2 * Math.PI, li = P.lane.tilt * D2R;
    const a1 = r * Math.cos(t), a2 = r * Math.sin(t), th = gauss() * R * 0.006, warp = 0.25 * a1 * a1 / R;
    const x = a2 * Math.cos(li) + th + warp * 0.3, y = a2 * Math.sin(li), z = a1;
    dust(x, y, z, P.lane.a ?? 0.25, P.lane.s ?? 1);
    if (rnd() < 0.12) push(x * 1.02, y, z, GCOL.hii, 0.22 * gain, 1.2);
  }
  // Weiches Licht: große, schwache Punkte entlang derselben Verteilung ergeben die glatte Flächenhelligkeit
  const nS = pos.length / 3, nD = opt.noDiffuse ? 0 : Math.round(nS * (P.diffuse ?? 0.8));
  for (let i = 0; i < nD; i++) {
    const j = Math.floor(rnd() * nS), k = P.diffB ?? 0.024;
    typ.push(typ[j]); pos.push(pos[j * 3], pos[j * 3 + 1], pos[j * 3 + 2]); col.push(col[j * 3] * k / 0.3, col[j * 3 + 1] * k / 0.3, col[j * 3 + 2] * k / 0.3); size.push(R * (P.diffS ?? 0.09) * (0.5 + rnd()));
  }
  return { pos, col, size, typ, dpos, dsize, dal };
}

export const v3 = { add: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]] };

// Ausrichtung im Raum (gemeinsam für App und Texturwerkzeug). m: Eintrag aus galmod.json, c: Weltlage, sun: Lage der Sonne,
// galVec(ra, dec) → galaktischer Einheitsvektor, eqOf(g) → [ra, dec]. Liefert die Achsen der Scheibe (ax, yd, nz),
// Sichtlinie gv, Neigung und die in die Scheibe projizierten benannten Gebiete.
export function orient(m, P, c, sun, galVec, eqOf) {
  let gv = [c[0] - sun[0], c[1] - sun[1], c[2] - sun[2]]; const d = Math.hypot(...gv); gv = v3.mul(gv, 1 / d);
  const [ra, dec] = eqOf(gv), e = galVec(ra + 90, 0), n = galVec(ra, dec + 90);
  const pa = (m.pa ?? 0) * D2R, ax = v3.add(v3.mul(n, Math.cos(pa)), e, Math.sin(pa));
  let w = v3.add(v3.mul(n, -Math.sin(pa)), e, Math.cos(pa));
  if (m.near != null) { const u = v3.add(v3.mul(n, Math.cos(m.near * D2R)), e, Math.sin(m.near * D2R)); if (v3.dot(u, w) < 0) w = v3.mul(w, -1); }
  // Neigung: kinematisch, sonst aus dem Achsenverhältnis (Hubble 1926, q0 = 0,2); Elliptische liegen in der Himmelsebene
  const q = m.q || 1, inc = P.kind === 'ell' ? 90 * D2R : m.i != null ? m.i * D2R : P.inc != null ? P.inc * D2R : Math.acos(Math.sqrt(Math.max(0, (q * q - 0.04) / 0.96)));
  const yd = v3.add(v3.mul(w, Math.cos(inc)), gv, -Math.sin(inc)), nz = v3.cross(ax, yd);
  const knots = (P.knots || []).map(k => {
    let s = v3.add(v3.mul(e, (((k.ra - ra + 540) % 360) - 180) * Math.cos(dec * D2R) * D2R * d), n, (k.dec - dec) * D2R * d);
    s = v3.add(s, gv, -v3.dot(s, nz) / v3.dot(gv, nz)); return { ...k, x: v3.dot(s, ax), y: v3.dot(s, yd) };
  });
  // Staubscheibe einer Elliptischen (Centaurus A): quer zur großen Achse, um tilt gegen die Sichtlinie geneigt
  let disc = { u: ax, v: yd, n: nz };
  if (P.kind === 'ell' && P.lane && P.lane.tilt != null) { const li = P.lane.tilt * D2R, u = nz, v = v3.add(v3.mul(ax, Math.cos(li)), yd, Math.sin(li)); disc = { u, v, n: v3.cross(u, v) }; }
  return { gv, d, ra, dec, n, ax, yd, nz, inc, knots, disc };
}


// Merkmale einzelner Galaxien (Abweichungen von der Grundform aus dem RC3-Typ). Quellen in Klammern.
// inc: Neigung in Grad, wo die Formel aus dem Achsenverhältnis wegen großen Bulges zu flach ausfällt
// (Sombrero ≈ 84°, M82 ≈ 80°, beide fast in Kantenlage).
// wind: Drehsinn der Arme so gewählt, dass die Arme am Himmel wie beobachtet als S- bzw. Z-Form erscheinen.
export const FEAT = {
  // LMC: versetzter Balken (≈ 0,5 kpc vom Scheibenzentrum, van der Marel 2001), ein dominanter Arm, 30 Doradus
  lmc: { gain: 0.5, kind: 'irr', B: 0, bar: 1, barFrac: 0.17, expo: 1.0, barLen: 0.36, barW: 0.18, barAng: 0, barOff: [0.05, -0.02], h: 0.32, arms: 1, pitch: 30, armFrac: 0.2, armW: 0.1, r0: 0.3, armEnd: 0.85, clumps: 26, clumpFrac: 0.3, zh: 0.04,
    knots: [{ ra: 84.6766, dec: -69.1009, s: 0.12, n: 900 }, { ra: 74.2, dec: -66.4, s: 0.15, n: 260 }, { ra: 80.5, dec: -67.95, s: 0.12, n: 200 }] },   // 30 Doradus, N11, N44
  smc: { gain: 0.6, kind: 'irr', B: 0, bar: 1, barFrac: 0.25, expo: 1.0, barLen: 0.45, barW: 0.22, barAng: 0, h: 0.3, clumps: 14, clumpFrac: 0.35, oval: [1, 0.6], zh: 0.08,
    knots: [{ ra: 14.77, dec: -72.18, s: 0.1, n: 300 }, { ra: 21.0, dec: -73.2, s: 0.25, n: 260 }] },   // NGC 346; Flügel nach Osten
  // M31: großer Bulge, eng gewundene Arme, 10-kpc-Ring mit Staub (Habing et al. 1984; Gordon et al. 2006)
  m_031: { gain: 0.75, B: 0.34, rb: 0.07, arms: 2, pitch: 7, armFrac: 0.22, floc: 0.35, armW: 0.05, h: 0.26, dust: 0.5, hii: 0.03, rings: [{ r: 0.42, w: 0.03, f: 0.14, dust: 0.5 }, { r: 0.62, w: 0.04, f: 0.06, dust: 0.3 }] },
  // M33: flockige Spirale mit zwei Hauptarmen, NGC 604
  m_033: { B: 0.04, rb: 0.035, arms: 4, armSet: [1, 1, 0.35, 0.35], pitch: 26, armFrac: 0.38, floc: 0.75, armW: 0.08, armEnd: 0.8, armH: 0.8, hii: 0.12, clumps: 10, clumpFrac: 0.12, knots: [{ ra: 23.637, dec: 30.783, s: 0.12, n: 250 }] },
  ngc_5194: { B: 0.1, arms: 2, pitch: 20, armFrac: 0.5, floc: 0.08, armW: 0.06, armEnd: 0.95, hii: 0.1, dust: 0.9 },
  ngc_5195: { kind: 'ell', re: 0.2, qi: 0.8, Lb: 0.6, lane: null },   // M51: Grand-Design-Spirale
  m_081: { B: 0.32, rb: 0.08, arms: 2, pitch: 14, armFrac: 0.3, floc: 0.15, armW: 0.07, r0: 0.22, dust: 0.6, h: 0.24 },
  m_082: { inc: 80, kind: 'spiral', B: 0.12, rb: 0.05, bq: 0.5, arms: 0, h: 0.2, zh: 0.035, clumps: 14, clumpFrac: 0.3, wind2: 0.04, gain: 1.3, lane: { f: 0.1, r0: 0.02, r1: 0.5, z: 2, a: 0.14 } },
  ngc_4594: { inc: 84, kB: 0.6, B: 0.72, rb: 0.2, bq: 0.72, gain: 1.4, arms: 0, h: 0.28, zh: 0.012, rings: [{ r: 0.62, w: 0.05, f: 0.1, dust: 1.4 }], lane: { f: 0.14, r0: 0.4, r1: 0.85, z: 0.4, a: 0.3 } },
  ngc_4565: { B: 0.2, rb: 0.06, bq: 0.6, arms: 2, pitch: 12, armFrac: 0.3, zh: 0.012, lane: { f: 0.18, r0: 0.1, r1: 0.95, z: 0.5, a: 0.26 } },
  ngc_5128: { kind: 'ell', re: 0.11, qi: 0.85, Lb: 0.55, tau: 2.5, gain: 1.6, lane: { f: 0.12, r0: 0.01, r1: 0.26, tilt: 78, a: 0.3, s: 1.2 } },
  ngc_0253: { B: 0.08, arms: 2, pitch: 18, armFrac: 0.3, floc: 0.5, dust: 1.2, gain: 1.3, zh: 0.04, lane: { f: 0.08, r0: 0.1, r1: 0.8, z: 0.6, a: 0.16 } },
  ngc_4826: { B: 0.35, arms: 2, pitch: 9, armFrac: 0.12, floc: 0.3, h: 0.22, gain: 1.3, rings: [{ r: 0.12, w: 0.03, f: 0.1, dust: 2.5 }] },   // „Schwarzes Auge“: Staubring um das Zentrum
  m_083: { B: 0.12, rb: 0.05, bar: 1, barFrac: 0.2, barLen: 0.28, arms: 2, pitch: 16, armFrac: 0.35, floc: 0.2, hii: 0.1, dust: 0.8, gain: 1.2 },
  ngc_6946: { B: 0.05, arms: 4, pitch: 22, armFrac: 0.55, floc: 0.45, hii: 0.14 },
  ngc_5055: { B: 0.18, arms: 2, pitch: 12, armFrac: 0.25, floc: 0.9, armW: 0.12, h: 0.22, gain: 1.2 },   // Sonnenblume: flockig
  ngc_2403: { B: 0.03, arms: 2, pitch: 22, armFrac: 0.45, floc: 0.6, hii: 0.12, clumps: 10, clumpFrac: 0.1 },
  ngc_0628: { B: 0.07, arms: 2, pitch: 15, armFrac: 0.6, floc: 0.15, hii: 0.13 },
  ngc_4258: { B: 0.18, bar: 0.5, arms: 2, pitch: 14, armFrac: 0.28, floc: 0.3, h: 0.24 },
  ngc_3627: { B: 0.12, bar: 0.8, arms: 2, pitch: 16, armFrac: 0.45, floc: 0.25, dust: 0.9 },
  ngc_0055: { kind: 'irr', B: 0, bar: 1, barLen: 0.35, barOff: [0.12, 0], clumps: 18, clumpFrac: 0.3, zh: 0.04 },
  ngc_3379: { kind: 'ell', re: 0.1, qi: 0.9 },
  m_032: { kind: 'ell', re: 0.15, qi: 0.85 },
  ngc_0205: { kind: 'ell', re: 0.25, qi: 0.55 },
  ngc_0147: { kind: 'ell', re: 0.3, qi: 0.6 },
  ngc_0185: { kind: 'ell', re: 0.28, qi: 0.8 },
};
