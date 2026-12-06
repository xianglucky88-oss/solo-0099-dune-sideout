export const RECOVERY = {normal:4, side:11};
export function exert(player, cost) { player.stamina = Math.max(0, player.stamina - cost); }
export function recover(teams, amount) {
  for (const team of teams) for (const player of team.players) player.stamina = Math.min(100, player.stamina + amount);
}
export function rest(teams, endChange) { recover(teams, endChange ? RECOVERY.side : RECOVERY.normal); }
