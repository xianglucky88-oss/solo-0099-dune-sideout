import {integer, requireValue} from '../../core/validation.js';

// 把 total 张连排签分给 k 套战术：每套可得 0 张，按战术顺序枚举全部分配。
export function enumerateAllocations(ourCount, total) {
  integer(ourCount, 1, 6, '本方战术套数');
  integer(total, 1, 16, '签数');
  const result = [];
  const current = [];
  const recurse = (remaining, index) => {
    if (index === ourCount - 1) {
      current.push(remaining);
      result.push([...current]);
      current.pop();
      return;
    }
    for (let count = 0; count <= remaining; count += 1) {
      current.push(count);
      recurse(remaining - count, index + 1);
      current.pop();
    }
  };
  recurse(total, 0);
  return result;
}

export function ticketRanges(allocation) {
  let nextTicket = 1;
  return allocation.map((count, tacticIndex) => {
    const from = nextTicket;
    const to = nextTicket + count - 1;
    nextTicket = to + 1;
    return {tacticIndex, count, from, to};
  });
}

export function tacticForTicket(ranges, ticketNo) {
  const range = ranges.find((item) => ticketNo >= item.from && ticketNo <= item.to);
  return range ? range.tacticIndex : null;
}

export function winningTicketCount(allocation, matrix, oppIndex) {
  return allocation.reduce((sum, count, ourIndex) => sum + (matrix[ourIndex]?.[oppIndex] ? count : 0), 0);
}

export function winningTickets(ranges, matrix, oppIndex) {
  const tickets = [];
  const groups = [];
  for (const range of ranges) {
    if (!matrix[range.tacticIndex]?.[oppIndex]) continue;
    const numbers = [];
    for (let ticketNo = range.from; ticketNo <= range.to; ticketNo += 1) {
      tickets.push(ticketNo);
      numbers.push(ticketNo);
    }
    if (numbers.length) groups.push({ourIndex:range.tacticIndex, ticketNos:numbers, count:numbers.length});
  }
  return {tickets, groups};
}

function lexicographicallyGreater(a, b) {
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return a[i] > b[i];
  }
  return false;
}

// 最大化“对方任择一套时本方赢签数”的下限；同分时按本方战术顺序优先多给靠前者
// （即分配向量字典序最大）。matrix[ourIndex][oppIndex] 为该对战术的真实试打胜负。
export function optimizeAllocation(ourCount, oppCount, total, matrix) {
  integer(oppCount, 1, 6, '对方战术套数');
  requireValue(Array.isArray(matrix) && matrix.length === ourCount, '胜负矩阵与本方战术套数不一致');
  requireValue(matrix.every((row) => Array.isArray(row) && row.length === oppCount), '胜负矩阵与对方战术套数不一致');
  const candidates = enumerateAllocations(ourCount, total);
  let allocation = candidates[0];
  let counts = Array.from({length:oppCount}, (_, oppIndex) => winningTicketCount(allocation, matrix, oppIndex));
  let floor = Math.min(...counts);
  for (const candidate of candidates.slice(1)) {
    const candidateCounts = Array.from({length:oppCount}, (_, oppIndex) => winningTicketCount(candidate, matrix, oppIndex));
    const candidateFloor = Math.min(...candidateCounts);
    if (candidateFloor > floor || (candidateFloor === floor && lexicographicallyGreater(candidate, allocation))) {
      allocation = candidate;
      counts = candidateCounts;
      floor = candidateFloor;
    }
  }
  return {allocation, counts, floor, ranges:ticketRanges(allocation)};
}
