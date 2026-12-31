// Standort und Lagesensoren (AR-Modus).
import { D2R } from './astro.js';
import { tl } from './i18n.js';

export function getPosition() {
  return new Promise((res, rej) => {
    if (!navigator.geolocation) return rej(new Error(tl('Dieses Gerät bietet keine Ortung an.', 'This device does not offer location services.')));
    navigator.geolocation.getCurrentPosition(
      p => res({ lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy }),
      e => rej(new Error(e.code === 1 ? tl('Ortung wurde nicht erlaubt.', 'Location access was not allowed.') : tl('Position konnte nicht ermittelt werden.', 'Position could not be determined.'))),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 });
  });
}

// Liefert Basisvektoren der Kamera in ENU: f = Blickrichtung der Rückkamera,
// r = Bildschirm rechts, u = Bildschirm oben.
export class Orientation {
  constructor(onUpdate) {
    this.onUpdate = onUpdate; this.active = false; this.offset = 0; this.fov = 70; this.frozen = false;
    this.basis = null; this.hasAbsolute = false; this.headingCorr = null;
    this._h = e => this.handle(e, false);
    this._ha = e => this.handle(e, true);
  }
  async start() {
    const DOE = window.DeviceOrientationEvent;
    if (!DOE) throw new Error(tl('Dieses Gerät hat keine Lagesensoren (AR ist für iPhone und iPad gedacht).', 'This device has no orientation sensors (AR is meant for iPhone and iPad).'));
    if (typeof DOE.requestPermission === 'function') {
      const r = await DOE.requestPermission();
      if (r !== 'granted') throw new Error(tl('Zugriff auf Bewegung & Ausrichtung wurde nicht erlaubt.', 'Access to motion & orientation was not allowed.'));
    }
    this.active = true; this.basis = null; this.headingCorr = null; this.got = false;
    window.addEventListener('deviceorientationabsolute', this._ha);
    window.addEventListener('deviceorientation', this._h);
    await new Promise(r => setTimeout(r, 1500));
    if (!this.got) { this.stop(); throw new Error(tl('Keine Sensordaten erhalten. Auf dem Mac/PC gibt es keinen AR-Modus.', 'No sensor data received. There is no AR mode on Mac/PC.')); }
  }
  stop() {
    this.active = false;
    window.removeEventListener('deviceorientationabsolute', this._ha);
    window.removeEventListener('deviceorientation', this._h);
  }
  handle(e, absolute) {
    if (!this.active || e.alpha == null) return;
    if (absolute) this.hasAbsolute = true; else if (this.hasAbsolute && e.webkitCompassHeading == null) return;
    this.got = true;
    let alpha = e.alpha;
    if (e.webkitCompassHeading != null && !isNaN(e.webkitCompassHeading)) {
      // iOS: alpha ist relativ, Kompasskurs liefert Nordbezug -> Korrektur glätten
      const c = ((360 - e.webkitCompassHeading) - e.alpha + 720) % 360;
      if (this.headingCorr == null) this.headingCorr = c;
      else { let d = ((c - this.headingCorr + 540) % 360) - 180; this.headingCorr = (this.headingCorr + d * 0.05 * this.zoomFactor() + 360) % 360; }
      alpha = e.alpha + this.headingCorr;
    }
    alpha += this.offset;
    const b = this.toBasis(alpha * D2R, e.beta * D2R, e.gamma * D2R);
    if (this.basis) {
      // Adaptive Glättung: je stärker gezoomt, desto ruhiger. Schnelle, bewusste
      // Schwenks werden trotzdem sofort übernommen; Zittern unterhalb einer
      // Totzone (abhängig vom Bildfeld) wird ganz ignoriert.
      const ang = Math.acos(Math.max(-1, Math.min(1, dot(this.basis.f, b.f)))) * 180 / Math.PI;
      const fov = this.fov, dead = fov * 0.012;
      if (ang < dead && Math.acos(Math.max(-1, Math.min(1, dot(this.basis.u, b.u)))) * 180 / Math.PI < 1.5) { this.raw = b; return; }
      const speed = Math.min(1, ang / (fov * 0.35));
      const k = Math.min(0.6, 0.25 * this.zoomFactor() + 0.55 * speed * speed);
      const mix = (p, q) => norm(p.map((x, i) => x + (q[i] - x) * k));
      this.basis = { f: mix(this.basis.f, b.f), r: mix(this.basis.r, b.r), u: mix(this.basis.u, b.u) };
    } else this.basis = b;
    this.raw = b;
    if (!this.frozen) this.onUpdate(this.basis);
  }
  zoomFactor() { return Math.max(0.05, Math.min(1, this.fov / 70)); }
  toBasis(a, b, g) {
    // R = Rz(alpha) * Rx(beta) * Ry(gamma); Gerät -> Erde (x Ost, y Nord, z oben)
    const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cg = Math.cos(g), sg = Math.sin(g);
    const R = [
      [ca * cg - sa * sb * sg, -sa * cb, ca * sg + sa * sb * cg],
      [sa * cg + ca * sb * sg, ca * cb, sa * sg - ca * sb * cg],
      [-cb * sg, sb, cb * cg],
    ];
    const col = (x, y, z) => [R[0][0] * x + R[0][1] * y + R[0][2] * z, R[1][0] * x + R[1][1] * y + R[1][2] * z, R[2][0] * x + R[2][1] * y + R[2][2] * z];
    const ang = ((screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0) * D2R;
    // Bildschirmachsen im Gerätesystem bei gedrehtem Display
    const sx = [Math.cos(ang), -Math.sin(ang), 0], sy = [Math.sin(ang), Math.cos(ang), 0];
    return { f: col(0, 0, -1), r: col(...sx), u: col(...sy) };
  }
}
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function norm(v) { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }
