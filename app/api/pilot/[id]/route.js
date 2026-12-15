import { COOKIE, validSession, privateHeaders } from "../../../../lib/auth.js";
import { pilotEnabled, pilotId, objectRequest } from "../../../../lib/pilot.js";
import { createHash } from "node:crypto";
export const dynamic = "force-dynamic";
export async function GET(request, { params }) {
  const fail = (status, error = "Unavailable") =>
    Response.json({ error }, { status, headers: privateHeaders });
  if (!(await validSession(request.cookies.get(COOKIE)?.value)))
    return fail(401);
  const { id } = await params;
  if (!pilotEnabled() || !pilotId.test(id)) return fail(404);
  try {
    const result = await objectRequest(id);
    if (result.status !== 200) {
      const code = (await result.text()).match(
        /<Code>([A-Za-z]{1,45})<\/Code>/,
      )?.[1];
      return fail(502, "Storage " + result.status + " " + (code || "unknown"));
    }
    const bytes = Buffer.from(await result.arrayBuffer());
    if (
      bytes.toString("ascii", 0, 4) !== "RIFF" ||
      bytes.toString("ascii", 8, 12) !== "WEBP" ||
      bytes.readUInt32LE(4) + 8 !== bytes.length
    )
      return fail(502, "Invalid image");
    if (request.nextUrl?.searchParams.get("verify") === "1") {
      return Response.json(
        { id, sha256: createHash("sha256").update(bytes).digest("hex") },
        { headers: privateHeaders },
      );
    }
    return new Response(bytes, {
      headers: {
        ...privateHeaders,
        "Content-Type": "image/webp",
        "Cross-Origin-Resource-Policy": "same-origin",
      },
    });
  } catch (e) {
    return fail(
      502,
      ["Access ID format", "Secret format"].includes(e.message)
        ? e.message
        : e.message === "R2 config"
          ? "Storage configuration"
          : "Storage request failed",
    );
  }
}
