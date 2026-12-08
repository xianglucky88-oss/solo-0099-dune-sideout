import {integer, requireValue} from '../core/validation.js';
import {distance, zones} from './court.js';

export const MAX_DEPTH = 2;
const NEIGHBORS = [
  [1, 3], [0, 2, 4], [1, 5], [0, 4], [1, 3, 5], [2, 4]
];

export function emptySand() {
  return [Array(6).fill(0), Array(6).fill(0)];
}

// 开局沙况由场号决定：每实体半场每格坑深 0–2，可由开局输入复现。
export function initialSand(seed) {
  return [0, 1].map(court => Array.from({length: zones.length}, (_, cell) => {
    const mixed = Math.imul(seed ^ Math.imul(court + 1, 2246822519) ^ Math.imul(cell + 7, 3266489917), 1597334677);
    return (mixed >>> 0) % 3;
  }));
}

export function cellDepth(value, label) {
  return integer(value, 0, MAX_DEPTH, label);
}

export function enterCost(sand, cell) {
  return 1 + sand[cell];
}

// 从阵型起点朝落格横竖跑，入格耗费为 1 加坑深，起点免费。
// 邻接顺序固定，保证等耗路线选择可复现，回放能复原同一路线及踏痕。
export function cheapestPath(sand, start, target) {
  const costs = Array(6).fill(Infinity);
  const previous = Array(6).fill(-1);
  costs[start] = 0;
  const settled = new Set();
  while (settled.size < 6) {
    let current = -1;
    for (let cell = 0; cell < 6; cell += 1) {
      if (!settled.has(cell) && (current === -1 || costs[cell] < costs[current])) current = cell;
    }
    if (current === -1 || costs[current] === Infinity) break;
    if (current === target) break;
    settled.add(current);
    for (const next of NEIGHBORS[current]) {
      const candidate = costs[current] + enterCost(sand, next);
      if (candidate < costs[next]) {
        costs[next] = candidate;
        previous[next] = current;
      }
    }
  }
  const route = [];
  for (let cell = target; cell !== -1; cell = previous[cell]) route.push(cell);
  route.reverse();
  return {start, target, cost: costs[target], route, steps: distance(start, target)};
}

// 实际一传后，所跑最省路线的入格立即加深一级，最多两级。
export function deepenFootprints(sand, route) {
  const footprints = [];
  for (const cell of route) {
    if (cell === route[0]) continue;
    if (sand[cell] < MAX_DEPTH) {
      sand[cell] += 1;
      footprints.push(cell);
    }
  }
  return footprints;
}

export function rakeCell(sand, cell) {
  requireValue(sand[cell] > 0, '该格已平，耙沙被拒绝');
  sand[cell] -= 1;
  return sand[cell];
}

export function snapshot(sand) {
  return sand.map(court => [...court]);
}
