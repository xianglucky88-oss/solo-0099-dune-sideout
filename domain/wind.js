import {roll} from './random.js';
export function wind(state) { return (roll(state, 12) < .5 ? -1 : 1) * (state.end ? -1 : 1); }
export function drift(target, wind, force) { return target % 3 + wind * Number(force === 'power'); }
