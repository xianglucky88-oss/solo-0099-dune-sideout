import assert from 'node:assert/strict';

import {demo} from '../domain/demo.js';
import {newMatch} from '../domain/initialize.js';
import {play} from '../domain/turn.js';
import {review} from '../domain/review.js';
import {replay} from '../domain/replay.js';
import {VerifyError} from '../domain/verify.js';
import {wind} from '../domain/wind.js';
import {scorePoint} from '../domain/scoring.js';
import {rally} from '../domain/rally.js';
import {snapshotState} from '../domain/settle.js';
import {tactics} from '../domain/ai.js';
const asset=demo(), initial=newMatch(asset), sample={formation:'split',target:4,force:'safe'};
const hit=play(initial,sample);
const plans=[]; let state=initial;
while(!state.finished) {
  const index=plans.length;
  const next={formation:['split','front','deep'][index%3],target:[0,3,4,5,1,2][index%6],force:index%4===0?'power':'safe'};
  plans.push(next);state=play(state,next);
}

// 裁判复核专用素材：制胜分 4，便于构造三比一终局场景。
const reviewAsset={version:1,target:4,cap:6,seed:0,teams:[
  {name:'西砂',players:['孟遥','叶澄']},{name:'东滩',players:['秦飞','霍青']}]};
function atThreeOne() {
  const s=newMatch(reviewAsset);
  s.score=[3,1]; s.server=1;
  return s;
}
const serveOutPlan={formation:'deep',target:0,force:'safe'};
function reviewedMatch(verdict, extra) {
  const played=play(atThreeOne(),serveOutPlan);
  return review(played,{verdict,...extra});
}
function reviewRequestOf(r) {
  if (!r.review) return null;
  return r.review.verdict === 'in' ? {verdict:'in', zone:r.review.zone} : {verdict:r.review.verdict};
}
function certifiedDoc(s) {
  return {
    decisions:s.log.map(r=>({plan:r.plan, review:reviewRequestOf(r)})),
    records:s.log
  };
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
  replay(){assert.deepEqual(replay(asset,plans),state);assert.throws(()=>replay(asset,[{...sample,target:9}]));},

  // 裁判复核：对手发球出界原判终局，改判边格并由对手赢球后，正式局三比二换边。
  review_overturn(){
    const played=play(atThreeOne(),serveOutPlan);
    assert.equal(played.last.reason,'发球出界');
    assert.deepEqual(played.score,[4,1]);
    assert.equal(played.finished,true);
    const reviewed=review(played,{verdict:'in',zone:1});
    assert.deepEqual(reviewed.score,[3,2]);
    assert.equal(reviewed.finished,false);
    assert.equal(reviewed.end,1);
    assert.equal(reviewed.server,1);
    assert.equal(reviewed.last.official,'review');
    assert.equal(reviewed.last.original.endChanged,false);
    assert.equal(reviewed.last.review.endChanged,true);
    // 改判界内保留发球难度，从新落格续打。
    assert.equal(reviewed.last.review.result.touches[0].quality,2);
    assert.equal(reviewed.last.review.result.touches[0].zone,1);
    assert.ok(reviewed.last.review.result.touches.length>1);
  },

  // 维持原判与改判出界：出界当场结分并撤去此后接球与耗力。
  review_verdicts(){
    const kept=reviewedMatch('keep');
    assert.equal(kept.last.official,'original');
    assert.deepEqual(kept.score,[4,1]);
    const outed=reviewedMatch('out');
    assert.equal(outed.last.official,'review');
    assert.deepEqual(outed.last.review.result.touches.map(t=>t.kind),['发球']);
    assert.deepEqual(outed.last.review.score,[4,1]);
    // 同一界内发球：界内续打有接发耗力，改判出界接发队体力保持满格。
    const base=newMatch(reviewAsset);
    const computer=tactics(base,sample);
    const inState=snapshotState(base); rally(inState,[sample,computer]);
    const outState=snapshotState(base);
    const outResult=rally(outState,[sample,computer],{shot:0,zone:null});
    assert.deepEqual(outResult.touches.map(t=>t.kind),['发球']);
    assert.deepEqual(outState.teams[1].players.map(p=>p.stamina),[100,100]);
    assert.ok(inState.teams[1].players.some(p=>p.stamina<100));
    assert.throws(()=>review(play(atThreeOne(),serveOutPlan),{verdict:'in',zone:9}));
    assert.throws(()=>review(play(atThreeOne(),serveOutPlan),{verdict:'out',zone:1}));
    assert.throws(()=>review(play(atThreeOne(),serveOutPlan),{verdict:'weird'}));
  },

  // 保存、重开：核证回放重建两条球路，原判终局可独立查看，并按正式状态接续。
  review_replay(){
    const reviewed=reviewedMatch('in',{zone:1});
    const doc=certifiedDoc(reviewed);
    const rebuilt=replay(reviewAsset,doc.decisions,doc.records);
    assert.deepEqual(rebuilt.score,[3,2]);
    assert.equal(rebuilt.end,1);
    assert.equal(rebuilt.server,1);
    // 原判终局独立可查。
    assert.deepEqual(rebuilt.last.original.score,[4,1]);
    assert.equal(rebuilt.last.original.finished,true);
    assert.equal(rebuilt.last.original.result.reason,'发球出界');
    assert.equal(rebuilt.last.review.score.join(':'),'3:2');
    // 重开后按正式发球人与体力接续打下一球。
    const staminaBefore=JSON.stringify(rebuilt.teams);
    const continued=play(rebuilt,sample);
    assert.equal(continued.rally,rebuilt.rally+1);
    assert.equal(continued.log[0].original.finished,true);
    assert.notEqual(JSON.stringify(continued.teams),staminaBefore);
    // 旧纯指令回放照常打开。
    const boundary=wind(newMatch(reviewAsset))<0?0:2;
    const legacy=replay(reviewAsset,[{...sample,target:boundary,force:'power'}]);
    assert.equal(legacy.last.reason,'发球出界');
  },

  // 核证：互换两球裁定证据、仅篡改原判分支体力，均在最早错球停下。
  review_tamper(){
    let s=newMatch(reviewAsset);
    s=play(s,sample); s=review(s,{verdict:'keep'});
    s=play(s,{formation:'front',target:1,force:'power'}); s=review(s,{verdict:'out'});
    const base=()=>({
      decisions:s.log.map(r=>({plan:r.plan, review:reviewRequestOf(r)})),
      records:structuredClone(s.log)
    });
    const swapped=base();
    const tmp=swapped.records[0].review;
    swapped.records[0].review=swapped.records[1].review;
    swapped.records[1].review=tmp;
    assert.throws(()=>replay(reviewAsset,swapped.decisions,swapped.records),
      e=>e instanceof VerifyError && e.rallyIndex===1 && e.safeState.score.join(':')==='0:0');
    const stamina=base();
    stamina.records[0].original.teams[0].players[0].stamina=3;
    assert.throws(()=>replay(reviewAsset,stamina.decisions,stamina.records),
      e=>e instanceof VerifyError && e.rallyIndex===1);
    // 缺支、球次错置、换边不符同样在错球停下。
    const missing=base(); delete missing.records[1].original;
    assert.throws(()=>replay(reviewAsset,missing.decisions,missing.records),
      e=>e instanceof VerifyError && e.rallyIndex===2);
    const misplaced=base(); misplaced.records[1].index=9;
    assert.throws(()=>replay(reviewAsset,misplaced.decisions,misplaced.records),
      e=>e instanceof VerifyError && e.rallyIndex===2);
    const swappedEnd=base();
    swappedEnd.records[1].original.endChanged=!swappedEnd.records[1].original.endChanged;
    assert.throws(()=>replay(reviewAsset,swappedEnd.decisions,swappedEnd.records),
      e=>e instanceof VerifyError && e.rallyIndex===2);
    // 未篡改文档通过核证。
    const clean=base();
    assert.doesNotThrow(()=>replay(reviewAsset,clean.decisions,clean.records));
  }
};

const selected=process.argv[2];
if(selected&&!Object.hasOwn(checks,selected))throw new Error(`未知检查 ${selected}`);
for (const [name,check] of Object.entries(checks)){
  if(!selected||name===selected){check();console.log(`OK ${name}`);}
}
