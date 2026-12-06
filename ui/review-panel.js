import {node} from './document.js';
import {zones} from '../domain/court.js';

// 裁判复核面板：仅在上一球存在、且尚未复核、且下一球未开打时可用。
// 终局后仍可复核最后一球。
export function reviewPanel(container, state, onReview) {
  const record = state.last;
  const disabled = !record || record.review !== null;
  const box = node('div');
  box.className = 'review';

  const title = node('h3', '裁判复核');
  box.append(title);

  const zoneSelect = node('select');
  for (let i = 0; i < zones.length; i += 1) {
    const option = node('option', zones[i]);
    option.value = String(i);
    zoneSelect.append(option);
  }
  const inButton = node('button', '改判界内到所选边格');
  inButton.disabled = disabled;
  inButton.addEventListener('click', () => onReview({verdict: 'in', zone: Number(zoneSelect.value)}));

  const outButton = node('button', '改判出界');
  outButton.disabled = disabled;
  outButton.addEventListener('click', () => onReview({verdict: 'out'}));

  const keepButton = node('button', '维持原判');
  keepButton.disabled = disabled;
  keepButton.addEventListener('click', () => onReview({verdict: 'keep'}));

  const hint = node('p');
  hint.className = 'hint';
  hint.textContent = disabled
    ? (record ? '本球已完成复核，可在赛表查看两条球路' : '还没有可复核的球')
    : `可对第 ${record.index} 球最后一次发球或进攻作一次裁定`;

  box.append(zoneSelect, inButton, outButton, keepButton, hint);
  container.replaceChildren(box);
}
