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
export function decisions(container, play, finished, current) {
  const [a,formation]=select('阵型',Object.entries(formationsLabel));
  const [b,target]=select('落点',zones.map((label,index)=>[index,label]));
  const [c,force]=select('击球',[['safe','稳球'],['power','强球']]);
  formation.value=current.formation; target.value=current.target; force.value=current.force;
  const button=node('button','打这一球'); button.disabled=finished;
  button.addEventListener('click',()=>play({formation:formation.value,target:Number(target.value),force:force.value}));
  container.replaceChildren(a,b,c,button);
}
