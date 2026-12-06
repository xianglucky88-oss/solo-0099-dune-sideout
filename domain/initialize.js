import {version} from '../core/validation.js';
import {teams} from './teams.js';
import {rules} from './rules.js';
export function newMatch(input) {
  version(input);
  return {teams:teams(input.teams), rules:rules(input), score:[0,0], server:0, nextServer:[0,0], end:0, rally:1, log:[], finished:false, last:null, timeout:freshTimeout(1)};
}

export function freshTimeout(rally) {
  return {rally, used:[false,false], forceSafe:[[],[]], confirmations:[null,null], lockedBy:null};
}
