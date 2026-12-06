import {serve} from './serve.js';
import {reception} from './reception.js';
import {setBall} from './set.js';
import {attack} from './attack.js';
import {block} from './block.js';
import {wind} from './wind.js';

// 复核重放：override.shot 为发球/进攻在本球中的序号（发球恒为 0），
// override.zone 为裁定后的落点（null 表示改判出界）。
// 改判界内只替换落点，保留该来球的难度。
export function rally(state, plans, override = null) {
  const gust = wind(state);
  const serveSide = state.server;
  let side = 1 - serveSide;
  let shot = 0;
  let ball = serve(state, plans[serveSide], gust);
  if (override?.shot === 0) ball = {...ball, zone: override.zone};
  const touches = [{kind:'发球', side:serveSide, player:ball.index, zone:ball.zone, quality:ball.difficulty}];
  const finish = (winner, reason) => ({winner, reason, wind:gust, touches});
  if (ball.zone === null) return finish(side, '发球出界');
  for (let exchange = 0; exchange < 6; exchange += 1) {
    const team = state.teams[side];
    const pass = reception(team, plans[side], ball);
    touches.push({kind:'一传',side,player:pass.passer,zone:ball.zone,quality:pass.quality});
    if (pass.quality === 0) return finish(1 - side, '一传落地');
    const set = setBall(team, pass);
    touches.push({kind:'二传',side,player:set.setter,zone:null,quality:set.quality});
    ball = attack(team, pass.passer, set, plans[side], gust * (side ? -1 : 1));
    shot += 1;
    if (override?.shot === shot) ball = {...ball, zone: override.zone};
    touches.push({kind:'进攻',side,player:pass.passer,zone:ball.zone,quality:ball.difficulty,force:ball.force});
    if (ball.zone === null) return finish(1 - side, '进攻出界');
    const attempt = block(state.teams[1 - side], plans[1 - side], ball);
    if (attempt) touches.push({kind:'拦网',side:1-side,player:attempt.index,zone:ball.zone,quality:Number(attempt.won)});
    if (attempt?.won) return finish(1 - side, '拦网得分');
    side = 1 - side;
  }
  return finish(1 - side, '长回合制胜');
}

// 本球最后一次发球或进攻的序号（发球恒为 0，进攻从 1 起）。
export function lastShotOrdinal(result) {
  let ordinal = 0;
  for (const touch of result.touches) if (touch.kind === '进攻') ordinal += 1;
  return ordinal;
}
