import { pinyin } from "pinyin-pro";
import { normalize, buildSearchKeys } from "../lib/search.js";
export const schema = [
  `CREATE TABLE IF NOT EXISTS archive_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS records (dataset_id TEXT NOT NULL, id TEXT NOT NULL, name TEXT NOT NULL, name_normalized TEXT NOT NULL, admission_year INTEGER, search_keys TEXT NOT NULL, extra_fields TEXT NOT NULL, PRIMARY KEY(dataset_id,id))`,
  `CREATE INDEX IF NOT EXISTS records_order ON records(dataset_id,name_normalized,id)`,
  `CREATE INDEX IF NOT EXISTS records_year ON records(dataset_id,admission_year)`,
];
export function prepareRecords(input) {
  if (!Array.isArray(input) || !input.length)
    throw Error("文件必须包含至少一条记录；不会清空现有数据库。");
  const ids = new Set();
  return input.map((r, i) => {
    const name = String(r.name ?? r["姓名"] ?? "").trim();
    if (
      !name ||
      name.length > 30 ||
      !/^[\p{Script=Han}a-zA-Z\s·’'-]+$/u.test(name)
    )
      throw Error(`第 ${i + 1} 条：姓名缺失或格式无效`);
    const id = String(
      r.id ?? r["档案编号"] ?? `ROW-${String(i + 1).padStart(6, "0")}`,
    );
    if (!id || id.length > 120 || ids.has(id))
      throw Error(`第 ${i + 1} 条：编号为空、过长或重复`);
    ids.add(id);
    const raw = r.admission_year ?? r["入学年份"] ?? "";
    const year =
      raw === "" || raw === null
        ? null
        : Number(String(raw).replace(/年|级/g, ""));
    if (
      year !== null &&
      (!Number.isInteger(year) || year < 1900 || year > 2099)
    )
      throw Error(`第 ${i + 1} 条：入学年份无效`);
    let extras = r.extra_fields ?? {};
    if (typeof extras === "string") {
      try {
        extras = JSON.parse(extras);
      } catch {
        throw Error(`第 ${i + 1} 条：extra_fields JSON 无效`);
      }
    }
    if (!extras || typeof extras !== "object" || Array.isArray(extras))
      throw Error(`第 ${i + 1} 条：extra_fields 须为对象`);
    extras = { ...extras };
    for (const [key, value] of Object.entries(r))
      if (
        ![
          "id",
          "name",
          "姓名",
          "admission_year",
          "入学年份",
          "extra_fields",
          "name_pinyin",
          "search_keys",
        ].includes(key)
      )
        extras[key] = value;
    const syllables = r.name_pinyin
      ? String(r.name_pinyin).trim().toLowerCase().split(/\s+/)
      : pinyin(name, { toneType: "none", type: "array", v: true }).map(
          normalize,
        );
    if (!syllables.length || syllables.some((s) => !s || !/^[a-z]+$/.test(s)))
      throw Error(`第 ${i + 1} 条：拼音格式无效`);
    const json = JSON.stringify(extras);
    if (json.length > 50000) throw Error(`第 ${i + 1} 条：附加字段过大`);
    return {
      id,
      name,
      year,
      normalized: normalize(name),
      keys: buildSearchKeys(name, syllables),
      json,
    };
  });
}
export async function importRecords(
  client,
  records,
  dataset,
  onProgress = () => {},
) {
  await client.batch(schema, "write");
  for (let offset = 0; offset < records.length; offset += 100) {
    const batch = records
      .slice(offset, offset + 100)
      .map((r) => ({
        sql: "INSERT INTO records (dataset_id,id,name,name_normalized,admission_year,search_keys,extra_fields) VALUES (?,?,?,?,?,?,?)",
        args: [dataset, r.id, r.name, r.normalized, r.year, r.keys, r.json],
      }));
    await client.batch(batch, "write");
    onProgress(Math.min(offset + 100, records.length));
  }
  const count = await client.execute({
    sql: "SELECT COUNT(*) AS total FROM records WHERE dataset_id = ?",
    args: [dataset],
  });
  if (Number(count.rows[0].total) !== records.length)
    throw Error("导入数量不一致，未切换线上数据");
  await client.execute({
    sql: "INSERT INTO archive_meta (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
    args: ["active_dataset", dataset],
  });
}
