/**
 * 2D coordinate generation.
 *
 * Ring systems are laid out from regular-polygon templates (a fused ring is
 * anchored on its shared bond), acyclic parts grow from placed atoms toward
 * the direction with the most free space, and a short relaxation pass removes
 * remaining crowding. The result is normalised so the mean bond length is 1.0
 * in chemical units.
 */

import { adjacency } from './model.mjs';
import { perceiveRings } from './rings.mjs';

const TWO_PI = Math.PI * 2;
const CANDIDATE_ANGLES = 24;

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function bondKey(a, b) {
  return a < b ? a + ':' + b : b + ':' + a;
}

function minDistance(point, positions, exclude) {
  let best = Infinity;
  for (const [id, other] of positions) {
    if (exclude && exclude.has(id)) continue;
    const value = Math.hypot(point.x - other.x, point.y - other.y);
    if (value < best) best = value;
  }
  return best;
}

function centroidOf(positions, subset) {
  let x = 0;
  let y = 0;
  let count = 0;
  for (const id of subset) {
    const point = positions.get(id);
    if (!point) continue;
    x += point.x;
    y += point.y;
    count += 1;
  }
  if (!count) return { x: 0, y: 0 };
  return { x: x / count, y: y / count };
}

function layoutRingSystem(mol, system, positions, bondSet) {
  const rings = system.rings.slice().sort((a, b) => b.length - a.length || a[0] - b[0]);
  const placed = new Set();
  const radius = 1 / (2 * Math.sin(Math.PI / rings[0].length));
  rings[0].forEach((id, index) => {
    const angle = -Math.PI / 2 + (index * TWO_PI) / rings[0].length;
    positions.set(id, { x: radius * Math.cos(angle), y: radius * Math.sin(angle) });
    placed.add(id);
  });

  const pending = rings.slice(1);
  let progress = true;
  while (pending.length && progress) {
    progress = false;
    for (let index = 0; index < pending.length; index += 1) {
      const ring = pending[index];
      const shared = ring.filter((id) => placed.has(id));
      if (shared.length >= 2 && anchorRing(ring, positions, placed, bondSet)) {
        pending.splice(index, 1);
        index -= 1;
        progress = true;
      } else if (shared.length === 1 && spiroRing(ring, shared[0], positions, placed)) {
        pending.splice(index, 1);
        index -= 1;
        progress = true;
      }
    }
  }
  for (const ring of pending) freeRing(ring, positions, placed);
}

function anchorRing(ring, positions, placed, bondSet) {
  const count = ring.length;
  let anchor = -1;
  for (let index = 0; index < count; index += 1) {
    const a = ring[index];
    const b = ring[(index + 1) % count];
    if (placed.has(a) && placed.has(b) && bondSet.has(bondKey(a, b))) {
      anchor = index;
      break;
    }
  }
  if (anchor < 0) return false;
  const p = positions.get(ring[anchor]);
  const q = positions.get(ring[(anchor + 1) % count]);
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  const side = Math.hypot(dx, dy);
  if (!(side > 0.05)) return false;
  const apothem = side / (2 * Math.tan(Math.PI / count));
  const radius = side / (2 * Math.sin(Math.PI / count));
  const nx = -dy / side;
  const ny = dx / side;
  const mid = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  const ringSet = new Set(ring);

  let best = null;
  for (const sign of [1, -1]) {
    const center = { x: mid.x + nx * apothem * sign, y: mid.y + ny * apothem * sign };
    const startAngle = Math.atan2(p.y - center.y, p.x - center.x);
    const clockwise = sign < 0;
    const candidate = new Map();
    ring.forEach((id, index) => {
      const offset = (index - anchor + count) % count;
      const angle = startAngle + (clockwise ? -1 : 1) * (offset * TWO_PI) / count;
      candidate.set(id, { x: center.x + radius * Math.cos(angle), y: center.y + radius * Math.sin(angle) });
    });
    const target = candidate.get(ring[(anchor + 1) % count]);
    if (distance(target, q) > 0.25) continue;
    let clearance = Infinity;
    for (const [id, point] of candidate) {
      if (placed.has(id)) continue;
      clearance = Math.min(clearance, minDistance(point, positions, null));
    }
    if (!best || clearance > best.clearance) best = { candidate, clearance };
  }
  if (!best) return false;
  for (const [id, point] of best.candidate) {
    positions.set(id, point);
    placed.add(id);
  }
  void ringSet;
  return true;
}

function spiroRing(ring, anchorId, positions, placed) {
  const count = ring.length;
  const radius = 1 / (2 * Math.sin(Math.PI / count));
  const anchor = positions.get(anchorId);
  const centerOfMass = centroidOf(positions, placed);
  let baseAngle = Math.atan2(anchor.y - centerOfMass.y, anchor.x - centerOfMass.x);
  if (!Number.isFinite(baseAngle)) baseAngle = 0;
  const anchorIndex = ring.indexOf(anchorId);

  let best = null;
  for (let step = 0; step < CANDIDATE_ANGLES; step += 1) {
    const angle = baseAngle + (step * TWO_PI) / CANDIDATE_ANGLES;
    const center = { x: anchor.x + Math.cos(angle) * radius, y: anchor.y + Math.sin(angle) * radius };
    const anchorAngle = Math.atan2(anchor.y - center.y, anchor.x - center.x);
    const candidate = new Map();
    ring.forEach((id, index) => {
      const delta = ((index - anchorIndex) * TWO_PI) / count;
      candidate.set(id, {
        x: center.x + radius * Math.cos(anchorAngle + delta),
        y: center.y + radius * Math.sin(anchorAngle + delta),
      });
    });
    let clearance = Infinity;
    for (const [id, point] of candidate) {
      if (id === anchorId || placed.has(id)) continue;
      clearance = Math.min(clearance, minDistance(point, positions, null));
    }
    if (!best || clearance > best.clearance) best = { candidate, clearance };
  }
  if (!best) return false;
  best.candidate.forEach((point, id) => {
    positions.set(id, point);
    placed.add(id);
  });
  return true;
}

function freeRing(ring, positions, placed) {
  const count = ring.length;
  const radius = 1 / (2 * Math.sin(Math.PI / count));
  const centerOfMass = centroidOf(positions, placed);
  let best = null;
  for (let step = 0; step < CANDIDATE_ANGLES; step += 1) {
    const angle = (step * TWO_PI) / CANDIDATE_ANGLES;
    const center = {
      x: centerOfMass.x + Math.cos(angle) * (radius + 2.2),
      y: centerOfMass.y + Math.sin(angle) * (radius + 2.2),
    };
    const candidate = new Map();
    ring.forEach((id, index) => {
      const start = -Math.PI / 2 + (index * TWO_PI) / count;
      candidate.set(id, {
        x: center.x + radius * Math.cos(start),
        y: center.y + radius * Math.sin(start),
      });
    });
    let clearance = Infinity;
    for (const point of candidate.values()) {
      clearance = Math.min(clearance, minDistance(point, positions, null));
    }
    if (!best || clearance > best.clearance) best = { candidate, clearance };
  }
  if (!best) return;
  best.candidate.forEach((point, id) => {
    positions.set(id, point);
    placed.add(id);
  });
}

/**
 * Pick the unit direction from `anchorId` toward a new neighbour: 120 degrees
 * off the anchor's existing bonds, then the free-space score decides.
 */
function chooseDirection(adj, anchorId, positions) {
  const origin = positions.get(anchorId);
  const directions = [];
  for (const link of adj.get(anchorId) || []) {
    const point = positions.get(link.atomId);
    if (!point) continue;
    directions.push(Math.atan2(point.y - origin.y, point.x - origin.x));
  }
  const preferred = [];
  if (directions.length >= 2) {
    const sumX = directions.reduce((sum, angle) => sum + Math.cos(angle), 0);
    const sumY = directions.reduce((sum, angle) => sum + Math.sin(angle), 0);
    preferred.push(Math.atan2(-sumY, -sumX));
  } else if (directions.length === 1) {
    preferred.push(directions[0] + (TWO_PI * 2) / 3, directions[0] - (TWO_PI * 2) / 3);
  } else {
    preferred.push(0, Math.PI / 3);
  }

  const scoreAngle = (angle) => {
    const point = { x: origin.x + Math.cos(angle), y: origin.y + Math.sin(angle) };
    let clearance = Math.min(minDistance(point, positions, new Set([anchorId])), 3);
    let crowding = 0;
    for (const existing of directions) {
      const delta = Math.abs(normaliseAngle(angle - existing));
      if (delta < Math.PI / 3) crowding += (Math.PI / 3 - delta) / (Math.PI / 3);
    }
    return clearance - crowding * 0.6;
  };

  let best = null;
  for (const angle of preferred) {
    const score = scoreAngle(angle) + 0.35;
    if (!best || score > best.score) best = { angle, score };
  }
  for (let step = 0; step < CANDIDATE_ANGLES; step += 1) {
    const angle = (step * TWO_PI) / CANDIDATE_ANGLES;
    const score = scoreAngle(angle);
    if (!best || score > best.score) best = { angle, score };
  }
  return best.angle;
}

function normaliseAngle(angle) {
  let value = angle;
  while (value > Math.PI) value -= TWO_PI;
  while (value < -Math.PI) value += TWO_PI;
  return value;
}

function growChains(mol, adj, positions) {
  if (!positions.size) {
    const seed = mol.atoms
      .slice()
      .sort((a, b) => (adj.get(b.id) || []).length - (adj.get(a.id) || []).length || a.id - b.id)[0];
    if (seed) positions.set(seed.id, { x: 0, y: 0 });
  }
  let progress = true;
  while (progress) {
    progress = false;
    for (const atom of mol.atoms) {
      if (positions.has(atom.id)) continue;
      const anchors = (adj.get(atom.id) || []).filter((link) => positions.has(link.atomId));
      if (!anchors.length) continue;
      const anchorId = anchors[0].atomId;
      const origin = positions.get(anchorId);
      const angle = chooseDirection(adj, anchorId, positions);
      positions.set(atom.id, {
        x: origin.x + Math.cos(angle),
        y: origin.y + Math.sin(angle),
      });
      progress = true;
    }
  }
  // Fully disconnected atoms (no bonds anywhere) still need distinct spots.
  let offset = 2;
  for (const atom of mol.atoms) {
    if (positions.has(atom.id)) continue;
    positions.set(atom.id, { x: offset, y: 0 });
    offset += 1.5;
  }
}

function relax(mol, adj, positions, rings, bridged) {
  const ids = mol.atoms.map((atom) => atom.id);
  // Ring atoms keep their geometry from chord constraints, so they never repel
  // each other. Everything else does, including 1-3 pairs on chains and
  // pendant groups: without that, two exocyclic atoms (two sulfonyl oxygens,
  // two methyls on one carbon) can fold onto the same spot.
  const systemOf = new Map();
  const bridgedSystems = new Set();
  rings.systems.forEach((system, index) => {
    for (const id of system.atoms) systemOf.set(id, index);
    if (bridged && system.rings.some((ring) => bridged.has(ring))) bridgedSystems.add(index);
  });
  const bonded = new Set(mol.bonds.map((bond) => bondKey(bond.a, bond.b)));
  const repulsion = 1.18;
  const chords = [];
  for (const ring of rings.rings) {
    if (bridged && bridged.has(ring)) continue;
    const count = ring.length;
    const radius = 1 / (2 * Math.sin(Math.PI / count));
    for (let i = 0; i < count; i += 1) {
      for (let j = i + 1; j < count; j += 1) {
        const cyclic = Math.min(j - i, count - (j - i));
        if (cyclic <= 1) continue;
        chords.push({
          a: ring[i],
          b: ring[j],
          target: 2 * radius * Math.sin((Math.PI * cyclic) / count),
          strength: 0.5,
        });
      }
    }
  }
  const ringBonds = rings.ringBonds;

  // Position-based projection: every constraint moves both endpoints toward its
  // target length. Stable at high stiffness, unlike an explicit spring step.
  const project = (aId, bId, target, strength) => {
    const a = positions.get(aId);
    const b = positions.get(bId);
    if (!a || !b) return;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = Math.hypot(dx, dy);
    if (length < 1e-6) return;
    const shift = ((length - target) / length) * 0.5 * strength;
    const fx = dx * shift;
    const fy = dy * shift;
    a.x += fx;
    a.y += fy;
    b.x -= fx;
    b.y -= fy;
  };

  for (let iteration = 0; iteration < 600; iteration += 1) {
    for (const bond of mol.bonds) {
      project(bond.a, bond.b, 1, ringBonds.has(bond.id) ? 0.95 : 0.75);
    }
    for (const chord of chords) project(chord.a, chord.b, chord.target, chord.strength);
    for (let i = 0; i < ids.length; i += 1) {
      for (let j = i + 1; j < ids.length; j += 1) {
        if (bonded.has(bondKey(ids[i], ids[j]))) continue;
        // A well-formed ring system is held by its chord constraints. Bridged
        // systems lose those chords, so their atoms still repel each other.
        const sameSystem = systemOf.has(ids[i]) && systemOf.get(ids[i]) === systemOf.get(ids[j]);
        if (sameSystem && !bridgedSystems.has(systemOf.get(ids[i]))) continue;
        const a = positions.get(ids[i]);
        const b = positions.get(ids[j]);
        if (!a || !b) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const length = Math.hypot(dx, dy);
        if (length >= repulsion || length < 1e-6) continue;
        const shift = ((repulsion - length) / length) * 0.5 * 0.55;
        const fx = dx * shift;
        const fy = dy * shift;
        a.x -= fx;
        a.y -= fy;
        b.x += fx;
        b.y += fy;
      }
    }
  }
  // Final geometry pass: exact unit bonds with the ring shapes kept and no
  // repulsion, so crowding forces never leave a visible stretched bond.
  // Bridged systems have no chords to hold their shape, so this pass would
  // squeeze their atoms back together; they keep the relaxed geometry.
  if (!bridged || bridged.size === 0) {
    for (let iteration = 0; iteration < 80; iteration += 1) {
      for (const bond of mol.bonds) project(bond.a, bond.b, 1, ringBonds.has(bond.id) ? 1 : 0.95);
      for (const chord of chords) project(chord.a, chord.b, chord.target, 0.6);
    }
  }
}

/**
 * Rings that share atoms without sharing a single bond (bridged systems) cannot
 * hold two regular polygons at once; their internal chord constraints are
 * dropped so the bond springs still give unit bonds instead of a squeeze.
 */
function bridgedRings(system, bondSet) {
  const rings = system.rings;
  const flagged = new Set();
  for (let i = 0; i < rings.length; i += 1) {
    for (let j = i + 1; j < rings.length; j += 1) {
      const shared = rings[i].filter((id) => rings[j].includes(id));
      if (shared.length <= 1) continue;
      const fused = shared.length === 2 && bondSet.has(bondKey(shared[0], shared[1]));
      if (fused) continue;
      flagged.add(rings[i]);
      flagged.add(rings[j]);
    }
  }
  return flagged;
}

/** Return a copy of `mol` with generated 2D coordinates. */
export function layoutMolecule(mol) {
  if (!mol.atoms.length) return mol;
  if (mol.atoms.length === 1) return { ...mol, atoms: [{ ...mol.atoms[0], x: 0, y: 0 }] };
  const adj = adjacency(mol);
  const bondSet = new Set(mol.bonds.map((bond) => bondKey(bond.a, bond.b)));
  const rings = perceiveRings(mol);
  const positions = new Map();

  const bridged = new Set();
  for (const system of rings.systems) {
    for (const ring of bridgedRings(system, bondSet)) bridged.add(ring);
  }

  const systems = rings.systems
    .slice()
    .sort((a, b) => b.atoms.size - a.atoms.size || Math.min(...a.atoms) - Math.min(...b.atoms));
  systems.forEach((system, index) => {
    layoutRingSystem(mol, system, positions, bondSet);
    // Ring systems start apart; the relaxation pass joins them at their bonds.
    if (index > 0) {
      for (const id of system.atoms) {
        const point = positions.get(id);
        if (point) point.x += index * 4.6;
      }
    }
  });

  growChains(mol, adj, positions);
  relax(mol, adj, positions, rings, bridged);

  let total = 0;
  let counted = 0;
  for (const bond of mol.bonds) {
    const a = positions.get(bond.a);
    const b = positions.get(bond.b);
    if (!a || !b) continue;
    total += distance(a, b);
    counted += 1;
  }
  const mean = counted ? total / counted : 1;
  const scale = mean > 0.05 ? 1 / mean : 1;

  let cx = 0;
  let cy = 0;
  for (const point of positions.values()) {
    point.x *= scale;
    point.y *= scale;
    cx += point.x;
    cy += point.y;
  }
  const count = positions.size || 1;
  cx /= count;
  cy /= count;

  return {
    ...mol,
    atoms: mol.atoms.map((atom) => {
      const point = positions.get(atom.id) || { x: 0, y: 0 };
      return {
        ...atom,
        x: Number((point.x - cx).toFixed(4)),
        y: Number((point.y - cy).toFixed(4)),
      };
    }),
  };
}

/** Smallest distance between two non-bonded atoms; a cheap crowding check. */
export function crowdingScore(mol) {
  const bonded = new Set(mol.bonds.map((bond) => bondKey(bond.a, bond.b)));
  let worst = Infinity;
  for (const a of mol.atoms) {
    for (const b of mol.atoms) {
      if (a.id >= b.id) continue;
      if (bonded.has(bondKey(a.id, b.id))) continue;
      worst = Math.min(worst, Math.hypot(a.x - b.x, a.y - b.y));
    }
  }
  return Number.isFinite(worst) ? worst : 0;
}
