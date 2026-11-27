/**
 * SMILES reader and writer.
 *
 * Supported on input: organic-subset atoms, bracket atoms with isotope,
 * explicit hydrogens, charge and chirality markers, bond symbols `- = # : / \`,
 * `.` disconnection, branches, and ring closures `1`-`9` and `%nn`.
 * Aromatic input is Kekulised (one double bond is placed around each aromatic
 * ring), so the editor, the molfile writer and the canvas all work with plain
 * integer bond orders. Writing emits that Kekulé form, which is valid SMILES.
 */

import {
  addAtom,
  addBond,
  adjacency,
  createMolecule,
  hydrogenCount,
} from './model.mjs';
import { ELEMENTS, ORGANIC_SUBSET } from './elements.mjs';

export class SmilesError extends Error {
  constructor(message, position) {
    super(message);
    this.name = 'SmilesError';
    this.position = position;
  }
}

const TWO_LETTER = new Set(['Cl', 'Br', 'Si']);
const AROMATIC_LOWER = { b: 'B', c: 'C', n: 'N', o: 'O', p: 'P', s: 'S' };
const BOND_SYMBOLS = { '-': 1, '=': 2, '#': 3, ':': 'aromatic', '/': 1, '\\': 1 };

function isDigit(ch) {
  return ch >= '0' && ch <= '9';
}

function isUpper(ch) {
  return ch >= 'A' && ch <= 'Z';
}

function isLower(ch) {
  return ch >= 'a' && ch <= 'z';
}

/**
 * Parse a SMILES string into a molecule. Throws SmilesError with a position
 * when the text cannot be read.
 */
export function parseSmiles(input) {
  const text = String(input == null ? '' : input).trim();
  if (!text) throw new SmilesError('Enter a SMILES string', 0);

  let mol = createMolecule();
  let previous = null;
  let pendingBond = null;
  let pendingAromatic = false;
  const branchStack = [];
  const ringOpen = new Map();
  const aromaticBonds = new Set();
  let index = 0;

  const link = (from, to, order, aromatic) => {
    const result = addBond(mol, from, to, order === 'aromatic' ? 1 : order);
    if (!result) return;
    mol = result.molecule;
    if (aromatic) aromaticBonds.add(result.bond.id);
  };

  const connect = (atom) => {
    if (previous === null) return;
    const order = pendingBond === null ? 1 : pendingBond;
    const aromatic =
      pendingBond === 'aromatic' ||
      (pendingBond === null && previous.aromatic && atom.aromatic);
    link(previous.id, atom.id, order, aromatic);
    pendingBond = null;
    pendingAromatic = false;
  };

  const closeRing = (label, position) => {
    if (previous === null) throw new SmilesError('Ring closure without an atom', position);
    const open = ringOpen.get(label);
    if (!open) {
      ringOpen.set(label, { atom: previous, order: pendingBond });
      pendingBond = null;
      pendingAromatic = false;
      return;
    }
    const order = pendingBond !== null ? pendingBond : open.order !== null ? open.order : 1;
    const aromatic =
      order === 'aromatic' ||
      (pendingBond === null && open.order === null && previous.aromatic && open.atom.aromatic);
    link(open.atom.id, previous.id, order, aromatic);
    ringOpen.delete(label);
    pendingBond = null;
    pendingAromatic = false;
  };

  while (index < text.length) {
    const ch = text[index];
    if (ch === ' ') {
      index += 1;
      continue;
    }
    if (ch === '(') {
      if (previous === null) throw new SmilesError('Branch without an atom before "("', index);
      branchStack.push(previous);
      index += 1;
      continue;
    }
    if (ch === ')') {
      if (!branchStack.length) throw new SmilesError('Unbalanced ")"', index);
      previous = branchStack.pop();
      index += 1;
      continue;
    }
    if (ch === '.') {
      previous = null;
      pendingBond = null;
      pendingAromatic = false;
      index += 1;
      continue;
    }
    if (Object.prototype.hasOwnProperty.call(BOND_SYMBOLS, ch)) {
      pendingBond = BOND_SYMBOLS[ch];
      pendingAromatic = ch === ':';
      index += 1;
      continue;
    }
    if (ch === '$') throw new SmilesError('Quadruple bonds are not supported', index);
    if (ch === '%') {
      const digits = text.slice(index + 1, index + 3);
      if (digits.length !== 2 || !isDigit(digits[0]) || !isDigit(digits[1])) {
        throw new SmilesError('Ring closure "%" needs two digits', index);
      }
      closeRing(digits, index);
      index += 3;
      continue;
    }
    if (isDigit(ch)) {
      // A bare digit is one ring closure: "C12" opens rings 1 and 2.
      closeRing(ch, index);
      index += 1;
      continue;
    }
    if (ch === '[') {
      const parsed = readBracket(text, index);
      const result = addAtom(mol, {
        el: parsed.el,
        charge: parsed.charge,
        h: parsed.h,
        isotope: parsed.isotope,
      });
      mol = result.molecule;
      result.atom.aromatic = parsed.aromatic;
      connect(result.atom);
      previous = result.atom;
      index = parsed.next;
      continue;
    }
    if (isUpper(ch) || isLower(ch)) {
      const parsed = readOrganicAtom(text, index);
      const result = addAtom(mol, { el: parsed.el });
      mol = result.molecule;
      result.atom.aromatic = parsed.aromatic;
      connect(result.atom);
      previous = result.atom;
      index = parsed.next;
      continue;
    }
    throw new SmilesError(`Unexpected character "${ch}"`, index);
  }

  if (branchStack.length) throw new SmilesError('Unclosed "("', text.length);
  if (ringOpen.size) {
    const label = [...ringOpen.keys()][0];
    throw new SmilesError(`Ring closure ${label} is never closed`, text.length);
  }
  if (pendingBond !== null) throw new SmilesError('A bond symbol is not followed by an atom', text.length);

  kekulize(mol, aromaticBonds);
  return { molecule: mol };
}

function readOrganicAtom(text, index) {
  const first = text[index];
  if (isLower(first)) {
    const el = AROMATIC_LOWER[first];
    if (!el) throw new SmilesError(`Unsupported aromatic atom "${first}"`, index);
    return { el, aromatic: true, next: index + 1 };
  }
  const two = text.slice(index, index + 2);
  if (TWO_LETTER.has(two) && ELEMENTS[two]) return { el: two, aromatic: false, next: index + 2 };
  if (ELEMENTS[first]) return { el: first, aromatic: false, next: index + 1 };
  throw new SmilesError(`Unknown element symbol at "${first}"`, index);
}

function readBracket(text, index) {
  let cursor = index + 1;
  let isotope = 0;
  let digits = '';
  while (cursor < text.length && isDigit(text[cursor])) {
    digits += text[cursor];
    cursor += 1;
  }
  if (digits) isotope = parseInt(digits, 10);

  let el = null;
  let aromatic = false;
  if (cursor < text.length && isLower(text[cursor])) {
    const lower = text[cursor];
    if (!AROMATIC_LOWER[lower]) throw new SmilesError(`Unsupported aromatic atom "[${lower}]"`, index);
    el = AROMATIC_LOWER[lower];
    aromatic = true;
    cursor += 1;
  } else if (cursor < text.length && isUpper(text[cursor])) {
    const two = text.slice(cursor, cursor + 2);
    if (TWO_LETTER.has(two) && ELEMENTS[two]) {
      el = two;
      cursor += 2;
    } else {
      el = text[cursor];
      cursor += 1;
    }
  }
  if (!el || !ELEMENTS[el]) throw new SmilesError('Bracket atom has no element symbol', index);

  // Chirality markers are accepted and discarded: the editor does not model
  // stereochemistry, and dropping them keeps the rest of the structure intact.
  if (text[cursor] === '@') {
    cursor += 1;
    if (text[cursor] === '@') cursor += 1;
  }

  let hydrogens = 0;
  let explicitHydrogens = false;
  if (text[cursor] === 'H') {
    cursor += 1;
    explicitHydrogens = true;
    let count = '';
    while (cursor < text.length && isDigit(text[cursor])) {
      count += text[cursor];
      cursor += 1;
    }
    hydrogens = count ? parseInt(count, 10) : 1;
  }

  let charge = 0;
  if (text[cursor] === '+' || text[cursor] === '-') {
    const sign = text[cursor] === '+' ? 1 : -1;
    cursor += 1;
    let magnitude = 1;
    if (text[cursor] === '+' || text[cursor] === '-') {
      magnitude = 2;
      cursor += 1;
    } else {
      let count = '';
      while (cursor < text.length && isDigit(text[cursor])) {
        count += text[cursor];
        cursor += 1;
      }
      if (count) magnitude = parseInt(count, 10);
    }
    charge = sign * magnitude;
  }

  if (text[cursor] === ':') {
    cursor += 1;
    while (cursor < text.length && isDigit(text[cursor])) cursor += 1;
  }
  if (text[cursor] !== ']') throw new SmilesError('Missing "]" for bracket atom', index);
  cursor += 1;

  return { el, charge, h: explicitHydrogens ? hydrogens : 0, isotope, aromatic, next: cursor };
}

/**
 * Turn aromatic bonds into alternating single/double bonds. A perfect matching
 * over "atoms that need one double bond" is searched; when none exists the
 * remaining aromatic bonds stay single, which keeps the structure usable.
 */
function kekulize(mol, aromaticBonds) {
  if (!aromaticBonds.size) return;
  const adj = adjacency(mol);
  const bondById = new Map(mol.bonds.map((bond) => [bond.id, bond]));

  const demand = new Map();
  for (const atom of mol.atoms) {
    if (!atom.aromatic) continue;
    const links = adj.get(atom.id) || [];
    const hasDouble = links.some((link) => link.order >= 2);
    const explicitH = typeof atom.h === 'number' && atom.h > 0;
    let needs = 0;
    // Aromatic carbon always takes one double bond; three-connected N, P and B
    // (pyrrole-type, N-methylated) are already saturated and take none.
    if (!hasDouble && !explicitH) {
      if (atom.el === 'C') needs = 1;
      else if (links.length === 2 && (atom.el === 'N' || atom.el === 'P' || atom.el === 'B')) needs = 1;
    }
    demand.set(atom.id, needs);
  }

  const incident = new Map();
  for (const bondId of aromaticBonds) {
    const bond = bondById.get(bondId);
    if (!bond) continue;
    if (!incident.has(bond.a)) incident.set(bond.a, []);
    if (!incident.has(bond.b)) incident.set(bond.b, []);
    incident.get(bond.a).push(bond);
    incident.get(bond.b).push(bond);
  }

  const candidates = mol.atoms
    .filter((atom) => demand.get(atom.id) === 1)
    .sort((a, b) => (incident.get(a.id) || []).length - (incident.get(b.id) || []).length || a.id - b.id)
    .map((atom) => atom.id);

  const matchedAtoms = new Set();
  const matchedBonds = new Set();
  let budget = 200000;

  const search = (index) => {
    if (budget-- <= 0) return false;
    if (index >= candidates.length) return true;
    const id = candidates[index];
    if (matchedAtoms.has(id)) return search(index + 1);
    for (const bond of incident.get(id) || []) {
      const other = bond.a === id ? bond.b : bond.a;
      if (demand.get(other) !== 1) continue;
      if (matchedAtoms.has(other)) continue;
      matchedAtoms.add(id);
      matchedAtoms.add(other);
      matchedBonds.add(bond.id);
      if (search(index + 1)) return true;
      matchedAtoms.delete(id);
      matchedAtoms.delete(other);
      matchedBonds.delete(bond.id);
    }
    return false;
  };
  search(0);

  for (const bondId of aromaticBonds) {
    const bond = bondById.get(bondId);
    if (!bond) continue;
    bond.order = matchedBonds.has(bond.id) ? 2 : 1;
    delete bond.aromatic;
  }
  for (const atom of mol.atoms) delete atom.aromatic;
}

/* ------------------------------------------------------------------------- */
/* Writer                                                                     */
/* ------------------------------------------------------------------------- */

function chargeText(charge) {
  if (!charge) return '';
  const magnitude = Math.abs(charge);
  const sign = charge > 0 ? '+' : '-';
  return magnitude === 1 ? sign : sign + magnitude;
}

function atomToken(atom, hydrogens) {
  const plain =
    ORGANIC_SUBSET.has(atom.el) &&
    !atom.charge &&
    !atom.isotope &&
    atom.h === undefined;
  if (plain) return atom.el;

  let text = '[';
  if (atom.isotope) text += String(atom.isotope);
  text += atom.el;
  if (hydrogens > 0) text += 'H' + (hydrogens > 1 ? String(hydrogens) : '');
  text += chargeText(atom.charge || 0);
  text += ']';
  return text;
}

function bondText(order) {
  if (order === 2) return '=';
  if (order === 3) return '#';
  return '';
}

function ringLabel(number) {
  return number < 10 ? String(number) : '%' + String(number);
}

/**
 * Serialise a molecule to SMILES. Atom order follows a depth-first walk from
 * the most connected atom, so repeated calls on the same molecule are stable.
 */
export function writeSmiles(mol) {
  if (!mol || !mol.atoms.length) return '';
  const adj = adjacency(mol);
  const hydrogen = new Map();
  for (const atom of mol.atoms) hydrogen.set(atom.id, hydrogenCount(atom, adj));

  return writeComponents(mol, adj, hydrogen);
}

function writeComponents(mol, adj, hydrogen) {
  const byId = new Map(mol.atoms.map((atom) => [atom.id, atom]));
  const ordered = mol.atoms
    .map((atom) => atom.id)
    .sort((a, b) => (adj.get(b.id) || []).length - (adj.get(a.id) || []).length || a - b);
  const done = new Set();
  const pieces = [];
  for (const start of ordered) {
    if (done.has(start)) continue;
    const component = [];
    const queue = [start];
    done.add(start);
    while (queue.length) {
      const id = queue.shift();
      component.push(id);
      for (const link of adj.get(id) || []) {
        if (!done.has(link.atomId)) {
          done.add(link.atomId);
          queue.push(link.atomId);
        }
      }
    }
    pieces.push(writeComponent(mol, adj, byId, hydrogen, component, start));
  }
  return pieces.join('.');
}

function writeComponent(mol, adj, byId, hydrogen, atoms, start) {
  const visited = new Set();
  const treeBonds = new Set();
  const children = new Map(atoms.map((id) => [id, []]));
  const closures = [];

  const walk = (id, parentBond) => {
    visited.add(id);
    for (const link of adj.get(id) || []) {
      if (link.bondId === parentBond) continue;
      if (visited.has(link.atomId)) {
        if (!treeBonds.has(link.bondId)) {
          const known = closures.some((entry) => entry.bondId === link.bondId);
          if (!known) closures.push({ bondId: link.bondId, order: link.order, first: link.atomId, second: id });
        }
        continue;
      }
      treeBonds.add(link.bondId);
      children.get(id).push(link);
      walk(link.atomId, link.bondId);
    }
  };
  walk(start, null);

  closures.sort((a, b) => a.bondId - b.bondId);
  const at = new Map();
  closures.forEach((entry, index) => {
    const number = index + 1;
    if (!at.has(entry.first)) at.set(entry.first, []);
    if (!at.has(entry.second)) at.set(entry.second, []);
    at.get(entry.first).push({ number, withBond: false });
    at.get(entry.second).push({ number, withBond: entry.order !== 1, order: entry.order });
  });

  const emit = (id) => {
    const atom = byId.get(id);
    let out = atomToken(atom, hydrogen.get(id));
    for (const closure of (at.get(id) || []).sort((a, b) => a.number - b.number)) {
      out += (closure.withBond ? bondText(closure.order) : '') + ringLabel(closure.number);
    }
    const kids = children.get(id) || [];
    kids.forEach((link, index) => {
      const text = bondText(link.order) + emit(link.atomId);
      out += index < kids.length - 1 ? '(' + text + ')' : text;
    });
    return out;
  };
  return emit(start);
}
