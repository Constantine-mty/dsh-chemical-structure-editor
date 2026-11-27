// Interactive drawing canvas. All chemistry mutations go through onCommit so
// the page can keep one undo history for every tool.

function pointToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSquared = dx * dx + dy * dy;
  if (!lengthSquared) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSquared));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** Screen-space hit test used by every tool: atoms first, then bonds. */
function hitTestMolecule(molecule, view, width, height, point) {
  const hydrogenMap = hydrogens(molecule);
  const connected = new Set();
  for (const bond of molecule.bonds) {
    connected.add(bond.a);
    connected.add(bond.b);
  }
  const fontPx = Math.max(9, Math.min(26, view.scale * 0.44));
  for (const atom of molecule.atoms) {
    const screen = projectPoint(view, width, height, atom.x, atom.y);
    const hydrogen = hydrogenMap.get(atom.id);
    const text = labelText(atom, hydrogen, fontPx, !connected.has(atom.id));
    const radius = text
      ? Math.max(ATOM_HIT, atomLabelLayout(atom, hydrogen, fontPx).total / 2 + 5)
      : ATOM_HIT;
    if (Math.hypot(screen.x - point.x, screen.y - point.y) <= radius) {
      return { kind: 'atom', id: atom.id, atom };
    }
  }
  for (const bond of molecule.bonds) {
    const a = molecule.atoms.find((atom) => atom.id === bond.a);
    const b = molecule.atoms.find((atom) => atom.id === bond.b);
    if (!a || !b) continue;
    const pa = projectPoint(view, width, height, a.x, a.y);
    const pb = projectPoint(view, width, height, b.x, b.y);
    if (pointToSegment(point.x, point.y, pa.x, pa.y, pb.x, pb.y) <= BOND_HIT) {
      return { kind: 'bond', id: bond.id, bond };
    }
  }
  return { kind: 'none' };
}

function snapNewAtom(anchor, target) {
  const dx = target.x - anchor.x;
  const dy = target.y - anchor.y;
  const distance = Math.hypot(dx, dy);
  if (!(distance > 0.12)) return null;
  const angle = Math.atan2(dy, dx);
  const snapped = Math.round(angle / (Math.PI / 6)) * (Math.PI / 6);
  const length = Math.max(0.75, Math.min(2.6, Math.round(distance * 4) / 4));
  return { x: anchor.x + Math.cos(snapped) * length, y: anchor.y + Math.sin(snapped) * length };
}

function StructureCanvas(props) {
  const hostRef = useRef(null);
  const svgRef = useRef(null);
  const dragRef = useRef(null);
  // Start at zero and wait for the first measurement: a real size must not be
  // confused with a placeholder when the first fit is computed.
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [hover, setHover] = useState({ atomId: null, bondId: null });
  const [preview, setPreview] = useState(null);
  const [previewMol, setPreviewMol] = useState(null);
  const molecule = previewMol || props.molecule;
  const view = props.view;
  const tool = props.tool;
  const selected = useMemo(() => new Set(props.selection || []), [props.selection]);
  const sizeRef = useRef(size);
  sizeRef.current = size;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    const measure = () => {
      const rect = host.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize({ width: Math.round(rect.width), height: Math.round(rect.height) });
      }
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(host);
    return () => observer.disconnect();
  }, []);

  const fittedTokenRef = useRef(-1);
  useEffect(() => {
    if (!size.width || !size.height) return;
    // Fit for a load/fit request, and once when the canvas is first measured.
    if (fittedTokenRef.current === (props.fitToken || 0)) return;
    fittedTokenRef.current = props.fitToken || 0;
    props.setView(fitView(props.molecule, size.width, size.height));
  }, [props.fitToken, size.width, size.height]);

  useEffect(() => {
    const node = svgRef.current;
    if (!node) return undefined;
    const onWheel = (event) => {
      event.preventDefault();
      const rect = node.getBoundingClientRect();
      const sx = event.clientX - rect.left;
      const sy = event.clientY - rect.top;
      const factor = Math.exp(-event.deltaY * 0.0016);
      props.setView((current) =>
        zoomView(current, sizeRef.current.width, sizeRef.current.height, sx, sy, factor),
      );
    };
    node.addEventListener('wheel', onWheel, { passive: false });
    return () => node.removeEventListener('wheel', onWheel);
  }, [props.setView]);

  const localPoint = (event) => {
    // currentTarget is authoritative during the handler; the ref covers the
    // native wheel listener, which has no React currentTarget.
    const node =
      event && event.currentTarget && event.currentTarget.getBoundingClientRect
        ? event.currentTarget
        : svgRef.current;
    if (!node) return { x: 0, y: 0 };
    const rect = node.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };

  const hitTest = (point) => hitTestMolecule(molecule, view, size.width, size.height, point);

  const commit = (next, message) => {
    if (next) props.onCommit(next, message);
  };

  const setSelection = (ids) => props.setSelection(ids);

  const beginPan = (point, event) => {
    dragRef.current = {
      kind: 'pan',
      start: point,
      view: { ...view },
      moved: false,
      pointerId: event.pointerId,
    };
  };

  const startBond = (fromId, point, event) => {
    dragRef.current = { kind: 'bond', fromId, start: point, moved: false, pointerId: event.pointerId };
  };

  const startNewAtomBond = (anchor, point, event) => {
    dragRef.current = {
      kind: 'new',
      anchor,
      start: point,
      moved: false,
      pointerId: event.pointerId,
    };
    const screen = projectPoint(view, size.width, size.height, anchor.x, anchor.y);
    setPreview({ x1: screen.x, y1: screen.y, x2: point.x, y2: point.y });
  };

  const startMove = (ids, point, event) => {
    const snapshot = molecule.atoms
      .filter((atom) => ids.includes(atom.id))
      .map((atom) => ({ id: atom.id, x: atom.x, y: atom.y }));
    dragRef.current = {
      kind: 'move',
      start: point,
      ids,
      snapshot,
      moved: false,
      pointerId: event.pointerId,
    };
  };

  const capture = (event) => {
    const node = svgRef.current;
    if (!node || !node.setPointerCapture || event.pointerId === undefined) return;
    try {
      node.setPointerCapture(event.pointerId);
    } catch (error) {
      /* capture is best effort; release still ends the gesture */
    }
  };

  const release = (event) => {
    const node = svgRef.current;
    if (!node || !node.releasePointerCapture || event.pointerId === undefined) return;
    try {
      if (node.hasPointerCapture && node.hasPointerCapture(event.pointerId)) node.releasePointerCapture(event.pointerId);
    } catch (error) {
      /* ignore */
    }
  };

  const onPointerDown = (event) => {
    if (event.button !== 0 && event.button !== 1) return;
    event.preventDefault();
    capture(event);
    const point = localPoint(event);
    const hit = hitTest(point);
    if (event.button === 1) {
      event.preventDefault();
      beginPan(point, event);
      return;
    }
    if (event.shiftKey && tool === 'draw') {
      beginPan(point, event);
      return;
    }

    if (tool === 'draw') {
      if (hit.kind === 'atom') {
        setSelection([hit.id]);
        startBond(hit.id, point, event);
        return;
      }
      if (hit.kind === 'bond') {
        const order = hit.bond.order === 1 ? 2 : hit.bond.order === 2 ? 3 : 1;
        const next = cloneMolecule(molecule);
        const target = next.bonds.find((bond) => bond.id === hit.id);
        if (target) target.order = order;
        commit(next);
        return;
      }
      const chem = unprojectPoint(view, size.width, size.height, point.x, point.y);
      startNewAtomBond(chem, point, event);
      return;
    }

    if (tool === 'select') {
      if (hit.kind === 'bond') {
        if (props.onNotice) props.onNotice(t('selectBondHint'));
        setSelection([]);
        beginPan(point, event);
        return;
      }
      if (hit.kind === 'atom') {
        let nextSelection;
        if (event.shiftKey) {
          nextSelection = selected.has(hit.id)
            ? [...selected].filter((id) => id !== hit.id)
            : [...selected, hit.id];
        } else {
          nextSelection = selected.has(hit.id) ? [...selected] : [hit.id];
        }
        setSelection(nextSelection);
        startMove(nextSelection, point, event);
        return;
      }
      setSelection([]);
      beginPan(point, event);
      return;
    }

    if (tool === 'erase') {
      if (hit.kind === 'atom') {
        commit(removeAtoms(molecule, [hit.id]));
        setSelection([]);
        return;
      }
      if (hit.kind === 'bond') {
        commit(removeBonds(molecule, [hit.id]));
        return;
      }
      return;
    }

    if (tool === 'ring') {
      const chem = unprojectPoint(view, size.width, size.height, point.x, point.y);
      const target = { x: chem.x, y: chem.y };
      if (hit.kind === 'bond') target.bondId = hit.id;
      else if (hit.kind === 'atom') target.atomId = hit.id;
      const next = stampRing(molecule, props.ringKey, target);
      if (next) commit(next);
      else if (props.onNotice) {
        props.onNotice(t(target.bondId || target.atomId ? 'ringBlocked' : 'ringNoSpace'));
      }
      return;
    }
  };

  const onPointerMove = (event) => {
    const point = localPoint(event);
    const drag = dragRef.current;
    if (!drag) {
      const hit = hitTest(point);
      setHover({
        atomId: hit.kind === 'atom' ? hit.id : null,
        bondId: hit.kind === 'bond' ? hit.id : null,
      });
      return;
    }
    const movedEnough = Math.hypot(point.x - drag.start.x, point.y - drag.start.y) > 3;

    if (drag.kind === 'pan') {
      const dx = point.x - drag.start.x;
      const dy = point.y - drag.start.y;
      props.setView({
        scale: drag.view.scale,
        panX: drag.view.panX + dx,
        panY: drag.view.panY + dy,
      });
      return;
    }

    if (drag.kind === 'bond' || drag.kind === 'new') {
      if (movedEnough) drag.moved = true;
      const hit = hitTest(point);
      const fromScreen =
        drag.kind === 'bond'
          ? projectPoint(
              view,
              size.width,
              size.height,
              molecule.atoms.find((atom) => atom.id === drag.fromId).x,
              molecule.atoms.find((atom) => atom.id === drag.fromId).y,
            )
          : projectPoint(view, size.width, size.height, drag.anchor.x, drag.anchor.y);
      const target = hit.kind === 'atom' ? projectPoint(view, size.width, size.height, hit.atom.x, hit.atom.y) : point;
      setPreview({ x1: fromScreen.x, y1: fromScreen.y, x2: target.x, y2: target.y });
      setHover({
        atomId: hit.kind === 'atom' ? hit.id : null,
        bondId: hit.kind === 'bond' ? hit.id : null,
      });
      return;
    }

    if (drag.kind === 'move') {
      const dx = (point.x - drag.start.x) / view.scale;
      const dy = -(point.y - drag.start.y) / view.scale;
      if (Math.abs(dx) + Math.abs(dy) > 0.02) drag.moved = true;
      const next = cloneMolecule(molecule);
      for (const entry of drag.snapshot) {
        const atom = next.atoms.find((candidate) => candidate.id === entry.id);
        if (atom) {
          atom.x = entry.x + dx;
          atom.y = entry.y + dy;
        }
      }
      setPreviewMol(next);
    }
  };

  const finish = (event) => {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    release(event);
    setPreview(null);
    const point = localPoint(event);
    const hit = hitTest(point);

    if (drag.kind === 'move') {
      if (drag.moved) commit(previewMol);
      setPreviewMol(null);
      return;
    }

    if (drag.kind === 'bond') {
      if (hit.kind === 'atom' && hit.id !== drag.fromId) {
        const next = cloneMolecule(molecule);
        const linked = addBond(next, drag.fromId, hit.id, props.bondOrder);
        if (linked) commit(linked.molecule);
        return;
      }
      if (!drag.moved) {
        setSelection([drag.fromId]);
        return;
      }
      const anchor = molecule.atoms.find((atom) => atom.id === drag.fromId);
      const chem = unprojectPoint(view, size.width, size.height, point.x, point.y);
      const target = snapNewAtom(anchor, chem);
      if (!target) return;
      let next = cloneMolecule(molecule);
      const added = addAtom(next, { el: props.element, x: target.x, y: target.y });
      next = added.molecule;
      const linked = addBond(next, drag.fromId, added.atom.id, props.bondOrder);
      commit(linked ? linked.molecule : next);
      return;
    }

    if (drag.kind === 'new') {
      if (!drag.moved || (hit.kind === 'atom' && Math.hypot(point.x - drag.start.x, point.y - drag.start.y) < 5)) {
        const added = addAtom(molecule, { el: props.element, x: drag.anchor.x, y: drag.anchor.y });
        commit(added.molecule);
        return;
      }
      let next = addAtom(molecule, { el: props.element, x: drag.anchor.x, y: drag.anchor.y });
      next = next.molecule;
      if (hit.kind === 'atom') {
        const linked = addBond(next, next.atoms[next.atoms.length - 1].id, hit.id, props.bondOrder);
        commit(linked ? linked.molecule : next);
        return;
      }
      const chem = unprojectPoint(view, size.width, size.height, point.x, point.y);
      const target = snapNewAtom(drag.anchor, chem);
      if (!target) {
        commit(next);
        return;
      }
      const added = addAtom(next, { el: props.element, x: target.x, y: target.y });
      next = added.molecule;
      const linked = addBond(next, next.atoms[next.atoms.length - 2].id, added.atom.id, props.bondOrder);
      commit(linked ? linked.molecule : next);
      return;
    }

    if (drag.kind === 'pan' && !drag.moved && tool === 'select') setSelection([]);
  };

  const onKeyDown = (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key;
    if (key === 'Enter') {
      event.preventDefault();
      const center = unprojectPoint(view, size.width, size.height, size.width / 2, size.height / 2);
      const added = addAtom(molecule, { el: props.element, x: center.x, y: center.y });
      commit(added.molecule);
      return;
    }
    if (key === 'ArrowLeft' || key === 'ArrowRight' || key === 'ArrowUp' || key === 'ArrowDown') {
      event.preventDefault();
      const step = 24;
      props.setView({
        scale: view.scale,
        panX: view.panX + (key === 'ArrowLeft' ? -step : key === 'ArrowRight' ? step : 0),
        panY: view.panY + (key === 'ArrowUp' ? -step : key === 'ArrowDown' ? step : 0),
      });
      return;
    }
    if (key === '+' || key === '=') {
      event.preventDefault();
      props.setView((current) => zoomView(current, size.width, size.height, size.width / 2, size.height / 2, 1.25));
      return;
    }
    if (key === '-' || key === '_') {
      event.preventDefault();
      props.setView((current) => zoomView(current, size.width, size.height, size.width / 2, size.height / 2, 1 / 1.25));
    }
  };

  const cursor =
    tool === 'draw' ? 'crosshair' : tool === 'erase' ? 'cell' : tool === 'ring' ? 'copy' : 'default';

  return h(
    'div',
    { ref: hostRef, className: 'cse-canvas', style: { cursor } },
    h(StructureSvg, {
      svgRef,
      molecule,
      view,
      width: size.width,
      height: size.height,
      selected,
      hoverAtom: hover.atomId,
      hoverBond: hover.bondId,
      preview,
      issues: props.issues,
      interactive: true,
      ariaLabel: props.summary || t('title') + '. ' + t('canvasHelp'),
      ariaDescribedBy: 'cse-canvas-help',
      onKeyDown,
      onPointerDown,
      onPointerMove,
      onPointerUp: finish,
      onPointerCancel: finish,
      onPointerLeave: () => {
        if (!dragRef.current) setHover({ atomId: null, bondId: null });
      },
    }),
    molecule.atoms.length === 0
      ? h(
          'div',
          { className: 'cse-empty' },
          h('p', { className: 'cse-empty-title' }, t('emptyTitle')),
          h('p', { className: 'cse-empty-hint' }, t('emptyHint')),
        )
      : null,
    h('p', { id: 'cse-canvas-help', className: 'cse-sr' }, t('canvasHelp')),
    h(
      'div',
      { className: 'cse-zoom-controls' },
      h(
        'button',
        {
          type: 'button',
          className: 'cse-icon-btn',
          title: t('zoomOut'),
          'aria-label': t('zoomOut'),
          onClick: () =>
            props.setView((current) =>
              zoomView(current, size.width, size.height, size.width / 2, size.height / 2, 1 / 1.25),
            ),
        },
        '−',
      ),
      h('span', { className: 'cse-zoom-label' }, Math.round((view.scale / BOND_PX) * 100) + '%'),
      h(
        'button',
        {
          type: 'button',
          className: 'cse-icon-btn',
          title: t('zoomIn'),
          'aria-label': t('zoomIn'),
          onClick: () =>
            props.setView((current) =>
              zoomView(current, size.width, size.height, size.width / 2, size.height / 2, 1.25),
            ),
        },
        '+',
      ),
      h(
        'button',
        {
          type: 'button',
          className: 'cse-icon-btn cse-icon-btn-wide',
          title: t('fitHint'),
          'aria-label': t('fit'),
          onClick: () => props.setView(fitView(molecule, size.width, size.height)),
        },
        t('fit'),
      ),
    ),
  );
}
