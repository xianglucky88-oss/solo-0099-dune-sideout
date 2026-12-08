import {integer, requireValue} from '../core/validation.js';
import {decision} from './decision.js';
import {tactics} from './ai.js';
import {rally} from './rally.js';
import {scorePoint} from './scoring.js';
import {changeEnds} from './change-ends.js';
import {rest} from './fatigue.js';
import {rakeCell, snapshot} from './sandbox.js';

function rakeRequest(input) {
  if (input.rake === undefined || input.rake === null) return null;
  requireValue(typeof input.rake === 'object' && input.rake !== null, '耙沙指令须指定实体格');
  return {court: integer(input.rake.court, 0, 1, '实体半场'), cell: integer(input.rake.cell, 0, 5, '耙沙格')};
}

export function play(previous, request) {
  requireValue(!previous.finished, '比赛已经结束');
  const player = decision(request);
  const rake = rakeRequest(request);
  const sand = previous.rules.mode === 'sand';
  // 合法换边后仅紧接开球前可耙指定实体格一次；时点无效或格已平则拒绝且不耗进度。
  if (rake !== null) {
    requireValue(sand, '普通模式没有沙坑');
    requireValue(previous.rakeWindow, '当前不是换边后的耙沙时点');
  }
  const next = structuredClone(previous);
  let rakeApplied = null;
  let sandBefore = null;
  if (sand) {
    if (rake !== null) {
      rakeCell(next.sand[rake.court], rake.cell);
      rakeApplied = {...rake, depth: next.sand[rake.court][rake.cell]};
    }
    next.rakeWindow = false;
    sandBefore = snapshot(next.sand);
  }
  const computer = tactics(next, player);
  const result = rally(next, [player, computer]);
  const total = scorePoint(next, result.winner);
  const endChanged = changeEnds(next, total);
  if (!next.finished) rest(next.teams, endChanged);
  if (sand) next.rakeWindow = endChanged;
  next.last = {...result, endChanged, index:next.rally, score:[...next.score], plan:player, rake:rakeApplied, sandBefore};
  next.log.push(next.last);
  next.rally += 1;
  return next;
}
