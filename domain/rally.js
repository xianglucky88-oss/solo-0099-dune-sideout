import {serve} from './serve.js';
import {reception} from './reception.js';
import {setBall} from './set.js';
import {attack} from './attack.js';
import {block} from './block.js';
import {wind} from './wind.js';
import {deepenFootprints} from './sandbox.js';

// 接球队 side 所站的实体半场：换边只换队伍，坑留原格。
export function physicalCourt(state, side) {
  return side === state.end ? 0 : 1;
}

export function rally(state, plans) {
  const sand = state.rules.mode === 'sand';
  const gust = wind(state);
  const serveSide = state.server;
  let side = 1 - serveSide;
  let ball = serve(state, plans[serveSide], gust);
  const touches = [{kind:'发球', side:serveSide, player:ball.index, zone:ball.zone, quality:ball.difficulty}];
  const footprints = [];
  const finish = (winner, reason) => ({winner, reason, wind:gust, touches, footprints});
  if (ball.zone === null) return finish(side, '发球出界');
  for (let exchange = 0; exchange < 6; exchange += 1) {
    const team = state.teams[side];
    const court = sand ? physicalCourt(state, side) : null;
    const pass = reception(team, plans[side], ball, sand ? state.sand[court] : null);
    const touch = {kind:'一传', side, player:pass.passer, zone:ball.zone, quality:pass.quality};
    if (sand) touch.cost = pass.cost;
    touches.push(touch);
    if (pass.quality === 0) return finish(1 - side, '一传落地');
    if (sand && pass.route) {
      // 实际一传后，所跑最省路线的入格立即加深一级，最多两级。
      const marks = deepenFootprints(state.sand[court], pass.route).map(cell => ({court, cell}));
      touch.route = pass.route;
      touch.footprints = marks.map(mark => mark.cell);
      footprints.push(...marks);
    }
    const set = setBall(team, pass);
    touches.push({kind:'二传',side,player:set.setter,zone:null,quality:set.quality});
    ball = attack(team, pass.passer, set, plans[side], gust * (side ? -1 : 1), sand ? pass.cost : null);
    touches.push({kind:'进攻',side,player:pass.passer,zone:ball.zone,quality:ball.difficulty,force:ball.force});
    if (ball.zone === null) return finish(1 - side, '进攻出界');
    const attempt = block(state.teams[1 - side], plans[1 - side], ball);
    if (attempt) touches.push({kind:'拦网',side:1-side,player:attempt.index,zone:ball.zone,quality:Number(attempt.won)});
    if (attempt?.won) return finish(1 - side, '拦网得分');
    side = 1 - side;
  }
  return finish(1 - side, '长回合制胜');
}
