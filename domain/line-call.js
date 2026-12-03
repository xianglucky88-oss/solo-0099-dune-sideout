import {drift} from './wind.js';
export function landing(target, wind, force) {
  const column = drift(target, wind, force);
  return column < 0 || column > 2 ? null : Math.floor(target / 3) * 3 + column;
}
