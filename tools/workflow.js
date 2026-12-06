import assert from 'node:assert/strict';

import {demo} from '../domain/demo.js';
import {newMatch} from '../domain/initialize.js';
import {play} from '../domain/turn.js';
import {replay} from '../domain/replay.js';
import {wind} from '../domain/wind.js';
import {scorePoint} from '../domain/scoring.js';
import {enumerateAllocations, optimizeAllocation} from '../domain/practice/tickets.js';
import {runDrillCase} from './drill-case.js';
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
  replay(){assert.deepEqual(replay(asset,plans),state);assert.throws(()=>replay(asset,[{...sample,target:9}]));},
  tickets(){
    const matrix=[[false,true],[true,false]];
    const three=optimizeAllocation(2,2,3,matrix);
    assert.deepEqual(three.allocation,[2,1]);assert.equal(three.floor,1);
    assert.deepEqual(three.ranges,[{tacticIndex:0,count:2,from:1,to:2},{tacticIndex:1,count:1,from:3,to:3}]);
    const one=optimizeAllocation(2,2,1,matrix);
    assert.deepEqual(one.allocation,[1,0]);assert.equal(one.floor,0);
    // 穷举对拍：随机小矩阵上，优化器必须等于暴力最优，且同分字典序最靠前。
    let seed=20261206;
    const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    for(let k=1;k<=3;k++)for(let j=1;j<=3;j++)for(let total=1;total<=6;total++){
      const m=Array.from({length:k},()=>Array.from({length:j},()=>rand()<.5));
      const got=optimizeAllocation(k,j,total,m);
      const lexGreater=(a,b)=>{for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]>b[i];return false;};
      let bestAlloc=null,bestFloor=-1;
      for(const alloc of enumerateAllocations(k,total)){
        const counts=Array.from({length:j},(_,opp)=>alloc.reduce((sum,x,i)=>sum+(m[i][opp]?x:0),0));
        const floor=Math.min(...counts);
        if(floor>bestFloor||(floor===bestFloor&&lexGreater(alloc,bestAlloc))){bestFloor=floor;bestAlloc=alloc;}
      }
      assert.equal(got.floor,bestFloor);
      assert.deepEqual(got.allocation,bestAlloc);
    }
    assert.throws(()=>optimizeAllocation(2,2,0,matrix));
    assert.throws(()=>optimizeAllocation(2,2,17,matrix));
    assert.throws(()=>optimizeAllocation(7,2,3,matrix));
  },
  drill(){ runDrillCase(); }
};

const selected=process.argv[2];
if(selected&&!Object.hasOwn(checks,selected))throw new Error(`未知检查 ${selected}`);
for(const [name,check] of Object.entries(checks)){
  if(!selected||name===selected){check();console.log(`OK ${name}`);}
}
