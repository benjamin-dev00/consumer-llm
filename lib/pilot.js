import { AwsClient } from "aws4fetch";
export const pilotId = /^P00[1-9]$|^P010$/;
export function pilotEnabled() {
  return (
    process.env.PILOT_DATASET === "pilot10-v1" &&
    process.env.VERCEL_ENV !== "production"
  );
}
export function objectRequest(id, body) {
  if (!pilotId.test(id)) throw Error("Invalid ID");
  const { R2_ACCOUNT_ID: account, R2_BUCKET: bucket } = process.env;
  if (
    !/^[a-f0-9]{32}$/.test(account) ||
    !bucket ||
    !/^[a-z0-9-]{3,63}$/.test(bucket)
  )
    throw Error("R2 config");
  const prefix = body ? "R2_UPLOAD_" : "R2_";
  const accessKeyId = process.env[prefix + "ACCESS_KEY_ID"]?.trim();
  const secretAccessKey = process.env[prefix + "SECRET_ACCESS_KEY"]?.trim();
  if (!/^[a-f0-9]{32}$/i.test(accessKeyId || ""))
    throw Error("Access ID format");
  if (!/^[a-f0-9]{64}$/i.test(secretAccessKey || ""))
    throw Error("Secret format");
  const client = new AwsClient({
    service: "s3",
    region: "auto",
    accessKeyId,
    secretAccessKey,
    retries: 1,
  });
  const url =
    "https://" +
    account +
    ".r2.cloudflarestorage.com/" +
    bucket +
    "/pilot10-v1/" +
    id +
    ".webp";
  return client.fetch(url, {
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(15000),
    ...(body
      ? {
          method: "PUT",
          body,
          headers: { "Content-Type": "image/webp", "If-None-Match": "*" },
        }
      : {}),
  });
}
