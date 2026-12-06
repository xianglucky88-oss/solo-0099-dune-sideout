import assert from 'node:assert/strict';

import {demo} from '../domain/demo.js';
import {newMatch} from '../domain/initialize.js';
import {play} from '../domain/turn.js';
import {replay} from '../domain/replay.js';
import {wind} from '../domain/wind.js';
import {scorePoint} from '../domain/scoring.js';
import {timedReplay} from '../domain/timed.js';
import {schedule} from '../domain/schedule.js';
const asset=demo(), initial=newMatch(asset), sample={formation:'split',target:4,force:'safe'};
const hit=play(initial,sample);
const plans=[]; let state=initial;
while(!state.finished) {
  const index=plans.length;
  const next={formation:['split','front','deep'][index%3],target:[0,3,4,5,1,2][index%6],force:index%4===0?'power':'safe'};
  plans.push(next);state=play(state,next);
}
const timedAsset=(total,extra={})=>({...asset,seed:3644458021,clock:{total,touches:{serve:4,pass:2,set:2,attack:2,block:2},interval:4,sideInterval:10,...extra}});
const opener={formation:'front',target:0,force:'power'};
const drill=[
  {formation:'split',target:0,force:'power'},
  {formation:'split',target:2,force:'power'},
  {formation:'split',target:0,force:'power'},
  {formation:'split',target:0,force:'power'},
  {formation:'split',target:2,force:'power'},
  {formation:'split',target:2,force:'power'}
];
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
  ,
  timed(){
    const cut=timedReplay(timedAsset(3),[opener]);
    assert.equal(cut.tick,3);
    assert.equal(cut.last.truncated,'发球');
    assert.equal(cut.last.touches.length,0);
    assert.equal(cut.score.join(':'),'0:0');
    assert.equal(cut.outcome.winner,null);
    assert.equal(cut.teams[0].players[0].stamina,100);
    const exact=timedReplay(timedAsset(4),[opener]);
    assert.equal(exact.last.reason,'发球出界');
    assert.equal(exact.score.join(':'),'0:1');
    assert.equal(exact.teams[0].players[0].stamina,92);
    assert.equal(exact.server,1);
    assert.equal(exact.end,0);
    assert.equal(exact.outcome.winner,1);
    const late=timedReplay(timedAsset(6),[opener]);
    assert.equal(late.tick,6);
    assert.equal(late.score.join(':'),'0:1');
    assert.equal(late.teams[0].players[0].stamina,94);
    assert.equal(late.server,1);
    assert.equal(late.end,0);
    assert.equal(late.last.interval.elapsed,2);
    assert.equal(late.last.interval.recovered,2);
  },
  whistle(){
    const probe=timedReplay(timedAsset(100000),drill);
    const fifth=probe.log[4], t5=fifth.end;
    assert.equal(fifth.score[0]+fifth.score[1],5);
    assert.ok(Math.min(...fifth.exerted.flat())<=94);
    const early=timedReplay(timedAsset(t5+5),drill.slice(0,5));
    assert.equal(early.tick,t5+5);
    assert.equal(early.score.join(':'),'0:5');
    assert.equal(early.log[4].interval.recovered,5);
    assert.equal(early.end,0);
    early.teams.forEach((team,i)=>team.players.forEach((p,j)=>assert.equal(p.stamina,Math.min(100,fifth.exerted[i][j]+5))));
    const full=timedReplay(timedAsset(t5+10),drill.slice(0,5));
    assert.equal(full.log[4].interval.recovered,11);
    assert.equal(full.end,0);
    full.teams.forEach((team,i)=>team.players.forEach((p,j)=>assert.equal(p.stamina,Math.min(100,fifth.exerted[i][j]+11))));
    const opened=timedReplay(timedAsset(t5+11),drill);
    assert.equal(opened.log.length,6);
    assert.equal(opened.log[4].endChanged,true);
    assert.equal(opened.end,1);
    assert.equal(opened.log[5].truncated,'发球');
    assert.equal(opened.score.join(':'),'0:5');
    const snap=timedReplay(timedAsset(t5+11),drill,t5+5);
    assert.equal(snap.tick,t5+5);
    assert.equal(snap.finished,false);
    assert.equal(snap.score.join(':'),'0:5');
    assert.equal(snap.log[4].interval.recovered,5);
    assert.equal(snap.end,0);
  },
  timetable(){
    const decisions=[opener,{formation:'split',target:4,force:'safe'}];
    const request=extra=>({shortenable:[1],candidates:[2],cap:1,require:{points:1,serveBall:2,margin:-1,...extra}});
    const asset10=timedAsset(10);
    const trial=schedule(asset10,decisions,request());
    assert.equal(trial.ok,true);
    assert.deepEqual(trial.shorten,{1:2});
    assert.deepEqual(asset10.clock.shorten??{},{});
    const played=timedReplay({...asset10,clock:{...asset10.clock,shorten:trial.shorten}},decisions);
    assert.ok(played.log[1].touches.some(t=>t.kind==='发球'));
    assert.equal(played.log[1].stamina[0][0],94);
    const kept=timedReplay(asset10,decisions);
    assert.equal(kept.log[1].stamina[0][0],96);
    assert.ok(!kept.log[1].touches.some(t=>t.kind==='发球'));
    const joint=schedule(asset10,decisions,request({stamina:{ball:2,side:0,player:0,min:95}}));
    assert.equal(joint.ok,false);
    assert.equal(joint.reason,'联合不可达');
    const single=schedule(asset10,decisions,request({stamina:{ball:2,side:0,player:0,min:97}}));
    assert.equal(single.ok,false);
    assert.equal(single.reason,'单项不可达');
    assert.deepEqual(single.unmet,['体力下限']);
    const relaxed=schedule(timedAsset(12),decisions,request({stamina:{ball:2,side:0,player:0,min:95}}));
    assert.equal(relaxed.ok,true);
    assert.deepEqual(relaxed.shorten,{});
  }
};

const selected=process.argv[2];
if(selected&&!Object.hasOwn(checks,selected))throw new Error(`未知检查 ${selected}`);
for(const [name,check] of Object.entries(checks)){
  if(!selected||name===selected){check();console.log(`OK ${name}`);}
}
