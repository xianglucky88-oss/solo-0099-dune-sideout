import {requireValue} from '../../core/validation.js';
import {rally} from '../rally.js';
import {decision} from '../decision.js';
import {scorePoint} from '../scoring.js';
import {changeEnds} from '../change-ends.js';
import {rest} from '../fatigue.js';
import {decisiveTouch} from './prepare.js';

// 按“锁定的对方战术 + 抽中签号对应的本方战术”打一球。
// 与普通 play 走同一条真实结算管线（rally → 得分 → 换边 → 恢复），
// 但对方战术来自锁定选项而非自动 AI，并在记录中保留陪练核对字段。
export function settlePractice(previous, spec) {
  requireValue(previous && typeof previous === 'object', '比赛状态无效');
  requireValue(!previous.finished, '比赛已经结束');
  requireValue(spec && typeof spec === 'object', '陪练结算指令无效');
  const our = decision(spec.our);
  const opp = decision(spec.opp);
  const next = structuredClone(previous);
  const result = rally(next, [our, opp]);
  const total = scorePoint(next, result.winner);
  const endChanged = changeEnds(next, total);
  if (!next.finished) rest(next.teams, endChanged);
  const row = {
    index:next.rally,
    score:[...next.score],
    reason:result.reason,
    endChanged,
    wind:result.wind,
    touches:result.touches,
    plan:our,
    kind:'practice',
    practice:{
      ticketNo:spec.ticketNo ?? null,
      ourIndex:spec.ourIndex ?? null,
      oppIndex:spec.oppIndex ?? null,
      ourLabel:spec.ourLabel ?? '',
      oppLabel:spec.oppLabel ?? '',
      ourTactic:our,
      oppTactic:opp,
      winner:result.winner,
      decisive:decisiveTouch(result),
      staminaAfter:next.teams.map((team) => team.players.map((player) => player.stamina)),
      serverAfter:next.server,
    },
  };
  next.last = row;
  next.log.push(row);
  next.rally += 1;
  return next;
}
