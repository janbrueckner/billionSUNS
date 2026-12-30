// Externe Inhalte in der App: Webviewer (nur Seiten, die Einbetten erlauben),
// NASA-Bilddetails, Übersetzung, Zoom für Bilder.
// Geprüft am 30.12.2026: NASA-Seiten (images/apod/science/fermi), Spitzer, Pan-STARRS und
// Google Übersetzer senden X-Frame-Options: SAMEORIGIN und lassen sich nicht einbetten.
export const FRAME_OK = /^(chandra\.si\.edu|www\.legacysurvey\.org|archive\.stsci\.edu|www\.sdss\.org|irsa\.ipac\.caltech\.edu|wise2\.ipac\.caltech\.edu|galaxy\.phy\.cmich\.edu|faun\.rc\.fas\.harvard\.edu|epic\.gsfc\.nasa\.gov|www\.youtube\.com|www\.youtube-nocookie\.com|player\.vimeo\.com)$/;
export const frameable = url => { try { return FRAME_OK.test(new URL(url).hostname); } catch (e) { return false; } };

// Wikipedia-Artikel zu jeder Bildquelle
export const SRC_WIKI = {
  nasa: 'NASA', hubble: 'Hubble-Weltraumteleskop', hstepo: 'Hubble-Weltraumteleskop', webb: 'James-Webb-Weltraumteleskop', jwst: 'James-Webb-Weltraumteleskop',
  chandra: 'Chandra (Teleskop)', spitzer: 'Spitzer-Weltraumteleskop', legacy: 'Legacy Surveys', dss2: 'Digitized Sky Survey', sdss: 'Sloan Digital Sky Survey',
  panstarrs: 'Pan-STARRS', '2mass': 'Two Micron All Sky Survey', wise: 'Wide-Field Infrared Survey Explorer', mellinger: 'Milchstraße', halpha: 'H-alpha',
  fermi: 'Fermi Gamma-ray Space Telescope', apod: 'Astronomy Picture of the Day', mars: 'Mars 2020', epic: 'Deep Space Climate Observatory',
};

// NASA Image and Video Library: vollständige Metadaten und Bildgrößen
export async function nasaDetail(id) {
  const [s, a] = await Promise.all([
    fetch('https://images-api.nasa.gov/search?nasa_id=' + encodeURIComponent(id)).then(r => r.json()),
    fetch('https://images-api.nasa.gov/asset/' + encodeURIComponent(id)).then(r => r.json()),
  ]);
  const d = (s.collection.items[0] || {}).data?.[0] || {};
  const files = (a.collection.items || []).map(x => x.href.replace(/^http:/, 'https:')).filter(h => /\.(jpe?g|png)$/i.test(h));
  const pick = k => files.find(f => f.includes('~' + k + '.'));
  return { meta: d, view: pick('large') || pick('medium') || pick('orig'), full: pick('orig') || pick('large') };
}

// Maschinelle Übersetzung Englisch → Deutsch (MyMemory, frei nutzbar mit Tageslimit)
const trCache = new Map();
export async function translateDe(text) {
  if (trCache.has(text)) return trCache.get(text);
  const parts = [], sents = text.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) || [text];
  let cur = '';
  for (const s of sents) { if ((cur + s).length > 450 && cur) { parts.push(cur); cur = ''; } cur += s; }
  if (cur) parts.push(cur);
  const out = [];
  for (const p of parts) {
    const r = await fetch('https://api.mymemory.translated.net/get?' + new URLSearchParams({ q: p.trim(), langpair: 'en|de' }));
    const j = await r.json();
    if (j.responseStatus !== 200 && j.responseStatus !== '200') throw new Error(j.responseStatus == 429 ? 'Tageslimit des Übersetzungsdienstes erreicht.' : 'Übersetzung fehlgeschlagen.');
    out.push(j.responseData.translatedText);
  }
  const res = out.join(' ');
  trCache.set(text, res);
  return res;
}

// Pinch-Zoom, Verschieben und Doppeltipp für ein Bild in einem Rahmen
export function zoomable(img) {
  let s = 1, x = 0, y = 0, pts = new Map(), start = null, lastTap = 0;
  const apply = () => { img.style.transform = `translate(${x}px,${y}px) scale(${s})`; };
  const reset = () => { s = 1; x = 0; y = 0; apply(); };
  const clamp = () => { s = Math.max(1, Math.min(12, s)); if (s === 1) { x = 0; y = 0; } };
  img.addEventListener('pointerdown', e => {
    img.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
    const now = performance.now();
    if (pts.size === 1 && now - lastTap < 300) { if (s > 1) reset(); else { s = 3; apply(); } lastTap = 0; return; }
    lastTap = now;
    start = { s, x, y, pts: new Map([...pts].map(([k, v]) => [k, [...v]])) };
  });
  img.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId) || !start) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    const cur = [...pts.values()], st = [...start.pts.values()];
    if (cur.length >= 2 && st.length >= 2) {
      const d0 = Math.hypot(st[0][0] - st[1][0], st[0][1] - st[1][1]), d1 = Math.hypot(cur[0][0] - cur[1][0], cur[0][1] - cur[1][1]);
      s = start.s * d1 / Math.max(1, d0);
      x = start.x + ((cur[0][0] + cur[1][0]) - (st[0][0] + st[1][0])) / 2;
      y = start.y + ((cur[0][1] + cur[1][1]) - (st[0][1] + st[1][1])) / 2;
    } else if (s > 1) {
      const k = [...start.pts.keys()][0], p0 = start.pts.get(k), p1 = pts.get(k);
      if (p0 && p1) { x = start.x + p1[0] - p0[0]; y = start.y + p1[1] - p0[1]; }
    }
    clamp(); apply();
  });
  const up = e => { pts.delete(e.pointerId); start = pts.size ? { s, x, y, pts: new Map([...pts].map(([k, v]) => [k, [...v]])) } : null; };
  img.addEventListener('pointerup', up); img.addEventListener('pointercancel', up);
  img.addEventListener('wheel', e => { e.preventDefault(); s *= Math.exp(-e.deltaY * 0.002); clamp(); apply(); }, { passive: false });
  return reset;
}
