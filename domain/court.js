import {integer} from '../core/validation.js';
export const zones = ['左前','中前','右前','左后','中后','右后'];
export function zone(value) { return integer(value, 0, zones.length - 1, '目标区'); }
export function distance(a, b) { return Math.abs(a % 3 - b % 3) + Math.abs(Math.floor(a / 3) - Math.floor(b / 3)); }
export function mirror(zone) { return Math.floor(zone / 3) * 3 + 2 - zone % 3; }
