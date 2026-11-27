// Persistent editor state, input parsing, viewport math, ring stamping and
// export helpers. Everything here is plain data and pure functions so the tests
// can drive it without a browser.

const STORAGE_KEY = 'dsh-chemical-structure-editor:v1';

const EXAMPLES = [
  { key: 'benzene', group: 'basics', names: { en: 'Benzene', zh: '苯' }, smiles: 'c1ccccc1' },
  { key: 'naphthalene', group: 'basics', names: { en: 'Naphthalene', zh: '萘' }, smiles: 'c1ccc2ccccc2c1' },
  { key: 'pyridine', group: 'basics', names: { en: 'Pyridine', zh: '吡啶' }, smiles: 'n1ccccc1' },
  { key: 'pyrrole', group: 'basics', names: { en: 'Pyrrole', zh: '吡咯' }, smiles: 'c1cc[nH]c1' },
  { key: 'furan', group: 'basics', names: { en: 'Furan', zh: '呋喃' }, smiles: 'c1ccoc1' },
  { key: 'thiophene', group: 'basics', names: { en: 'Thiophene', zh: '噻吩' }, smiles: 'c1ccsc1' },
  { key: 'cyclohexane', group: 'basics', names: { en: 'Cyclohexane', zh: '环己烷' }, smiles: 'C1CCCCC1' },
  { key: 'cyclopentane', group: 'basics', names: { en: 'Cyclopentane', zh: '环戊烷' }, smiles: 'C1CCCC1' },
  { key: 'phenol', group: 'basics', names: { en: 'Phenol', zh: '苯酚' }, smiles: 'Oc1ccccc1' },
  { key: 'toluene', group: 'basics', names: { en: 'Toluene', zh: '甲苯' }, smiles: 'Cc1ccccc1' },
  { key: 'aniline', group: 'basics', names: { en: 'Aniline', zh: '苯胺' }, smiles: 'Nc1ccccc1' },
  { key: 'benzoic-acid', group: 'basics', names: { en: 'Benzoic acid', zh: '苯甲酸' }, smiles: 'O=C(O)c1ccccc1' },
  { key: 'nitrobenzene', group: 'basics', names: { en: 'Nitrobenzene', zh: '硝基苯' }, smiles: '[O-][N+](=O)c1ccccc1' },
  { key: 'ethanol', group: 'basics', names: { en: 'Ethanol', zh: '乙醇' }, smiles: 'CCO' },
  { key: 'acetic-acid', group: 'basics', names: { en: 'Acetic acid', zh: '乙酸' }, smiles: 'CC(=O)O' },
  { key: 'acetone', group: 'basics', names: { en: 'Acetone', zh: '丙酮' }, smiles: 'CC(C)=O' },
  { key: 'urea', group: 'basics', names: { en: 'Urea', zh: '尿素' }, smiles: 'NC(=O)N' },
  { key: 'acetonitrile', group: 'basics', names: { en: 'Acetonitrile', zh: '乙腈' }, smiles: 'CC#N' },
  { key: 'glycerol', group: 'basics', names: { en: 'Glycerol', zh: '甘油' }, smiles: 'OCC(O)CO' },

  { key: 'caffeine', group: 'drugs', names: { en: 'Caffeine', zh: '咖啡因' }, smiles: 'Cn1c(=O)c2c(ncn2C)n(C)c1=O' },
  { key: 'aspirin', group: 'drugs', names: { en: 'Aspirin', zh: '阿司匹林' }, smiles: 'CC(=O)Oc1ccccc1C(=O)O' },
  { key: 'paracetamol', group: 'drugs', names: { en: 'Paracetamol', zh: '对乙酰氨基酚' }, smiles: 'CC(=O)Nc1ccc(O)cc1' },
  { key: 'ibuprofen', group: 'drugs', names: { en: 'Ibuprofen', zh: '布洛芬' }, smiles: 'CC(C)Cc1ccc(cc1)C(C)C(=O)O' },
  { key: 'naproxen', group: 'drugs', names: { en: 'Naproxen', zh: '萘普生' }, smiles: 'CC(c1ccc2cc(OC)ccc2c1)C(=O)O' },
  { key: 'niacin', group: 'drugs', names: { en: 'Niacin (vitamin B3)', zh: '烟酸（维生素B3）' }, smiles: 'OC(=O)c1cccnc1' },
  { key: 'theophylline', group: 'drugs', names: { en: 'Theophylline', zh: '茶碱' }, smiles: 'Cn1c(=O)c2[nH]cnc2n(C)c1=O' },
  { key: 'metformin', group: 'drugs', names: { en: 'Metformin', zh: '二甲双胍' }, smiles: 'CN(C)C(=N)NC(=N)N' },
  { key: 'nicotine', group: 'drugs', names: { en: 'Nicotine', zh: '尼古丁' }, smiles: 'CN1CCCC1c1cccnc1' },
  { key: 'diazepam', group: 'drugs', names: { en: 'Diazepam', zh: '地西泮' }, smiles: 'CN1C(=O)CN=C(c2ccccc2)c2cc(Cl)ccc21' },
  { key: 'fluoxetine', group: 'drugs', names: { en: 'Fluoxetine', zh: '氟西汀' }, smiles: 'CNCCC(c1ccccc1)Oc1ccc(cc1)C(F)(F)F' },
  { key: 'warfarin', group: 'drugs', names: { en: 'Warfarin', zh: '华法林' }, smiles: 'CC(=O)CC(c1ccccc1)c1c(O)c2ccccc2oc1=O' },
  { key: 'sildenafil', group: 'drugs', names: { en: 'Sildenafil', zh: '西地那非' }, smiles: 'CCCC1=NN(C)C2=C1N=C(NC2=O)c1cc(S(=O)(=O)N2CCN(C)CC2)ccc1OCC' },
  { key: 'atorvastatin', group: 'drugs', names: { en: 'Atorvastatin', zh: '阿托伐他汀' }, smiles: 'CC(C)c1c(C(=O)Nc2ccccc2)c(c2ccccc2)c(c2ccc(F)cc2)n1CCC(O)CC(O)CC(=O)O' },
  { key: 'testosterone', group: 'drugs', names: { en: 'Testosterone', zh: '睾酮' }, smiles: 'CC12CCC3C(C1CCC2O)CCC4=CC(=O)CCC34C' },

  { key: 'glucose', group: 'natural', names: { en: 'Glucose', zh: '葡萄糖' }, smiles: 'OCC1OC(O)C(O)C(O)C1O' },
  { key: 'ribose', group: 'natural', names: { en: 'Ribose', zh: '核糖' }, smiles: 'OCC1OC(O)C(O)C1O' },
  { key: 'ascorbic-acid', group: 'natural', names: { en: 'Ascorbic acid (vitamin C)', zh: '抗坏血酸（维生素C）' }, smiles: 'OCC(O)C1OC(=O)C(O)=C1O' },
  { key: 'vanillin', group: 'natural', names: { en: 'Vanillin', zh: '香草醛' }, smiles: 'COc1cc(C=O)ccc1O' },
  { key: 'limonene', group: 'natural', names: { en: 'Limonene', zh: '柠檬烯' }, smiles: 'CC1=CCC(CC1)C(=C)C' },
  { key: 'menthol', group: 'natural', names: { en: 'Menthol', zh: '薄荷醇' }, smiles: 'CC(C)C1CCC(C)CC1O' },
  { key: 'quercetin', group: 'natural', names: { en: 'Quercetin', zh: '槲皮素' }, smiles: 'O=c1c(O)c(-c2ccc(O)c(O)c2)oc2cc(O)cc(O)c12' },
  { key: 'curcumin', group: 'natural', names: { en: 'Curcumin', zh: '姜黄素' }, smiles: 'COc1cc(C=CC(=O)CC(=O)C=Cc2ccc(O)c(OC)c2)ccc1O' },
  { key: 'thymine', group: 'natural', names: { en: 'Thymine', zh: '胸腺嘧啶' }, smiles: 'CC1=CNC(=O)NC1=O' },
  { key: 'uracil', group: 'natural', names: { en: 'Uracil', zh: '尿嘧啶' }, smiles: 'O=c1cc[nH]c(=O)[nH]1' },
  { key: 'adenine', group: 'natural', names: { en: 'Adenine', zh: '腺嘌呤' }, smiles: 'Nc1ncnc2[nH]cnc12' },
];

const RING_TEMPLATES = [
  { key: 'benzene', labelKey: 'ringBenzene', smiles: 'c1ccccc1' },
  { key: 'cyclohexane', labelKey: 'ringCyclohexane', smiles: 'C1CCCCC1' },
  { key: 'cyclopentane', labelKey: 'ringCyclopentane', smiles: 'C1CCCC1' },
  { key: 'pyridine', labelKey: 'ringPyridine', smiles: 'n1ccccc1' },
  { key: 'naphthalene', labelKey: 'ringNaphthalene', smiles: 'c1ccc2ccccc2c1' },
];

const exampleCache = new Map();
const templateCache = new Map();

function centeredLayout(molecule) {
  const point = centroid(molecule);
  return translate(molecule, -point.x, -point.y);
}

function exampleMolecule(key) {
  if (exampleCache.has(key)) return exampleCache.get(key);
  const example = EXAMPLES.find((entry) => entry.key === key);
  if (!example) return null;
  const molecule = centeredLayout(layoutMolecule(parseSmiles(example.smiles).molecule));
  exampleCache.set(key, molecule);
  return molecule;
}

function ringTemplate(key) {
  if (templateCache.has(key)) return templateCache.get(key);
  const entry = RING_TEMPLATES.find((template) => template.key === key) || RING_TEMPLATES[0];
  const molecule = centeredLayout(layoutMolecule(parseSmiles(entry.smiles).molecule));
  templateCache.set(entry.key, molecule);
  return molecule;
}

/** True when the text carries stereochemistry the model cannot keep. */
function hasStereochemistry(source, kind) {
  if (kind === 'molfile') {
    const lines = String(source).replace(/\r\n?/g, '\n').split('\n');
    const counts = lines.find((line) => line.includes('V2000'));
    if (!counts) return false;
    const atoms = parseInt(counts.slice(0, 3), 10) || 0;
    const bonds = parseInt(counts.slice(3, 6), 10) || 0;
    const countsIndex = lines.indexOf(counts);
    for (let offset = countsIndex + 1 + atoms; offset <= countsIndex + atoms + bonds; offset += 1) {
      const line = lines[offset];
      if (!line) continue;
      const stereo = parseInt(line.slice(9, 12), 10);
      if (stereo === 1 || stereo === 4 || stereo === 6) return true;
    }
    return false;
  }
  return /@|\\|\//.test(String(source));
}

/** Read either a molfile or a SMILES string. Throws on unreadable input. */
function parseAny(text) {
  const source = String(text == null ? '' : text).trim();
  if (!source) throw new Error('the input is empty');
  if (/V2000/.test(source) || /M\s+END/.test(source)) {
    const molecule = readMolfile(source).molecule;
    const box = bounds(molecule);
    const flat = !box || box.width + box.height < 0.2;
    const title = source.split('\n')[0].trim();
    return {
      molecule: flat ? layoutMolecule(molecule) : molecule,
      kind: 'molfile',
      title: title && !/V2000|M  END/.test(title) ? title.slice(0, 80) : '',
      stereoDropped: hasStereochemistry(source, 'molfile'),
    };
  }
  return {
    molecule: layoutMolecule(parseSmiles(source).molecule),
    kind: 'smiles',
    title: '',
    stereoDropped: hasStereochemistry(source, 'smiles'),
  };
}

/* ------------------------------------------------------------------------- */
/* Viewport                                                                   */
/* ------------------------------------------------------------------------- */

function fitView(molecule, width, height) {
  if (!molecule || !molecule.atoms.length) {
    return { scale: BOND_PX, panX: 0, panY: 0 };
  }
  const box = bounds(molecule);
  const pad = Math.min(110, Math.max(48, Math.min(width, height) * 0.16));
  const usableWidth = Math.max(60, width - pad * 2);
  const usableHeight = Math.max(60, height - pad * 2);
  const scale = Math.max(
    MIN_SCALE,
    Math.min(MAX_SCALE, Math.min(usableWidth / (box.width + 1.4), usableHeight / (box.height + 1.4))),
  );
  const cx = (box.minX + box.maxX) / 2;
  const cy = (box.minY + box.maxY) / 2;
  return { scale, panX: -cx * scale, panY: cy * scale };
}

function projectPoint(view, width, height, x, y) {
  return {
    x: width / 2 + x * view.scale + view.panX,
    y: height / 2 - y * view.scale + view.panY,
  };
}

function unprojectPoint(view, width, height, sx, sy) {
  return {
    x: (sx - width / 2 - view.panX) / view.scale,
    y: -(sy - height / 2 - view.panY) / view.scale,
  };
}

function zoomView(view, width, height, sx, sy, factor) {
  const scale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, view.scale * factor));
  const ratio = scale / view.scale;
  return {
    scale,
    panX: sx - width / 2 - (sx - width / 2 - view.panX) * ratio,
    panY: sy - height / 2 - (sy - height / 2 - view.panY) * ratio,
  };
}

/* ------------------------------------------------------------------------- */
/* Ring stamping                                                              */
/* ------------------------------------------------------------------------- */

function reflectPoint(point, p, q) {
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  const lengthSquared = dx * dx + dy * dy || 1;
  const vx = point.x - p.x;
  const vy = point.y - p.y;
  const dot = (vx * dx + vy * dy) / lengthSquared;
  return { x: p.x + 2 * dot * dx - vx, y: p.y + 2 * dot * dy - vy };
}

function similarity(p, q, A, B) {
  const length = Math.hypot(q.x - p.x, q.y - p.y) || 1;
  const scale = Math.hypot(B.x - A.x, B.y - A.y) / length;
  const angle = Math.atan2(B.y - A.y, B.x - A.x) - Math.atan2(q.y - p.y, q.x - p.x);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return (point) => {
    const tx = (point.x - p.x) * scale;
    const ty = (point.y - p.y) * scale;
    return { x: A.x + tx * cos - ty * sin, y: A.y + tx * sin + ty * cos };
  };
}

function mergeTemplate(molecule, template, transform, skipped, preset) {
  let result = molecule;
  const idMap = new Map();
  template.atoms.forEach((atom) => {
    if (skipped.has(atom.id)) {
      idMap.set(atom.id, preset.get(atom.id));
      return;
    }
    const point = transform(atom);
    const added = addAtom(result, {
      el: atom.el,
      x: point.x,
      y: point.y,
      charge: atom.charge,
      h: atom.h,
      isotope: atom.isotope,
    });
    result = added.molecule;
    idMap.set(atom.id, added.atom.id);
  });
  for (const bond of template.bonds) {
    if (skipped.has(bond.a) && skipped.has(bond.b)) continue;
    const a = idMap.get(bond.a);
    const b = idMap.get(bond.b);
    if (a === undefined || b === undefined || a === b) continue;
    const linked = addBond(result, a, b, bond.order);
    if (linked) result = linked.molecule;
  }
  return result;
}

function clearanceOf(points, molecule, exclude) {
  let worst = Infinity;
  for (const point of points) {
    for (const atom of molecule.atoms) {
      if (exclude && exclude.has(atom.id)) continue;
      worst = Math.min(worst, Math.hypot(point.x - atom.x, point.y - atom.y));
    }
  }
  return worst;
}

function fuseRing(molecule, template, bondId) {
  const bond = molecule.bonds.find((entry) => entry.id === bondId);
  if (!bond) return null;
  const A = molecule.atoms.find((atom) => atom.id === bond.a);
  const B = molecule.atoms.find((atom) => atom.id === bond.b);
  if (!A || !B) return null;

  // A fused ring must not duplicate a double bond at the shared atoms, so
  // higher-order template edges are tried first; the merged structure is then
  // checked for valence overflow and the best valid candidate wins.
  const edges = template.bonds.slice().sort((left, right) => right.order - left.order);
  const candidates = [];
  for (const edge of edges) {
    const p = template.atoms.find((atom) => atom.id === edge.a);
    const q = template.atoms.find((atom) => atom.id === edge.b);
    if (!p || !q) continue;
    const pairings = [
      { from: p, to: q, A, B },
      { from: q, to: p, A, B },
      { from: p, to: q, B, A },
      { from: q, to: p, B, A },
    ];
    for (const pairing of pairings) {
      for (const mirror of [false, true]) {
        const base = (point) => (mirror ? reflectPoint(point, p, q) : point);
        const similarityTransform = similarity(pairing.from, pairing.to, pairing.A, pairing.B);
        const transform = (point) => similarityTransform(base(point));
        const skipped = new Set([p.id, q.id]);
        const points = [];
        template.atoms.forEach((atom) => {
          if (skipped.has(atom.id)) return;
          points.push(transform(atom));
        });
        const clearance = clearanceOf(points, molecule, new Set([A.id, B.id]));
        if (clearance < 0.7) continue;
        candidates.push({
          clearance,
          transform,
          skipped,
          preset: new Map([
            [p.id, pairing.from === p ? pairing.A.id : pairing.B.id],
            [q.id, pairing.from === p ? pairing.B.id : pairing.A.id],
          ]),
        });
      }
    }
  }
  candidates.sort((left, right) => right.clearance - left.clearance);
  for (const candidate of candidates) {
    const merged = mergeTemplate(molecule, template, candidate.transform, candidate.skipped, candidate.preset);
    if (merged && valenceIssues(merged).length === 0) return merged;
  }
  return null;
}

function attachRing(molecule, template, atomId) {
  const anchor = molecule.atoms.find((atom) => atom.id === atomId);
  if (!anchor) return null;
  const first = template.atoms[0];
  const exclude = new Set([anchor.id]);
  let best = null;
  for (let step = 0; step < 24; step += 1) {
    const angle = (step * Math.PI * 2) / 24;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const transform = (point) => {
      const dx = point.x - first.x;
      const dy = point.y - first.y;
      return { x: anchor.x + dx * cos - dy * sin, y: anchor.y + dx * sin + dy * cos };
    };
    const points = template.atoms.map(transform);
    const clearance = clearanceOf(points, molecule, exclude);
    if (!best || clearance > best.clearance) best = { clearance, transform };
  }
  if (!best) return null;
  const skipped = new Set([first.id]);
  const preset = new Map([[first.id, anchor.id]]);
  return mergeTemplate(molecule, template, best.transform, skipped, preset);
}

function placeRing(molecule, template, x, y) {
  const transform = (point) => ({ x: point.x + x, y: point.y + y });
  const ringPoints = template.atoms.map(transform);
  if (molecule.atoms.length && clearanceOf(ringPoints, molecule, null) < 0.9) {
    // Slide the ring away from the existing structure instead of overlapping it.
    const center = centroid(molecule);
    let dx = x - center.x;
    let dy = y - center.y;
    const length = Math.hypot(dx, dy);
    if (length < 0.001) {
      dx = 1;
      dy = 0;
    } else {
      dx /= length;
      dy /= length;
    }
    for (let step = 1; step <= 6; step += 1) {
      const shifted = (point) => ({ x: point.x + dx * step * 1.2, y: point.y + dy * step * 1.2 });
      const points = template.atoms.map(shifted);
      if (clearanceOf(points, molecule, null) >= 0.9) {
        return mergeTemplate(molecule, template, shifted, new Set(), new Map());
      }
    }
    return null;
  }
  return mergeTemplate(molecule, template, transform, new Set(), new Map());
}

/**
 * Merge a ring template at a target: fuse onto a bond, attach as a spiro
 * substituent, or place it centred on the given chemical coordinates.
 */
function stampRing(molecule, key, target) {
  const template = ringTemplate(key);
  if (!template) return null;
  // A fuse/attach request never falls back to a free ring: a silent overlap
  // would be a wrong structure, so the caller reports the failure instead.
  if (target.bondId) return fuseRing(molecule, template, target.bondId);
  if (target.atomId) return attachRing(molecule, template, target.atomId);
  return placeRing(molecule, template, target.x || 0, target.y || 0);
}

/* ------------------------------------------------------------------------- */
/* Persistence                                                               */
/* ------------------------------------------------------------------------- */

function sanitizeMolecule(value) {
  if (!value || !Array.isArray(value.atoms) || !Array.isArray(value.bonds)) return null;
  const atoms = [];
  const ids = new Set();
  for (const atom of value.atoms) {
    if (!atom || !Number.isFinite(atom.id) || !Number.isFinite(atom.x) || !Number.isFinite(atom.y)) continue;
    if (!ELEMENTS[atom.el] || ids.has(atom.id)) continue;
    ids.add(atom.id);
    const next = {
      id: atom.id,
      el: atom.el,
      x: atom.x,
      y: atom.y,
      charge: Number.isFinite(atom.charge) ? Math.round(atom.charge) : 0,
    };
    if (Number.isFinite(atom.h) && atom.h >= 0) next.h = Math.round(atom.h);
    if (Number.isFinite(atom.isotope) && atom.isotope > 0) next.isotope = atom.isotope;
    atoms.push(next);
  }
  const bonds = [];
  const bondKeys = new Set();
  for (const bond of value.bonds) {
    if (!bond || !ids.has(bond.a) || !ids.has(bond.b) || bond.a === bond.b) continue;
    const key = bond.a < bond.b ? bond.a + ':' + bond.b : bond.b + ':' + bond.a;
    if (bondKeys.has(key)) continue;
    bondKeys.add(key);
    const order = bond.order === 2 || bond.order === 3 ? bond.order : 1;
    bonds.push({ id: Number.isFinite(bond.id) ? bond.id : atoms.length + bonds.length + 1, a: bond.a, b: bond.b, order });
  }
  let nextId = 1;
  for (const atom of atoms) nextId = Math.max(nextId, atom.id + 1);
  for (const bond of bonds) nextId = Math.max(nextId, bond.id + 1);
  return { atoms, bonds, nextId };
}

function sanitizeState(value) {
  if (!value || typeof value !== 'object') return null;
  const molecule = sanitizeMolecule(value.molecule);
  const library = [];
  if (Array.isArray(value.library)) {
    for (const entry of value.library.slice(0, 60)) {
      if (!entry || typeof entry !== 'object') continue;
      const saved = sanitizeMolecule(entry.molecule);
      if (!saved || !saved.atoms.length) continue;
      library.push({
        id: String(entry.id || 'saved-' + library.length),
        name: String(entry.name || '').slice(0, 80),
        molecule: saved,
        updatedAt: Number.isFinite(entry.updatedAt) ? entry.updatedAt : Date.now(),
        stereoDropped: !!entry.stereoDropped,
      });
    }
  }
  const name = typeof value.name === 'string' ? value.name.slice(0, 80) : '';
  return { name, molecule: molecule || createMolecule(), library, stereoDropped: !!value.stereoDropped };
}

function loadPersisted() {
  try {
    if (typeof localStorage === 'undefined' || !localStorage) return null;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return sanitizeState(JSON.parse(raw));
  } catch (error) {
    return null;
  }
}

function savePersisted(state) {
  try {
    if (typeof localStorage === 'undefined' || !localStorage) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    /* storage can be full or disabled; the editor keeps working in memory */
  }
}

/* ------------------------------------------------------------------------- */
/* Export helpers                                                            */
/* ------------------------------------------------------------------------- */

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function labelForAtom(atom, hydrogen, isolated) {
  return atomLabel(
    atom.el,
    atom.charge,
    hydrogen,
    !!isolated || atom.h !== undefined || atom.el !== 'C',
  );
}

/** Self-contained SVG of the structure, for download. */
function moleculeSvg(molecule, options) {
  const settings = options || {};
  const width = settings.width || 520;
  const height = settings.height || 400;
  const pad = 26;
  const box = bounds(molecule);
  const empty = !box || !molecule.atoms.length;
  const scale = empty
    ? BOND_PX
    : Math.max(
        12,
        Math.min(
          90,
          Math.min((width - pad * 2) / Math.max(box.width + 0.8, 0.8), (height - pad * 2) / Math.max(box.height + 0.8, 0.8)),
        ),
      );
  const cx = empty ? 0 : (box.minX + box.maxX) / 2;
  const cy = empty ? 0 : (box.minY + box.maxY) / 2;
  const view = { scale, panX: -cx * scale, panY: cy * scale };
  const toScreen = (atom) => projectPoint(view, width, height, atom.x, atom.y);
  const hydrogensById = hydrogens(molecule);
  const connected = new Set();
  for (const bond of molecule.bonds) {
    connected.add(bond.a);
    connected.add(bond.b);
  }
  const parts = [];
  const lineWidth = Math.max(1.6, scale * 0.045);

  for (const bond of molecule.bonds) {
    const a = molecule.atoms.find((atom) => atom.id === bond.a);
    const b = molecule.atoms.find((atom) => atom.id === bond.b);
    if (!a || !b) continue;
    const p = toScreen(a);
    const q = toScreen(b);
    const labelA = labelForAtom(a, hydrogensById.get(a.id));
    const labelB = labelForAtom(b, hydrogensById.get(b.id));
    const trimA = labelA ? Math.max(6, scale * 0.2) : 0;
    const trimB = labelB ? Math.max(6, scale * 0.2) : 0;
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const length = Math.hypot(dx, dy) || 1;
    const ux = dx / length;
    const uy = dy / length;
    const start = { x: p.x + ux * trimA, y: p.y + uy * trimA };
    const end = { x: q.x - ux * trimB, y: q.y - uy * trimB };
    const offset = Math.max(2.4, scale * 0.075);
    if (bond.order === 1) {
      parts.push(
        `<line x1="${start.x.toFixed(2)}" y1="${start.y.toFixed(2)}" x2="${end.x.toFixed(2)}" y2="${end.y.toFixed(2)}" stroke="#232a33" stroke-width="${lineWidth.toFixed(2)}" stroke-linecap="round"/>`,
      );
    } else {
      const nx = -uy * offset;
      const ny = ux * offset;
      const lines = bond.order === 2 ? [1, -1] : [1, 0, -1];
      for (const side of lines) {
        if (side === 0) {
          parts.push(
            `<line x1="${start.x.toFixed(2)}" y1="${start.y.toFixed(2)}" x2="${end.x.toFixed(2)}" y2="${end.y.toFixed(2)}" stroke="#232a33" stroke-width="${lineWidth.toFixed(2)}" stroke-linecap="round"/>`,
          );
          continue;
        }
        parts.push(
          `<line x1="${(start.x + nx * side).toFixed(2)}" y1="${(start.y + ny * side).toFixed(2)}" x2="${(end.x + nx * side).toFixed(2)}" y2="${(end.y + ny * side).toFixed(2)}" stroke="#232a33" stroke-width="${lineWidth.toFixed(2)}" stroke-linecap="round"/>`,
        );
      }
    }
  }

  for (const atom of molecule.atoms) {
    const hydrogen = hydrogensById.get(atom.id);
    const text = labelForAtom(atom, hydrogen, !connected.has(atom.id));
    const color = elementColor(atom.el, 'light');
    if (!text) {
      // An isolated carbon is a vertex with no bonds, so draw the point itself.
      if (!connected.has(atom.id)) {
        const point = toScreen(atom);
        parts.push(`<circle cx="${point.x.toFixed(2)}" cy="${point.y.toFixed(2)}" r="2.6" fill="${color}"/>`);
      }
      continue;
    }
    const point = toScreen(atom);
    const fontSize = Math.max(11, scale * 0.46);
    const pieces = [`<text x="${point.x.toFixed(2)}" y="${point.y.toFixed(2)}" fill="${color}" font-family="Helvetica, Arial, sans-serif" font-size="${fontSize.toFixed(1)}" text-anchor="middle" dominant-baseline="central">`];
    pieces.push(escapeXml(atom.el));
    if (hydrogen > 0) {
      pieces.push(`<tspan font-size="${(fontSize * 0.74).toFixed(1)}" dy="${(fontSize * 0.2).toFixed(1)}">H</tspan>`);
      if (hydrogen > 1) pieces.push(`<tspan font-size="${(fontSize * 0.58).toFixed(1)}" dy="${(fontSize * 0.18).toFixed(1)}">${hydrogen}</tspan>`);
    }
    if (atom.charge) {
      const sign = atom.charge > 0 ? '+' : '-';
      const magnitude = Math.abs(atom.charge);
      pieces.push(
        `<tspan font-size="${(fontSize * 0.62).toFixed(1)}" dy="${(-fontSize * 0.45).toFixed(1)}">${magnitude > 1 ? magnitude : ''}${sign}</tspan>`,
      );
    }
    pieces.push('</text>');
    parts.push(pieces.join(''));
  }

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
    `<rect width="${width}" height="${height}" fill="#ffffff"/>` +
    parts.join('') +
    '</svg>'
  );
}

/** Prompt-ready description for pasting into the chat composer. */
function agentPrompt(molecule, name, options) {
  const stats = moleculeStats(molecule);
  const lines = [t('agentLead')];
  if (name) lines.push(t('namePlaceholder') + ': ' + name);
  lines.push('SMILES: ' + writeSmiles(molecule));
  lines.push(t('formula') + ': ' + stats.formula);
  lines.push(t('molecularWeight') + ': ' + stats.molecularWeight.toFixed(2) + ' g/mol');
  lines.push(t('exactMass') + ': ' + stats.exactMass.toFixed(4));
  lines.push(t('heavyAtoms') + ': ' + stats.heavyAtoms + ' · ' + t('bondsCount') + ': ' + stats.bonds + ' · ' + t('ringsCount') + ': ' + stats.rings);
  lines.push(t('rotatableBonds') + ': ' + stats.rotatableBonds + ' · ' + t('hDonors') + ': ' + stats.donors + ' · ' + t('hAcceptors') + ': ' + stats.acceptors);
  lines.push(t('formalCharge') + ': ' + stats.charge);
  if (stats.issues.length) lines.push(t('valenceWarning', { count: stats.issues.length }));
  if (options && options.stereoDropped) lines.push(t('stereoNote'));
  return lines.join('\n');
}

async function copyText(text) {
  try {
    if (navigator && navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (error) {
    /* fall through to the legacy path */
  }
  try {
    if (typeof document === 'undefined' || !document.body) return false;
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand && document.execCommand('copy');
    area.remove();
    return !!ok;
  } catch (error) {
    return false;
  }
}

function downloadText(filename, text, mime) {
  try {
    const blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch (error) {
    return false;
  }
}

function safeFileName(name) {
  const base = String(name || '').trim() || 'molecule';
  return base.replace(/[\\/:*?"<>|]+/g, '-').slice(0, 60);
}
