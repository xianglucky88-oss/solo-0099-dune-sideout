import {demo, sandDemo} from '../domain/demo.js';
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
export {demo, sandDemo};
export function run(document) {
  if (document?.input && Array.isArray(document.decisions)) {
    return {input:document.input, state:replay(document.input, document.decisions)};
  }
  return {input:document, state:newMatch(document)};
}
function touchText(state, touch) {
  const base=`${state.teams[touch.side].players[touch.player].name} ${touch.kind}${touch.zone===null?'':` ${zones[touch.zone]}`}(${touch.quality})`;
  return touch.cost===undefined ? base : `${base} 跑耗${touch.cost}${touch.route?` 踏痕${touch.route.join('→')}`:''}`;
}
export function mount({input, state}) {
  const sand = state.rules.mode === 'sand';
  const render = () => {
    paintCourt(byId('court'),state);
    byId('score').textContent = state.teams.map((team,index)=>`${team.name} ${state.score[index]}`).join(' 比 ');
    const provision = state.finished ? '比赛结束' : `第 ${state.rally} 球 · ${state.teams[state.server].name}发球 · ${wind(state)>0?'右风':'左风'}`;
    let sandLine='';
    if (sand) {
      const before=state.last?.sandBefore ?? state.openingSand;
      sandLine=` · 沙况 ${before.map(court=>`[${court.join(',')}]`).join(' ')}`+(state.rakeWindow?' · 换边后可耙沙一次':'');
    }
    byId('phase').textContent = provision+sandLine+' · '+state.teams.map(t=>t.players.map(p=>`${p.name} ${p.stamina}`).join(' / ')).join(' · ');
    const current=state.last?.plan ?? {formation:'split',target:1,force:'safe'};
    decisions(byId('decision'),(plan)=>{state=play(state,plan);render();},state.finished,current,sand);
    showTable(byId('log'),['球','比分','战术结算','触球路径'],[...state.log].reverse().map(row=>[
      row.index,
      row.score.join(' : '),
      row.reason+(row.endChanged?' / 换边':'')+(row.rake?` / 耙半场${row.rake.court}格${row.rake.cell}`:''),
      row.touches.map(touch=>touchText(state,touch)).join(' → ')
    ]));
    showDownloads(byId('downloads'),[{label:'下载比赛回放',file:()=>({mime:'application/json',name:sand?'sand-pit-match.json':'sand-match.json',bytes:JSON.stringify({input,decisions:state.log.map(row=>row.plan),records:state.log},null,2)})}]);
  };
  render();
}
