// The panel page: header, drawing toolbar, canvas, inspector tabs, status bar,
// history, persistence and the left-rail glyph.

function RailGlyph(props) {
  const size = props.size || 20;
  const active = !!props.active;
  const stroke = 'currentColor';
  const radius = 7.4;
  const points = [];
  for (let index = 0; index < 6; index += 1) {
    const angle = -Math.PI / 2 + (index * Math.PI) / 3;
    points.push([18 + Math.cos(angle) * radius, 18 + Math.sin(angle) * radius]);
  }
  const path = points.map((point, index) => (index === 0 ? 'M' : 'L') + point[0].toFixed(2) + ' ' + point[1].toFixed(2)).join(' ') + ' Z';
  const inner = [];
  for (const index of [0, 2, 4]) {
    const a = points[index];
    const b = points[(index + 1) % 6];
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const dx = (b[0] - a[0]) * 0.22;
    const dy = (b[1] - a[1]) * 0.22;
    inner.push(
      h('line', {
        key: 'inner-' + index,
        x1: mid[0] - dx,
        y1: mid[1] - dy,
        x2: mid[0] + dx,
        y2: mid[1] + dy,
        stroke,
        strokeWidth: 1.5,
        strokeLinecap: 'round',
        opacity: active ? 0.85 : 0.55,
      }),
    );
  }
  return h(
    'svg',
    {
      width: size,
      height: size,
      viewBox: '0 0 36 36',
      fill: 'none',
      'aria-hidden': true,
      focusable: false,
      style: { display: 'block' },
    },
    h('path', {
      d: path,
      stroke,
      strokeWidth: 2.1,
      strokeLinejoin: 'round',
      opacity: active ? 1 : 0.85,
    }),
    inner,
    h('circle', { cx: points[1][0], cy: points[1][1], r: 1.9, fill: 'var(--dsw-alias-brand-primary)' }),
  );
}

function Toolbar(props) {
  const tools = [
    { key: 'draw', label: t('toolDraw'), hint: t('toolDrawHint') },
    { key: 'select', label: t('toolSelect'), hint: t('toolSelectHint') },
    { key: 'erase', label: t('toolErase'), hint: t('toolEraseHint') },
  ];
  return h(
    'div',
    { className: 'cse-toolbar' },
    h(
      'div',
      { className: 'cse-group', role: 'group', 'aria-label': t('tools') },
      tools.map((entry) =>
        h(
          'button',
          {
            key: entry.key,
            type: 'button',
            className: 'cse-chip' + (props.tool === entry.key ? ' cse-chip-on' : ''),
            'aria-pressed': props.tool === entry.key,
            title: entry.hint,
            onClick: () => props.setTool(entry.key),
          },
          entry.label,
        ),
      ),
    ),
    h('div', { className: 'cse-sep', 'aria-hidden': true }),
    h(
      'div',
      { className: 'cse-group' },
      h(
        'button',
        {
          type: 'button',
          className: 'cse-icon-btn',
          title: t('undoHint'),
          'aria-label': t('undo'),
          disabled: !props.canUndo,
          onClick: props.undo,
        },
        '↺',
      ),
      h(
        'button',
        {
          type: 'button',
          className: 'cse-icon-btn',
          title: t('redoHint'),
          'aria-label': t('redo'),
          disabled: !props.canRedo,
          onClick: props.redo,
        },
        '↻',
      ),
      h(
        'button',
        {
          type: 'button',
          className: 'cse-chip',
          title: t('cleanUpHint'),
          disabled: !props.hasAtoms,
          onClick: props.cleanUp,
        },
        t('cleanUp'),
      ),
      h(
        'button',
        {
          type: 'button',
          className: 'cse-icon-btn',
          title: t('clearHint'),
          'aria-label': t('clearCanvas'),
          disabled: !props.hasAtoms,
          onClick: props.clearCanvas,
        },
        '⌫',
      ),
    ),
    h('div', { className: 'cse-sep', 'aria-hidden': true }),
    h(
      'div',
      { className: 'cse-group cse-group-elements', role: 'group', 'aria-label': t('element') },
      h('span', { className: 'cse-group-label' }, t('element')),
      PALETTE.map((symbol) =>
        h(
          'button',
          {
            key: symbol,
            type: 'button',
            className: 'cse-element' + (props.element === symbol ? ' cse-element-on' : ''),
            'aria-pressed': props.element === symbol,
            title: symbol,
            style: props.element === symbol ? { borderColor: elementColorFor(symbol), color: elementColorFor(symbol) } : { color: elementColorFor(symbol) },
            onClick: () => {
              props.setElement(symbol);
              if (props.selection.length) props.applyElement(symbol);
            },
          },
          symbol,
        ),
      ),
    ),
    h(
      'div',
      { className: 'cse-group', role: 'group', 'aria-label': t('bond') },
      h('span', { className: 'cse-group-label' }, t('bond')),
      [1, 2, 3].map((order) =>
        h(
          'button',
          {
            key: order,
            type: 'button',
            className: 'cse-chip cse-bond-chip' + (props.bondOrder === order ? ' cse-chip-on' : ''),
            'aria-pressed': props.bondOrder === order,
            title: order === 1 ? t('bondSingle') : order === 2 ? t('bondDouble') : t('bondTriple'),
            'aria-label': order === 1 ? t('bondSingle') : order === 2 ? t('bondDouble') : t('bondTriple'),
            onClick: () => {
              props.setBondOrder(order);
              if (props.selection.length) props.applyBondOrder(order);
            },
          },
          order === 1 ? '—' : order === 2 ? '=' : '≡',
        ),
      ),
    ),
    h(
      'div',
      { className: 'cse-group', role: 'group', 'aria-label': t('charge') },
      h('span', { className: 'cse-group-label' }, t('charge')),
      [1, -1].map((delta) =>
        h(
          'button',
          {
            key: delta,
            type: 'button',
            className: 'cse-chip cse-bond-chip',
            title: delta > 0 ? t('chargeUp') : t('chargeDown'),
            'aria-label': delta > 0 ? t('chargeUp') : t('chargeDown'),
            disabled: !props.selection.length,
            onClick: () => props.applyCharge(delta),
          },
          delta > 0 ? '+' : '−',
        ),
      ),
    ),
    h(
      'div',
      { className: 'cse-group', role: 'group', 'aria-label': t('rings') },
      h('span', { className: 'cse-group-label' }, t('rings')),
      RING_TEMPLATES.map((template) =>
        h(
          'button',
          {
            key: template.key,
            type: 'button',
            className: 'cse-chip' + (props.tool === 'ring' && props.ringKey === template.key ? ' cse-chip-on' : ''),
            'aria-pressed': props.tool === 'ring' && props.ringKey === template.key,
            title: t(template.labelKey),
            onClick: () => {
              props.setRingKey(template.key);
              props.setTool('ring');
            },
          },
          t(template.labelKey),
        ),
      ),
    ),
  );
}

function PropertiesTab(props) {
  const stats = props.stats;
  if (!props.molecule.atoms.length) {
    return h('p', { className: 'cse-muted' }, t('noStructure'));
  }
  const rows = [
    [t('formula'), stats.formula],
    [t('molecularWeight'), stats.molecularWeight.toFixed(2) + ' g/mol'],
    [t('exactMass'), stats.exactMass.toFixed(4)],
    [t('heavyAtoms'), String(stats.heavyAtoms)],
    [t('bondsCount'), String(stats.bonds)],
    [t('ringsCount'), String(stats.rings)],
    [t('ringSizes'), stats.ringSizes.length ? stats.ringSizes.join(', ') : '—'],
    [t('rotatableBonds'), String(stats.rotatableBonds)],
    [t('hDonors'), String(stats.donors)],
    [t('hAcceptors'), String(stats.acceptors)],
    [t('formalCharge'), stats.charge > 0 ? '+' + stats.charge : String(stats.charge)],
  ];
  return h(
    'div',
    { className: 'cse-stack' },
    h(
      'dl',
      { className: 'cse-props' },
      rows.map(([label, value]) =>
        h('div', { className: 'cse-prop-row', key: label }, h('dt', null, label), h('dd', null, value)),
      ),
    ),
    stats.issues.length
      ? h('p', { className: 'cse-warn', role: 'status' }, '⚠ ' + t('valenceWarning', { count: stats.issues.length }))
      : h('p', { className: 'cse-ok', role: 'status' }, '✓ ' + t('valenceOk')),
    props.stereoDropped ? h('p', { className: 'cse-warn', role: 'status' }, '⚠ ' + t('stereoNote')) : null,
    h(
      'button',
      { type: 'button', className: 'cse-btn cse-btn-full', title: t('copyForAgentHint'), onClick: props.onCopyPrompt },
      t('copyForAgent'),
    ),
  );
}

function StructureTab(props) {
  return h(
    'div',
    { className: 'cse-stack' },
    h('h3', { className: 'cse-h3' }, t('smiles')),
    h(
      'div',
      { className: 'cse-code-row' },
      h('code', { className: 'cse-code', title: props.smiles }, props.smiles || '—'),
      h(
        'button',
        { type: 'button', className: 'cse-icon-btn', title: t('copy'), 'aria-label': t('copy') + ' ' + t('smiles'), disabled: !props.smiles, onClick: () => props.onCopy(props.smiles, t('smiles')) },
        '⧉',
      ),
    ),
    h('h3', { className: 'cse-h3' }, t('exportTitle')),
    h(
      'div',
      { className: 'cse-btn-row' },
      h('button', { type: 'button', className: 'cse-btn', disabled: !props.hasAtoms, onClick: props.onCopyMol }, t('molfile')),
      h('button', { type: 'button', className: 'cse-btn', disabled: !props.hasAtoms, onClick: props.onDownloadMol }, t('downloadMol')),
      h('button', { type: 'button', className: 'cse-btn', disabled: !props.hasAtoms, onClick: props.onDownloadSvg }, t('downloadSvg')),
    ),
    h('h3', { className: 'cse-h3' }, t('importTitle')),
    h('textarea', {
      className: 'cse-textarea',
      rows: 4,
      value: props.importText,
      placeholder: t('importPlaceholder'),
      spellCheck: false,
      'aria-label': t('importTitle'),
      onChange: (event) => props.setImportText(event.target.value),
      onKeyDown: (event) => {
        if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
          event.preventDefault();
          props.onImport();
        }
      },
    }),
    h(
      'div',
      { className: 'cse-btn-row' },
      h('button', { type: 'button', className: 'cse-btn cse-btn-primary', onClick: props.onImport, disabled: !props.importText.trim() }, t('load')),
      props.importError ? h('span', { className: 'cse-error', role: 'alert' }, props.importError) : null,
    ),
    h('h3', { className: 'cse-h3' }, t('agentBlockTitle')),
    h('p', { className: 'cse-muted' }, t('copyForAgentHint')),
    h(
      'div',
      { className: 'cse-btn-row' },
      h('button', { type: 'button', className: 'cse-btn', disabled: !props.hasAtoms, onClick: props.onCopyPrompt }, t('copyForAgent')),
      h('button', { type: 'button', className: 'cse-btn', disabled: !props.hasAtoms, onClick: props.onCopySmiles }, t('copy') + ' SMILES'),
    ),
  );
}

const LIBRARY_GROUPS = [
  { key: 'basics', labelKey: 'groupBasics' },
  { key: 'drugs', labelKey: 'groupDrugs' },
  { key: 'natural', labelKey: 'groupNatural' },
];

function LibraryTab(props) {
  return h(
    'div',
    { className: 'cse-stack' },
    h(
      'div',
      { className: 'cse-btn-row' },
      h(
        'button',
        { type: 'button', className: 'cse-btn cse-btn-primary', disabled: !props.hasAtoms, title: t('saveHint'), onClick: props.onSave },
        t('save'),
      ),
      h('span', { className: 'cse-muted' }, t('saveHint')),
    ),
    h('h3', { className: 'cse-h3' }, t('library')),
    props.library.length
      ? h(
          'ul',
          { className: 'cse-saved' },
          props.library.map((entry) =>
            h(
              'li',
              { key: entry.id, className: 'cse-saved-row' },
              h(
                'button',
                { type: 'button', className: 'cse-saved-open', title: entry.name, onClick: () => props.onOpenSaved(entry) },
                h(ThumbSvg, { molecule: entry.molecule, width: 62, height: 42 }),
                h('span', { className: 'cse-saved-name' }, entry.name || t('untitled')),
              ),
              h(
                'button',
                {
                  type: 'button',
                  className: 'cse-icon-btn',
                  title: t('deleteSaved', { name: entry.name || t('untitled') }),
                  'aria-label': t('deleteSaved', { name: entry.name || t('untitled') }),
                  onClick: () => props.onDeleteSaved(entry),
                },
                '✕',
              ),
            ),
          ),
        )
      : h('p', { className: 'cse-muted' }, t('libraryEmpty')),
    h('h3', { className: 'cse-h3' }, t('examples')),
    LIBRARY_GROUPS.map((group) =>
      h(
        'section',
        { key: group.key, className: 'cse-example-group' },
        h('h4', { className: 'cse-group-title' }, t(group.labelKey)),
        h(
          'div',
          { className: 'cse-examples' },
          EXAMPLES.filter((example) => example.group === group.key).map((example) => {
            const molecule = exampleMolecule(example.key);
            const label = localizedName(example.names);
            return h(
              'button',
              {
                key: example.key,
                type: 'button',
                className: 'cse-example',
                title: t('loadExample', { name: label }),
                onClick: () => props.onLoadExample(example),
              },
              h(ThumbSvg, { molecule, width: 74, height: 50 }),
              h('span', { className: 'cse-example-name' }, label),
            );
          }),
        ),
      ),
    ),
  );
}

function EditorPage() {
  useLocaleRevision();
  useColorScheme();
  const [initial] = useState(() => loadPersisted() || { name: '', molecule: createMolecule(), library: [] });
  const [molecule, setMolecule] = useState(initial.molecule);
  const [name, setName] = useState(initial.name);
  const [library, setLibrary] = useState(initial.library);
  const [tool, setTool] = useState('draw');
  const [element, setElement] = useState('C');
  const [bondOrder, setBondOrder] = useState(1);
  const [ringKey, setRingKey] = useState('benzene');
  const [selection, setSelection] = useState([]);
  const [view, setView] = useState({ scale: BOND_PX, panX: 0, panY: 0 });
  const [fitToken, setFitToken] = useState(1);
  const [history, setHistory] = useState({ past: [], future: [] });
  // With nothing drawn yet, open on the library so examples are one click away.
  const [tab, setTab] = useState(initial.molecule.atoms.length ? 'properties' : 'library');
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState('');
  const [message, setMessage] = useState(null);
  const [stereoDropped, setStereoDropped] = useState(!!initial.stereoDropped);
  const [quickSmiles, setQuickSmiles] = useState('');
  const [quickError, setQuickError] = useState('');

  const moleculeRef = useRef(molecule);
  moleculeRef.current = molecule;
  const nameRef = useRef(name);
  nameRef.current = name;
  const loadedRef = useRef(false);

  const stats = useMemo(() => moleculeStats(molecule), [molecule]);
  const smiles = useMemo(() => (molecule.atoms.length ? writeSmiles(molecule) : ''), [molecule]);

  const commit = useCallback((next, note) => {
    if (!next) return;
    const previous = moleculeRef.current;
    if (next === previous) return;
    setMolecule(next);
    moleculeRef.current = next;
    const snapshot = { molecule: previous, name: nameRef.current, stereoDropped, fit: false, restoreName: false };
    setHistory((current) => ({ past: current.past.concat([snapshot]).slice(-80), future: [] }));
    loadedRef.current = false;
    if (note) setMessage({ kind: 'ok', text: note });
  }, [stereoDropped]);

  const undo = useCallback(() => {
    if (!history.past.length) return;
    const entry = history.past[history.past.length - 1];
    setHistory({
      past: history.past.slice(0, -1),
      future: [{ molecule, name, stereoDropped, fit: loadedRef.current, restoreName: false }]
        .concat(history.future)
        .slice(0, 80),
    });
    setMolecule(entry.molecule);
    moleculeRef.current = entry.molecule;
    // Only a document boundary restores the name: a renamed drawing keeps its
    // name when an edit is undone.
    if (entry.restoreName) {
      setName(entry.name);
      nameRef.current = entry.name;
    }
    setStereoDropped(!!entry.stereoDropped);
    loadedRef.current = !!entry.fit;
    setSelection([]);
    if (entry.fit) setFitToken((value) => value + 1);
  }, [history, molecule, name, stereoDropped]);

  const redo = useCallback(() => {
    if (!history.future.length) return;
    const entry = history.future[0];
    setHistory({
      past: history.past
        .concat([{ molecule, name, stereoDropped, fit: loadedRef.current, restoreName: false }])
        .slice(-80),
      future: history.future.slice(1),
    });
    setMolecule(entry.molecule);
    moleculeRef.current = entry.molecule;
    if (entry.restoreName) {
      setName(entry.name);
      nameRef.current = entry.name;
    }
    setStereoDropped(!!entry.stereoDropped);
    loadedRef.current = !!entry.fit;
    setSelection([]);
    if (entry.fit) setFitToken((value) => value + 1);
  }, [history, molecule, name, stereoDropped]);

  const loadStructure = useCallback((next, label, options) => {
    if (!next) return;
    const previous = moleculeRef.current;
    const previousName = nameRef.current;
    setMolecule(next);
    moleculeRef.current = next;
    // A load replaces the document but stays undoable: keep the old snapshot.
    setHistory((current) => ({
      past: current.past
        .concat([{ molecule: previous, name: previousName, stereoDropped, fit: loadedRef.current, restoreName: true }])
        .slice(-80),
      future: [],
    }));
    setSelection([]);
    setImportError('');
    if (label !== undefined) {
      setName(label);
      nameRef.current = label;
    }
    setStereoDropped(!!(options && options.stereoDropped));
    loadedRef.current = true;
    setFitToken((value) => value + 1);
  }, [stereoDropped]);

  const buildFromSmiles = useCallback(() => {
    const source = quickSmiles.trim();
    if (!source) return;
    try {
      const parsed = parseAny(source);
      loadStructure(parsed.molecule, parsed.title !== undefined ? parsed.title : '', parsed);
      setQuickError('');
      setQuickSmiles('');
      setTab('properties');
      setMessage({
        kind: parsed.stereoDropped ? 'warn' : 'ok',
        text: parsed.stereoDropped ? t('stereoDropped') : t('loaded'),
      });
    } catch (error) {
      setQuickError(t('importFailed', { message: error && error.message ? error.message : String(error) }));
    }
  }, [quickSmiles, loadStructure]);

  const clearCanvas = useCallback(() => {
    loadStructure(createMolecule(), '');
    setMessage({ kind: 'ok', text: t('cleared') });
  }, [loadStructure]);

  const cleanUp = useCallback(() => {
    const current = moleculeRef.current;
    if (!current.atoms.length) return;
    commit(layoutMolecule(cloneMolecule(current)));
    setFitToken((value) => value + 1);
  }, [commit]);

  const applyElement = useCallback(
    (symbol) => {
      const current = moleculeRef.current;
      const targets = new Set(selection);
      if (!targets.size) return;
      const next = cloneMolecule(current);
      for (const atom of next.atoms) {
        if (targets.has(atom.id)) atom.el = symbol;
      }
      commit(next);
    },
    [selection, commit],
  );

  const applyBondOrder = useCallback(
    (order) => {
      const current = moleculeRef.current;
      const atoms = new Set(selection);
      if (!atoms.size) return;
      const next = cloneMolecule(current);
      for (const bond of next.bonds) {
        if (atoms.has(bond.a) && atoms.has(bond.b)) bond.order = order;
      }
      commit(next);
    },
    [selection, commit],
  );

  const applyCharge = useCallback(
    (delta) => {
      const current = moleculeRef.current;
      const targets = new Set(selection);
      if (!targets.size) return;
      const next = cloneMolecule(current);
      for (const atom of next.atoms) {
        if (!targets.has(atom.id)) continue;
        atom.charge = Math.max(-3, Math.min(3, (atom.charge || 0) + delta));
      }
      commit(next);
    },
    [selection, commit],
  );

  const notice = useCallback((text, kind) => {
    if (text) setMessage({ kind: kind || 'warn', text });
  }, []);

  const copy = useCallback(async (text, label) => {
    if (!text) return;
    const ok = await copyText(text);
    setMessage({ kind: ok ? 'ok' : 'error', text: ok ? t('copied') + (label ? ' · ' + label : '') : t('copyFailed') });
  }, []);

  const copyPrompt = useCallback(async () => {
    if (!moleculeRef.current.atoms.length) return;
    const ok = await copyText(
      agentPrompt(moleculeRef.current, nameRef.current, { stereoDropped }),
    );
    setMessage({ kind: ok ? 'ok' : 'error', text: ok ? t('copiedForAgent') : t('copyFailed') });
  }, [stereoDropped]);

  const downloadMol = useCallback(() => {
    if (!moleculeRef.current.atoms.length) return;
    const text = writeMolfile(moleculeRef.current, nameRef.current || t('molecule'));
    const ok = downloadText(safeFileName(nameRef.current) + '.mol', text);
    setMessage({ kind: ok ? 'ok' : 'error', text: ok ? t('downloaded') : t('downloadFailed') });
  }, []);

  const downloadSvg = useCallback(() => {
    if (!moleculeRef.current.atoms.length) return;
    const ok = downloadText(safeFileName(nameRef.current) + '.svg', moleculeSvg(moleculeRef.current), 'image/svg+xml;charset=utf-8');
    setMessage({ kind: ok ? 'ok' : 'error', text: ok ? t('downloaded') : t('downloadFailed') });
  }, []);

  const doImport = useCallback(() => {
    try {
      const parsed = parseAny(importText);
      loadStructure(parsed.molecule, parsed.title !== undefined ? parsed.title : '', parsed);
      setMessage({
        kind: parsed.stereoDropped ? 'warn' : 'ok',
        text: parsed.stereoDropped ? t('stereoDropped') : t('loaded'),
      });
      setTab('properties');
    } catch (error) {
      setImportError(t('importFailed', { message: error && error.message ? error.message : String(error) }));
    }
  }, [importText, loadStructure]);

  const saveCurrent = useCallback(() => {
    if (!moleculeRef.current.atoms.length) return;
    const label = nameRef.current.trim() || t('untitled');
    const entry = {
      id: 'saved-' + Date.now(),
      name: label,
      molecule: cloneMolecule(moleculeRef.current),
      updatedAt: Date.now(),
      stereoDropped,
    };
    setLibrary((list) => [entry].concat(list).slice(0, 60));
    if (library.length >= 60) setMessage({ kind: 'warn', text: t('libraryFull') });
    else setMessage({ kind: 'ok', text: t('saved') });
  }, [library.length, stereoDropped]);

  const openSaved = useCallback(
    (entry) => {
      loadStructure(cloneMolecule(entry.molecule), entry.name || '', { stereoDropped: entry.stereoDropped });
      setMessage({ kind: 'ok', text: t('loaded') });
    },
    [loadStructure],
  );

  const deleteSaved = useCallback((entry) => {
    const name = entry.name || t('untitled');
    const ask = typeof window !== 'undefined' && typeof window.confirm === 'function';
    if (ask && !window.confirm(t('deleteConfirm', { name }))) return;
    setLibrary((list) => list.filter((item) => item.id !== entry.id));
    setMessage({ kind: 'ok', text: t('deletedSaved', { name }) });
  }, []);

  const loadExample = useCallback(
    (example) => {
      const next = exampleMolecule(example.key);
      if (!next) return;
      loadStructure(cloneMolecule(next), localizedName(example.names));
      setMessage({ kind: 'ok', text: t('loaded') });
    },
    [loadStructure],
  );

  const persistRef = useRef(null);
  persistRef.current = { name, molecule, library, stereoDropped };
  useEffect(() => {
    const timer = setTimeout(() => {
      savePersisted(persistRef.current);
    }, 350);
    return () => {
      clearTimeout(timer);
      // Flush when the panel closes or the document changes; no edit is lost.
      savePersisted(persistRef.current);
    };
  }, [name, molecule, library, stereoDropped]);

  useEffect(() => {
    if (!message) return undefined;
    const timer = setTimeout(() => setMessage(null), 3600);
    return () => clearTimeout(timer);
  }, [message]);

  const removeSelection = useCallback(() => {
    if (!selection.length) return;
    commit(removeAtoms(moleculeRef.current, selection));
    setSelection([]);
  }, [selection, commit]);

  const shortcuts = useRef(null);
  shortcuts.current = { undo, redo, removeSelection, selection: () => selection, escape: () => setSelection([]) };
  useEffect(() => {
    const onKey = (event) => {
      const target = event.target;
      const tag = target && target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (target && target.isContentEditable)) return;
      const meta = event.metaKey || event.ctrlKey;
      const key = String(event.key || '').toLowerCase();
      if (meta && key === 'z') {
        event.preventDefault();
        if (event.shiftKey) shortcuts.current.redo();
        else shortcuts.current.undo();
        return;
      }
      if (meta && key === 'y') {
        event.preventDefault();
        shortcuts.current.redo();
        return;
      }
      if (event.key === 'Delete' || event.key === 'Backspace') {
        if (shortcuts.current.selection().length) {
          event.preventDefault();
          shortcuts.current.removeSelection();
        }
        return;
      }
      if (event.key === 'Escape') shortcuts.current.escape();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const hasAtoms = molecule.atoms.length > 0;
  const issueIds = useMemo(() => new Set(stats.issues.map((issue) => issue.atomId)), [stats]);
  const canvasSummary = hasAtoms
    ? t('statusCounts', { atoms: stats.heavyAtoms, bonds: stats.bonds, rings: stats.rings }) +
      '. ' +
      t('formula') +
      ' ' +
      stats.formula +
      '. SMILES: ' +
      smiles
    : t('emptyHint');
  const messageClass = message
    ? message.kind === 'error'
      ? 'cse-error'
      : message.kind === 'warn'
        ? 'cse-warn'
        : 'cse-ok'
    : 'cse-muted';
  const tabs = [
    { key: 'properties', label: t('properties') },
    { key: 'structure', label: t('structure') },
    { key: 'library', label: t('library') },
  ];

  return h(
    'div',
    { className: 'cse-page' },
    h(
      'header',
      { className: 'cse-header' },
      h(
        'div',
        { className: 'cse-header-text' },
        h('h1', { className: 'cse-title' }, t('title')),
        h(
          'p',
          { className: 'cse-subtitle' },
          hasAtoms
            ? t('statusCounts', { atoms: stats.heavyAtoms, bonds: stats.bonds, rings: stats.rings }) +
                ' · ' +
                stats.formula +
                ' · ' +
                stats.molecularWeight.toFixed(2) +
                ' g/mol'
            : t('subtitle'),
        ),
      ),
      h(
        'div',
        { className: 'cse-header-actions' },
        h('input', {
          className: 'cse-input',
          value: name,
          placeholder: t('namePlaceholder'),
          'aria-label': t('namePlaceholder'),
          spellCheck: false,
          onChange: (event) => setName(event.target.value.slice(0, 80)),
        }),
        h('button', { type: 'button', className: 'cse-btn', title: t('newHint'), onClick: clearCanvas }, t('newMolecule')),
        h('button', { type: 'button', className: 'cse-btn', title: t('copyForAgentHint'), disabled: !hasAtoms, onClick: copyPrompt }, t('copyForAgent')),
        h('button', { type: 'button', className: 'cse-btn cse-btn-primary', title: t('saveHint'), disabled: !hasAtoms, onClick: saveCurrent }, t('save')),
      ),
    ),
    h(Toolbar, {
      tool,
      setTool,
      element,
      setElement,
      bondOrder,
      setBondOrder,
      ringKey,
      setRingKey,
      selection,
      applyElement,
      applyBondOrder,
      applyCharge,
      canUndo: history.past.length > 0,
      canRedo: history.future.length > 0,
      undo,
      redo,
      cleanUp,
      clearCanvas,
      hasAtoms,
    }),
    h(
      'div',
      { className: 'cse-body' },
      h(
        'div',
        { className: 'cse-canvas-pane' },
        h(
          'form',
          {
            className: 'cse-quick',
            onSubmit: (event) => {
              event.preventDefault();
              buildFromSmiles();
            },
          },
          h('label', { className: 'cse-quick-label', htmlFor: 'cse-quick-input' }, t('quickSmilesLabel')),
          h('input', {
            id: 'cse-quick-input',
            className: 'cse-quick-input',
            value: quickSmiles,
            placeholder: t('quickPlaceholder'),
            title: t('quickHint'),
            spellCheck: false,
            autoComplete: 'off',
            'aria-label': t('quickPlaceholder'),
            'aria-invalid': quickError ? true : undefined,
            'aria-describedby': quickError ? 'cse-quick-error' : undefined,
            onChange: (event) => {
              setQuickSmiles(event.target.value);
              if (quickError) setQuickError('');
            },
          }),
          h(
            'button',
            { type: 'submit', className: 'cse-btn', disabled: !quickSmiles.trim() },
            t('buildStructure'),
          ),
          quickError
            ? h('span', { id: 'cse-quick-error', className: 'cse-quick-error cse-error', role: 'alert' }, quickError)
            : null,
        ),
        h(StructureCanvas, {
          molecule,
          view,
          setView,
          tool,
          element,
          bondOrder,
          ringKey,
          selection,
          setSelection,
          onCommit: commit,
          onNotice: notice,
          issues: issueIds,
          summary: canvasSummary,
          fitToken,
        }),
      ),
      h(
        'aside',
        { className: 'cse-panel' },
        h(
          'div',
          { className: 'cse-tabs', role: 'tablist', 'aria-label': t('title') },
          tabs.map((entry) =>
            h(
              'button',
              {
                key: entry.key,
                type: 'button',
                role: 'tab',
                id: 'cse-tab-' + entry.key,
                'aria-selected': tab === entry.key,
                'aria-controls': 'cse-panel-body',
                tabIndex: tab === entry.key ? 0 : -1,
                className: 'cse-tab' + (tab === entry.key ? ' cse-tab-on' : ''),
                onClick: () => setTab(entry.key),
                onKeyDown: (event) => {
                  if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
                  event.preventDefault();
                  const order = tabs.findIndex((candidate) => candidate.key === tab);
                  const step = event.key === 'ArrowRight' ? 1 : -1;
                  const next = tabs[(order + step + tabs.length) % tabs.length].key;
                  setTab(next);
                  if (typeof document !== 'undefined') {
                    const node = document.getElementById('cse-tab-' + next);
                    if (node && node.focus) node.focus();
                  }
                },
              },
              entry.label,
            ),
          ),
        ),
        h(
          'div',
          { className: 'cse-panel-body', role: 'tabpanel', id: 'cse-panel-body', 'aria-labelledby': 'cse-tab-' + tab },
          tab === 'properties'
            ? h(PropertiesTab, { molecule, stats, stereoDropped, onCopyPrompt: copyPrompt })
            : tab === 'structure'
              ? h(StructureTab, {
                  molecule,
                  smiles,
                  hasAtoms,
                  importText,
                  setImportText,
                  importError,
                  onImport: doImport,
                  onCopy: copy,
                  onCopySmiles: () => copy(smiles, 'SMILES'),
                  onCopyMol: () => copy(writeMolfile(molecule, name || t('molecule')), t('molfile')),
                  onDownloadMol: downloadMol,
                  onDownloadSvg: downloadSvg,
                  onCopyPrompt: copyPrompt,
                })
              : h(LibraryTab, {
                  molecule,
                  library,
                  hasAtoms,
                  onSave: saveCurrent,
                  onLoadExample: loadExample,
                  onOpenSaved: openSaved,
                  onDeleteSaved: deleteSaved,
                }),
        ),
      ),
    ),
    h(
      'footer',
      { className: 'cse-status', role: 'status' },
      h(
        'span',
        { className: messageClass },
        message ? message.text : hasAtoms ? t('statusCounts', { atoms: stats.heavyAtoms, bonds: stats.bonds, rings: stats.rings }) : t('emptyHint'),
      ),
      h('span', { className: 'cse-muted cse-status-keys' }, t('shortcutHint')),
    ),
  );
}
