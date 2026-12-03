import assert from 'node:assert/strict';

import {demo} from '../domain/demo.js';
import {newMatch} from '../domain/initialize.js';
import {play} from '../domain/turn.js';
import {replay} from '../domain/replay.js';
import {wind} from '../domain/wind.js';
import {scorePoint} from '../domain/scoring.js';
const asset=demo(), initial=newMatch(asset), sample={formation:'split',target:4,force:'safe'};
const hit=play(initial,sample);
const plans=[]; let state=initial;
while(!state.finished) {
  const index=plans.length;
  const next={formation:['split','front','deep'][index%3],target:[0,3,4,5,1,2][index%6],force:index%4===0?'power':'safe'};
  plans.push(next);state=play(state,next);
}
const checks={
  setup(){assert.equal(initial.teams[0].players.length,2);assert.throws(()=>newMatch({...asset,teams:asset.teams.slice(1)}));},
  line(){const boundary=wind(initial)<0?0:2;assert.equal(play(initial,{...sample,target:boundary,force:'power'}).last.reason,'发球出界');},
  receive(){assert.equal(hit.last.touches[1].kind,'一传');assert.ok(hit.last.touches[1].quality>0);},
  attack(){assert.equal(hit.last.touches[3].kind,'进攻');assert.ok(hit.last.touches.length>=4);},
  fatigue(){assert.equal(initial.teams[0].players[0].stamina,100);assert.ok(hit.teams.some(t=>t.players.some(p=>p.stamina<100)));},
  sideout(){const first=play(initial,{...sample,target:wind(initial)<0?0:2,force:'power'});assert.equal(first.server,1);assert.equal(first.nextServer[0],1);},
  swap(){assert.equal(state.log[4].endChanged,true);assert.equal(state.log[3].endChanged,false);},
  deuce(){const tied=newMatch(asset);tied.score=[8,8];scorePoint(tied,0);assert.equal(tied.finished,false);scorePoint(tied,0);assert.equal(tied.finished,true);},
  final(){assert.ok(state.finished);assert.throws(()=>play(state,sample));},
  replay(){assert.deepEqual(replay(asset,plans),state);assert.throws(()=>replay(asset,[{...sample,target:9}]));}
};

const selected=process.argv[2];
if(selected&&!Object.hasOwn(checks,selected))throw new Error(`未知检查 ${selected}`);
for(const [name,check] of Object.entries(checks)){
  if(!selected||name===selected){check();console.log(`OK ${name}`);}
}
