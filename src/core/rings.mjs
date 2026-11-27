/**
 * Ring perception.
 *
 * For every bond we search the shortest cycle through that bond. Candidates
 * larger than `MAX_RING_SIZE` are ignored, and a candidate whose atoms are a
 * strict superset of an already accepted ring is a composite of smaller rings
 * (naphthalene's 10-membered outline, cubane's 8-ring, ...) and is dropped.
 * The result is a small set of real rings plus the ring systems they form,
 * which the 2D layout uses as rigid templates.
 */

import { adjacency, findBondBetween } from './model.mjs';

export const MAX_RING_SIZE = 10;

function shortestPath(adj, from, to, forbiddenBond) {
  const previous = new Map();
  const queue = [from];
  previous.set(from, null);
  while (queue.length) {
    const current = queue.shift();
    if (current === to) break;
    for (const link of adj.get(current) || []) {
      if (link.bondId === forbiddenBond) continue;
      if (previous.has(link.atomId)) continue;
      previous.set(link.atomId, current);
      queue.push(link.atomId);
    }
  }
  if (!previous.has(to)) return null;
  const path = [];
  let cursor = to;
  while (cursor !== null && cursor !== undefined) {
    path.push(cursor);
    cursor = previous.get(cursor);
  }
  path.reverse();
  return path;
}

function atomSet(cycle) {
  return new Set(cycle);
}

function isSubset(smaller, larger) {
  if (smaller.size >= larger.size) return false;
  for (const value of smaller) {
    if (!larger.has(value)) return false;
  }
  return true;
}

/**
 * @returns {{ rings: number[][], ringBonds: Set<number>, ringAtoms: Set<number>,
 *   systems: { rings: number[][], atoms: Set<number> }[] }}
 */
export function perceiveRings(mol) {
  const adj = adjacency(mol);
  const candidates = [];
  const seen = new Set();
  for (const bond of mol.bonds) {
    const path = shortestPath(adj, bond.a, bond.b, bond.id);
    if (!path) continue;
    const size = path.length;
    if (size < 3 || size > MAX_RING_SIZE) continue;
    const key = [...path].sort((a, b) => a - b).join(',');
    if (seen.has(key)) continue;
    seen.add(key);
    candidates.push(path);
  }
  candidates.sort((a, b) => a.length - b.length || a[0] - b[0]);

  const accepted = [];
  const acceptedSets = [];
  for (const cycle of candidates) {
    const set = atomSet(cycle);
    let composite = false;
    for (const other of acceptedSets) {
      if (isSubset(other, set)) {
        composite = true;
        break;
      }
    }
    if (composite) continue;
    accepted.push(cycle);
    acceptedSets.push(set);
  }

  const ringBonds = new Set();
  const ringAtoms = new Set();
  for (const cycle of accepted) {
    for (let index = 0; index < cycle.length; index += 1) {
      const a = cycle[index];
      const b = cycle[(index + 1) % cycle.length];
      ringAtoms.add(a);
      ringAtoms.add(b);
      const bond = findBondBetween(mol, a, b);
      if (bond) ringBonds.add(bond.id);
    }
  }

  // Ring systems: rings connected through a shared bond or atom.
  const parent = accepted.map((_, index) => index);
  const find = (index) => {
    let cursor = index;
    while (parent[cursor] !== cursor) cursor = parent[cursor];
    return cursor;
  };
  const union = (a, b) => {
    const rootA = find(a);
    const rootB = find(b);
    if (rootA !== rootB) parent[rootB] = rootA;
  };
  for (let i = 0; i < accepted.length; i += 1) {
    for (let j = i + 1; j < accepted.length; j += 1) {
      const shared = accepted[i].some((id) => accepted[j].includes(id));
      if (shared) union(i, j);
    }
  }
  const groups = new Map();
  accepted.forEach((cycle, index) => {
    const root = find(index);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push(cycle);
  });
  const systems = [...groups.values()].map((rings) => {
    const atoms = new Set();
    for (const cycle of rings) for (const id of cycle) atoms.add(id);
    return { rings, atoms };
  });

  return { rings: accepted, ringBonds, ringAtoms, systems };
}

export function ringSizes(mol) {
  return perceiveRings(mol).rings.map((cycle) => cycle.length).sort((a, b) => a - b);
}
