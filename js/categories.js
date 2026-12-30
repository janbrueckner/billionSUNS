// Objektkategorien für den Filter, mit Farbcode.
// Bernstein/Rot: Sonnensystem · Türkis: Milchstraße · Violett: außerhalb der Milchstraße
export const CATS = [
  { id: 'sunmoon', group: 'Sonnensystem', name: 'Sonne & Mond', color: '#ffe3a3' },
  { id: 'planet', group: 'Sonnensystem', name: 'Planeten', color: '#ffb547' },
  { id: 'dwarf', group: 'Sonnensystem', name: 'Zwergplaneten', color: '#ff8a3d' },
  { id: 'kbo', group: 'Sonnensystem', name: 'Kuipergürtel', color: '#e2673f' },
  { id: 'visitor', group: 'Sonnensystem', name: 'Interstellare Besucher', color: '#ff4f8b' },
  { id: 'star', group: 'Milchstraße', name: 'Sterne', color: '#d4f3f6' },
  { id: 'cluster', group: 'Milchstraße', name: 'Sternhaufen', color: '#46d6e6' },
  { id: 'nebula', group: 'Milchstraße', name: 'Nebel', color: '#3fe0a0' },
  { id: 'galaxy', group: 'Außerhalb der Milchstraße', name: 'Galaxien', color: '#a78bff' },
];
export const CAT = Object.fromEntries(CATS.map(c => [c.id, c]));
export function dsoCat(type) {
  if (['s', 'e', 'i'].includes(type)) return 'galaxy';
  if (['gc', 'oc', 'pos'].includes(type)) return 'cluster';
  return 'nebula';
}
