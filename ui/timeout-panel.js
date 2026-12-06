import {node} from './document.js';
import {timeoutTrial, timeoutConfirm} from '../domain/timeout.js';

function field(label, element) {
  const wrap = node('label', label + ' ');
  wrap.append(element);
  return wrap;
}

function numberInput(value) {
  const input = node('input');
  input.type = 'number';
  input.value = String(value);
  input.min = '0';
  return input;
}

// 战术暂停试算面板：选择本队与目标，给出最小补给建议，并可在同一间歇确认
export function timeoutPanel(container, getState, onChange) {
  const state = getState();
  container.replaceChildren();
  const title = node('h3', '战术暂停试算');
  container.append(title);

  if (state.finished) {
    container.append(node('p', '比赛已结束。'));
    return;
  }

  const receiver = 1 - state.server;
  const teamSelect = node('select');
  for (const [index, team] of state.teams.entries()) {
    const option = node('option', `${team.name}${index === receiver ? '（接发方）' : '（发球方）'}`);
    option.value = String(index);
    teamSelect.append(option);
  }
  teamSelect.value = String(receiver);

  const passInput = numberInput(3);
  const attackInput = numberInput(2);
  const result = node('div');

  const runTrial = () => {
    result.replaceChildren();
    const teamIndex = Number(teamSelect.value);
    try {
      const current = getState();
      const plan = current.last?.plan ?? {formation:'split', target:4, force:'safe'};
      const suggestion = timeoutTrial(current, teamIndex, {
        plan,
        passQuality: Number(passInput.value),
        attackDifficulty: Number(attackInput.value)
      });
      const line = node('p');
      if (!suggestion.feasible) {
        line.textContent = '无解：' + suggestion.reason;
        result.append(line);
        return;
      }
      const team = current.teams[teamIndex];
      line.textContent = `建议补给 ${team.players.map((p, i) => `${p.name}+${suggestion.supplies[i]}`).join('、')}（共 ${suggestion.total}）${suggestion.usesTimeout ? '，占用本队暂停' : '，零补给不占暂停'}；进攻强制安全球`;
      result.append(line);
      if (suggestion.metrics) {
        result.append(node('p', `一传质量 ${suggestion.metrics.passQuality} · 进攻难度 ${suggestion.metrics.attackDifficulty} · 接球距 ${suggestion.metrics.gap}`));
      }
      const confirmButton = node('button', '确认该建议');
      confirmButton.type = 'button';
      confirmButton.disabled = !suggestion.usesTimeout && current.timeout.used[teamIndex];
      confirmButton.addEventListener('click', () => {
        try {
          timeoutConfirm(getState(), teamIndex, suggestion);
          onChange();
        } catch (error) {
          result.append(node('p', '确认失败：' + error.message));
        }
      });
      result.append(confirmButton);
    } catch (error) {
      result.append(node('p', error.message));
    }
  };

  const trialButton = node('button', '试算');
  trialButton.type = 'button';
  trialButton.addEventListener('click', runTrial);

  container.append(
    field('队伍', teamSelect),
    field('一传质量≥', passInput),
    field('进攻难度≥', attackInput),
    trialButton,
    result
  );
}
