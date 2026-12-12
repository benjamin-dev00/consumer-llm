import assert from "node:assert/strict";
const base = process.env.SMOKE_BASE_URL || "http://127.0.0.1:3000";
assert.ok(process.env.APP_PASSWORD, "APP_PASSWORD required");
const locked = await fetch(base + "/api/search");
assert.equal(locked.status, 401);
const denied = await fetch(base + "/api/login", {
  method: "POST",
  headers: { origin: base, "Content-Type": "application/json" },
  body: JSON.stringify({ password: "wrong" }),
});
assert.equal(denied.status, 401);
const cross = await fetch(base + "/api/login", {
  method: "POST",
  headers: {
    origin: "https://example.invalid",
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ password: process.env.APP_PASSWORD }),
});
assert.equal(cross.status, 403);
const login = await fetch(base + "/api/login", {
  method: "POST",
  headers: { origin: base, "Content-Type": "application/json" },
  body: JSON.stringify({ password: process.env.APP_PASSWORD }),
});
assert.equal(login.status, 200);
const cookie = login.headers.get("set-cookie");
assert.ok(cookie.includes("HttpOnly"));
assert.ok(cookie.includes("SameSite=Strict"));
const headers = { cookie: cookie.split(";")[0] };
const root = await fetch(base, { headers });
assert.equal(root.status, 200);
assert.ok((await root.text()).includes("查找一份记录"));
const ids = new Set();
for (let i = 0; i < 30; i++) {
  const r = await fetch(
    base +
      "/api/search?" +
      new URLSearchParams({
        q: i % 2 ? "zhangsan" : "张san",
        page: String((i % 2) + 1),
      }),
    { headers },
  );
  assert.equal(r.status, 200);
  assert.match(r.headers.get("cache-control"), /no-store/);
  const d = await r.json();
  assert.ok(d.total > 0);
  assert.equal(d.rows.length, 20);
  for (const row of d.rows) ids.add(row.id);
}
assert.equal(ids.size, 40);
const invalid = await fetch(base + "/api/search?q=%27%20OR%201%3D1", {
  headers,
});
assert.equal(invalid.status, 400);
const empty = await fetch(base + "/api/search?q=不存在的姓名", { headers });
assert.equal((await empty.json()).total, 0);
const logout = await fetch(base + "/api/logout", {
  method: "POST",
  headers: { ...headers, origin: base },
});
assert.equal(logout.status, 200);
assert.ok(logout.headers.get("set-cookie").includes("Max-Age=0"));
console.log(
  "HTTP smoke passed: login, access isolation, 30 consecutive searches, no-store, paging, invalid inputs, empty results, logout.",
);
