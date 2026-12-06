import {scorePoint} from './scoring.js';
import {changeEnds} from './change-ends.js';
import {rest} from './fatigue.js';

// 球路开打的此前正式状态快照：保留全部接续所需字段。
export function snapshotState(state) {
  return structuredClone(state);
}

// 按一条球路结算比分、球权、场端与恢复，返回该球路的完整证据。
// state 必须是该球路开打的状态（体力会按本球触球重新消费与恢复）。
export function settle(state, {plans, result}) {
  const total = scorePoint(state, result.winner);
  const endChanged = changeEnds(state, total);
  if (!state.finished) rest(state.teams, endChanged);
  return {
    plans: structuredClone(plans),
    result: structuredClone(result),
    endChanged,
    score: [...state.score],
    server: state.server,
    nextServer: [...state.nextServer],
    end: state.end,
    finished: state.finished,
    teams: structuredClone(state.teams)
  };
}
