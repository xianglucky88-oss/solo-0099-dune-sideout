import {zones} from '../domain/court.js';
export function paintCourt(canvas, state) {
  canvas.width = 540; canvas.height = 246;
  const cx = canvas.getContext('2d');
  cx.fillStyle = '#d2a254'; cx.fillRect(0,0,540,246);
  cx.lineWidth = 1; cx.strokeStyle = '#fcf1d2'; cx.fillStyle = '#16372f'; cx.font = '15px sans-serif';
  const sand = state.rules.mode === 'sand';
  for (let side=0; side<2; side+=1) {
    const origin = 10 + (side === state.end ? 0 : 270);
    const court = side;
    cx.fillText(state.teams[side].name+(sand?` · 实体半场 ${court}`:''),origin,23);
    for (let cell=0; cell<6; cell+=1) {
      const x=origin+cell%3*82, y=39+Math.floor(cell/3)*93;
      cx.strokeRect(x,y,82,93);
      cx.fillText(zones[cell],x+18,y+47);
      if (sand) {
        const depth=state.sand[court][cell];
        if (depth>0) {
          cx.beginPath(); cx.arc(x+66,y+72,7+depth*4,0,Math.PI*2);
          cx.fillStyle=depth===2?'#7a4a1e':'#a9742f'; cx.fill();
          cx.fillStyle='#fcf1d2'; cx.font='bold 14px sans-serif';
          cx.fillText(String(depth),x+62,y+77);
          cx.fillStyle='#16372f'; cx.font='15px sans-serif';
        }
      }
    }
  }
  // 沙坑模式：画上一球实际一传路线与踏痕。
  if (sand && state.last) {
    for (const touch of state.last.touches) {
      if (touch.kind!=='一传'||!touch.route) continue;
      const court=touch.side===state.end?0:1;
      const origin=10+court*270;
      const points=touch.route.map(cell=>({x:origin+cell%3*82+41,y:60+Math.floor(cell/3)*93}));
      cx.strokeStyle='#2b6cb0'; cx.lineWidth=2; cx.beginPath();
      points.forEach((p,i)=>i?cx.lineTo(p.x,p.y):cx.moveTo(p.x,p.y));
      cx.stroke();
      for (const p of points) {cx.beginPath();cx.arc(p.x,p.y,4,0,Math.PI*2);cx.fillStyle='#2b6cb0';cx.fill();}
    }
  }
  const last = state.last?.touches.findLast(touch => touch.zone !== null && ['发球','进攻'].includes(touch.kind));
  if (last) {
    const origin=10+((1-last.side)===state.end?0:270);
    cx.beginPath(); cx.arc(origin+last.zone%3*82+41,60+Math.floor(last.zone/3)*93,8,0,Math.PI*2);
    cx.fillStyle='#c25231'; cx.fill();
  }
}
