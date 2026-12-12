import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { parse } from "csv-parse/sync";
import { createClient } from "@libsql/client/web";
import { prepareRecords, importRecords } from "./data.mjs";
const args = process.argv.slice(2),
  file = args.find((a) => !a.startsWith("--"));
let client;
try {
  if (!file)
    throw Error(
      "用法：npm run data:sync -- data/demo.json --dry-run 或 --replace",
    );
  if (
    args.some(
      (a) => a.startsWith("--") && !["--dry-run", "--replace"].includes(a),
    )
  )
    throw Error("存在未知选项");
  const content = await readFile(file, "utf8");
  const input = file.toLowerCase().endsWith(".csv")
    ? parse(content, { columns: true, bom: true, skip_empty_lines: true })
    : JSON.parse(content);
  const records = prepareRecords(input);
  console.log(`校验通过：${records.length} 条；编号唯一。`);
  if (args.includes("--dry-run")) process.exit(0);
  if (!args.includes("--replace"))
    throw Error("请显式传入 --replace 才会全量替换；可先使用 --dry-run。");
  const url = process.env.TURSO_DATABASE_URL,
    authToken = process.env.TURSO_WRITE_TOKEN;
  if (!url || !authToken)
    throw Error(
      "请在本地 .env.local 配置 TURSO_DATABASE_URL 与 TURSO_WRITE_TOKEN",
    );
  if (!/^(libsql|https):\/\//.test(url))
    throw Error("仅允许远程 Turso HTTP 数据库");
  client = createClient({ url: url.replace(/^libsql:/, "https:"), authToken });
  const dataset = randomUUID();
  console.log(`开始导入批次 ${dataset}；全部成功后才切换。`);
  await importRecords(client, records, dataset, (n) => {
    if (n % 5000 === 0 || n === records.length)
      console.log(`已写入 ${n}/${records.length}`);
  });
  console.log(`完成：线上已切换到 ${dataset}。历史批次暂保留，便于回退。`);
} catch (e) {
  console.error(
    `同步未完成：${e.message?.startsWith("第 ") || !client ? e.message : "数据库写入或校验失败。未完成批次不会激活；请检查连接及数据库状态后重试。"}`,
  );
  process.exitCode = 1;
} finally {
  client?.close();
}
