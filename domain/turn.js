import {requireValue} from '../core/validation.js';
import {decision} from './decision.js';
import {tactics} from './ai.js';
import {rally} from './rally.js';
import {scorePoint} from './scoring.js';
import {changeEnds} from './change-ends.js';
import {rest} from './fatigue.js';
import {freshTimeout} from './initialize.js';
export function play(previous, request) {
  requireValue(!previous.finished, '比赛已经结束');
  const player = decision(request);
  const next = structuredClone(previous);
  const pause = next.timeout && next.timeout.rally === next.rally
    ? {used:next.timeout.used.map(Boolean), supplies:next.timeout.confirmations.map(item => (item ? [...item.supplies] : [0,0]))}
    : null;
  const computer = tactics(next, player);
  const result = rally(next, [player,computer]);
  const total = scorePoint(next, result.winner);
  const endChanged = changeEnds(next, total);
  if (!next.finished) {
    // 先结算间歇恢复，再开下一间歇的战术暂停窗口；每队一场一次的已用额度跨间歇保留
    rest(next.teams, endChanged);
    const carried = next.timeout ? next.timeout.used.map(Boolean) : [false,false];
    next.timeout = freshTimeout(next.rally + 1);
    next.timeout.used = carried;
  } else {
    next.timeout = null;
  }
  next.last = {...result, endChanged, index:next.rally, score:[...next.score], plan:player, pause};
  next.log.push(next.last);
  next.rally += 1;
  return next;
}
