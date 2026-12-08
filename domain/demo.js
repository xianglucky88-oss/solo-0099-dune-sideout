export function demo() {
  return {version:1,target:9,cap:12,seed:71,teams:[{name:'西砂',players:['孟遥','叶澄']},{name:'东滩',players:['秦飞','霍青']}]};
}
export function sandDemo() {
  return {...demo(), mode:'sand'};
}
