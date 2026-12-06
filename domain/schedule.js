import {integer, list, requireValue} from '../core/validation.js';
import {clock} from './clock.js';
import {timedReplay} from './timed.js';
function* assignments(rallies, candidates, cap) {
  yield new Map();
  function* pick(start, chosen, left) {
    if (left === 0) return;
    for (let index = start; index < rallies.length; index += 1) {
      for (const ticks of candidates) {
        const next = new Map(chosen).set(rallies[index], ticks);
        yield next;
        yield* pick(index + 1, next, left - 1);
      }
    }
  }
  yield* pick(0, new Map(), cap);
}
function shorteningsValid(state, shorten) {
  for (const [rally, ticks] of shorten) {
    const entry = state.log[rally - 1];
    if (!entry || entry.truncated || !entry.interval) return false;
    if (entry.interval.kind !== 'normal') return false;
    if (entry.interval.span !== ticks || entry.interval.elapsed !== ticks) return false;
    if (entry.end + entry.interval.span >= state.timed.total) return false;
  }
  return true;
}
const settled = state => state.log.filter(entry => entry.winner !== undefined).length;
const lowest = state => Math.min(...state.teams[0].players.map(player => player.stamina));
export function schedule(input, decisions, request) {
  requireValue(request && typeof request === 'object', '须提供择表请求');
  const plans = list(decisions, 0, 69, '回放指令');
  const base = clock(input?.clock);
  const shortenable = [...new Set(list(request.shortenable ?? [], 0, 69, '可缩短球次').map(value => integer(value, 1, 69, '可缩短球次')))].sort((a, b) => a - b);
  const candidates = [...new Set(list(request.candidates ?? [], 0, 8, '备选短间歇').map(value => integer(value, 1, base.interval - 1, '短间歇')))].sort((a, b) => a - b);
  const cap = integer(request.cap, 0, shortenable.length, '缩短次数上限');
  const need = request.require ?? {};
  const constraints = [];
  if (need.points !== undefined) {
    const points = integer(need.points, 0, 69, '最低结分球数');
    constraints.push(['结分球数', state => settled(state) >= points]);
  }
  if (need.serveBall !== undefined) {
    const ball = integer(need.serveBall, 1, 69, '指定球次');
    constraints.push(['完成发球', state => Boolean(state.log[ball - 1]?.touches.some(touch => touch.kind === '发球'))]);
  }
  if (need.margin !== undefined) {
    const margin = integer(need.margin, -35, 35, '最低净胜分');
    constraints.push(['净胜分', state => state.score[0] - state.score[1] >= margin]);
  }
  if (need.stamina !== undefined) {
    const ball = integer(need.stamina.ball, 1, 69, '指定球次');
    const side = integer(need.stamina.side, 0, 1, '队伍');
    const player = integer(need.stamina.player, 0, 1, '队员');
    const min = integer(need.stamina.min, 0, 100, '体力下限');
    constraints.push(['体力下限', state => (state.log[ball - 1]?.stamina?.[side]?.[player] ?? -1) >= min]);
  }
  const results = [];
  for (const shorten of assignments(shortenable, candidates, cap)) {
    const state = timedReplay({...input, clock:{...input.clock, shorten:Object.fromEntries(shorten)}}, plans);
    if (!shorteningsValid(state, shorten)) continue;
    results.push({shorten, state, met:constraints.map(([, test]) => test(state))});
  }
  const joint = results.filter(result => result.met.every(Boolean));
  if (joint.length > 0) {
    joint.sort((a, b) => a.shorten.size - b.shorten.size || lowest(b.state) - lowest(a.state));
    const best = joint[0];
    return {ok:true, shorten:Object.fromEntries(best.shorten), state:best.state, lowStamina:lowest(best.state)};
  }
  const unmet = constraints.filter((_, index) => !results.some(result => result.met[index])).map(([name]) => name);
  if (unmet.length > 0) return {ok:false, reason:'单项不可达', unmet};
  return {ok:false, reason:'联合不可达', unmet:constraints.map(([name]) => name)};
}
