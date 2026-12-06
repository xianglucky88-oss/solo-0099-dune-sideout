import {exert} from './fatigue.js';
import {landing} from './line-call.js';
export function attack(team, playerIndex, set, plan, wind, restricted = []) {
  const player = team.players[playerIndex];
  const forceLimit = restricted.includes(playerIndex);
  const force = !forceLimit && set.quality >= 3 && player.stamina >= 15 ? plan.force : 'safe';
  const difficulty = Math.min(4, set.quality + (force === 'power' ? 1 : -1));
  exert(player, force === 'power' ? 12 : 6);
  return {zone:landing(plan.target, wind, force), difficulty:Math.max(0,difficulty), force};
}
