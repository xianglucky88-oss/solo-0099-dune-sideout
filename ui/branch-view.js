import {zones} from '../domain/court.js';

// 返回某条球路在赛表中要展示的视图数据。
export function branchView(record, key, teams) {
  const branch = record[key];
  const r = branch.result;
  const touches = r.touches.map(t =>
    `${teams[t.side].players[t.player].name} ${t.kind}${t.zone === null ? '' : ` ${zones[t.zone]}`}(${t.quality})`
  ).join(' → ');
  return {
    score: branch.score.join(' : '),
    end: branch.end,
    endChanged: branch.endChanged,
    reason: r.reason,
    winner: r.winner,
    touches
  };
}

const verdictLabel = {keep: '维持原判', out: '改判出界', in: '改判界内'};

export function reviewLabel(record) {
  if (!record.review) return '未复核';
  const zoneText = record.review.zone === null ? '' : ` · ${zones[record.review.zone]}`;
  return `${verdictLabel[record.review.verdict]}${zoneText}`;
}
