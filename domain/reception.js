import {distance, mirror} from './court.js';
import {formations} from './formation.js';
import {exert} from './fatigue.js';
import {cheapestPath} from './sandbox.js';
export function reception(team, plan, ball, sandCourt = null) {
  const positions = formations[plan.formation];
  const landingZone = mirror(ball.zone);
  if (!sandCourt) {
    // 普通模式照旧：按几何距离选接应人。
    const gaps = positions.map(position => distance(position, landingZone));
    const passer = gaps[0] <= gaps[1] ? 0 : 1;
    const player = team.players[passer];
    const quality = Math.max(0, 6 - gaps[passer] - ball.difficulty - (player.stamina < 30 ? 2 : 0));
    exert(player, 4 + gaps[passer]);
    return {passer, quality, cost: gaps[passer], route: null};
  }
  const runs = positions.map(position => cheapestPath(sandCourt, position, landingZone));
  // 能接出正质量一传者中取耗费最少者，同耗按阵型名单（下标靠前者）。
  let passer = -1;
  for (let index = 0; index < runs.length; index += 1) {
    const player = team.players[index];
    const quality = Math.max(0, 6 - runs[index].cost - ball.difficulty - (player.stamina < 30 ? 2 : 0));
    if (quality > 0 && (passer === -1 || runs[index].cost < runs[passer].cost)) passer = index;
  }
  if (passer === -1) {
    // 无人可接则按落地计分：接球方不跑、不耗力。
    return {passer: 0, quality: 0, cost: runs[0].cost, route: null};
  }
  const player = team.players[passer];
  const run = runs[passer];
  const quality = Math.max(0, 6 - run.cost - ball.difficulty - (player.stamina < 30 ? 2 : 0));
  exert(player, 4 + run.cost);
  return {passer, quality, cost: run.cost, route: run.route};
}
