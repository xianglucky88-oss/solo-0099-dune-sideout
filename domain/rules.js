import {integer} from '../core/validation.js';
export function rules(input) {
  return {target:integer(input.target, 3, 25, '制胜分'), cap:integer(input.cap, input.target + 1, 35, '封顶分'), seed:integer(input.seed, 0, 0xffffffff, '场号')};
}
