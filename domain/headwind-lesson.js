import {distance} from './court.js';

/**
 * 逆风课签发求解器。
 *
 * 网格沿用 domain/court.js 的项目原格编号：
 *   0 左前 1 中前 2 右前
 *   3 左后 4 中后 5 右后
 * 横纵格距即 court.js 的 Manhattan distance。
 *
 * 一轮课的数据形态：
 * {
 *   round: 1,
 *   target: 4,                         // 目标格（项目原格编号）
 *   aims: [3, 4, 5],                   // 本轮允许签的强发瞄点（项目原格编号）
 *   winds: [                           // 候选风况；每个分量均为 -1/0/1
 *     {release: 1, front: -1, back: 0}
 *   ],
 *   back: true                         // 可选；缺省时按瞄点是否在后排判断
 * }
 *
 * 风的横向位移按题意叠加：出手带 + 对侧前区；打后排再 + 对侧后区。
 * 位移只改变列，不改变行。落点列越界时该候选风况不可签发。
 *
 * 优化顺序严格为：整课最坏偏差 -> 各轮各风况偏差之和 -> 改瞄次数 ->
 * 项目原格编号序列字典序。
 */

const DIRECTION_COLUMN = {L: 0, C: 1, R: 2, left: 0, center: 1, right: 2};
const ROW_INDEX = {front: 0, back: 1};

export function cellFromReceiverView({side, row = 'front'}, orientation = 1) {
  const localColumn = DIRECTION_COLUMN[side];
  if (localColumn === undefined) throw new Error(`未知瞄点方向：${side}`);
  const rowIndex = ROW_INDEX[row] ?? (Number.isInteger(row) && row >= 0 && row <= 1 ? row : undefined);
  if (rowIndex === undefined) throw new Error(`未知场区排：${row}`);
  const projectColumn = orientation === -1 ? 2 - localColumn : localColumn;
  return rowIndex * 3 + projectColumn;
}

function windComponents(wind) {
  if (Array.isArray(wind)) {
    return {release: Number(wind[0] ?? 0), front: Number(wind[1] ?? 0), back: Number(wind[2] ?? 0)};
  }
  return {
    release: Number(wind?.release ?? wind?.hand ?? 0),
    front: Number(wind?.front ?? wind?.oppositeFront ?? 0),
    back: Number(wind?.back ?? wind?.oppositeBack ?? 0)
  };
}

function isBackRow(cell) {
  return Math.floor(cell / 3) === 1;
}

export function windColumnShift(wind, {back = false} = {}) {
  const w = windComponents(wind);
  let shift = w.release + w.front;
  if (back) shift += w.back;
  return shift;
}

export function landingCell(aim, shift) {
  const column = aim % 3 + shift;
  if (column < 0 || column > 2) return null;
  return Math.floor(aim / 3) * 3 + column;
}

export function evaluateAim(round, aim) {
  if (!Number.isInteger(aim) || aim < 0 || aim > 5) {
    throw new Error(`第 ${round.round ?? '?'} 轮瞄点须是 0 至 5 的原格编号`);
  }
  if (!Number.isInteger(round.target) || round.target < 0 || round.target > 5) {
    throw new Error(`第 ${round.round ?? '?'} 轮目标格须是 0 至 5 的原格编号`);
  }
  const winds = round.winds ?? [];
  if (winds.length === 0) throw new Error(`第 ${round.round ?? '?'} 轮缺少候选风况`);

  const back = round.back ?? isBackRow(aim);
  // axisSign=-1 表示该轮实体半场的物理风轴相对项目原格列方向镜像；
  // 若课表中的风分量已经按原格坐标带符号，则省略此项即可。
  const axisSign = round.axisSign === -1 ? -1 : 1;
  const outcomes = winds.map((wind, windIndex) => {
    const shift = axisSign * windColumnShift(wind, {back});
    const landing = landingCell(aim, shift);
    if (landing === null) {
      return {windIndex, wind, shift, landing: null, deviation: null, inBounds: false};
    }
    return {
      windIndex,
      wind,
      shift,
      landing,
      deviation: distance(landing, round.target),
      inBounds: true
    };
  });

  if (outcomes.some(item => !item.inBounds)) {
    return {feasible: false, back, outcomes, worst: null, sum: null};
  }

  const deviations = outcomes.map(item => item.deviation);
  return {
    feasible: true,
    back,
    outcomes,
    worst: Math.max(...deviations),
    sum: deviations.reduce((total, value) => total + value, 0)
  };
}

export function compareCellPlans(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
    const x = a[i] ?? -1;
    const y = b[i] ?? -1;
    if (x !== y) return x - y;
  }
  return 0;
}

function validateLesson(lesson) {
  if (!lesson || !Array.isArray(lesson.rounds) || lesson.rounds.length === 0) {
    throw new Error('逆风课须包含非空 rounds 数组');
  }
  if (!Number.isInteger(lesson.maxChanges) || lesson.maxChanges < 0) {
    throw new Error('maxChanges 须是非负整数');
  }
  lesson.rounds.forEach((round, index) => {
    if (!Array.isArray(round.aims) || round.aims.length === 0) {
      throw new Error(`第 ${index + 1} 轮缺少可选瞄点`);
    }
    if (new Set(round.aims).size !== round.aims.length) {
      throw new Error(`第 ${index + 1} 轮可选瞄点重复`);
    }
  });
}

function parseStateKey(key) {
  const [aimText, changesText] = key.split(':');
  return {lastAim: aimText === 'start' ? null : Number(aimText), changes: Number(changesText)};
}

function nextChangeCount(state, aim) {
  return state.changes + (state.lastAim === null ? 0 : Number(aim !== state.lastAim));
}

// 存在性 DP：threshold 非空时，每轮每个瞄点的单轮最坏偏差还须不超过 threshold。
function findReachableRound(rounds, maxChanges, threshold = null) {
  let states = new Set(['start:0']);

  for (let r = 0; r < rounds.length; r += 1) {
    const round = rounds[r];
    const next = new Set();

    for (const key of states) {
      const state = parseStateKey(key);
      for (const aim of round.aims) {
        const evaluation = evaluateAim(round, aim);
        if (!evaluation.feasible) continue;
        if (threshold !== null && evaluation.worst > threshold) continue;
        const changes = nextChangeCount(state, aim);
        if (changes > maxChanges) continue;
        next.add(`${aim}:${changes}`);
      }
    }

    if (next.size === 0) {
      return {ok: false, earliestRound: round.round ?? r + 1};
    }
    states = next;
  }

  return {ok: true};
}

/**
 * 求整课最优签发。
 * 返回 status=signed 时包含 plan、指标和逐轮明细；
 * 返回 status=unsignable 时 earliestRound 是第一个无法延续前缀的轮次。
 */
export function solveLesson(lesson) {
  validateLesson(lesson);
  const {rounds, maxChanges} = lesson;

  const unrestricted = findReachableRound(rounds, maxChanges);
  if (!unrestricted.ok) {
    return {
      status: 'unsignable',
      earliestRound: unrestricted.earliestRound,
      reason: `第 ${unrestricted.earliestRound} 轮不存在同时满足候选风界内与改瞄预算的延续前缀，整课不签`
    };
  }

  // 第一目标：最小化整课最坏偏差。候选阈值必为某个可行瞄点的单轮最坏值。
  const thresholds = new Set([0]);
  for (const round of rounds) {
    for (const aim of round.aims) {
      const evaluation = evaluateAim(round, aim);
      if (evaluation.feasible) thresholds.add(evaluation.worst);
    }
  }
  const sortedThresholds = [...thresholds].sort((a, b) => a - b);
  const worst = sortedThresholds.find(threshold => findReachableRound(rounds, maxChanges, threshold).ok);
  if (worst === undefined) {
    // 理论上不会发生：无阈值的存在性检查已经通过。
    return {status: 'unsignable', earliestRound: rounds.length, reason: '优化过程中未找到可行最坏偏差阈值'};
  }

  // 第二、三目标固定后，用加性 DP 最小化偏差和；状态保留精确改瞄次数。
  let dp = new Map([['start:0', {sum: 0, changes: 0, plan: []}]]);
  for (let r = 0; r < rounds.length; r += 1) {
    const round = rounds[r];
    const next = new Map();

    for (const [key, state] of dp) {
      const parsed = parseStateKey(key);
      for (const aim of round.aims) {
        const evaluation = evaluateAim(round, aim);
        if (!evaluation.feasible || evaluation.worst > worst) continue;

        const changes = nextChangeCount(parsed, aim);
        if (changes > maxChanges) continue;
        const plan = [...state.plan, aim];
        const candidate = {sum: state.sum + evaluation.sum, changes, plan};
        const nextKey = `${aim}:${changes}`;
        const current = next.get(nextKey);

        if (!current ||
          candidate.sum < current.sum ||
          (candidate.sum === current.sum && compareCellPlans(candidate.plan, current.plan) < 0)) {
          next.set(nextKey, candidate);
        }
      }
    }
    dp = next;
  }

  const minimumSum = Math.min(...[...dp.values()].map(state => state.sum));
  const finalists = [...dp.values()].filter(state => state.sum === minimumSum);
  const minimumChanges = Math.min(...finalists.map(state => state.changes));
  const best = finalists
    .filter(state => state.changes === minimumChanges)
    .sort((a, b) => compareCellPlans(a.plan, b.plan))[0];

  const roundMetrics = rounds.map((round, index) => ({
    round: round.round ?? index + 1,
    aim: best.plan[index],
    ...evaluateAim(round, best.plan[index])
  }));

  return {
    status: 'signed',
    plan: best.plan,
    worst,
    sum: best.sum,
    changes: best.changes,
    rounds: roundMetrics
  };
}

/**
 * 计算一组接球队员视角方向序列映射到项目原格编号后的编号序列。
 * orientations 可为每轮一个 +1/-1；-1 表示该轮接球队员左右相对原格编号镜像。
 */
export function mapDirectionSequence(directions, orientations) {
  return directions.map((choice, index) => {
    const orientation = Array.isArray(orientations) ? orientations[index] : orientations ?? 1;
    const side = typeof choice === 'string' ? choice : choice.side;
    const row = typeof choice === 'string' ? 'front' : (choice.row ?? 'front');
    return cellFromReceiverView({side, row}, orientation);
  });
}

export function countCellChanges(plan) {
  return plan.slice(1).reduce((count, cell, index) => count + Number(cell !== plan[index]), 0);
}
