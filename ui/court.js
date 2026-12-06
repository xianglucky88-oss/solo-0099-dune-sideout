import {zones} from '../domain/court.js';
export function paintCourt(canvas, state, mode = 'official') {
  canvas.width = 540; canvas.height = 246;
  const cx = canvas.getContext('2d');
  cx.fillStyle = '#d2a254'; cx.fillRect(0,0,540,246);
  cx.lineWidth = 1; cx.strokeStyle = '#fcf1d2'; cx.fillStyle = '#16372f'; cx.font = '15px sans-serif';
  for (let side=0; side<2; side+=1) {
    const origin = 10 + (side === state.end ? 0 : 270);
    cx.fillText(state.teams[side].name,origin,23);
    for (let cell=0; cell<6; cell+=1) {
      const x=origin+cell%3*82, y=39+Math.floor(cell/3)*93;
      cx.strokeRect(x,y,82,93); cx.fillText(zones[cell],x+18,y+47);
    }
  }
  // 原判视图独立显示原判最后落点；正式视图显示当前正式球路落点。
  const record = state.last;
  if (record) {
    const branch = mode === 'original' ? record.original
      : (record.official === 'review' ? record.review : record.original);
    const last = branch.result.touches.findLast(touch => touch.zone !== null && ['发球','进攻'].includes(touch.kind));
    if (last) {
      const origin=10+((1-last.side)===state.end?0:270);
      cx.beginPath(); cx.arc(origin+last.zone%3*82+41,60+Math.floor(last.zone/3)*93,8,0,Math.PI*2);
      cx.fillStyle = mode === 'original' ? '#7a5a2b' : '#c25231'; cx.fill();
    }
  }
}
