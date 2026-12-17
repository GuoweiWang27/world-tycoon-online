# 大穷B Monopoly · 在线版（开发者版）

一个 2—8 人、跨网络的房间制大富翁网页游戏。棋盘采用 **RichUp Classic** 40 格世界城市棋盘（22 个城市、4 个机场、2 家公司、3 个宝箱、3 个惊喜、2 个税格、4 个角格，8 个国家/色组）。前端为原生 HTML/CSS/JavaScript，后端为 Node.js 房间服务，支持 WebSocket 实时连接与 HTTP 轮询两种传输。

## 运行环境

- Node.js 18 或更高版本（推荐 20/22 LTS 及以上）
- npm 9 或更高版本
- 支持 WebSocket 的现代浏览器（Chrome / Edge / Firefox / Safari）

## 安装与启动

```powershell
# Windows PowerShell
npm ci
npm start
```

```bash
# macOS / Linux
npm ci
npm start
```

启动后打开 <http://localhost:4173>。`npm ci` 会按 `package-lock.json` 安装唯一的运行依赖 `ws`；也可以使用 `npm install`。

默认端口为 `4173`，可用 `PORT` 环境变量覆盖：

```powershell
# Windows PowerShell
$env:PORT = 4310
npm start
```

```bash
# macOS / Linux
PORT=4310 npm start
```

可选环境变量：

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `PORT` | `4173` | HTTP / WebSocket 监听端口（服务监听 `0.0.0.0`） |
| `PRESENCE_WINDOW_MS` | `20000` | 轮询连接判定为在线的超时窗口（毫秒） |
| `HOST_GRACE_MS` | `30000` | 房主离线后保留房主身份的宽限时间（毫秒） |

## 功能概览

- **在线房间**：房主创建 6 位房号，玩家用邀请链接或房号加入；最多 8 人，含机器人。支持实时 WebSocket（`/ws`）与轮询兼容（`?transport=poll`），以及浏览器端公共 MQTT 休闲云入口（`?transport=cloud` 或直接以 `file:` 打开静态页面）。
- **对局规则**：RichUp Classic 棋盘与默认规则；房主可在开局前调整启动资金、监狱收租、成套租金 ×2、度假金池、允许抵押、均建房屋、随机先手、购买转拍卖。
- **房主权限**：开局/结束本局/重新开始/踢人/调整房间规则；房主断线超过宽限期后自动转交给下一位在线玩家。
- **机器人**：开局前由房主添加；自动掷骰、出狱、买地/放弃、抽牌与执行、筹款、建房、参与拍卖，并评估玩家发来的交易提案。
- **卡牌**：宝箱与惊喜各 9 张自定义牌组，抽到即自动执行；免罪卡保留在手牌，入狱时可使用一次。
- **交易**：玩家间现金/地产交易，支持反报价；机器人作为交易对象时自动评估。
- **本局终局统计**：每局结束时自动弹出统计面板，包含终局排行榜、每位玩家的净资产曲线、监狱之王和地点到达次数排行；关闭后可从顶栏“本局统计”再次打开。统计只保存数字与玩家/地点 id，随棋局快照同步。
- **界面**：响应式布局、内联 SVG 图标（lucide）与自带字体，不依赖外部 CDN；本地存档使用 `world-tycoon-*` 前缀的 `localStorage` 键。

## 目录结构

```text
.
├── index.html          # 页面骨架与弹窗容器
├── styles.css          # 全部界面样式（含响应式与终局统计样式）
├── game.js             # 棋盘、规则、机器人、交易、终局统计展示等前端逻辑
├── online.js           # 传输层：Node 实时/轮询客户端与公共 MQTT 云模式客户端
├── board-data.js       # RichUp Classic 40 格棋盘与规则元数据
├── stats.js            # 本局统计纯函数模块（浏览器与 Node 通用）
├── server.js           # Node 房间服务：HTTP API、静态资源、WebSocket、房间与快照校验
├── package.json        # 依赖与启动脚本
├── package-lock.json   # 依赖锁定文件
├── lucide.min.js       # 图标库
├── mqtt.min.js         # 浏览器端 MQTT 客户端（云模式使用）
├── favicon.svg         # 站点图标
├── fonts/              # Nunito 字体（400/600/700/800/900）
└── README.md           # 本说明
```

## 服务端接口

HTTP：

- `GET /api/health` — 健康检查
- `POST /api/create` — 创建房间
- `POST /api/join` — 加入/重连房间
- `GET /api/events` — 轮询房间事件
- `POST /api/action` — 发送房间动作
- `POST /api/leave` — 离开房间

WebSocket：`/ws`，消息类型包括 `create_room`、`join_room`、`update_settings`、`add_bot`、`start_game`、`end_game`、`restart_room`、`kick_player`、`sync_game`、`trade_offer`、`trade_response`、`bot_trade_response`、`leave_room`、`ping`。

静态资源通过白名单对外提供，仅包含前端运行所需文件；`server.js`、`package.json`、`README.md` 等不会被静态服务暴露。

## 架构与注意点

- 棋局由当前写入权限的客户端计算并提交整盘快照（`sync_game`），Node 服务负责写入授权、`epoch`/`revision` 校验、结构清洗、广播与静态资源安全响应头；它不是完整的服务端规则引擎。
- 房间和棋局快照保存在 Node 进程内存中，服务重启后清空；`localStorage` 只用于客户端断线后的本地展示与恢复。本版本不向磁盘持久化对局或统计数据。
- 公共 MQTT 云模式由房主客户端执行棋局，没有服务端级鉴权与防作弊，公共 broker 主题上的消息可能被旁观者看到；仅适合休闲演示，正式对局请使用 Node 服务模式。
- 浏览器端与服务端都会对接收到的玩家、地产、拍卖、交易和统计字段做白名单清洗；界面渲染统一进行转义。

## 开发提示

- 修改前端后刷新页面即可；若浏览器缓存旧资源，可强制刷新或重启 Node 服务。
- 页面按顺序加载 `lucide.min.js`、`board-data.js`、`stats.js`、`mqtt.min.js`、`online.js`、`game.js`，新增全局脚本时请保持依赖顺序。
- 修改本局统计口径时，请同步检查 `stats.js`（纯函数与白名单清洗）、`online.js`（云端快照清洗）与 `server.js`（Node 快照清洗）三处逻辑，以及 `game.js` 中的终局统计展示与顶栏入口。
- 提交前建议至少手动走通“创建房间 → 添加机器人 → 开局 → 掷骰/买地/跳过 → 结束回合”以及一次终局统计展示。
