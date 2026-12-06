import {demo, timedDemo} from '../domain/demo.js';
import {newMatch} from '../domain/initialize.js';
import {play} from '../domain/turn.js';
import {replay} from '../domain/replay.js';
import {newTimedMatch, playTimed, timedReplay} from '../domain/timed.js';
import {zones} from '../domain/court.js';
import {wind} from '../domain/wind.js';
import {byId} from './document.js';
import {decisions} from './decisions.js';
import {paintCourt} from './court.js';
import {showTable} from './table.js';
import {showDownloads} from './actions.js';
import {showPlanner} from './planner.js';
export {demo, timedDemo};
export function run(document) {
  if (document?.input && Array.isArray(document.decisions)) {
    if (document.input.clock) return {input:document.input, decisions:document.decisions, stop:document.stop, state:timedReplay(document.input, document.decisions, document.stop ?? Infinity), replayed:true};
    return {input:document.input, decisions:document.decisions, state:replay(document.input, document.decisions)};
  }
  if (document?.clock) return {input:document, decisions:[], state:newTimedMatch(document)};
  return {input:document, decisions:[], state:newMatch(document)};
}
const outcomeText = state => {
  if (!state.outcome) return '比赛结束';
  const winner = state.outcome.winner === null ? '平局' : `${state.teams[state.outcome.winner].name} 胜出`;
  return `比赛结束 · ${winner}（${state.outcome.reason}）`;
};
const describe = entry => [
  entry.reason ?? (entry.truncated ? `${entry.truncated}截断` : '进行中'),
  entry.interval ? `间歇+${entry.interval.recovered}` : '',
  entry.endChanged ? '换边' : ''
].filter(Boolean).join(' / ');
export function mount({input, decisions: given = [], state, stop, replayed = false}) {
  const timed = Boolean(state.timed);
  const render = () => {
    paintCourt(byId('court'),state);
    byId('score').textContent = state.teams.map((team,index)=>`${team.name} ${state.score[index]}`).join(' 比 ');
    let provision = state.finished ? '比赛结束' : `第 ${state.rally} 球 · ${state.teams[state.server].name}发球 · ${wind(state)>0?'右风':'左风'}`;
    if (timed) provision = `第 ${state.tick} / ${state.timed.total} 刻 · ` + (state.finished ? outcomeText(state) : provision);
    byId('phase').textContent = provision+' · '+state.teams.map(t=>t.players.map(p=>`${p.name} ${p.stamina}`).join(' / ')).join(' · ');
    const current=state.last?.plan ?? {formation:'split',target:1,force:'safe'};
    decisions(byId('decision'),(plan)=>{state=timed?playTimed(state,plan):play(state,plan);render();},state.finished,current);
    if (timed) {
      showTable(byId('log'),['球','刻','比分','战术结算','触球路径'],[...state.log].reverse().map(row=>[row.index,`${row.start}–${row.end}`,row.score?.join(' : '),describe(row),row.touches.map(t=>`${state.teams[t.side].players[t.player].name} ${t.kind}${t.zone===null?'':` ${zones[t.zone]}`}(${t.quality})`).join(' → ')]));
    } else {
      showTable(byId('log'),['球','比分','战术结算','触球路径'],[...state.log].reverse().map(row=>[row.index,row.score.join(' : '),row.reason+(row.endChanged?' / 换边':''),row.touches.map(t=>`${state.teams[t.side].players[t.player].name} ${t.kind}${t.zone===null?'':` ${zones[t.zone]}`}(${t.quality})`).join(' → ')]));
    }
    showDownloads(byId('downloads'),[{label:'下载比赛回放',file:()=>({mime:'application/json',name:'sand-match.json',bytes:JSON.stringify({input,decisions:state.log.map(row=>row.plan),records:state.log},null,2)})}]);
  };
  const stopControl = byId('stopcontrol');
  stopControl.hidden = !(timed && replayed);
  if (timed && replayed) {
    const field = byId('stopat');
    if (stop !== undefined) field.value = stop;
    byId('stopapply').onclick = () => {
      const tick = field.value === '' ? Infinity : Number(field.value);
      if (!(Number.isInteger(tick) && tick >= 0) && tick !== Infinity) { byId('status').textContent = '停刻须为非负整数'; return; }
      state = timedReplay(input, given, tick);
      render();
    };
  }
  const planner = byId('planner');
  planner.hidden = !timed;
  if (timed) showPlanner(input, () => replayed ? given : state.log.map(row => row.plan));
  render();
}
