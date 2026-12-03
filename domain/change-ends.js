export function changeEnds(state, total) {
  const change = !state.finished && total % 5 === 0;
  if (change) state.end = 1 - state.end;
  return change;
}
