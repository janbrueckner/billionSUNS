// Objektkategorien für den Filter, mit Farbcode.
// Warme Töne: Sonnensystem · kühle Töne: Milchstraße · Violett: außerhalb der Milchstraße
export const CATS = [
  { id: 'sunmoon', group: 'Sonnensystem', name: 'Sonne & Mond', color: '#ffe9a8' },
  { id: 'planet', group: 'Sonnensystem', name: 'Planeten', color: '#ffcf6b' },
  { id: 'dwarf', group: 'Sonnensystem', name: 'Zwergplaneten', color: '#ff9a4d' },
  { id: 'kbo', group: 'Sonnensystem', name: 'Kuipergürtel', color: '#d9775b' },
  { id: 'visitor', group: 'Sonnensystem', name: 'Interstellare Besucher', color: '#ff5fa2' },
  { id: 'star', group: 'Milchstraße', name: 'Sterne', color: '#cfe0ff' },
  { id: 'cluster', group: 'Milchstraße', name: 'Sternhaufen', color: '#6fd3ff' },
  { id: 'nebula', group: 'Milchstraße', name: 'Nebel', color: '#59e0b0' },
  { id: 'galaxy', group: 'Außerhalb der Milchstraße', name: 'Galaxien', color: '#b48cff' },
];
export const CAT = Object.fromEntries(CATS.map(c => [c.id, c]));
export function dsoCat(type) {
  if (['s', 'e', 'i'].includes(type)) return 'galaxy';
  if (['gc', 'oc', 'pos'].includes(type)) return 'cluster';
  return 'nebula';
}
