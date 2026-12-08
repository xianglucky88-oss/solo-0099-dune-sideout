import assert from 'node:assert/strict';

import {demo, sandDemo} from '../domain/demo.js';
import {newMatch} from '../domain/initialize.js';
import {play} from '../domain/turn.js';
import {replay} from '../domain/replay.js';
import {wind} from '../domain/wind.js';
import {scorePoint} from '../domain/scoring.js';
import {reception} from '../domain/reception.js';
import {attack} from '../domain/attack.js';
import {physicalCourt, rally} from '../domain/rally.js';
import {cheapestPath, deepenFootprints, initialSand, rakeCell} from '../domain/sandbox.js';
import {mirror} from '../domain/court.js';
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
  // 沙坑练习赛：开局两实体半场各 6 格，坑深仅 0–2，且由场号可复现。
  sandSetup(){
    const match=newMatch(sandDemo());
    assert.equal(match.rules.mode,'sand');
    assert.equal(match.sand.length,2);
    for(const court of match.sand){assert.equal(court.length,6);for(const depth of court)assert.ok(depth>=0&&depth<=2);}
    assert.deepEqual(match.sand,initialSand(sandDemo().seed));
    assert.deepEqual(match.sand,match.openingSand);
    assert.equal(match.rakeWindow,false);
    // 普通模式照旧：不生成沙坑，一传触球也不附带跑耗与路线。
    assert.equal(initial.rules.mode,'normal');
    assert.deepEqual(initial.sand,[[0,0,0,0,0,0],[0,0,0,0,0,0]]);
    assert.equal(hit.last.touches[1].cost,undefined);
    assert.equal(hit.last.touches[1].route,undefined);
  },
  // 深坑迫使等距者让球：front 阵型起点 0、2，目标格 4（等距两格）。
  sandYield(){
    const team={players:[{stamina:100},{stamina:100}]};
    const plan={formation:'front'};
    const flat=[0,0,0,0,0,0];
    // 平坑：两人等距等耗，同耗按阵型名单由下标靠前者接。
    const even=reception(team,plan,{zone:mirror(4),difficulty:0},flat);
    assert.equal(even.passer,0);
    assert.equal(even.cost,2);
    // 格 1、格 3 都是深坑：队员 0 的最省路线被迫穿坑，等距者把球让给不穿坑的队员 2。
    const pitted=[0,2,0,2,0,0];
    const yielded=reception(team,plan,{zone:mirror(4),difficulty:0},pitted);
    assert.equal(yielded.passer,1);
    assert.ok(yielded.quality>0);
    assert.deepEqual(yielded.route,[2,5,4]);
    // 队员 0 仍存在绕坑路线，但耗费更高，因此让球。
    assert.equal(cheapestPath(pitted,0,4).cost,4);
    // 两人都接不出正质量一传时按落地计分，且不跑不耗力。
    const staminaBefore=team.players.map(p=>p.stamina);
    const impossible=reception({players:[{stamina:1},{stamina:1}]},plan,{zone:mirror(4),difficulty:4},[0,0,2,0,0,2]);
    assert.equal(impossible.quality,0);
    assert.equal(impossible.route,null);
    assert.deepEqual(team.players.map(p=>p.stamina),staminaBefore);
  },
  // 绕坑成功：坑封直线后，最省路线沿横竖邻格绕行，跑耗代替距离进入一传与扣力。
  sandDetour(){
    const sand=[0,0,0,0,2,0];
    const path=cheapestPath(sand,3,5);
    assert.deepEqual(path.route,[3,0,1,2,5]);
    assert.equal(path.cost,4);
    // 跑耗进入扣力：平坑跑耗 1 与普通公式一致，绕坑跑耗 4 时扣力难度多减 3。
    const blocked=[0,0,1,0,0,0];
    const detour=cheapestPath(blocked,3,2);
    assert.deepEqual(detour.route,[3,0,1,2]);
    assert.equal(detour.cost,4);
    // 接应人绕坑后跑耗计入体力、一传质量与扣力（深坑里的次优队员无正质量时由绕坑者接）。
    const runner={players:[{name:'甲',stamina:100},{name:'乙',stamina:100}]};
    const pass=reception(runner,{formation:'deep'},{zone:mirror(2),difficulty:1},blocked);
    assert.equal(pass.cost,3);
    assert.equal(runner.players[pass.passer].stamina,100-(4+pass.cost));
    const set={setter:1,quality:4};
    const normalShot=attack(runner,pass.passer,set,{target:4,force:'power'},1,null);
    const sandShot=attack(runner,pass.passer,set,{target:4,force:'power'},1,detour.cost);
    assert.equal(normalShot.difficulty,4);
    assert.equal(sandShot.difficulty,Math.min(4,4+1-(detour.cost-1)));
    assert.equal(sandShot.difficulty,2);
  },
  // 换边附近的分支：坑留原格，另一队被新坑挡住；合法换边后耙对格恢复，时点无效或格已平拒绝。
  sandRake(){
    const match=newMatch(sandDemo());
    // 实体半场 1：格 1 是深坑，front 起点 0、2 朝格 4 接应时都被迫绕开格 1。
    match.sand[1]=[0,2,0,0,0,0];
    match.end=0;
    const before=match.sand[1].slice();
    const team={players:[{name:'甲',stamina:100},{name:'乙',stamina:100}]};
    const pass=reception(team,{formation:'front'},{zone:mirror(4),difficulty:0},match.sand[1]);
    assert.ok(pass.route.length>2);
    assert.equal(pass.route.at(-1),4);
    assert.equal(pass.cost,2);
    // 实际一传的入格立即加深，最多两级，且坑留在实体半场 1。
    const marks=[];
    for(const cell of pass.route.slice(1)){
      if(match.sand[1][cell]<2){match.sand[1][cell]+=1;marks.push(cell);}
    }
    assert.notDeepEqual(match.sand[1],before);
    for(const cell of marks){assert.ok(match.sand[1][cell]>=before[cell]);assert.ok(match.sand[1][cell]<=2);}
    // 换边只换队伍：另一队（side 0）换到实体半场 1 后被同一新坑挡住，绕坑路线一致。
    match.end=1;
    assert.equal(physicalCourt(match,0),1);
    assert.equal(physicalCourt(match,1),0);
    assert.deepEqual(cheapestPath(match.sand[1],pass.passer===0?0:2,4).route,pass.route);
    // 非换边耙沙时点直接拒绝，且不耗进度。
    assert.throws(()=>play(match,{...sample,rake:{court:1,cell:1}}),/耙沙时点/);
    // 手动置出合法换边后的窗口，耙浅被挡住的格，最省路线恢复为穿过格 1 的直线。
    match.rakeWindow=true;
    const rallyIndex=match.rally;
    const raked=play(match,{...sample,rake:{court:1,cell:1}});
    assert.equal(raked.rally,rallyIndex+1);
    assert.equal(raked.last.rake.cell,1);
    assert.equal(raked.rakeWindow,false);
    assert.deepEqual(cheapestPath(raked.sand[1],0,4).route,[0,1,4]);
    // 格已平时耙沙被拒绝，且不耗进度。
    raked.rakeWindow=true;
    const flatIndex=raked.rally;
    raked.sand[1]=Array(6).fill(0);
    assert.throws(()=>play(raked,{...sample,rake:{court:1,cell:1}}),/已平/);
    assert.equal(raked.rally,flatIndex);
    // 普通模式不接受耙沙。
    assert.throws(()=>play(initial,{...sample,rake:{court:0,cell:0}}),/沙坑/);
    // 非法实体半场被校验拒绝。
    raked.rakeWindow=true;
    assert.throws(()=>play(raked,{...sample,rake:{court:2,cell:0}}));
    // rakeCell 直接契约：浅一级且最低到 0。
    const one=[0,1,0,0,0,0];
    assert.equal(rakeCell(one,1),0);
    assert.equal(one[1],0);
  },
  // 同一球的两条等耗路线：下一球只继承实际脚印，等深坑最多加深到两级。
  sandFootprint(){
    // 0→5 在平坑上有两条等耗路线：沿前排或沿后排，各三个入格。
    const base=[0,0,0,0,0,0];
    assert.equal(cheapestPath(base,0,5).cost,3);
    const routeA=[0,1,2,5];
    const routeB=[0,3,4,5];
    const sandA=base.slice(); const marksA=deepenFootprints(sandA,routeA);
    const sandB=base.slice(); const marksB=deepenFootprints(sandB,routeB);
    assert.deepEqual(marksA,[1,2,5]);
    assert.deepEqual(marksB,[3,4,5]);
    assert.notDeepEqual(sandA,sandB);
    // 下一球的沙况只包含实际所选路线的踏痕：未走的格保持原状。
    assert.deepEqual(sandA,[0,1,1,0,0,1]);
    assert.deepEqual(sandB,[0,0,0,1,1,1]);
    // 已到两级的格不再加深，入格加深最多到两级。
    const capped=[0,0,0,0,0,2];
    const cappedMarks=deepenFootprints(capped,[3,4,5]);
    assert.deepEqual(cappedMarks,[4]);
    assert.equal(capped[5],2);
    // 下一球只继承实际脚印：重放同一等耗选择时结果固定，未走的等耗替代路线不受影响。
    const first=cheapestPath(base.slice(),0,5);
    assert.deepEqual(first.route,[0,1,2,5]);
    const inherited=base.slice();
    deepenFootprints(inherited,first.route);
    const second=cheapestPath(inherited,0,5);
    assert.deepEqual(second.route,[0,3,4,5]);
    assert.equal(inherited[3],0);
    assert.equal(inherited[4],0);
  },
  // 无人可接则按落地计分：不跑、不耗力，也不留下踏痕；出界或被拦死同样不跑。
  sandNoRun(){
    const match=newMatch(sandDemo());
    match.sand[0]=[2,2,2,2,2,2];
    match.sand[1]=[2,2,2,2,2,2];
    for(const player of match.teams[1].players) player.stamina=5;
    const snapshot=match.teams[1].players.map(p=>p.stamina);
    const result=rally(match,[
      {formation:'split',target:0,force:'power'},
      {formation:'split',target:0,force:'power'}
    ]);
    const receive=result.touches.find(t=>t.kind==='一传');
    assert.equal(receive.quality,0);
    assert.equal(receive.route,undefined);
    assert.equal(result.reason,'一传落地');
    assert.deepEqual(match.teams[1].players.map(p=>p.stamina),snapshot);
    assert.deepEqual(match.sand[0],Array(6).fill(2));
    // 发球出界：没有一传触球，坑与体力不变。
    const served=newMatch(sandDemo());
    const opening=served.sand.map(c=>c.slice());
    const out=rally(served,[
      {formation:'split',target:wind(served)<0?0:2,force:'power'},
      {formation:'split',target:0,force:'safe'}
    ]);
    assert.equal(out.reason,'发球出界');
    assert.ok(!out.touches.some(t=>t.kind==='一传'));
    assert.deepEqual(served.sand,opening);
  },
  // 沙坑模式完整比赛同样可由开局沙况与接受的耙沙指令确定性复原。
  sandReplay(){
    const input=sandDemo();
    const sandPlans=[];
    let running=newMatch(input);
    while(!running.finished){
      const index=sandPlans.length;
      const next={formation:['split','front','deep'][index%3],target:[0,3,4,5,1,2][index%6],force:index%4===0?'power':'safe'};
      sandPlans.push(next);
      running=play(running,next);
    }
    const rebuilt=replay(input,sandPlans);
    assert.deepEqual(rebuilt,running);
    assert.deepEqual(rebuilt.sand,running.sand);
    assert.deepEqual(rebuilt.openingSand,initialSand(input.seed));
  }
};

const selected=process.argv[2];
if(selected&&!Object.hasOwn(checks,selected))throw new Error(`未知检查 ${selected}`);
for(const [name,check] of Object.entries(checks)){
  if(!selected||name===selected){check();console.log(`OK ${name}`);}
}
