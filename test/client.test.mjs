import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  createMolecule,
  moleculeInvariant,
  ringCount,
  hillFormula,
  formulaCounts,
} from '../src/core/model.mjs';
import { parseSmiles, writeSmiles } from '../src/core/smiles.mjs';
import { parseSmiles as parse } from '../src/core/smiles.mjs';
import { writeMolfile } from '../src/core/molfile.mjs';
import { elementColor } from '../src/core/elements.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');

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

/* --- minimal React and module loader stubs -------------------------------- */

function createElement(type, props, ...children) {
  return {
    type,
    props: props || {},
    children: children.flat(Infinity).filter((child) => child !== null && child !== undefined && child !== false),
  };
}

const React = {
  createElement,
  Fragment: 'Fragment',
  useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
  useEffect: () => {},
  useRef: (initial) => ({ current: initial }),
  useMemo: (factory) => factory(),
  useCallback: (fn) => fn,
};

let definition = null;
globalThis.window = {
  __ModuleLoader__: {
    load(def) {
      definition = def;
    },
  },
};
globalThis.__CSE_TEST__ = {};
const source = readFileSync(join(root, 'client.js'), 'utf8');
new Function(source)();
assert.ok(definition, 'the client module registers itself with the loader');
assert.equal(definition.id, 'dsh-chemical-structure-editor');

const requireStub = (name) => {
  if (name === 'react') return React;
  throw new Error('unexpected module ' + name);
};
const plugin = definition.factory(requireStub);
const api = globalThis.__CSE_TEST__;

function walk(node, visit) {
  if (!node) return;
  if (Array.isArray(node)) {
    for (const child of node) walk(child, visit);
    return;
  }
  if (typeof node === 'object' && node.type !== undefined) {
    visit(node);
    for (const child of node.children || []) walk(child, visit);
  }
}

function collect(node, type) {
  const found = [];
  walk(node, (element) => {
    if (element.type === type) found.push(element);
  });
  return found;
}

function textOf(element) {
  return (element.children || []).map((child) => (typeof child === 'string' ? child : textOf(child))).join('');
}

/* --- tests ---------------------------------------------------------------- */

test('client module exports an apply and injects slots and locale', () => {
  assert.equal(typeof plugin.apply, 'function');
  assert.ok(plugin.inject.includes('slots'));
  assert.ok(plugin.inject.includes('locale'));
});

test('apply registers one rail entry and one main panel', () => {
  const registrations = [];
  const effects = [];
  const locales = [];
  const ctx = {
    effect(fn) {
      const dispose = fn();
      effects.push(dispose);
      return dispose;
    },
    locale: {
      register(namespace, dictionary) {
        locales.push({ namespace, dictionary });
        return () => {};
      },
      subscribe: () => () => {},
      getLocale: () => ({ active: 'en' }),
    },
    slots: {
      register(options, component) {
        registrations.push({ options, component });
        return () => {};
      },
      inject: () => () => {},
    },
    inject(names, callback) {
      callback({ effect: (fn) => fn(), layout: { selectPanel() {} } });
    },
    get: () => undefined,
  };
  plugin.apply(ctx);
  assert.equal(locales.length, 1);
  assert.equal(locales[0].namespace, 'chemical-structure-editor');
  const rail = registrations.find((entry) => entry.options.name === 'sidebar.panellist');
  const main = registrations.find((entry) => entry.options.name === 'main');
  assert.ok(rail, 'rail entry registered');
  assert.ok(main, 'main panel registered');
  assert.equal(rail.options.id, api.panelId);
  assert.equal(main.options.key, api.panelId);
  assert.equal(typeof rail.options.label, 'function');
  assert.equal(rail.options.label(), 'Chemical structure editor');
  assert.equal(rail.component, api.components.RailGlyph);
  assert.equal(main.component, api.components.EditorPage);
  for (const dispose of effects) if (typeof dispose === 'function') dispose();
});

test('the page and every inspector tab render', () => {
  api.setLocale('en');
  const page = api.components.EditorPage();
  assert.equal(page.type, 'div');
  const headings = collect(page, 'h1').map(textOf);
  assert.ok(headings.includes('Chemical structure editor'));

  const aspirin = parse('CC(=O)Oc1ccccc1C(=O)O').molecule;
  const stats = api.moleculeStats(aspirin);
  const properties = api.components.PropertiesTab({ molecule: aspirin, stats, onCopyPrompt() {} });
  assert.ok(textOf(properties).includes('C9H8O4'));
  assert.ok(textOf(properties).includes('180.16'));

  const inputs = collect(page, 'input');
  assert.ok(
    inputs.some((input) => input.props.placeholder === api.t('quickPlaceholder')),
    'the quick SMILES input is on the page',
  );

  const structure = api.components.StructureTab({
    molecule: aspirin,
    smiles: writeSmiles(aspirin),
    hasAtoms: true,
    importText: '',
    setImportText() {},
    importError: '',
    onImport() {},
    onCopy() {},
    onCopySmiles() {},
    onCopyMol() {},
    onDownloadMol() {},
    onDownloadSvg() {},
    onCopyPrompt() {},
  });
  assert.ok(textOf(structure).includes(writeSmiles(aspirin)));

  const library = api.components.LibraryTab({
    molecule: aspirin,
    library: [{ id: 'x', name: 'Aspirin copy', molecule: aspirin, updatedAt: 0 }],
    hasAtoms: true,
    onSave() {},
    onLoadExample() {},
    onOpenSaved() {},
    onDeleteSaved() {},
  });
  const libraryText = textOf(library);
  assert.ok(libraryText.includes('Aspirin copy'));
  assert.ok(libraryText.includes('Benzene'));
  assert.ok(libraryText.includes('Atorvastatin'), 'expanded library');
  assert.ok(libraryText.includes(api.t('groupDrugs')));
  assert.ok(libraryText.includes(api.t('groupBasics')));
  assert.ok(libraryText.includes(api.t('groupNatural')));
});

test('the canvas renders its empty state and toolbar', () => {
  const canvas = api.components.StructureCanvas({
    molecule: createMolecule(),
    view: { scale: 38, panX: 0, panY: 0 },
    setView() {},
    tool: 'draw',
    element: 'C',
    bondOrder: 1,
    ringKey: 'benzene',
    selection: [],
    setSelection() {},
    onCommit() {},
    fitToken: 0,
  });
  assert.equal(canvas.type, 'div');
  assert.ok(textOf(canvas).includes('Nothing drawn yet'));
});

test('element label colors differ per theme and stay readable', () => {
  const light = elementColor('O', 'light');
  const dark = elementColor('O', 'dark');
  assert.notEqual(light, dark);
  for (const scheme of ['light', 'dark']) {
    for (const symbol of ['C', 'N', 'O', 'S', 'P', 'Cl', 'Br', 'I']) {
      assert.match(elementColor(symbol, scheme), /^#[0-9a-f]{6}$/i, symbol + ' ' + scheme);
    }
  }
});

test('import reports dropped stereochemistry', () => {
  assert.equal(api.parseAny('CCO').stereoDropped, false);
  assert.equal(api.parseAny('[C@@H](C)(O)F').stereoDropped, true);
  assert.equal(api.parseAny('C/C=C/C').stereoDropped, true);
  const molfile =
    'stereo\n  test\n\n  2  1  0  0  0  0  0  0  0  0999 V2000\n' +
    '    0.0000    0.0000    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0\n' +
    '    1.5000    0.0000    0.0000 O   0  0  0  0  0  0  0  0  0  0  0  0\n' +
    '  1  2  1  1  0  0  0\nM  END\n';
  assert.equal(api.parseAny(molfile).stereoDropped, true);
  assert.equal(api.parseAny(molfile).title, 'stereo');
});

test('fusing a ring where the valence would overflow returns nothing', () => {
  const crowded = api.parseAny('CC(C)(C)C(C)(C)C').molecule;
  const result = api.stampRing(crowded, 'benzene', { bondId: crowded.bonds[0].id, x: 0, y: 0 });
  assert.equal(result, null);
});

test('molfile isotopes and atom-block charges survive a round trip', () => {
  const labelled = parse('[13CH4]').molecule;
  const text = writeMolfile(labelled, 'methane');
  assert.ok(text.includes('M  ISO'));
  const back = api.parseAny(text).molecule;
  assert.equal(back.atoms[0].isotope, 13);

  const charged =
    'charge\n  test\n\n  1  0  0  0  0  0  0  0  0  0999 V2000\n' +
    '    0.0000    0.0000    0.0000 N   0  3  0  0  0  0  0  0  0  0  0  0\nM  END\n';
  const fromBlock = api.parseAny(charged).molecule;
  assert.equal(fromBlock.atoms[0].charge, 1);
});

test('a lone atom stays visible in exports and thumbnails', () => {
  const lone = api.parseAny('C').molecule;
  const svg = api.moleculeSvg(lone);
  assert.ok(svg.includes('>C'), 'exported carbon label');
  assert.ok(svg.includes('H</tspan>'), 'exported methane hydrogens');
  const thumb = api.components.ThumbSvg({ molecule: lone, width: 78, height: 56 });
  assert.ok(collect(thumb, 'circle').length >= 1, 'thumbnail vertex');
});

test('isolated atoms get a label and valence issues get a marker', () => {
  const lone = api.parseAny('C').molecule;
  const scene = api.scene({ molecule: lone, view: { scale: 40, panX: 0, panY: 0 }, width: 300, height: 200 });
  const labels = collect(scene, 'text').map(textOf).join(' ');
  assert.ok(labels.includes('C'), 'carbon label');
  assert.ok(labels.includes('H4'), 'methane hydrogens');

  const bad = api.parseAny('CC').molecule;
  const marked = api.scene({
    molecule: bad,
    view: { scale: 40, panX: 0, panY: 0 },
    width: 300,
    height: 200,
    issues: new Set([bad.atoms[0].id]),
  });
  const warn = collect(marked, 'circle').filter(
    (circle) => circle.props.stroke === 'var(--dsw-alias-state-warn-primary)',
  );
  assert.equal(warn.length, 1);
});

test('the agent prompt carries warnings and stereo notes', () => {
  const molecule = parse('[C@@H](C)(O)F').molecule;
  const prompt = api.agentPrompt(molecule, 'stereo', { stereoDropped: true });
  assert.ok(prompt.includes(api.t('stereoNote')));
  assert.ok(prompt.includes('SMILES: '));
});

test('both locales define the same keys', () => {
  const en = Object.keys(api.dictionary.en).sort();
  const zh = Object.keys(api.dictionary.zh).sort();
  assert.deepEqual(zh, en);
  api.setLocale('zh');
  assert.equal(api.t('title'), '化学结构编辑器');
  api.setLocale('en');
  assert.equal(api.t('title'), 'Chemical structure editor');
});

test('styles reference theme tokens and no literal colors', () => {
  assert.ok(api.styles.includes('--dsw-alias-brand-primary'));
  assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(api.styles), 'no hex colors');
  assert.ok(!/rgb\(|rgba\(/.test(api.styles), 'no rgb colors');
});

test('scene renders one line per bond and labels heteroatoms', () => {
  const benzene = parse('c1ccccc1').molecule;
  const scene = api.scene({ molecule: benzene, view: { scale: 38, panX: 0, panY: 0 }, width: 400, height: 300 });
  // Benzene is drawn in its Kekule form: three single and three double bonds.
  assert.equal(collect(scene, 'line').length, 9);
  assert.equal(collect(scene, 'text').length, 0);

  const pyridine = parse('n1ccccc1').molecule;
  const scene2 = api.scene({ molecule: pyridine, view: { scale: 38, panX: 0, panY: 0 }, width: 400, height: 300 });
  const labels = collect(scene2, 'text').map(textOf);
  assert.ok(labels.includes('N'), 'nitrogen label present');
});

test('double bonds render two parallel lines', () => {
  const ethene = parse('C=C').molecule;
  const scene = api.scene({ molecule: ethene, view: { scale: 38, panX: 0, panY: 0 }, width: 200, height: 160 });
  assert.equal(collect(scene, 'line').length, 2);
});

test('thumbnails render a sized svg', () => {
  const molecule = api.exampleMolecule('caffeine');
  const thumb = api.components.ThumbSvg({ molecule, width: 78, height: 56 });
  assert.equal(thumb.type, 'svg');
  assert.equal(thumb.props.width, 78);
  assert.ok(collect(thumb, 'line').length > 0);
});

test('standalone svg export contains the structure', () => {
  const molecule = parse('CC(=O)Oc1ccccc1C(=O)O').molecule;
  const svg = api.moleculeSvg(molecule);
  assert.ok(svg.startsWith('<svg'));
  assert.ok(svg.includes('</svg>'));
  assert.ok(svg.includes('>O<'), 'oxygen label');
  assert.ok(!svg.includes('undefined'));
});

test('parseAny reads SMILES and molfiles', () => {
  const fromSmiles = api.parseAny('c1ccccc1');
  assert.equal(fromSmiles.kind, 'smiles');
  assert.equal(fromSmiles.molecule.atoms.length, 6);

  const molfile = api.parseAny(
    'benzene\n  test\n\n  6  6  0  0  0  0  0  0  0  0999 V2000\n' +
      '    1.5000    0.0000    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0\n' +
      '    0.7500    1.2990    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0\n' +
      '   -0.7500    1.2990    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0\n' +
      '   -1.5000    0.0000    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0\n' +
      '   -0.7500   -1.2990    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0\n' +
      '    0.7500   -1.2990    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0\n' +
      '  1  2  2  0  0  0  0\n  2  3  1  0  0  0  0\n  3  4  2  0  0  0  0\n' +
      '  4  5  1  0  0  0  0\n  5  6  2  0  0  0  0\n  6  1  1  0  0  0  0\nM  END\n',
  );
  assert.equal(molfile.kind, 'molfile');
  assert.equal(molfile.molecule.atoms.length, 6);
  assert.equal(hillFormula(formulaCounts(molfile.molecule)), 'C6H6');
  assert.throws(() => api.parseAny('C1CC'), /./);
});

test('the svg carries the canvas ref, so pointer coordinates are local', () => {
  const svgRef = { current: null };
  const molecule = api.exampleMolecule('benzene');
  const svg = api.components.StructureSvg({
    svgRef,
    molecule,
    view: { scale: 38, panX: 0, panY: 0 },
    width: 400,
    height: 300,
  });
  assert.equal(svg.type, 'svg');
  assert.equal(svg.props.ref, svgRef);
  assert.equal(svg.props.width, 400);
  assert.equal(svg.props.height, 300);

  const canvas = api.components.StructureCanvas({
    molecule,
    view: { scale: 38, panX: 0, panY: 0 },
    setView() {},
    tool: 'draw',
    element: 'C',
    bondOrder: 1,
    ringKey: 'benzene',
    selection: [],
    setSelection() {},
    onCommit() {},
    fitToken: 0,
  });
  const rendered = collect(canvas, api.components.StructureSvg)[0];
  assert.ok(rendered, 'canvas renders the structure svg');
  assert.ok(rendered.props.svgRef && typeof rendered.props.svgRef === 'object', 'ref is forwarded');
  assert.equal(rendered.props.width, 0, 'starts at zero until measured');
});

test('hit testing finds atoms, bonds and empty space', () => {
  const molecule = api.exampleMolecule('benzene');
  const view = api.fitView(molecule, 640, 460);
  const atom = molecule.atoms[0];
  const screen = {
    x: 640 / 2 + atom.x * view.scale + view.panX,
    y: 460 / 2 - atom.y * view.scale + view.panY,
  };
  const onAtom = api.hitTestMolecule(molecule, view, 640, 460, screen);
  assert.equal(onAtom.kind, 'atom');
  assert.equal(onAtom.id, atom.id);

  const bond = molecule.bonds[0];
  const a = molecule.atoms.find((entry) => entry.id === bond.a);
  const b = molecule.atoms.find((entry) => entry.id === bond.b);
  const middle = {
    x: 640 / 2 + ((a.x + b.x) / 2) * view.scale + view.panX,
    y: 460 / 2 - ((a.y + b.y) / 2) * view.scale + view.panY,
  };
  const onBond = api.hitTestMolecule(molecule, view, 640, 460, middle);
  assert.equal(onBond.kind, 'bond');
  assert.equal(onBond.id, bond.id);

  assert.equal(api.hitTestMolecule(molecule, view, 640, 460, { x: 2, y: 2 }).kind, 'none');
});

test('new atoms snap to 30 degree directions and quarter bonds', () => {
  const point = api.snapNewAtom({ x: 0, y: 0 }, { x: 1.02, y: 0.03 });
  assert.ok(Math.abs(point.x - 1) < 1e-9);
  assert.ok(Math.abs(point.y) < 1e-9);
  const angled = api.snapNewAtom({ x: 0, y: 0 }, { x: 0.02, y: 1.3 });
  assert.ok(Math.abs(Math.hypot(angled.x, angled.y) - 1.25) < 1e-9);
  assert.ok(Math.abs(angled.x) < 1e-9, 'vertical snap');
  assert.ok(Math.abs(angled.y - 1.25) < 1e-9);
  assert.equal(api.snapNewAtom({ x: 2, y: 2 }, { x: 2.01, y: 2.01 }), null);
});

test('projection round-trips and zoom keeps the pointer anchored', () => {
  const molecule = api.exampleMolecule('aspirin');
  const view = api.fitView(molecule, 800, 500);
  const chem = { x: 1.25, y: -0.75 };
  const screen = api.projectPoint(view, 800, 500, chem.x, chem.y);
  const back = api.unprojectPoint(view, 800, 500, screen.x, screen.y);
  assert.ok(Math.abs(back.x - chem.x) < 1e-9);
  assert.ok(Math.abs(back.y - chem.y) < 1e-9);

  const zoomed = api.zoomView(view, 800, 500, 300, 200, 1.5);
  assert.ok(Math.abs(zoomed.scale - view.scale * 1.5) < 1e-9);
  const chemAtPointer = api.unprojectPoint(view, 800, 500, 300, 200);
  const after = api.projectPoint(zoomed, 800, 500, chemAtPointer.x, chemAtPointer.y);
  assert.ok(Math.abs(after.x - 300) < 1e-9);
  assert.ok(Math.abs(after.y - 200) < 1e-9);
});

test('stored molecules are sanitised before reuse', () => {
  const good = parse('CCO').molecule;
  const dirty = {
    atoms: good.atoms.concat([{ id: 99, el: 'Xx', x: 0, y: 0 }, { id: 1, el: 'C', x: 0, y: 0 }]),
    bonds: good.bonds.concat([{ id: 1, a: 1, b: 2, order: 9 }, { id: 77, a: 1, b: 404, order: 1 }]),
    nextId: 3,
  };
  const clean = api.sanitizeMolecule(dirty);
  assert.equal(clean.atoms.length, 3);
  assert.equal(clean.bonds.length, 2);
  assert.ok(clean.bonds.every((bond) => bond.order === 1 || bond.order === 2 || bond.order === 3));
  assert.equal(api.sanitizeMolecule({ atoms: 'nope' }), null);
});

test('stamping a benzene places a ring and fuses onto a bond', () => {
  const empty = createMolecule();
  const stamped = api.stampRing(empty, 'benzene', { x: 0, y: 0 });
  assert.equal(stamped.atoms.length, 6);
  assert.equal(stamped.bonds.length, 6);
  assert.equal(ringCount(stamped), 1);

  const fused = api.stampRing(stamped, 'benzene', { bondId: stamped.bonds[0].id, x: 0, y: 0 });
  assert.equal(fused.atoms.length, 10);
  assert.equal(fused.bonds.length, 11);
  assert.equal(ringCount(fused), 2);
  assert.equal(hillFormula(formulaCounts(fused)), 'C10H8');
  assert.equal(fused.bonds.filter((bond) => bond.order === 2).length, 5);
});

test('stamping a ring onto an atom shares that atom', () => {
  const base = parse('C').molecule;
  const attached = api.stampRing(base, 'pyridine', { atomId: base.atoms[0].id, x: 0, y: 0 });
  assert.equal(attached.atoms.length, 6);
  assert.equal(ringCount(attached), 1);
});

test('fitView centres the structure and keeps a usable scale', () => {
  const molecule = api.exampleMolecule('aspirin');
  const view = api.fitView(molecule, 800, 500);
  assert.ok(view.scale > 10 && view.scale < 121);
  const width = 800;
  const height = 500;
  const box = molecule.atoms.reduce(
    (acc, atom) => ({
      minX: Math.min(acc.minX, atom.x),
      maxX: Math.max(acc.maxX, atom.x),
      minY: Math.min(acc.minY, atom.y),
      maxY: Math.max(acc.maxY, atom.y),
    }),
    { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity },
  );
  const cx = (box.minX + box.maxX) / 2;
  const cy = (box.minY + box.maxY) / 2;
  const screen = {
    x: width / 2 + cx * view.scale + view.panX,
    y: height / 2 - cy * view.scale + view.panY,
  };
  assert.ok(Math.abs(screen.x - width / 2) < 0.001);
  assert.ok(Math.abs(screen.y - height / 2) < 0.001);
});

test('agent prompt carries SMILES, formula and weight', () => {
  const molecule = parse('CC(=O)Oc1ccccc1C(=O)O').molecule;
  const prompt = api.agentPrompt(molecule, 'Aspirin');
  assert.ok(prompt.includes('SMILES: ' + writeSmiles(molecule)));
  assert.ok(prompt.includes('C9H8O4'));
  assert.ok(prompt.includes('180.16'));
  assert.ok(prompt.includes('Aspirin'));
});

test('ring templates are laid out and connected', () => {
  for (const key of ['benzene', 'cyclohexane', 'cyclopentane', 'pyridine', 'naphthalene']) {
    const template = api.ringTemplate(key);
    assert.ok(template.atoms.length >= 5, key);
    for (const bond of template.bonds) {
      assert.ok(template.atoms.some((atom) => atom.id === bond.a), key + ' atom a');
      assert.ok(template.atoms.some((atom) => atom.id === bond.b), key + ' atom b');
    }
  }
});

test('every example lays out cleanly and exports without NaN', () => {
  for (const key of ['benzene', 'caffeine', 'aspirin', 'paracetamol', 'ibuprofen', 'nicotine', 'glucose', 'naphthalene', 'pyridine']) {
    const molecule = api.exampleMolecule(key);
    for (const atom of molecule.atoms) {
      assert.ok(Number.isFinite(atom.x) && Number.isFinite(atom.y), key + ' coordinates');
    }
    for (const bond of molecule.bonds) {
      const a = molecule.atoms.find((atom) => atom.id === bond.a);
      const b = molecule.atoms.find((atom) => atom.id === bond.b);
      const length = Math.hypot(a.x - b.x, a.y - b.y);
      assert.ok(length > 0.8 && length < 1.2, key + ' bond ' + length.toFixed(2));
    }
    const svg = api.moleculeSvg(molecule);
    assert.ok(!svg.includes('NaN'), key + ' svg');
    const scene = api.scene({ molecule, view: { scale: 40, panX: 0, panY: 0 }, width: 500, height: 400 });
    const lines = collect(scene, 'line');
    assert.ok(lines.length >= molecule.bonds.length, key + ' lines');
    for (const line of lines) {
      for (const name of ['x1', 'y1', 'x2', 'y2']) {
        assert.ok(!String(line.props[name]).includes('NaN'), key + ' ' + name);
      }
    }
  }
});

test('every example parses, has both names, and lays out cleanly', () => {
  assert.ok(api.EXAMPLES.length >= 40, 'library has at least 40 molecules');
  const groups = new Set(api.EXAMPLES.map((example) => example.group));
  assert.deepEqual([...groups].sort(), ['basics', 'drugs', 'natural']);
  const keys = new Set();
  for (const example of api.EXAMPLES) {
    assert.ok(!keys.has(example.key), 'duplicate key ' + example.key);
    keys.add(example.key);
    assert.ok(example.names && example.names.en && example.names.zh, example.key + ' names');
    const molecule = api.exampleMolecule(example.key);
    assert.ok(molecule && molecule.atoms.length > 0, example.key + ' atoms');
    for (const bond of molecule.bonds) {
      const a = molecule.atoms.find((atom) => atom.id === bond.a);
      const b = molecule.atoms.find((atom) => atom.id === bond.b);
      const length = Math.hypot(a.x - b.x, a.y - b.y);
      assert.ok(length > 0.95 && length < 1.05, example.key + ' bond ' + length.toFixed(2));
    }
    const crowd = api.crowdingScore(molecule);
    assert.ok(crowd >= 0.75, example.key + ' crowding ' + crowd.toFixed(2));
    const svg = api.moleculeSvg(molecule);
    assert.ok(!svg.includes('NaN'), example.key + ' export');
  }
});

if (failures.length) {
  for (const failure of failures) {
    console.error('FAIL ' + failure.name);
    const message = failure.error && failure.error.stack ? failure.error.stack.split('\n').slice(0, 4).join('\n  ') : String(failure.error);
    console.error('  ' + message);
  }
  console.error(`\n${passed} passed, ${failures.length} failed`);
  process.exit(1);
}
console.log(`client: ${passed} tests passed`);
