import {requireValue, oneOf, integer} from '../core/validation.js';
import {rally, lastShotOrdinal} from './rally.js';
import {snapshotState, settle} from './settle.js';

// 裁判复核请求：verdict 为 keep（维持）、out（出界）、in（改到接球方合法边格）。
export function reviewRequest(input) {
  const verdict = oneOf(input?.verdict, ['keep', 'out', 'in'], '复核裁定');
  if (verdict === 'in') return {verdict, zone: integer(input.zone, 0, 5, '改判落格')};
  requireValue(input?.zone === undefined, '该裁定不应附带落格');
  return {verdict};
}

export function review(previous, request) {
  const asked = reviewRequest(request);
  requireValue(previous.log.length > 0, '没有可复核的球');
  const record = previous.log[previous.log.length - 1];
  requireValue(record.review === null, '该球已经复核，不得重复裁定');
  requireValue(record.index + 1 === previous.rally, '球次记录断裂，无法复核');

  const state = snapshotState(record.before);
  const plans = record.original.plans;
  const shot = lastShotOrdinal(record.original.result);

  let result;
  if (asked.verdict === 'keep') {
    result = rally(state, plans);
  } else if (asked.verdict === 'out') {
    // 改判出界：当场结分，撤去此后的接球与耗力。
    result = rally(state, plans, {shot, zone: null});
  } else {
    // 改判界内：保留此前触球与该来球难度，从新落格续打。
    result = rally(state, plans, {shot, zone: asked.zone});
  }
  const branch = settle(state, {plans, result});

  const next = structuredClone(previous);
  const updated = next.log[next.log.length - 1];
  updated.review = {verdict: asked.verdict, zone: asked.verdict === 'in' ? asked.zone : null, ...branch};
  updated.official = asked.verdict === 'keep' ? 'original' : 'review';
  if (asked.verdict !== 'keep') {
    // 正式球路只结算一次：以复核球路重写比分、球权、场端与恢复。
    next.score = [...branch.score];
    next.server = branch.server;
    next.nextServer = [...branch.nextServer];
    next.end = branch.end;
    next.finished = branch.finished;
    next.teams = structuredClone(branch.teams);
  }
  const officialBranch = updated.official === 'original' ? updated.original : updated.review;
  updated.winner = officialBranch.result.winner;
  updated.reason = officialBranch.result.reason;
  updated.wind = officialBranch.result.wind;
  updated.touches = officialBranch.result.touches;
  updated.endChanged = officialBranch.endChanged;
  updated.score = [...officialBranch.score];
  next.last = updated;
  return next;
}
