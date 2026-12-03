import {distance, mirror} from './court.js';
import {formations} from './formation.js';
import {exert} from './fatigue.js';
export function reception(team, plan, ball) {
  const positions = formations[plan.formation];
  const gaps = positions.map(position => distance(position, mirror(ball.zone)));
  const passer = gaps[0] <= gaps[1] ? 0 : 1;
  const player = team.players[passer];
  const quality = Math.max(0, 6 - gaps[passer] - ball.difficulty - (player.stamina < 30 ? 2 : 0));
  exert(player, 4 + gaps[passer]);
  return {passer, quality};
}
