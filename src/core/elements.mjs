/**
 * Element table, valence model and implicit-hydrogen rules.
 *
 * The editor keeps only heavy atoms and bonds; hydrogens are implicit and
 * recalculated from valence unless an atom carries an explicit `h` count
 * (bracket atoms from SMILES such as [nH] or [C@@H]).
 */

export const ELEMENTS = {
  H: { z: 1, mass: 1.008, mono: 1.007825, valences: [1], color: '#4A5560', dark: '#A8B2BE' },
  B: { z: 5, mass: 10.81, mono: 11.009305, valences: [3], color: '#8A5410', dark: '#E0B080' },
  C: { z: 6, mass: 12.011, mono: 12.0, valences: [4], color: '#3A4450', dark: '#C9D2DC' },
  N: { z: 7, mass: 14.007, mono: 14.003074, valences: [3, 5], color: '#1F49B8', dark: '#8AB4FF' },
  O: { z: 8, mass: 15.999, mono: 15.994915, valences: [2], color: '#B3271B', dark: '#FF9483' },
  F: { z: 9, mass: 18.998, mono: 18.998403, valences: [1], color: '#0F6B45', dark: '#6FD3A8' },
  Si: { z: 14, mass: 28.085, mono: 27.976927, valences: [4], color: '#5A5045', dark: '#C9BCA8' },
  P: { z: 15, mass: 30.974, mono: 30.973762, valences: [3, 5], color: '#9A5200', dark: '#F0B05A' },
  S: { z: 16, mass: 32.06, mono: 31.972071, valences: [2, 4, 6], color: '#7A5C00', dark: '#E8C547' },
  Cl: { z: 17, mass: 35.45, mono: 34.968853, valences: [1], color: '#0F6B45', dark: '#6FD3A8' },
  Br: { z: 35, mass: 79.904, mono: 78.918338, valences: [1], color: '#9A3B1C', dark: '#F0A07A' },
  I: { z: 53, mass: 126.904, mono: 126.904473, valences: [1], color: '#5B2E9E', dark: '#C6A4F0' },
};

/** Elements offered in the drawing palette, most common first. */
export const PALETTE = ['C', 'N', 'O', 'S', 'P', 'F', 'Cl', 'Br', 'I', 'B', 'Si'];

/** Atoms that SMILES may write without brackets. */
export const ORGANIC_SUBSET = new Set(['B', 'C', 'N', 'O', 'P', 'S', 'F', 'Cl', 'Br', 'I']);

/** Valence list that applies to a charged atom. */
const CHARGED_VALENCES = {
  B: { '-1': [4] },
  C: { '1': [3], '-1': [3] },
  N: { '1': [4], '-1': [2] },
  O: { '1': [3], '-1': [1] },
  P: { '1': [4], '-1': [2, 4, 6] },
  S: { '1': [3, 5], '-1': [1, 3, 5] },
};

export function isElement(symbol) {
  return Object.prototype.hasOwnProperty.call(ELEMENTS, symbol);
}

/**
 * Label color for an element. `scheme` is the active theme scheme: the light
 * palette is dark enough for a white canvas, the dark palette is light enough
 * for a near-black one, so labels keep their contrast in both themes.
 */
export function elementColor(symbol, scheme) {
  const info = ELEMENTS[symbol];
  if (!info) return scheme === 'dark' ? '#C9D2DC' : '#3A4450';
  return scheme === 'dark' ? info.dark : info.color;
}

export function elementMass(symbol, monoisotopic) {
  const info = ELEMENTS[symbol];
  if (!info) return 0;
  return monoisotopic ? info.mono : info.mass;
}

function chargeKey(charge) {
  return charge > 0 ? String(charge) : String(charge);
}

/** Valences to try, smallest first, for an element at a given formal charge. */
export function valencesFor(symbol, charge) {
  const info = ELEMENTS[symbol];
  if (!info) return [0];
  if (charge) {
    const byCharge = CHARGED_VALENCES[symbol];
    if (byCharge && byCharge[chargeKey(charge)]) return byCharge[chargeKey(charge)];
    // A charge without a specific rule keeps the neutral valence.
    return info.valences;
  }
  return info.valences;
}

/**
 * Hydrogens implied by the heavy-atom skeleton.
 * Returns 0 when the bond-order sum exceeds every known valence; callers that
 * need to warn about that use `valenceCheck`.
 */
export function implicitHydrogens(symbol, charge, bondOrderSum) {
  if (symbol === 'H') return 0;
  if (bondOrderSum <= 0) {
    const list = valencesFor(symbol, charge);
    return list[list.length - 1] || 0;
  }
  const list = valencesFor(symbol, charge);
  for (const valence of list) {
    if (valence >= bondOrderSum) return valence - bondOrderSum;
  }
  return 0;
}

/** True when the bond-order sum cannot be satisfied by any valence. */
export function valenceExceeded(symbol, charge, bondOrderSum) {
  if (symbol === 'H') return bondOrderSum > 0;
  const list = valencesFor(symbol, charge);
  return bondOrderSum > list[list.length - 1];
}

/**
 * Short label used on the drawing canvas: an element symbol plus the hydrogen
 * count written beside it (NH2, OH, CH3 on a charged or bracket carbon).
 * Hydrogens are omitted for bare carbon, matching skeletal convention.
 */
export function atomLabel(symbol, charge, hydrogens, forced) {
  // Skeletal convention: a neutral carbon is a vertex, never a letter.
  if (!forced && symbol === 'C' && !charge) return '';
  let text = symbol;
  if (hydrogens > 0) text += 'H' + (hydrogens > 1 ? String(hydrogens) : '');
  return text;
}
