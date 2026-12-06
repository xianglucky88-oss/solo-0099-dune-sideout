import {demo} from '../domain/demo.js';
import {newMatch} from '../domain/initialize.js';
import {play} from '../domain/turn.js';
import {replay} from '../domain/replay.js';
import {zones} from '../domain/court.js';
import {wind} from '../domain/wind.js';
import {byId} from './document.js';
import {decisions} from './decisions.js';
import {paintCourt} from './court.js';
import {showTable} from './table.js';
import {showDownloads} from './actions.js';
import {timeoutPanel} from './timeout-panel.js';
export {demo};
export function run(document) {
  if (document?.input && Array.isArray(document.decisions)) {
    return {input:document.input, state:replay(document.input, document.decisions)};
  }
  return {input:document, state:newMatch(document)};
}
export function mount({input, state}) {
  const render = () => {
    paintCourt(byId('court'),state);
    byId('score').textContent = state.teams.map((team,index)=>`${team.name} ${state.score[index]}`).join(' 比 ');
    const provision = state.finished ? '比赛结束' : `第 ${state.rally} 球 · ${state.teams[state.server].name}发球 · ${wind(state)>0?'右风':'左风'}`;
    byId('phase').textContent = provision+' · '+state.teams.map(t=>t.players.map(p=>`${p.name} ${p.stamina}`).join(' / ')).join(' · ');
    const current=state.last?.plan ?? {formation:'split',target:1,force:'safe'};
    decisions(byId('decision'),(plan)=>{state=play(state,plan);render();},state.finished,current);
    if (state.timeout) {
      timeoutPanel(byId('timeout'),()=>state,render);
      byId('quota').textContent = state.timeout.used.map((used,index)=>`${state.teams[index].name}${used?'已用暂停':'暂停可用'}`).join(' · ');
    }
    showTable(byId('log'),['球','比分','战术结算','触球路径'],[...state.log].reverse().map(row=>[row.index,row.score.join(' : '),row.reason+(row.endChanged?' / 换边':''),row.touches.map(t=>`${state.teams[t.side].players[t.player].name} ${t.kind}${t.zone===null?'':` ${zones[t.zone]}`}(${t.quality})`).join(' → ')]));
    showDownloads(byId('downloads'),[{label:'下载比赛回放',file:()=>({mime:'application/json',name:'sand-match.json',bytes:JSON.stringify({input,decisions:state.log.map(row=>row.plan),records:state.log},null,2)})}]);
  };
  render();
}
