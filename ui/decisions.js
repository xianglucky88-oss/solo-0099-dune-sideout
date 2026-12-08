import {node} from './document.js';
import {zones} from '../domain/court.js';
import {formationsLabel} from '../domain/formation.js';
function select(title, options) {
  const label=node('label', title+' '), element=node('select');
  for (const [value, caption] of options) {
    const option=node('option',caption); option.value=value; element.append(option);
  }
  label.append(element);
  return [label,element];
}
export function decisions(container, play, finished, current, sand) {
  const [a,formation]=select('阵型',Object.entries(formationsLabel));
  const [b,target]=select('落点',zones.map((label,index)=>[index,label]));
  const [c,force]=select('击球',[['safe','稳球'],['power','强球']]);
  formation.value=current.formation; target.value=current.target; force.value=current.force;
  const children=[a,b,c];
  let rakeCourt=null; let rakeCell=null; let rakeEnabled=null;
  if (sand) {
    const [courtLabel,court]=select('耙沙实体半场',[['0','0 号半场'],['1','1 号半场']]);
    const [cellLabel,cell]=select('耙沙格',zones.map((label,index)=>[index,label]));
    rakeEnabled=node('label',' 本场耙沙 ');
    const checkbox=node('input'); checkbox.type='checkbox';
    rakeEnabled.append(checkbox);
    rakeCourt=court; rakeCell=cell;
    children.push(rakeEnabled,courtLabel,cellLabel);
  }
  const button=node('button','打这一球'); button.disabled=finished;
  button.addEventListener('click',()=>{
    const plan={formation:formation.value,target:Number(target.value),force:force.value};
    if (sand && rakeEnabled.firstChild.checked) plan.rake={court:Number(rakeCourt.value),cell:Number(rakeCell.value)};
    play(plan);
  });
  children.push(button);
  container.replaceChildren(...children);
}
