# 沙线换发

玩家安排双人沙排站位和三触动作，与自动对手结算每球，消费接球质量、体力、风向和场区得分。

## 启动

需要 Node.js 22 与 npm。项目使用原生 JavaScript、HTML、CSS，构建直接复制浏览器资源，无需安装 npm 依赖。

```sh
npm run build
npm run check
npm start
```

打开 `http://127.0.0.1:8080`。端口冲突时可以执行 `PORT=8081 npm start`。如需从其他机器访问，请按部署环境设置 `HOST`。

```sh
docker build -t dune-sideout .
docker run --rm -p 127.0.0.1:8080:8080 dune-sideout
```

Docker 构建需要本地已有 `node:22-bookworm` 镜像或能从镜像仓库拉取它。

## 使用

在「本球战术」选择阵型、落点和击球强度，打出一球，再查看比分和逐触球记录。可下载回放并从「JSON 素材」导入。「JSON 素材」中可编辑示例数据，也可上传同结构 JSON 后应用。「载入沙坑练习赛」会写入 `mode:"sand"` 的素材。

`version` 为 1。`teams` 各含队名与两名选手，`target`、`cap` 分别约定常规胜分与封顶分，`seed` 决定风与自动对手的可复现取样。`mode` 省略或为 `normal` 时普通模式照旧；`mode:"sand"` 开启沙坑练习赛：实体半场带 0–2 的坑深，接应按入格耗费跑最省路线，一传后踏痕加深，换边后可在开球前耙沙一次。回放 JSON 包含 `input`、`decisions`（含被接受的 `rake` 指令）和便于核对的 `records`。

业务规则与可重跑的样例检查见 [PROJECT_SPEC.md](PROJECT_SPEC.md)。
