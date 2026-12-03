export function exert(player, cost) { player.stamina = Math.max(0, player.stamina - cost); }
export function rest(teams, endChange) {
  for (const team of teams) for (const player of team.players) player.stamina = Math.min(100, player.stamina + (endChange ? 11 : 4));
}
