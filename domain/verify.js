import {decision} from './decision.js';
import {reviewRequest} from './review.js';
import {tactics} from './ai.js';
import {rally, lastShotOrdinal} from './rally.js';
import {snapshotState, settle} from './settle.js';

export class VerifyError extends Error {
  constructor(rallyIndex, safeState, message) {
    super(`第 ${rallyIndex} 球核证失败：${message}`);
    this.name = 'VerifyError';
    this.rallyIndex = rallyIndex;
    this.safeState = safeState;
  }
}

function fail(record, safeState, message) {
  throw new VerifyError(record?.index ?? safeState.rally, safeState, message);
}

function deepEqual(a, b) {
  if (a === b) return true;
  if (typeof a !== 'object' || a === null || typeof b !== 'object' || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const keysA = Object.keys(a);
  if (keysA.length !== Object.keys(b).length) return false;
  return keysA.every(key => deepEqual(a[key], b[key]));
}

function expect(condition, record, safeState, message) {
  if (!condition) fail(record, safeState, message);
}

// 在同一工作状态上完成 rally 与结算，使触球、体力消耗与恢复可逐项核证。
function rerunBranch(before, plans, override) {
  const working = snapshotState(before);
  const result = rally(working, plans, override);
  return settle(working, {plans, result});
}

function verifyBranch(record, before, plans, override, stored, label) {
  expect(deepEqual(stored.plans, plans), record, before, `${label}实际战术不符`);
  const branch = rerunBranch(before, plans, override);
  expect(deepEqual(stored.result, branch.result), record, before, `${label}触球或胜负原因不符`);
  for (const key of ['endChanged', 'score', 'server', 'nextServer', 'end', 'finished']) {
    expect(deepEqual(stored[key], branch[key]), record, before, `${label}${key === 'endChanged' ? '换边' : key}不符`);
  }
  expect(deepEqual(stored.teams, branch.teams), record, before, `${label}球员体力不符`);
}

function verifyFrame(record, state) {
  expect(record && record.index === state.rally, record, state, '球次错置');
  expect(deepEqual(record.before, snapshotState(state)), record, state, '此前正式状态不符');
  expect(record.official === 'original' || record.official === 'review', record, state, '正式球路标记不符');
}

// 打球前核证：本球战术、双方实际战术与原判球路（凭击球规则从此前正式状态重算）。
export function verifyPlay(state, request, record) {
  verifyFrame(record, state);
  const player = decision(request);
  const plans = [player, tactics(state, player)];
  expect(deepEqual(record.plan, player), record, state, '本球战术不符');
  expect(deepEqual(record.original?.plans, plans), record, state, '实际战术缺支或不符');
  verifyBranch(record, record.before, plans, null, record.original, '原判球路');
}

// 复核核证：state 为该球开打前的正式状态，record 为已附裁定的球记录。
export function verifyReview(state, request, record) {
  const asked = reviewRequest(request);
  expect(record && record.index === state.rally, record, state, '复核球次错置');
  expect(record.review !== null, record, state, '复核证据缺支');
  const storedVerdict = {verdict: record.review.verdict, zone: record.review.verdict === 'in' ? record.review.zone : undefined};
  expect(storedVerdict.verdict === asked.verdict && storedVerdict.zone === asked.zone, record, state, '裁定与指令不符');
  const before = record.before;
  const plans = record.original.plans;

  // 原判仍须独立成立（两条球路都凭同一此前正式状态核证）。
  verifyBranch(record, before, plans, null, record.original, '原判球路');

  const shot = lastShotOrdinal(record.original.result);
  const override = asked.verdict === 'keep' ? null : {shot, zone: asked.verdict === 'out' ? null : asked.zone};
  verifyBranch(record, before, plans, override, record.review, '复核球路');

  const useReview = asked.verdict !== 'keep';
  expect(record.official === (useReview ? 'review' : 'original'), record, state, '正式球路标记不符');
  const official = useReview ? record.review : record.original;
  for (const key of ['endChanged', 'score']) {
    expect(deepEqual(record[key], official[key]), record, state, `官方${key}与正式球路不符`);
  }
  for (const key of ['winner', 'reason', 'wind', 'touches']) {
    expect(deepEqual(record[key], official.result[key]), record, state, `官方${key}与正式球路不符`);
  }
}
