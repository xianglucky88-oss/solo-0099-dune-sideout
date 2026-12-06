import {integer, list, requireValue} from '../../core/validation.js';
import {newMatch} from '../initialize.js';
import {decision} from '../decision.js';
import {rally} from '../rally.js';
import {wind} from '../wind.js';
import {optimizeAllocation, ticketRanges, winningTickets} from './tickets.js';

export function normalizeTactic(entry) {
  requireValue(entry && typeof entry === 'object', '战术须为对象');
  const plan = decision({formation:entry.formation, target:entry.target, force:entry.force});
  return {name:typeof entry.name === 'string' ? entry.name.trim().slice(0, 48) : '', ...plan};
}

// 陪练配置：比赛素材 input（含可选开局体力）、首发方、签数、双方各 1–6 套现有战术。
export function normalizeDrillConfig(raw) {
  requireValue(raw && typeof raw === 'object', '陪练配置无效');
  const input = raw.input ?? raw.match ?? raw;
  requireValue(input && typeof input === 'object' && input.version === 1, '比赛素材版本须为 1');
  const ourTactics = list(raw.ourTactics, 1, 6, '本方战术').map(normalizeTactic);
  const oppTactics = list(raw.oppTactics, 1, 6, '对方战术').map(normalizeTactic);
  const tickets = integer(raw.tickets ?? 3, 1, 16, '签数');
  const server = integer(raw.server ?? input.server ?? 0, 0, 1, '首发方');
  return {input, server, tickets, ourTactics, oppTactics};
}

// 冻结的当前开球态：每次备战试打都从它的克隆出发，互不污染。
export function createOpening(config) {
  const state = newMatch(config.input);
  state.server = config.server;
  state.nextServer = [0, 0];
  return state;
}

// 决定胜负的触球：按结算原因回到那一下关键触球。
export function decisiveTouch(result) {
  const touches = result.touches ?? [];
  if (result.reason === '拦网得分') {
    return {...[...touches].reverse().find((touch) => touch.kind === '拦网' && touch.quality === 1) ?? touches.at(-1)};
  }
  if (result.reason === '发球出界') return {...touches.find((touch) => touch.kind === '发球') ?? touches[0]};
  if (result.reason === '一传落地') {
    return {...[...touches].reverse().find((touch) => touch.kind === '一传' && touch.quality === 0) ?? touches.at(-1)};
  }
  if (result.reason === '进攻出界') {
    return {...[...touches].reverse().find((touch) => touch.kind === '进攻' && touch.zone === null) ?? touches.at(-1)};
  }
  return {...touches.at(-1)};
}

export function prepareDrill(rawConfig) {
  const config = normalizeDrillConfig(rawConfig);
  const opening = createOpening(config);
  const trials = [];
  for (let ourIndex = 0; ourIndex < config.ourTactics.length; ourIndex += 1) {
    for (let oppIndex = 0; oppIndex < config.oppTactics.length; oppIndex += 1) {
      const probe = structuredClone(opening);
      const result = rally(probe, [config.ourTactics[ourIndex], config.oppTactics[oppIndex]]);
      trials.push({
        ourIndex,
        oppIndex,
        winner:result.winner,
        reason:result.reason,
        wind:result.wind,
        decisive:decisiveTouch(result),
        touches:result.touches,
      });
    }
  }
  const matrix = config.ourTactics.map((_, ourIndex) =>
    config.oppTactics.map((_, oppIndex) => trials[ourIndex * config.oppTactics.length + oppIndex].winner === 0));
  const optimized = optimizeAllocation(config.ourTactics.length, config.oppTactics.length, config.tickets, matrix);
  const ranges = ticketRanges(optimized.allocation);
  const opponents = config.oppTactics.map((tactic, oppIndex) => {
    const {tickets, groups} = winningTickets(ranges, matrix, oppIndex);
    return {
      oppIndex,
      name:tactic.name,
      tactic:{formation:tactic.formation, target:tactic.target, force:tactic.force},
      tickets,
      count:tickets.length,
      winningGroups:groups,
    };
  });
  return {
    config,
    opening,
    wind:wind(opening),
    trials,
    matrix,
    allocation:optimized.allocation,
    counts:optimized.counts,
    floor:optimized.floor,
    ranges:optimized.ranges,
    opponents,
  };
}

export function drillSnapshot(report) {
  return {
    tickets:report.config.tickets,
    allocation:report.allocation,
    ranges:report.ranges,
    floor:report.floor,
    ourTactics:report.config.ourTactics.map(({name, formation, target, force}) => ({name, formation, target, force})),
    oppTactics:report.config.oppTactics.map(({name, formation, target, force}) => ({name, formation, target, force})),
  };
}
