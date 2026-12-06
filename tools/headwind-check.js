import assert from 'node:assert/strict';
import {
  solveLesson,
  evaluateAim,
  landingCell,
  windColumnShift,
  cellFromReceiverView,
  mapDirectionSequence,
  countCellChanges
} from '../domain/headwind-lesson.js';

const checks = {
  windComposition() {
    const frontOnly = windColumnShift({release: 1, front: -1, back: 1}, {back: false});
    assert.equal(frontOnly, 0);
    const backShot = windColumnShift({release: 1, front: -1, back: 1}, {back: true});
    assert.equal(backShot, 1);
    assert.equal(landingCell(4, 1), 5); // 中后 +1 列 -> 右后
    assert.equal(landingCell(2, 1), null); // 右前再向右越界
  },

  allCandidatesMustBeInBounds() {
    const round = {
      round: 1,
      target: 1,
      aims: [1, 0],
      winds: [{release: 0, front: 1, back: 0}, {release: 0, front: -1, back: 0}]
    };
    // 瞄中前 1：+1 到右前 2，-1 到左前 0，均界内。
    assert.equal(evaluateAim(round, 1).feasible, true);
    // 瞄左前 0：+1 到中前，-1 列 -1 越界。
    assert.equal(evaluateAim(round, 0).feasible, false);
  },

  lexicographicObjective() {
    const lesson = {
      maxChanges: 2,
      rounds: [
        {
          target: 1,
          aims: [0, 1, 2],
          winds: [{release: 0, front: 0, back: 0}]
        },
        {
          target: 4,
          aims: [3, 4, 5],
          winds: [{release: 0, front: 0, back: 0}]
        }
      ]
    };
    const result = solveLesson(lesson);
    assert.equal(result.status, 'signed');
    assert.deepEqual(result.plan, [1, 4]);
    assert.equal(result.worst, 0);
    assert.equal(result.sum, 0);
    assert.equal(result.changes, 1); // 第二轮相对第一轮改了一次瞄点
  },

  budgetAndEarliestRound() {
    const forced = {
      maxChanges: 1,
      rounds: [
        {round: 1, target: 0, aims: [0], winds: [{release: 0, front: 0}]},
        {round: 2, target: 2, aims: [2], winds: [{release: 0, front: 0}]},
        {round: 3, target: 0, aims: [0], winds: [{release: 0, front: 0}]}
      ]
    };
    const result = solveLesson(forced);
    assert.equal(result.status, 'unsignable');
    assert.equal(result.earliestRound, 3);
  },

  windFeasibilityReportsFirstBlockedRound() {
    const lesson = {
      maxChanges: 5,
      rounds: [
        {round: 1, target: 1, aims: [1], winds: [{release: 0, front: 0}]},
        {round: 2, target: 1, aims: [1], winds: [{release: 2, front: 0}]},
        {round: 3, target: 1, aims: [1], winds: [{release: 0, front: 0}]}
      ]
    };
    const result = solveLesson(lesson);
    assert.equal(result.status, 'unsignable');
    assert.equal(result.earliestRound, 2);
  },

  receiverViewMirrorAndMidCourseChange() {
    // 三轮在第二轮后换边：前两轮接球队员朝向与原格编号一致，第三轮镜像。
    const orientations = [1, 1, -1];
    const rigidReceiverDirections = ['L', 'R', 'L'];
    const canonical = mapDirectionSequence(rigidReceiverDirections, orientations);
    assert.deepEqual(canonical, [0, 2, 2]); // 第三轮接球队员的左 = 原格右列
    assert.equal(countCellChanges(canonical), 1);

    const flexibleConstantLeft = mapDirectionSequence(['L', 'L', 'L'], orientations);
    assert.deepEqual(flexibleConstantLeft, [0, 0, 2]);
    assert.equal(countCellChanges(flexibleConstantLeft), 1);

    // 若改瞄次数按接球队员视角的方向标签计，则 L-R-L 为两次。
    assert.equal(countCellChanges(['L', 'R', 'L'].map(side => cellFromReceiverView({side}, 1))), 2);
  },

  tieBreakUsesOriginalCellIds() {
    const lesson = {
      maxChanges: 0,
      rounds: [
        {
          target: 1,
          aims: [1, 0],
          winds: [{release: 0, front: 0, back: 0}]
        }
      ]
    };
    // 两个瞄点的最坏/总偏差不同，先按偏差选 1；构造同分时验证编号字典序。
    const tied = {
      maxChanges: 0,
      rounds: [
        {target: 1, aims: [0, 2], winds: [{release: 0, front: 0, back: 0}]}
      ]
    };
    const result = solveLesson(tied);
    assert.deepEqual(result.plan, [0]); // 到目标 1 的距离均为 1，较小原格编号 0 胜出
    assert.equal(solveLesson(lesson).plan[0], 1);
  }
};

const selected = process.argv[2];
if (selected && !Object.hasOwn(checks, selected)) throw new Error(`未知检查 ${selected}`);
for (const [name, check] of Object.entries(checks)) {
  if (!selected || name === selected) {
    check();
    console.log(`OK ${name}`);
  }
}
