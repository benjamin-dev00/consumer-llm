import { mkdir, writeFile } from "node:fs/promises";
import { demoRecord } from "../lib/demo.js";
await mkdir("data", { recursive: true });
const rows = Array.from({ length: 30000 }, (_, i) => {
  const { search_keys, ...r } = demoRecord(i);
  return r;
});
await writeFile("data/demo.json", JSON.stringify(rows));
console.log(
  "已生成 data/demo.json：30,000 条，10 个业务字段（姓名、入学年份和 8 个动态字段），另附技术编号。",
);
