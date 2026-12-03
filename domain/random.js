export function roll(state, salt) {
  const seed = state.rules.seed ^ Math.imul(state.rally, 2654435761) ^ Math.imul(salt, 2246822519);
  return (Math.imul(seed ^ (seed >>> 16), 1597334677) >>> 0) / 4294967296;
}
