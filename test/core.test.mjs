import assert from 'node:assert/strict';

import { parseSmiles, writeSmiles } from '../src/core/smiles.mjs';
import { readMolfile, writeMolfile } from '../src/core/molfile.mjs';
import { layoutMolecule, crowdingScore } from '../src/core/layout.mjs';
import {
  moleculeInvariant,
  hillFormula,
  formulaCounts,
  adjacency,
  molecularMass,
  ringCount,
  hydrogenBondCounts,
  rotatableBondCount,
} from '../src/core/model.mjs';
import { perceiveRings } from '../src/core/rings.mjs';
import { moleculeStats } from '../src/core/properties.mjs';

let passed = 0;
const failures = [];

function test(name, fn) {
  try {
    fn();
    passed += 1;
  } catch (error) {
    failures.push({ name, error });
  }
}

function parse(smiles) {
  return parseSmiles(smiles).molecule;
}

function bondOrders(mol) {
  return mol.bonds.map((bond) => bond.order).sort();
}

const EXAMPLES = {
  benzene: 'c1ccccc1',
  naphthalene: 'c1ccc2ccccc2c1',
  pyridine: 'n1ccccc1',
  pyrrole: 'c1cc[nH]c1',
  furan: 'c1ccoc1',
  caffeine: 'Cn1c(=O)c2c(ncn2C)n(C)c1=O',
  aspirin: 'CC(=O)Oc1ccccc1C(=O)O',
  paracetamol: 'CC(=O)Nc1ccc(O)cc1',
  ibuprofen: 'CC(C)Cc1ccc(cc1)C(C)C(=O)O',
  nicotine: 'CN1CCCC1c1cccnc1',
  glucose: 'OCC1OC(O)C(O)C(O)C1O',
  sulfonate: 'CCS(=O)(=O)[O-]',
  biphenyl: 'c1ccc(cc1)-c1ccccc1',
  indole: 'c1ccc2[nH]ccc2c1',
  steroid: 'CC12CCC3C(C1CCC2O)CCC4=CC(=O)CCC34C',
  spiro: 'C1CCC2(CC1)CCCC2',
  ammonium: '[NH4+]',
  zwitterion: '[NH3+]CC(=O)[O-]',
};

test('benzene parses as Kekule', () => {
  const mol = parse(EXAMPLES.benzene);
  assert.equal(mol.atoms.length, 6);
  assert.equal(mol.bonds.length, 6);
  assert.deepEqual(bondOrders(mol), [1, 1, 1, 2, 2, 2]);
  assert.equal(hillFormula(formulaCounts(mol)), 'C6H6');
  assert.equal(moleculeStats(mol).rings, 1);
});

test('naphthalene has two fused six-membered rings', () => {
  const mol = parse(EXAMPLES.naphthalene);
  const rings = perceiveRings(mol);
  assert.equal(rings.rings.length, 2);
  assert.deepEqual(rings.rings.map((ring) => ring.length).sort(), [6, 6]);
  assert.equal(moleculeStats(mol).rings, 2);
  assert.equal(hillFormula(formulaCounts(mol)), 'C10H8');
});

test('heteroaromatics keep their hydrogen counts', () => {
  assert.equal(hillFormula(formulaCounts(parse(EXAMPLES.pyridine))), 'C5H5N');
  assert.equal(hillFormula(formulaCounts(parse(EXAMPLES.pyrrole))), 'C4H5N');
  assert.equal(hillFormula(formulaCounts(parse(EXAMPLES.furan))), 'C4H4O');
});

test('drug-like formulas and masses', () => {
  const caffeine = moleculeStats(parse(EXAMPLES.caffeine));
  assert.equal(caffeine.formula, 'C8H10N4O2');
  assert.ok(Math.abs(caffeine.molecularWeight - 194.19) < 0.05);
  assert.equal(caffeine.rings, 2);
  assert.deepEqual(caffeine.ringSizes, [5, 6]);

  const aspirin = moleculeStats(parse(EXAMPLES.aspirin));
  assert.equal(aspirin.formula, 'C9H8O4');
  assert.ok(Math.abs(aspirin.molecularWeight - 180.16) < 0.05);
  assert.ok(Math.abs(aspirin.exactMass - 180.042) < 0.01);
  assert.equal(aspirin.donors, 1);
  assert.equal(aspirin.acceptors, 4);

  const paracetamol = moleculeStats(parse(EXAMPLES.paracetamol));
  assert.equal(paracetamol.formula, 'C8H9NO2');
  assert.equal(paracetamol.donors, 2);

  const ibuprofen = moleculeStats(parse(EXAMPLES.ibuprofen));
  assert.equal(ibuprofen.formula, 'C13H18O2');
  assert.ok(Math.abs(ibuprofen.molecularWeight - 206.28) < 0.05);
});

test('charges from bracket atoms reach the formula', () => {
  const ammonium = parse(EXAMPLES.ammonium);
  assert.equal(hillFormula(formulaCounts(ammonium)), 'H4N');
  assert.equal(moleculeStats(ammonium).charge, 1);
  const sulfonate = parse(EXAMPLES.sulfonate);
  assert.equal(moleculeStats(sulfonate).charge, -1);
  assert.equal(hillFormula(formulaCounts(sulfonate)), 'C2H5O3S');
});

test('rotatable bonds skip rings and amides', () => {
  const aspirin = parse(EXAMPLES.aspirin);
  const rings = perceiveRings(aspirin);
  assert.equal(rotatableBondCount(aspirin, rings.ringBonds), 3);
  const benzene = parse(EXAMPLES.benzene);
  assert.equal(rotatableBondCount(benzene, perceiveRings(benzene).ringBonds), 0);
});

test('hydrogen bond donors and acceptors', () => {
  const aspirin = parse(EXAMPLES.aspirin);
  const counts = hydrogenBondCounts(aspirin, adjacency(aspirin));
  assert.equal(counts.donors, 1);
  assert.equal(counts.acceptors, 4);
});

test('molfile round trip preserves the structure', () => {
  for (const [name, smiles] of Object.entries(EXAMPLES)) {
    const mol = layoutMolecule(parse(smiles));
    const text = writeMolfile(mol, name);
    assert.ok(text.includes('V2000'), name + ' header');
    const back = readMolfile(text).molecule;
    assert.equal(moleculeInvariant(back), moleculeInvariant(mol), name + ' invariant');
    assert.ok(Math.abs(back.atoms[0].x - mol.atoms[0].x) < 1e-3, name + ' coordinates');
  }
});

test('smiles round trip preserves the structure', () => {
  for (const [name, smiles] of Object.entries(EXAMPLES)) {
    const mol = parse(smiles);
    const written = writeSmiles(mol);
    const back = parse(written);
    assert.equal(moleculeInvariant(back), moleculeInvariant(mol), name + ': ' + written);
    assert.equal(
      hillFormula(formulaCounts(back)),
      hillFormula(formulaCounts(mol)),
      name + ' formula',
    );
  }
});

test('smiles writer handles rings with bond orders', () => {
  const mol = parse('C1=CC=CC=C1');
  const text = writeSmiles(mol);
  assert.equal(hillFormula(formulaCounts(parse(text))), 'C6H6');
  assert.equal(moleculeInvariant(parse(text)), moleculeInvariant(mol));
});

test('layout gives unit bonds and no crowding', () => {
  for (const [name, smiles] of Object.entries(EXAMPLES)) {
    const mol = layoutMolecule(parse(smiles));
    for (const bond of mol.bonds) {
      const a = mol.atoms.find((atom) => atom.id === bond.a);
      const b = mol.atoms.find((atom) => atom.id === bond.b);
      const length = Math.hypot(a.x - b.x, a.y - b.y);
      assert.ok(length > 0.82 && length < 1.18, `${name} bond ${length.toFixed(2)}`);
    }
    if (mol.atoms.length > 2) {
      const worst = crowdingScore(mol);
      assert.ok(worst > 0.5, `${name} crowding ${worst.toFixed(2)}`);
    }
    for (const atom of mol.atoms) {
      assert.ok(Number.isFinite(atom.x) && Number.isFinite(atom.y), name + ' finite');
    }
  }
});

test('layout keeps ring polygons regular', () => {
  for (const smiles of ['c1ccccc1', 'c1ccc2ccccc2c1', 'c1cc[nH]c1', 'C1CCCCC1']) {
    const mol = layoutMolecule(parse(smiles));
    const rings = perceiveRings(mol);
    for (const ring of rings.rings) {
      for (let index = 0; index < ring.length; index += 1) {
        const a = mol.atoms.find((atom) => atom.id === ring[index]);
        const b = mol.atoms.find((atom) => atom.id === ring[(index + 1) % ring.length]);
        const length = Math.hypot(a.x - b.x, a.y - b.y);
        assert.ok(Math.abs(length - 1) < 0.2, `${smiles} ring bond ${length.toFixed(2)}`);
      }
    }
  }
});

test('consecutive ring digits are separate closures', () => {
  const mol = parse('CC12CCC3C(C1CCC2O)CCC4=CC(=O)CCC34C');
  assert.equal(mol.atoms.length, 21);
  const written = writeSmiles(mol);
  assert.equal(moleculeInvariant(parse(written)), moleculeInvariant(mol));
});

test('invalid smiles throws with a position', () => {
  for (const bad of ['c1cc', 'C((', 'Q', 'C1CC2']) {
    assert.throws(() => parseSmiles(bad), /./, bad);
  }
});

test('ring count matches the cyclomatic number', () => {
  for (const [name, smiles] of Object.entries(EXAMPLES)) {
    const mol = parse(smiles);
    assert.equal(ringCount(mol), perceiveRings(mol).rings.length, name);
  }
});

test('empty molecule is handled', () => {
  assert.equal(writeSmiles({ atoms: [], bonds: [], nextId: 1 }), '');
  assert.equal(layoutMolecule({ atoms: [], bonds: [], nextId: 1 }).atoms.length, 0);
});

test('single atom lays out at the origin', () => {
  const mol = layoutMolecule(parse('C'));
  assert.equal(mol.atoms[0].x, 0);
  assert.equal(mol.atoms[0].y, 0);
});

test('mass uses element masses', () => {
  const water = parse('O');
  assert.equal(hillFormula(formulaCounts(water)), 'H2O');
  assert.ok(Math.abs(molecularMass(water) - 18.015) < 0.01);
});

if (failures.length) {
  for (const failure of failures) {
    console.error('FAIL ' + failure.name);
    console.error('  ' + (failure.error && failure.error.stack ? failure.error.stack.split('\n').slice(0, 4).join('\n  ') : failure.error));
  }
  console.error(`\n${passed} passed, ${failures.length} failed`);
  process.exit(1);
}
console.log(`core: ${passed} tests passed`);
