import test from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@libsql/client";
import { prepareRecords, importRecords } from "../scripts/data.mjs";
import { parseQuery, queryStatements } from "../lib/search.js";
import { issueSession, validSession, equalPassword } from "../lib/auth.js";
import { demoRecord } from "../lib/demo.js";
const query = (q = "", year = "", page = "1") =>
  parseQuery(new URLSearchParams({ q, year, page }));
test("query validation rejects injection and invalid pages", () => {
  for (const input of ["' OR 1=1 --", "%", "_"])
    assert.throws(() => query(input));
  for (const page of ["0", "-1", "1.2", "Infinity"])
    assert.throws(() => query("", "", page));
  assert.equal(query(" Zhang San ").q, "zhangsan");
  assert.throws(() => query("", "1800"));
});
test("signed session expires and cannot be forged", async () => {
  process.env.APP_PASSWORD = "a-long-test-password-123";
  const token = await issueSession();
  assert.equal(await validSession(token), true);
  assert.equal(await validSession(token + "x"), false);
  assert.equal(await validSession("1000000000000.fake"), false);
  assert.equal(await equalPassword("wrong"), false);
  process.env.APP_PASSWORD = "another-long-password";
  assert.equal(await validSession(token), false);
});
test("data validation preserves variable fields and rejects duplicates", () => {
  const [r] = prepareRecords([
    { 姓名: "张三", 入学年份: "2020级", 特别字段: "保留" },
  ]);
  assert.equal(r.year, 2020);
  assert.equal(JSON.parse(r.json)["特别字段"], "保留");
  assert.ok(r.keys.includes("张san"));
  assert.throws(() =>
    prepareRecords([
      { id: "1", name: "张三" },
      { id: "1", name: "李四" },
    ]),
  );
  assert.throws(() => prepareRecords([]));
});
test("30k import, pinyin, mixed search, pagination, atomic dataset activation", async () => {
  const client = createClient({ url: ":memory:" });
  try {
    const records = prepareRecords(
      Array.from({ length: 30000 }, (_, i) => demoRecord(i)),
    );
    await importRecords(client, records, "first");
    for (const q of ["张三", "zhangsan", "zs", "张san", "zhangs"]) {
      const [count, rows] = await client.batch(
        queryStatements(query(q)),
        "read",
      );
      assert.ok(Number(count.rows[0].total) > 0);
      assert.ok(
        rows.rows.every((r) => prepareRecords([r])[0].keys.includes(q)),
        q,
      );
    }
    const [count, first] = await client.batch(
      queryStatements(query("", "2020")),
      "read",
    );
    assert.equal(Number(count.rows[0].total), 1200);
    assert.ok(first.rows.every((r) => r.admission_year === 2020));
    const [, second] = await client.batch(
      queryStatements(query("", "2020", "2")),
      "read",
    );
    assert.equal(
      new Set([...first.rows, ...second.rows].map((r) => r.id)).size,
      40,
    );
    const [, last] = await client.batch(
      queryStatements(query("", "2020", "60")),
      "read",
    );
    assert.equal(last.rows.length, 20);
    const [, beyond] = await client.batch(
      queryStatements(query("", "2020", "61")),
      "read",
    );
    assert.equal(beyond.rows.length, 0);
    const partial = prepareRecords([{ id: "new", name: "李四" }]);
    await assert.rejects(
      importRecords(client, [...partial, ...partial], "broken"),
    );
    assert.equal(
      (
        await client.execute(
          "SELECT value FROM archive_meta WHERE key='active_dataset'",
        )
      ).rows[0].value,
      "first",
    );
    await importRecords(client, partial, "second");
    const [updated] = await client.batch(queryStatements(query()), "read");
    assert.equal(Number(updated.rows[0].total), 1);
  } finally {
    client.close();
  }
});
