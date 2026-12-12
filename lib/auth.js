export const COOKIE = "archive_session";
const encoder = new TextEncoder();
async function signature(value) {
  const password = process.env.APP_PASSWORD;
  if (!password || password.length < 16)
    throw new Error("Auth configuration missing");
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const result = await crypto.subtle.sign("HMAC", key, encoder.encode(value));
  return Array.from(new Uint8Array(result), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
export async function equalPassword(input) {
  return (
    typeof input === "string" &&
    input.length <= 256 &&
    (await signature(`password:${input}`)) ===
      (await signature(`password:${process.env.APP_PASSWORD}`))
  );
}
export async function issueSession() {
  const expiry = String(Date.now() + 8 * 60 * 60 * 1000);
  return `${expiry}.${await signature(expiry)}`;
}
export async function validSession(token) {
  try {
    const [expiry, sig, ...rest] = String(token || "").split(".");
    return (
      !rest.length &&
      /^\d{13}$/.test(expiry) &&
      Number(expiry) > Date.now() &&
      Number(expiry) <= Date.now() + 8 * 60 * 60 * 1000 &&
      sig === (await signature(expiry))
    );
  } catch {
    return false;
  }
}
export const privateHeaders = {
  "Cache-Control": "private, no-store",
  Vary: "Cookie",
  "X-Content-Type-Options": "nosniff",
};

export function sameOrigin(request) {
  try {
    const origin = new URL(request.headers.get("origin"));
    return (
      ["http:", "https:"].includes(origin.protocol) &&
      origin.host === request.headers.get("host")
    );
  } catch {
    return false;
  }
}
