import {demo} from '../domain/demo.js';
import {newMatch} from '../domain/initialize.js';
import {play} from '../domain/turn.js';
import {replay, decisionFromRecord} from '../domain/replay.js';
import {zones} from '../domain/court.js';
import {wind} from '../domain/wind.js';
import {byId} from './document.js';
import {decisions} from './decisions.js';
import {paintCourt} from './court.js';
import {showTable} from './table.js';
import {showDownloads} from './actions.js';
import {mountPractice} from './practice.js';
export {demo};
export function run(document) {
  if (document?.input && Array.isArray(document.decisions)) {
    return {input:document.input, state:replay(document.input, document.decisions), document};
  }
  return {input:document, state:newMatch(document), document};
}

function touchShort(touch) {
  if (!touch) return '—';
  const zone = touch.zone === null || touch.zone === undefined ? '' : ` ${zones[touch.zone] ?? touch.zone}`;
  return `${touch.kind}${zone}`;
}

export function mount({input, state, document}) {
  const drillRoot = byId('drill');
  let current = state;
  let drillApi = null;
  const bridge = {
    getInput:() => input,
    getState:() => current,
    getDocument:() => document ?? null,
    commit(next) {
      current = next;
      render();
    },
    applyDocument(doc) {
      const editor = byId('source');
      editor.value = JSON.stringify(doc, null, 2);
      byId('apply').click();
    },
  };

  const render = () => {
    paintCourt(byId('court'), current);
    byId('score').textContent = current.teams.map((team,index)=>`${team.name} ${current.score[index]}`).join(' 比 ');
    const provision = current.finished ? '比赛结束' : `第 ${current.rally} 球 · ${current.teams[current.server].name}发球 · ${wind(current)>0?'右风':'左风'}`;
    byId('phase').textContent = provision+' · '+current.teams.map(t=>t.players.map(p=>`${p.name} ${p.stamina}`).join(' / ')).join(' · ');
    const currentPlan=current.last?.plan ?? {formation:'split',target:1,force:'safe'};
    decisions(byId('decision'),(plan)=>{
      current=play(current,plan);
      render();
      drillApi?.afterNormalBall?.(current);
    },current.finished,currentPlan);
    showTable(byId('log'),['球','类型','比分','结算与核对','触球路径'],[...current.log].reverse().map(row=>{
      const isPractice=row.kind==='practice';
      let settlement=row.reason+(row.endChanged?' / 换边':'');
      if(isPractice){
        const practice=row.practice;
        settlement+=`｜陪练票#${practice.ticketNo} 锁「${practice.oppLabel}」→ ${practice.ourLabel||'本方战术'}`;
        settlement+=`｜决定触球 ${touchShort(practice.decisive)}`;
        settlement+=`｜体力 我[${practice.staminaAfter[0].join(',')}] 敌[${practice.staminaAfter[1].join(',')}]`;
      }
      const path=row.touches.map(t=>`${current.teams[t.side].players[t.player].name} ${t.kind}${t.zone===null?'':` ${zones[t.zone]}`}(${t.quality})`).join(' → ');
      return [row.index, isPractice?`陪练 #${row.practice.ticketNo}`:'普通', row.score.join(' : '), settlement, path];
    }));
    const hasPractice=current.log.some(row=>row.kind==='practice');
    const payload={input, decisions:current.log.map(decisionFromRecord), records:current.log};
    const drillBlock=drillApi?.snapshot?.() ?? document?.drill ?? document?.input?.drill ?? null;
    if(drillBlock) payload.drill=drillBlock;
    showDownloads(byId('downloads'),[{label:'下载比赛回放',file:()=>({mime:'application/json',name:hasPractice?'sand-mixed-replay.json':'sand-match.json',bytes:JSON.stringify(payload,null,2)})}]);
  };

  drillApi=mountPractice(drillRoot,bridge);
  render();
}
