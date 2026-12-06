import {demo} from '../domain/demo.js';
import {newMatch} from '../domain/initialize.js';
import {play} from '../domain/turn.js';
import {review} from '../domain/review.js';
import {replay} from '../domain/replay.js';
import {VerifyError} from '../domain/verify.js';
import {wind} from '../domain/wind.js';
import {byId} from './document.js';
import {decisions} from './decisions.js';
import {paintCourt} from './court.js';
import {showTable} from './table.js';
import {showDownloads} from './actions.js';
import {reviewPanel} from './review-panel.js';
import {branchSwitch} from './branch-switch.js';
import {branchView, reviewLabel} from './branch-view.js';
export {demo};

// 导入支持三种素材：原始 input、旧纯指令回放、含 records 的核证回放。
export function run(document) {
  if (document?.input && Array.isArray(document.decisions)) {
    const certified = Array.isArray(document.records);
    // 核证回放保留 {plan, review?} 形态；旧纯指令回放剥成战术数组。
    const decisions = certified
      ? document.decisions
      : document.decisions.map(entry =>
          entry && typeof entry === 'object' && 'plan' in entry ? entry.plan : entry);
    try {
      return {input: document.input, state: replay(document.input, decisions, document.records ?? null)};
    } catch (error) {
      if (error instanceof VerifyError) return {input: document.input, state: error.safeState, error};
      throw error;
    }
  }
  return {input: document, state: newMatch(document)};
}

export function mount({input, state: initial, error: initialError}) {
  let state = initial;
  let mode = 'official';
  const render = () => {
    paintCourt(byId('court'), state, mode);
    byId('score').textContent = state.teams.map((team, index) => `${team.name} ${state.score[index]}`).join(' 比 ');
    const provision = state.finished ? '比赛结束' : `第 ${state.rally} 球 · ${state.teams[state.server].name}发球 · ${wind(state) > 0 ? '右风' : '左风'}`;
    byId('phase').textContent = provision + ' · ' + state.teams.map(t => t.players.map(p => `${p.name} ${p.stamina}`).join(' / ')).join(' · ');

    const current = state.last?.plan ?? {formation: 'split', target: 1, force: 'safe'};
    decisions(byId('decision'), (plan) => { state = play(state, plan); mode = 'official'; render(); }, state.finished, current);

    reviewPanel(byId('review'), state, (asked) => {
      state = review(state, asked);
      mode = 'official';
      render();
    });
    branchSwitch(byId('branch'), mode, (next) => { mode = next; render(); });

    const rows = [...state.log].reverse().map(record => {
      const original = branchView(record, 'original', state.teams);
      const officialKey = record.official === 'review' ? 'review' : 'original';
      const official = branchView(record, officialKey, state.teams);
      const mark = record.official === 'review' ? '复核球路' : '原判';
      return [
        record.index,
        reviewLabel(record),
        `${original.score}${original.endChanged ? ' / 换边' : ''}`,
        original.reason,
        `${official.score}${official.endChanged ? ' / 换边' : ''} · ${mark}`,
        mode === 'original' ? original.touches : official.touches
      ];
    });
    showTable(byId('log'),
      ['球', '裁定', '原判局分/场端', '原判原因', '正式局分/场端', `${mode === 'original' ? '原判' : '正式'}触球路径`],
      rows);

    const replayDoc = {
      input,
      decisions: state.log.map(row => ({
        plan: row.plan,
        review: row.review
          ? (row.review.verdict === 'in' ? {verdict: 'in', zone: row.review.zone} : {verdict: row.review.verdict})
          : null
      })),
      records: state.log
    };
    showDownloads(byId('downloads'), [{
      label: '下载比赛回放',
      file: () => ({mime: 'application/json', name: 'sand-match.json', bytes: JSON.stringify(replayDoc, null, 2)})
    }]);

    if (initialError) byId('status').textContent = initialError.message;
  };
  render();
}
