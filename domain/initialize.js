import {version} from '../core/validation.js';
import {teams} from './teams.js';
import {rules} from './rules.js';
import {emptySand, initialSand} from './sandbox.js';
export function newMatch(input) {
  version(input);
  const matchRules = rules(input);
  return {
    teams: teams(input.teams),
    rules: matchRules,
    score: [0, 0],
    server: 0,
    nextServer: [0, 0],
    end: 0,
    rally: 1,
    log: [],
    finished: false,
    last: null,
    sand: matchRules.mode === 'sand' ? initialSand(matchRules.seed) : emptySand(),
    openingSand: matchRules.mode === 'sand' ? initialSand(matchRules.seed) : emptySand(),
    rakeWindow: false
  };
}
