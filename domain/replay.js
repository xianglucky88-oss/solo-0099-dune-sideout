import {newMatch} from './initialize.js';
import {play} from './turn.js';
import {list} from '../core/validation.js';
export function replay(input, decisions) {
  return list(decisions,0,69,'回放指令').reduce(play,newMatch(input));
}
