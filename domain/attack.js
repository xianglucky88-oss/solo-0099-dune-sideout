import {exert} from './fatigue.js';
import {landing} from './line-call.js';
export function attack(team, playerIndex, set, plan, wind, passCost = null) {
  const player = team.players[playerIndex];
  const force = set.quality >= 3 && player.stamina >= 15 ? plan.force : 'safe';
  // 沙坑模式用跑耗代替原距离影响扣力：平坑跑耗 1 时与普通公式一致。
  const runPenalty = passCost === null ? 0 : Math.max(0, passCost - 1);
  const difficulty = Math.min(4, Math.max(0, set.quality + (force === 'power' ? 1 : -1) - runPenalty));
  exert(player, force === 'power' ? 12 : 6);
  return {zone:landing(plan.target, wind, force), difficulty, force};
}
