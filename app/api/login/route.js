import {
  COOKIE,
  equalPassword,
  issueSession,
  privateHeaders,
  sameOrigin,
} from "../../../lib/auth.js";
export const runtime = "nodejs";
export async function POST(request) {
  if (!sameOrigin(request))
    return Response.json(
      { error: "请求来源无效。" },
      { status: 403, headers: privateHeaders },
    );
  try {
    if (Number(request.headers.get("content-length")) > 2048)
      return Response.json(
        { error: "请求过大。" },
        { status: 413, headers: privateHeaders },
      );
    const { password } = await request.json();
    if (!(await equalPassword(password)))
      return Response.json(
        { error: "访问密码不正确。" },
        { status: 401, headers: privateHeaders },
      );
    const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
    return Response.json(
      { ok: true },
      {
        headers: {
          ...privateHeaders,
          "Set-Cookie": `${COOKIE}=${await issueSession()}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800${secure}`,
        },
      },
    );
  } catch {
    return Response.json(
      { error: "访问服务尚未配置完成，请联系管理员。" },
      { status: 503, headers: privateHeaders },
    );
  }
}
