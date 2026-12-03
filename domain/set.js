import {exert} from './fatigue.js';
export function setBall(team, pass) {
  const setter = 1 - pass.passer;
  const player = team.players[setter];
  const quality = Math.max(0, pass.quality - Number(player.stamina < 35));
  exert(player, 3);
  return {setter, quality};
}
