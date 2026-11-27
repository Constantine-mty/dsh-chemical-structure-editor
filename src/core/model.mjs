/**
 * Molecular graph model shared by the editor, the SMILES layer and the
 * property panel.
 *
 * A molecule is plain JSON so it can be snapshotted, cloned for undo, and
 * stored in localStorage without conversion:
 *
 *   { atoms: [{ id, el, x, y, charge, h?, isotope? }],
 *     bonds: [{ id, a, b, order }],
 *     nextId }
 *
 * `h` is present only when a structure (bracket atom in SMILES, explicit H in
 * a molfile) pins the hydrogen count; otherwise hydrogens are implied by the
 * valence model. Coordinates are chemical units: one ideal bond is 1.0.
 */

import {
  ELEMENTS,
  implicitHydrogens,
  isElement,
  valenceExceeded,
} from './elements.mjs';

export const DEFAULT_BOND_LENGTH = 1;

export function createMolecule() {
  return { atoms: [], bonds: [], nextId: 1 };
}

export function cloneMolecule(mol) {
  return {
    atoms: mol.atoms.map((atom) => ({ ...atom })),
    bonds: mol.bonds.map((bond) => ({ ...bond })),
    nextId: mol.nextId,
  };
}

export function isEmpty(mol) {
  return !mol || mol.atoms.length === 0;
}

export function findAtom(mol, id) {
  return mol.atoms.find((atom) => atom.id === id) || null;
}

export function addAtom(mol, input) {
  const atom = {
    id: mol.nextId,
    el: input.el && isElement(input.el) ? input.el : 'C',
    x: Number.isFinite(input.x) ? input.x : 0,
    y: Number.isFinite(input.y) ? input.y : 0,
    charge: input.charge || 0,
  };
  if (input.h !== undefined && input.h !== null) atom.h = input.h;
  if (input.isotope) atom.isotope = input.isotope;
  return {
    molecule: { atoms: mol.atoms.concat([atom]), bonds: mol.bonds, nextId: mol.nextId + 1 },
    atom,
  };
}

export function findBondBetween(mol, a, b) {
  return mol.bonds.find(
    (bond) => (bond.a === a && bond.b === b) || (bond.a === b && bond.b === a),
  ) || null;
}

export function addBond(mol, a, b, order) {
  if (a === b) return null;
  if (findBondBetween(mol, a, b)) return null;
  const bond = {
    id: mol.nextId,
    a,
    b,
    order: order === 2 || order === 3 ? order : 1,
  };
  return {
    molecule: { atoms: mol.atoms, bonds: mol.bonds.concat([bond]), nextId: mol.nextId + 1 },
    bond,
  };
}

export function removeBonds(mol, bondIds) {
  const drop = new Set(bondIds);
  if (!drop.size) return mol;
  return { ...mol, bonds: mol.bonds.filter((bond) => !drop.has(bond.id)) };
}

export function removeAtoms(mol, atomIds) {
  const drop = new Set(atomIds);
  if (!drop.size) return mol;
  return {
    atoms: mol.atoms.filter((atom) => !drop.has(atom.id)),
    bonds: mol.bonds.filter((bond) => !drop.has(bond.a) && !drop.has(bond.b)),
    nextId: mol.nextId,
  };
}

/** Atom id -> sorted list of { bondId, atomId, order }. */
export function adjacency(mol) {
  const map = new Map();
  for (const atom of mol.atoms) map.set(atom.id, []);
  for (const bond of mol.bonds) {
    if (!map.has(bond.a) || !map.has(bond.b)) continue;
    map.get(bond.a).push({ bondId: bond.id, atomId: bond.b, order: bond.order });
    map.get(bond.b).push({ bondId: bond.id, atomId: bond.a, order: bond.order });
  }
  return map;
}

export function bondOrderSum(atom, adj) {
  const links = adj.get(atom.id) || [];
  return links.reduce((sum, link) => sum + link.order, 0);
}

/** Hydrogen count used for display, formula and SMILES. */
export function hydrogenCount(atom, adj) {
  if (typeof atom.h === 'number') return atom.h;
  if (atom.el === 'H') return 0;
  return implicitHydrogens(atom.el, atom.charge, bondOrderSum(atom, adj));
}

export function hydrogens(mol, adj) {
  const map = new Map();
  for (const atom of mol.atoms) map.set(atom.id, hydrogenCount(atom, adj || adjacency(mol)));
  return map;
}

/** Atom id -> { degree, heavyDegree } using the current bond set. */
export function connectivity(mol) {
  const map = new Map();
  for (const atom of mol.atoms) map.set(atom.id, { degree: 0, heavyDegree: 0, orderSum: 0 });
  for (const bond of mol.bonds) {
    const a = map.get(bond.a);
    const b = map.get(bond.b);
    if (!a || !b) continue;
    a.degree += 1;
    b.degree += 1;
    a.heavyDegree += 1;
    b.heavyDegree += 1;
    a.orderSum += bond.order;
    b.orderSum += bond.order;
  }
  return map;
}

/** Number of connected components over atoms (isolated atoms count). */
export function componentCount(mol) {
  const seen = new Set();
  let count = 0;
  const adj = adjacency(mol);
  for (const atom of mol.atoms) {
    if (seen.has(atom.id)) continue;
    count += 1;
    const stack = [atom.id];
    seen.add(atom.id);
    while (stack.length) {
      const id = stack.pop();
      for (const link of adj.get(id) || []) {
        if (!seen.has(link.atomId)) {
          seen.add(link.atomId);
          stack.push(link.atomId);
        }
      }
    }
  }
  return count;
}

/** Cyclomatic number: bonds - atoms + components. */
export function ringCount(mol) {
  if (!mol.atoms.length) return 0;
  return Math.max(0, mol.bonds.length - mol.atoms.length + componentCount(mol));
}

export function formulaCounts(mol, adj) {
  const links = adj || adjacency(mol);
  const counts = new Map();
  for (const atom of mol.atoms) {
    counts.set(atom.el, (counts.get(atom.el) || 0) + 1);
    const h = hydrogenCount(atom, links);
    if (h > 0) counts.set('H', (counts.get('H') || 0) + h);
  }
  return counts;
}

const HILL_ORDER = ['C', 'H'];

/** Hill-order molecular formula, e.g. C9H8O4. */
export function hillFormula(counts) {
  const keys = [...counts.keys()].filter((key) => counts.get(key) > 0);
  const ordered = [];
  for (const lead of HILL_ORDER) {
    if (counts.has(lead)) ordered.push(lead);
  }
  const rest = keys.filter((key) => !HILL_ORDER.includes(key)).sort();
  const list = counts.has('C') ? ordered.concat(rest) : keys.sort();
  return list
    .map((key) => key + (counts.get(key) > 1 ? String(counts.get(key)) : ''))
    .join('');
}

export function molecularMass(mol, monoisotopic) {
  const adj = adjacency(mol);
  let total = 0;
  for (const atom of mol.atoms) {
    const info = ELEMENTS[atom.el];
    if (!info) continue;
    total += monoisotopic ? info.mono : info.mass;
    total += hydrogenCount(atom, adj) * (monoisotopic ? 1.007825 : 1.008);
  }
  return total;
}

/** H-bond donors (N-H, O-H) and acceptors (N, O) after Lipinski. */
export function hydrogenBondCounts(mol, adj) {
  const links = adj || adjacency(mol);
  let donors = 0;
  let acceptors = 0;
  for (const atom of mol.atoms) {
    if (atom.el === 'N' || atom.el === 'O') {
      acceptors += 1;
      donors += hydrogenCount(atom, links);
    }
  }
  return { donors, acceptors };
}

/**
 * Single acyclic bonds between two heavy atoms that each continue the chain,
 * excluding amide C-N bonds. `ringBonds` is a Set of bond ids.
 */
export function rotatableBondCount(mol, ringBonds) {
  const adj = adjacency(mol);
  let total = 0;
  for (const bond of mol.bonds) {
    if (bond.order !== 1) continue;
    if (ringBonds && ringBonds.has(bond.id)) continue;
    const a = findAtom(mol, bond.a);
    const b = findAtom(mol, bond.b);
    if (!a || !b) continue;
    if (a.el === 'H' || b.el === 'H') continue;
    const aLinks = adj.get(a.id) || [];
    const bLinks = adj.get(b.id) || [];
    if (aLinks.length < 2 || bLinks.length < 2) continue;
    const amide = isAmideBond(mol, a, b, adj);
    if (amide) continue;
    total += 1;
  }
  return total;
}

function isAmideBond(mol, a, b, adj) {
  const candidates = a.el === 'N' ? [a, b] : b.el === 'N' ? [b, a] : [];
  if (!candidates.length) return false;
  const nitrogen = candidates[0];
  const carbonyl = candidates[1];
  if (carbonyl.el !== 'C') return false;
  return (adj.get(carbonyl.id) || []).some((link) => {
    if (link.order !== 2) return false;
    const other = findAtom(mol, link.atomId);
    return other && other.el === 'O';
  });
}

/** Atoms whose bond-order sum exceeds every known valence. */
export function valenceIssues(mol) {
  const adj = adjacency(mol);
  const issues = [];
  for (const atom of mol.atoms) {
    const sum = bondOrderSum(atom, adj);
    if (valenceExceeded(atom.el, atom.charge, sum)) {
      issues.push({ atomId: atom.id, el: atom.el, charge: atom.charge, orderSum: sum });
    }
  }
  return issues;
}

function hashText(text) {
  // FNV-1a, 32 bit: short stable labels keep refinement O(atoms) in memory.
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = (hash + ((hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24))) >>> 0;
  }
  return hash.toString(36);
}

/**
 * Weisfeiler-Lehman graph fingerprint. Used to compare molecules without a
 * full isomorphism search (round-trip tests, duplicate detection).
 */
export function moleculeInvariant(mol) {
  const adj = adjacency(mol);
  let labels = new Map();
  for (const atom of mol.atoms) {
    labels.set(atom.id, atom.el + '|' + atom.charge + '|' + hydrogenCount(atom, adj));
  }
  for (let round = 0; round < mol.atoms.length; round += 1) {
    const next = new Map();
    for (const atom of mol.atoms) {
      const around = (adj.get(atom.id) || [])
        .map((link) => labels.get(link.atomId) + ':' + link.order)
        .sort()
        .join(',');
      next.set(atom.id, hashText(labels.get(atom.id) + '(' + around + ')'));
    }
    labels = next;
  }
  return [...labels.values()].sort().join(';');
}

/** Bounding box of the atom coordinates, or null for an empty molecule. */
export function bounds(mol) {
  if (!mol.atoms.length) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const atom of mol.atoms) {
    minX = Math.min(minX, atom.x);
    minY = Math.min(minY, atom.y);
    maxX = Math.max(maxX, atom.x);
    maxY = Math.max(maxY, atom.y);
  }
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
}

export function centroid(mol) {
  if (!mol.atoms.length) return { x: 0, y: 0 };
  let x = 0;
  let y = 0;
  for (const atom of mol.atoms) {
    x += atom.x;
    y += atom.y;
  }
  return { x: x / mol.atoms.length, y: y / mol.atoms.length };
}

export function translate(mol, dx, dy) {
  return {
    ...mol,
    atoms: mol.atoms.map((atom) => ({ ...atom, x: atom.x + dx, y: atom.y + dy })),
  };
}
