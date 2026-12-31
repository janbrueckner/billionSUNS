// Objektkategorien für den Filter, mit Farbcode.
// Bernstein/Rot: Sonnensystem · Türkis: Milchstraße · Violett: außerhalb der Milchstraße
import { tl } from './i18n.js';
const SS = tl('Sonnensystem', 'Solar System'), MW = tl('Milchstraße', 'Milky Way');
export const CATS = [
  { id: 'sunmoon', group: SS, name: tl('Sonne & Mond', 'Sun & Moon'), color: '#ffe3a3' },
  { id: 'planet', group: SS, name: tl('Planeten', 'Planets'), color: '#ffb547' },
  { id: 'dwarf', group: SS, name: tl('Zwergplaneten', 'Dwarf planets'), color: '#e8975a' },
  { id: 'kbo', group: SS, name: tl('Kuipergürtel', 'Kuiper belt'), color: '#c98a62' },
  { id: 'visitor', group: SS, name: tl('Interstellare Besucher', 'Interstellar visitors'), color: '#ff5468' },
  { id: 'star', group: MW, name: tl('Sterne', 'Stars'), color: '#d4f3f6' },
  { id: 'cluster', group: MW, name: tl('Sternhaufen', 'Star clusters'), color: '#46d6e6' },
  { id: 'nebula', group: MW, name: tl('Nebel', 'Nebulae'), color: '#6fe0c8' },
  { id: 'galaxy', group: tl('Außerhalb der Milchstraße', 'Beyond the Milky Way'), name: tl('Galaxien', 'Galaxies'), color: '#8fb4ff' },
];
export const CAT = Object.fromEntries(CATS.map(c => [c.id, c]));
export function dsoCat(type) {
  if (['s', 'e', 'i'].includes(type)) return 'galaxy';
  if (['gc', 'oc', 'pos'].includes(type)) return 'cluster';
  return 'nebula';
}
