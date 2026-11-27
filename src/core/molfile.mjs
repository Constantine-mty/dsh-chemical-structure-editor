/**
 * MDL molfile (V2000) reading and writing.
 *
 * Coordinates are stored in Angstrom in a molfile and in bond-length units in
 * the editor, so writing scales by `ANGSTROM_PER_BOND` and reading divides by
 * it. Wedge/hash stereo columns are written as 0 and ignored on input: the
 * editor does not model stereochemistry.
 */

import { addAtom, addBond, createMolecule } from './model.mjs';

export const ANGSTROM_PER_BOND = 1.5;

function pad(value, width) {
  const text = String(value);
  return text.length >= width ? text : ' '.repeat(width - text.length) + text;
}

function fixed(value, width, decimals) {
  const text = Number(value).toFixed(decimals);
  return text.length >= width ? text : ' '.repeat(width - text.length) + text;
}

/** Serialise one molecule as a single V2000 record. */
export function writeMolfile(mol, name) {
  const lines = [];
  lines.push((name || 'Molecule').slice(0, 80));
  lines.push('  dsh-chemical-structure-editor 2D');
  lines.push('');
  lines.push(
    pad(mol.atoms.length, 3) + pad(mol.bonds.length, 3) +
      '  0  0  0  0  0  0  0  0  0999 V2000',
  );
  for (const atom of mol.atoms) {
    lines.push(
      fixed(atom.x * ANGSTROM_PER_BOND, 10, 4) +
        fixed(atom.y * ANGSTROM_PER_BOND, 10, 4) +
        fixed(0, 10, 4) +
        ' ' + atom.el.padEnd(3) + ' 0  0  0  0  0  0  0  0  0  0  0  0',
    );
  }
  const index = new Map(mol.atoms.map((atom, position) => [atom.id, position + 1]));
  for (const bond of mol.bonds) {
    lines.push(
      pad(index.get(bond.a) || 1, 3) + pad(index.get(bond.b) || 1, 3) + pad(bond.order, 3) +
        '  0  0  0  0',
    );
  }
  const charged = mol.atoms.filter((atom) => atom.charge);
  for (let start = 0; start < charged.length; start += 8) {
    const group = charged.slice(start, start + 8);
    let line = 'M  CHG' + pad(group.length, 3);
    for (const atom of group) line += pad(index.get(atom.id), 4) + pad(atom.charge, 4);
    lines.push(line);
  }
  const isotopic = mol.atoms.filter((atom) => atom.isotope);
  for (let start = 0; start < isotopic.length; start += 8) {
    const group = isotopic.slice(start, start + 8);
    let line = 'M  ISO' + pad(group.length, 3);
    for (const atom of group) line += pad(index.get(atom.id), 4) + pad(atom.isotope, 4);
    lines.push(line);
  }
  lines.push('M  END');
  return lines.join('\n') + '\n';
}

/**
 * Read the first V2000 record of a molfile/SDF text. Coordinates are divided
 * by `ANGSTROM_PER_BOND`; bond order 4 ("aromatic") becomes a single bond.
 */
export function readMolfile(text) {
  const source = String(text == null ? '' : text).replace(/\r\n?/g, '\n');
  if (!source.trim()) throw new Error('The molfile is empty');
  const allLines = source.split('\n');
  const recordEnd = allLines.findIndex((line) => line.trim().startsWith('$$$$'));
  const lines = recordEnd >= 0 ? allLines.slice(0, recordEnd) : allLines;

  let countsIndex = -1;
  for (let index = 0; index < Math.min(lines.length, 10); index += 1) {
    if (lines[index].includes('V2000')) {
      countsIndex = index;
      break;
    }
  }
  if (countsIndex < 0) {
    if (lines[0] && lines[0].includes('V3000')) throw new Error('V3000 molfiles are not supported');
    throw new Error('Not a V2000 molfile: no counts line found');
  }

  const counts = lines[countsIndex];
  const atomCount = parseInt(counts.slice(0, 3), 10);
  const bondCount = parseInt(counts.slice(3, 6), 10);
  if (!Number.isFinite(atomCount) || atomCount <= 0) throw new Error('The molfile declares no atoms');

  let mol = createMolecule();
  const indexToId = [];
  for (let offset = 0; offset < atomCount; offset += 1) {
    const line = lines[countsIndex + 1 + offset];
    if (!line) throw new Error('The molfile ends inside its atom block');
    const x = parseFloat(line.slice(0, 10));
    const y = parseFloat(line.slice(10, 20));
    const el = line.slice(31, 34).trim() || 'C';
    const result = addAtom(mol, {
      el,
      x: (Number.isFinite(x) ? x : 0) / ANGSTROM_PER_BOND,
      y: (Number.isFinite(y) ? y : 0) / ANGSTROM_PER_BOND,
    });
    mol = result.molecule;
    // V2000 carries small charges in the atom block; M  CHG overrides it later.
    const chargeCode = parseInt(line.slice(36, 39), 10);
    const chargeByCode = { 1: 3, 2: 2, 3: 1, 5: -1, 6: -2, 7: -3 };
    if (chargeByCode[chargeCode]) result.atom.charge = chargeByCode[chargeCode];
    indexToId.push(result.atom.id);
  }

  for (let offset = 0; offset < bondCount; offset += 1) {
    const line = lines[countsIndex + 1 + atomCount + offset];
    if (!line) throw new Error('The molfile ends inside its bond block');
    const a = parseInt(line.slice(0, 3), 10);
    const b = parseInt(line.slice(3, 6), 10);
    const order = parseInt(line.slice(6, 9), 10);
    const from = indexToId[a - 1];
    const to = indexToId[b - 1];
    if (from === undefined || to === undefined) continue;
    const result = addBond(mol, from, to, order === 4 ? 1 : order);
    if (result) mol = result.molecule;
  }

  for (let offset = countsIndex + 1 + atomCount + bondCount; offset < lines.length; offset += 1) {
    const line = lines[offset];
    if (!line) continue;
    if (line.startsWith('M  CHG')) {
      const count = parseInt(line.slice(6, 9), 10);
      for (let entry = 0; entry < count; entry += 1) {
        const atomIndex = parseInt(line.slice(9 + entry * 8, 13 + entry * 8), 10);
        const charge = parseInt(line.slice(13 + entry * 8, 17 + entry * 8), 10);
        const id = indexToId[atomIndex - 1];
        const atom = mol.atoms.find((entryAtom) => entryAtom.id === id);
        if (atom) atom.charge = charge;
      }
    }
    if (line.startsWith('M  ISO')) {
      const count = parseInt(line.slice(6, 9), 10);
      for (let entry = 0; entry < count; entry += 1) {
        const atomIndex = parseInt(line.slice(9 + entry * 8, 13 + entry * 8), 10);
        const isotope = parseInt(line.slice(13 + entry * 8, 17 + entry * 8), 10);
        const id = indexToId[atomIndex - 1];
        const atom = mol.atoms.find((entryAtom) => entryAtom.id === id);
        if (atom && isotope > 0) atom.isotope = isotope;
      }
    }
    if (line.startsWith('M  END')) break;
  }
  return { molecule: mol };
}
