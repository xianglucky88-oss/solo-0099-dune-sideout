import {serve} from './serve.js';
import {reception} from './reception.js';
import {setBall} from './set.js';
import {attack} from './attack.js';
import {block, blocking} from './block.js';
import {wind} from './wind.js';
export function simulateRally(state, plans, deadline) {
  const durations = state.timed.touches;
  const gust = wind(state);
  const serveSide = state.server;
  let side = 1 - serveSide;
  let tick = state.tick;
  const touches = [];
  const cut = kind => ({truncated:kind, wind:gust, touches, tick:deadline});
  const finish = (winner, reason) => ({winner, reason, wind:gust, touches, tick});
  if (tick + durations.serve > deadline) return cut('发球');
  tick += durations.serve;
  let ball = serve(state, plans[serveSide], gust);
  touches.push({kind:'发球', side:serveSide, player:ball.index, zone:ball.zone, quality:ball.difficulty});
  if (ball.zone === null) return finish(side, '发球出界');
  for (let exchange = 0; exchange < 6; exchange += 1) {
    const team = state.teams[side];
    if (tick + durations.pass > deadline) return cut('一传');
    tick += durations.pass;
    const pass = reception(team, plans[side], ball);
    touches.push({kind:'一传',side,player:pass.passer,zone:ball.zone,quality:pass.quality});
    if (pass.quality === 0) return finish(1 - side, '一传落地');
    if (tick + durations.set > deadline) return cut('二传');
    tick += durations.set;
    const set = setBall(team, pass);
    touches.push({kind:'二传',side,player:set.setter,zone:null,quality:set.quality});
    if (tick + durations.attack > deadline) return cut('进攻');
    tick += durations.attack;
    ball = attack(team, pass.passer, set, plans[side], gust * (side ? -1 : 1));
    touches.push({kind:'进攻',side,player:pass.passer,zone:ball.zone,quality:ball.difficulty,force:ball.force});
    if (ball.zone === null) return finish(1 - side, '进攻出界');
    if (blocking(plans[1 - side], ball)) {
      if (tick + durations.block > deadline) return cut('拦网');
      tick += durations.block;
    }
    const attempt = block(state.teams[1 - side], plans[1 - side], ball);
    if (attempt) touches.push({kind:'拦网',side:1-side,player:attempt.index,zone:ball.zone,quality:Number(attempt.won)});
    if (attempt?.won) return finish(1 - side, '拦网得分');
    side = 1 - side;
  }
  return finish(1 - side, '长回合制胜');
}
