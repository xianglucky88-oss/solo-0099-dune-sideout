export function demo() {
  return {version:1,target:9,cap:12,seed:71,teams:[{name:'西砂',players:['孟遥','叶澄']},{name:'东滩',players:['秦飞','霍青']}]};
}
export function timedDemo() {
  return {...demo(), seed:3644458021, clock:{total:60, touches:{serve:4, pass:2, set:2, attack:2, block:2}, interval:4, sideInterval:10}};
}
