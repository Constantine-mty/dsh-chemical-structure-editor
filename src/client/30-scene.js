// SVG scene for a molecule. Pure functions of (molecule, viewport), so the
// render tests can inspect the produced element tree without a DOM.

const SVG_FONT = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Helvetica, Arial, sans-serif';

function atomLabelLayout(atom, hydrogen, fontPx) {
  const symbol = atom.el;
  const symbolWidth = symbol.length * fontPx * 0.63;
  const withHydrogen = hydrogen > 0;
  const hydrogenWidth = withHydrogen ? fontPx * 0.56 + (hydrogen > 1 ? fontPx * 0.36 : 0) : 0;
  const chargeWidth = atom.charge ? fontPx * 0.4 * String(Math.abs(atom.charge)).length + fontPx * 0.25 : 0;
  return {
    symbol,
    withHydrogen,
    symbolWidth,
    hydrogenWidth,
    chargeWidth,
    total: symbolWidth + hydrogenWidth + chargeWidth,
  };
}

function labelText(atom, hydrogen, fontPx, force) {
  return atomLabel(
    atom.el,
    atom.charge,
    hydrogen,
    !!force || atom.h !== undefined || atom.el !== 'C',
  );
}

function structureScene(options) {
  const molecule = options.molecule;
  const view = options.view || { scale: BOND_PX, panX: 0, panY: 0 };
  const width = options.width || 640;
  const height = options.height || 440;
  const selected = options.selected || new Set();
  const hoverAtom = options.hoverAtom !== undefined ? options.hoverAtom : null;
  const hoverBond = options.hoverBond !== undefined ? options.hoverBond : null;
  const preview = options.preview || null;
  const showSelection = options.showSelection !== false;
  const dimmed = !!options.dimmed;
  const minimal = !!options.minimal;

  const hydrogensById = hydrogens(molecule);
  const issues = options.issues || null;
  const fontPx = Math.max(9, Math.min(26, view.scale * 0.44));
  const toScreen = (atom) => projectPoint(view, width, height, atom.x, atom.y);
  const atomsById = new Map(molecule.atoms.map((atom) => [atom.id, atom]));
  const connected = new Set();
  for (const bond of molecule.bonds) {
    connected.add(bond.a);
    connected.add(bond.b);
  }

  const radiusFor = (atom) => {
    const text = labelText(atom, hydrogensById.get(atom.id), fontPx, !connected.has(atom.id));
    if (!text) return 0;
    const layout = atomLabelLayout(atom, hydrogensById.get(atom.id), fontPx);
    return layout.total / 2 + 2;
  };

  const bondLines = [];
  const offset = Math.max(2.2, Math.min(5, view.scale * 0.075));
  for (const bond of molecule.bonds) {
    const a = atomsById.get(bond.a);
    const b = atomsById.get(bond.b);
    if (!a || !b) continue;
    const p = toScreen(a);
    const q = toScreen(b);
    const trimA = radiusFor(a);
    const trimB = radiusFor(b);
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const length = Math.hypot(dx, dy) || 1;
    const ux = dx / length;
    const uy = dy / length;
    const start = { x: p.x + ux * trimA, y: p.y + uy * trimA };
    const end = { x: q.x - ux * trimB, y: q.y - uy * trimB };
    const nx = -uy * offset;
    const ny = ux * offset;
    const dragging = options.previewBondId === bond.id;
    const active = hoverBond === bond.id || dragging;
    const stroke = active ? 'var(--dsw-alias-brand-primary)' : 'currentColor';
    const common = {
      stroke,
      strokeWidth: active ? 3.4 : 2,
      strokeLinecap: 'round',
      vectorEffect: 'non-scaling-stroke',
      opacity: dimmed ? 0.45 : 1,
    };
    const line = (from, to, extra) =>
      h('line', {
        key: bond.id + ':' + (extra || ''),
        x1: from.x.toFixed(2),
        y1: from.y.toFixed(2),
        x2: to.x.toFixed(2),
        y2: to.y.toFixed(2),
        ...common,
      });
    if (bond.order === 1) {
      bondLines.push(line(start, end));
    } else if (bond.order === 2) {
      bondLines.push(
        line({ x: start.x + nx, y: start.y + ny }, { x: end.x + nx, y: end.y + ny }, 'a'),
        line({ x: start.x - nx, y: start.y - ny }, { x: end.x - nx, y: end.y - ny }, 'b'),
      );
    } else {
      bondLines.push(
        line(start, end, 'c'),
        line({ x: start.x + nx, y: start.y + ny }, { x: end.x + nx, y: end.y + ny }, 'a'),
        line({ x: start.x - nx, y: start.y - ny }, { x: end.x - nx, y: end.y - ny }, 'b'),
      );
    }
  }

  const atomElements = [];
  for (const atom of molecule.atoms) {
    const hydrogen = hydrogensById.get(atom.id);
    const point = toScreen(atom);
    // A single unconnected carbon is methane; naming it keeps the first click visible.
    const text = labelText(atom, hydrogen, fontPx, !connected.has(atom.id));
    const color = elementColorFor(atom.el);
    if (issues && issues.has(atom.id)) {
      atomElements.push(
        h('circle', {
          key: 'issue-' + atom.id,
          cx: point.x.toFixed(2),
          cy: point.y.toFixed(2),
          r: Math.max(11, radiusFor(atom) + 6).toFixed(2),
          fill: 'none',
          stroke: 'var(--dsw-alias-state-warn-primary)',
          strokeWidth: 2,
          strokeDasharray: '4 3',
          vectorEffect: 'non-scaling-stroke',
        }),
      );
    }
    if (minimal) {
      if (atom.el !== 'C' || !connected.has(atom.id)) {
        atomElements.push(
          h('circle', {
            key: 'dot-' + atom.id,
            cx: point.x.toFixed(2),
            cy: point.y.toFixed(2),
            r: atom.el === 'C' ? 2 : 3,
            fill: atom.el === 'C' ? 'currentColor' : color,
          }),
        );
      }
      continue;
    }
    if (showSelection && selected.has(atom.id)) {
      const radius = radiusFor(atom) + 7;
      atomElements.push(
        h('circle', {
          key: 'sel-' + atom.id,
          cx: point.x.toFixed(2),
          cy: point.y.toFixed(2),
          r: Math.max(11, radius).toFixed(2),
          fill: 'var(--dsw-alias-brand-primary)',
          opacity: 0.14,
        }),
        h('circle', {
          key: 'selr-' + atom.id,
          cx: point.x.toFixed(2),
          cy: point.y.toFixed(2),
          r: Math.max(11, radius).toFixed(2),
          fill: 'none',
          stroke: 'var(--dsw-alias-brand-primary)',
          strokeWidth: 2,
          vectorEffect: 'non-scaling-stroke',
        }),
      );
    }
    if (hoverAtom === atom.id) {
      atomElements.push(
        h('circle', {
          key: 'hover-' + atom.id,
          cx: point.x.toFixed(2),
          cy: point.y.toFixed(2),
          r: Math.max(10, radiusFor(atom) + 4).toFixed(2),
          fill: 'var(--dsw-alias-brand-primary)',
          opacity: 0.16,
        }),
      );
    }
    if (!text) {
      // A lone atom has no bond to mark it, so draw the vertex itself.
      if (!connected.has(atom.id) && !minimal) {
        atomElements.push(
          h('circle', {
            key: 'vertex-' + atom.id,
            cx: point.x.toFixed(2),
            cy: point.y.toFixed(2),
            r: Math.max(2.4, fontPx * 0.16).toFixed(2),
            fill: color,
          }),
        );
      }
      continue;
    }
    const layout = atomLabelLayout(atom, hydrogen, fontPx);
    const left = point.x - layout.total / 2;
    const symbolCenter = left + layout.symbolWidth / 2;
    const pieces = [
      h(
        'text',
        {
          key: 'sym-' + atom.id,
          x: symbolCenter.toFixed(2),
          y: point.y.toFixed(2),
          fill: color,
          fontFamily: SVG_FONT,
          fontSize: fontPx.toFixed(1),
          fontWeight: 600,
          textAnchor: 'middle',
          dominantBaseline: 'central',
          opacity: dimmed ? 0.5 : 1,
        },
        layout.symbol,
      ),
    ];
    if (layout.withHydrogen) {
      pieces.push(
        h(
          'text',
          {
            key: 'h-' + atom.id,
            x: (left + layout.symbolWidth).toFixed(2),
            y: (point.y + fontPx * 0.26).toFixed(2),
            fill: color,
            fontFamily: SVG_FONT,
            fontSize: (fontPx * 0.74).toFixed(1),
            fontWeight: 600,
            textAnchor: 'start',
            dominantBaseline: 'central',
            opacity: dimmed ? 0.5 : 1,
          },
          h('tspan', { fontSize: (fontPx * 0.74).toFixed(1) }, 'H'),
          hydrogen > 1 ? h('tspan', { fontSize: (fontPx * 0.56).toFixed(1), dy: fontPx * 0.16 }, String(hydrogen)) : null,
        ),
      );
    }
    if (atom.charge) {
      const sign = atom.charge > 0 ? '+' : '-';
      const magnitude = Math.abs(atom.charge);
      pieces.push(
        h(
          'text',
          {
            key: 'q-' + atom.id,
            x: (left + layout.total - layout.chargeWidth * 0.55).toFixed(2),
            y: (point.y - fontPx * 0.42).toFixed(2),
            fill: color,
            fontFamily: SVG_FONT,
            fontSize: (fontPx * 0.62).toFixed(1),
            fontWeight: 700,
            textAnchor: 'middle',
            dominantBaseline: 'central',
          },
          (magnitude > 1 ? String(magnitude) : '') + sign,
        ),
      );
    }
    atomElements.push(h('g', { key: 'atom-' + atom.id }, pieces));
  }

  const overlays = [];
  if (preview) {
    overlays.push(
      h('line', {
        key: 'preview-bond',
        x1: preview.x1,
        y1: preview.y1,
        x2: preview.x2,
        y2: preview.y2,
        stroke: 'var(--dsw-alias-brand-primary)',
        strokeWidth: 2.5,
        strokeDasharray: '6 5',
        strokeLinecap: 'round',
      }),
    );
  }

  return h('g', { key: 'scene' }, bondLines, atomElements, overlays);
}

function StructureSvg(props) {
  const width = props.width || 640;
  const height = props.height || 440;
  const interactive = props.interactive !== false;
  return h(
    'svg',
    {
      ref: props.svgRef,
      className: props.className || 'cse-svg',
      width,
      height,
      viewBox: '0 0 ' + width + ' ' + height,
      role: interactive ? 'application' : props.role || 'img',
      tabIndex: interactive ? 0 : undefined,
      'aria-label': props.ariaLabel || t('title'),
      'aria-describedby': props.ariaDescribedBy,
      style: { display: 'block', touchAction: interactive ? 'none' : 'auto' },
      onKeyDown: props.onKeyDown,
      onPointerDown: props.onPointerDown,
      onPointerMove: props.onPointerMove,
      onPointerUp: props.onPointerUp,
      onPointerCancel: props.onPointerCancel,
      onPointerLeave: props.onPointerLeave,
      onDoubleClick: props.onDoubleClick,
    },
    h('rect', { x: 0, y: 0, width, height, fill: 'transparent' }),
    structureScene({
      molecule: props.molecule,
      view: props.view,
      width,
      height,
      selected: props.selected,
      hoverAtom: props.hoverAtom,
      hoverBond: props.hoverBond,
      preview: props.preview,
      dimmed: props.dimmed,
      issues: props.issues,
    }),
  );
}

/** Small non-interactive thumbnail used by the library list. */
function ThumbSvg(props) {
  const width = props.width || 78;
  const height = props.height || 56;
  const molecule = props.molecule;
  const box = bounds(molecule);
  const empty = !box || !molecule.atoms.length;
  const scale = empty
    ? 18
    : Math.max(
        6,
        Math.min(
          42,
          Math.min((width - 12) / Math.max(box.width + 0.6, 0.6), (height - 10) / Math.max(box.height + 0.6, 0.6)),
        ),
      );
  const cx = empty ? 0 : (box.minX + box.maxX) / 2;
  const cy = empty ? 0 : (box.minY + box.maxY) / 2;
  const view = { scale, panX: -cx * scale, panY: cy * scale };
  return h(
    'svg',
    {
      className: 'cse-thumb',
      width,
      height,
      viewBox: '0 0 ' + width + ' ' + height,
      'aria-hidden': true,
      focusable: false,
    },
    h('rect', { x: 0, y: 0, width, height, fill: 'transparent' }),
    structureScene({
      molecule,
      view,
      width,
      height,
      selected: null,
      hoverAtom: null,
      hoverBond: null,
      preview: null,
      minimal: true,
    }),
  );
}
