import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { createClient } from "@libsql/client";
import { objectRequest, pilotId } from "../lib/pilot.js";
import { normalize, queryStatements } from "../lib/search.js";
import { issueSession } from "../lib/auth.js";
import { GET } from "../app/api/pilot/[id]/route.js";
const dir = "data/pilot10/";
const rows = JSON.parse(await readFile(dir + "records.json", "utf8"));
assert.equal(rows.length, 10);
const sql =
  "INSERT INTO records (dataset_id,id,name,name_normalized,admission_year,search_keys,extra_fields) VALUES (?,?,?,?,?,?,?)";
const statements = rows.map(({ fields: f, search }) => {
  const { 编号, 姓名, 入学年份, 原文件, 校正图, 出生年月, ...extra } = f;
  assert(pilotId.test(编号));
  return {
    sql,
    args: [
      "pilot10-v1",
      编号,
      姓名,
      normalize(姓名),
      Number(入学年份) || null,
      search.join("|"),
      JSON.stringify(extra),
    ],
  };
});
const db = createClient({ url: ":memory:" });
await db.execute(
  "CREATE TABLE records(dataset_id TEXT,id TEXT PRIMARY KEY,name TEXT,name_normalized TEXT,admission_year INTEGER,search_keys TEXT,extra_fields TEXT)",
);
await db.batch(statements, "write");
for (const { fields: f } of rows) {
  for (const q of [f.姓名, f.拼音, f.简拼, f.姓名2, f.拼音2, f.简拼2].filter(
    Boolean,
  )) {
    const [, res] = await db.batch(
      queryStatements(
        { q: normalize(q), year: "", page: 1, pageSize: 20 },
        true,
      ),
      "read",
    );
    assert(res.rows.some((r) => r.id === f.编号));
  }
}
db.close();
const pics = await Promise.all(
  rows.map(async (r) => {
    const bytes = await readFile(dir + "校正标准/" + r.key + "_校正标准.webp");
    assert.equal(bytes.toString("ascii", 8, 12), "WEBP");
    return [r.fields.编号, bytes];
  }),
);
if (process.argv[2] === "--publish") {
  const authToken = process.env.TURSO_WRITE_TOKEN;
  assert(authToken && process.env.TURSO_DATABASE_URL);
  const remote = createClient({
    url: process.env.TURSO_DATABASE_URL,
    authToken,
  });
  try {
    const res = await remote.execute({
      sql: "SELECT count(*) n FROM records WHERE dataset_id=?",
      args: ["pilot10-v1"],
    });
    assert.equal(Number(res.rows[0].n), 0);
    for (const [id, bytes] of pics) {
      const put = await objectRequest(id, bytes);
      assert(put.ok || put.status === 412);
      const get = await objectRequest(id);
      assert(get.ok && Buffer.from(await get.arrayBuffer()).equals(bytes));
    }
    await remote.batch(statements, "write");
    console.log("Verified 10 remote images and inserted isolated records");
  } finally {
    remote.close();
  }
} else {
  Object.assign(process.env, {
    PILOT_DATASET: "pilot10-v1",
    VERCEL_ENV: "preview",
    APP_PASSWORD: crypto.randomUUID(),
    R2_ACCOUNT_ID: "0".repeat(32),
    R2_BUCKET: "test",
    R2_ACCESS_KEY_ID: "a".repeat(32),
    R2_SECRET_ACCESS_KEY: "b".repeat(64),
  });
  const token = await issueSession();
  const fetchImage = (id, value) =>
    GET({ cookies: { get: () => ({ value }) } }, { params: { id } });
  assert.equal((await fetchImage("P001", null)).status, 401);
  assert.equal((await fetchImage("P011", token)).status, 404);
  for (const [id, bytes] of pics) {
    globalThis.fetch = async (req) => {
      assert(
        req.url.endsWith("/pilot10-v1/" + id + ".webp") &&
          req.headers.has("authorization"),
      );
      return new Response(bytes, { headers: { "content-type": "image/webp" } });
    };
    const res = await fetchImage(id, token);
    assert.equal(res.status, 200);
    assert.match(res.headers.get("cache-control"), /no-store/);
    assert(Buffer.from(await res.arrayBuffer()).equals(bytes));
  }
  process.env.VERCEL_ENV = "production";
  assert.equal((await fetchImage("P001", token)).status, 404);
  console.log("Local pilot passed with in-memory DB and mock R2");
}
