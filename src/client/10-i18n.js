// Dictionaries and the tiny translate helper. The Host locale service stays
// the source of the active language; `setLocale` is called from its listener.

const DICT = {
  en: {
    title: 'Chemical structure editor',
    subtitle: 'Draw a molecule, load SMILES or a molfile, and hand the structure to the agent.',
    namePlaceholder: 'Molecule name',
    newMolecule: 'New',
    newHint: 'Start an empty canvas',
    save: 'Save',
    saveHint: 'Save this structure to the library',
    saved: 'Saved to the library',
    tools: 'Tools',
    toolDraw: 'Draw',
    toolDrawHint: 'Click to place an atom; drag from an atom to draw a bond; click a bond to change its order',
    toolSelect: 'Select',
    toolSelectHint: 'Click or shift-click atoms, drag to move them, Delete to remove',
    toolErase: 'Erase',
    toolEraseHint: 'Click an atom or a bond to delete it',
    element: 'Atom',
    bond: 'Bond',
    bondSingle: 'Single bond',
    bondDouble: 'Double bond',
    bondTriple: 'Triple bond',
    rings: 'Rings',
    ringBenzene: 'Benzene',
    ringCyclohexane: 'Cyclohexane',
    ringCyclopentane: 'Cyclopentane',
    ringPyridine: 'Pyridine',
    ringNaphthalene: 'Naphthalene',
    cleanUp: 'Clean up',
    cleanUpHint: 'Recalculate a tidy 2D layout',
    fit: 'Fit',
    fitHint: 'Fit the structure in the canvas',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    undo: 'Undo',
    redo: 'Redo',
    undoHint: 'Undo the last change',
    redoHint: 'Redo the last undone change',
    emptyTitle: 'Nothing drawn yet',
    emptyHint: 'Click the canvas to place an atom, or load an example from the Library tab. Copy prompt hands the finished structure to the agent.',
    properties: 'Properties',
    structure: 'Structure',
    library: 'Library',
    formula: 'Formula',
    molecularWeight: 'Molecular weight',
    exactMass: 'Exact mass',
    heavyAtoms: 'Heavy atoms',
    bondsCount: 'Bonds',
    ringsCount: 'Rings',
    ringSizes: 'Ring sizes',
    rotatableBonds: 'Rotatable bonds',
    hDonors: 'H-bond donors',
    hAcceptors: 'H-bond acceptors',
    formalCharge: 'Formal charge',
    noStructure: 'No structure yet.',
    valenceWarning: '{count} atom(s) exceed their normal valence',
    valenceOk: 'All valences consistent',
    smiles: 'SMILES',
    molfile: 'Molfile',
    copy: 'Copy',
    copied: 'Copied to the clipboard',
    copyFailed: 'The clipboard is not available in this view',
    copyForAgent: 'Copy prompt',
    copyForAgentHint: 'Copy a description the agent can read in chat',
    downloadMol: 'Download .mol',
    downloadSvg: 'Download .svg',
    importTitle: 'Import',
    importPlaceholder: 'Paste a SMILES string or a V2000 molfile…',
    load: 'Load',
    loaded: 'Structure loaded',
    importFailed: 'Could not load: {message}',
    exportTitle: 'Export',
    examples: 'Examples',
    groupBasics: 'Common molecules',
    groupDrugs: 'Drugs',
    groupNatural: 'Natural products',
    quickSmilesLabel: 'SMILES',
    quickPlaceholder: 'Paste SMILES, e.g. CC(=O)Oc1ccccc1C(=O)O',
    quickHint: 'SMILES or a V2000 molfile; press Enter to draw it',
    buildStructure: 'Build structure',
    loadExample: 'Load {name}',
    libraryEmpty: 'Saved structures appear here.',
    delete: 'Delete',
    deleteSaved: 'Delete {name}',
    clearCanvas: 'Clear canvas',
    clearHint: 'Remove every atom',
    cleared: 'Canvas cleared',
    statusCounts: '{atoms} atoms · {bonds} bonds · {rings} rings',
    shortcutHint: '⌘Z / Ctrl+Z undo · ⇧⌘Z redo · Delete removes the selection',
    charge: 'Charge',
    chargeUp: 'Increase charge',
    chargeDown: 'Decrease charge',
    copiedForAgent: 'Prompt copied — paste it into a chat prompt',
    stereoDropped: 'Stereochemistry in this input was dropped',
    stereoNote: 'Stereochemistry is not represented',
    selectBondHint: 'Use Erase to delete a bond, or Draw to change its order',
    ringBlocked: 'Cannot fuse a ring here: the valence would be exceeded',
    ringNoSpace: 'Not enough space for a ring here',
    downloaded: 'File downloaded',
    downloadFailed: 'Could not create the file',
    deletedSaved: 'Deleted {name}',
    deleteConfirm: 'Delete "{name}" from the library?',
    libraryFull: 'The library keeps the 60 newest structures',
    canvasHelp: 'Press Enter to place an atom at the centre, arrow keys to pan, plus and minus to zoom.',
    agentBlockTitle: 'Agent prompt',
    agentLead: 'Structure from the chemical structure editor:',
    atoms: 'Atoms',
    molecule: 'Molecule',
    untitled: 'Untitled molecule',
    toolLabel: 'Tool',
    atomLabel: 'Element',
    bondLabel: 'Bond order',
    close: 'Close',
    react: 'React',
    hydrogen: 'Hydrogen',
  },
  zh: {
    title: '化学结构编辑器',
    subtitle: '绘制分子、载入 SMILES 或 molfile，并把结构交给智能体。',
    namePlaceholder: '分子名称',
    newMolecule: '新建',
    newHint: '清空画布重新开始',
    save: '保存',
    saveHint: '把当前结构保存到结构库',
    saved: '已保存到结构库',
    tools: '工具',
    toolDraw: '绘制',
    toolDrawHint: '点击放置原子；从原子拖出化学键；点击化学键切换键级',
    toolSelect: '选择',
    toolSelectHint: '点击或按住 Shift 多选原子，拖动可移动，Delete 删除',
    toolErase: '擦除',
    toolEraseHint: '点击原子或化学键即可删除',
    element: '原子',
    bond: '化学键',
    bondSingle: '单键',
    bondDouble: '双键',
    bondTriple: '三键',
    rings: '环',
    ringBenzene: '苯环',
    ringCyclohexane: '环己烷',
    ringCyclopentane: '环戊烷',
    ringPyridine: '吡啶',
    ringNaphthalene: '萘环',
    cleanUp: '整理',
    cleanUpHint: '重新计算整齐的二维坐标',
    fit: '适应',
    fitHint: '让结构填满画布',
    zoomIn: '放大',
    zoomOut: '缩小',
    undo: '撤销',
    redo: '重做',
    undoHint: '撤销上一步',
    redoHint: '重做被撤销的步骤',
    emptyTitle: '画布还是空的',
    emptyHint: '点击画布放置原子，或在「结构库」标签里载入一个示例。完成后用「复制提示词」交给智能体。',
    properties: '属性',
    structure: '结构',
    library: '结构库',
    formula: '分子式',
    molecularWeight: '分子量',
    exactMass: '精确质量',
    heavyAtoms: '重原子数',
    bondsCount: '化学键数',
    ringsCount: '环数',
    ringSizes: '环大小',
    rotatableBonds: '可旋转键',
    hDonors: '氢键给体',
    hAcceptors: '氢键受体',
    formalCharge: '形式电荷',
    noStructure: '还没有结构。',
    valenceWarning: '{count} 个原子的价键超出正常范围',
    valenceOk: '所有价键正常',
    smiles: 'SMILES',
    molfile: 'Molfile',
    copy: '复制',
    copied: '已复制到剪贴板',
    copyFailed: '当前视图无法访问剪贴板',
    copyForAgent: '复制提示词',
    copyForAgentHint: '复制一段可直接粘贴到对话里的结构描述',
    downloadMol: '下载 .mol',
    downloadSvg: '下载 .svg',
    importTitle: '导入',
    importPlaceholder: '粘贴 SMILES 或 V2000 molfile……',
    load: '载入',
    loaded: '结构已载入',
    importFailed: '载入失败：{message}',
    exportTitle: '导出',
    examples: '示例',
    groupBasics: '常见小分子',
    groupDrugs: '药物',
    groupNatural: '天然产物',
    quickSmilesLabel: 'SMILES',
    quickPlaceholder: '粘贴 SMILES，例如 CC(=O)Oc1ccccc1C(=O)O',
    quickHint: 'SMILES 或 V2000 molfile，回车即可生成',
    buildStructure: '生成结构',
    loadExample: '载入 {name}',
    libraryEmpty: '保存的结构会出现在这里。',
    delete: '删除',
    deleteSaved: '删除 {name}',
    clearCanvas: '清空画布',
    clearHint: '删除所有原子',
    cleared: '画布已清空',
    statusCounts: '{atoms} 个原子 · {bonds} 根键 · {rings} 个环',
    shortcutHint: '⌘Z / Ctrl+Z 撤销 · ⇧⌘Z 重做 · Delete 删除所选',
    charge: '电荷',
    chargeUp: '提高形式电荷',
    chargeDown: '降低形式电荷',
    copiedForAgent: '提示词已复制，粘贴到对话中即可',
    stereoDropped: '输入中的立体化学信息已丢弃',
    stereoNote: '未表示立体化学',
    selectBondHint: '用「擦除」删除化学键，或用「绘制」切换键级',
    ringBlocked: '此处无法并环：会超出原子价键',
    ringNoSpace: '这里放不下这个环',
    downloaded: '文件已下载',
    downloadFailed: '无法创建文件',
    deletedSaved: '已删除 {name}',
    deleteConfirm: '从结构库删除「{name}」吗？',
    libraryFull: '结构库最多保留 60 个结构',
    canvasHelp: '按 Enter 在画布中心放置原子，方向键平移，加减号缩放。',
    agentBlockTitle: '智能体提示词',
    agentLead: '来自化学结构编辑器的结构：',
    atoms: '原子',
    molecule: '分子',
    untitled: '未命名分子',
    toolLabel: '工具',
    atomLabel: '元素',
    bondLabel: '键级',
    close: '关闭',
    react: '反应',
    hydrogen: '氢',
  },
};

let localeId = 'en';
let localeRevision = 0;
const localeListeners = new Set();

function setLocale(id) {
  const next = String(id || '').toLowerCase();
  const resolved = next.startsWith('zh') ? 'zh' : 'en';
  if (resolved === localeId) return;
  localeId = resolved;
  localeRevision += 1;
  for (const listener of [...localeListeners]) {
    try {
      listener();
    } catch (error) {
      /* a broken listener must not block the language switch */
    }
  }
}

let colorScheme = 'light';
let schemeRevision = 0;
const schemeListeners = new Set();

function setColorScheme(scheme) {
  const resolved = scheme === 'dark' ? 'dark' : 'light';
  if (resolved === colorScheme) return;
  colorScheme = resolved;
  schemeRevision += 1;
  for (const listener of [...schemeListeners]) {
    try {
      listener();
    } catch (error) {
      /* keep the theme switch alive */
    }
  }
}

function subscribeColorScheme(listener) {
  schemeListeners.add(listener);
  return () => schemeListeners.delete(listener);
}

function useColorScheme() {
  const [, setTick] = useState(0);
  useEffect(() => subscribeColorScheme(() => setTick((value) => value + 1)), []);
  return schemeRevision;
}

/** Element label color for the active theme scheme. */
function elementColorFor(symbol) {
  return elementColor(symbol, colorScheme);
}

function subscribeLocale(listener) {
  localeListeners.add(listener);
  return () => localeListeners.delete(listener);
}

/** Re-render the calling component when the active language changes. */
function useLocaleRevision() {
  const [, setTick] = useState(0);
  useEffect(() => subscribeLocale(() => setTick((value) => value + 1)), []);
  return localeRevision;
}

/** Proper-noun names carried inline by the library entries. */
function localizedName(names) {
  if (!names) return '';
  return names[localeId] || names.en || '';
}

function t(key, vars) {
  const table = DICT[localeId] || DICT.en;
  const text = table[key] !== undefined ? table[key] : DICT.en[key] !== undefined ? DICT.en[key] : key;
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (match, name) => (vars[name] === undefined ? match : String(vars[name])));
}
