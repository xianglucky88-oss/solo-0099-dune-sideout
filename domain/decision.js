import {oneOf} from '../core/validation.js';
import {zone} from './court.js';
import {formations} from './formation.js';
export function decision(input) {
  const plan = {
    formation: oneOf(input.formation, Object.keys(formations), '阵型'),
    target: zone(input.target),
    force: oneOf(input.force, ['safe','power'], '击球方式')
  };
  if (input.rake !== undefined) plan.rake = input.rake;
  return plan;
}
