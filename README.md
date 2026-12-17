# 鱼店助手管理后台 · 自建复刻版（Vue 3 + Node.js）

按 `https://ed.weeeg.com/ekadmin`（易店 / 鱼店助手管理后台）的**页面结构、交互流程与接口协议**做的自建重写版：
前端 Vue 3 + Vite + Element Plus + ECharts，后端 Node.js（Express + Node 内置 SQLite + ws），可独立部署在自己的服务器上。

> 说明：本项目为**独立实现**——前端页面、后端服务、数据库结构、示例数据均为重新编写；接口路径与响应字段与原系统保持兼容（便于对照与后续接入），未打包或复用原站的 JS/CSS 代码，也未使用原站的用户数据与长文案。示例数据由 `seed.js` 程序生成。

![首页](docs/screenshots/01-home.png)

## 技术栈

| 层 | 选型 |
| --- | --- |
| 前端 | Vue 3、Vue Router 4、Pinia、Element Plus、ECharts 5、Vite 6 |
| 后端 | Node.js ≥ 22（使用内置 `node:sqlite`，无需编译原生依赖）、Express 4、multer、ws |
| 鉴权 | 自实现 HS256 JWT；请求头 `Authori-zation: Bearer <token>`（与原系统一致，兼容 `Authorization` 与 cookie `token`） |
| 存储 | SQLite 文件 `server/data/ekadmin.db` + 上传目录 `server/uploads/` |
| 实时通道 | WebSocket `/notice`、`/msg`（对应原系统 `get_workerman_url` 返回的两个 workerman 地址） |

## 目录结构

```
ekadmin-clone/
├── server/                     # Node.js 后端
│   ├── src/
│   │   ├── index.js            # 入口：API 挂载 /adminapi、静态托管 web/dist、WebSocket
│   │   ├── db.js               # SQLite 建表与查询辅助
│   │   ├── seed.js             # 示例数据（可重复执行，会清空重建）
│   │   ├── auth.js             # JWT 校验中间件
│   │   ├── util.js             # 统一响应、JWT、分页、时间解析等
│   │   └── routes/             # system / shop / product / order / card / statistic / config / community / file
│   ├── data/ekadmin.db         # 运行后生成
│   ├── uploads/                # 上传文件目录
│   └── package.json
├── web/                        # Vue 3 前端
│   ├── src/
│   │   ├── api.js              # fetch 封装（token、统一解包、110003 过期处理）
│   │   ├── router.js           # 路由 + 侧栏菜单树（9 组 27 个页面）
│   │   ├── store.js            # Pinia：登录态、站点信息、标签栏
│   │   ├── layout/AdminLayout.vue  # 顶栏 / 侧栏 / 标签栏 / 弹窗 / 布局配置
│   │   ├── components/         # VChart、TablePager、Thumb
│   │   └── views/              # 各业务页面
│   └── package.json
├── deploy/                     # 部署示例：nginx.conf、ekadmin-server.service、pm2 说明
├── docs/screenshots/           # 页面截图
└── README.md
```

## 快速开始

环境要求：**Node.js ≥ 22.5**（需支持 `node:sqlite`；本项目在 Node 22.23 验证）。

```bash
# 1) 后端
cd server
npm install
npm run seed          # 初始化示例数据（只需首次执行；会清空重建）
npm start             # http://localhost:3000

# 2) 前端（开发模式，另开终端）
cd web
npm install
npm run dev           # http://localhost:5173/ekadmin/ ，/adminapi 已代理到 3000

# 3) 生产构建（构建后由后端直接托管，只需启动 3000 一个端口）
cd web && npm run build
# 然后重启 server：访问 http://localhost:3000/ekadmin/index
```

默认账号：`admin` / `123456`（登录后可在右上角头像菜单「修改密码」）。

## 页面与功能（9 组 27 个页面）

| 分组 | 页面 | 路由（`/ekadmin` 下） | 主要能力 |
| --- | --- | --- | --- |
| 主页 | 主页 | `/index` | 横幅、6 项数据概览、11 个快捷入口、系统公告（已读/全部）、系统提示弹窗、联系我们 |
| 商品 | 商品管理 | `/product/product_list` | 6 个状态 Tab + 计数、分类/店铺/关键字筛选、发布、批量上下架/删除/配置发货、配置发货弹窗 |
| 商品 | 发货编辑 | `/product/add_product/:id?` | 宝贝信息、多图上传、分类、售价、发货配置（卡密/文本/图片/手动）、模板插入、存入草稿 |
| 商品 | 小刀商品 | `/product/groupon_list` | 议价商品列表、关闭小刀 |
| 商品 | 商品采集 | `/product/productcollect` | 来源店铺/目标商品/规则、店铺商品预览、一键采集 |
| 商品 | 采集日志 | `/product/collectLog` | 条件筛选、失败重试 |
| 商品 | 商品草稿 | `/product/product_draft` | 草稿列表、编辑、发布为商品、删除 |
| 订单 | 订单管理 | `/order/list` | 10 个状态 Tab + 计数、店铺/字段/关键字/日期筛选、展开详情、发货、改状态、批量操作、CSV 导出 |
| 订单 | 评价管理 | `/order/rate` | 已回复/未回复、好中差评、追评、关键字/订单号/日期筛选、回复评价 |
| 卡卷 | 卡卷列表 | `/card/card_cdk` | 库存统计、卡种/店铺/状态筛选、批量添加卡密（每行一条）、标记已用/重置/删除、复制 |
| 卡卷 | 卡种管理 | `/card/card_type` | 卡种 CRUD、启停、库存统计 |
| 店铺 | 管理店铺 | `/home/yushop` | 店铺列表、新增/编辑/删除、显示开关、模拟扫码绑定 |
| 统计 | 订单统计 | `/statistic/order` | 4 个指标卡、趋势图（折线/柱状切换，单日按小时/多日按天）、店铺占比、状态分布、统计说明 |
| 统计 | 商品统计 | `/statistic/product` | 8 个 KPI（含环比）、支付趋势双轴图、商品销售排行（按销量/销售额/订单数） |
| 配置 | 鱼店配置 | `/configuration/yudian_config/:type?/:tabId?` | 基础设置 / 消息设置 / 高级功能三组开关 |
| 配置 | 自动回复配置 | `/configuration/storereply` | 规则 CRUD、关键词多标签、触发规则/匹配方式/回复方式、作用范围（全部/店铺/绑定商品）、批量启停删 |
| 配置 | AI 智能回复 | `/configuration/ai-reply` | 店铺维度配置、关键词库增删/批量导入、同步、最近记录 |
| 配置 | 回复配置 | `/configuration/reply-config` | 自动回复总开关、延迟、每日上限、未命中兜底、夜间免打扰等 |
| 配置 | 模板管理 | `/configuration/messagemt` | 消息模板 CRUD、启停、变量说明 |
| 配置 | 黑名单 | `/configuration/blacklist` | 屏蔽配置 + 黑名单 CRUD（精确/模糊） |
| 配置 | 图片管理 | `/system/file` | 分组、上传（multipart）、文件卡片、复制地址、重命名、删除 |
| 配置 | 运行日志 | `/configuration/operationlog` | 类型/时间/关键字筛选、写入测试日志、清理 7 天前、清空 |
| 配置 | 通知管理 | `/configuration/notify` | 渠道绑定/解绑、8 项通知开关、全部开/关 |
| 权益 | 我的权益 | `/vipbenefits/vipbenefits` | 当前权益、功能对比表、套餐展示、权益介绍 |
| 权益 | 权益记录 | `/vipbenefits/vipbenefitslog` | 权益/支付记录列表 |
| 社区 | 社区广场 | `/community/square` | 板块切换、搜索、欢迎横幅、帖子列表（置顶/标签/点赞/收藏/评论数）、详情与评论、发帖/编辑/私密/删除、我的帖子/收藏/消息 |
| — | 登录页 | `/login` | 账号密码登录、记住账号 |

### 接口协议（`/adminapi` 前缀，统一响应 `{status:200,msg,data}`）

与原站抓包一致的读接口（已按原路径与字段实现）：

```
POST /login
GET  /auth · /get_workerman_url · /setting/admin/yudianinfo · /system/popup_content · /system/contact_info
GET  /home/banner · /home/notification · /home/summary · /user/info
GET  /home/Yushop/list · /home/getdianpu · /home/yudian_config/edit_basics/:type
GET  /product/product/type_header · /product/product · /product/groupon/list · /product/collect/active
GET  /product/collect_log · /product/draft/list · /product/category/cascader/:type
GET  /product/product/get_rule · /product/product/get_template
GET  /home/xianyu_list · /order/getOrderTabs · /order/detail/:id · /order/export · /home/rate_list
GET  /home/Card_cdk/list · /card/card_type
GET  /statistic/product/get_shop_accounts
GET  /statistic/order/get_basic · get_trend · get_channel · get_type · get_detailed_stats
GET  /statistic/product/get_basic · get_trend · get_product_ranking
GET  /home/Storereply/list · /home/AiReply/shop_config · /home/reply_config
GET  /home/Messagemt/list · /home/Blacklist/list · /home/Blacklist/shield_config
GET  /file/category · /file/file · /home/Operationlog/list
GET  /home/NotifyConfig/bind_info · /home/NotifyConfig/notify_list
GET  /home/vipbenefitsapi/:type · /home/paylogApi
GET  /community/square/category · notice_unread · posts · recommend · posts/detail/:id · my_posts · my_collects · notice
```

写接口沿用原站同名风格并按页面需要补齐（如 `home/Yushop/save`、`product/product/save`、`product/product/batch`、`product/product/ship_config`、`order/ship`、`order/update_status`、`order/batch`、`home/rate_reply`、`home/Card_cdk/create|batchUsed|batchReset|quandel`、`card/card_type/create|status|delete`、`home/Storereply/create|delete|batch_delete|batch_set_status|batch_set_scope`、`home/AiReply/save_config|add_keyword|batch_add_keywords|delete_keyword|sync_keywords`、`home/reply_config/save`、`home/Messagemt/create|status|delete`、`home/Blacklist/create|delete|shield_config`、`home/Operationlog/create|quandel`、`home/NotifyConfig/toggle_notify|toggle_all_notify|bind|unbind`、`file/upload|createFile|createFolder|rename|delete`、`community/square/posts/save|update/:id|delete|toggle_public|like|collect|comment|comment_like|comment/delete|report` 等）。完整清单见 `server/src/routes/*.js`。

## 环境变量

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `PORT` | `3000` | 后端监听端口 |
| `JWT_SECRET` | 开发用默认值 | **生产必须修改**，用于签发/校验登录 token |
| `JWT_TTL` | `604800` | token 有效期（秒），默认 7 天 |
| `DATA_DIR` | `server/data` | SQLite 数据库目录 |
| `UPLOAD_DIR` | `server/uploads` | 上传文件目录 |
| `QUIET` | 未设置 | 设为 `1` 关闭 API 请求日志 |
| `BACKEND_URL` | `http://localhost:3000` | 仅前端 dev 代理使用 |

## 部署到自己的服务器

1. 服务器安装 Node.js 22+，上传 `ekadmin-clone` 目录（或在服务器上拉取仓库）。
2. 构建与初始化：
   ```bash
   cd ekadmin-clone/web && npm ci && npm run build
   cd ../server && npm ci --omit=dev && npm run seed   # 首次
   ```
3. 配置进程守护（二选一）：
   - **systemd**：参考 `deploy/ekadmin-server.service`，设置 `JWT_SECRET`、`PORT` 后 `systemctl enable --now ekadmin-server`。
   - **pm2**：`pm2 start src/index.js --name ekadmin-server --node-args="--no-warnings"`。
4. **Nginx 反向代理**（参考 `deploy/nginx.conf`）：将 `/` 全部转发到 `http://127.0.0.1:3000`，注意 `client_max_body_size 25m`，并为 `/notice`、`/msg` 打开 WebSocket 升级头。
5. 备份：定期备份 `server/data/ekadmin.db` 与 `server/uploads/` 即可。

## 说明与边界

- **示例数据**：`npm run seed` 生成 2 个店铺、38 件商品、约 60 笔订单、评价、卡种/卡密、自动回复规则、模板、黑名单、日志、权益、社区帖子等，均为程序生成的演示内容，重置即恢复初始状态。
- **管理员权限**：默认账号 `admin` 为管理员（`users.level >= 1`）。登录后顶栏版本标识显示「管理员版」，`/user/info`、`/setting/admin/yudianinfo` 返回 `is_admin: 1`，`/home/vipbenefitsapi/:type` 对全部功能返回已解锁（`free` 全为 `1`），配置页不再出现「赞助版」限制提示，「权益」页显示「已解锁全部功能 · 无需升级」。如需普通账号，可在 `users` 表新增 `level = 0` 的用户。
- **模拟能力**：扫码登录店铺、通知渠道绑定、套餐升级支付为演示流程（仅落库/提示，不调用真实外部服务）；未对接真实闲鱼/平台接口、支付渠道与大模型。
- **自建版标识**：站点标题、横幅文案、公告内容为自建版示例文案，登录后可在 `server/data` 的 `settings` 表（或直接改 `seed.js`）替换成你自己的品牌与内容。
- **已做验证**：52 个读接口 + 27 个写操作接口回归全部通过；27 个前端路由在真实 Chromium（ego-browser）中逐一打开，无 JS 报错与空白页。

## 截图

| 商品管理 | 订单统计 | 社区广场 |
| --- | --- | --- |
| ![商品管理](docs/screenshots/02-product-list.png) | ![订单统计](docs/screenshots/04-order-stat.png) | ![社区广场](docs/screenshots/05-square.png) |
