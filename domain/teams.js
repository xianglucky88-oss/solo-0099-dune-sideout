import {list, text} from '../core/validation.js';
export function teams(input) {
  return list(input, 2, 2, '球队').map(team => ({
    name:text(team.name, '队名'),
    players:list(team.players, 2, 2, '队员').map(name => ({name:text(name, '队员名'), stamina:100}))
  }));
}
