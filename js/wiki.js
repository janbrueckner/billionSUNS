// Wikipedia-Artikel direkt in der App anzeigen (Wikipedia in der Sprache der App, MediaWiki-API mit CORS).
// Externe Fenster öffnen sich in installierten iOS-Web-Apps unzuverlässig – deshalb ein eigener Leser.
// Die App nennt Artikel mit deutschen Titeln; auf Englisch wird über die Sprachverknüpfung (langlinks)
// der deutschen Wikipedia der passende englische Artikel gesucht.
import { LANG, tl } from './i18n.js';
const apiOf = l => `https://${l}.wikipedia.org/w/api.php`;
const SKIP_NS = /^(Datei|File|Bild|Image|Spezial|Special|Hilfe|Help|Kategorie|Category|Wikipedia|Portal|Vorlage|Template|Diskussion|Talk|Benutzer|User|WP|Draft|Module|Modul):/i;
const DROP_SECTIONS = /^(Einzelnachweise|Anmerkungen|Weblinks|Literatur|Quellen|Siehe auch|Filme|Dokumentationen|References|Notes|External links|Further reading|Sources|See also|Bibliography|Citations|Footnotes|Explanatory notes)$/;

async function api(params, l = LANG) {
  const u = apiOf(l) + '?' + new URLSearchParams({ format: 'json', formatversion: '2', origin: '*', ...params });
  const r = await fetch(u);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}
const parse = page => api({ action: 'parse', page, prop: 'text', redirects: '1', disableeditsection: '1', disabletoc: '1', disablelimitreport: '1' });
const search = async (q, l) => {
  const s = await api({ action: 'query', list: 'search', srsearch: q, srlimit: '1', srnamespace: '0' }, l);
  const hit = s.query && s.query.search && s.query.search[0];
  return hit ? hit.title : null;
};
// Englischer Titel zum deutschen Artikel (oder null)
async function enTitle(deTitle) {
  const j = await api({ action: 'query', titles: deTitle, prop: 'langlinks', lllang: 'en', redirects: '1' }, 'de');
  const p = j.query && j.query.pages && j.query.pages[0];
  return p && !p.missing && p.langlinks && p.langlinks[0] ? p.langlinks[0].title : null;
}
async function parseOrNull(q) { if (!q) return null; const j = await parse(q); return j.error ? null : j; }

// q: Artikelname; fromApp: Titel stammt aus der App (deutsch), sonst aus einem Link im Artikel selbst
export async function fetchArticle(q, fromApp = true) {
  let j;
  if (LANG === 'en' && fromApp) {
    j = await parseOrNull(await enTitle(q).catch(() => null))
      || await parseOrNull(q)
      || await parseOrNull(await search(q, 'de').then(h => h && enTitle(h)).catch(() => null))
      || await parseOrNull(await search(q.replace(/\s*\((Planet|Mond|Sternbild|Teleskop|Kosmologie|Zwergplanet|Asteroid)\)$/, ''), 'en'));
  } else {
    j = await parseOrNull(q) || await parseOrNull(await search(q, LANG));
  }
  if (!j) throw new Error(tl('nicht gefunden', 'not found'));
  return { title: j.parse.title, node: clean(j.parse.text) };
}

function headingBox(el) { const p = el.parentElement; return p && p.classList.contains('mw-heading') ? p : el; }

// HTML der API bereinigen: keine Skripte, keine Stile, interne Links als App-Links
export function clean(html) {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  // Einleitung vor die Infobox stellen (wie in der mobilen Wikipedia)
  const out = root.querySelector('.mw-parser-output') || root;
  const lead = out.querySelector(':scope > section') || out;
  const box = lead.querySelector(':scope > table');
  if (box) {
    const paras = [];
    for (let n = box.nextElementSibling; n && !/^H[1-6]$/.test(n.tagName) && !n.classList.contains('mw-heading') && n.tagName !== 'SECTION'; n = n.nextElementSibling)
      if (n.tagName === 'P' && n.textContent.trim()) paras.push(n);
    paras.forEach(p => lead.insertBefore(p, box));
  }
  root.querySelectorAll('script,style,link,meta,iframe,object,embed,form,input,button,noscript,audio,video,' +
    '.mw-editsection,.navbox,.navigation-not-searchable,.metadata,.mw-empty-elt,sup.reference,.mw-references-wrap,.references,.reflist,' +
    '.noprint,.sisterproject,.hatnote,.shortdescription,.ambox,.mw-indicators,.mw-authority-control,.normdaten,.hintergrundfarbe-basis.toccolours.nav,#toc,.toc').forEach(e => e.remove());
  // Quellen- und Linksammlungen am Ende entfernen
  root.querySelectorAll('h2').forEach(h => {
    if (!DROP_SECTIONS.test(h.textContent.trim())) return;
    const box = headingBox(h);
    let n = box.nextElementSibling;
    while (n && !(n.matches('h2') || n.matches('.mw-heading2') || n.querySelector(':scope > h2'))) { const nx = n.nextElementSibling; n.remove(); n = nx; }
    box.remove();
  });
  root.querySelectorAll('*').forEach(e => {
    for (const a of [...e.attributes]) if (/^on/i.test(a.name) || /^data-/.test(a.name) || ['style', 'srcset', 'bgcolor', 'about', 'typeof', 'resource', 'rel'].includes(a.name)) e.removeAttribute(a.name);
  });
  root.querySelectorAll('a').forEach(a => {
    const h = a.getAttribute('href') || '';
    const m = h.match(/^(?:(?:https?:)?\/\/(?:de|en)\.(?:m\.)?wikipedia\.org)?\/wiki\/([^#?]+)/) || h.match(/^\.\/([^#?]+)/);
    let title = null;
    try { title = m ? decodeURIComponent(m[1]).replace(/_/g, ' ') : null; } catch (e) { title = null; }
    if (title && !SKIP_NS.test(title) && !a.querySelector('img')) {
      a.removeAttribute('href'); a.dataset.wiki = title; a.setAttribute('role', 'link'); a.tabIndex = 0;
    } else {
      const span = doc.createElement('span'); while (a.firstChild) span.appendChild(a.firstChild); a.replaceWith(span);
    }
  });
  root.querySelectorAll('img').forEach(i => {
    const s = i.getAttribute('src') || '';
    if (s.startsWith('//')) i.setAttribute('src', 'https:' + s);
    else if (!/^https:\/\/upload\.wikimedia\.org\//.test(s)) { i.remove(); return; }
    i.setAttribute('loading', 'lazy'); i.removeAttribute('height');
  });
  root.querySelectorAll('table').forEach(t => { const w = doc.createElement('div'); w.className = 'wtable'; t.replaceWith(w); w.appendChild(t); });
  return document.importNode(root, true);
}
