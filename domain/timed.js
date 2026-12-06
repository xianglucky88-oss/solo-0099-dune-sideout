import {requireValue, list} from '../core/validation.js';
import {decision} from './decision.js';
import {tactics} from './ai.js';
import {newMatch} from './initialize.js';
import {clock} from './clock.js';
import {simulateRally} from './timed-rally.js';
import {scorePoint} from './scoring.js';
import {recover, RECOVERY} from './fatigue.js';
export function newTimedMatch(input) {
  const state = newMatch(input);
  state.timed = clock(input.clock);
  state.tick = 0;
  state.outcome = null;
  return state;
}
function finishByTime(state) {
  state.finished = true;
  const [ours, theirs] = state.score;
  state.outcome = {winner:ours === theirs ? null : (ours > theirs ? 0 : 1), reason:'到时'};
}
const staminaOf = teams => teams.map(team => team.players.map(player => player.stamina));
export function playTimed(previous, request, stop = Infinity) {
  requireValue(!previous.finished, '比赛已经结束');
  const player = decision(request);
  const next = structuredClone(previous);
  const computer = tactics(next, player);
  const limit = next.timed.total;
  const start = next.tick;
  const deadline = Math.max(start, Math.min(limit, stop));
  const entry = {index:next.rally, plan:player, start, stamina:staminaOf(next.teams)};
  const sim = simulateRally(next, [player, computer], deadline);
  entry.wind = sim.wind;
  entry.touches = sim.touches;
  if (sim.truncated) {
    next.tick = sim.tick;
    entry.truncated = sim.truncated;
    entry.end = next.tick;
    entry.score = [...next.score];
    entry.exerted = staminaOf(next.teams);
    if (deadline < limit) entry.pending = true; else finishByTime(next);
    next.last = entry;
    next.log.push(entry);
    return next;
  }
  next.tick = sim.tick;
  entry.end = next.tick;
  entry.winner = sim.winner;
  entry.reason = sim.reason;
  const total = scorePoint(next, sim.winner);
  entry.score = [...next.score];
  entry.exerted = staminaOf(next.teams);
  entry.endChanged = false;
  entry.interval = null;
  if (next.finished) {
    next.outcome = {winner:sim.winner, reason:sim.reason};
  } else {
    const due = total % 5 === 0;
    const full = due ? next.timed.sideInterval : next.timed.interval;
    const span = due ? full : (next.timed.shorten[next.rally] ?? full);
    const elapsed = Math.min(span, deadline - next.tick);
    const recovered = Math.floor(elapsed * (due ? RECOVERY.side : RECOVERY.normal) / full);
    recover(next.teams, recovered);
    next.tick += elapsed;
    entry.interval = {kind:due ? 'side' : 'normal', full, span, elapsed, recovered};
    if (elapsed === span && next.tick < limit) {
      if (due) { next.end = 1 - next.end; entry.endChanged = true; }
    } else if (next.tick >= limit) {
      finishByTime(next);
    }
  }
  next.last = entry;
  next.log.push(entry);
  next.rally += 1;
  return next;
}
export function timedReplay(input, decisions, stop = Infinity) {
  let state = newTimedMatch(input);
  for (const plan of list(decisions, 0, 69, '回放指令')) {
    if (!state.finished && state.tick >= stop) break;
    state = playTimed(state, plan, stop);
  }
  return state;
}
