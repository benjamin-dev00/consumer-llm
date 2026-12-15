import { pilotEnabled } from "../../../lib/pilot.js";
import { createClient } from "@libsql/client/web";
import { COOKIE, validSession, privateHeaders } from "../../../lib/auth.js";
import { parseQuery, queryStatements } from "../../../lib/search.js";
import { searchDemo } from "../../../lib/demo.js";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request) {
  if (!(await validSession(request.cookies.get(COOKIE)?.value)))
    return Response.json(
      { error: "请先登录，或重新输入访问密码。" },
      { status: 401, headers: privateHeaders },
    );
  let query;
  try {
    query = parseQuery(new URL(request.url).searchParams);
  } catch (e) {
    return Response.json(
      { error: e.message },
      { status: 400, headers: privateHeaders },
    );
  }
  if (process.env.DEMO_MODE === "true")
    return Response.json(
      { ...searchDemo(query), page: query.page, pageSize: query.pageSize },
      { headers: privateHeaders },
    );
  let client;
  try {
    if (!process.env.TURSO_DATABASE_URL || !process.env.TURSO_AUTH_TOKEN)
      throw new Error("DATABASE_CONFIG");
    client = createClient({
      url: process.env.TURSO_DATABASE_URL.replace(/^libsql:/, "https:"),
      authToken: process.env.TURSO_AUTH_TOKEN,
    });
    const [count, result] = await client.batch(
      queryStatements(query, pilotEnabled()),
      "read",
    );
    return Response.json(
      {
        total: Number(count.rows[0].total),
        rows: result.rows.map((r) => ({
          ...r,
          extra_fields: JSON.parse(r.extra_fields),
        })),
        page: query.page,
        pageSize: query.pageSize,
        demo: false,
        pilot: pilotEnabled(),
      },
      { headers: privateHeaders },
    );
  } catch {
    console.error("archive_query_failed");
    return Response.json(
      { error: "查询服务暂时不可用，请稍后重试或联系管理员。" },
      { status: 503, headers: privateHeaders },
    );
  } finally {
    client?.close();
  }
}
