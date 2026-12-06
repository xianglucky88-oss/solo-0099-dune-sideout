import {node} from './document.js';
import {zones} from '../domain/court.js';
import {formationsLabel} from '../domain/formation.js';
import {prepareDrill, drillSnapshot} from '../domain/practice/prepare.js';
import {createDrillSession} from '../domain/practice/session.js';
import {drillPreset, drillMatchDocument} from '../domain/practice/preset.js';
import {verifyReplay, decisionFromRecord} from '../domain/replay.js';
import {saveFile} from './download.js';

const FORMATION_OPTIONS = Object.entries(formationsLabel);

function selectElement(options, value) {
  const select = node('select');
  for (const [optionValue, caption] of options) {
    const option = node('option', caption);
    option.value = String(optionValue);
    if (String(value) === String(optionValue)) option.selected = true;
    select.append(option);
  }
  return select;
}

function buildTable(headers, rows, className) {
  const table = node('table');
  if (className) table.className = className;
  const headerRow = table.createTHead().insertRow();
  for (const label of headers) {
    const th = node('th', label);
    th.scope = 'col';
    headerRow.append(th);
  }
  const body = table.createTBody();
  for (const values of rows) {
    const row = body.insertRow();
    for (const value of values) {
      const cell = row.insertCell();
      if (value instanceof Node) cell.append(value);
      else cell.textContent = value ?? '—';
    }
  }
  return table;
}

function touchText(touch) {
  if (!touch) return '—';
  const zone = touch.zone === null || touch.zone === undefined ? '' : ` ${zones[touch.zone] ?? touch.zone}`;
  const quality = touch.quality === undefined || touch.quality === null ? '' : `(质${touch.quality})`;
  return `${touch.kind}${zone}${quality}`;
}

function staminaText(pair) {
  return `[${pair.join(',')}]`;
}

function tacticCaption(tactic) {
  return `${formationsLabel[tactic.formation] ?? tactic.formation}·${zones[tactic.target] ?? tactic.target}·${tactic.force === 'power' ? '强打' : '稳打'}`;
}

function tacticEditor(title, initial) {
  const box = node('div');
  box.className = 'drill-box';
  box.append(node('h3', title));
  const countRow = node('div');
  countRow.className = 'drill-row';
  const countLabel = node('label', '套数（1–6） ');
  const count = node('select');
  for (let n = 1; n <= 6; n += 1) {
    const option = node('option', String(n));
    option.value = String(n);
    if (n === initial.length) option.selected = true;
    count.append(option);
  }
  countLabel.append(count);
  countRow.append(countLabel);
  box.append(countRow);
  const rowsBox = node('div');
  box.append(rowsBox);
  let entries = initial.map((tactic) => ({...tactic}));

  function draw() {
    rowsBox.replaceChildren();
    entries.forEach((tactic, index) => {
      const row = node('div');
      row.className = 'drill-tactic';
      const tag = node('span', `第${index + 1}套`);
      tag.className = 'tag';
      const name = node('input');
      name.type = 'text';
      name.maxLength = 48;
      name.value = tactic.name ?? '';
      name.placeholder = '战术名';
      name.setAttribute('aria-label', `${title}第${index + 1}套战术名`);
      const formation = selectElement(FORMATION_OPTIONS, tactic.formation);
      const target = selectElement(zones.map((label, index) => [index, `${index} ${label}`]), tactic.target);
      const force = selectElement([['safe', '稳球'], ['power', '强球']], tactic.force);
      row.append(tag, name, formation, target, force);
      rowsBox.append(row);
    });
  }

  function collect() {
    return [...rowsBox.children].map((rowElement) => {
      const [, nameElement, formationElement, targetElement, forceElement] = rowElement.children;
      return {
        name:nameElement.value.trim(),
        formation:formationElement.value,
        target:Number(targetElement.value),
        force:forceElement.value,
      };
    });
  }

  count.addEventListener('change', () => {
    entries = collect();
    const nextCount = Number(count.value);
    while (entries.length < nextCount) {
      entries.push({name:`${title}第${entries.length + 1}套`, formation:'split', target:1, force:'safe'});
    }
    entries.length = nextCount;
    draw();
  });

  draw();
  return {
    element:box,
    collect,
    setEntries(next) {
      entries = (next ?? []).map((tactic) => ({...tactic}));
      count.value = String(entries.length);
      draw();
    },
  };
}

export function mountPractice(root, bridge) {
  const preset = drillPreset();
  const view = {prepared:null, session:null, status:{kind:'info', text:'配置战术与签数后点击「备战试打」；备战表列出每对战术的赢家与决定触球，以及对方各选项的赢签和下限。'}, verify:null};
  const ticketDraft = {value:''};

  root.replaceChildren();
  const title = node('h2', '一球一抽 · 陪练');
  const intro = node('p', '备战冻结当前开球态，双方各列 1–6 套现有战术；本方 1–16 张等机会签按工单顺序连排、每套可为零。优化最大下限后，对方看表锁定一套，裁判按从一编号的票报号，只按锁定战术与抽中战术打一球。');
  intro.className = 'small';
  root.append(title, intro);

  const configBox = node('div');
  configBox.className = 'drill-box';
  configBox.append(node('h3', '① 开局、体力与签数'));
  const scalarRow = node('div');
  scalarRow.className = 'drill-row';
  const seedInput = (labelText, value, min, max, step = 1) => {
    const label = node('label', labelText + ' ');
    const input = node('input');
    input.type = 'number';
    input.value = String(value);
    if (min !== undefined) input.min = String(min);
    if (max !== undefined) input.max = String(max);
    input.step = String(step);
    label.append(input);
    scalarRow.append(label);
    return input;
  };
  const seed = seedInput('场号（种子）', preset.input.seed, 0, 4294967295);
  const serverLabel = node('label', '首发方 ');
  const server = selectElement([[0, '本方先发'], [1, '对方先发']], preset.server);
  serverLabel.append(server);
  scalarRow.append(serverLabel);
  const tickets = seedInput('签数（1–16）', preset.tickets, 1, 16);
  configBox.append(scalarRow);

  const staminaRow = node('div');
  staminaRow.className = 'drill-row';
  const staminaInputs = [];
  const staminaDefs = [
    ['本方队员一体力', preset.input.teams[0].players[0].stamina],
    ['本方队员二体力', preset.input.teams[0].players[1].stamina],
    ['对方队员一体力', preset.input.teams[1].players[0].stamina],
    ['对方队员二体力', preset.input.teams[1].players[1].stamina],
  ];
  for (const [labelText, value] of staminaDefs) {
    const label = node('label', labelText + ' ');
    const input = node('input');
    input.type = 'number';
    input.min = '0';
    input.max = '100';
    input.value = String(value);
    label.append(input);
    staminaRow.append(label);
    staminaInputs.push(input);
  }
  configBox.append(staminaRow);

  const editorsGrid = node('div');
  editorsGrid.className = 'drill-grid';
  const ourEditor = tacticEditor('本方战术', preset.ourTactics);
  const oppEditor = tacticEditor('对方战术', preset.oppTactics);
  editorsGrid.append(ourEditor.element, oppEditor.element);
  configBox.append(editorsGrid);

  const configButtons = node('div');
  configButtons.className = 'drill-row';
  const prepButton = node('button', '备战试打（逐对真实规则）');
  prepButton.type = 'button';
  const presetButton = node('button', '载入题设到 JSON 素材');
  presetButton.type = 'button';
  presetButton.className = 'secondary';
  const resetButton = node('button', '恢复题设默认');
  resetButton.type = 'button';
  resetButton.className = 'secondary';
  configButtons.append(prepButton, presetButton, resetButton);
  configBox.append(configButtons);
  root.append(configBox);

  const prepBox = node('div');
  root.append(prepBox);
  const flowBox = node('div');
  root.append(flowBox);
  const replayBox = node('div');
  root.append(replayBox);
  let verifyOut = null;

  function setStatus(kind, text) {
    view.status = {kind, text};
  }

  function collectConfig() {
    const ourTactics = ourEditor.collect();
    const oppTactics = oppEditor.collect();
    return {
      input:{
        version:1,
        target:9,
        cap:12,
        seed:Number(seed.value),
        teams:[
          {name:'沙线本方', players:[
            {name:'孟遥', stamina:Number(staminaInputs[0].value)},
            {name:'叶澄', stamina:Number(staminaInputs[1].value)},
          ]},
          {name:'换发陪练', players:[
            {name:'秦飞', stamina:Number(staminaInputs[2].value)},
            {name:'霍青', stamina:Number(staminaInputs[3].value)},
          ]},
        ],
      },
      server:Number(server.value),
      tickets:Number(tickets.value),
      ourTactics,
      oppTactics,
    };
  }

  function fillForm(block, inputDocument) {
    if (block?.tickets !== undefined) tickets.value = String(block.tickets);
    if (block?.server !== undefined) server.value = String(block.server);
    const seedValue = inputDocument?.seed ?? block?.seed;
    if (seedValue !== undefined) seed.value = String(seedValue);
    const teams = inputDocument?.teams;
    if (Array.isArray(teams)) {
      const staminaAt = (teamIndex, playerIndex) => {
        const player = teams[teamIndex]?.players?.[playerIndex];
        return typeof player === 'object' && player !== null ? (player.stamina ?? 100) : 100;
      };
      staminaInputs[0].value = String(staminaAt(0, 0));
      staminaInputs[1].value = String(staminaAt(0, 1));
      staminaInputs[2].value = String(staminaAt(1, 0));
      staminaInputs[3].value = String(staminaAt(1, 1));
    }
    if (Array.isArray(block?.ourTactics)) ourEditor.setEntries(block.ourTactics);
    if (Array.isArray(block?.oppTactics)) oppEditor.setEntries(block.oppTactics);
  }

  function renderPrep() {
    prepBox.replaceChildren();
    if (!view.prepared) {
      prepBox.append(node('h3', '② 备战表'));
      const hint = node('p', '配置后点击「备战试打」：每一对战术都从同一个冻结开球态按真实规则试打，列出赢家与决定胜负的触球，并据此求解签号分配与各对方选项的赢签下限。');
      hint.className = 'small';
      prepBox.append(hint);
      return;
    }
    const report = view.prepared;
    prepBox.append(node('h3', '② 备战表：同冻结态逐对试打'));
    const summary = node('p', `场号 ${report.config.input.seed} · 首球${report.wind < 0 ? '左风' : '右风'} · ${report.config.server === 0 ? '本方先发' : '对方先发'} · 最优保底下限 ${report.floor} 张签（各对方选项赢签数 ${report.counts.join('、')}）`);
    prepBox.append(summary);

    const matrixRows = report.config.ourTactics.map((our, i) => [
      `${i + 1}.${our.name}`,
      ...report.config.oppTactics.map((_, j) => {
        const trial = report.trials[i * report.config.oppTactics.length + j];
        const cell = node('span');
        cell.textContent = `${trial.winner === 0 ? '本方赢' : '对方赢'}｜${trial.reason}｜${touchText(trial.decisive)}`;
        cell.style.color = trial.winner === 0 ? '#0d5e53' : '#a23a22';
        cell.style.fontWeight = '650';
        return cell;
      }),
    ]);
    prepBox.append(buildTable(
      ['本方 ＼ 对方', ...report.config.oppTactics.map((tactic, j) => `${j + 1}.${tactic.name}`)],
      matrixRows,
    ));

    prepBox.append(node('h3', '签号连排分配（按本方战术顺序）'));
    prepBox.append(buildTable(['本方战术', '签号区间', '张数'], report.ranges.map((range) => [
      `${range.tacticIndex + 1}.${report.config.ourTactics[range.tacticIndex].name}`,
      `#${range.from}${range.to === range.from ? '' : `–#${range.to}`}`,
      String(range.count),
    ]), 'drill-table'));

    const lockRows = report.opponents.map((opponent, j) => {
      const locked = view.session?.lock?.oppIndex === j;
      const button = node('button', locked ? `已锁定选项 ${j + 1}` : `锁定选项 ${j + 1}`);
      button.type = 'button';
      if (locked) button.disabled = true;
      button.addEventListener('click', () => lockOpponent(j));
      return [
        `${j + 1}.${opponent.name}`,
        tacticCaption(opponent.tactic),
        opponent.tickets.length ? `#${opponent.tickets.join('、#')}` : '无',
        `${opponent.count} 张`,
        button,
      ];
    });
    prepBox.append(buildTable(['对方选项', '战术', '本方赢签', '该选项赢签数', '对方锁定'], lockRows, 'drill-table'));
    const footnote = node('p', `下限取各对方选项赢签数的最小值（本次为 ${report.floor} 张）；分配已最大化该下限，同分按本方战术顺序优先多给靠前者。`);
    footnote.className = 'small';
    prepBox.append(footnote);
  }

  function renderFlow() {
    flowBox.replaceChildren();
    flowBox.append(node('h3', '③ 对方锁定 · 报票结算（一球一抽）'));
    if (!view.prepared) {
      const hint = node('p', '先完成备战试打，对方才能看表选定并锁定。');
      hint.className = 'small';
      flowBox.append(hint);
      const initialStatus = node('div', view.status.text);
      initialStatus.className = `drill-status ${view.status.kind}`;
      flowBox.append(initialStatus);
      return;
    }
    const report = view.prepared;
    const session = view.session;
    const lockRow = node('div');
    lockRow.className = 'drill-row';
    if (session.lock) {
      const pill = node('span', `🔒 已锁定对方选项 ${session.lock.oppIndex + 1}：${report.config.oppTactics[session.lock.oppIndex].name}`);
      pill.className = 'lock-pill';
      lockRow.append(pill);
    } else {
      lockRow.append(node('span', '对方尚未锁定：请在②备战表中点击某一选项的「锁定」。'));
    }
    flowBox.append(lockRow);

    const inputRow = node('div');
    inputRow.className = 'drill-row';
    const ticketLabel = node('label', '报票号（裁判交从 1 编号的票） ');
    const ticketInput = node('input');
    ticketInput.type = 'number';
    ticketInput.min = '1';
    ticketInput.max = String(report.config.tickets);
    ticketInput.step = '1';
    ticketInput.className = 'ticket-input';
    ticketInput.value = ticketDraft.value;
    ticketInput.setAttribute('aria-label', '票号');
    const submitButton = node('button', '报票结算');
    submitButton.type = 'button';
    const drawButton = node('button', '随机抽一张');
    drawButton.type = 'button';
    drawButton.className = 'secondary';
    inputRow.append(ticketLabel, ticketInput, submitButton, drawButton);
    flowBox.append(inputRow);

    const ruleNote = node('p', '越界（如只有 3 张却报四号）可重交，锁定保留且不改比分体力；普通开球或单据已结算会使单据失效。有效报票只打一球，沿用比分、发球、换边与恢复。');
    ruleNote.className = 'small';
    flowBox.append(ruleNote);

    const statusLine = node('div', view.status.text);
    statusLine.className = `drill-status ${view.status.kind}`;
    flowBox.append(statusLine);

    if (session.slip?.status === 'settled') {
      const reopenButton = node('button', '另开同局（回到同一冻结开球态）');
      reopenButton.type = 'button';
      reopenButton.className = 'secondary';
      reopenButton.addEventListener('click', () => {
        session.reopenSame();
        ticketDraft.value = '';
        setStatus('info', '已另开同局：同场号、同风、同开局体力与签表；请对方重新锁定一套后报票。');
        bridge.commit(session.state);
        renderPrep();
        renderFlow();
      });
      flowBox.append(reopenButton);
    }

    submitButton.addEventListener('click', () => reportTicket(ticketInput.value));
    ticketInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') reportTicket(ticketInput.value);
    });
    drawButton.addEventListener('click', () => {
      const ticketNo = 1 + Math.floor(Math.random() * report.config.tickets);
      ticketInput.value = String(ticketNo);
      reportTicket(String(ticketNo));
    });
  }

  function showVerification(result) {
    if (!verifyOut) return;
    verifyOut.replaceChildren();
    const head = node('p', result.ok
      ? `✓ 核对通过：${result.ballCount} 球（陪练 ${result.practiceCount} 球），锁定选项、票号、触球、体力与比分均可重建一致。`
      : `✗ 核对发现 ${result.mismatches.length} 处不一致`);
    head.className = `drill-status ${result.ok ? 'ok' : 'err'}`;
    verifyOut.append(head);
    for (const record of result.rebuilt.log) {
      const line = node('div');
      line.className = 'verify-line';
      if (record.kind === 'practice') {
        const practice = record.practice;
        line.textContent = `第${record.index}球 陪练 · 票#${practice.ticketNo} · 锁「${practice.oppLabel}」(选项${practice.oppIndex + 1}) → ${practice.ourLabel} · ${record.reason} · 决定触球 ${touchText(practice.decisive)} · 比分 ${record.score.join(':')} · 体力 本方${staminaText(practice.staminaAfter[0])} 对方${staminaText(practice.staminaAfter[1])}`;
      } else {
        const path = record.touches.map((touch) => `${touch.kind}${touch.zone === null || touch.zone === undefined ? '' : zones[touch.zone] ?? ''}`).join('→');
        line.textContent = `第${record.index}球 普通 · ${record.reason} · ${path} · 比分 ${record.score.join(':')}`;
      }
      verifyOut.append(line);
    }
    for (const mismatch of result.mismatches) {
      const line = node('div', `不一致 @球${mismatch.index ?? '?'} ${mismatch.field}：期望 ${JSON.stringify(mismatch.expected)}，重建 ${JSON.stringify(mismatch.actual)}`);
      line.className = 'drill-status err';
      verifyOut.append(line);
    }
  }

  function currentReplayDocument() {
    const current = bridge.getState();
    const documentSource = bridge.getDocument?.() ?? null;
    return {
      input:bridge.getInput(),
      decisions:current.log.map(decisionFromRecord),
      records:current.log,
      drill:view.prepared ? drillSnapshot(view.prepared) : (documentSource?.drill ?? documentSource?.input?.drill ?? null),
    };
  }

  function renderReplay() {
    replayBox.replaceChildren();
    replayBox.append(node('h3', '④ 混播回放下载与核对'));
    const buttonRow = node('div');
    buttonRow.className = 'drill-row';
    const downloadButton = node('button', '下载陪练混合回放');
    downloadButton.type = 'button';
    const verifyButton = node('button', '校验当前回放');
    verifyButton.type = 'button';
    verifyButton.className = 'secondary';
    buttonRow.append(downloadButton, verifyButton);
    replayBox.append(buttonRow);
    const hint = node('p', '回放 JSON 的 decisions 可混排普通球与陪练球；records 逐球保留锁定选项、票号、决定触球、体力快照与比分。把文件导入下方「JSON 素材」会自动重建并核对。');
    hint.className = 'small';
    replayBox.append(hint);
    verifyOut = node('div');
    replayBox.append(verifyOut);
    downloadButton.addEventListener('click', () => {
      const doc = currentReplayDocument();
      saveFile({bytes:JSON.stringify(doc, null, 2), mime:'application/json', name:'sand-practice-replay.json'});
    });
    verifyButton.addEventListener('click', () => showVerification(verifyReplay(currentReplayDocument())));
    if (view.verify) showVerification(view.verify);
  }

  function runPrep() {
    try {
      const config = collectConfig();
      const report = prepareDrill(config);
      view.prepared = report;
      view.session = createDrillSession(report);
      ticketDraft.value = '';
      setStatus('info', '备战完成：请对方查看②表中各选项的赢签与下限，选定一套并锁定，然后报票。');
      bridge.commit(view.session.state);
      renderPrep();
      renderFlow();
    } catch (error) {
      setStatus('err', `备战失败：${error.message}`);
      renderPrep();
      renderFlow();
    }
  }

  function lockOpponent(oppIndex) {
    if (!view.session) return;
    try {
      view.session.lockOpponent(oppIndex);
      const opponent = view.prepared.opponents[oppIndex];
      setStatus('ok', `对方已锁定选项 ${oppIndex + 1}「${opponent.name}」。裁判按编号交票（共 ${view.prepared.config.tickets} 张），请报票号结算。`);
      renderPrep();
      renderFlow();
    } catch (error) {
      setStatus('err', error.message);
      renderFlow();
    }
  }

  function reportTicket(raw) {
    if (!view.session) {
      setStatus('err', '请先完成备战试打。');
      renderFlow();
      return;
    }
    ticketDraft.value = String(raw ?? '');
    const result = view.session.reportTicket(raw);
    if (!result.ok) {
      setStatus(result.code === 'out-of-range' || result.code === 'bad-number' ? 'err' : 'info', result.message);
      renderFlow();
      return;
    }
    bridge.commit(result.state);
    const record = result.record;
    const practice = record.practice;
    const winnerText = practice.winner === 0 ? '本方得分' : '对方得分';
    setStatus('ok', `第${record.index}球陪练已结算：票 #${result.ticketNo} → 本方第${result.ourIndex + 1}套；锁定「${practice.oppLabel}」。${winnerText}（${record.reason}），决定触球 ${touchText(practice.decisive)}；比分 ${record.score.join(':')}；体力 本方${staminaText(practice.staminaAfter[0])} 对方${staminaText(practice.staminaAfter[1])}。`);
    renderPrep();
    renderFlow();
  }

  prepButton.addEventListener('click', runPrep);
  presetButton.addEventListener('click', () => bridge.applyDocument?.(drillMatchDocument()));
  resetButton.addEventListener('click', () => {
    fillForm(drillPreset(), drillPreset().input);
    setStatus('info', '已恢复题设默认配置，点击「备战试打」开始。');
    renderFlow();
  });

  renderPrep();
  renderFlow();
  renderReplay();

  // 从 JSON 素材载入的陪练文档：回填表单；纯开局文档自动备战，回放文档只核对不覆盖已重建的比赛态。
  const loadedDocument = bridge.getDocument?.() ?? null;
  const drillBlock = loadedDocument?.drill ?? loadedDocument?.input?.drill ?? null;
  if (drillBlock) fillForm(drillBlock, loadedDocument?.input ?? loadedDocument);
  if (Array.isArray(loadedDocument?.records) && loadedDocument.records.length) {
    view.verify = verifyReplay(loadedDocument);
    renderReplay();
  }
  if (drillBlock && !(Array.isArray(loadedDocument?.records) && loadedDocument.records.length)) {
    runPrep();
  }

  return {
    snapshot() {
      return view.prepared ? drillSnapshot(view.prepared) : null;
    },
    afterNormalBall(nextState) {
      if (view.session) {
        view.session.adoptState(nextState);
        setStatus('info', '已打普通球：待结算的陪练单据按规则失效；如需继续陪练请「另开同局」或重新备战。');
        renderFlow();
      }
    },
  };
}
