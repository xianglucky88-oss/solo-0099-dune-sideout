import {exert} from './fatigue.js';
import {landing} from './line-call.js';
export function serve(state, plan, wind) {
  const index = state.nextServer[state.server];
  const player = state.teams[state.server].players[index];
  exert(player, plan.force === 'power' ? 8 : 4);
  return {index, zone:landing(plan.target, wind, plan.force), difficulty:plan.force === 'power' ? 2 : 1};
}
