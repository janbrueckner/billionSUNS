// Teleskopbild mit Tiefe (Reise und Sendung): Nebel und Sterne als getrennte Ebenen, erzeugt mit tools/parallax.py.
// <name>-bg.jpg  Nebel ohne Sterne, <name>-st.jpg  Sterne auf Schwarz, <name>-d.jpg  Tiefenkarte (hell = nah).
// Die Kamera fliegt wie durch einen Raum: Sterne liegen vor dem Nebel, helle Gaswolken vor den dunklen.
// Ruht die Kamera, entspricht das Bild genau dem Original (Nebel + Sterne).
//
// Kamera: zc  Fahrt in die Tiefe (0 = Ausgangslage, 0.3 = 1,4-fach näher am Nebel)
//         X   seitliche Verschiebung in Bildpunkten des Originals (Bildschirmrichtung, vor der Drehung)
//         roll Drehung um die Blickachse (Bogenmaß), k  Bildpunkte je Bildschirmhöhe in der Ausgangslage
const VS = `attribute vec2 p; uniform float uA; varying vec2 vS;
void main(){ vS = vec2(p.x * uA * 0.5, -p.y * 0.5); gl_Position = vec4(p, 0.0, 1.0); }`;
const FS = `precision highp float;
uniform sampler2D tBg, tSt, tD; uniform vec2 uImg; uniform float uK, uZc, uDepth, uStarZ; uniform vec2 uX, uRot;
varying vec2 vS;
vec2 uvAt(float z){ vec2 q = (vS * (z - uZc) * uK + uX) / z; q = vec2(uRot.x * q.x - uRot.y * q.y, uRot.y * q.x + uRot.x * q.y); return q / uImg + 0.5; }
vec3 samp(sampler2D t, vec2 uv){ vec2 e = step(vec2(0.0), uv) * step(uv, vec2(1.0)); return texture2D(t, uv).rgb * e.x * e.y; }
void main(){
  vec2 uv = uvAt(1.0);
  float z = 1.0 - uDepth * (texture2D(tD, uv).r - 0.5); uv = uvAt(z);
  z = 1.0 - uDepth * (texture2D(tD, uv).r - 0.5); uv = uvAt(z);
  gl_FragColor = vec4(samp(tBg, uv) + samp(tSt, uvAt(uStarZ)), 1.0);
}`;

export const DEPTH = 0.16, STAR_Z = 0.86;

export class DeepImage {
  constructor() {
    const c = this.canvas = document.createElement('canvas');
    c.className = 'svDeep';
    const opt = { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, powerPreference: 'high-performance' };
    this.gl2 = !!(this.gl = c.getContext('webgl2', opt));
    if (!this.gl) this.gl = c.getContext('webgl', opt) || c.getContext('experimental-webgl', opt);
    const gl = this.gl; if (!gl) throw new Error('WebGL fehlt');
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const pr = this.pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    gl.useProgram(pr);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    this.u = {}; for (const n of ['tBg', 'tSt', 'tD', 'uImg', 'uK', 'uZc', 'uDepth', 'uStarZ', 'uX', 'uRot', 'uA']) this.u[n] = gl.getUniformLocation(pr, n);
    gl.uniform1i(this.u.tBg, 0); gl.uniform1i(this.u.tSt, 1); gl.uniform1i(this.u.tD, 2);
    this.tex = [];
    this.maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096;
    c.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
  }
  static ok() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } }

  // Größe der Zeichenfläche in Gerätepixeln
  resize() {
    const dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    this.gl.viewport(0, 0, w, h);
    return [w, h];
  }

  // Lädt die drei Ebenen (ohne sie schon zu zeigen); base: URL ohne Endung (…/data/photos/hst-e000842)
  static async fetch(base) {
    const img = src => new Promise((res, rej) => { const i = new Image(); i.decoding = 'async'; i.onload = () => res(i); i.onerror = () => rej(new Error(src)); i.src = src; });
    const [bg, st, d] = await Promise.all([img(base + '-bg.jpg'), img(base + '-st.jpg'), img(base + '-d.jpg')]);
    await Promise.all([bg, st, d].map(i => i.decode().catch(() => {})));
    // Tiefenkarte auch für die Hinweise lesbar halten
    const c = document.createElement('canvas'); c.width = d.naturalWidth; c.height = d.naturalHeight;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(d, 0, 0);
    const dd = x.getImageData(0, 0, c.width, c.height);
    return { bg, st, d, dd };
  }
  // Ebenen auf die Grafikkarte laden: ab jetzt zeigt draw() dieses Bild
  upload(set) {
    const { bg, st, d } = set, W = bg.naturalWidth, H = bg.naturalHeight;
    // nicht feiner als nötig: höchstens gut 1,75-mal so viele Bildpunkte wie der Bildschirm bei stärkster Annäherung braucht
    const [cw, ch] = this.resize();
    const k0 = Math.min(W / (cw / ch), H);                 // Bildpunkte je Bildschirmhöhe, bildfüllend
    const f = Math.min(1, ch * 1.75 / k0, this.maxTex / Math.max(W, H));
    this.free();
    const gl = this.gl;
    [bg, st, d].forEach((im, i) => {
      let src = im;
      if (i < 2 && f < 0.98) {
        const c = document.createElement('canvas'); c.width = Math.round(W * f); c.height = Math.round(H * f);
        const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height); src = c;
      }
      const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src);
      const mip = this.gl2 && i < 2;
      if (mip) gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (src.getContext) { src.width = src.height = 0; }
      this.tex.push(t);
    });
    this.W = W; this.H = H; this.dd = set.dd; this.lost = false;
    // Bildpunkte des Originals je Gerätepixel in der Ausgangslage (für die größte sinnvolle Annäherung)
    this.density = Math.min(W / (cw / ch), H) / ch;
    return { W, H };
  }
  // Tiefe der Nebelebene an einer Stelle (Anteile 0…1), wie im Shader
  zAt(u, v) {
    const d = this.dd; if (!d) return 1;
    const x = Math.max(0, Math.min(d.width - 1, Math.round(u * (d.width - 1)))), y = Math.max(0, Math.min(d.height - 1, Math.round(v * (d.height - 1))));
    return 1 - DEPTH * (d.data[(y * d.width + x) * 4] / 255 - 0.5);
  }
  free() { const gl = this.gl; this.tex.forEach(t => gl.deleteTexture(t)); this.tex = []; }

  // Kamera so einstellen, dass das Bild in der Ausgangslage den Bildschirm füllt (margin < 1: etwas Reserve)
  cover(margin = 0.94) { const A = innerWidth / innerHeight; return Math.min(this.W / A, this.H) * margin; }

  draw(cam) {
    if (!this.tex.length || this.lost) return;
    const gl = this.gl, u = this.u, [w, h] = this.resize();
    gl.uniform1f(u.uA, w / h); gl.uniform2f(u.uImg, this.W, this.H);
    gl.uniform1f(u.uK, cam.k); gl.uniform1f(u.uZc, cam.zc); gl.uniform2f(u.uX, cam.X[0], cam.X[1]);
    gl.uniform2f(u.uRot, Math.cos(cam.roll), Math.sin(cam.roll)); gl.uniform1f(u.uDepth, DEPTH); gl.uniform1f(u.uStarZ, STAR_Z);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  // Bildpunkt (Original) → Bildschirm (CSS-Pixel); z: Tiefe der Ebene (1 = Nebel)
  project(cam, px, py, z = 1) {
    const dx = px - this.W / 2, dy = py - this.H / 2, c = Math.cos(cam.roll), s = Math.sin(cam.roll);
    const qx = c * dx + s * dy, qy = -s * dx + c * dy;      // Drehung zurück
    const k = (z - cam.zc) * cam.k;
    const sx = (qx * z - cam.X[0]) / k, sy = (qy * z - cam.X[1]) / k;
    return [innerWidth / 2 + sx * innerHeight, innerHeight / 2 + sy * innerHeight];
  }
  // seitliche Verschiebung so begrenzen, dass der Nebel den Bildschirm immer füllt
  clampX(cam) {
    const A = innerWidth / innerHeight, f = (1 - cam.zc) * cam.k * (1 + DEPTH * 0.6);
    const hx = A / 2 * f, hy = 0.5 * f, c = Math.abs(Math.cos(cam.roll)), s = Math.abs(Math.sin(cam.roll));
    const ex = hx * c + hy * s, ey = hx * s + hy * c;
    const mx = Math.max(0, this.W / 2 - ex), my = Math.max(0, this.H / 2 - ey);
    cam.X[0] = Math.max(-mx, Math.min(mx, cam.X[0])); cam.X[1] = Math.max(-my, Math.min(my, cam.X[1]));
    return cam;
  }
}
