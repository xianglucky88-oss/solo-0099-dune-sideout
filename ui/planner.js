import {byId} from './document.js';
import {schedule} from '../domain/schedule.js';
import {timedReplay} from '../domain/timed.js';
const TEMPLATE = {shortenable:[1], candidates:[2], cap:1, require:{points:1, serveBall:2, margin:-1, stamina:{ball:2, side:0, player:0, min:95}}};
export function showPlanner(input, getPlans) {
  const request = byId('planreq'), output = byId('planout');
  if (!request.value) request.value = JSON.stringify(TEMPLATE, null, 2);
  let trial = null;
  byId('planrun').onclick = () => {
    try {
      trial = schedule(input, getPlans(), JSON.parse(request.value));
      output.textContent = trial.ok
        ? `可采用：缩短表 ${JSON.stringify(trial.shorten)} · 终场本方较低体力 ${trial.lowStamina}`
        : `无解：${trial.reason}（${trial.unmet.join('、')}）`;
    } catch (error) {
      trial = null;
      output.textContent = error.message;
    }
  };
  byId('planaccept').onclick = () => {
    if (!trial?.ok) { output.textContent = '请先试排并得到可用缩短表'; return; }
    try {
      const accepted = timedReplay({...input, clock:{...input.clock, shorten:trial.shorten}}, getPlans());
      const stamina = accepted.teams[0].players.map(p => `${p.name} ${p.stamina}`).join(' / ');
      output.textContent = `验收：比分 ${accepted.score.join(' : ')} · 第 ${accepted.tick} 刻终场 · 本方体力 ${stamina}`;
    } catch (error) {
      output.textContent = error.message;
    }
  };
}
