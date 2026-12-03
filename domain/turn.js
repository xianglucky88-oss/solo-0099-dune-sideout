import {requireValue} from '../core/validation.js';
import {decision} from './decision.js';
import {tactics} from './ai.js';
import {rally} from './rally.js';
import {scorePoint} from './scoring.js';
import {changeEnds} from './change-ends.js';
import {rest} from './fatigue.js';
export function play(previous, request) {
  requireValue(!previous.finished, '比赛已经结束');
  const player = decision(request);
  const next = structuredClone(previous);
  const computer = tactics(next, player);
  const result = rally(next, [player,computer]);
  const total = scorePoint(next, result.winner);
  const endChanged = changeEnds(next, total);
  if (!next.finished) rest(next.teams, endChanged);
  next.last = {...result, endChanged, index:next.rally, score:[...next.score], plan:player};
  next.log.push(next.last);
  next.rally += 1;
  return next;
}
