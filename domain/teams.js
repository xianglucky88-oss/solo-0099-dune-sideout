import {list, text, number} from '../core/validation.js';
function player(entry, teamIndex, playerIndex) {
  if (typeof entry === 'string') return {name:text(entry, '队员名'), stamina:100};
  const name = text(entry?.name, '队员名');
  const stamina = number(entry.stamina ?? 100, 0, 100, `${teamIndex === 0 ? '本方' : '对方'}第${playerIndex + 1}名队员体力`);
  return {name, stamina};
}
export function teams(input) {
  return list(input, 2, 2, '球队').map((team, teamIndex) => ({
    name:text(team.name, '队名'),
    players:list(team.players, 2, 2, '队员').map((entry, playerIndex) => player(entry, teamIndex, playerIndex))
  }));
}
