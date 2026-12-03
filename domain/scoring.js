export function scorePoint(state, winner) {
  state.score[winner] += 1;
  const loser = 1 - winner;
  const {target, cap} = state.rules;
  state.finished = state.score[winner] >= cap || (state.score[winner] >= target && state.score[winner] - state.score[loser] >= 2);
  if (state.server !== winner) state.nextServer[state.server] = 1 - state.nextServer[state.server];
  state.server = winner;
  return state.score[0] + state.score[1];
}
