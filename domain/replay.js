import {newMatch} from './initialize.js';
import {play} from './turn.js';
import {timeoutConfirm} from './timeout.js';
import {list} from '../core/validation.js';
import {requireValue} from '../core/validation.js';

function step(state, entry) {
  if (entry && typeof entry === 'object' && entry.type === 'timeout') {
    return timeoutConfirm(state, entry.team, entry.suggestion);
  }
  return play(state, entry);
}

export function replay(input, decisions) {
  return list(decisions,0,139,'回放指令').reduce(step,newMatch(input));
}

export function confirmEntry(team, suggestion) {
  requireValue(Number.isInteger(team) && team >= 0 && team <= 1, '队伍无效');
  requireValue(suggestion && typeof suggestion === 'object', '建议无效');
  return {type:'timeout', team, suggestion};
}
