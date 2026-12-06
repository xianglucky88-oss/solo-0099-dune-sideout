import {distance, mirror} from './court.js';
import {formations} from './formation.js';
import {exert} from './fatigue.js';
export function blocking(plan, shot) { return plan.formation === 'front' && shot.zone < 3; }
export function block(team, plan, shot) {
  if (!blocking(plan, shot)) return null;
  const positions = formations.front;
  const index = distance(positions[0],mirror(shot.zone)) <= distance(positions[1],mirror(shot.zone)) ? 0 : 1;
  const player = team.players[index];
  const won = player.stamina >= 25 && shot.difficulty <= 2;
  exert(player, 5);
  return {index, won};
}
