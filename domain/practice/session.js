import {integer, requireValue} from '../../core/validation.js';
import {settlePractice} from './settle.js';
import {tacticForTicket} from './tickets.js';

// 一个陪练单据会话：备战报告已定，对方看表后锁定一套，裁判按编号发票，
// 报票结算一球。越界只拒绝本次报票并保留锁定与状态；普通开球或已结算使单据失效。
export function createDrillSession(prepared) {
  requireValue(prepared?.config && prepared?.opening && prepared?.allocation, '备战报告无效，请先备战试打');
  const session = {
    prepared,
    state:structuredClone(prepared.opening),
    lock:null,
    slip:null,
    records:[],

    // 对方在备战表上选定一套并锁定；锁定后越界报票也不改变它。
    lockOpponent(oppIndex) {
      integer(oppIndex, 0, prepared.config.oppTactics.length - 1, '对方战术选项');
      this.lock = {oppIndex};
      this.slip = {status:'open', ticketNo:null, ourIndex:null};
      return {...this.lock};
    },

    // 模拟普通开球：待结算的陪练单据随即失效。
    noteNormalBall() {
      if (this.slip && this.slip.status === 'open') this.slip.status = 'void';
    },

    // 普通球由外部 play 结算后把新状态交回会话。
    adoptState(nextState) {
      this.state = nextState;
      this.noteNormalBall();
      return this.state;
    },

    reportTicket(rawTicket) {
      if (!this.lock) return {ok:false, code:'no-lock', message:'对方尚未选定并锁定战术'};
      if (this.slip?.status === 'settled') return {ok:false, code:'settled', message:'该单据已结算，可“另开同局”后再报票'};
      if (this.slip?.status === 'void') return {ok:false, code:'void', message:'单据已因普通开球失效，请另开同局'};

      const total = prepared.config.tickets;
      const ticketNo = typeof rawTicket === 'number' ? rawTicket : Number(String(rawTicket ?? '').trim());
      if (!Number.isInteger(ticketNo)) {
        return {ok:false, code:'bad-number', ticket:rawTicket, message:'票号须为整数'};
      }
      if (ticketNo < 1 || ticketNo > total) {
        // 越界可重交：不触碰 state、lock、slip，锁定保留。
        return {ok:false, code:'out-of-range', ticketNo, max:total,
          message:`票号 ${ticketNo} 越界（共 ${total} 张，编号 1–${total}）；锁定保留、比分体力不变，请重交`};
      }

      const ourIndex = tacticForTicket(prepared.ranges, ticketNo);
      requireValue(ourIndex !== null, `票号 ${ticketNo} 未分配战术`);
      const oppIndex = this.lock.oppIndex;
      const ourTactic = prepared.config.ourTactics[ourIndex];
      const oppTactic = prepared.config.oppTactics[oppIndex];
      const nextState = settlePractice(this.state, {
        ticketNo,
        ourIndex,
        oppIndex,
        ourLabel:ourTactic.name,
        oppLabel:oppTactic.name,
        our:ourTactic,
        opp:oppTactic,
      });
      this.state = nextState;
      const record = nextState.last;
      this.slip = {status:'settled', ticketNo, ourIndex, oppIndex};
      this.records.push(record);
      return {ok:true, record, state:nextState, ticketNo, ourIndex, oppIndex};
    },

    // 另开同局：回到同一份冻结开球态（同场号、同风、同体力），清空锁定与单据。
    reopenSame() {
      this.state = structuredClone(prepared.opening);
      this.lock = null;
      this.slip = null;
      return this;
    },
  };
  return session;
}
