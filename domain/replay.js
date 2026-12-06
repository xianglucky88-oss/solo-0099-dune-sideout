import {newMatch} from './initialize.js';
import {play} from './turn.js';
import {review} from './review.js';
import {list, requireValue} from '../core/validation.js';
import {verifyPlay, verifyReview, VerifyError} from './verify.js';

// 把一条已核证记录的正式球路应用到正式状态（正式球路只结算一次）。
function applyRecord(state, record) {
  const branch = record.official === 'review' ? record.review : record.original;
  state.score = [...branch.score];
  state.server = branch.server;
  state.nextServer = [...branch.nextServer];
  state.end = branch.end;
  state.finished = branch.finished;
  state.teams = structuredClone(branch.teams);
  const stored = structuredClone(record);
  state.log.push(stored);
  state.rally = record.index + 1;
  state.last = stored;
  return state;
}

// 回放支持两种形态：
// 1) 旧纯指令：decisions 为战术数组（可含 {type:'review'} 指令，无记录时直接执行）；
// 2) 核证回放：decisions 为每球一条 {plan, review?}，records 为同序球记录，
//    每条球路凭本场、球次、裁定、实际战术、击球规则与此前正式状态核证，
//    核证通过后按记录的正式球路接续，不再二次结算。
// 遇到错置、缺支、重复裁定或触球、耗力、换边不符，指出最早错球并停在此前正式状态。
export function replay(input, decisions, records = null) {
  list(decisions, 0, 69, '回放指令');
  const certified = Array.isArray(records);
  if (certified) requireValue(records.length === decisions.length, '记录数量与指令不符');
  // 核证回放自包含：从首球此前正式状态快照起步；
  // 旧纯指令回放则从原始素材或保存的正式状态起步。
  let state;
  if (certified) {
    requireValue(records.length > 0, '核证回放缺少球记录');
    state = records[0].before ? structuredClone(records[0].before) : newMatch(input);
    state.log = [];
    state.last = null;
  } else {
    state = input && Array.isArray(input.log) ? structuredClone(input) : newMatch(input);
  }
  for (let i = 0; i < decisions.length; i += 1) {
    const entry = decisions[i];
    const safeState = structuredClone(state);
    try {
      if (certified) {
        const record = records[i];
        requireValue(entry && typeof entry === 'object' && 'plan' in entry, '回放指令缺支');
        requireValue(record.index === state.rally, '球次错置或记录断裂');
        verifyPlay(state, entry.plan, record);
        if (entry.review !== undefined && entry.review !== null) {
          verifyReview(state, entry.review, record);
        } else {
          requireValue(record.review === null, '记录存在裁定但指令缺支');
        }
        applyRecord(state, record);
      } else if (entry && typeof entry === 'object' && entry.type === 'review') {
        state = review(state, entry.review);
      } else {
        state = play(state, entry);
      }
    } catch (error) {
      if (error instanceof VerifyError) throw error;
      throw new VerifyError(state.rally, safeState, error.message);
    }
  }
  return state;
}
