import { COOKIE, privateHeaders, sameOrigin } from "../../../lib/auth.js";
export const runtime = "nodejs";
export async function POST(request) {
  if (!sameOrigin(request)) return new Response(null, { status: 403 });
  return Response.json(
    { ok: true },
    {
      headers: {
        ...privateHeaders,
        "Set-Cookie": `${COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`,
      },
    },
  );
}
