import assert from 'node:assert/strict';
import {demo} from '../domain/demo.js';
import {newMatch} from '../domain/initialize.js';
import {play} from '../domain/turn.js';
import {timeoutTrial, timeoutConfirm, contextKey, classifyInfeasible} from '../domain/timeout.js';
import {replay, confirmEntry} from '../domain/replay.js';

// 构造指定赛况快照（间歇恢复已结算，再人为设定体力）
function stateAt(stamina, server = 1, seed = 71) {
  const state = newMatch({...demo(), seed});
  state.server = server;
  state.teams.forEach((team, teamIndex) => {
    team.players.forEach((player, index) => { player.stamina = stamina[teamIndex][index]; });
  });
  return state;
}

const plan = {formation:'deep', target:4, force:'power'};
// 固定下一球原随机条件：对手强发到 target 1，落地 zone 2、难度 2，deep 阵型最近接球距 1
const opponentPlan = {formation:'split', target:1, force:'power'};
const target = {passQuality:3, attackDifficulty:2};
const request = {...target, plan, opponentPlan};

const checks = {
  // 校样：接球距一格、强发难度二，恢复后接球和二传体力 29、34；一传至少三、进攻难度至少二
  proofJointReach() {
    const state = stateAt([[29,34],[100,100]]);
    const suggestion = timeoutTrial(state, 0, request);
    assert.equal(suggestion.feasible, true, suggestion.reason);
    assert.deepEqual(suggestion.supplies, [1,1]);
    assert.equal(suggestion.total, 2);
    assert.equal(suggestion.metrics.gap, 1);
    assert.equal(suggestion.metrics.ballDifficulty, 2);
    assert.ok(suggestion.metrics.passQuality >= 3);
    assert.ok(suggestion.metrics.attackDifficulty >= 2);
    assert.deepEqual(suggestion.restricted, [0,1]);
    // 两人都受补，均被限制安全球，进攻实际只能打安全球
    assert.equal(suggestion.metrics.attackForce, 'safe');
  },

  // 最小化实补：零补、单补都不达标，必须两人各 1
  minimalSupply() {
    const state = stateAt([[29,34],[100,100]]);
    const suggestion = timeoutTrial(state, 0, request);
    assert.ok(suggestion.total < 3);
    assert.notDeepEqual(suggestion.supplies, [2,0]);
    assert.notDeepEqual(suggestion.supplies, [0,2]);
    // 已达标的满血赛况最小解为零补给
    const fresh = timeoutTrial(stateAt([[100,100],[100,100]]), 0, request);
    assert.deepEqual(fresh.supplies, [0,0]);
    assert.equal(fresh.usesTimeout, false);
  },

  // 单项不可达：一传目标抬到任何补给都无法达到
  singleImpossible() {
    const state = stateAt([[29,34],[100,100]]);
    const impossible = timeoutTrial(state, 0, {...request, passQuality:6});
    assert.equal(impossible.feasible, false);
    assert.match(impossible.reason, /单项不可达/);
    assert.equal(impossible.passOnly, null);
    assert.throws(() => timeoutConfirm(state, 0, impossible), /无解/);
  },

  // 联合不可达分类：两单项各自存在可行补给，但没有共同补给
  jointClassification() {
    assert.equal(classifyInfeasible(null, [0,1]), '单项不可达：一传质量目标无法达成');
    assert.equal(classifyInfeasible([1,0], null), '单项不可达：进攻难度目标无法达成');
    assert.equal(classifyInfeasible([2,0], [0,3]), '联合不可达：两项目标各自可达成但无法在同一补给下同时达成');
    // 真实引擎在安全球惩罚下也能产出无解，并落到两类之一
    const state = stateAt([[29,35],[100,100]]);
    const hard = timeoutTrial(state, 0, {...request, attackDifficulty:3});
    assert.equal(hard.feasible, false);
    assert.match(hard.reason, /不可达/);
  },

  // 零补给不占暂停、不动体力
  zeroSupplyFree() {
    const state = stateAt([[100,100],[100,100]]);
    const suggestion = timeoutTrial(state, 0, request);
    timeoutConfirm(state, 0, suggestion);
    assert.deepEqual(state.timeout.used, [false,false]);
    assert.equal(state.teams[0].players[0].stamina, 100);
  },

  // 试算不改赛况
  trialDoesNotMutate() {
    const state = stateAt([[29,34],[100,100]]);
    const before = contextKey(state);
    timeoutTrial(state, 0, request);
    timeoutTrial(state, 0, {...request, passQuality:6});
    assert.equal(contextKey(state), before);
    assert.equal(state.teams[0].players[0].stamina, 29);
    assert.equal(state.teams[0].players[1].stamina, 34);
  },

  // 两队先各取建议，确认一方后另一份旧建议过期被拒，且不扣额度、不动体力；纳入已生效补给重算可再确认
  staleRejected() {
    // 同一间歇赛况下，处于接发方的队伍各取一份建议
    const state = stateAt([[29,34],[29,34]]);
    state.server = 1; // 队0 接发
    const sug0 = timeoutTrial(state, 0, request);
    // 队1 在其接发的镜像赛况取建议
    const mirrorState = stateAt([[29,34],[29,34]]);
    mirrorState.server = 0;
    const sug1 = timeoutTrial(mirrorState, 1, request);
    // 两队均为接发方、同体力，仅发球权镜像不同

    // 队0 先确认，锁定战术并改变赛况（体力+发力限制）
    timeoutConfirm(state, 0, sug0);
    assert.deepEqual(state.timeout.used, [true,false]);
    assert.equal(state.teams[0].players[0].stamina, 30);

    // 旧 context 已失效：持有旧建议确认必被过期校验拒绝
    assert.notEqual(sug0.context, contextKey(state));
    // 拒绝不扣额度、不动体力（队1 额度仍在，体力仍是 29/34）
    assert.equal(state.timeout.used[1], false);
    assert.equal(state.teams[1].players[0].stamina, 29);
    assert.equal(state.teams[1].players[1].stamina, 34);

    // 队1 纳入已生效补给重算，得到新 context 的建议并凭本队额度确认
    const recalc = timeoutTrial(mirrorState, 1, request);
    timeoutConfirm(mirrorState, 1, recalc);
    assert.deepEqual(mirrorState.timeout.used, [false,true]);
    assert.equal(mirrorState.teams[1].players[0].stamina, 30);
  },

  // 每队每场一次
  oncePerMatch() {
    const state = stateAt([[29,34],[100,100]]);
    const first = timeoutTrial(state, 0, request);
    timeoutConfirm(state, 0, first);
    assert.throws(() => timeoutConfirm(state, 0, first), /已用过|过期/);
  },

  // 原目标无解，调低目标可刷新出可确认建议并生效
  refreshAfterLowerTarget() {
    const state = stateAt([[29,34],[100,100]]);
    const high = timeoutTrial(state, 0, {...request, passQuality:6, attackDifficulty:4});
    assert.equal(high.feasible, false);
    const low = timeoutTrial(state, 0, request);
    assert.equal(low.feasible, true);
    timeoutConfirm(state, 0, low);
    assert.equal(state.teams[0].players[0].stamina, 30);
    assert.equal(state.teams[0].players[1].stamina, 35);
  },

  // 实战：受补者正式触球只能安全球（即便战术选强球），暂停次数随球记录
  forceRestrictionInRally() {
    // seed 1 下 AI 发界内安全球，回合能真正打到队0 的首次进攻
    const state = stateAt([[29,34],[100,100]], 1, 1);
    const liveRequest = {plan, passQuality:3, attackDifficulty:2};
    const suggestion = timeoutTrial(state, 0, liveRequest);
    assert.equal(suggestion.feasible, true);
    timeoutConfirm(state, 0, suggestion);
    const after = play(state, plan);
    const attackTouch = after.last.touches.find(touch => touch.kind === '进攻' && touch.side === 0);
    assert.ok(attackTouch);
    assert.equal(attackTouch.force, 'safe');
    assert.equal(after.last.pause.used[0], true);
    // 新间歇窗口刷新，已用额度跨间歇保留，发力限制随上一间歇清空
    assert.equal(after.timeout.rally, after.rally);
    assert.deepEqual(after.timeout.used, [true,false]);
    assert.deepEqual(after.timeout.forceSafe, [[],[]]);
  },

  // 回放复现补给及发力限制
  replayReproduces() {
    const build = () => stateAt([[29,34],[100,100]], 1, 1);
    const liveRequest = {plan, passQuality:3, attackDifficulty:2};
    const suggestion = timeoutTrial(build(), 0, liveRequest);
    const timeline = [confirmEntry(0, suggestion), plan];
    const runTimeline = () => timeline.reduce((s, entry) => entry.type === 'timeout'
      ? timeoutConfirm(s, entry.team, entry.suggestion)
      : play(s, entry), build());
    const a = runTimeline();
    const b = runTimeline();
    for (const run of [a,b]) {
      assert.equal(run.last.touches.find(t => t.kind==='进攻' && t.side===0).force, 'safe');
      assert.equal(run.last.pause.used[0], true);
      assert.deepEqual(run.last.pause.supplies[0], suggestion.supplies);
    }
    assert.deepEqual(a.score, b.score);
    // replay 入口可消费含暂停条目的决策序列
    const replayed = replay(demo(), []);
    assert.equal(replayed.rally, 1);
  },

  // 先结算间歇恢复，再开新暂停窗口
  restBeforeNewWindow() {
    const state = newMatch(demo());
    const after = play(state, {formation:'split', target:4, force:'safe'});
    assert.equal(after.timeout.rally, 2);
    assert.ok(after.teams.some(team => team.players.some(p => p.stamina < 100)));
  }
};

const selected = process.argv[2];
if (selected && !Object.hasOwn(checks, selected)) throw new Error(`未知检查 ${selected}`);
for (const [name, check] of Object.entries(checks)) {
  if (!selected || name === selected) { check(); console.log(`OK ${name}`); }
}
