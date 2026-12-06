import {newMatch} from './initialize.js';
import {play} from './turn.js';
import {settlePractice} from './practice/settle.js';
import {list} from '../core/validation.js';

export function replay(input, decisions) {
  return list(decisions, 0, 69, '回放指令').reduce((state, decision) => {
    if (decision && typeof decision === 'object' && decision.kind === 'practice') {
      return settlePractice(state, decision);
    }
    return play(state, decision);
  }, newMatch(input));
}

// 日志行 → 可重放指令：陪练行还原锁定选项与抽中战术，普通行沿用本球战术。
export function decisionFromRecord(row) {
  if (row?.kind === 'practice' && row.practice) {
    return {
      kind:'practice',
      ticketNo:row.practice.ticketNo,
      ourIndex:row.practice.ourIndex,
      oppIndex:row.practice.oppIndex,
      ourLabel:row.practice.ourLabel ?? '',
      oppLabel:row.practice.oppLabel ?? '',
      our:row.practice.ourTactic,
      opp:row.practice.oppTactic,
    };
  }
  return row.plan;
}

function deepEqual(a, b) {
  if (a === b) return true;
  if (typeof a !== 'object' || a === null || typeof b !== 'object' || b === null) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length
      && a.every((value, index) => deepEqual(value, b[index]));
  }
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => deepEqual(a[key], b[key]));
}

// 用回放指令重建比赛，并逐球核对锁定选项、票号、触球、体力快照与比分。
export function verifyReplay(document) {
  const decisions = document?.decisions ?? [];
  const records = document?.records ?? [];
  const rebuilt = replay(document.input, decisions);
  const mismatches = [];
  records.forEach((record, index) => {
    const again = rebuilt.log[index];
    if (!again) {
      mismatches.push({index, field:'log', message:'重建结果缺少该球记录'});
      return;
    }
    for (const field of ['score', 'reason', 'endChanged', 'wind']) {
      if (!deepEqual(record[field], again[field])) {
        mismatches.push({index, field, expected:record[field], actual:again[field]});
      }
    }
    if (record.kind === 'practice') {
      const expectedPractice = record.practice ?? {};
      const actualPractice = again.practice ?? {};
      for (const field of ['ticketNo', 'ourIndex', 'oppIndex', 'ourLabel', 'oppLabel', 'winner', 'serverAfter']) {
        if (expectedPractice[field] !== actualPractice[field]) {
          mismatches.push({index, field:`practice.${field}`, expected:expectedPractice[field], actual:actualPractice[field]});
        }
      }
      for (const field of ['decisive', 'staminaAfter', 'ourTactic', 'oppTactic']) {
        if (!deepEqual(expectedPractice[field], actualPractice[field])) {
          mismatches.push({index, field:`practice.${field}`, expected:expectedPractice[field], actual:actualPractice[field]});
        }
      }
    }
  });
  if (records.length !== rebuilt.log.length) {
    mismatches.push({field:'length', expected:records.length, actual:rebuilt.log.length});
  }
  return {ok:mismatches.length === 0, mismatches, rebuilt, ballCount:records.length,
    practiceCount:records.filter((row) => row.kind === 'practice').length};
}
