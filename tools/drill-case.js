import assert from 'node:assert/strict';

import {drillPreset, drillMatchDocument} from '../domain/practice/preset.js';
import {prepareDrill} from '../domain/practice/prepare.js';
import {createDrillSession} from '../domain/practice/session.js';
import {optimizeAllocation} from '../domain/practice/tickets.js';
import {settlePractice} from '../domain/practice/settle.js';
import {play} from '../domain/turn.js';
import {newMatch} from '../domain/initialize.js';
import {decisionFromRecord, verifyReplay} from '../domain/replay.js';

const staminaOf = (state) => state.teams.map((team) => team.players.map((player) => player.stamina));
const planText = (plan) => `${{split:'两翼', front:'网前', deep:'后排'}[plan.formation]}瞄${plan.target}${plan.force === 'power' ? '强打' : '稳打'}`;

// 运行题目给定的完整陪练脚本；任何数字不符都会抛断言。返回供 CLI 打印的笔录。
export function runDrillCase() {
  const preset = drillPreset();
  const report = prepareDrill(preset);

  assert.equal(report.wind, -1, '场号 3644458021 首球应为左风');
  assert.equal(report.opening.server, 0, '本方应先发');
  assert.deepEqual(staminaOf(report.opening), [[29, 29], [100, 100]], '开局体力应为 29/29 与 100/100');

  const trial = (i, j) => report.trials[i * report.config.oppTactics.length + j];
  // 第一套（瞄1）只赢后排（对方选项 1）；第二套（瞄5）只赢网前（对方选项 0）。
  assert.equal(trial(0, 0).winner, 1, '第一套对网前应输');
  assert.equal(trial(0, 1).winner, 0, '第一套对后排应赢');
  assert.equal(trial(0, 1).reason, '拦网得分');
  assert.equal(trial(0, 1).decisive.kind, '拦网');
  assert.equal(trial(0, 1).decisive.side, 0);
  assert.equal(trial(0, 1).decisive.player, 1);
  assert.equal(trial(1, 0).winner, 0, '第二套对网前应赢');
  assert.equal(trial(1, 0).reason, '拦网得分');
  assert.equal(trial(1, 1).winner, 1, '第二套对后排应输');
  assert.equal(trial(1, 1).reason, '一传落地');

  // 三签分 2、1 张，下限一张；同分字典序优先靠前者。
  assert.deepEqual(report.allocation, [2, 1]);
  assert.equal(report.floor, 1);
  assert.deepEqual(report.ranges, [
    {tacticIndex:0, count:2, from:1, to:2},
    {tacticIndex:1, count:1, from:3, to:3},
  ]);
  assert.deepEqual(report.opponents[0].tickets, [3], '锁网前时赢签只有三号');
  assert.equal(report.opponents[0].count, 1);
  assert.deepEqual(report.opponents[1].tickets, [1, 2], '锁后排时赢签为一、二号');
  assert.equal(report.opponents[1].count, 2);

  // 一张签时最优下限为零，同分仍优先给第一套。
  const one = optimizeAllocation(2, 2, 1, report.matrix);
  assert.deepEqual(one.allocation, [1, 0]);
  assert.equal(one.floor, 0);

  // 分支 A：锁后排，先报四号（越界），保留锁定且不改比分体力；再报二号。
  const sessionA = createDrillSession(report);
  assert.equal(sessionA.reportTicket(2).ok, false, '未锁定不得结算');
  sessionA.lockOpponent(1);
  assert.equal(sessionA.lock.oppIndex, 1);
  const frozenBefore = structuredClone(sessionA.state);
  const reject4 = sessionA.reportTicket(4);
  assert.equal(reject4.ok, false);
  assert.equal(reject4.code, 'out-of-range');
  assert.deepEqual(sessionA.state, frozenBefore, '越界重交不得改变比赛状态');
  assert.equal(sessionA.lock.oppIndex, 1, '越界后锁定必须保留');
  assert.equal(sessionA.slip.status, 'open');

  const settle2 = sessionA.reportTicket(2);
  assert.equal(settle2.ok, true);
  const row2 = settle2.record;
  assert.equal(row2.kind, 'practice');
  assert.equal(row2.practice.ticketNo, 2);
  assert.equal(row2.practice.ourIndex, 0);
  assert.equal(row2.practice.oppIndex, 1);
  assert.equal(row2.reason, '拦网得分', '二号签对应第一套，锁后排应本方拦得分');
  assert.deepEqual(row2.score, [1, 0]);
  assert.equal(sessionA.state.server, 0, '本方得分后继续发球');
  assert.deepEqual(staminaOf(sessionA.state), [[25, 28], [100, 92]], '二号结算体力不符');
  assert.equal(row2.practice.decisive.kind, '拦网');
  assert.equal(row2.practice.decisive.player, 1);
  assert.deepEqual(row2.practice.staminaAfter, [[25, 28], [100, 92]]);
  assert.equal(sessionA.reportTicket(2).code, 'settled', '已结算单据不得再次结算');

  // 分支 B：另开同局（同一冻结开球态），锁后排报三号 → 第二套对后排，对方得分并发球。
  const sessionB = createDrillSession(report);
  sessionB.lockOpponent(1);
  const settle3 = sessionB.reportTicket(3);
  assert.equal(settle3.ok, true);
  const row3 = settle3.record;
  assert.equal(row3.reason, '一传落地', '三号签对应第二套，对后排应失利');
  assert.equal(row3.practice.ticketNo, 3);
  assert.equal(row3.practice.ourIndex, 1);
  assert.equal(row3.practice.oppIndex, 1);
  assert.deepEqual(row3.score, [0, 1]);
  assert.equal(sessionB.state.server, 1, '对方得分后应由对方发球');
  assert.deepEqual(staminaOf(sessionB.state), [[15, 33], [100, 88]], '三号结算体力不符');
  assert.deepEqual(row3.practice.staminaAfter, [[15, 33], [100, 88]]);
  assert.equal(row3.practice.decisive.kind, '一传');
  assert.equal(row3.practice.decisive.quality, 0);

  // 普通开球使待结算单据失效。
  const sessionC = createDrillSession(report);
  sessionC.lockOpponent(1);
  const normalPlan = {formation:'split', target:1, force:'safe'};
  const afterNormal = play(sessionC.state, normalPlan);
  sessionC.adoptState(afterNormal);
  assert.equal(sessionC.slip.status, 'void');
  assert.equal(sessionC.reportTicket(2).code, 'void');
  assert.equal(sessionC.state.log.at(-1).kind, undefined, '普通球记录不带陪练标记');

  // 各分支续打普通球，生成混播回放并核对。
  const continuePlans = [
    {formation:'split', target:3, force:'safe'},
    {formation:'front', target:2, force:'power'},
  ];
  let stateA = sessionA.state;
  for (const plan of continuePlans) stateA = play(stateA, plan);
  const docA = {input:preset.input, decisions:stateA.log.map(decisionFromRecord), records:stateA.log, drill:undefined};
  const verifyA = verifyReplay(docA);
  assert.equal(verifyA.ok, true, `分支A混播回放核对失败：${JSON.stringify(verifyA.mismatches)}`);
  assert.equal(verifyA.ballCount, 3);
  assert.equal(verifyA.practiceCount, 1);

  let stateB = sessionB.state;
  for (const plan of continuePlans) stateB = play(stateB, plan);
  const docB = {input:preset.input, decisions:stateB.log.map(decisionFromRecord), records:stateB.log};
  const verifyB = verifyReplay(docB);
  assert.equal(verifyB.ok, true, `分支B混播回放核对失败：${JSON.stringify(verifyB.mismatches)}`);
  assert.equal(verifyB.ballCount, 3);

  // 同一局内先陪练、再普通、再陪练的混播序列也可重建核对。
  let mixed = newMatch(preset.input);
  mixed = settlePractice(mixed, {ticketNo:2, ourIndex:0, oppIndex:1, ourLabel:report.config.ourTactics[0].name, oppLabel:report.config.oppTactics[1].name, our:report.config.ourTactics[0], opp:report.config.oppTactics[1]});
  mixed = play(mixed, {formation:'deep', target:4, force:'safe'});
  mixed = settlePractice(mixed, {ticketNo:3, ourIndex:1, oppIndex:0, ourLabel:report.config.ourTactics[1].name, oppLabel:report.config.oppTactics[0].name, our:report.config.ourTactics[1], opp:report.config.oppTactics[0]});
  const docMixed = {input:preset.input, decisions:mixed.log.map(decisionFromRecord), records:mixed.log};
  const verifyMixed = verifyReplay(docMixed);
  assert.equal(verifyMixed.ok, true, `混合回放核对失败：${JSON.stringify(verifyMixed.mismatches)}`);
  assert.equal(verifyMixed.practiceCount, 2);

  // 题设素材文档可作为 JSON 素材导入（含 drill 回填块）且不影响旧引擎。
  const matchDoc = drillMatchDocument();
  const imported = newMatch(matchDoc);
  assert.equal(imported.rules.seed, 3644458021);
  assert.deepEqual(staminaOf(imported), [[29, 29], [100, 100]]);

  return {
    preset,
    report,
    reject4,
    row2,
    row3,
    branchAState:sessionA.state,
    branchBState:sessionB.state,
    verifyA,
    verifyB,
    verifyMixed,
    planText,
  };
}
