import {runDrillCase} from './drill-case.js';
import {zones} from '../domain/court.js';

const data = runDrillCase();
const {report, row2, row3, reject4, verifyA, verifyB, verifyMixed} = data;
const fmtStamina = (row) => row.practice.staminaAfter.map((team) => `[${team.join(',')}]`).join('、');
const fmtTouch = (touch) => `${touch.kind}${touch.zone === null || touch.zone === undefined ? '' : ` ${zones[touch.zone] ?? touch.zone}`}(质${touch.quality ?? '-'})`;

console.log('============================================================');
console.log('一球一抽陪练 · 题设工单');
console.log(`场号 ${report.config.input.seed} · 首球${report.wind < 0 ? '左风' : '右风'} · ${report.config.server === 0 ? '本方' : '对方'}先发`);
console.log(`开局体力 本方 [29,29] / 对方 [100,100] · 签数 ${report.config.tickets}`);
console.log('------------------------------------------------------------');
console.log('备战试打矩阵（每对战术均从同一冻结开球态按真实规则试打）');
console.log('本方战术 \\ 对方选项 | ' + report.config.oppTactics.map((t, j) => `${j + 1}.${t.name}`).join(' | '));
report.config.ourTactics.forEach((our, i) => {
  const cells = report.config.oppTactics.map((_, j) => {
    const trial = report.trials[i * report.config.oppTactics.length + j];
    return `${trial.winner === 0 ? '本方赢' : '对方赢'}·${trial.reason}·${fmtTouch(trial.decisive)}`;
  });
  console.log(`${i + 1}.${our.name} | ${cells.join(' | ')}`);
});
console.log('------------------------------------------------------------');
console.log('最优签号分配（最大化赢签下限；同分优先靠前者）');
report.ranges.forEach((range) => {
  const tactic = report.config.ourTactics[range.tacticIndex];
  console.log(`  第${range.tacticIndex + 1}套 ${tactic.name}：签 ${range.from}${range.to === range.from ? '' : `–${range.to}`}（${range.count} 张）`);
});
console.log(`  各对方选项赢签数：${report.counts.join('、')}；保底下限 = ${report.floor} 张`);
console.log('备战表：各对方选项的赢签及下限');
report.opponents.forEach((opp, j) => {
  console.log(`  对方选项 ${j + 1}「${opp.name}」：赢签 ${opp.tickets.length ? `#${opp.tickets.join('、#')}` : '无'}（${opp.count} 张）`);
});
console.log('------------------------------------------------------------');
console.log('脚本一：锁定「后排·强打瞄0」');
console.log(`  报四号 → ${reject4.code}：${reject4.message}`);
console.log('  报二号 → 结算：本方胜，' + row2.reason + `；票号 #${row2.practice.ticketNo} → 第${row2.practice.ourIndex + 1}套`);
console.log(`    决定触球：${fmtTouch(row2.practice.decisive)}（本方第${row2.practice.decisive.player + 1}名队员）`);
console.log(`    比分 ${row2.score.join(':')}；发球方=${row2.practice.serverAfter === 0 ? '本方' : '对方'}；体力 ${fmtStamina(row2)}`);
console.log('脚本二：另开同局，锁定后排，报三号');
console.log(`  报三号 → 结算：对方胜，${row3.reason}；票号 #${row3.practice.ticketNo} → 第${row3.practice.ourIndex + 1}套`);
console.log(`    决定触球：${fmtTouch(row3.practice.decisive)}（本方第${row3.practice.decisive.player + 1}名队员）`);
console.log(`    比分 ${row3.score.join(':')}；发球方=${row3.practice.serverAfter === 0 ? '本方' : '对方'}；体力 ${fmtStamina(row3)}`);
console.log('------------------------------------------------------------');
console.log(`混播回放核对：分支A ${verifyA.ok ? '通过' : '失败'}（${verifyA.ballCount}球/陪练${verifyA.practiceCount}）`);
console.log(`              分支B ${verifyB.ok ? '通过' : '失败'}（${verifyB.ballCount}球/陪练${verifyB.practiceCount}）`);
console.log(`              同局混播 ${verifyMixed.ok ? '通过' : '失败'}（${verifyMixed.ballCount}球/陪练${verifyMixed.practiceCount}）`);
console.log('============================================================');
