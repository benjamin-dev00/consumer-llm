import { COOKIE, validSession, privateHeaders } from "../../../../lib/auth.js";
import { pilotEnabled, pilotId, objectRequest } from "../../../../lib/pilot.js";
export const dynamic = "force-dynamic";
export async function GET(request, { params }) {
  const fail = (status) =>
    new Response(null, { status, headers: privateHeaders });
  if (!(await validSession(request.cookies.get(COOKIE)?.value)))
    return fail(401);
  const { id } = await params;
  if (!pilotEnabled() || !pilotId.test(id)) return fail(404);
  try {
    const result = await objectRequest(id);
    if (
      result.status !== 200 ||
      result.headers.get("content-type") !== "image/webp"
    )
      return fail(502);
    return new Response(result.body, {
      headers: {
        ...privateHeaders,
        "Content-Type": "image/webp",
        "Cross-Origin-Resource-Policy": "same-origin",
      },
    });
  } catch {
    return fail(502);
  }
}
