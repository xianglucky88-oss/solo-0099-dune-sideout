// 题设陪练局：场号 3644458021，左风首球，本方先发。
// 按原格号：本方两套均为网前强打，分别瞄 1（中前）与 5（右后）；
// 对方两套均为强打瞄 0（左前），分别使用网前阵型与后排阵型。
// 矩阵性质（由真实规则试打得出，见 tools/drill-case.js 的断言）：
//   第一套（瞄 1）只赢对方后排；第二套（瞄 5）只赢对方网前。
export function drillPreset() {
  return {
    input:{
      version:1,
      target:9,
      cap:12,
      seed:3644458021,
      teams:[
        {name:'沙线本方', players:[
          {name:'孟遥', stamina:29},
          {name:'叶澄', stamina:29},
        ]},
        {name:'换发陪练', players:[
          {name:'秦飞', stamina:100},
          {name:'霍青', stamina:100},
        ]},
      ],
    },
    server:0,
    tickets:3,
    ourTactics:[
      {name:'第一套·网前强打瞄1', formation:'front', target:1, force:'power'},
      {name:'第二套·网前强打瞄5', formation:'front', target:5, force:'power'},
    ],
    oppTactics:[
      {name:'网前·强打瞄0', formation:'front', target:0, force:'power'},
      {name:'后排·强打瞄0', formation:'deep', target:0, force:'power'},
    ],
  };
}

// 可直接导入 JSON 素材/回放的比赛文档（drill 块供陪练面板回填配置）。
export function drillMatchDocument() {
  const preset = drillPreset();
  return {
    ...preset.input,
    drill:{
      server:preset.server,
      tickets:preset.tickets,
      ourTactics:preset.ourTactics,
      oppTactics:preset.oppTactics,
    },
  };
}
