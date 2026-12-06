import {requireValue} from '../core/validation.js';
import {decision} from './decision.js';
import {tactics} from './ai.js';
import {rally} from './rally.js';
import {snapshotState, settle} from './settle.js';

export function play(previous, request) {
  requireValue(!previous.finished, '比赛已经结束');
  const player = decision(request);
  const next = structuredClone(previous);
  const before = snapshotState(next);
  const computer = tactics(next, player);
  const plans = [player, computer];
  const result = rally(next, plans);
  const branch = settle(next, {plans, result});
  const record = {
    index: next.rally,
    before,
    plan: player,
    original: branch,
    official: 'original',
    review: null,
    // 以下扁平字段始终跟随正式球路，兼容既有赛表与旧检查。
    winner: branch.result.winner,
    reason: branch.result.reason,
    wind: branch.result.wind,
    touches: branch.result.touches,
    endChanged: branch.endChanged,
    score: [...branch.score]
  };
  next.last = record;
  next.log.push(record);
  next.rally += 1;
  return next;
}
