import {roll} from './random.js';
export function tactics(state, other) {
  const coverage = {front:4, deep:2, split:4};
  const force = roll(state, 4) > .72 ? 'power' : 'safe';
  return {formation:roll(state, 7) > .45 ? 'split' : 'deep', target:coverage[other.formation], force};
}
