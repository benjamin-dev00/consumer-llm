# 拾档 · 原始表格查询 Demo

Next.js App Router + Node.js 查询接口 + Turso HTTP（`@libsql/client/web`）。Vercel 函数通过 `vercel.json` 部署到东京（`hnd1`），靠近东京的 Turso 数据库。线上只读，无上传、OCR、业务数据增删改接口。共享密码登录，8 小时 HttpOnly 会话。支持中文、全拼、首字母与常见中拼组合，以及入学年份筛选、每页 20 条和动态字段详情。

## 本地运行

使用 Node.js 22.9+（建议 22 LTS）。

```sh
npm ci
cp .env.example .env.local
# 在 .env.local 设置至少 16 位的随机 APP_PASSWORD
npm run dev
```

打开 http://localhost:3000 。`DEMO_MODE=true` 使用 30,000 条虚构记录，无需数据库。模拟数据有姓名、入学年份和 8 个动态业务字段，另附技术编号。禁止将真实个人资料提交到 Git。

## 环境变量

| 名称               | 使用位置          | 说明                                                |
| ------------------ | ----------------- | --------------------------------------------------- |
| APP_PASSWORD       | 本地与 Vercel     | 至少 16 位随机密码；修改会使现有会话失效            |
| DEMO_MODE          | 本地与 Vercel     | `true` 为模拟数据；`false` 为真实数据库，不自动回退 |
| TURSO_DATABASE_URL | 本地与 Vercel     | Turso 的 libsql:// 或 https:// 地址；实际使用 HTTPS |
| TURSO_AUTH_TOKEN   | Vercel / 本地查询 | 建议仅只读权限                                      |
| TURSO_WRITE_TOKEN  | 仅本地            | 数据导入写令牌，不配置到 Vercel                     |

密码和令牌不能使用 `NEXT_PUBLIC_` 前缀，不要写入仓库。登录入口建议配合 Vercel Firewall 的速率限制，防止密码猜测；应用本身不依赖内存限流。查询响应采用 `private, no-store`，避免共享 CDN 泄漏受保护资料。

本次初始化使用的本地写令牌有效期为 1 天。到期后，在 Turso 生成新的 Read & Write 令牌，只更新本地 `.env.local` 的 `TURSO_WRITE_TOKEN` 即可再次同步；线上只读令牌不受影响，也不需要重新部署。环境变量文件已被 Git 忽略。

## 复用现有 Vercel 项目

仓库：benjamin-dev00/consumer-llm；域名：https://1.muyikun.org 。

1. 保持现有 Git 连接，确认 Framework Preset 为 Next.js、Root Directory 为仓库根目录，移除旧项目的自定义输出目录 / 启动配置。
2. 在 Preview 和 Production 分别设置 APP_PASSWORD 与 DEMO_MODE=true。旧 Redis、PG、语音等环境变量可以移除。
3. 推送功能分支，等待预览部署；登录并验收。合并生产分支后 Vercel 自动部署，已有域名继续使用。
4. 创建 Turso 数据库，取得数据库 URL、只读查询令牌和本地写令牌。先本地同步，随后将 URL、只读令牌配置到 Vercel 并设置 DEMO_MODE=false，重新部署。
5. 修改环境变量后需要新部署才会生效。密码保护覆盖查询页及 API；未配置密码时拒绝访问。

## 离线数据更新

OCR 独立离线进行。本项目读取已整理的 UTF-8 CSV 或 JSON 数组，不读取扫描图片。

CSV 示例（未知列自动保留）：

```csv
id,姓名,入学年份,学院,班级,name_pinyin
A001,张三,2020,中文学院,一班,zhang san
A002,李四,2021,理学院,二班,li si
```

JSON 示例：

```json
[
  {
    "id": "A001",
    "name": "张三",
    "admission_year": 2020,
    "extra_fields": { "学院": "中文学院", "原表特有字段": "保留" }
  },
  {
    "id": "A002",
    "name": "单明",
    "name_pinyin": "shan ming",
    "入学年份": "2021级",
    "备注": "多音字人工校正"
  }
]
```

姓名必填；年份允许缺失，支持四位年份或“2020年 / 2020级”。同名允许保留，编号不可重复。无编号时按文件行号生成，全量替换时可以使用；建议长期使用稳定档案编号。`name_pinyin` 为可选人工校正，按姓名逐字用空格分隔。常见 5 字以内姓名支持逐字中文 / 全拼 / 首字母混合；更长姓名支持完整中文、全拼、首字母及前后分段混合。

```sh
npm run data:generate
npm run data:sync -- data/demo.json --dry-run
npm run data:sync -- data/demo.json --replace
# 真实数据同理：npm run data:sync -- data/records.csv --replace
```

脚本先完整校验，再以 100 条一批写入新 dataset_id；数量校验通过后原子切换 active_dataset。查询的计数和分页在同一个读事务中执行。清空 / 全量替换以切换到完整新批次实现，不先删除线上数据。空文件拒绝导入。失败后原批次继续可用，可重新执行；若网络在切换提交时中断，需检查 active_dataset 确认最终状态。

仅一张业务表 records；archive_meta 是存放当前批次编号的技术表。旧批次和失败批次暂时保留供回退，频繁同步时需由管理员确认后离线清理，线上不提供删除入口。不要同时运行多个同步进程。所有外部输入均为 SQL 参数，表名和列名固定。

## 验证

```sh
npm test
npm run build
# 启动本地生产服务后，验证登录、连续查询及分页：
# npm run start
node --env-file=.env.local scripts/smoke.mjs
```

测试使用本地内存 SQLite，仅用于验证，不进入 Vercel；覆盖 30,000 条导入、中文 / 拼音 / 混合查询、年份、分页、输入拒绝、签名会话、动态字段保留和导入失败不切换。

上线后另外验证：未登录 API 返回 401、连续查询无 5xx、最后一页正常、Turso 导入后数量一致、隔夜首次查询正常。本地通过不等同于线上或隔夜验收完成。
