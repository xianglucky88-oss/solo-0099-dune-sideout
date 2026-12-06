import {requireValue, integer} from '../core/validation.js';
import {decision} from './decision.js';
import {tactics} from './ai.js';
import {wind} from './wind.js';
import {serve} from './serve.js';
import {reception} from './reception.js';
import {setBall} from './set.js';
import {attack} from './attack.js';
import {distance, mirror} from './court.js';
import {formations} from './formation.js';

// 间歇标识：同一间歇内试算与确认必须面对同一赛况
export function contextKey(state) {
  return JSON.stringify({
    rally: state.rally,
    score: state.score,
    server: state.server,
    end: state.end,
    stamina: state.teams.map(team => team.players.map(player => player.stamina)),
    forceSafe: state.timeout?.forceSafe ?? null
  });
}

// 候选补给枚举：总量至多 20、每人补给后体力至多 100、只计实际增加体力的整数
function candidates(state, teamIndex) {
  const team = state.teams[teamIndex];
  const caps = team.players.map(player => 100 - player.stamina);
  const out = [];
  for (let a = 0; a <= caps[0]; a += 1) {
    for (let b = 0; b <= caps[1]; b += 1) {
      if (a + b > 20) continue;
      out.push([a, b]);
    }
  }
  // 先最小化实补，再少补人，再优先名单靠前（接球员/名单首位）
  return out.sort((x, y) =>
    (x[0] + x[1]) - (y[0] + y[1]) ||
    Number(x[0] === 0) + Number(x[1] === 0) - (Number(y[0] === 0) + Number(y[1] === 0)) ||
    x[1] - y[1] ||
    x[0] - y[0]
  );
}

// 在给定补给的克隆赛况上试算下一球的第一次一传与第一次进攻
function dryRun(state, teamIndex, supplies, plan, opponentPlan) {
  const draft = structuredClone(state);
  draft.timeout = undefined;
  const team = draft.teams[teamIndex];
  team.players.forEach((player, index) => { player.stamina += supplies[index]; });
  const restricted = supplies.map((amount, index) => (amount > 0 ? index : -1)).filter(index => index >= 0);

  if (draft.server === teamIndex) {
    return {reachable: true, serveOut: false, restricted, metrics: null};
  }

  const gust = wind(draft);
  const ball = serve(draft, opponentPlan ?? tactics(draft, plan), gust);
  if (ball.zone === null) {
    return {reachable: true, serveOut: true, restricted, metrics: null};
  }
  const positions = formations[plan.formation];
  const gaps = positions.map(position => distance(position, mirror(ball.zone)));
  const passer = gaps[0] <= gaps[1] ? 0 : 1;
  const pass = reception(team, plan, ball);
  if (pass.quality === 0) {
    return {reachable: false, serveOut: false, restricted, metrics: {gap: gaps[passer], ballDifficulty: ball.difficulty, passQuality: 0}};
  }
  const set = setBall(team, pass);
  const shot = attack(team, pass.passer, set, plan, gust * (teamIndex ? -1 : 1), restricted);
  return {
    reachable: true,
    serveOut: false,
    restricted,
    metrics: {
      passer,
      gap: gaps[passer],
      ballDifficulty: ball.difficulty,
      passQuality: pass.quality,
      setQuality: set.quality,
      attackDifficulty: shot.difficulty,
      attackForce: shot.force
    }
  };
}

function meets(metrics, target) {
  if (!metrics) return false;
  return metrics.passQuality >= target.passQuality && metrics.attackDifficulty >= target.attackDifficulty;
}

// 无解区分：单项不可达（某目标在任何补给下都达不到）与联合不可达（各自可达、无共同补给）
export function classifyInfeasible(passOnly, attackOnly) {
  if (!passOnly) return '单项不可达：一传质量目标无法达成';
  if (!attackOnly) return '单项不可达：进攻难度目标无法达成';
  return '联合不可达：两项目标各自可达成但无法在同一补给下同时达成';
}

// 试算：寻找满足目标的最小补给；不修改赛况
export function timeoutTrial(state, teamIndex, request) {
  requireValue(!state.finished, '比赛已经结束');
  integer(teamIndex, 0, 1, '队伍');
  requireValue(state.server !== teamIndex, '发球方下一球先发球，没有一传与首次进攻目标，请对接发方试算');
  const plan = decision(request.plan);
  integer(request.passQuality, 1, 6, '一传质量目标');
  integer(request.attackDifficulty, 0, 4, '进攻难度目标');
  const target = {passQuality: request.passQuality, attackDifficulty: request.attackDifficulty};

  let passOnly = null;
  let attackOnly = null;
  let chosen = null;
  let serveOut = false;
  for (const supplies of candidates(state, teamIndex)) {
    const run = dryRun(state, teamIndex, supplies, plan, request.opponentPlan ? decision(request.opponentPlan) : null);
    if (run.serveOut) {
      serveOut = true;
      continue; // 发球出界则没有一传与进攻，不能据此判定达标
    }
    if (run.metrics) {
      passOnly ??= run.metrics.passQuality >= target.passQuality ? supplies : null;
      attackOnly ??= run.metrics.attackDifficulty >= target.attackDifficulty ? supplies : null;
    }
    if (run.reachable && meets(run.metrics, target)) {
      chosen = {supplies, run};
      break;
    }
  }

  const base = {
    team: teamIndex,
    plan,
    target,
    context: contextKey(state),
    passOnly: passOnly ? [...passOnly] : null,
    attackOnly: attackOnly ? [...attackOnly] : null
  };
  if (!chosen) {
    if (serveOut && !passOnly && !attackOnly) {
      return {...base, feasible: false, reason: '对手发球出界，本队无需一传与进攻即可得分，补给试算不适用'};
    }
    return {...base, feasible: false, reason: classifyInfeasible(passOnly, attackOnly)};
  }
  const {supplies, run} = chosen;
  const total = supplies[0] + supplies[1];
  return {
    ...base,
    feasible: true,
    supplies: [...supplies],
    total,
    usesTimeout: total > 0,
    restricted: [...run.restricted],
    metrics: run.metrics,
    reason: total === 0 ? '当前体力已可达成，零补给不占暂停' : '建议补给后可达成目标'
  };
}

// 确认建议：校验额度与间歇有效性，先确认方锁定，旧建议作废且不扣额度、不动体力
export function timeoutConfirm(state, teamIndex, suggestion) {
  requireValue(!state.finished, '比赛已经结束');
  integer(teamIndex, 0, 1, '队伍');
  requireValue(suggestion && suggestion.team === teamIndex, '建议不属于该队');
  requireValue(suggestion.context === contextKey(state), '建议已过期：间歇赛况已变化，须纳入已生效补给重算');
  const slot = state.timeout;
  requireValue(slot && slot.rally === state.rally, '该间歇的战术暂停窗口已关闭');
  requireValue(!slot.used[teamIndex], '本队本场的战术暂停已用过');
  // 先确认方锁定战术：其生效补给会改变 context，使对方持有的旧建议在上方过期校验被拒；
  // 对方以纳入已生效补给的新建议重算后，仍可凭本队额度确认。

  if (!suggestion.feasible) throw new Error('无解建议不能确认：' + suggestion.reason);
  const supplies = suggestion.supplies;
  requireValue(Array.isArray(supplies) && supplies.length === 2 && supplies.every(value => Number.isInteger(value) && value >= 0), '补给无效');
  const total = supplies[0] + supplies[1];
  requireValue(total <= 20, '补给总量至多二十');
  const team = state.teams[teamIndex];
  team.players.forEach((player, index) => requireValue(player.stamina + supplies[index] <= 100, '补给后体力超过一百'));

  // 零补给不占暂停
  if (total === 0) {
    slot.lockedBy = teamIndex;
    slot.confirmations[teamIndex] = {supplies:[0,0], total:0, target:suggestion.target, plan:suggestion.plan};
    return state;
  }

  slot.used[teamIndex] = true;
  slot.lockedBy = teamIndex;
  team.players.forEach((player, index) => { player.stamina += supplies[index]; });
  slot.forceSafe[teamIndex] = supplies.map((amount, index) => (amount > 0 ? index : -1)).filter(index => index >= 0);
  slot.confirmations[teamIndex] = {supplies:[...supplies], total, target:suggestion.target, plan:suggestion.plan};
  return state;
}
