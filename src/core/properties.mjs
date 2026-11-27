/** Aggregated descriptor values shown in the property panel and used in exports. */

import {
  adjacency,
  bondOrderSum,
  formulaCounts,
  hillFormula,
  hydrogenBondCounts,
  hydrogenCount,
  molecularMass,
  ringCount,
  rotatableBondCount,
  valenceIssues,
  componentCount,
} from './model.mjs';
import { perceiveRings } from './rings.mjs';

export function moleculeStats(mol) {
  const adj = adjacency(mol);
  const rings = perceiveRings(mol);
  const counts = formulaCounts(mol, adj);
  const hydrogenBonds = hydrogenBondCounts(mol, adj);
  let charge = 0;
  let heavyAtoms = 0;
  for (const atom of mol.atoms) {
    charge += atom.charge || 0;
    if (atom.el !== 'H') heavyAtoms += 1;
  }
  const issues = valenceIssues(mol);
  return {
    formula: hillFormula(counts),
    counts,
    molecularWeight: molecularMass(mol, false),
    exactMass: molecularMass(mol, true),
    atoms: mol.atoms.length,
    heavyAtoms,
    bonds: mol.bonds.length,
    components: componentCount(mol),
    rings: ringCount(mol),
    ringSizes: rings.rings.map((cycle) => cycle.length).sort((a, b) => a - b),
    ringAtoms: rings.ringAtoms.size,
    ringBonds: rings.ringBonds,
    rotatableBonds: rotatableBondCount(mol, rings.ringBonds),
    donors: hydrogenBonds.donors,
    acceptors: hydrogenBonds.acceptors,
    charge,
    issues,
  };
}

/** Per-atom hydrogen counts, for drawing labels and exports. */
export function hydrogenMap(mol) {
  const adj = adjacency(mol);
  const map = new Map();
  for (const atom of mol.atoms) map.set(atom.id, hydrogenCount(atom, adj));
  return map;
}

/** Total bond-order sum at one atom, for symbol annotations. */
export function atomOrderSum(mol, atomId) {
  const atom = mol.atoms.find((entry) => entry.id === atomId);
  if (!atom) return 0;
  return bondOrderSum(atom, adjacency(mol));
}

/** Plain-text summary that can be pasted into a chat prompt for an agent. */
export function moleculeBrief(mol, name) {
  const stats = moleculeStats(mol);
  const lines = [];
  if (name) lines.push(`Name: ${name}`);
  lines.push(`Formula: ${stats.formula}`);
  lines.push(`Molecular weight: ${stats.molecularWeight.toFixed(2)} g/mol`);
  lines.push(
    `Heavy atoms: ${stats.heavyAtoms}, bonds: ${stats.bonds}, rings: ${stats.rings}` +
      (stats.ringSizes.length ? ` (${stats.ringSizes.join(', ')} atoms)` : ''),
  );
  lines.push(
    `H-bond donors: ${stats.donors}, acceptors: ${stats.acceptors}, formal charge: ${stats.charge}`,
  );
  if (stats.issues.length) {
    lines.push(`Valence warnings: ${stats.issues.length} atom(s) exceed their valence`);
  }
  return lines.join('\n');
}
